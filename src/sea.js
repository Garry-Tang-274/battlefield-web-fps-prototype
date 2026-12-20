import { maps } from "./art.js?rev=20261220-r1";
import { WATER as level } from "./theatre.js?rev=20261220-r1";
import { swellShader } from "./swell.js?rev=20261220-r1";
const T = window.THREE;

// Only distant scenery occupies layer 1. Mirror that layer on the open
// water, not the hundreds of occluded buildings and props behind the beach.
function tideMirror(scene, renderer, uniforms) {
  const view = new T.PerspectiveCamera();
  view.layers.set(1);
  const frame = new T.WebGLRenderTarget(640, 352, {
    encoding: T.sRGBEncoding,
    stencilBuffer: false,
  });
  const direction = new T.Vector3();
  uniforms.distant.value = frame.texture;
  return (time, camera) => {
    const { x, y, z } = camera.position;
    const range = Math.hypot(x, z);
    const channel = Math.abs(Math.abs(x) - 134);
    camera.getWorldDirection(direction);
    const facing = (direction.x * x + direction.z * z) / Math.max(range, 1);
    const strength = Math.max(
      T.MathUtils.smoothstep(range, 55, 86) *
        T.MathUtils.smoothstep(facing, -0.7, -0.16),
      1 - T.MathUtils.smoothstep(channel, 47, 85),
      T.MathUtils.smoothstep(y, 6, 22),
    );
    uniforms.mirror.value = renderer.shadowMap.enabled ? strength : 0;
    if (time > 0 && uniforms.mirror.value === 0) return;
    view.position.set(x, level * 2 - y, z);
    const q = camera.quaternion;
    view.quaternion.set(-q.x, q.y, -q.z, q.w);
    view.projectionMatrix.copy(camera.projectionMatrix);
    view.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    view.updateMatrixWorld();
    uniforms.reflection.value.multiplyMatrices(
      view.projectionMatrix,
      view.matrixWorldInverse,
    );
    const previous = renderer.getRenderTarget(),
      shadows = renderer.shadowMap;
    const { autoUpdate, needsUpdate } = shadows;
    shadows.autoUpdate = shadows.needsUpdate = false;
    renderer.setRenderTarget(frame);
    renderer.render(scene, view);
    renderer.setRenderTarget(previous);
    shadows.autoUpdate = autoUpdate;
    shadows.needsUpdate = needsUpdate;
  };
}

// Keep a fine patch under the viewer. Beyond the wake's fade distance the
// grid fans out towards the horizon and displacement fades into normal detail.
function seaGrid() {
  const n = 80,
    grid = new T.PlaneGeometry(2 * n, 2 * n, 2 * n, 2 * n);
  const p = grid.attributes.position;
  function spread(v) {
    return (
      v * 0.9 + Math.sign(v) * 1024 * (Math.max(0, Math.abs(v) - 56) / 24) ** 3
    );
  }
  for (let i = 0; i < p.count; i++)
    p.setXY(i, spread(p.getX(i)), spread(p.getY(i)));
  return grid;
}

export function ocean(scene, renderer, state, sun, skyFunctions, coast) {
  const hulls = [new T.Vector4(), new T.Vector4()];
  const thrust = new T.Vector2();
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    ...state,
    sunDir: { value: sun },
    time: { value: 0 },
    hulls: { value: hulls },
    thrust: { value: thrust },
    waves: { value: maps.get("shale-nr") },
    seabed: { value: maps.get("shale") },
    mirror: { value: 0 },
    distant: { value: null },
    reflection: { value: new T.Matrix4() },
  };
  const reflect = tideMirror(coast, renderer, uniforms);
  const mat = new T.ShaderMaterial({
    uniforms,
    fog: true,
    toneMapped: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 point;
      varying vec4 projected;
      uniform mat4 reflection;
      uniform float time,rain;
      ${swellShader}
      void main(){
        point=(modelMatrix*vec4(position,1.)).xyz;
        float reach=length(point.xz);
        point.xz+=cameraPosition.xz;
        point.y+=swellAt(point.xz,time,rain)*(1.-smoothstep(48.,96.,reach));
        projected=reflection*vec4(point,1.);
        vec4 mvPosition=viewMatrix*vec4(point,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec3 point;
      varying vec4 projected;
      uniform float time,mirror;
      uniform sampler2D waves,distant,seabed;
      uniform vec4 hulls[2];
      uniform vec2 thrust;
      ${skyFunctions}
      void main(){
        vec2 p=point.xz;
        vec3 v=normalize(cameraPosition-point);
        float range=distance(cameraPosition,point);
        float detail=1.-smoothstep(28.,161.,range);
        vec2 a=texture2D(waves,p*vec2(.032,.094)+vec2(-.006,.019)*time).gr;
        vec2 b=texture2D(waves,p.yx*vec2(.136,.063)-vec2(.021,.012)*time).rg;
        vec2 c=texture2D(waves,p*vec2(.183,.29)+vec2(.049,-.018)*time).rg;
        float across=.18*p.x+.34*p.y+time*.89;
        float chop=.36*p.x-.192*p.y+.6*sin(across*.39)+time*1.32;
        float gust=sin(.063*p.x+time*.7+sin(.41*across));
        vec2 swell=vec2(sin(across+cos(chop)),cos(chop+gust));
        swell=(swell*.047+(a+b-1.)*.52+(c-.5)*.47*detail)*(.36+.64*detail);
        swell*=(1.+rain*.77)*(1.+gust*.25);
        vec3 n=normalize(vec3(swell.x,1.,swell.y));
        vec3 r=reflect(-v,n);
        float incidence=max(0.,dot(n,v));
        float fresnel=.093+.773*pow(1.-incidence,5.);
        vec3 sky=1.-exp(-radiance(normalize(vec3(r.x,abs(r.y),r.z)))*1.29);
        vec3 reflected=pow(sky,vec3(.4545));
        if(mirror>.001){
          vec2 uv=.5+.5*projected.xy/projected.w;
          uv+=swell*vec2(.084,.307);
          float edge=1.-smoothstep(.43,.497,max(abs(uv.x-.5),abs(uv.y-.5)));
          reflected=mix(reflected,texture2D(distant,uv).rgb,mirror*edge);
        }
        // Match the banks and the three causeways in theatre.relief. Attenuate
        // the sea floor along the refracted path instead of tinting an entire
        // shipping lane the same turquoise.
        float outside=max(abs(p.x)+4.2*sin(p.y*.063),abs(p.y)+3.6*sin(p.x*.081));
        float cut=abs(abs(p.x)-134.-2.4*sin(.073*p.y)-1.3*sin(.131*p.y+.03*p.x));
        float channel=min(abs(p.y+12.),abs(abs(p.y)-184.));
        float inlet=(1.-smoothstep(18.,32.,cut))*smoothstep(10.,19.,channel);
        float bed=3.75*max(smoothstep(293.,327.,outside),inlet);
        float depth=max(0.,bed+point.y);
        float path=depth*inversesqrt(.44+.56*incidence*incidence);
        float lagoon=1.-smoothstep(0.,4.1,path+.23*sin(chop));
        float silt=texture2D(seabed,p*.113+swell*.31).g;
        float refracted=1.-smoothstep(.07,1.39,path);
        vec3 blue=mix(vec3(.031,.197,.254),vec3(.087,.502,.466),lagoon);
        blue=mix(blue,vec3(.428,.548,.456)*(.42+1.28*silt),refracted);
        blue=mix(blue,blue*vec3(.81,.72,.83)+vec3(.028,.046,.048),rain);
        blue+=vec3(.017,.038,.046)*gust*(.43+.57*detail);
        blue*=mix(vec3(1.),vec3(.42,.48,.69),dusk);
        fresnel*=1.+dusk*.098;
        vec3 colour=mix(blue,reflected*vec3(.79,.86,.9),fresnel);
        // Resolve short glitter, not an unfiltered grid reaching the horizon.
        float sunPath=max(0.,dot(r,sunDir));
        vec3 glitter=mix(vec3(1.,.76,.46),vec3(1.,.48,.16),dusk);
        colour+=glitter*(pow(sunPath,196.)*.35+pow(sunPath,2570.)*1.67)*(1.-rain);
        colour+=dusk*vec3(.256,.057,.013)*pow(sunPath,42.)*(1.-.87*rain);
        // One thin retreating fringe and a broken line of incoming surf.
        // Wave displacement moves their common wet edge across the sand.
        float surf=depth+.077*sin(chop*1.87)+.053*gust+.24*(a.x+b.y-1.);
        float grains=clamp((a.x+b.x+c.x-1.39)*5.3,0.,1.);
        float fringe=1.-smoothstep(.03,.25+.1*rain,surf);
        float rolling=sin(surf*6.7+time*1.46+gust*.93);
        float foam=fringe*(.43+.61*grains)+
          smoothstep(.49,.99,rolling)*grains*.69*(1.-smoothstep(.19,1.02,surf));
        foam+=(.26+.39*rain)*smoothstep(.65,.84,a.x+b.x-.54)*detail;
        // The split bow leaves two separate contact lines. Seat even a
        // motionless boat in the surface instead of hovering above the water.
        for(int i=0;i<2;i++){
          vec2 delta=p-hulls[i].xy;
          if(dot(delta,delta)>84.) continue;
          vec2 local=vec2(dot(delta,vec2(hulls[i].z,-hulls[i].w)),dot(delta,hulls[i].wz));
          float along=local.y/(i==0 ? 3.39 : 2.79);
          float beam=i==0 ? (abs(local.x)-1.13)/.63 : local.x/1.67;
          float edge=length(vec2(beam,along*along));
          float brim=edge+.29*(a.x+b.y-1.)+.055*sin(6.*along+time*3.4);
          float shade=length(vec2(local.x*.53,along));
          colour*=1.-.53*(1.-smoothstep(.5,1.45,shade));
          float speed=abs(thrust[i]);
          float spray=(.18+.59*speed)*(.28+grains)*(1.-smoothstep(.0,.26,abs(brim-1.)));
          // Two turbulent jets feed the world-space wake ribbons. Reverse
          // thrust washes the other end of the hull.
          float aft=sign(thrust[i])*local.y-(i==0?2.1:1.94);
          float span=abs(abs(local.x)-(i==0?1.16:.87)-.22*sin(chop*2.));
          float wash=smoothstep(-.13,.68,aft)*(1.-smoothstep(.88,6.2,aft));
          wash*=1.-smoothstep(.05,.59+max(0.,aft)*.24,span+.28*(b.y-.5));
          foam+=spray+wash*(.32+grains)*speed;
        }
        vec3 crest=mix(vec3(.86,.936,.935),vec3(.45,.59,.738),dusk);
        colour=mix(colour,crest,clamp(foam,0.,.86));
        // Match the depth haze of the banks, especially above a rain squall.
        gl_FragColor=vec4(colour,1.);
        #include <fog_fragment>
        // A signed slope in the spare alpha channel lets reflected objects
        // ripple in exactly the same direction as the background sky.
        gl_FragColor.a=clamp(.28+swell.x+swell.y*.43,.07,.49);
        // Thin the sea into the actual sky colour, even from a high cockpit.
        if(range>332.) {
          vec3 horizon=pow(1.-exp(-radiance(-v)*1.44),vec3(.4545));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,horizon,smoothstep(332.,767.,range));
        }
      }`,
  });
  const mesh = new T.Mesh(seaGrid(), mat);
  mesh.frustumCulled = false;
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = level;
  scene.add(mesh);
  return (time, camera, fleet) => {
    for (const h of hulls) h.set(4096, 4096, 0, 0);
    for (const j of fleet) {
      if (!j.afloat || j.destroyed || !j.enabled) continue;
      const i = j.chassis.foil ? 0 : 1;
      hulls[i].set(j.x, j.z, Math.cos(j.yaw), Math.sin(j.yaw));
      thrust.setComponent(i, T.MathUtils.clamp(j.speed / 19, -1, 1));
    }
    uniforms.time.value = time;
    reflect(time, camera);
  };
}

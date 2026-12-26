import { twilight, throwOf, glowInMist } from "./daylight.js?rev=20261226-r2";
import {
  MAX_LINES,
  onMains,
  districtPower,
  powerUniforms,
  powerVertex,
} from "./line-power.js?rev=20261226-r2";
import { surfaceHeight } from "./core.js?rev=20261226-r2";
import { glowMap } from "./art.js?rev=20261226-r2";
const T = window.THREE;
const ports = new WeakMap();

// Capture the real fixture positions before scenery batching removes the
// sprites. A port keeps its own rig when it leaves the active scene.
export function portLights(root, layer, scene) {
  root.updateMatrixWorld(true);
  const lamps = [];
  root.traverse((o) => {
    if (!o.userData.stationLamp && !o.userData.stationLens) return;
    const p = new T.Vector3().setFromMatrixPosition(o.matrixWorld);
    const mains = (o.userData.gridFed = onMains(o, p.y));
    if (o.userData.stationLens) return;
    const color = o.material.color;
    const light = throwOf(p.y, o.scale.x, color);
    if (!light) return;
    lamps.push({
      p,
      mains,
      color: color.clone().convertSRGBToLinear().multiplyScalar(light.strength),
      ...light,
    });
  });
  const volume = new T.InstancedBufferGeometry().copy(
    new T.SphereGeometry(1, 12, 8),
  );
  const slots = lamps.length + MAX_LINES;
  const attribute = (width) =>
    new T.InstancedBufferAttribute(new Float32Array(slots * width), width);
  const source = attribute(4),
    radiance = attribute(4),
    feed = attribute(1);
  function fill(i, p, reach, color, down, mains) {
    source.setXYZW(i, p.x, p.y, p.z, reach);
    radiance.setXYZW(i, color.r, color.g, color.b, Number(down));
    feed.setX(i, Number(mains));
  }
  lamps.forEach(({ p, reach, color, down, mains }, i) =>
    fill(i, p, reach, color, down, mains),
  );
  volume.setAttribute("source", source);
  volume.setAttribute("radiance", radiance);
  volume.setAttribute("gridFed", feed);
  volume.instanceCount = lamps.length;

  // The low preset has no readable depth buffer. Keep the runway, docks
  // and navigable roads distinct with a single ground spill draw instead.
  const wash = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: glowMap(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.21,
      toneMapped: false,
    }),
    slots,
  );
  const groundFeed = attribute(1);
  wash.geometry.setAttribute("gridFed", groundFeed);
  wash.material.onBeforeCompile = (shader) => {
    glowInMist(shader);
    Object.assign(shader.uniforms, powerUniforms);
    shader.vertexShader =
      powerVertex +
      "attribute float gridFed;\n" +
      shader.vertexShader.replace(
        "#include <color_vertex>",
        `
        #include <color_vertex>
        if(gridFed>.5)vColor*=linePower(instanceMatrix[3].xz);
      `,
      );
  };
  const pose = new T.Object3D();
  pose.rotation.x = -Math.PI / 2;
  function spill(i, p, y, reach, color, mains) {
    pose.position.set(p.x, y + 0.037, p.z);
    pose.scale.setScalar(reach * 1.64);
    pose.updateMatrix();
    wash.setMatrixAt(i, pose.matrix);
    wash.setColorAt(i, color);
    groundFeed.setX(i, Number(mains));
  }
  let n = 0;
  for (const { p, reach, color, mains } of lamps) {
    if (p.y > 10) continue;
    const y = surfaceHeight(p.x, p.z);
    if (y >= 0) spill(n++, p, y, reach, color, mains);
  }
  wash.count = n;
  wash.renderOrder = -1; // let smoke attenuate the additive ground wash
  wash.frustumCulled = wash.matrixAutoUpdate = wash.visible = false;
  layer.add(wash);
  function update(deferred) {
    if (deferred) ports.set(scene, volume);
    else ports.delete(scene);
    wash.visible = !!twilight.value && !deferred;
  }

  // The service light under each switchboard's lid is visible even at
  // isolated sites. Reuse both existing draws; write only on layout changes.
  const supply = districtPower();
  const amber = new T.Color(1.29, 0.749, 0.335);
  let sockets = null;
  update.power = (g) => {
    const power = supply(g);
    const points = power && g.world.points;
    if (sockets === points) return power;
    sockets = points;
    const count = points?.length ?? 0;
    volume.instanceCount = lamps.length + count;
    wash.count = n + count;
    if (!count) return null;
    points.forEach(({ panel: p }, i) => {
      fill(
        lamps.length + i,
        { x: p.x, y: p.y + 1.23, z: p.z },
        6.25,
        amber,
        true,
        true,
      );
      spill(n + i, p, p.y, 6.25, amber, true);
    });
    for (const buffer of [
      source,
      radiance,
      feed,
      groundFeed,
      wash.instanceMatrix,
      wash.instanceColor,
    ])
      buffer.needsUpdate = true;
    return power;
  };
  return update;
}

// One additive draw for all visible lights, not one PointLight in every
// material. Rasterize the backs of the light volumes so the same pass works
// when the eye is inside. The resolved surface can be a wall, soldier,
// splintered slab, or moving tank as well as the runway itself.
export function practicalPass(renderer, uniforms, rain, ambient) {
  const stage = new T.Scene();
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
    uniforms: {
      ...uniforms,
      ...powerUniforms,
      rain,
      ambient: { value: ambient },
    },
    vertexShader:
      powerVertex +
      `
      attribute float gridFed;
      attribute vec4 source,radiance;
      varying vec4 lamp,tint;
      void main(){
        vec3 centre=(viewMatrix*vec4(source.xyz,1.)).xyz;
        lamp=vec4(centre,source.w);
        float power=gridFed>.5 ? linePower(source.xz) : 1.;
        power*=1.-smoothstep(132.,174.,-centre.z);
        if(power<=0.){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        tint=vec4(radiance.rgb*power,radiance.a);
        vec3 p=centre+position*(source.w*1.06);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec4 lamp,tint;
      uniform vec2 pixel,clip,extent;
      uniform vec3 vertical;
      uniform sampler2D colour,depthMap,ambient;
      uniform float rain;
      void main(){
        vec2 uv=gl_FragCoord.xy*pixel;
        float z=clip.x/(1.-textureLod(depthMap,uv,0.).x*clip.y);
        vec3 ray=vec3((uv*2.-1.)*extent,-1.);
        vec3 p=ray*z;
        ray=normalize(ray);
        vec3 N=normalize(cross(dFdx(p),dFdy(p)));
        vec3 L=lamp.xyz-p;
        float dist=length(L);
        if(-lamp.z>174.)discard;
        // Closest approach of this camera ray to the axis of the downlight,
        // clipped against the first opaque surface. Humidity makes the
        // cone visible in rain, even with no surface behind the lamp.
        float up=dot(ray,vertical);
        float travel=dot(lamp.xyz,ray)-up*dot(lamp.xyz,vertical);
        float t=clamp(travel/max(.04,1.-up*up),0.,length(p));
        vec3 delta=lamp.xyz-ray*t;
        float drop=dot(delta,vertical);
        float axis=length(delta-drop*vertical);
        float beam=1.-smoothstep(.04,.29+max(0.,drop)*.49,axis);
        beam*=smoothstep(.0,.48,drop)*(1.-smoothstep(0.,lamp.w*.61,drop))*tint.a;
        beam*=.026+.082*rain;
        if(dist>=lamp.w&&beam<=0.)discard;
        L/=max(.001,dist);
        float fall=max(0.,1.-dist*dist/(lamp.w*lamp.w));
        float incidence=max(0.,dot(N,L));
        float cone=mix(1.,.56+.44*smoothstep(.21,.86,dot(L,vertical)),tint.a);
        vec4 paint=textureLod(colour,uv,0.);
        vec3 H=normalize(L-ray);
        float glint=pow(max(0.,dot(N,H)),27.);
        float wet=max(rain,1.-paint.a);
        vec3 surface=(.169+paint.rgb*.75)*(.116+incidence*.884)+glint*(.088+.38*wet);
        float fog=max(0.,-lamp.z)*mix(.00418,.00775,rain);
        // The aerial-light integral also carries smoke transmittance. Do not
        // relight the silhouette of a target hidden behind a smoke screen.
        float veil=texture2D(ambient,uv).b/max(.001,min(1.,z/72.));
        float transmission=smoothstep(.02,.24,veil)*exp(-fog*fog);
        vec3 light=tint.rgb*(surface*cone*(fall*fall)+beam)*transmission;
        gl_FragColor=vec4(light*(1.-paint.rgb*.87),1.);
      }`,
  });
  const spill = new T.Mesh(new T.BufferGeometry(), material);
  spill.frustumCulled = false;
  stage.add(spill);
  return (scene, camera) => {
    if (!twilight.value) return;
    const field = ports.get(scene);
    if (!field) return;
    spill.geometry = field;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.render(stage, camera);
    } finally {
      renderer.autoClear = auto;
    }
  };
}

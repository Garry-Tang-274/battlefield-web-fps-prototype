import { noise } from "./ground.js?rev=20261226-r3";
import { maps, srgb, canvasMap, model } from "./art.js?rev=20261226-r3";
import { sign } from "./scenery.js?rev=20261226-r3";
import { islands, beacon } from "./horizon.js?rev=20261226-r3";
import { ocean } from "./sea.js?rev=20261226-r3";
import { rng } from "./core.js?rev=20261226-r3";
import { queuePrograms } from "./staging.js?rev=20261226-r3";
import {
  twilight,
  portTime,
  afternoon,
  sundown,
} from "./daylight.js?rev=20261226-r3";
const T = window.THREE;

// Sky, wet ground, ocean and both lighting rigs share the same solar direction.
export const sunlight = new T.Vector3(...afternoon.sun).normalize();

const skyFunctions = `
uniform sampler2D panorama,stormSky;
uniform vec3 sunDir;
uniform float rain,cloudDrift,dusk;
// The sky probe, sea reflection, ridge haze and visible sky all evaluate
// the same radiance. The low sun only grazes the western cloud undersides;
// the opposite shore is already in blue hour.
vec3 evening(vec3 d, vec3 photo, float f){
  float lift=max(0.,d.y);
  float marine=exp(-5.1*lift);
  float strip=exp(-8.7*abs(lift-.045));
  float west=f*f*f;
  float core=pow(f,27.);
  float edge=pow(f,215.);
  float glow=exp(-140.*abs(lift-.088)*abs(lift-.088));
  vec3 blue=mix(vec3(.005,.016,.057),vec3(.128,.226,.385),marine);
  vec3 peach=vec3(1.04,.196,.052)*strip*(.107+.92*west+.91*core);
  vec3 c=blue*(1.-vec3(.28,.53,.72)*west*marine)+peach;
  float ice=smoothstep(.025,.214,photo.r-.88*photo.b+.117);
  float grey=dot(photo,vec3(.47,.44,.09));
  float shade=1.-smoothstep(.68,.942,grey);
  float cloud=clamp(ice*1.48+shade*.42,0.,1.);
  float density=clamp(.08+pow(grey,5.)*.87,.02,1.);
  vec3 veil=mix(vec3(.032,.059,.144),vec3(.256,.206,.279),density);
  veil*=.29+.85*marine+.32*west;
  vec3 rim=vec3(1.37,.292,.087)*(.29+.91*west)*exp(-lift*3.56);
  veil+=rim*pow(ice,3.)*density;
  c=mix(c,veil,cloud*(.67+.24*shade));
  c+=vec3(.73,.104,.022)*glow*west*(.27+.61*core)*density;
  float gap=1.-shade*.81;
  c+=vec3(1.,.312,.053)*(.66*core+1.76*edge+1.38*pow(f,1820.))*gap;
  float disk=1.-smoothstep(.011,.013,length(d-sunDir));
  c+=vec3(23.,11.,2.46)*disk*gap;
  return c;
}
vec3 closingStorm(vec3 d,vec3 photo,float f){
  float high=max(0.,d.y);
  float fog=exp(-9.5*high);
  float depth=dot(photo,vec3(.36,.53,.11));
  vec3 storm=vec3(.012,.021,.049)+vec3(.088,.123,.203)*pow(depth,5.);
  storm*=.57+1.16*smoothstep(.51,.96,depth);
  storm+=vec3(.04,.071,.087)*fog;
  // A slit of light above the waterline persists under the cloud bank.
  float strip=exp(-34.*abs(high-.039))*(.33+.85*smoothstep(.4,.79,depth));
  float west=f*f*f;
  storm+=vec3(.578,.123,.033)*strip*(.098+.84*west);
  storm+=vec3(.24,.045,.023)*pow(f,17.)*pow(photo.r,4.);
  return storm;
}
vec3 radiance(vec3 d){
  vec2 forward=normalize(sunDir.xz);
  // Also unwrap the back of the panorama. Taking a derivative through
  // atan's branch cut otherwise produces a visible single-pixel mip seam.
  vec2 heading=vec2(dot(d.xz,vec2(-forward.y,forward.x)),dot(d.xz,forward));
  float angle=atan(heading.x,heading.y);
  float reversed=atan(-heading.x,-heading.y)+3.14159265;
  float altitude=asin(clamp(d.y,-1.,1.))/3.14159265;
  float h=altitude*(.37+1.26*abs(altitude));
  // Let the high clouds cross the sun slowly. Both sides of the seam, the
  // sea and the far ridges must sample exactly the same drifting panorama.
  vec2 front=vec2(angle*.15915494+cloudDrift,.503+max(0.,h));
  vec2 back=vec2(reversed*.15915494+cloudDrift,front.y);
  float f=max(0.,dot(d,sunDir));
  vec3 light=vec3(0.);
  if(rain<1.){
    vec3 a=texture2D(panorama,front+vec2(.606,0.)).rgb;
    vec3 b=texture2D(panorama,back+vec2(.606,0.)).rgb;
    vec3 photo=heading.y<0.?b:a;
    // Recover the contrast of the cloud edges in the bright, LDR photograph.
    // An amber forward lobe sits below the cold skylight, with a tight core
    // rather than an entire quadrant clipping to white when looking west.
    float forwardLight=pow(f,3.8);
    float low=1.-smoothstep(.04,.48,d.y);
    float cloud=smoothstep(.59,.97,dot(photo,vec3(.32,.55,.13)));
    vec3 daylight=pow(photo,vec3(4.12,3.71,3.37))*vec3(.63,.85,1.16);
    vec3 rim=mix(vec3(.55,.64,.72),vec3(1.55,.915,.49),cloud);
    if(dusk>.5) light=evening(d,photo,f);
    else{
      light=daylight*mix(vec3(1.),rim,forwardLight);
      light+=vec3(.26,.12,.048)*low*(.28+forwardLight);
      light+=vec3(1.,.49,.17)*(.45*pow(f,47.)+.96*pow(f,514.));
      light+=vec3(1.,.81,.5)*(3.6*pow(f,4780.)+11.*pow(f,21700.));
    }
  }
  if(rain>0.){
    // Keep both panoramas registered to their own sun. A bank of cloud
    // shades the western sky first, including its reflection on the sea.
    vec3 a=texture2D(stormSky,front+vec2(.465,0.)).rgb;
    vec3 b=texture2D(stormSky,back+vec2(.465,0.)).rgb;
    vec3 photo=heading.y<0.?b:a;
    float layer=pow(max(.01,dot(photo,vec3(.25,.61,.14))),5.4);
    vec3 storm=vec3(.019,.041,.063)+layer*vec3(.9,1.08,1.29);
    storm+=vec3(.167,.143,.094)*pow(f,7.)+vec3(.095,.111,.13)*exp(-d.y*9.);
    float cloud=rain-.93*d.x*rain*(1.-rain);
    if(dusk>.5)storm=closingStorm(d,photo,f);
    light=mix(light,storm,smoothstep(.0,1.,cloud));
  }
  vec3 shore=vec3(.082,.091,.085)+vec3(.026,.032,.031)*pow(max(0.,d.y+1.),8.);
  // At flight altitude the distant ocean looks into the lower hemisphere.
  // Carry the marine haze below the skyline, leaving the dim ground bounce
  // at steep angles for the light probe. Water and sky sample the same ray.
  vec3 marine=mix(vec3(.348,.496,.575),vec3(.133,.19,.245),rain);
  marine+=(1.-rain)*vec3(.145,.068,.022)*pow(f,4.);
  if(dusk>.5)marine=vec3(.046,.084,.172)+vec3(.198,.044,.024)*(1.-.77*rain)*pow(f,4.);
  shore=mix(shore,marine,smoothstep(-.45,-.16,d.y));
  return mix(shore,light,smoothstep(-.075,.016,d.y));
}
vec3 skyColour(vec3 ray) {
  return pow(1.-exp(-radiance(ray)*1.44),vec3(.4545));
}`;

function skyDome(state, probe = false) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    toneMapped: false,
    uniforms: { ...state, sunDir: { value: sunlight } },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader: `
      varying vec3 ray;
      ${skyFunctions}
      void main(){
        vec3 sky=radiance(normalize(ray));
        ${
          probe
            ? "gl_FragColor=linearToOutputTexel(vec4(sky*1.42,1.));"
            : `
          // Keep bright clouds textured right up to the warm solar halo.
          vec3 soft=1.0-exp(-sky*1.44);
          gl_FragColor=vec4(pow(soft,vec3(.4545)),1.);
        `
        }
      }`,
  });
  const sky = new T.Mesh(new T.SphereGeometry(5, 48, 32), mat);
  sky.frustumCulled = false;
  sky.renderOrder = 500;
  return sky;
}

export function smokeTexture() {
  if (!maps.has("smoke"))
    maps.set(
      "smoke",
      canvasMap(256, 256, (c) => {
        const image = c.createImageData(256, 256);
        for (let i = 0; i < 256 * 256; i++) {
          const x = (i % 256) - 128,
            y = Math.floor(i / 256) - 128;
          const r = Math.hypot(x, y) / 127;
          const drift = noise(x * 0.021 + 76, y * 0.024 + 17);
          const a = x * 0.039 + drift * 2,
            b = y * 0.041 + drift;
          let cotton = 0;
          for (let k = 1; k < 23; k *= 2)
            cotton += (Math.abs(noise(a * k, b * k) - 0.46) * 1.73) / k;
          const opacity =
            (1.28 - r * 1.7 + drift * 0.43 - cotton * 0.49) *
            Math.min(1, (1 - r) * 4);
          const value = 191 + (drift - 0.5) * 68 - cotton * 53 - y * 0.28;
          image.data[i * 4] =
            image.data[i * 4 + 1] =
            image.data[i * 4 + 2] =
              value;
          image.data[i * 4 + 3] = r >= 1 ? 0 : 255 * opacity;
        }
        c.putImageData(image, 0, 0);
      }),
    );
  return maps.get("smoke");
}

// One draw per column. Keep particles in local space so their reflection in
// the channel has the same turbulence and changing wind direction.
function plume(clock, rain) {
  const random = rng(8027),
    points = [],
    uv = [],
    indices = [];
  for (let i = 0; i < 54; i++) {
    const spark = i >= 18,
      phase = spark ? (i - 18) / 36 : i / 18;
    const side = random() - 0.5;
    for (let j = 0; j < 4; j++) points.push(phase, side, Number(spark));
    uv.push(0, 0, 1, 0, 0, 1, 1, 1);
    const k = i * 4;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.boundingSphere = new T.Sphere(new T.Vector3(0.45, 0.62, 0), 1.24);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: {
      time: clock,
      rain,
      dusk: twilight,
      smoke: { value: smokeTexture() },
      sunDir: { value: sunlight },
    },
    vertexShader: `
      uniform float time,rain,dusk;
      uniform vec3 sunDir;
      varying vec2 tex;
      varying vec4 tint;
      void main(){
        float h=length(modelMatrix[1].xyz);
        vec3 base=modelMatrix[3].xyz;
        float phase=position.x,side=position.y;
        bool spark=position.z>.5;
        float t=fract(phase+base.x*.061+time*(spark?.46:.048));
        float lift=t*h;
        float spread=h*(.22+.74*t);
        float sway=sin(lift*.32-time*1.13+base.x*.11);
        vec3 drift=vec3(t*lift*(.74+rain*.88),.51+lift,3.*t)+
          vec3(side*spread*.34+.59*sway*t,0.,side*4.);
        vec2 size=vec2(spread,spread*(1.+.27*t));
        if(spark){
          float flight=8.+6.*side;
          drift=vec3(side*4.4+t*t*4.,.6+t*flight,cos(phase*119.)*1.72);
          drift.xz+=.49*vec2(cos(time*3.4+side*21.),sin(time*2.3+phase*17.));
          size=vec2(.108,.235);
        }
        vec4 p=viewMatrix*vec4(base+drift,1.);
        p.xy+=(uv-.5)*size;
        float angle=phase*17.+time*.107;
        tex=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*(uv-.5)+.5;
        vec2 sun=(viewMatrix*vec4(sunDir,0.)).xy;
        float rim=max(0.,dot((uv-.5)*2.,sun));
        vec3 colour=vec3(.152,.166,.184)+(.43*rim+.18*t)*mix(vec3(1.,.78,.5),vec3(.73,.85,1.),rain);
        colour=mix(colour,vec3(.067,.084,.139)+(.38*rim+.14*t)*mix(vec3(1.,.49,.18),vec3(.49,.63,.89),rain),dusk);
        colour+=vec3(.79,.199,.037)*exp(-lift*mix(.43,.29,dusk))*(1.-.66*rain);
        float a=.86*(1.-t)*smoothstep(0.,.087,t);
        if(spark){
          colour=vec3(1.62,.9,.267);
          a=2.*sin(3.14159*t)*(1.-rain)*(1.-smoothstep(47.,132.,-p.z));
        }
        float fog=p.z*mix(.00387,.0079,rain);
        tint=vec4(colour,a*exp(-fog*fog));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D smoke;
      varying vec2 tex;
      varying vec4 tint;
      void main(){
        vec4 s=texture2D(smoke,tex);
        gl_FragColor=vec4(tint.rgb*(.42+.85*s.r),min(1.,s.a*tint.a));
      }`,
  });
  return new T.Mesh(g, mat);
}

// A warped, tapered sheet stays rooted to each tank lid and the wreck.
function distantFires(scene, cargo, rain) {
  const clock = { value: 0 };
  const soot = plume(clock, rain);
  const burn = new T.ShaderMaterial({
    uniforms: { time: clock, rain },
    vertexShader: `
      varying vec2 tex;
      varying float phase;
      varying float visibility;
      uniform float rain;
      void main(){
        phase=modelMatrix[3].x;
        tex=uv;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        float fog=p.z*mix(.00387,.0079,rain);
        visibility=exp(-fog*fog)*(1.-.32*rain);
        p.xy+=vec2((uv.x-.5)*9.,uv.y*6.1-.32);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 tex;
      varying float phase;
      varying float visibility;
      uniform float time;
      float hash(vec2 x){
        vec3 v=fract(x.xyx*vec3(.11369,.13787,.1187));
        v+=dot(v,v.yzx+19.19);
        return fract((v.x+v.y)*v.z);
      }
      float fbm(vec2 x){
        vec2 p=floor(x),f=fract(x);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),
          mix(hash(p+vec2(0.,1.)),hash(p+vec2(1.)),f.x),f.y);
      }
      void main(){
        vec2 p=vec2((tex.x-.5)*2.,tex.y);
        vec2 t=p*vec2(6.7,4.3)+vec2(phase-time*.41,-time*2.27);
        float f=fbm(t)+.55*fbm(t*2.1)+.25*fbm(t*4.34);
        float heat=clamp(1.17+.93*(f-.87)-p.y*1.68-abs(p.x-.17*p.y)*1.19,0.,1.);
        float glow=max(0.,1.-length(p));
        float a=heat*.83+glow*glow*.43;
        vec3 colour=mix(vec3(1.,.176,.011),vec3(1.,.949,.465),heat*heat);
        gl_FragColor=vec4(colour,a*visibility);
      }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sheet = new T.PlaneGeometry(9, 6);
  for (const [x, y, z, h] of [
    [-38.51, 9.12, -91, 34],
    [92.8, 9.1, -37, 23],
    [cargo.x, cargo.y, cargo.z, 29],
    [29, 9.18, 93, 26],
  ]) {
    const column = soot.clone();
    column.position.set(x, y, z);
    column.scale.setScalar(h);
    scene.add(column);
    const fire = new T.Mesh(sheet, burn);
    fire.position.set(x, y, z);
    // Keep normal back-to-front ordering: a nearby smoke screen must also
    // obscure flames on the opposite shore, not just the opaque tank lid.
    scene.add(fire);
  }
  return (time) => {
    clock.value = time;
  };
}

// Distant shearwaters turn above the headlands. One draw for the flock;
// each wing bends at the wrist and settles into a glide between beats.
function seabirds(coast, rain) {
  const random = rng(728);
  const position = [],
    route = [],
    tone = [];
  for (const [x, z, r, n] of [
    [-96, 18, 34, 5],
    [79, -88, 46, 7],
    [112, 44, 31, 4],
    [-36, -87, 43, 5],
  ]) {
    for (let i = 0; i < n; i++) {
      const origin = [
        x + (random() - 0.5) * 8,
        z + (random() - 0.5) * 8,
        r + 8 * random(),
        x * 0.16 + i * 0.072,
      ];
      function triangle(a, b, c, shade) {
        for (const vertex of [a, b, c]) {
          position.push(...vertex);
          route.push(...origin);
          tone.push(shade);
        }
      }
      for (const side of [-1, 1]) {
        const neck = [0, 0.035, -0.238],
          tail = [side * 0.089, -0.025, 0.251];
        const root = [side * 0.061, 0.044, -0.099],
          back = [side * 0.042, 0.015, 0.125];
        const wrist = [side * 0.397, 0.148, -0.137],
          elbow = [side * 0.42, 0.123, 0.014];
        const tip = [side * 0.802, -0.019, 0.146];
        triangle(neck, tail, [0, -0.07, 0.024], 0.57);
        triangle(neck, tail, root, 0.89);
        triangle(root, back, wrist, 0.82);
        triangle(back, elbow, wrist, 0.71);
        triangle(elbow, wrist, tip, 0.22);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("route", new T.Float32BufferAttribute(route, 4));
  g.setAttribute("tone", new T.Float32BufferAttribute(tone, 1));
  const clock = { value: 0 };
  const m = new T.ShaderMaterial({
    uniforms: { clock, rain, dusk: twilight },
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: `
      attribute vec4 route;
      attribute float tone;
      uniform float clock;
      uniform float rain,dusk;
      varying vec3 tint;
      void main(){
        float t=route.w+clock*.219;
        vec2 right=vec2(cos(t),sin(t));
        vec2 forward=vec2(-right.y,right.x);
        float spread=abs(position.x);
        float salt=route.x*.61;
        float beat=clock*16.+salt;
        float flap=sin(beat-spread*.84)*smoothstep(.25,.79,sin(clock*1.3+salt));
        float bank=.24+.21*sin(1.8*t)+flap*.5*sign(position.x);
        float y=position.y+position.x*sin(bank)+.5+2.1*cos(salt+clock*.78);
        vec2 p=route.xy+right*(route.z+position.x*cos(bank))-forward*position.z;
        vec3 world=vec3(p.x,y+19.+.15*route.z+4.*sin(2.*t),p.y);
        float d=distance(cameraPosition,world);
        vec3 fog=mix(vec3(.68,.73,.76),vec3(.49,.58,.66),rain);
        vec3 base=vec3(.68,.665,.62)*tone*(.91-.35*rain);
        base*=1.-dusk*.63;
        fog*=mix(vec3(1.),vec3(.52,.58,.71),dusk);
        tint=mix(base,fog,1.-exp(-d*mix(.0035,.009,rain)));
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:
      "varying vec3 tint; void main(){gl_FragColor=vec4(tint,1.);}",
  });
  const flock = new T.Mesh(g, m);
  flock.frustumCulled = false;
  coast.add(flock);
  return (time) => {
    clock.value = time;
  };
}

// r128's fromScene probes are RGBE cubeUV atlases. Blend the decoded light,
// never the shared exponent in alpha. Only redraw the atlas on a new step;
// rebuilding the PMREM on every frame would stall the game.
function skyReflections(renderer, pairs) {
  const [clear, storm] = pairs[0];
  const atlas = new T.WebGLRenderTarget(clear.width, clear.height, {
    encoding: clear.texture.encoding,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    generateMipmaps: false,
    depthBuffer: false,
  });
  atlas.texture.mapping = clear.texture.mapping;
  const blend = { value: 0 };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        fair: { value: clear.texture },
        storm: { value: storm.texture },
        blend,
      },
      vertexShader: `
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `
      varying vec2 coord;
      uniform sampler2D fair,storm;
      uniform float blend;
      void main(){
        vec4 a=RGBEToLinear(texture2D(fair,coord));
        vec4 b=RGBEToLinear(texture2D(storm,coord));
        gl_FragColor=LinearToRGBE(mix(a,b,blend));
      }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  quad.frustumCulled = false;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function probe(wet, night = 0) {
    const level = Math.round(wet * 128) / 128;
    const [a, b] = pairs[night];
    if (level === 0) return a.texture;
    if (level === 1) return b.texture;
    const u = quad.material.uniforms;
    if (blend.value !== level || u.fair.value !== a.texture) {
      u.fair.value = a.texture;
      u.storm.value = b.texture;
      blend.value = level;
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(atlas);
      renderer.render(quad, camera);
      renderer.setRenderTarget(previous);
    }
    return atlas.texture;
  }
  probe(0.5); // Compile and allocate before the first in-game weather change.
  return probe;
}

// Start the expensive sky filter while models and images are in flight.
// No pixels are sampled until the real panoramas are bound in atmosphere.
export function prepareSky(renderer, rain) {
  const state = {
    rain,
    dusk: twilight,
    cloudDrift: { value: 0 },
    panorama: { value: null },
    stormSky: { value: null },
  };
  const probe = new T.Scene(),
    dome = skyDome(state, true);
  probe.add(dome);
  let pmrem;
  const finish = queuePrograms(renderer, () => {
    pmrem = new T.PMREMGenerator(renderer);
    // Match the RGBE target used internally by PMREMGenerator.fromScene.
    const encoding = renderer.outputEncoding;
    try {
      renderer.outputEncoding = T.RGBEEncoding;
      renderer.compile(probe, new T.PerspectiveCamera());
    } finally {
      renderer.outputEncoding = encoding;
    }
  });
  return { finish, state, probe, dome, pmrem };
}

export function atmosphere(
  scene,
  renderer,
  rain,
  skyProbe = prepareSky(renderer, rain),
) {
  const { finish, state, probe, dome, pmrem } = skyProbe;
  finish();
  state.panorama.value = maps.get("cloudbreak");
  state.stormSky.value = maps.get("squall");
  // One pair per solar position, one shared transition atlas. Do this
  // during staging, never in combat or while sliding the weather front.
  const pairs = [afternoon, sundown].map((profile, i) => {
    sunlight.set(...profile.sun).normalize();
    twilight.value = i;
    return [0, 1].map((wet) => {
      rain.value = wet;
      return pmrem.fromScene(probe);
    });
  });
  sunlight.set(...afternoon.sun).normalize();
  twilight.value = 0;
  rain.value = 0;
  pmrem.dispose();
  const reflections = skyReflections(renderer, pairs);
  dome.geometry.dispose();
  dome.material.dispose();
  scene.environment = reflections(0);
  scene.fog = new T.FogExp2(0xa3b9c8, 0.00387);
  // A self-contained reflection scene avoids a second traversal of every
  // soldier, vehicle, building and particle in the active theatre.
  const coast = new T.Scene();
  coast.fog = scene.fog;
  coast.environment = scene.environment;
  scene.add(coast);
  coast.add(skyDome(state));
  const { chart, mist } = islands(coast, state, sunlight, skyFunctions);
  const lantern = beacon(coast, rain);
  const birds = seabirds(coast, rain);
  const wreck = model("coaster");
  wreck.position.set(140, -3.26, 51);
  wreck.rotation.set(-0.059, -0.105, 0.106, "YXZ");
  sign(
    wreck,
    "KESTREL    /    07",
    -6.53,
    2.84,
    5.96,
    6.56,
    1.24,
    -Math.PI * 0.5,
    "#1a2a37",
    "#d8cfab",
  );
  coast.add(wreck);
  wreck.updateMatrixWorld(true);
  const cargo = wreck.localToWorld(new T.Vector3(-2.7, 7.62, -4));
  const smoke = distantFires(coast, cargo, rain);
  const sea = ocean(
    scene,
    renderer,
    { ...state, reefs: { value: chart } },
    sunlight,
    skyFunctions,
    coast,
  );
  const hemi = new T.HemisphereLight(0xb4d7ff, 0x948679, 0.31);
  const sun = new T.DirectionalLight(srgb(0xffd6a3), 2.42);
  sun.position.copy(sunlight).multiplyScalar(203);
  sun.castShadow = true;
  const res = Math.min(renderer.capabilities.maxTextureSize, 4096);
  sun.shadow.mapSize.set(res, res);
  Object.assign(sun.shadow.camera, {
    left: -115,
    right: 115,
    top: 70,
    bottom: -70,
    near: 52,
    far: 360,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.000077;
  coast.add(hemi, sun, sun.target);
  coast.traverse((object) => {
    if (!object.userData.ridge) object.layers.enable(1);
  });
  // Keep a high-density shadow region around the active camera. Quantize
  // in light space, not world X/Z, so straight edges do not crawl when moving.
  const up = new T.Vector3(0, 1, 0);
  const right = new T.Vector3().crossVectors(up, sunlight).normalize();
  const above = new T.Vector3().crossVectors(sunlight, right);
  const focus = new T.Vector3();
  function follow(camera) {
    if (!sun.castShadow) return;
    const loc = camera.position;
    focus.set(loc.x, 0, loc.z);
    const n = sun.shadow.mapSize.x;
    for (const [axis, width] of [
      [right, 230],
      [above, 140],
    ]) {
      const d = focus.dot(axis),
        step = width / n;
      focus.addScaledVector(axis, Math.round(d / step) * step - d);
    }
    sun.position.copy(focus).addScaledVector(sunlight, 203);
    sun.target.position.copy(focus);
  }
  const sky = [afternoon, sundown].map((profile) => ({
    ...profile,
    direct: profile.direct.map(srgb),
    mist: profile.mist.map((h) => new T.Color(h)),
    bounce: profile.bounce.map((h) => new T.Color(h)),
  }));
  function forecast(wet, dusk = false) {
    const slot = Number(dusk);
    const profile = sky[slot];
    if (slot !== twilight.value) {
      twilight.value = slot;
      sunlight.set(...profile.sun).normalize();
      right.crossVectors(up, sunlight).normalize();
      above.crossVectors(sunlight, right);
      sun.position.copy(sun.target.position).addScaledVector(sunlight, 203);
      renderer.shadowMap.needsUpdate = true;
    }
    const lerp = ([a, b]) => a + (b - a) * wet;
    rain.value = wet;
    coast.environment = scene.environment = reflections(wet, slot);
    scene.fog.density = lerp(profile.density);
    scene.fog.color.lerpColors(...profile.mist, wet);
    sun.color.lerpColors(...profile.direct, wet);
    sun.intensity = lerp(profile.key);
    hemi.color.setHex(profile.sky);
    hemi.intensity = lerp(profile.fill);
    hemi.groundColor.lerpColors(...profile.bounce, wet);
  }
  return {
    sun,
    coast,
    forecast,
    update(time, camera, seaTime, fleet) {
      portTime.value = time;
      state.cloudDrift.value = 0.016 * Math.sin(time * 0.021);
      follow(camera);
      smoke(time);
      birds(time);
      mist(time);
      lantern(time, camera);
      sea(seaTime, camera, fleet);
    },
  };
}

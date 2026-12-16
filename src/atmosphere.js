import { noise } from "./ground.js?rev=20261216-r8";
import { maps, srgb, canvasMap, model } from "./art.js?rev=20261216-r8";
import { sign } from "./scenery.js?rev=20261216-r8";
import { islands, beacon } from "./horizon.js?rev=20261216-r8";
import { ocean } from "./sea.js?rev=20261216-r8";
import { rng } from "./core.js?rev=20261216-r8";
const T = window.THREE;

// Sky, wet ground, ocean and both lighting rigs share the same solar direction.
export const sunlight = new T.Vector3(-0.62, 0.343, -0.78).normalize();

const skyFunctions = `
uniform sampler2D panorama,stormSky;
uniform vec3 sunDir;
uniform float rain;
vec3 radiance(vec3 d){
  vec2 forward=normalize(sunDir.xz);
  // Also unwrap the back of the panorama. Taking a derivative through
  // atan's branch cut otherwise produces a visible single-pixel mip seam.
  vec2 heading=vec2(dot(d.xz,vec2(-forward.y,forward.x)),dot(d.xz,forward));
  float angle=atan(heading.x,heading.y);
  float reversed=atan(-heading.x,-heading.y)+3.14159265;
  float altitude=asin(clamp(d.y,-1.,1.))/3.14159265;
  float h=altitude*(.37+1.26*abs(altitude));
  vec2 front=vec2(angle*.15915494,.503+max(0.,h));
  vec2 back=vec2(reversed*.15915494,front.y);
  float f=max(0.,dot(d,sunDir));
  vec3 light=vec3(0.);
  if(rain<1.){
    vec3 a=texture2D(panorama,front+vec2(.606,0.)).rgb;
    vec3 b=texture2D(panorama,back+vec2(.606,0.)).rgb;
    vec3 photo=heading.y<0.?b:a;
    light=pow(max(photo,vec3(.0)),vec3(2.65))*vec3(.84,.96,1.08);
    light*=mix(vec3(1.),vec3(1.55,1.10,.73),pow(f,4.));
    light+=vec3(1.,.61,.29)*(.51*pow(f,54.)+2.3*pow(f,740.)+12.*pow(f,11500.));
  }
  if(rain>0.){
    // Keep both panoramas registered to their own sun. A bank of cloud
    // shades the western sky first, including its reflection on the sea.
    vec3 a=texture2D(stormSky,front+vec2(.465,0.)).rgb;
    vec3 b=texture2D(stormSky,back+vec2(.465,0.)).rgb;
    float layer=pow(max(.01,dot(heading.y<0.?b:a,vec3(.25,.61,.14))),5.4);
    vec3 storm=vec3(.021,.047,.071)+layer*vec3(.817,1.03,1.31);
    storm+=vec3(.152,.136,.094)*pow(f,7.)+vec3(.095,.111,.13)*exp(-d.y*9.);
    float cloud=rain-.93*d.x*rain*(1.-rain);
    light=mix(light,storm,smoothstep(.0,1.,cloud));
  }
  vec3 shore=vec3(.082,.091,.085)+vec3(.026,.032,.031)*pow(max(0.,d.y+1.),8.);
  // At flight altitude the distant ocean looks into the lower hemisphere.
  // Carry the marine haze below the skyline, leaving the dim ground bounce
  // at steep angles for the light probe. Water and sky sample the same ray.
  vec3 marine=mix(vec3(.348,.496,.575),vec3(.133,.19,.245),rain);
  marine+=(1.-rain)*vec3(.145,.068,.022)*pow(f,4.);
  shore=mix(shore,marine,smoothstep(-.45,-.16,d.y));
  return mix(shore,light,smoothstep(-.075,.016,d.y));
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
            ? "gl_FragColor=linearToOutputTexel(vec4(sky*1.24,1.));"
            : `
          // Keep bright clouds textured right up to the warm solar halo.
          vec3 soft=1.0-exp(-sky*1.57);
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

// Handful of distant hot spots, each fixed to a tank lid or the wreck.
// A warped, tapered sheet stays rooted under the wind-driven column.
function distantFires(scene, cargo) {
  const pieces = [],
    random = rng(8027),
    clock = { value: 0 };
  const burn = new T.ShaderMaterial({
    uniforms: { time: clock },
    vertexShader: `
      varying vec2 tex;
      varying float phase;
      void main(){
        phase=modelMatrix[3].x;
        tex=uv;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=vec2((uv.x-.5)*9.,uv.y*6.1-.32);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 tex;
      varying float phase;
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
        gl_FragColor=vec4(colour,a);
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
    for (let i = 0; i < 14; i++) {
      const material = new T.SpriteMaterial({
        map: smokeTexture(),
        transparent: true,
        depthWrite: false,
        rotation: random() * 6.28,
        color: srgb(0x43423e),
        opacity: 0.25,
      });
      const sprite = new T.Sprite(material);
      scene.add(sprite);
      pieces.push({
        sprite,
        x,
        y,
        z,
        h,
        offset: i / 14 + random() * 0.024,
        side: random() - 0.5,
      });
    }
    const fire = new T.Mesh(sheet, burn);
    fire.position.set(x, y, z);
    fire.renderOrder = 1;
    scene.add(fire);
  }
  return (time) => {
    clock.value = time;
    for (const { sprite, x, y, z, h, offset, side } of pieces) {
      const t = (time * 0.058 + offset) % 1,
        size = h * (0.21 + 0.64 * t);
      sprite.position.set(
        x + t * t * h * 0.73 + side * size * 0.37,
        y + 0.46 + t * h,
        z + t * 3 + side * 4,
      );
      sprite.scale.set(size, size * (1 + t * 0.38), 1);
      sprite.material.rotation = offset * 17 + time * 0.087;
      sprite.material.opacity = 0.65 * (1 - t) * Math.min(1, t * 13);
    }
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
    uniforms: { clock, rain },
    side: T.DoubleSide,
    toneMapped: false,
    vertexShader: `
      attribute vec4 route;
      attribute float tone;
      uniform float clock;
      uniform float rain;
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
function skyReflections(renderer, clear, storm) {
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
  function probe(wet) {
    const level = Math.round(wet * 128) / 128;
    if (level === 0) return clear.texture;
    if (level === 1) return storm.texture;
    if (blend.value !== level) {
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

export function atmosphere(scene, renderer, rain) {
  // Capture the actual sky in a filtered HDR probe; no runtime CDN or large raw HDR download.
  const state = {
    rain,
    panorama: { value: maps.get("cloudbreak") },
    stormSky: { value: maps.get("squall") },
  };
  const probe = new T.Scene(),
    dome = skyDome(state, true);
  probe.add(dome);
  const pmrem = new T.PMREMGenerator(renderer);
  const clear = pmrem.fromScene(probe);
  rain.value = 1;
  const storm = pmrem.fromScene(probe);
  rain.value = 0;
  pmrem.dispose();
  const reflections = skyReflections(renderer, clear, storm);
  dome.geometry.dispose();
  dome.material.dispose();
  scene.environment = clear.texture;
  scene.fog = new T.FogExp2(0xb3c2cb, 0.00358);
  // A self-contained reflection scene avoids a second traversal of every
  // soldier, vehicle, building and particle in the active theatre.
  const coast = new T.Scene();
  coast.fog = scene.fog;
  coast.environment = scene.environment;
  scene.add(coast);
  coast.add(skyDome(state));
  const mist = islands(coast, state, sunlight, skyFunctions);
  const lantern = beacon(coast);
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
  const smoke = distantFires(coast, cargo);
  const sea = ocean(scene, renderer, state, sunlight, skyFunctions, coast);
  const hemi = new T.HemisphereLight(0xc3dbff, 0x8c7c6e, 0.26);
  const sun = new T.DirectionalLight(srgb(0xffdfb0), 2.58);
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
  const right = new T.Vector3()
    .crossVectors(new T.Vector3(0, 1, 0), sunlight)
    .normalize();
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
  const drySun = srgb(0xffdfb0),
    cloudSun = srgb(0xe6edf3);
  const cloudFog = new T.Color(0x8ca4b1),
    cloudGround = new T.Color(0x657079);
  function forecast(wet) {
    rain.value = wet;
    coast.environment = scene.environment = reflections(wet);
    scene.fog.density = 0.00358 + wet * 0.00432;
    scene.fog.color.setHex(0xb3c2cb).lerp(cloudFog, wet);
    sun.color.copy(drySun).lerp(cloudSun, wet);
    sun.intensity = 2.58 - 1.5 * wet;
    hemi.intensity = 0.26 + 0.23 * wet;
    hemi.groundColor.setHex(0x8c7c6e).lerp(cloudGround, wet);
  }
  return {
    sun,
    coast,
    forecast,
    update(time, camera, seaTime, fleet) {
      follow(camera);
      smoke(time);
      birds(time);
      mist(time);
      lantern(time, camera);
      sea(seaTime, camera, fleet);
    },
  };
}

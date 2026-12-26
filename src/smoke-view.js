import { rng } from "./core.js?rev=20261226-r2";
import { CLOUD_HEIGHT, MAX_CLOUDS } from "./smoke.js?rev=20261226-r2";
import { twilight } from "./daylight.js?rev=20261226-r2";

const T = window.THREE;
const SLICES = 16;

// Camera-facing sections, far to near in one draw per cloud. Depth testing
// clips each section against the actual scene, including on WebGL 1. Local
// coordinates keep the swirls attached to the cloud when the camera turns.
function sections() {
  const xy = [],
    faces = [];
  for (let n = 0; n < SLICES; n++) {
    const i = n * 4;
    const z = (2 * n + 1) / SLICES - 1;
    const r = Math.sqrt(1 - z * z);
    xy.push(-r, -r, z, r, -r, z, r, r, z, -r, r, z);
    faces.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xy, 3));
  g.setIndex(faces);
  return g;
}

function mist() {
  const random = rng(5723);
  const data = new Uint8Array(256 * 256 * 4);
  // A repeating atlas. The next noise plane is offset by a prime number
  // of cells; store it in G to interpolate two planes with one lookup.
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 256 * random();
    data[i + 3] = 255;
  }
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++)
      data[(y * 256 + x) * 4 + 1] =
        data[(((y + 37) % 256) * 256 + ((x + 17) % 256)) * 4];
  const map = new T.DataTexture(data, 256, 256);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

const vertexShader = `
  uniform float size;
  varying vec3 q;
  varying float depth;
  void main(){
    vec3 centre = modelViewMatrix[3].xyz;
    vec3 slice = position;
    depth = -(centre.z+slice.z*size);
    q = slice * mat3(viewMatrix);
    gl_Position = projectionMatrix * vec4(centre+slice*size,1.);
  }
`;
const fragmentShader = `
  varying vec3 q;
  varying float depth;
  uniform float size;
  uniform float strength;
  uniform float age;
  uniform float seed;
  uniform float wet;
  uniform float dusk;
  uniform sampler2D mist;
  float noise3(vec3 pos){
    vec3 k = floor(pos);
    vec3 f = fract(pos);
    f = f*f*(3.-2.*f);
    vec2 uv = (k.xy + f.xy + vec2(17.,37.)*k.z + .5)/256.;
    vec2 samples = texture2D(mist,uv).rg;
    return mix(samples.x,samples.y,f.z);
  }
  void main() {
    vec3 rel = q/vec3(1.,${CLOUD_HEIGHT},1.);
    float rr = dot(rel,rel);
    if(rr>1.04)discard;
    vec3 p = rel*3.1-vec3(.12,.19,.06)*age+vec3(31.,7.,19.)*seed;
    float n = noise3(p)*.56+noise3(p*2.31+age*.08)*.27+
      noise3(p*5.1)*.12+noise3(p*11.7)*.05;
    float cloud = 1.-smoothstep(.37,1.04,rr+.9*(n-.5));
    float opacity = cloud*(1.45-n)*strength*size*${2 / SLICES};
    opacity *= smoothstep(.08,.96,depth);
    float sun = .5+.5*dot(rel,vec3(-.53,.79,-.31));
    vec3 shade = mix(vec3(.094,.121,.14),vec3(.81,.773,.68),clamp(.04+.82*sun+.74*(n-.5),0.,1.));
    shade *= mix(vec3(1.),vec3(.54,.62,.7),wet);
    vec3 evening = mix(vec3(.31,.41,.65),vec3(.89,.59,.43),smoothstep(.61,.96,sun)*(1.-wet));
    shade *= mix(vec3(1.),evening,dusk);
    gl_FragColor = vec4(shade, 1.-exp(-opacity*1.32));
    #include <tonemapping_fragment>
    #include <encodings_fragment>
  }
`;

export function smokeView(scene) {
  const geometry = sections(),
    texture = mist();
  const volumes = Array.from({ length: MAX_CLOUDS }, () => {
    const m = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms: {
          mist: { value: texture },
          size: { value: 0.4 },
          dusk: twilight,
          strength: { value: 0 },
          age: { value: 0 },
          wet: { value: 0 },
          seed: { value: 0 },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
      }),
    );
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  });
  return function project(game) {
    for (let i = 0; i < volumes.length; i++) {
      const v = volumes[i],
        c = game.smoke[i];
      v.visible = !!c;
      if (!c) continue;
      v.position.set(c.x, c.y, c.z);
      const u = v.material.uniforms;
      u.size.value = c.radius;
      u.seed.value = c.seed;
      u.strength.value = c.density;
      u.wet.value = game.world.rain.value;
      u.age.value = game.time - c.start;
    }
  };
}

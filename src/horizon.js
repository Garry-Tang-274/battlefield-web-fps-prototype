import { noise } from "./ground.js?rev=20261213-r6";
import { maps } from "./art.js?rev=20261213-r6";
import { clamp, rng } from "./core.js?rev=20261213-r6";
import {
  group,
  place,
  cube,
  tube,
  beam,
  finish,
  lamp,
  batchScenery,
} from "./scenery.js?rev=20261213-r6";

const T = window.THREE;

// Ridged spurs are offset by a lower frequency field. Each island keeps its
// own coastline and saddle even in silhouette, with relief on the cliff faces.
function relief(width, length, height, seed) {
  const g = new T.PlaneGeometry(
    width * 2,
    length * 2,
    Math.ceil(width * 1.18),
    Math.ceil(length * 1.12),
  );
  g.rotateX(-Math.PI * 0.5);
  const v = g.attributes.position,
    shade = new Float32Array(v.count);
  for (let i = 0; i < v.count; i++) {
    const a = v.getX(i) / width,
      b = v.getZ(i) / length;
    const u = a + 0.28 * (noise(a * 3.4 + seed, b * 2.3) - 0.5);
    const w = b + 0.32 * (noise(b * 2.7, a * 2.5 + seed) - 0.5);
    const radius = Math.sqrt(u * u + w * w);
    const edge = clamp(1.09 - radius, 0, 1);
    let x = (u + seed) * 2.34,
      z = (w + seed) * 2.87;
    let ridge = 0,
      weight = 1;
    for (let octave = 0; octave < 5; octave++) {
      let h = 1 - Math.abs(2 * noise(x, z) - 1);
      h = h * h * weight;
      weight = Math.min(1, h * 1.86 + 0.16);
      ridge += h / (1 << octave);
      [x, z] = [1.64 * x - 1.24 * z, 1.24 * x + 1.64 * z];
    }
    // The plateau breaks into lower, craggier sea cliffs near the beach.
    const ridgeHeight =
      0.534 + 0.412 * ridge + 0.172 * noise(a * 13 + seed, b * 11);
    const h = height * edge ** 0.86 * ridgeHeight;
    const taper = clamp((1 - Math.max(Math.abs(a), Math.abs(b))) * 8, 0, 1);
    v.setY(i, Math.max(-10, h * taper - 7));
    shade[i] = 0.5 + 0.22 * ridge + 0.28 * noise(x, z);
  }
  g.setAttribute("relief", new T.BufferAttribute(shade, 1));
  g.computeVertexNormals();
  return g;
}

// The 640 × 352 water reflection samples the same vertices and normals
// through a coarser index. The horizon itself keeps the full ridge detail.
function reflectedRelief(source) {
  const { widthSegments: w, heightSegments: h } = source.parameters;
  const g = new T.BufferGeometry(),
    indices = [];
  for (const a of ["position", "normal", "relief"])
    g.setAttribute(a, source.getAttribute(a));
  const step = 3;
  for (let y = 0; y < h; y += step)
    for (let x = 0; x < w; x += step) {
      const a = y * (w + 1) + x,
        b = Math.min(y + step, h) * (w + 1) + x;
      const edge = Math.min(step, w - x);
      indices.push(a, b, a + edge, b, b + edge, a + edge);
    }
  g.setIndex(indices);
  return g;
}

export function islands(root, state, sun, skyFunctions) {
  const random = rng(187);
  // A small looping density field for the sea mist. Filtering makes the
  // drifting banks continuous over the ridge as well as in its reflection.
  const wind = rng(811);
  const data = Uint8Array.from({ length: 256 * 256 * 4 }, () => wind() * 255);
  const mist = new T.DataTexture(data, 256, 256, T.RGBAFormat);
  mist.wrapS = mist.wrapT = T.RepeatWrapping;
  mist.minFilter = mist.magFilter = T.LinearFilter;
  mist.needsUpdate = true;
  const clock = { value: 0 };
  const rock = new T.ShaderMaterial({
    uniforms: {
      ...state,
      clock,
      mist: { value: mist },
      sunDir: { value: sun },
      canopy: { value: maps.get("scrub") },
      cliff: { value: maps.get("shale") },
    },
    vertexShader: `
      attribute float relief;
      varying float light;
      varying vec3 n;
      varying vec3 p;
      void main(){
        light=relief;
        n=normal;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float light;
      varying vec3 n,p;
      uniform sampler2D canopy,cliff,mist;
      uniform float clock;
      ${skyFunctions}
      void main(){
        vec3 up=normalize(n);
        float range=distance(cameraPosition,p);
        vec2 uv=p.xz+vec2(.31,.52)*p.y;
        vec3 foliage=texture2D(canopy,uv*.037).rgb;
        vec3 strata=texture2D(cliff,p.xz*.032+vec2(.012,.124)*p.y).rgb;
        float grain=texture2D(canopy,uv*.0087).g;
        float bush=smoothstep(.426,.819,up.y+(grain-.47)*.62+(foliage.g-.5)*.34);
        vec3 green=vec3(.079,.254,.186)*(.36+foliage.g+.48*grain);
        vec3 stone=vec3(.238,.239,.223)*(.32+strata.g*1.35);
        vec3 c=mix(stone,green,bush);
        c=mix(c,vec3(.321,.341,.287),.58*(1.-smoothstep(-1.8,.12,p.y+grain*1.41)));
        c*=light*(vec3(.67,.74,.83)+vec3(.95,.79,.58)*max(0.,dot(up,sunDir))*(1.-.71*rain));
        vec3 ray=normalize(p-cameraPosition);
        vec2 layer=(p.xz*.017+p.y*vec2(.016,.067)-clock*vec2(.019,.004))/256.;
        float low=texture2D(mist,layer).r*.56+texture2D(mist,layer*2.71).g*.33+
          texture2D(mist,layer*5.12).b*.11;
        float bank=exp(-max(0.,p.y)*.044);
        float veil=smoothstep(.31,.77,low)*smoothstep(55.,205.,range);
        float aerosol=1.-exp(-range*mix(.00194,.00353,rain));
        float glare=pow(max(0.,dot(ray,sunDir)),4.);
        vec3 fog=vec3(.672,.741,.789)+glare*vec3(.177,.092,.014);
        if(rain>.5){
          // The ridge must silhouette against the actual patch of cloud
          // behind it, rather than turning a flat blue in overcast weather.
          vec3 sky=pow(1.-exp(-radiance(ray)*1.57),vec3(.4545));
          fog=mix(vec3(.375,.446,.525),sky,.63);
          fog=mix(fog,vec3(.512,.595,.65),bank*.84);
        }
        float cover=bank*.29+veil*(.19+.34*rain);
        c=mix(c,fog,clamp(aerosol+cover*(1.-aerosol)+.08*(grain-.5),.0,.98));
        c+=vec3(.05,.05,.052)*veil*(.29+.5*bank+.24*rain);
        gl_FragColor=vec4(c,1.);
      }`,
    toneMapped: false,
  });
  for (const [x, z, w, d, h] of [
    [-172, -250, 145, 120, 69],
    [62, -320, 149, 121, 86],
    [290, -170, 124, 100, 58],
    [295, 92, 135, 93, 55],
    [-245, 157, 93, 85, 37],
    [-90, 370, 194, 116, 76],
    [120, 242, 63, 44, 27],
    [-211, -36, 75, 64, 29],
    [205, -54, 52, 74, 28],
    [-390, 2, 121, 127, 67],
    [0, -452, 171, 82, 109],
    [318, 235, 104, 85, 33],
    [88, 365, 104, 74, 49],
  ]) {
    const size = 1.53;
    const hill = new T.Mesh(
      relief(w * size, d * size, h * 1.87, random() * 73),
      rock,
    );
    const factor = Math.max(
      1.54,
      (399 + size * (Math.abs(x) > Math.abs(z) ? w : d)) /
        Math.max(Math.abs(x), Math.abs(z)),
    );
    hill.position.set(x * factor, 0, z * factor);
    hill.userData.ridge = true;
    const reflected = new T.Mesh(reflectedRelief(hill.geometry), rock);
    reflected.position.copy(hill.position);
    reflected.layers.set(1);
    root.add(hill, reflected);
  }
  return (time) => {
    clock.value = time;
  };
}

// The western light gives the range a distinct landmark. Everything here is
// outside the play bounds. Only the lantern changes after static batching.
export function beacon(root) {
  const pier = group(root, -155, -2.37, 66, 0.06);
  const cream = finish("bunker", 0xfff6e1, 3.6);
  const red = finish("patina", 0xd9522b, 3.1);
  const zinc = 0x5d6464,
    charcoal = 0x233239;
  place(pier, "reef", 0.23, 0, 0, 39, 6.46, 27, -0.24);
  place(pier, "basalt", -3, 0.53, -4, 16, 6.31, 15, 0.93);
  place(pier, "basalt", 3.66, -0.21, 1, 14.9, 5.54, 14, -0.1);
  tube(pier, 0, 5.56, 0, 4.5, 3.47, cream, 24);
  for (let i = 0; i < 3; i++) {
    const w = 2.91 - 0.254 * i;
    const mat = i === 1 ? red : cream;
    const wall = new T.Mesh(new T.CylinderGeometry(w - 0.254, w, 5.4, 32), mat);
    wall.position.y = 9.99 + i * 5.4;
    pier.add(wall);
    for (let q = 0; q < 4; q++) {
      const bay = group(pier, 0, 9.73 + i * 5.4, 0, (q * Math.PI) / 2);
      cube(bay, 0, 0, w - 0.121, 0.64, 1.56, 0.18, charcoal);
      cube(bay, 0, 0, w - 0.017, 0.043, 1.56, 0.066, cream);
    }
  }
  for (const [y, w, h, mat] of [
    [7.12, 4.77, 0.4, zinc],
    [23.38, 3.02, 0.56, charcoal],
    [24.06, 1.83, 0.97, red],
    [25.31, 1.67, 1.81, 0x33576a],
    [26.2, 2.14, 0.34, charcoal],
  ]) {
    tube(pier, 0, y, 0, w, h, mat, 32);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      b = a + Math.PI / 8;
    for (const [r, y, h] of [
      [2.88, 23.38, 1.37],
      [1.686, 24.08, 2.17],
    ]) {
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      beam(pier, [x, y, z], [x, y + h, z], 0.065, charcoal);
      beam(
        pier,
        [x, y + h, z],
        [Math.cos(b) * r, y + h, Math.sin(b) * r],
        0.056,
        zinc,
      );
    }
  }
  const roof = new T.Mesh(new T.ConeGeometry(2.17, 1.83, 32), red);
  roof.position.y = 27.23;
  pier.add(roof);
  tube(pier, 0, 28.71, 0, 0.095, 2.02, zinc);
  const light = lamp(pier, 1.92, 25.47, 0, 0xffe7a6, 7.91);
  light.material = light.material.clone();
  pier.traverse((o) => {
    o.castShadow = o.receiveShadow = false;
  });
  const update = batchScenery(pier);
  return (time, camera) => {
    update(camera, false);
    const sweep = Math.max(0, Math.cos(0.886 * time)) ** 24;
    light.material.opacity = 0.074 + 0.89 * sweep;
    light.scale.setScalar(3.8 + 8.6 * sweep);
  };
}

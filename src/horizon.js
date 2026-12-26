import { noise } from "./ground.js?rev=20261226-r1";
import { bedrock } from "./bedrock.js?rev=20261226-r1";
import { maps } from "./art.js?rev=20261226-r1";
import { twilight, glowInMist } from "./daylight.js?rev=20261226-r1";
import { clamp, rng } from "./core.js?rev=20261226-r1";
import { WATER } from "./theatre.js?rev=20261226-r1";
import { reefField, reefSize } from "./reef-field.js?rev=20261226-r1";
import {
  group,
  place,
  cube,
  tube,
  beam,
  finish,
  lamp,
  batchScenery,
} from "./scenery.js?rev=20261226-r1";

const T = window.THREE;

// Ridged spurs are offset by a lower frequency field. Each island keeps its
// own coastline and saddle even in silhouette, with relief on the cliff faces.
function relief(width, length, height, seed) {
  const g = new T.PlaneGeometry(
    width * 2,
    length * 2,
    Math.ceil(width * 0.79),
    Math.ceil(length * 0.76),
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
  // Keep the original coast normals, then discard only triangles buried
  // below even the lowest trough. The mirror has its own coarser index.
  const indices = g.index.array;
  let count = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (Math.max(v.getY(a), v.getY(b), v.getY(c)) < WATER - 0.25) continue;
    indices[count++] = a;
    indices[count++] = b;
    indices[count++] = c;
  }
  g.setIndex(new T.BufferAttribute(indices.slice(0, count), 1));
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
      marineFog: { value: root.fog.color },
      sunDir: { value: sun },
      canopy: { value: maps.get("scrub") },
      cliff: { value: maps.get("shale") },
      strataMap: { value: bedrock() },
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
      uniform sampler2D canopy,cliff,mist,strataMap;
      uniform vec3 marineFog;
      uniform float clock;
      ${skyFunctions}
      void main(){
        vec3 up=normalize(n);
        float range=distance(cameraPosition,p);
        // Spread the projection outwards with height. A fixed direction
        // flattens one side into streaks on opposing shores.
        vec2 uv=p.xz+normalize(p.xz)*(.86*p.y);
        vec3 foliage=texture2D(canopy,uv*.037).rgb;
        vec3 strata=texture2D(cliff,uv*.043+vec2(.012,.027)*p.y).rgb;
        float grain=texture2D(canopy,uv*.0087).g;
        // The same fractures as the near slopes, at the scale of entire
        // outcrops. Keep the darkest cut faces above the forested benches.
        vec4 ledge=texture2D(strataMap,uv*.0187+vec2(grain,foliage.g)*.112);
        float bush=smoothstep(.443,.794,up.y+(grain-.47)*.72+(foliage.g-.5)*.49+
          .22*(ledge.a-.5)-.39*smoothstep(51.,113.,p.y));
        vec3 green=vec3(.067,.19,.145)*(.08+foliage.g+.98*grain);
        vec3 stone=vec3(.236,.239,.238)*(.10+strata.g*1.59+.26*ledge.a-.24*ledge.b);
        vec3 c=mix(stone,green,bush);
        c=mix(c,vec3(.321,.341,.287),.58*(1.-smoothstep(-1.8,.12,p.y+grain*1.41)));
        vec3 face=normalize(up+vec3(ledge.r-.5,0.,ledge.g-.5)*.47*(1.-bush));
        float sunward=max(0.,dot(face,sunDir));
        c*=light*(vec3(.43,.56,.71)+vec3(1.64,1.23,.86)*sunward*(1.-.71*rain));
        c*=mix(vec3(1.),vec3(.39,.47,.66)+vec3(.55,.093,.015)*sunward*(1.-rain),dusk);
        vec3 ray=normalize(p-cameraPosition);
        // Offset the high and low cloud decks independently. Sampling
        // three octaves of one projection paints parallel stripes on
        // every cliff facing the wind, especially from the cockpit.
        vec2 drift=p.xz-clock*vec2(1.12,.25);
        vec4 gust=texture2D(mist,(drift*.014+p.y*vec2(.011,.026))/256.);
        vec2 curl=(gust.gb-.5)*33.;
        vec2 layer=mat2(.74,.67,-.67,.74)*(drift+curl);
        float low=gust.r*.47+
          texture2D(mist,(layer*.038+p.y*vec2(-.081,.043))/256.).g*.34+
          texture2D(mist,((drift-curl)*.084+p.y*vec2(.072,.136))/256.).b*.19;
        // Condensation gets caught below the saddles. The high peaks break
        // through the layer even when the channel is filled with sea fog.
        float bank=exp(-max(0.,p.y)*.043);
        float veil=smoothstep(.31,.76,low)*smoothstep(55.,205.,range)*
          (1.-smoothstep(22.,93.,p.y));
        float aerosol=1.-exp(-range*mix(.00128,.00353,rain));
        float glare=pow(max(0.,dot(ray,sunDir)),4.);
        vec3 fog=vec3(.549,.674,.768)+glare*vec3(.395,.135,-.039);
        if(rain>0.){
          // The ridge must silhouette against the actual patch of cloud
          // behind it, rather than turning a flat blue in overcast weather.
          vec3 sky=skyColour(ray);
          vec3 overcast=mix(vec3(.375,.446,.525),sky,.63);
          fog=mix(fog,mix(overcast,vec3(.512,.595,.65),bank*.84),rain);
        }
        if(dusk>.5){
          vec3 offing=mix(vec3(.265,.343,.51),vec3(.176,.264,.387),rain);
          // Looking down from an aircraft, the low islands meet cool
          // open water, not a stripe of sunset below the horizon.
          glare*=smoothstep(-.204,-.012,ray.y);
          vec3 fire=vec3(.492,.083,-.022)*glare*(1.-.68*rain);
          fog=offing+fire*(.52+.48*bank);
        }
        float cover=bank*.39+veil*(.21+.25*rain);
        c=mix(c,fog,clamp(aerosol+cover*(1.-aerosol)+.055*(grain-.5),.0,.98));
        c+=vec3(.073,.075,.081)*veil*(.24+.5*bank+.23*rain);
        c+=mix(vec3(.104,.062,.02),vec3(.18,.064,.013),dusk)*glare*bank*(1.-rain);
        // The same ray and waterline colour on both sides of the coast.
        // From an aircraft a uniform blue fog leaves a cut-out silhouette
        // on the lighter sea, especially behind the low sun.
        float shoreFog=smoothstep(147.,542.,range)*(1.-smoothstep(-2.,61.,p.y));
        if (shoreFog>0.) {
          vec3 offing=marineFog;
          if (range>332.) offing=mix(offing,skyColour(ray),smoothstep(332.,767.,range));
          c=mix(c,offing,shoreFog*(.69+.2*rain));
        }
        gl_FragColor=vec4(c,1.);
      }`,
    toneMapped: false,
  });
  const hills = [];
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
    hills.push(hill);
    const reflected = new T.Mesh(reflectedRelief(hill.geometry), rock);
    reflected.position.copy(hill.position);
    reflected.layers.set(1);
    root.add(hill, reflected);
  }
  const chart = new T.DataTexture(
    reefField(hills),
    reefSize,
    reefSize,
    T.RGBAFormat,
  );
  chart.minFilter = chart.magFilter = T.LinearFilter;
  chart.needsUpdate = true;
  return {
    chart,
    mist(time) {
      clock.value = time;
    },
  };
}

// Sweep the same lens and beam through the main and reflected views. The
// side of the cone fades tangentially, then vanishes into the marine haze.
function lightBeam(pier, rain) {
  const g = new T.CylinderGeometry(0.31, 7.9, 116, 32, 1, true);
  g.translate(0, -58, 0);
  g.rotateZ(Math.PI / 2);
  const m = new T.ShaderMaterial({
    uniforms: { rain },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
    vertexShader: `
      varying float along,edge,depth;
      void main(){
        along=position.x/116.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        depth=-p.z;
        edge=max(0.,dot(normalMatrix*normal,normalize(-p.xyz)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float rain;
      varying float along,edge,depth;
      void main(){
        float beam=pow(edge,2.4)*(1.-smoothstep(.15,1.,along));
        beam*=mix(.193,.35,rain)/(1.+along*3.);
        float haze=depth*mix(.00418,.00775,rain);
        beam*=exp(-haze*haze);
        gl_FragColor=vec4(1.,.76,.45,beam);
      }`,
  });
  const beam = new T.Mesh(g, m);
  beam.userData.dynamic = true;
  beam.visible = false;
  pier.add(beam);
  return beam;
}

// The western light is now a close pass on the hydrofoil route. Keep the
// seawall inside the district collider and below the low-water mark.
export function beacon(root, rain) {
  const pier = group(root, -155, -2.37, 66);
  const cream = finish("bunker", 0xfff6e1, 3.6);
  const red = finish("patina", 0xd9522b, 3.1);
  const zinc = 0x5d6464,
    charcoal = 0x233239;
  const concrete = finish("slab", 0xb5b9af, 2.86);
  const tide = finish("bunker", 0x526968, 2.67);
  cube(pier, 0, -0.18, 0, 17.96, 2.78, 14.32, tide);
  cube(pier, 0, 2.38, 0, 17.85, 2.35, 14.21, concrete);
  cube(pier, 0, 3.68, 0, 18.58, 0.34, 14.86, cream);
  const grit = rng(712);
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++)
      place(
        pier,
        "basalt",
        3.22 * i,
        -0.84,
        side * 6.55,
        3.8,
        2.32 + grit() * 0.98,
        2.13,
        grit() * 0.22,
      );
    for (const z of [-5.43, -2.24, 2.24, 5.43]) {
      cube(pier, side * 9.08, 1.36, z, 0.46, 4.29, 0.41, zinc);
      cube(pier, side * 9.17, 2.82, z, 0.51, 0.83, 0.46, red);
      tube(pier, side * 8.61, 4.22, z, 0.095, 0.91, charcoal);
    }
    for (const h of [4.23, 4.62])
      cube(pier, side * 8.61, h, 0, 0.073, 0.071, 11.23, zinc);
    lamp(pier, 8.61, 4.75, side * 5.43, 0xffc36b, 1.63);
  }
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
  light.material.onBeforeCompile = glowInMist;
  const search = lightBeam(pier, rain);
  const update = batchScenery(pier);
  return (time, camera) => {
    update(camera, false);
    const phase = 0.886 * time;
    const dx = camera.position.x - pier.position.x,
      dz = camera.position.z - pier.position.z;
    let strength = Math.cos(phase);
    search.visible = !!twilight.value;
    if (search.visible) {
      const x = Math.cos(phase),
        z = Math.sin(phase);
      light.position.set(1.92 * x, 25.47, 1.92 * z);
      search.position.copy(light.position);
      search.rotation.set(0, -phase, -0.046, "YXZ");
      strength = (x * dx + z * dz) / Math.max(0.01, Math.hypot(dx, dz));
    } else light.position.set(1.92, 25.47, 0);
    const sweep = Math.max(0, strength) ** 24;
    light.material.opacity = 0.074 + 0.28 * twilight.value + 0.89 * sweep;
    light.scale.setScalar(3.8 + 2 * twilight.value + 8.6 * sweep);
  };
}

import { BUILD } from "./config.js?rev=20261229-r3";
import { rng } from "./core.js?rev=20261229-r3";
import { FLEET } from "./vehicles.js?rev=20261229-r3";
import { fetchAsset, streamAssets } from "./asset-stream.js?rev=20261229-r3";

const T = globalThis.THREE;
export const loadout = ["ar", "vx", "m12", "s82", "p17"];
export const fieldGear = [...loadout, "rift"];
const transports = Object.keys(FLEET);
const gear = [
  ...fieldGear,
  "gloves",
  "lead",
  "operator",
  "patrol",
  ...transports,
  "switcher",
  "cistern",
  "skylark",
  "coaster",
];
const plants = ["ferns", "brush", "tufts", "weeds", "mangrove"];
const scans = [
  "case",
  "cargo",
  "barrier",
  "drum",
  "basalt",
  "compressor",
  "tyre",
  "sack",
  "utility",
  "shingle",
  "reef",
  ...plants,
];
const surfaces = [
  "runway",
  "shale",
  "scrub",
  "bunker",
  "oxide",
  "bark",
  "slab",
  "patina",
  "weave",
  "hide",
];
const url = (path) =>
  new URL("../assets/" + path + "?rev=" + BUILD, import.meta.url).href;
const models = new Map();
export const maps = new Map();
export const rainfall = { value: 0 };

export function artFiles() {
  return [
    ...gear.concat(scans).map((k) => "models/" + k + ".glb"),
    "cloudbreak.jpg",
    "squall.jpg",
    ...surfaces.flatMap((k) => [
      "surfaces/" + k + ".webp",
      "surfaces/" + k + "-nr.webp",
    ]),
  ];
}

// TextureLoader's load event does not guarantee decoded pixels. On a cold
// start the first sea reflection and survey would decode entire panoramas
// and terrain sheets inside texImage2D. Run that work in our bounded asset
// queue instead. WebGL ignores UNPACK_FLIP_Y for ImageBitmap sources.
async function decodeSheet(blob) {
  if (typeof createImageBitmap === "function") {
    const image = await createImageBitmap(blob, {
      imageOrientation: "flipY",
      premultiplyAlpha: "none",
      colorSpaceConversion: "none",
    });
    const texture = new T.Texture(image);
    texture.flipY = false;
    texture.needsUpdate = true;
    return texture;
  }
  const url = URL.createObjectURL(blob);
  try {
    return await new T.TextureLoader().loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function loadArt(progress) {
  const gltf = new T.GLTFLoader().setMeshoptDecoder(window.MeshoptDecoder);
  const files = artFiles();
  let done = 0;
  async function read(path, signal) {
    const response = await fetchAsset(url(path), signal);
    if (!response.ok) throw new Error(path + ": HTTP " + response.status);
    return path.endsWith(".glb") ? response.arrayBuffer() : response.blob();
  }
  async function decode(path, data) {
    const key = path.split("/").pop().split(".")[0];
    if (path.endsWith(".glb")) {
      const base = new URL(".", url(path)).href;
      const { scene } = await new Promise((resolve, reject) =>
        gltf.parse(data, base, resolve, reject),
      );
      models.set(key, scene);
    } else {
      const map = await decodeSheet(data);
      map.wrapS = T.RepeatWrapping;
      if (key !== "cloudbreak" && key !== "squall") {
        map.wrapT = T.RepeatWrapping;
        if (!key.endsWith("-nr")) map.encoding = T.sRGBEncoding;
        map.anisotropy = 4;
      }
      maps.set(key, map);
    }
    progress(++done, files.length);
  }
  const protocol =
    performance.getEntriesByType("navigation")[0]?.nextHopProtocol;
  await streamAssets(files, protocol, read, decode);
  maps.set("pattern", camouflage());
  maps.set("wear", wear());
  maps.set("droplets", droplets());
  for (const key of gear) {
    models.get(key).traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = key !== "coaster";
      const a = m.material,
        kind = a.name;
      if (kind === "patch") {
        applyFinish(a, "weave", 0.36, false);
        return;
      }
      if (kind === "visor") {
        a.envMapIntensity = 2.44;
        a.roughness = 0.095;
      } else if (kind === "glint") {
        a.emissive.setRGB(0.46, 0.18, 0.037);
      } else {
        const textile = kind === "camo" || kind === "canvas";
        const surface = textile
          ? "weave"
          : kind === "polymer" || kind === "rubber"
            ? "hide"
            : "patina";
        applyFinish(
          a,
          surface,
          kind === "camo" ? 0.67 : textile ? 0.54 : 0.31,
          kind === "camo",
        );
        a.envMapIntensity = textile ? 0.48 : 1.05;
        // Mark eligible panels on the master, never recolour a shared NPC material.
        if (["lead", "operator", "gloves", "swift"].includes(key) && textile)
          a.userData.livery = "operator";
        if (
          fieldGear.includes(key) &&
          ["polymer", "paint", "alloy"].includes(kind)
        )
          a.userData.livery = key;
        if (
          transports.includes(key) &&
          (["paint", "enamel", "polymer"].includes(kind) ||
            (key === "atlas" && kind === "canvas"))
        )
          a.userData.livery = key;
      }
    });
  }
  for (const key of scans) {
    const source = models.get(key);
    const reduced = source.getObjectByName("distant_" + key);
    source.traverse((m) => {
      if (!m.isMesh) return;
      if (reduced) m.userData.detail = "near";
      if (plants.includes(key)) {
        const leaves = key !== "mangrove" || m.material.name === "crown";
        const brightness =
          key === "mangrove" ? 0x374323 : key === "tufts" ? 0x363422 : 0x2c301b;
        m.material = new T.MeshLambertMaterial({
          map: m.material.map,
          alphaTest: leaves ? m.material.alphaTest : 0,
          side: leaves ? T.DoubleSide : T.FrontSide,
          emissive: srgb(leaves ? brightness : 0x121414),
          vertexColors: !!m.geometry.attributes.color,
        });
        m.userData.detail =
          key === "tufts" || key === "weeds"
            ? "grass"
            : key === "mangrove"
              ? null
              : "shrub";
      }
      if (key === "shingle") m.userData.detail = "grass";
      if (key === "basalt") {
        m.material.color.multiply(srgb(0xaab6b9));
        m.material.roughness = 0.96;
        m.material.metalness = 0;
        m.material.metalnessMap = null;
        m.material.roughnessMap = null;
      }
      if (key === "sack") m.material.color.copy(srgb(0xabac8e));
      m.receiveShadow = true;
      m.castShadow = ![
        "ferns",
        "tufts",
        "weeds",
        "brush",
        "shingle",
        "reef",
      ].includes(key);
      m.material.envMapIntensity = 0.5;
      if (m.material.map) m.material.map.anisotropy = 4;
    });
    reduced?.traverse((m) => {
      if (m.isMesh) m.userData.detail = "far";
    });
  }
}

export function model(id) {
  return models.get(id).clone();
}

// For static scans with arbitrary authoring offsets get the *decoded* bounds:
// r128's raw geometry attributes may still be quantized signed short integers.
export function scan(id) {
  const group = model(id);
  group.updateMatrixWorld(true);
  const box = new T.Box3();
  group.traverse((m) => {
    if (m.isMesh)
      box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
  });
  const center = box.getCenter(new T.Vector3()),
    size = box.getSize(new T.Vector3());
  group.position.set(-center.x, -box.min.y, -center.z);
  const base = new T.Group();
  base.add(group);
  base.userData.size = size.toArray();
  return base;
}

export const srgb = (hex) => new T.Color(hex).convertSRGBToLinear();
export function tile(
  key,
  color = 0xffffff,
  roughness = 0.91,
  metalness = 0,
  strength = 0.85,
) {
  const mat = new T.MeshStandardMaterial({
    color: srgb(color),
    roughness,
    metalness,
    envMapIntensity: 0.52,
  });
  return applyFinish(mat, key, strength, false);
}

// Normal XY and perceptual roughness share one linear texture. Reconstruct positive
// tangent Z; applying sRGB conversion to these channels would tilt every normal.
export function applyFinish(mat, key, strength, pattern) {
  mat.map = maps.get(key);
  mat.normalMap = maps.get(key + "-nr");
  mat.normalScale.setScalar(strength);
  const prop = !!mat.name;
  mat.customProgramCacheKey = () =>
    pattern ? "fatigues" : prop ? "weathered" : "packed";
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <roughnessmap_fragment>",
        `
      vec3 nr=texture2D(normalMap,vUv).rgb;
      float roughnessFactor=clamp(roughness*(0.6+nr.b*.56),.09,1.);
    `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `
      vec2 xy=(nr.xy*2.-1.)*normalScale;
      vec3 tangentN=vec3(xy,sqrt(max(.005,1.-dot(xy,xy))));
      normal=perturbNormal2Arb(-vViewPosition,normal,tangentN,faceDirection);
    `,
      );
    if (prop) {
      s.uniforms.abrasion = { value: maps.get("wear") };
      s.uniforms.drops = { value: maps.get("droplets") };
      s.uniforms.rainfall = rainfall;
      s.uniforms.scuff = {
        value: key === "weave" ? 0.16 : key === "hide" ? 0.36 : 1,
      };
      s.fragmentShader =
        "uniform sampler2D abrasion,drops; uniform float scuff,rainfall;\n" +
        s.fragmentShader
          .replace(
            "#include <color_fragment>",
            `
           #include <color_fragment>
           vec3 marks=texture2D(abrasion,vUv*.81).rgb;
           vec3 beads=vec3(.5,.5,0.);
           if(rainfall>.0){beads=texture2D(drops,vUv*.719).rgb;beads.b*=rainfall;}
           diffuseColor.rgb*=1.-rainfall*(.234-scuff*.124);
           float grime=texture2D(map,vUv*.21+vec2(.43,.731)).g;
           diffuseColor.rgb*=clamp(.24+grime*.94,.52,1.33)*(.72+.52*marks.r);
           diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.358,.277),scuff*(.57*marks.g+.18*marks.b));
        `,
          )
          .replace(
            "roughness*(0.6+nr.b*.56)",
            "roughness*(.52+nr.b*.59+.16*marks.r)-.13*marks.g-rainfall*(.08+.15*scuff)-.51*beads.b",
          )
          .replace(
            "vec3 tangentN=",
            "xy=mix(xy,(beads.rg*2.-1.)*.92,beads.b);vec3 tangentN=",
          );
    }
    if (pattern) {
      s.uniforms.printMap = { value: maps.get("pattern") };
      s.fragmentShader =
        "uniform sampler2D printMap;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        diffuseColor.rgb *= .24+texture2D(printMap,vUv).rgb*1.85;
      `,
        );
    }
  };
  return mat;
}

export function canvasMap(w, h, paint, repeat = false, options) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d", options), w, h);
  const map = new T.CanvasTexture(c);
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// A readback on a GPU-backed canvas waits for the queued island render.
// Only the two seeded stencils edit pixels; keep their paint on the CPU
// and reuse the finished textures when another island is assembled.
export function stencilMap(key, w, h, paint) {
  if (!maps.has(key))
    maps.set(key, canvasMap(w, h, paint, false, { willReadFrequently: true }));
  return maps.get(key);
}

function camouflage() {
  return canvasMap(
    512,
    512,
    (c, w, h) => {
      const random = rng(877);
      c.fillStyle = "#666446";
      c.fillRect(0, 0, w, h);
      const tones = ["#151918", "#86876a", "#393b30", "#b9a780", "#4b5138"];
      for (let j = 0; j < 530; j++) {
        const x = random() * w,
          y = random() * h;
        c.fillStyle = tones[j % tones.length];
        const r = j < 135 ? 30 : 9;
        let dx = 0,
          dy = 0;
        for (let q = 0; q < 14; q++) {
          dx += (random() - 0.5) * r * 1.4;
          dy += (random() - 0.5) * r;
          const a = r * (0.25 + random()),
            b = a * (0.3 + random() * 0.55);
          for (const ox of [-w, 0, w])
            for (const oy of [-h, 0, h]) {
              c.beginPath();
              c.ellipse(x + dx + ox, y + dy + oy, a, b, -0.36, 0, Math.PI * 2);
              c.fill();
            }
        }
      }
    },
    true,
  );
}

// Tangent normals and coverage for water beading. Repeat at the edges so
// close-up metal, sleeves and leather stay continuous under the same rain.
function droplets() {
  const rand = rng(528);
  return canvasMap(
    512,
    512,
    (c, w, h) => {
      const pixels = c.createImageData(w, h),
        data = pixels.data;
      for (let p = 0; p < data.length; p += 4) {
        data[p] = data[p + 1] = 128;
        data[p + 3] = 255;
      }
      for (let i = 0; i < 1780; i++) {
        const cx = rand() * w,
          cy = rand() * h;
        const a = 0.71 + Math.pow(rand(), 4) * 4.1,
          b = a * (0.87 + 0.61 * rand());
        for (let yy = Math.floor(cy - b); yy <= cy + b; yy++)
          for (let xx = Math.floor(cx - a); xx <= cx + a; xx++) {
            const dx = (xx - cx) / a,
              dy = (cy - yy) / b;
            const d = dx * dx + dy * dy;
            if (d >= 1) continue;
            const p = 4 * (((xx + w) % w) + w * ((yy + h) % h));
            const wet = 1 - d * d;
            data[p] = 128 + dx * wet * 124;
            data[p + 1] = 128 + dy * wet * 124;
            data[p + 2] = wet * 255;
          }
      }
      c.putImageData(pixels, 0, 0);
    },
    true,
  );
}

// R: fibre variation, G: fine abrasions, B: patchy salt deposits. The
// authored UVs follow the object in motion; no screen-space texture swimming.
function wear() {
  const random = rng(3847);
  return canvasMap(
    512,
    512,
    (c, w, h) => {
      const image = c.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const x = i % w,
          y = Math.floor(i / w);
        image.data[i * 4] = 68 + random() * 114 + 45 * ((x + y) % 2);
        image.data[i * 4 + 2] = random() ** 31 * 154;
        image.data[i * 4 + 3] = 255;
      }
      c.putImageData(image, 0, 0);
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 330; i++) {
        const x = random() * w,
          y = random() * h;
        c.strokeStyle = "rgba(0,214,62," + (0.13 + random() * 0.77) + ")";
        c.lineWidth = 0.33 + random() * 0.68;
        const len = random() ** 2 * 21;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + len, y + len * (random() - 0.5) * 0.86);
        c.stroke();
      }
      for (let i = 0; i < 490; i++) {
        const x = random() * w,
          y = random() * h,
          r = 1 + random() * 12;
        const gradient = c.createRadialGradient(x, y, 0, x, y, r);
        gradient.addColorStop(0, "#0000ff48");
        gradient.addColorStop(1, "#0000ff00");
        c.fillStyle = gradient;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
    true,
  );
}

export function glowMap() {
  if (!maps.has("glow"))
    maps.set(
      "glow",
      canvasMap(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (const [n, a] of [
          [0, 1],
          [0.09, 0.94],
          [0.19, 0.5],
          [0.4, 0.17],
          [1, 0],
        ])
          g.addColorStop(n, "rgba(255,255,255," + a + ")");
        c.fillStyle = g;
        c.fillRect(0, 0, 128, 128);
      }),
    );
  return maps.get("glow");
}

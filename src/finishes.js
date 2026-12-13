import { canvasMap, fieldGear } from "./art.js?rev=20261213-r6";
import { rng } from "./core.js?rev=20261213-r6";
import { FLEET } from "./vehicles.js?rev=20261213-r6";

// Each stencil repeats in model UVs, so it stays put on moving limbs, doors
// and small articulated parts. Swatches in the locker sample the same artwork.
export const COLLECTION = [
  ["原厂", "STANDARD", ["#736949", "#8b845f", "#403f2d", "#a6a17c", "#5a6341"]],
  ["寒潮", "FLOE", ["#7f959b", "#46585e", "#acb9b9", "#e5e5d7", "#31434c"]],
  [
    "红树林",
    "MANGROVE",
    ["#435932", "#86914e", "#2a392c", "#1d2522", "#ac995b"],
  ],
  ["赤陶", "SIENNA", ["#923e28", "#bf7447", "#733626", "#d59760", "#45261e"]],
  ["深潜", "HADAL", ["#173442", "#244e5b", "#378089", "#14232c", "#95c4bf"]],
  ["玄武岩", "BASALT", ["#202429", "#15191d", "#39383a", "#626364", "#df993f"]],
];
const slots = ["operator", ...fieldGear, ...Object.keys(FLEET)];
function print(index) {
  const source = COLLECTION[index][2],
    rand = rng(9012 + index);
  return canvasMap(
    512,
    512,
    (c, n) => {
      c.fillStyle = source[0];
      c.fillRect(0, 0, n, n);
      // A toroidal paint surface: wrap the shape rather than stretching the edges.
      function brush(x, y, path) {
        for (const dx of [-n, 0, n])
          for (const dy of [-n, 0, n]) {
            c.save();
            c.translate(x + dx, y + dy);
            c.fill(path);
            c.restore();
          }
      }
      for (let i = 0; i < 152; i++) {
        const u = rand() * n,
          v = rand() * n;
        const size = (i < 58 ? 86 : 32) * (0.56 + 0.85 * rand());
        const path = new Path2D();
        c.fillStyle = source[(i % 4) + 1];
        if (index === 1) {
          for (let block = 0; block < 8; block++) {
            const l = 16 * Math.round(((rand() - 0.5) * size) / 8),
              t = 16 * Math.round(((rand() - 0.5) * size) / 12);
            path.rect(
              l,
              t,
              16 * Math.ceil((rand() * size) / 23),
              16 * Math.ceil((rand() * size) / 29),
            );
          }
          brush(Math.floor(u / 16) * 16, Math.floor(v / 16) * 16, path);
        } else if (index === 5) {
          c.fillStyle = source[1 + (i % 2)];
          path.moveTo(-size, 0);
          path.lineTo(0, -size * 0.7);
          path.lineTo(size * 0.48, -size * 0.61);
          path.lineTo(size * 0.8, size * 0.37);
          path.lineTo(0, size * 0.6);
          brush(u, v, path);
        } else if (index === 4 || index === 3) {
          const a = index === 4 ? 0.61 : 1;
          path.moveTo(-size, 0.32 * size);
          path.lineTo(size, -size * 0.48);
          path.lineTo(size * (index === 4 ? 0.38 : 1), size * 0.13 * a);
          path.lineTo(0.187 * size, 0.06 * size);
          path.lineTo(-size * 0.47, 0.7 * size * a);
          if (i % 4 === 3 && i < 82) continue;
          brush(u, v, path);
        } else {
          let x = 0,
            y = 0;
          for (let j = 0; j < 8; j++) {
            x += size * (rand() - 0.45) * 0.62;
            y += size * (rand() - 0.59) * 0.52;
            const a = size * (0.118 + rand() * 0.36);
            path.moveTo(x, y);
            path.ellipse(x, y, a * 1.85, a, -0.611, 0, Math.PI * 2);
          }
          brush(u, v, path);
        }
      }
      if (index === 5 || index === 4) {
        // Isobaths in copper or foam white; integer frequencies close every seam.
        for (let j = -6; j < 45; j++) {
          c.beginPath();
          for (let x = 0; x <= 512; x += 2) {
            const x0 = (x * Math.PI) / 256,
              z = (j * Math.PI) / 16;
            c.lineTo(
              x,
              16 * j +
                Math.sin(2 * x0 + z) * 27 +
                Math.sin(5 * x0 - 3 * z) * 5 +
                Math.cos(x0) * 22,
            );
          }
          c.strokeStyle = source[j % 8 === 0 ? 4 : 3];
          c.lineWidth = j % 8 === 0 ? 3.2 : 1.4;
          c.globalAlpha = j % 8 === 0 ? 0.96 : 0.47;
          c.stroke();
        }
      }
    },
    true,
  );
}

export function createFinishes() {
  const textures = COLLECTION.map((_, i) => print(i));
  const channel = {},
    picks = {},
    copies = new Map();
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem("frontline.skins.v1"));
  } catch {}
  function select(slot, index) {
    const v = channel[slot];
    picks[slot] = index;
    v.ink.value = textures[index];
    v.intensity.value = index === 0 ? 0 : 1;
  }
  for (const slot of slots) {
    channel[slot] = { ink: { value: null }, intensity: { value: 0 } };
    const id = saved?.[slot];
    select(
      slot,
      Number.isInteger(id) && id >= 0 && id < COLLECTION.length ? id : 0,
    );
  }
  function wear(slot, index) {
    for (const key of slot === "all" ? slots : [slot]) select(key, index);
    try {
      localStorage.setItem("frontline.skins.v1", JSON.stringify(picks));
      return true;
    } catch {
      return false;
    }
  }
  function bind(root) {
    // Vehicle proxies live next to, not inside, the full-detail showroom
    // assembly. Bind both to the same livery; AI markings stay team-coloured.
    if (root.convoy) return;
    if (root.distant) bind(root.distant);
    root.traverse((m) => {
      if (!m.isMesh) return;
      const source = m.material,
        slot = source?.userData?.livery;
      if (!slot) return;
      if (!copies.has(source)) {
        const material = source.clone();
        delete material.userData.livery;
        const name = source.name,
          cloth = slot === "operator",
          vehicle = Object.hasOwn(FLEET, slot);
        // Reject stickers, glass, tyres and team identifiers at registration.
        // Keep dark fittings, the baked soft occlusion and bright worn edges.
        const amount =
          name === "alloy"
            ? 0.38
            : name === "canvas"
              ? 0.69
              : name === "polymer"
                ? 0.84
                : 0.973;
        const scale =
          (vehicle ? 0.78 : cloth ? 1.27 : 4.6) /
          ({
            paint: 2.5,
            enamel: 0.8,
            alloy: 3.9,
            polymer: 5.3,
            camo: 2.35,
            canvas: 7.4,
          }[name] || 1);
        const exposure = cloth
          ? name === "camo"
            ? 2.67
            : 3.15
          : vehicle
            ? 2.67
            : 4.19;
        material.onBeforeCompile = (shader) => {
          source.onBeforeCompile(shader);
          shader.uniforms.coat = channel[slot].ink;
          shader.uniforms.printStrength = channel[slot].intensity;
          shader.uniforms.finishInfo = {
            value: new window.THREE.Vector3(amount, scale, exposure),
          };
          shader.fragmentShader =
            "uniform sampler2D coat; uniform float printStrength; uniform vec3 finishInfo;\n" +
            shader.fragmentShader
              .replace(
                "#include <map_fragment>",
                "#include <map_fragment>\n vec3 textureLight=diffuseColor.rgb;",
              )
              .replace(
                "#include <color_fragment>",
                `
              #include <color_fragment>
              if(printStrength>.5){
                float value=dot(vColor.rgb,vec3(.22,.69,.09));
                float shade=clamp(pow(value*finishInfo.z,.654),.043,1.32);
                vec3 enamel=pow(texture2D(coat,vUv*finishInfo.y).rgb,vec3(2.18));
                diffuseColor.rgb=mix(diffuseColor.rgb,enamel*shade*(.56+textureLight*.75),finishInfo.x);
              }
            `,
              );
        };
        material.customProgramCacheKey = () =>
          source.customProgramCacheKey() + "-stencil";
        copies.set(source, material);
      }
      m.material = copies.get(source);
    });
  }
  return { bind, wear, picks, textures };
}

import { canvasMap, fieldGear } from "./art.js?rev=20261226-r3";
import { rng } from "./core.js?rev=20261226-r3";
import { FLEET } from "./vehicles.js?rev=20261226-r3";
import {
  MERITS,
  bests,
  earned,
  recordMerits,
} from "./merits.js?rev=20261226-r3";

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
  ...MERITS.map((row) => [...row.name, row.palette]),
];
export const STANDARD_COUNT = COLLECTION.length - MERITS.length;
const slots = ["operator", ...fieldGear, ...Object.keys(FLEET)];

// Periodic cuts tile across a seam. Their large silhouettes remain readable
// on a small first-person part as well as on a full vehicle hull.
function insignia(c, n, id, ink, rand) {
  const turn = 2 * Math.PI;
  c.lineJoin = "round";
  if (id === 0) {
    // Breaking currents, with a thin white line of foam on each third crest.
    for (let row = -5; row < 22; row++) {
      const k = (row * turn) / 8;
      c.beginPath();
      for (let x = -2; x <= n + 2; x += 2) {
        const t = (turn * x) / n;
        c.lineTo(
          x,
          32 * row +
            42 * Math.cos(t * 2 + k) +
            18 * Math.sin(3 * t - k) +
            10 * Math.cos(t * 5 + k),
        );
      }
      c.strokeStyle = ink[(row + 20) % 4];
      c.lineWidth = 38;
      c.stroke();
      c.strokeStyle = ink[(row + 20) % 4 === 2 ? 4 : 0];
      c.lineWidth = 3.2;
      c.stroke();
    }
  } else if (id === 3) {
    // Interference bands curve back to the same height and tangent at
    // the seam. The bright leading edge stays legible on a narrow stock.
    for (let j = -2; j < 6; j++) {
      const y = j * 128,
        shift = (j * turn) / 4;
      for (let k = 0; k < 23; k++) {
        c.beginPath();
        for (let x = -2; x <= n + 2; x += 2) {
          const t = (x / n) * turn;
          const fold = Math.sin(t * 2 + shift + 0.04 * k);
          const sweep = Math.sin(t - shift + 0.02 * k);
          c.lineTo(
            x,
            y + 3.5 * k + 26 * fold + 34 * sweep + 7 * Math.cos(4 * t - shift),
          );
        }
        c.strokeStyle = ink[k === 22 ? 4 : k > 19 ? 3 : k > 13 ? 2 : 1];
        c.lineWidth = k === 22 ? 2.8 : 5.6;
        c.globalAlpha = k === 22 ? 0.95 : 0.17 + 0.031 * k;
        c.stroke();
      }
    }
    c.globalAlpha = 0.65;
    for (let k = 0; k < 230; k++) {
      c.fillStyle = ink[k % 2 ? 4 : 3];
      const l = k % 5 === 0 ? 3 : 1.2;
      c.fillRect(rand() * n, rand() * n, l, l);
    }
  } else if (id === 4) {
    // A cut-crystal dazzle with a broken amber recognition stripe.
    c.globalAlpha = 1;
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        const x = i * 64,
          y = j * 64;
        const hub = [x + 9 + rand() * 46, y + 7 + rand() * 49];
        const corners = [
          [x, y],
          [x + 64, y],
          [x + 64, y + 64],
          [x, y + 64],
        ];
        for (let k = 0; k < 4; k++) {
          c.beginPath();
          c.moveTo(...hub);
          c.lineTo(...corners[k]);
          c.lineTo(...corners[(k + 1) % 4]);
          c.closePath();
          c.fillStyle = ink[Math.floor(rand() * 3.62)];
          c.fill();
        }
      }
    for (let j = -4; j < 4; j++) {
      const x = j * 256;
      for (const [a, b, tint] of [
        [0, 44, 0],
        [4, 9, 3],
        [22, 38, 4],
        [53, 59, 0],
      ]) {
        c.beginPath();
        c.moveTo(x + a, 0);
        c.lineTo(x + b, 0);
        c.lineTo(x + n + b, n);
        c.lineTo(x + n + a, n);
        c.fillStyle = ink[tint];
        c.fill();
      }
      for (let i = 0; i < 8; i++) {
        c.fillStyle = ink[0];
        c.fillRect(x + i * 64 + 31, i * 64 + 13, 27, 5);
      }
    }
  } else if (id === 5) {
    // Low-contrast chart paper. Dotted sonar sweeps and four gold fixes.
    c.lineWidth = 1;
    for (let j = 0; j < 32; j++) {
      c.fillStyle = ink[j % 4 === 0 ? 2 : 1];
      c.fillRect(0, j * 16, n, 1);
      c.fillRect(j * 16, 0, 1, n);
    }
    for (const [x, y] of [
      [72, 74],
      [320, 155],
      [120, 303],
      [398, 409],
    ]) {
      const phase = rand() * turn;
      for (let k = 8; k > 0; k--) {
        const contour = new Path2D();
        for (let i = 0; i <= 80; i++) {
          const t = (i * turn) / 80;
          const r =
            k *
            (12 +
              Math.cos(t * 3 + phase) * 3 +
              Math.sin(t * 5 + phase) * 2.3 +
              0.86 * Math.sin(t * 10));
          contour.lineTo(r * Math.cos(t), r * Math.sin(t) * 0.81);
        }
        c.fillStyle = ink[k % 3 === 0 ? 2 : 1];
        c.strokeStyle = ink[k % 4 === 0 ? 3 : 0];
        c.lineWidth = k % 4 === 0 ? 2.4 : 1.2;
        for (const dx of [-n, 0, n])
          for (const dy of [-n, 0, n]) {
            if (
              x + dx < -160 ||
              x + dx > n + 160 ||
              y + dy < -160 ||
              y + dy > n + 160
            )
              continue;
            c.save();
            c.translate(x + dx, y + dy);
            c.fill(contour);
            c.stroke(contour);
            c.restore();
          }
      }
      c.strokeStyle = ink[4];
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x, y, 10, 0, turn);
      c.stroke();
      c.fillStyle = ink[4];
      for (let i = 0; i < 4; i++) {
        c.fillRect(
          x + Math.cos((i * turn) / 4) * 19 - 2,
          y + Math.sin((i * turn) / 4) * 19 - 2,
          4,
          4,
        );
      }
    }
    c.setLineDash([7, 10]);
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(72, 74);
    c.lineTo(120, 303);
    c.lineTo(320, 155);
    c.lineTo(398, 409);
    c.stroke();
    c.setLineDash([]);
  } else if (id === 6) {
    // Dazzle-painted hull plates with a thin broken waterline and a strip
    // of signal orange. Mirror successive rows across the 512px repeat.
    for (let j = 0; j < 4; j++)
      for (let i = -1; i < 4; i++) {
        c.save();
        c.translate(i * 256 + (j % 2) * 128, j * 128);
        if (j % 2) {
          c.translate(256, 0);
          c.scale(-1, 1);
        }
        c.fillStyle = ink[(i + j + 3) % 3];
        c.fillRect(0, 0, 256, 128);
        for (const [tone, points] of [
          [
            1,
            [
              [0, 0],
              [174, 0],
              [27, 128],
              [0, 128],
            ],
          ],
          [
            0,
            [
              [91, 0],
              [121, 0],
              [217, 128],
              [185, 128],
            ],
          ],
          [
            2,
            [
              [63, 128],
              [145, 36],
              [164, 60],
              [104, 128],
            ],
          ],
          [
            3,
            [
              [209, 0],
              [246, 0],
              [193, 67],
              [175, 39],
            ],
          ],
          [
            4,
            [
              [0, 116],
              [74, 116],
              [64, 128],
              [0, 128],
            ],
          ],
        ]) {
          c.beginPath();
          for (const a of points) c.lineTo(...a);
          c.closePath();
          c.fillStyle = ink[tone];
          c.fill();
        }
        c.fillStyle = ink[3];
        c.fillRect(0, 104, 125, 3);
        for (let k = 0; k < 4; k++) c.fillRect(192 + k * 12, 98, 5, 16);
        c.restore();
      }
  } else if (id === 7) {
    // Ion trails and phase ticks. The fine foil fragments still read
    // when a long painted panel is folded around a narrow handguard.
    for (let row = -8; row < 9; row++) {
      const y = row * 64;
      c.beginPath();
      for (let x = 0; x <= n; x += 4) {
        const a = (x / n) * turn,
          phase = (row * turn) / 8;
        c.lineTo(
          x,
          y + x + 15 * Math.sin(a * 3 + phase) + 8 * Math.cos(5 * a - phase),
        );
      }
      c.lineWidth = 32 + 12 * Math.cos((row * turn) / 4);
      c.strokeStyle = ink[1];
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = ink[2];
      c.stroke();
    }
    for (let i = -3; i < 4; i++) {
      c.save();
      c.translate(i * 256, 0);
      c.transform(1, 0, 1, 1, 0, 0);
      for (const [x, width, tone] of [
        [0, 3, 2],
        [9, 13, 3],
        [29, 12, 2],
        [136, 6, 4],
        [146, 2, 4],
      ]) {
        c.fillStyle = ink[tone];
        c.fillRect(x, 0, width, n);
      }
      for (let j = 0; j < 16; j++) {
        c.fillStyle = ink[j % 4 ? 2 : 4];
        c.fillRect(39, j * 32, j % 4 ? 7 : 25, 4);
        c.fillStyle = ink[0];
        c.fillRect(0, j * 32 + 8, 40, 5);
      }
      c.restore();
    }
  } else {
    const dawn = id === 1;
    for (let j = -4; j < 12; j++)
      for (let i = -6; i < 16; i++) {
        const phase = ((i + 24) % 8) * 3 + ((j + 16) % 8) * 5;
        const u = dawn ? (i + (j & 1) * 0.5) * 64 : i * 64;
        const v = j * 64;
        c.beginPath();
        c.moveTo(u, v);
        if (dawn) {
          c.lineTo(u + 32, v - 19);
          c.lineTo(u + 64, v);
          c.lineTo(u + 64, v + 45);
          c.lineTo(u + 32, v + 64);
          c.lineTo(u, v + 45);
        } else {
          c.lineTo(u + 64, v);
          c.lineTo(u - 16, v + 80);
          c.lineTo(u - 83, v + 83);
        }
        c.closePath();
        c.fillStyle =
          ink[
            dawn
              ? [0, 1, 0, 2, 1, 3, 0][phase % 7]
              : [0, 0, 1, 2, 1, 0][phase % 6]
          ];
        c.fill();
        c.lineWidth = 1.4;
        c.strokeStyle = ink[dawn ? 1 : 0];
        c.stroke();
      }
    for (let i = -2; i < 3; i++) {
      const start = i * n + (dawn ? 64 : 90);
      for (const [offset, w, tone] of dawn
        ? [
            [0, 57, 3],
            [10, 30, 4],
            [45, 5, 0],
            [58, 4, 4],
          ]
        : [
            [-55, 7, 2],
            [-24, 12, 4],
            [0, 84, 3],
            [26, 31, 2],
            [108, 8, 3],
            [151, 3, 4],
            [294, 25, 2],
          ]) {
        const u = start + offset;
        c.beginPath();
        c.moveTo(u, 0);
        c.lineTo(u + w, 0);
        c.lineTo(u + w - n, n);
        c.lineTo(u - n, n);
        c.closePath();
        c.fillStyle = ink[tone];
        c.fill();
      }
    }
  }
  c.globalAlpha = 0.18;
  for (let i = 0; i < 4200; i++) {
    c.fillStyle = ink[i % 5];
    c.fillRect(rand() * n, rand() * n, 0.8 + rand() * 4.2, rand() + 0.75);
  }
}
function print(index) {
  const source = COLLECTION[index][2],
    rand = rng(9012 + index);
  return canvasMap(
    512,
    512,
    (c, n) => {
      c.fillStyle = source[0];
      c.fillRect(0, 0, n, n);
      if (index >= STANDARD_COUNT) {
        insignia(c, n, index - STANDARD_COUNT, source, rand);
        return;
      }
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
  let saved, records;
  const key = "frontline.merits.v1";
  try {
    records = JSON.parse(localStorage.getItem(key));
  } catch {}
  const book = bests(records);
  const available = (i) =>
    Number.isInteger(i) &&
    i >= 0 &&
    i < COLLECTION.length &&
    (i < STANDARD_COUNT || earned(book, MERITS[i - STANDARD_COUNT]));
  function complete({ mode, stats }) {
    const unlocks = recordMerits(book, mode, stats);
    if (mode === "training" || mode === "challenge") return { unlocks };
    try {
      localStorage.setItem(key, JSON.stringify(book));
      return { unlocks, saved: true };
    } catch {
      return { unlocks, saved: false };
    }
  }
  try {
    saved = JSON.parse(localStorage.getItem("frontline.skins.v1"));
  } catch {}
  function preview(slot, index = picks[slot]) {
    const v = channel[slot];
    v.ink.value = textures[index];
    v.intensity.value = index === 0 ? 0 : 1;
  }
  function select(slot, index) {
    picks[slot] = index;
    preview(slot, index);
  }
  for (const slot of slots) {
    channel[slot] = { ink: { value: null }, intensity: { value: 0 } };
    const id = saved?.[slot];
    select(slot, available(id) ? id : 0);
  }
  function wear(slot, index) {
    if (!available(index)) return false;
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
  return {
    bind,
    wear,
    picks,
    textures,
    available,
    preview,
    complete,
    book,
    standard: STANDARD_COUNT,
  };
}

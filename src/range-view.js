import { canvasMap, tile } from "./art.js?rev=20261226-r3";
import { rng } from "./core.js?rev=20261226-r3";
import { rangePaving } from "./ground.js?rev=20261226-r3";
import {
  cube,
  finish,
  group,
  half,
  lamp,
  sign,
} from "./scenery.js?rev=20261226-r3";

const T = window.THREE;
// The player starts at z=44, not at the south edge of the slab. The four
// shallow tracks match the actual plate centres and lateral travel in game.
const line = 44;
const rails = [
  [-65, 25, 3.8],
  [-70, 10, 1.51],
  [-60, 0, 1.45],
  [-65, -16, 5.65],
];
let paint, liners;

// Paint only. Rain, aggregate, hard shadows and slab joints stay in the
// original paving draw. The coordinate system below is the island in metres.
function lanePaint() {
  return canvasMap(512, 2048, (c, w, h) => {
    c.scale(w / 16, h / 73);
    c.translate(73, 23.5);
    const ochre = "#e9a53e",
      ivory = "#e3e3cd";
    const bar = (ink, x, z, width, depth) => {
      c.fillStyle = ink;
      c.fillRect(x - width / 2, z - depth / 2, width, depth);
    };
    for (const side of [-1, 1]) {
      const x = -65 + side * 7.45;
      bar(ochre, x, 13, 0.12, 69);
      bar(ochre, x + side * 0.18, 13, 0.045, 69);
      for (let i = 0; i < 67; i++)
        bar(ivory, x - side * 0.22, line - i, i % 5 ? 0.23 : 0.53, 0.075);
      for (let z = line - 1; z > -18; z -= 2.5)
        bar(ivory, -65 + side * 2.5, z, 0.092, 1.4);
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (let d = 0; d <= 60; d += 10) {
      const z = line - d;
      bar(ochre, -65, z, 14.9, d ? 0.09 : 0.24);
      for (const side of [-1, 1]) {
        const x = -65 + side * 6.65;
        bar(ochre, x, z - 0.17, 1.45, 0.07);
        if (!d) continue;
        c.fillStyle = ivory;
        c.font = "900 29px Arial";
        c.save();
        c.translate(x - side * 0.17, z + (d === 60 ? 1.24 : 0.84));
        c.scale(0.031, 0.046);
        c.fillText(String(d), 0, 0);
        c.restore();
      }
    }
    for (const x of [-70, -65, -60]) {
      // Ribbed firing mats with worn lead edges and an open guide ahead.
      bar("#171c1c", x, line - 0.95, 2.85, 4.65);
      for (let j = 0; j < 40; j++)
        bar("#494d4e", x, line - 3.17 + j * 0.11, 2.67, 0.043);
      for (const s of [-1, 1]) {
        bar(ochre, x + s * 1.47, line - 1.15, 0.088, 5.3);
        bar(ochre, x + s * 1.12, line - 3.74, 0.78, 0.16);
        bar(ivory, x + s * 0.74, line - 6.3, 0.11, 1.5);
        bar(ivory, x + s * 0.58, line - 7.02, 0.4, 0.11);
      }
    }
    const five = line - 5;
    bar(ochre, -65, five, 14.8, 0.155);
    for (const s of [-1, 1]) {
      const x = -65 + s * 2.5;
      bar("#302f2c", x, five, 2.2, 0.56);
      c.save();
      c.translate(x, five);
      c.transform(1, 0, -0.57 * s, 1, 0, 0);
      for (let i = -2; i <= 2; i++) bar(ochre, i * 0.39, 0, 0.21, 0.55);
      c.restore();
    }
    for (const [x, z, travel] of rails) {
      bar("#191b1c", x, z, travel * 2 + 0.9, 0.75);
      for (let u = -travel; u <= travel; u += 0.29)
        bar("#414747", x + u, z, 0.072, 0.63);
      for (const s of [-1, 1]) {
        bar("#111313", x, z + s * 0.18, travel * 2 + 0.68, 0.15);
        bar(ochre, x + s * (travel + 0.49), z, 0.16, 0.9);
        bar(ivory, x + s * (travel + 0.68), z, 0.09, 0.9);
      }
    }
    // The firing line sees more boots, skids and trolley traffic than the
    // far apron. Keep gaps in the paint anchored to the island coordinate.
    const r = rng(3916);
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 3700; i++) {
      c.globalAlpha = 0.28 + r() * 0.67;
      c.fillRect(
        -73 + r() * 16,
        46 - r() ** 2 * 67,
        0.04 + r() ** 5 * 0.24,
        0.04 + r() * 0.13,
      );
    }
  });
}

function deck(rain) {
  const mat = rangePaving(rain);
  const pave = mat.onBeforeCompile;
  paint ??= lanePaint();
  mat.customProgramCacheKey = () => "range-markings";
  mat.onBeforeCompile = (shader) => {
    pave(shader);
    shader.uniforms.lanes = { value: paint };
    shader.fragmentShader =
      "uniform sampler2D lanes;\n" +
      shader.fragmentShader.replace(
        "#include <lights_physical_fragment>",
        `
        vec4 marking=texture2D(lanes,vUv*vec2(5./16.,5./73.));
        float age=smoothstep(.305,.64,grit.r+.18*scuff);
        float intact=clamp(.12+age*.86-.73*wear.r-.9*seam,.04,.96);
        vec3 ink=marking.rgb*marking.rgb*(.47+grit.g*.41)*(1.-rain*.24);
        diffuseColor.rgb=mix(diffuseColor.rgb,ink,marking.a*intact);
        #include <lights_physical_fragment>
        `,
      );
  };
  return mat;
}

// Rubber block seams, recessed fasteners and impact clusters. The two
// lower sheets carry much heavier wear and are reserved for the far stop.
function rubber() {
  const mat = tile("slab", 0xffffff, 0.96, 0, 1.12);
  mat.map = canvasMap(1024, 1024, (c) => {
    const r = rng(7944);
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate((i % 2) * 512, i < 2 ? 0 : 512);
      c.fillStyle = "#1f2423";
      c.fillRect(0, 0, 512, 512);
      for (let j = 0; j < 4; j++) {
        for (let k = 0; k < 2; k++) {
          const x = 5 + k * 252,
            y = 5 + j * 126;
          c.fillStyle = ["#494c49", "#444945", "#4c504d", "#52534e"][
            Math.floor(r() * 4)
          ];
          c.fillRect(x, y, 249, 122);
          const fall = c.createLinearGradient(x, y, x, y + 122);
          fall.addColorStop(0, "#a39d886b");
          fall.addColorStop(0.04, "#14181a88");
          fall.addColorStop(0.17, "#28282900");
          fall.addColorStop(0.85, "#18181805");
          fall.addColorStop(1, "#1615105a");
          c.fillStyle = fall;
          c.fillRect(x, y, 249, 122);
          c.fillStyle = "#181f1e91";
          c.fillRect(x, y + 118, 249, 4);
          for (const u of [x + 12, x + 235]) {
            c.fillStyle = "#4e332b80";
            c.fillRect(u - 2, y + 14, 4, 14 + r() * 40);
            c.fillStyle = "#1c1e1d";
            c.beginPath();
            c.arc(u, y + 16, 6, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = "#a39378";
            c.fillRect(u - 3, y + 13, 6, 4);
          }
        }
      }
      const cx = 179 + r() * 150,
        cy = 193 + r() * 108;
      for (let n = 0; n < (i < 2 ? 18 : 244); n++) {
        const x = cx + (r() + r() - 1) * 158,
          y = cy + (r() + r() - 1) * 174,
          size = 0.8 + r() ** 2 * 4;
        if (i >= 2) {
          c.fillStyle = "#a79c851a";
          c.fillRect(x - 2 * size, y - 1.5 * size, size * 4, size * 3);
        }
        for (const under of [true, false]) {
          c.fillStyle = under ? "#b7ac98a3" : "#171a17eb";
          c.beginPath();
          c.arc(
            x,
            y + (under ? 1.4 : 0),
            size + (under ? 0.8 : 0),
            0,
            Math.PI * 2,
          );
          c.fill();
        }
      }
      for (let j = 0; j < 2600; j++) {
        c.fillStyle = j % 2 ? "#16151547" : "#d9dcc11b";
        c.fillRect(r() * 510, r() * 510, 0.52 + r() ** 6 * 11, 0.7 + r() * 1.8);
      }
      c.restore();
    }
  });
  mat.map.encoding = T.sRGBEncoding;
  return mat;
}

function plate(parent, x, width, rear, index) {
  const h = rear ? 2.41 : 1.76;
  const g = new T.PlaneGeometry(width - 0.022, h);
  const uv = g.attributes.uv;
  const sheet = rear ? [0, 2, 3, 1, 2, 0, 3, 1][index] : index % 2;
  for (let i = 0; i < uv.count; i++) {
    const u = index % 3 ? uv.getX(i) : 1 - uv.getX(i);
    uv.setXY(i, ((sheet % 2) + u) / 2, ((sheet < 2 ? 1 : 0) + uv.getY(i)) / 2);
  }
  const m = new T.Mesh(g, (liners ??= rubber()));
  m.position.set(x, 0.41 + h / 2, 0.265);
  m.receiveShadow = true;
  parent.add(m);
}

function stop(parent, rear, sideRuns) {
  const g = rear ? group(parent, -65, 0, -26) : group(parent, -74, 0, 12, half);
  const h = rear ? 4 : 2.8,
    w = rear ? 18 : 76;
  const casing = finish("bunker", 0xeadfce, 4.8);
  const steel = 0x595e5b;
  const count = rear ? 8 : 30;
  const span = rear ? 2.25 : 2.5;
  const start = w / 2 - count * span;
  // Local X points north along the side wall. Clip the concrete and liners
  // together where the dock road passes between the 50 and 60 m markers.
  const runs = sideRuns
    ? sideRuns.map(([lo, hi]) => [12 - hi, 12 - lo])
    : [[-w / 2, w / 2]];
  for (const [a, b] of runs) {
    const x = (a + b) / 2,
      length = b - a;
    cube(g, x, h / 2, -0.055, length, h, 0.59, casing);
    cube(g, x, h, 0, length + 0.18, 0.128, 0.88, 0x404947);
    cube(g, x, 0.21, 0.29, length, 0.42, 0.12, casing);
    cube(g, x, 0.37, 0.346, length, 0.105, 0.024, 0xc88630, false);
    cube(g, x, h - 0.24, 0.29, length, 0.115, 0.105, steel, false);
    for (let i = 0; i < count; i++) {
      const lo = Math.max(a, start + i * span);
      const hi = Math.min(b, start + (i + 1) * span);
      if (hi - lo > 0.05) plate(g, (lo + hi) / 2, hi - lo, rear, i);
    }
    for (const edge of [a, b])
      if (Math.abs(edge) < w / 2) {
        cube(g, edge, 1.4, 0, 0.09, 2.8, 0.72, steel);
        for (let i = 0; i < 4; i++)
          cube(g, edge, 0.43 + i * 0.66, 0, 0.11, 0.29, 0.75, 0xf6af32);
      }
  }
  for (let i = 0; i <= count; i += 2) {
    const x = Math.max(-w / 2 + 0.1, Math.min(w / 2 - 0.1, start + i * span));
    if (!runs.some(([a, b]) => x >= a && x <= b)) continue;
    cube(g, x, h / 2, 0.293, 0.19, h, 0.112, steel, false);
    cube(g, x, h / 2, 0.35, 0.12, h, 0.022, 0x323838, false);
    cube(g, x, 0.335, 0.345, 0.24, 0.62, 0.06, 0x393f3f, false);
  }
  function light(x) {
    cube(g, x, h - 0.26, 0.32, 0.48, 0.23, 0.13, 0x272d2d, false);
    cube(g, x, h - 0.12, 0.34, 0.57, 0.058, 0.18, 0x727874, false);
    lamp(g, x, h - 0.28, 0.385, 0xffbe72, 0.86);
  }
  if (rear) {
    sign(g, "AF   /   RANGE  01", 0, 3.184, 0.387, 7.62, 0.884);
    for (const x of [-7, -3.98, 3.98, 7]) light(x);
  } else {
    for (let d = 0; d <= 60; d += 10) {
      const x = 12 - line + d;
      const width = sideRuns && d === 60 ? 1.4 : 2.16;
      cube(g, x, 1.44, 0.31, width, 0.89, 0.133, 0xc5923b, false);
      sign(
        g,
        d ? d + " M" : "LINE",
        x,
        1.44,
        0.39,
        width - 0.1,
        0.79,
        0,
        "#212b2d",
      );
      light(x);
    }
  }
}

export function firingRange(parent, rain, sideRuns) {
  cube(parent, -65, 0.02, 13, 16, 0.045, 73, deck(rain), false);
  for (const [x, z, travel] of rails)
    for (const side of [-1, 1])
      cube(
        parent,
        x,
        0.055,
        z + side * 0.18,
        travel * 2 + 0.68,
        0.029,
        0.055,
        0x888b85,
        false,
      );
  stop(parent, false, sideRuns);
  stop(parent, true);
}

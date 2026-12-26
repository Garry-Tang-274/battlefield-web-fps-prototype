// Visual equipment uses the actual roster and weapon. A RIFT specialist
// still carries the cells when the induction wheel is slung.
import { srgb } from "./art.js?rev=20261226-r1";
import { group, cube, material, sides } from "./scenery.js?rev=20261226-r1";

const T = globalThis.THREE;
export function fieldRole(gun, specialist = false) {
  if (specialist || gun === "rift") return "rift";
  if (gun === "smg" || gun === "vx" || gun === "m12") return "smg";
  if (gun === "dmr" || gun === "s82") return "dmr";
  return "ar";
}

const dark = 0x242925,
  shell = 0x625d49,
  nickel = 0x929483;
function drum(parent, x, y, z, radius, h, color, sides = 12) {
  const g = new T.CylinderGeometry(radius, radius, h, sides);
  // Use the same texel density as the authored alloy parts.
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * radius * 24, uv.getY(i) * h * 3.9);
  const m = new T.Mesh(g, material(color, 0.39, 0.52));
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}

// The two tubes park above the visor and ride on its existing scissor mount.
function optics() {
  const root = new T.Group();
  const hinge = group(root, 0, 0.27, -0.205);
  cube(hinge, 0, 0.012, 0, 0.047, 0.058, 0.032, dark);
  drum(hinge, 0, 0.024, 0, 0.016, 0.079, nickel).rotation.z = Math.PI / 2;
  const frame = group(hinge, 0, 0.05, -0.022);
  frame.rotation.x = -0.82;
  frame.scale.setScalar(0.94);
  cube(frame, 0, 0, 0, 0.095, 0.03, 0.032, dark);
  drum(frame, 0, 0.018, 0, 0.01, 0.016, nickel, 8);
  for (const s of sides) {
    const x = 0.041 * s;
    drum(frame, x, 0, 0, 0.032, 0.104, dark);
    drum(frame, x, 0, 0, 0.035, 0.063, shell);
    drum(frame, x, 0.048, 0, 0.036, 0.02, dark);
    drum(frame, x, 0.056, 0, 0.031, 0.006, 0x5d655e);
    drum(frame, x, 0.06, 0, 0.027, 0.005, 0x234650).name = "visor";
    drum(frame, x, -0.049, 0, 0.035, 0.015, dark);
    for (let i = -1; i <= 1; i++)
      cube(frame, x, i * 0.011, -0.035, 0.024, 0.005, 0.005, 0x3d4038);
  }
  return root;
}

// Folded, die-cut strips start inside the helmet cover. Irregular hems break
// the skyline, with gaps for the rear lamp, side flashes and navigation plate.
function scrim() {
  const root = new T.Group();
  const p = [],
    uv = [],
    c = [],
    idx = [];
  const tones = [0x55573f, 0x909066, 0x747954, 0x4f5541, 0xa69b73].map(srgb);
  for (const [row, count, start] of [
    [0, 13, 0.03],
    [1, 23, 0.44],
    [2, 29, 0.85],
    [3, 33, 1.26],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.47 * row) * Math.PI * 2) / count;
      const rear = Math.cos(a),
        seed = i * 2.75 + row * 7.3;
      const sidePatch = rear > -0.56 && rear < 0.16;
      const limit = sidePatch
        ? 0.79
        : rear < -0.94
          ? 0.84
          : rear < -0.43
            ? 1.24
            : rear > 0.88
              ? 1.55
              : 1.95;
      const span = Math.min(limit - start, 0.66 + 0.17 * Math.cos(seed));
      if (span < 0.24) continue;
      const base = p.length / 3;
      const tone = tones[(i + row * 3) % tones.length];
      for (let j = 0; j < 4; j++) {
        const t = j / 3,
          angle = start + t * span;
        const lift = [0, 0.025, 0.013, 0.029][j] + 0.008 * Math.sin(seed + j);
        for (const s of sides) {
          const b =
            a +
            (s * [2.7, 3.7, 2.9, 1.8][j]) / count +
            t * 0.17 * Math.sin(seed);
          const r = (0.15 + lift) * Math.sin(angle);
          p.push(
            r * Math.sin(b),
            0.212 +
              (0.14 + lift) * Math.cos(angle) +
              0.006 * s * Math.sin(j + seed),
            r * 1.09 * Math.cos(b) - 0.007,
          );
          uv.push(0.37 * i + s * 0.053, row * 0.19 + t * 0.24);
          const shade = [0.51, 0.99, 0.77, 1.04][j];
          c.push(tone.r * shade, tone.g * shade, tone.b * shade);
        }
        const k = base + j * 2;
        if (j) idx.push(k - 2, k, k - 1, k, k + 1, k - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const cover = new T.Mesh(g, material(0xffffff, 0, 0.91));
  cover.name = "camo";
  root.add(cover);
  return root;
}

// Two sealed cells on a canted cradle, opposite the radio antenna. Keep the
// yellow latch of the RIFT, but no live glint or emissive charge when stowed.
function cells() {
  const root = new T.Group();
  const rack = group(root, -0.23, 1.42, 0.278);
  rack.rotation.set(-0.16, -0.17, 0.197);
  const amber = 0xe69137;
  for (const s of sides) {
    const x = 0.049 * s;
    const cell = group(rack, x, 0.017 * s, 0);
    drum(cell, 0, 0.026, 0, 0.041, 0.481, 0x66644f);
    drum(cell, 0, -0.19, 0, 0.046, 0.056, dark);
    drum(cell, 0, 0.229, 0, 0.044, 0.021, amber);
    drum(cell, 0, 0.27, 0, 0.047, 0.048, dark);
    drum(cell, 0, 0.296, 0, 0.037, 0.011, nickel);
    drum(cell, 0, 0.302, 0, 0.027, 0.006, 0x313939);
    cube(cell, 0, 0.307, 0, 0.033, 0.008, 0.011, 0xbf8551);
    for (const z of sides) {
      cube(cell, 0, 0.117, z * 0.041, 0.029, 0.134, 0.006, dark);
      cube(cell, 0, 0.157, z * 0.045, 0.015, 0.034, 0.004, amber);
      for (let k = 0; k < 3; k++)
        cube(
          cell,
          0,
          0.082 + k * 0.013,
          z * 0.045,
          0.018,
          0.006,
          0.004,
          nickel,
        );
      cube(cell, z * 0.041, 0.129, 0, 0.008, 0.145, 0.028, dark);
      cube(cell, z * 0.046, 0.166, 0, 0.005, 0.032, 0.018, amber);
    }
    for (const y of [-0.134, 0.024])
      drum(rack, x, y, 0, 0.047, 0.039, 0x454636);
  }
  for (const y of [-0.134, 0.024]) {
    cube(rack, 0.041, y, -0.042, 0.242, 0.041, 0.047, dark);
    cube(rack, 0, y, 0.036, 0.091, 0.038, 0.022, shell);
    cube(rack, 0, y, 0.049, 0.034, 0.027, 0.006, dark);
  }
  return root;
}

export function fieldAccessories() {
  return [
    { role: "smg", name: "head", source: optics() },
    { role: "dmr", name: "head", source: scrim() },
    { role: "rift", name: "chest", source: cells() },
  ];
}

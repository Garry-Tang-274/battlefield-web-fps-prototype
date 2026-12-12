// M/V Kestrel. A stranded island coaster, bow forward (-Z). A flared
// stem and a flat transom, with separate sheer, boot stripe and deck.
import T from "three";
import { add, stage, drum, link, block, cord, ring, orb, both, writeModel } from "./sculpt.mjs";

const paint = 0x40555b,
  rust = 0x9e4931,
  white = 0xd9d1b0,
  blue = 0x223441,
  dark = 0x212725,
  gold = 0xd68b32,
  zinc = 0x868f8d,
  soot = 0x353532;
const roll = "enamel";

function hull(p) {
  // Station, beam at deck, beam at water, freeboard.
  const lines = [
    [-34, 0.05, 0, 6.55],
    [-33.6, 0.62, 0.06, 6.48],
    [-31, 2.78, 1.04, 6.03],
    [-28, 4.31, 2.61, 5.39],
    [-24, 5.72, 4.48, 4.71],
    [-19, 6.31, 5.85, 4.35],
    [-13, 6.49, 6.42, 4.18],
    [-8, 6.5, 6.5, 4.12],
    [0, 6.5, 6.5, 4.1],
    [9, 6.5, 6.5, 4.11],
    [16, 6.5, 6.44, 4.14],
    [21, 6.5, 6.16, 4.21],
    [25, 6.43, 5.75, 4.27],
    [29, 6.09, 4.27, 4.42],
    [30.8, 5.37, 3.64, 4.5],
    [31.5, 4.42, 3.2, 4.53],
    [31.6, 0.01, 0, 4.53],
  ];
  function strip(profile, colour, reverse = false) {
    const v = [],
      tex = [],
      idx = [];
    for (const [z, w, foot, y] of lines) {
      const row = profile(w, foot, y);
      const base = v.length / 3;
      for (const [i, [x, h]] of row.entries()) {
        v.push(x, h, z);
        tex.push(z * 0.23, (row[0][0] === -row.at(-1)[0] ? x : h) * 0.23);
        if (base === 0 || i === 0) continue;
        const b = base + i,
          a = b - row.length;
        idx.push(a - 1, b - 1, a, b - 1, b, a);
      }
    }
    if (reverse) idx.reverse();
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(p, g, 0, 0, 0, colour, [], roll);
  }
  strip(
    (w, f, y) => [
      [-w, y],
      [0, y],
      [w, y],
    ],
    0x71695b,
  );
  for (const s of both) {
    strip(
      (w, f) => [
        [s * f * 0.49, -4.2],
        [s * f * 0.96, -1.5],
        [s * f, 0.51],
      ],
      rust,
      s > 0,
    );
    strip(
      (w, f) => [
        [s * f, 0.51],
        [s * (f * 0.89 + w * 0.11), 0.87],
      ],
      0xd69750,
      s > 0,
    );
    strip(
      (w, f, y) => [
        [s * (f * 0.89 + w * 0.11), 0.87],
        [s * (w * 0.77 + f * 0.23), y - 0.96],
        [s * w, y - 0.18],
      ],
      blue,
      s > 0,
    );
    strip(
      (w, f, y) => [
        [s * w, y - 0.18],
        [s * w, y + 0.11],
      ],
      paint,
      s > 0,
    );
    for (let j = 0; j < lines.length - 1; j++) {
      const [z, w, , y] = lines[j],
        [z2, w2, , y2] = lines[j + 1];
      const count = Math.ceil((z2 - z) / 2.1);
      for (let a = 0; a < count; a++) {
        const t = a / count;
        drum(
          p,
          s * (w + (w2 - w) * t),
          y + (y2 - y) * t + 0.56,
          z + (z2 - z) * t,
          0.036,
          1.06,
          zinc,
          "y",
          6,
        );
      }
      for (const h of [0.61, 1.065]) link(p, [s * w, y + h, z], [s * w2, y2 + h, z2], 0.037, zinc, roll, 6);
    }
    for (const z of [-22, -17, -12, -7, 0, 7, 12, 17, 22]) {
      const x = Math.abs(z) > 19 ? 5.87 : 6.49;
      ring(p, x * s, 3.46, z, 0.302, 0.078, dark, "x", 12, "rubber", 5);
    }
  }
  block(p, 0, 4.49, -22.8, 9.1, 0.27, 3.2, paint);
  for (const s of both) {
    drum(p, 3.32 * s, 5.1, -23, 0.47, 0.85, blue, "y", 12);
    drum(p, 3.32 * s, 5.57, -23, 0.56, 0.14, soot, "y", 12);
    drum(p, 1.48 * s, 5.78, -27, 0.53, 0.82, paint, "x", 12);
  }
}
function bridge(p) {
  for (let i = 0; i < 3; i++) {
    const y = 5.54 + 2.48 * i,
      width = 8.14 - i * 0.52;
    block(p, 0, y, 20, width, 2.49, 7.68, white, 0, [], roll, 0.32);
    block(p, 0, y + 1.2, 20.37, width + 1.5, 0.25, 9.08, paint);
    for (const s of both) {
      for (const z of [17.2, 18.8, 21.6, 22.9])
        block(p, width * 0.5 * s, y + 0.29, z, 0.085, 0.72, 0.82, blue, 0, [], "visor");
      block(p, (width * 0.5 + 0.044) * s, y, 20.05, 0.1, 1.86, 0.93, zinc);
      link(
        p,
        [s * (width * 0.5 + 0.67), y + 2.14, 15.9],
        [s * (width * 0.5 + 0.67), y + 2.14, 24.76],
        0.039,
        white,
        roll,
        6,
      );
      for (let j = 0; j < 6; j++)
        drum(p, (width * 0.5 + 0.67) * s, y + 1.7, 15.9 + j * 1.761, 0.029, 0.94, zinc, "y", 6);
    }
    for (let k = -2; k <= 2; k++) block(p, k * 1.33, y + 0.29, 16.148, 0.76, 0.73, 0.15, blue);
  }
  block(p, 0, 12.78, 19.61, 9.78, 2.36, 5.77, white, 0, [], roll, 0.22);
  block(p, 0, 12.03, 18.17, 12.55, 0.26, 3.55, white);
  for (let k = -4; k <= 4; k++) {
    block(p, k * 1.067, 13.21, 16.691, 0.971, 1.02, 0.18, 0x1e424a, 0, [-0.155], "visor");
    for (const s of both)
      if (k % 2 === 0)
        block(p, 4.89 * s, 13.18, 19.51 + k * 0.54, 0.18, 1.04, 0.95, 0x1a3942, 0, [], "visor");
  }
  block(p, 0, 14.07, 19.51, 10.27, 0.345, 6.24, blue);
  const tower = stage("", p, 0, 14.25, 19.33);
  drum(tower, 0, 3.44, 0, 0.093, 6.9, white, "y", 10, roll, 0.238);
  for (const y of [1.25, 4.27, 5.65]) {
    const w = 2.34 - y * 0.16;
    block(tower, 0, y, 0, w * 2, 0.113, 0.27, zinc);
    for (const s of both) {
      link(tower, [w * s, y, 0], [0, y - 1.05, 0], 0.051, zinc);
      drum(tower, s * w, y + 0.54, 0, 0.038, 1.07, white, "y", 6);
    }
  }
  drum(tower, 0, 7.04, 0, 0.146, 0.32, 0xfd4821, "y", 9, "glint");
  block(tower, -0.83, 4.51, 0, 2.63, 0.29, 0.29, white);
  for (const s of both) {
    drum(tower, 3.46 * s, 0.72, 1.27, 0.113, 1.4, zinc);
    orb(tower, 3.46 * s, 1.4, 1.27, 0.59, 0.621, 0.59, white, roll, 10);
    cord(
      tower,
      [
        [s * 4.8, 0, -1.2],
        [1.48 * s, 2.5, -0.54],
        [0, 4.3, 0],
      ],
      0.026,
      dark,
      roll,
      5,
      6,
    );
    // Suspended rescue launch, boarding ladder and aerials.
    for (const z of [23.1, 27.6]) {
      link(p, [s * 4, 4.5, z], [s * 4, 8.64, z], 0.143, white);
      link(p, [s * 4, 8.64, z], [s * 5.51, 8.64, z], 0.129, white);
      link(p, [s * 4, 7.19, z], [s * 5.39, 8.64, z], 0.074, white);
      link(p, [s * 5.37, 8.64, z], [s * 5.21, 6.4, z], 0.041, dark);
    }
    orb(p, s * 5.14, 6.69, 25.34, 1.01, 0.806, 2.947, 0xc25b22, roll);
    block(p, s * 5.14, 7.341, 25.41, 1.21, 0.53, 1.71, 0xb45422, 0.12);
    block(p, s * 5.14, 7.4, 25.41, 1.25, 0.21, 1.73, dark, 0.054);
    block(p, s * 5.14, 6.58, 25.32, 2.03, 0.14, 4.54, dark, 0.067);
    for (const x of [s * 4.86, s * 5.45]) link(p, [x, 4.09, 16.99], [x, 11.98, 18.33], 0.054, zinc);
    for (let j = 0; j < 17; j++)
      block(p, s * 5.14, 4.53 + j * 0.443, 17.06 + j * 0.077, 0.57, 0.063, 0.139, white);
  }
  const funnel = stage("", p, 0, 7.2, 25.8, [-0.096]);
  for (const [y, h, c] of [
    [0, 5.7, paint],
    [4.8, 4.3, rust],
    [6.93, 0.59, white],
    [7.84, 1.31, dark],
  ])
    block(funnel, 0, y, 0, 3.48, h, 3.07, c, 0.21, [], roll, 0.38);
  for (const x of [-0.93, 0, 0.93]) drum(funnel, x, 8.62, 0, 0.37, 1.17, dark);
}

function load(p) {
  block(p, 0, 4.5, -2.7, 10.54, 0.89, 35.7, soot);
  let i = 0;
  const colors = [0x7c9894, 0x985339, 0x393f40, 0x8a4b2d, 0x38546e, 0x576662, 0xcf995b];
  for (let z = -17; z <= 9; z += 6.28)
    for (const x of [-3.69, -1.23, 1.23, 3.69]) {
      const n = z < -13 ? 1 : z < 4 && x < 0 ? 1 : z > 5 && x > 0 ? 3 : 2;
      for (let j = 0; j < n; j++) {
        const crushed = z < 2 && x < 0 && z > -16;
        const g = stage("", p, x, 6.21 + 2.58 * j, z, crushed ? [0.037, 0.025, 0.099] : []);
        const c = crushed ? (i % 2 ? soot : 0x513d32) : colors[(i * 3 + (i % 5)) % colors.length];
        block(g, 0, 0, 0, 2.44, 2.51, 6.13, c, 0, [], roll, 0.37);
        for (const s of both) {
          for (let k = 0; k < 18; k++) block(g, 1.23 * s, 0, -2.81 + k * 0.33, 0.068, 2.45, 0.126, c);
          for (const t of both) block(g, 1.221 * s, 0.012, t * 3, 0.094, 2.54, 0.1, paint);
        }
        i++;
      }
    }
  // Folded derrick and fractured stays.
  for (const [x, z, reach, rise] of [
    [-5.72, 10.8, -9.21, 3.3],
    [5.72, -12, 13.7, 9.6],
  ]) {
    drum(p, x, 8.5, z, 0.456, 8.7, gold, "y", 12);
    block(p, x, 12.41, z, 1.63, 1.7, 2, white);
    block(p, x, 13, z, 1.75, 0.62, 2.17, blue);
    for (const s of both) {
      link(p, [x + s * 0.54, 11, z], [x + s * 0.13, 11 + rise, z + reach], 0.156, gold);
      link(p, [x + s * 0.16, 17, z + 0.26], [x + s * 0.16, 11 + rise, z + reach], 0.045, dark);
      link(p, [x + s * 0.59, 12, z - s * 0.71], [x + s * 0.16, 17, z + 0.26], 0.131, gold);
    }
    cord(
      p,
      [
        [x, 11 + rise, z + reach],
        [x + 0.35, 10, z + reach - 1],
        [x + 0.52, 7.63, z + reach],
      ],
      0.046,
      dark,
      roll,
      6,
      9,
    );
  }
  drum(p, 0, 9.57, -30, 0.091, 7.71, white, "y", 10, roll, 0.24);
  block(p, 0, 11.3, -30, 3.53, 0.142, 0.182, white);
  for (const s of both) link(p, [s * 3.28, 5.23, -27.68], [0, 11.32, -30], 0.034, blue);
}
export async function coaster() {
  const root = stage("kestrel");
  hull(root);
  bridge(root);
  load(root);
  await writeModel(root, "coaster", { distance: 4.8, ao: 48 });
}

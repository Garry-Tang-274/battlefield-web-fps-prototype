import { HULL_SECTIONS as sections } from "./flotilla.js?rev=20261226-r2";
import { Yard } from "./shipyard.js?rev=20261226-r2";
import { canvasMap, srgb } from "./art.js?rev=20261226-r2";
import { group } from "./scenery.js?rev=20261226-r2";

const T = window.THREE;
const navy = 0x27343d,
  grey = 0x758990,
  pale = 0xa9bbc0,
  rail = 0x8c9fa7,
  deep = 0x151f26;
const white = 0xe6ebde,
  rust = 0xbb663d,
  deck = 0x43525a,
  yellow = 0xfab354;
const sides = [-1, 1];
const stripe = (team) => (team === 1 ? 0x249aab : 0xd66039);

function keel(a, team) {
  // Flared bow, chined sides, exposed boot stripe and an inset waterline.
  function contour(k, y, push = 0) {
    const ring = [];
    for (const s of sides) {
      const seq = s === 1 ? [...sections].reverse() : sections;
      for (const [z, x, h] of seq)
        ring.push([
          x * k * s,
          typeof y === "number" ? y : y(h),
          z + push * Math.max(0, (-z - 18) / 20),
        ]);
    }
    return ring;
  }
  const rings = [
    [0.62, -4.7, 3.8, 0x403633],
    [0.82, -2.15, 2.4, 0x8a4435],
    [0.87, -1.77, 1.7, 0x803a30],
    [0.9, -1.31, 1.5, 0x202628],
    [0.92, -1.17, 1.37, 0x4d5658],
    [1, 0.65, 0.25, 0x596974],
    [1, (h) => h - 0.25, 0, grey],
    [1, (h) => h - 0.12, 0, navy],
    [0.99, (h) => h, 0, pale],
  ];
  let prior = null;
  for (const [k, y, push, color] of rings) {
    const r = contour(k, y, push);
    if (prior) a.loft(prior, r, color);
    prior = r;
  }
  for (let i = 0; i < sections.length - 1; i++) {
    const j = prior.length - 1 - i;
    a.face(deck, prior[i], prior[i + 1], prior[j - 1], prior[j]);
  }
  const color = stripe(team);
  for (const s of sides) {
    for (let i = 0; i < 2; i++) {
      const f = -15.5 + i * 1.52,
        l = i ? 0.38 : 0.9;
      const x = 5.422 * s;
      const pts = [
        [x, 0.66, f],
        [x, 2.35, f - 1.12],
        [x, 2.35, f - 1.12 + l],
        [x, 0.66, f + l],
      ];
      if (s < 0) pts.reverse();
      a.face(i ? white : color, ...pts);
    }
    // Leave a full uninterrupted panel for the hull number.
    for (let i = 2; i < 9; i++) {
      const z = -10.3 + i * 3.51;
      a.slab(s * 5.402, 1.62, z, 0.096, 0.42, 0.86, navy);
      a.slab(s * 5.418, 1.65, z, 0.116, 0.12, 0.76, deep);
      a.slab(s * 5.443, 2.02, z, 0.14, 0.046, 1.02, pale);
      if (i % 2) {
        a.pipe(
          [s * 5.444, 0.76, z + 0.65],
          [s * 5.436, 2.32, z + 0.65],
          0.035,
          rail,
          5,
        );
        a.pipe(
          [s * 5.444, 0.76, z + 0.38],
          [s * 5.436, 2.32, z + 0.38],
          0.035,
          rail,
          5,
        );
        for (let k = 0; k < 5; k++)
          a.pipe(
            [s * 5.45, 0.86 + k * 0.31, z + 0.38],
            [s * 5.45, 0.86 + k * 0.31, z + 0.65],
            0.022,
            pale,
            4,
          );
      }
    }
    for (const z of [-12.68, 5.61, 19.18]) {
      for (let j = 0; j < 6; j++) {
        const y = 0.81 + j * 0.215;
        a.slab(
          s * (z < 19 ? 5.406 : 5.39),
          y,
          z,
          0.033,
          0.072,
          j % 2 ? 0.14 : 0.31,
          white,
        );
      }
    }
    for (let i = 1; i < sections.length - 1; i++) {
      const [z, x, y] = sections[i],
        [z1, x1, y1] = sections[i + 1];
      const count = Math.ceil((z1 - z) / 2.25);
      const at = (t, v) => [
        s * ((x + (x1 - x) * t) * 0.97 - 0.06),
        y + (y1 - y) * t + v,
        z + (z1 - z) * t,
      ];
      for (let j = 0; j < count; j++)
        a.pipe(at(j / count, 0), at(j / count, 0.85), 0.034, rail, 5);
      for (const h of [0.39, 0.84])
        a.pipe(at(0, h), at(1, h), 0.024, h > 0.5 ? pale : rail, 5);
    }
    // Anchor pockets, bollards and short lengths of cable up to the capstan.
    a.pipe([s * 2.05, 1.73, -32.5], [s * 2.52, 1.73, -32.5], 0.52, navy, 12);
    a.pipe([s * 2.35, 1.83, -32.5], [s * 2.65, 1.03, -32.6], 0.119, deep);
    a.pipe([s * 2.57, 1.01, -33.2], [s * 2.72, 1.07, -31.91], 0.113, deep);
    a.pole(s * 0.91, 2.96, -31.62, 0.39, 0.47, navy);
    a.pole(s * 0.91, 3.39, -31.62, 0.44, 0.09, rail);
    a.pipe([s * 0.94, 3.21, -31.62], [s * 0.37, 3.32, -35.57], 0.096, deep);
    // Seating plates, chain guides and two slim prow fairleads.
    for (let j = 0; j < 6; j++)
      a.slab(
        s * (0.86 - 0.088 * j),
        3.25 + j * 0.016,
        -32.04 - j * 0.57,
        0.28,
        0.085,
        0.16,
        rail,
      );
    a.slab(s * 0.59, 3.21, -35.28, 0.31, 0.33, 0.59, navy, 0.04);
    for (const z of [-23, -19.5, 24, 32]) {
      const x = (z === -23 ? 4.05 : 4.42) * s,
        y = z < 0 ? 2.68 : 2.025;
      a.slab(x, y, z, 0.42, 0.075, 1.06, navy);
      for (const offset of [-0.29, 0.29])
        a.pole(x, y + 0.06, z + offset, 0.15, 0.34, deep, 8, 0.18);
    }
  }
}

function foredeck(a) {
  // A faceted enclosed bow gun with a tapered barrel and recoil sleeve.
  a.pole(0, 2.73, -26.55, 2.12, 0.24, navy, 24, 1.86);
  a.pole(0, 2.96, -26.55, 1.68, 0.28, rail, 20);
  a.slab(0, 3.2, -26.55, 3.3, 1.57, 3.83, grey, 0.66, 0.53, pale, 0.22);
  a.slab(0, 3.38, -28.26, 0.84, 0.99, 0.46, navy, 0.18);
  const barrel = (t) => [0, 3.84 + t * 0.17, -28.39 - t];
  a.pipe(barrel(0), barrel(2), 0.265, grey, 12, 0.215);
  a.pipe(barrel(1.94), barrel(5.8), 0.177, rail, 12, 0.102);
  a.pipe(barrel(5.6), barrel(5.97), 0.129, navy, 12);
  a.pipe(barrel(5.97), barrel(6), 0.082, deep, 12);
  a.slab(0, 2.6, -16, 6.03, 0.43, 7.25, navy, 0.24, 0.09);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const x = (i - 2.5) * 0.95,
        z = -16 + (j - 2.5) * 1.12;
      a.slab(x, 3.03, z, 0.88, 0.105, 1.04, rail, 0.09);
      a.slab(x, 3.13, z, 0.72, 0.046, 0.87, deck, 0.09);
      a.slab(x, 3.17, z + 0.34, 0.51, 0.053, 0.064, j % 2 ? grey : yellow);
    }
  for (const s of sides) {
    a.slab(s * 3.369, 2.615, -16, 0.059, 0.034, 8.74, yellow);
    a.slab(s * 3.367, 2.615, -23, 0.062, 0.04, 3.6, white);
  }
}

function bridge(a, team) {
  const color = stripe(team);
  a.slab(0, 2.6, -0.9, 8.25, 3.61, 20.6, grey, 1.12, 0.57, rail, 0.4);
  a.slab(0, 6.17, -0.47, 7.21, 0.41, 19.38, deck, 0.7, 0.04);
  a.slab(0, 6.51, -5.22, 7.18, 1.76, 8.87, rail, 0.85, 0.32, pale, 0.22);
  a.slab(0, 8.21, -5.25, 7.72, 0.34, 8.8, grey, 0.89, 0.07);
  a.slab(0, 8.55, -5.26, 7.24, 1.37, 8.4, navy, 1.1, -0.18, navy, -0.14);
  a.slab(0, 9.87, -5.48, 7.97, 0.35, 8.97, pale, 1.19, 0.03, deck);
  a.slab(0, 10.2, -5.45, 6.83, 0.16, 7.83, grey, 0.83, 0.07);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.739;
    a.slab(x, 8.59, -9.668, 0.088, 1.29, 0.39, rail);
    if (i < 3) {
      const w = x + 0.367;
      a.face(
        0x254052,
        [w - 0.29, 8.69, -9.552],
        [w - 0.29, 9.74, -9.814],
        [w + 0.29, 9.74, -9.814],
        [w + 0.29, 8.69, -9.552],
      );
    }
  }
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const z = -8.25 + i * 0.92;
      a.pipe([s * 3.61, 8.5, z], [s * 3.87, 9.95, z - 0.13], 0.056, pale, 5);
      if (i < 6) {
        const pane = [
          [s * 3.664, 8.68, z + 0.03],
          [s * 3.81, 9.76, z - 0.078],
          [s * 3.81, 9.76, z + 0.72],
          [s * 3.664, 8.68, z + 0.838],
        ];
        if (s < 0) pane.reverse();
        a.face(i % 3 ? 0x314954 : 0x223c4a, ...pane);
      }
    }
    a.slab(s * 3.95, 8, -5.42, 1.36, 0.56, 4.6, grey, 0.23);
    a.slab(s * 4.24, 8.56, -5.44, 0.8, 0.1, 4.1, deck);
    a.slab(
      s * 4.23,
      8.67,
      -7.27,
      0.59,
      0.43,
      0.54,
      s > 0 ? 0x38916c : 0xd64a37,
      0.09,
    );
    a.pole(s * 3.15, 10.05, -6.6, 0.1, 2.36, deep, 6, 0.051);
    a.pole(s * 2.41, 10.12, -3.3, 0.56, 0.52, pale, 12, 0.39);
    a.slab(s * 3.873, 5.01, -4.4, 0.19, 0.23, 10.5, color);
    for (const at of [-8, -4.5, -1.2, 4.6, 6.4]) {
      a.slab(s * 4, 3.02, at, 0.13, 1.72, 0.93, deck);
      a.slab(s * 4.09, 3.09, at, 0.09, 1.59, 0.81, rail);
      a.slab(s * 4.14, 4.14, at, 0.11, 0.33, 0.44, navy);
      a.slab(s * 4.152, 3.74, at + 0.24, 0.132, 0.067, 0.242, deep);
      for (const h of [3.24, 3.81, 4.44])
        a.slab(s * 4.126, h, at - 0.37, 0.11, 0.148, 0.093, navy);
      a.slab(s * 4.09, 4.79, at, 0.214, 0.06, 1.02, pale);
    }
    // Fire main, hose rack and lifebuoys on the weather deck.
    a.pipe([s * 4.161, 2.92, -9.94], [s * 4.161, 2.92, 8.19], 0.052, rail, 6);
    for (const z of [-6.36, 2.22, 7.73]) {
      a.slab(s * 4.02, 3.35, z, 0.248, 0.79, 0.78, navy, 0.03);
      a.slab(s * 4.14, 3.397, z, 0.066, 0.69, 0.685, 0xb14b37);
      a.slab(s * 4.187, 3.77, z, 0.028, 0.079, 0.46, white);
      const p = (i) => [
        s * 4.16,
        4.67 + 0.319 * Math.sin((i * Math.PI) / 8),
        z + 0.319 * Math.cos((i * Math.PI) / 8),
      ];
      for (let i = 0; i < 16; i++)
        a.pipe(p(i), p(i + 1), 0.077, i % 4 ? 0xe35322 : white, 5);
    }
    // Boarding ladder and handrails leading up to the radar deck.
    for (const z of [0.425, 0.98]) {
      a.pipe([s * 4.285, 2.68, z], [s * 3.83, 7.12, z], 0.046, pale, 6);
      a.pipe([s * 3.83, 7.12, z], [s * 3.248, 7.12, z], 0.046, pale, 6);
      a.pipe([s * 3.248, 7.12, z], [s * 3.248, 6.55, z], 0.046, pale, 6);
    }
    for (let j = 0; j < 13; j++) {
      const y = 2.86 + j * 0.293,
        x = s * (4.252 - j * 0.03);
      a.pipe([x, y, 0.434], [x, y, 0.982], 0.034, j % 4 ? pale : yellow, 5);
    }
    // Exposed liferaft canisters strapped to the bulwark.
    for (let j = 0; j < 4; j++) {
      const x = s * 4.38,
        z = -7.82 + j * 1.82;
      a.slab(x, 5.39, z, 0.86, 0.14, 1.6, navy);
      a.pipe([x, 5.83, z - 0.76], [x, 5.83, z + 0.76], 0.33, white, 10);
      for (const h of [-0.43, 0.43])
        a.pipe([x, 5.83, z + h], [x, 5.83, z + h + 0.088], 0.356, navy, 10);
    }
  }
}

function command(a) {
  a.slab(0, 6.54, 0.7, 4.05, 5.7, 3.72, rail, 0.7, 1, pale);
  a.slab(0, 12.12, 0.7, 3.14, 0.27, 2.89, deck, 0.41);
  a.slab(0, 12.4, 0.7, 1.75, 2.84, 1.95, pale, 0.27, 0.39);
  a.pole(0, 15.24, 0.7, 0.33, 1.81, navy);
  for (const s of sides) {
    a.slab(s * 1.39, 10.72, 0.56, 0.19, 1.27, 1.52, deck);
    a.pipe([s * 0.55, 12.48, 0.62], [s * 3.9, 14.25, 0.62], 0.072, rail, 6);
    a.slab(s * 2.35, 14.21, 0.64, 3.46, 0.17, 0.33, pale);
    for (const x of [2.6, 3.84]) {
      a.pole(s * x, 14.3, 0.64, 0.073, 1.47, navy, 6, 0.025);
      a.pole(s * x, 14.27, 0.64, 0.15, 0.37, white, 8, 0.09);
    }
    a.pipe([s * 0.52, 15.1, 0.33], [s * 3.87, 9.84, -4.37], 0.016, deep, 4);
    a.pipe([s * 0.52, 15.1, 0.33], [s * 3.87, 7.42, 17.9], 0.016, deep, 4);
    a.pole(s * 2.09, 6.57, 3.94, 0.54, 0.9, navy, 12);
    a.pole(s * 2.09, 7.46, 3.94, 0.91, 0.41, pale, 16);
    a.pole(s * 2.09, 7.84, 3.94, 0.87, 0.62, white, 16, 0.59);
    a.pole(s * 2.09, 8.45, 3.94, 0.6, 0.15, white, 16, 0.22);
  }
  // Dark louvred uptakes, angled aft, and the forward faces of the AESA.
  a.slab(0, 6.57, 6.99, 4.3, 3.59, 3.88, grey, 0.42, 0.62, navy, 1.12);
  a.slab(0, 10.1, 8.14, 3.16, 0.65, 2.7, navy, 0.27, 0.09, deep, 0.16);
  for (let i = 0; i < 7; i++)
    a.slab(0, 10.75, 7.23 + i * 0.337, 2.68, 0.09, 0.097, deck);
  for (const s of sides) {
    for (let i = 0; i < 4; i++)
      a.slab(
        s * (2.12 - 0.059 * i),
        7.26 + i * 0.28,
        6.83,
        0.067,
        0.123,
        1.98,
        navy,
      );
    a.slab(s * 1.42, 10.57, 0.31, 0.08, 0.97, 1.16, navy);
  }
}
function radar() {
  const a = new Yard();
  a.pole(0, 0, 0, 0.41, 0.64, navy);
  a.slab(0, 0.54, 0, 4.11, 0.77, 0.63, rail, 0.12);
  a.slab(0, 0.58, -0.31, 3.94, 0.68, 0.13, deep);
  for (let i = -5; i <= 5; i++)
    a.slab(i * 0.358, 0.61, -0.386, 0.31, 0.61, 0.036, deck);
  a.pipe([-2, 0.63, 0.36], [0, 0.02, 0.1], 0.066, navy);
  a.pipe([2, 0.63, 0.36], [0, 0.02, 0.1], 0.066, navy);
  return a.build("Frigate / sweeping array", false);
}
function hangar(a, team) {
  a.slab(0, 2.6, 14.91, 8.85, 4.52, 12.1, grey, 0.63, 0.46, pale);
  a.slab(0, 7.07, 14.91, 8.17, 0.21, 11.52, pale, 0.31, 0.04, deck);
  a.slab(0, 2.46, 20.87, 6.16, 4.31, 0.45, navy);
  for (let i = 0; i < 15; i++)
    a.slab(0, 2.6 + i * 0.247, 21.11, 5.79, 0.223, 0.12, i % 2 ? grey : rail);
  a.slab(0, 5.84, 21.19, 5.79, 0.24, 0.034, stripe(team));
  for (const s of sides) {
    a.slab(s * 4.01, 3.35, 15, 0.66, 2.72, 6.4, navy);
    for (let i = 0; i < 9; i++)
      a.slab(s * 4.38, 3.57 + i * 0.27, 15, 0.104, 0.156, 6.04, rail);
    a.pole(s * 3.69, 7.15, 18.47, 0.071, 2.83, navy, 6, 0.025);
    // Inclined launch tubes.
    for (let i = 0; i < 4; i++) {
      const z = 11 + i * 0.71;
      a.pipe([s * 1.02, 7.34, z], [s * 3.41, 8.44, z], 0.339, rail, 8);
      a.pipe([s * 3.41, 8.44, z], [s * 3.52, 8.49, z], 0.34, navy, 8);
    }
  }
  a.pole(0, 7.27, 16.72, 1.13, 0.29, grey, 16, 0.93);
  a.slab(0, 7.55, 16.72, 1.24, 1.44, 1.61, pale, 0.18, 0.16);
  a.pole(0, 8.9, 16.64, 0.52, 0.44, pale, 12, 0.39);
  a.pipe([0, 8.32, 17], [0, 8.78, 19.47], 0.124, navy);
  for (const s of sides) {
    for (let j = 0; j < 7; j++) {
      const z = 21.71 + j * 2.217;
      a.slab(s * 4.79, 2.09, z, 0.238, 0.124, 0.4, navy);
      a.slab(s * 4.79, 2.214, z, 0.19, 0.082, 0.32, j ? white : yellow);
    }
    a.slab(s * 4.3, 2.027, 28.65, 0.094, 0.03, 12.8, white);
    for (let i = 0; i < 7; i++)
      a.slab(s * 3.86, 2.031, 23.05 + i * 1.77, 0.53, 0.038, 0.12, yellow);
  }
  for (const z of [22.72, 34.9]) a.slab(0, 2.027, z, 8.6, 0.032, 0.092, white);
  for (let n = 0; n < 40; n++) {
    const point = (i, r) => [
      Math.cos((i * Math.PI) / 20) * r,
      2.064,
      Math.sin((i * Math.PI) / 20) * r + 28.67,
    ];
    a.face(
      yellow,
      point(n, 3.49),
      point(n + 1, 3.49),
      point(n + 1, 3.68),
      point(n, 3.68),
    );
  }
  for (const s of sides)
    a.slab(s * 0.96, 2.043, 28.67, 0.38, 0.04, 3.54, white);
  a.slab(0, 2.045, 28.67, 1.86, 0.043, 0.39, white);
  for (let j = 0; j < 4; j++)
    a.slab(0, 2.029, 32.6 + j * 0.83, 0.119, 0.046, 0.52, yellow);
}

function pennants(parent, team) {
  const number = team === 1 ? "784" : "623",
    name = team === 1 ? "NEREID" : "CORMORANT";
  const map = canvasMap(1024, 256, (c, w, h) => {
    c.fillStyle = "white";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "900 222px Arial, sans-serif";
    c.fillText(number, 218, h * 0.55);
    c.fillRect(455, 43, 9, 163);
    c.font = "800 72px Arial, sans-serif";
    c.fillText(name, 744, 102);
    c.font = "600 39px Arial, sans-serif";
    c.fillText("F  /  " + number + "    •    08", 744, 172);
  });
  const mat = new T.MeshStandardMaterial({
    map,
    color: srgb(0xe0e5db),
    alphaTest: 0.4,
    roughness: 0.81,
    metalness: 0.06,
  });
  const plate = new T.PlaneGeometry(5.23, 1.3);
  for (const s of sides) {
    const mark = new T.Mesh(plate, mat);
    mark.position.set(s * 5.418, 1.55, -8.93);
    mark.rotation.y = (s * Math.PI) / 2;
    mark.receiveShadow = true;
    parent.add(mark);
  }
}

export function makeFrigate(parent, berth) {
  const { team, x, z } = berth;
  const root = group(parent, x, 0, z, team === 1 ? 0 : Math.PI);
  const a = new Yard();
  keel(a, team);
  foredeck(a);
  bridge(a, team);
  command(a);
  hangar(a, team);
  const ship = a.build(
    "Guided frigate / " + (team === 1 ? "Nereid" : "Cormorant"),
    true,
    true,
  );
  root.add(ship);
  const sensor = radar();
  sensor.position.set(0, 16.51, 0.7);
  root.add(sensor);
  pennants(root, team);
  const lens = new T.Mesh(
    new T.SphereGeometry(0.152, 10, 6),
    new T.MeshBasicMaterial({
      color: team === 1 ? 0x8affff : 0xff814a,
      toneMapped: false,
    }),
  );
  lens.position.set(0, 17.96, 0.7);
  root.add(lens);
  root.traverse((obj) => obj.layers.enable(1));
  return (t, damage) => {
    const sea = t * 0.78 + team * 0.91;
    root.position.y = Math.sin(sea) * 0.088;
    root.rotation.z = 0.0046 * Math.sin(sea * 1.486) + damage * 0.013;
    root.rotation.x = 0.002 * Math.cos(sea);
    sensor.rotation.y = damage >= 1 ? 0 : t * 1.77;
    lens.visible = damage < 1 && Math.sin(t * 5.45) > 0.03;
  };
}

import T from "three";
// Articulated coast patrol operator: real hinge origins for each leg segment, a
// separate head and a carrier for the handheld prop. Close and distant rigs match.
import {
  stage,
  add,
  vec,
  block,
  padded,
  drum,
  link,
  ring,
  cord,
  orb,
  loft,
  profile,
  writeModel,
  pi,
  tau,
  both,
} from "./sculpt.mjs";
import { fold } from "./gloves.mjs";
const { sin, cos, abs } = Math;
const cloth = "camo",
  nylon = "canvas",
  leather = "rubber",
  shell = "polymer";
const uniform = 0x939075,
  web = 0x786e51,
  pouch = 0x71684c,
  stitch = 0xb7aa86,
  backing = 0x484733,
  black = 0x242624,
  gun = 0x343739,
  metal = 0x595b56,
  stripe = 0x72958b;
let detail = true,
  hero = true;
function hem(p, points, tone = 0x948361, r = 0.0015) {
  cord(p, points, r, tone, nylon, 5, points.length * 2);
}
function zipper(p, x, y, z, w, dy = 0) {
  hem(
    p,
    [
      [x - w / 2, y, z],
      [x - w * 0.26, y + dy, z + 0.002],
      [x, y + dy, z + 0.005],
      [x + w * 0.34, y, z + 0.003],
      [x + w / 2, y, z],
    ],
    black,
    0.004,
  );
  for (let i = 0; i < 20; i++) {
    const u = i / 19 - 0.5;
    block(
      p,
      x + u * w,
      y + (i % 2 ? 1 : -1) * 0.0015 + dy * (0.5 - u),
      z + 0.005,
      0.003,
      0.005,
      0.002,
      metal,
    );
  }
  block(p, x - w * 0.327, y, z + 0.005, 0.012, 0.009, 0.008, metal, 0.002);
  hem(
    p,
    [
      [x - w * 0.32, y, z + 0.007],
      [x - w * 0.29, y - 0.012, z + 0.019],
      [x - w * 0.26, y - 0.042, z + 0.026],
      [x - w * 0.27, y - 0.048, z + 0.028],
      [x - w * 0.33, y, z + 0.006],
    ],
    web,
    0.0024,
  );
}
// A quilted field pouch needs its rounded silhouette and compressed seams,
// but not the portrait model's subdivided faces. The cloth flares below
// the flap and pulls tight under the strap down its centre.
function fieldPad(p, x, y, z, w, h, d, color, edge, rot = []) {
  const q = stage("", p, x, y, z, rot);
  const r = Math.min(edge, w * 0.29, h * 0.28, d * 0.35);
  const a = w / 2,
    b = h / 2,
    c = d / 2;
  const rows = [
    [-b, 0.001, 0.001],
    [-b, a - r, c - r],
    [-b + r, a, c],
    [-b * 0.29, a + r * 0.17, c + r * 0.19],
    [b * 0.16, a - r * 0.09, c - r * 0.24],
    [b - r, a, c],
    [b, a - r, c - r],
    [b, 0.001, 0.001],
  ];
  loft(
    q,
    rows.map(([v, s, t]) => [v, s, t, 0, 0, 0.42]),
    color,
    nylon,
    w > 0.2 ? 20 : 12,
    (pt, t, j) => {
      if (!j || j === rows.length - 1) return;
      const phase = j * 2.72 + x * 51 + z * 19;
      const outer = Math.cos(t);
      pt.x += r * 0.163 * sin(t * 3 + phase);
      pt.y += r * (0.13 * sin(t * 4 + phase + 0.9) - 0.19 * outer);
      pt.z +=
        r * (0.121 * sin(t * 5 + phase) - 0.46 * Math.max(0, outer) ** 12);
    },
  );
}

function fieldPacket(a, w, h, d, color) {
  fieldPad(a, 0, 0, 0, w, h, d, color, 0.013);
  fieldPad(
    a,
    0,
    0.275 * h,
    0.448 * d,
    w * 0.988,
    h * 0.407,
    0.355 * d,
    0x8a7d60,
    0.008,
  );
  // The stitched lip, anchor tape and buckle cast their own short shadows.
  block(
    a,
    0,
    0.074 * h,
    0.57 * d,
    0.83 * w,
    0.005,
    0.011,
    backing,
    0,
    [],
    nylon,
  );
  block(
    a,
    0,
    -0.05 * h,
    0.532 * d,
    0.235 * w,
    0.68 * h,
    0.011,
    0x484737,
    0,
    [0.109],
    nylon,
  );
  block(
    a,
    0,
    0.178 * h,
    0.658 * d,
    0.235 * w,
    0.25 * h,
    0.006,
    0x5a523e,
    0,
    [],
    nylon,
  );
  block(
    a,
    0,
    -0.077 * h,
    0.604 * d,
    0.36 * w,
    0.032,
    0.012,
    black,
    0,
    [],
    shell,
  );
  block(
    a,
    0,
    -0.077 * h,
    0.697 * d,
    0.174 * w,
    0.017,
    0.008,
    0xb49c71,
    0,
    [],
    nylon,
  );
  for (const dir of both) {
    block(
      a,
      dir * 0.265 * w,
      0.126 * h,
      0.64 * d,
      w * 0.238,
      0.002,
      0.004,
      0xbbab85,
      0,
      [0, 0, 0.11 * dir],
      nylon,
    );
    block(
      a,
      dir * 0.158 * w,
      -0.077 * h,
      0.676 * d,
      0.003,
      0.018,
      0.004,
      0x87856a,
      0,
      [],
      shell,
    );
  }
  drum(a, 0, 0.279 * h, 0.69 * d, 0.006, 0.006, metal, "z", 7);
}

function packet(p, x, y, z, w, h, d, c = web, side = 1) {
  if (!detail) return block(p, x, y, z, w, h, d, c, 0, [], nylon);
  const a = stage("", p, x, y, z, [
    0.028 * sin(x * 81),
    side === 1 ? 0 : pi,
    0.021 * cos(y * 33 + x * 147),
  ]);
  if (!hero) return fieldPacket(a, w, h, d, c);
  padded(a, 0, 0, 0, w, h, d, c, 0.016, [], nylon);
  padded(
    a,
    0,
    h * 0.252,
    d * 0.21,
    w * 1.012,
    h * 0.43,
    d * 0.75,
    backing,
    0.01,
    [],
    nylon,
  );
  padded(
    a,
    0,
    h * 0.28,
    d * 0.46,
    w * 0.94,
    h * 0.39,
    d * 0.38,
    c,
    0.009,
    [],
    nylon,
  );
  block(
    a,
    0,
    -0.008,
    d * 0.62,
    w * 0.245,
    h * 0.61,
    0.011,
    backing,
    0.003,
    [],
    nylon,
  );
  block(
    a,
    0,
    -0.021,
    d * 0.712,
    w * 0.312,
    0.031,
    0.012,
    black,
    0.003,
    [],
    shell,
  );
  block(
    a,
    0,
    -0.021,
    d * 0.788,
    w * 0.14,
    0.018,
    0.004,
    0x8b896d,
    0.0007,
    [],
    nylon,
  );
  for (const dir of both) {
    hem(
      a,
      [
        [dir * 0.39 * w, h * 0.39, d * 0.652],
        [dir * 0.375 * w, h * 0.253, d * 0.693],
        [dir * 0.405 * w, h * 0.125, d * 0.66],
        [dir * 0.14 * w, h * 0.118, d * 0.665],
      ],
      0xb0a27e,
      0.0011,
    );
    hem(
      a,
      [
        [dir * 0.474 * w, -h * 0.37, d * 0.33],
        [dir * 0.446 * w, -h * 0.43, d * 0.47],
        [dir * 0.364 * w, -h * 0.451, d * 0.51],
        [dir * 0.096 * w, -h * 0.444, d * 0.53],
      ],
      0x534932,
      0.0023,
    );
    for (let k = 0; k < 5; k++)
      block(
        a,
        dir * w * 0.086,
        0.006 + 0.006 * k,
        d * 0.694,
        0.00144,
        0.0036,
        0.0014,
        stitch,
      );
  }
  drum(a, 0, h * 0.29, d * 0.72, 0.006, 0.004, 0x514b39, "z", 10);
}

function helmet(p) {
  // Padded helmet shell, loose neck wraps and a single convex wraparound visor.
  const a = stage("head", p, 0, 1.48, -0.088);
  a.scale.set(0.942, 0.936, 0.965);
  loft(
    a,
    [
      [-0.047, 0.076, 0.079],
      [0.007, 0.096, 0.087],
      [0.067, 0.088, 0.096],
      [0.104, 0.074, 0.103, 0, -0.04],
      [0.132, 0.089, 0.117, 0, -0.032],
      [0.177, 0.102, 0.129, 0, -0.022],
      [0.213, 0.114, 0.122, 0, -0.019],
      [0.267, 0.109, 0.104, 0, -0.013],
      [0.316, 0.068, 0.069],
      [0.327, 0.008, 0.012],
    ],
    0x373a36,
    leather,
    detail ? 36 : 12,
  );
  for (let j = 0; j < (detail ? 6 : 2); j++) {
    const r = 0.117 - j * 0.005;
    loft(
      a,
      [
        [0.003 + j * 0.015, r * 0.9, r * 0.98, 0, -0.019],
        [0.017 + j * 0.015, r * 1.05, r * 1.18, 0, -0.019],
        [0.031 + j * 0.015, r * 0.97, r * 1.07, 0, -0.018],
      ],
      j % 2 ? 0x525041 : 0x4f5044,
      nylon,
      detail ? 24 : 10,
      (v, t) => {
        v.y += 0.021 * cos(t) + 0.008 * sin(t * 3 + j);
        v.z += 0.007 * sin(5 * t + j);
      },
    );
  }
  // Continuous curved visor and double gasket. The normals must cross the
  // bridge smoothly so the sky reflection isn't split into triangular facets.
  for (const shellLayer of [true, false]) {
    const n = detail ? 44 : 12,
      m = detail ? 9 : 3;
    const p = [],
      uv = [],
      idx = [],
      edges = [[], []];
    const radius = shellLayer ? 0.135 : 0.122;
    const glass = new T.BufferGeometry();
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1,
          v = j / m;
        const a = Math.abs(u),
          round = 0.013 * a ** 7;
        const x = radius * u * (1 - 0.085 * (v - 0.5) ** 2 * 4);
        const top = 0.248 - round + (shellLayer ? 0.006 : 0);
        const bottom =
          0.177 +
          0.021 * Math.exp(-u * u * 45) +
          round +
          (shellLayer ? -0.006 : 0);
        const y = bottom + (top - bottom) * v;
        const z =
          (shellLayer ? -0.176 : -0.181) +
          4.86 * x * x +
          0.01 * (v - 0.5) ** 2 +
          0.006 * a ** 5;
        p.push(x, y, z);
        uv.push(i / n, v);
        if (!j || j === m) edges[j ? 1 : 0].push([x, y, z - 0.002]);
        if (j && i) {
          const k = j * (n + 1) + i;
          idx.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
        }
      }
    glass.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    glass.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    glass.setIndex(idx);
    glass.computeVertexNormals();
    add(
      a,
      glass,
      0,
      0,
      0,
      shellLayer ? black : 0x8c4b20,
      [],
      shellLayer ? leather : "visor",
    );
    if (shellLayer || detail) {
      const points = edges[0].concat(edges[1].reverse());
      cord(
        a,
        points,
        shellLayer ? 0.007 : 0.0026,
        shellLayer ? 0x22231e : 0x626352,
        leather,
        detail ? 7 : 4,
        detail ? 120 : 34,
        true,
      );
    }
  }
  // The upper cover wraps down toward the nape.
  loft(
    a,
    [
      [0.226, 0.155, 0.168, 0, -0.012],
      [0.244, 0.167, 0.182, 0, -0.012],
      [0.292, 0.161, 0.171, 0, -0.009],
      [0.332, 0.134, 0.148, 0, -0.001],
      [0.365, 0.087, 0.106],
      [0.382, 0.032, 0.042],
      [0.384, 0.001, 0.001],
    ],
    0x827963,
    cloth,
    detail ? 40 : 16,
    (v, t, j) => {
      v.y -= Math.max(0, cos(t) * 0.088 + 0.027) * Math.max(0, 1 - j * 0.25);
    },
  );
  const rim = [];
  for (let j = 0; j < 40; j++) {
    const t = (j * tau) / 40;
    rim.push([
      sin(t) * 0.159,
      0.237 - Math.max(0, cos(t) * 0.088 + 0.027),
      cos(t) * 0.175 - 0.012,
    ]);
  }
  cord(a, rim, 0.009, black, leather, detail ? 8 : 5, detail ? 48 : 21, true);
  if (!detail) return;
  for (const s of both) {
    const ear = stage("", a, s * 0.127, 0.168, 0.008);
    block(ear, 0, -0.01, 0, 0.047, 0.145, 0.093, black, 0.017, [], leather);
    block(
      ear,
      s * 0.02,
      0.008,
      0,
      0.046,
      0.108,
      0.078,
      backing,
      0.018,
      [],
      shell,
    );
    drum(ear, s * 0.046, 0.005, 0, 0.033, 0.011, metal, "x", 22);
    drum(ear, s * 0.053, 0.005, 0, 0.027, 0.009, black, "x", 22);
    for (let k = 0; k < 4; k++)
      block(
        ear,
        s * 0.059,
        0.016 - k * 0.008,
        0,
        0.002,
        0.003,
        0.033,
        0x656858,
      );
    for (const z of [-0.033, 0.033])
      link(
        ear,
        [s * 0.026, 0.102, z],
        [s * 0.04, -0.015, z * 0.67],
        0.004,
        0xaaa797,
        "alloy",
      );
    block(
      a,
      s * 0.158,
      0.252,
      -0.01,
      0.019,
      0.035,
      0.15,
      black,
      0.004,
      [0.14],
      shell,
    );
    for (let j = 0; j < 6; j++)
      block(
        a,
        s * 0.169,
        0.251 - j * 0.003,
        0.04 - j * 0.018,
        0.007,
        0.026,
        0.009,
        metal,
        0,
        [0.14],
      );
    block(
      a,
      s * 0.128,
      0.309,
      -0.032,
      0.035,
      0.053,
      0.096,
      backing,
      0.004,
      [0, -s * 0.32, s * 0.55],
      nylon,
    );
    block(
      a,
      s * 0.147,
      0.316,
      -0.036,
      0.006,
      0.032,
      0.074,
      stripe,
      0.001,
      [0, -s * 0.32, s * 0.55],
      "patch",
    );
    cord(
      a,
      [
        [s * 0.08, 0.278, -0.15],
        [s * 0.15, 0.282, -0.065],
        [s * 0.159, 0.25, 0.022],
        [s * 0.118, 0.211, 0.116],
        [s * 0.033, 0.209, 0.166],
      ],
      0.005,
      0x444335,
      nylon,
    );
    cord(
      a,
      [
        [s * 0.111, 0.149, 0.023],
        [s * 0.082, 0.114, -0.05],
        [s * 0.055, 0.097, -0.112],
        [s * 0.008, 0.089, -0.108],
      ],
      0.011,
      black,
      leather,
    );
    for (let j = 0; j < 4; j++)
      link(
        a,
        [s * 0.04, 0.181 - j * 0.012, -0.139],
        [s * 0.076, 0.155 - j * 0.01, -0.12],
        0.002,
        0x777668,
        nylon,
      );
  }
  if (hero) {
    // Folded collar under the lower part of the mask.
    for (let i = 0; i < 3; i++) {
      const y = i * 0.017 - 0.027;
      loft(
        a,
        [
          [y - 0.009, 0.119, 0.124],
          [y, 0.137, 0.139],
          [y + 0.009, 0.14, 0.145],
          [y + 0.015, 0.128, 0.136],
        ],
        i === 2 ? 0x685f49 : 0x57513b,
        nylon,
        40,
        (v, t) => {
          v.y +=
            0.028 * cos(t + 0.26 * i) +
            0.012 * sin(t * 3 + i * 0.47) +
            0.006 * cos(t * 8);
          v.z += sin(t * 6 + 0.6 * i) * 0.009 - 0.027;
        },
      );
    }
    for (const s of both) {
      // Piping, bridge straps, helmet cover panels and radio details.
      hem(
        a,
        [
          [s * 0.008, 0.193, -0.177],
          [s * 0.042, 0.154, -0.161],
          [s * 0.059, 0.126, -0.134],
          [s * 0.051, 0.089, -0.11],
        ],
        0x4e5149,
        0.0021,
      );
      hem(
        a,
        [
          [s * 0.055, 0.084, -0.118],
          [s * 0.075, 0.13, -0.114],
          [s * 0.091, 0.169, -0.089],
          [s * 0.115, 0.199, -0.06],
        ],
        0x1c211f,
        0.003,
      );
      for (let i = 0; i < 6; i++) {
        const y = 0.144 - 0.006 * i;
        link(
          a,
          [s * 0.003, y, -0.153 + i * 0.0018],
          [s * 0.025, y - 0.007, -0.153 + i * 0.0022],
          0.0013,
          0x797759,
          nylon,
          5,
        );
      }
      hem(
        a,
        [
          [s * 0.047, 0.245, -0.181],
          [s * 0.052, 0.293, -0.17],
          [s * 0.049, 0.333, -0.143],
          [s * 0.043, 0.364, -0.102],
          [s * 0.031, 0.383, -0.021],
          [s * 0.021, 0.376, 0.054],
          [s * 0.031, 0.351, 0.106],
        ],
        0x484231,
        0.0025,
      );
      hem(
        a,
        [
          [s * 0.151, 0.28, -0.073],
          [s * 0.116, 0.321, -0.087],
          [s * 0.077, 0.336, -0.119],
          [s * 0.051, 0.332, -0.137],
        ],
        0xa0936b,
        0.0013,
      );
      cord(
        a,
        [
          [s * 0.132, 0.243, -0.097],
          [s * 0.151, 0.279, -0.08],
          [s * 0.119, 0.317, -0.117],
          [s * 0.039, 0.31, -0.184],
        ],
        0.0032,
        0x464737,
        leather,
      );
      for (let j = 0; j < 4; j++) {
        const z = -0.061 + 0.036 * j;
        drum(a, s * 0.167, 0.25 - z * 0.16, z, 0.006, 0.013, 0x818072, "x", 10);
        drum(a, s * 0.173, 0.25 - z * 0.16, z, 0.0035, 0.009, black, "x", 6);
      }
      block(a, s * 0.142, 0.164, 0.035, 0.021, 0.044, 0.037, black, 0.003);
      for (let j = 0; j < 4; j++)
        drum(
          a,
          s * 0.145,
          0.137 + j * 0.009,
          0.029,
          0.013,
          0.006,
          black,
          "y",
          10,
          leather,
        );
    }
    block(a, 0, 0.318, -0.182, 0.083, 0.008, 0.016, black, 0.001);
    block(a, 0, 0.256, -0.196, 0.078, 0.015, 0.014, black, 0.001);
    for (const s of both)
      for (const v of both) {
        drum(
          a,
          s * 0.029,
          0.287 + 0.024 * v,
          -0.193 + 0.0045 * v,
          0.0045,
          0.013,
          0xa8a38d,
          "z",
          9,
        );
      }
  }
  // Navigation plate and comms bridge.
  block(a, 0, 0.288, -0.176, 0.076, 0.076, 0.026, metal, 0.01, [-0.21]);
  block(a, 0, 0.288, -0.191, 0.043, 0.042, 0.022, black, 0.004, [-0.21]);
  for (const s of both)
    block(a, s * 0.017, 0.289, -0.205, 0.009, 0.041, 0.009, metal, 0.002);
  block(a, 0, 0.194, 0.161, 0.154, 0.106, 0.044, web, 0.009, [0.29], nylon);
  block(a, 0, 0.196, 0.185, 0.116, 0.047, 0.018, black, 0.005, [0.29], leather);
  block(a, 0, 0.194, 0.193, 0.067, 0.017, 0.008, stripe, 0, [0.29], "patch");
  cord(
    a,
    [
      [-0.167, 0.131, 0.011],
      [-0.177, 0.098, -0.028],
      [-0.112, 0.087, -0.142],
      [-0.03, 0.115, -0.191],
    ],
    0.005,
    black,
    leather,
  );
  orb(
    a,
    -0.031,
    0.117,
    -0.189,
    0.029,
    0.015,
    0.014,
    black,
    leather,
    16,
    [0, 0.32, -0.06],
  );
}
function pack(p) {
  const q = stage("", p, 0, 1.263, 0.175, [-0.136]);
  const cushion = hero ? padded : detail ? fieldPad : block;
  cushion(q, 0, 0, 0, 0.351, 0.494, 0.172, backing, 0.038, [], nylon);
  cushion(q, 0, 0.02, 0.07, 0.329, 0.434, 0.145, web, 0.034, [], nylon);
  if (!detail) return;
  cushion(q, 0, -0.065, 0.143, 0.305, 0.22, 0.091, pouch, 0.019, [], nylon);
  for (let j = 0; j < 4; j++) {
    block(
      q,
      0,
      -0.142 + j * 0.044,
      0.192,
      0.291,
      0.029,
      0.013,
      backing,
      0.002,
      [],
      nylon,
    );
    for (let i = -3; i <= 3; i++)
      block(q, i * 0.038, -0.142 + j * 0.044, 0.199, 0.004, 0.027, 0.003, web);
  }
  for (const s of both) {
    // Cinch over the thick lower pocket and back into the upper one.
    const x = s * 0.098;
    block(q, x, -0.069, 0.195, 0.033, 0.208, 0.023, backing, 0.003, [], nylon);
    block(q, x, 0.131, 0.143, 0.031, 0.153, 0.029, backing, 0.003, [], nylon);
    const clasp = stage("", q, x, 0.048, 0.18, [-0.81]);
    block(clasp, 0, 0, 0, 0.044, 0.08, 0.022, black, 0.005, [], shell);
    block(clasp, 0, 0, 0.012, 0.027, 0.052, 0.009, web, 0.002, [], nylon);
    for (const y of [-0.018, 0.018])
      block(clasp, 0, y, 0.016, 0.039, 0.007, 0.005, metal);
    block(q, x, 0.119, 0.158, 0.035, 0.014, 0.009, 0x8a805f, 0, [], nylon);
    for (const y of [-0.128, 0.131])
      block(
        q,
        s * 0.159,
        y,
        0.049,
        0.034,
        0.043,
        0.167,
        0x60573d,
        0.004,
        [],
        nylon,
      );
    cord(
      q,
      [
        [s * 0.08, 0.21, -0.04],
        [s * 0.135, 0.277, 0.031],
        [s * 0.145, 0.274, 0.08],
        [s * 0.129, 0.209, 0.124],
      ],
      0.014,
      backing,
      nylon,
    );
  }
  // Keep both team strips proud of the padded centre, even under compression.
  block(q, 0, 0.124, 0.153, 0.151, 0.074, 0.028, black, 0.003, [], leather);
  for (const y of [0.105, 0.136])
    block(q, 0, y, 0.168, 0.131, 0.018, 0.003, stripe, 0, [], "patch");
  if (hero) {
    zipper(q, 0, 0.045, 0.191, 0.263, 0.009);
    zipper(q, 0, 0.189, 0.149, 0.23, 0.016);
    for (const side of both) {
      hem(
        q,
        [
          [side * 0.161, -0.202, 0.106],
          [side * 0.171, -0.11, 0.099],
          [side * 0.17, 0.033, 0.092],
          [side * 0.16, 0.174, 0.096],
          [side * 0.116, 0.23, 0.085],
          [side * 0.018, 0.235, 0.09],
        ],
        0x9b8f6f,
        0.0034,
      );
      for (let j = 0; j < 3; j++) {
        const y = -0.153 + j * 0.135;
        block(
          q,
          side * 0.164,
          y,
          0.051,
          0.023,
          0.033,
          0.193,
          0x414232,
          0.003,
          [],
          nylon,
        );
        block(
          q,
          side * 0.179,
          y,
          0.072,
          0.023,
          0.048,
          0.048,
          black,
          0.004,
          [],
          leather,
        );
        block(q, side * 0.19, y, 0.072, 0.01, 0.026, 0.019, 0x928267, 0.001);
      }
      for (let j = 0; j < 12; j++) {
        if (j === 7 || j === 8) continue;
        block(
          q,
          side * 0.098,
          -0.164 + j * 0.029,
          j < 7 ? 0.207 : 0.158,
          0.015,
          0.0015,
          0.002,
          stitch,
        );
      }
    }
    const roll = stage("", q, 0, -0.207, 0.086, [0, 0.05, -0.023]);
    drum(roll, 0, 0, 0, 0.066, 0.347, backing, "x", 24, nylon);
    for (const side of both) {
      drum(roll, side * 0.117, 0, 0, 0.072, 0.034, black, "x", 24, leather);
      for (let i = 0; i < 3; i++)
        ring(
          roll,
          side * 0.175,
          0,
          0,
          0.016 + i * 0.018,
          0.005,
          web,
          "x",
          19,
          nylon,
        );
    }
  } else {
    // One rolled groundsheet and two straps read even without the zipper teeth.
    drum(q, 0, -0.209, 0.103, 0.061, 0.33, 0x756949, "x", 12, nylon);
    for (const dir of both) {
      drum(
        q,
        dir * 0.103,
        -0.209,
        0.103,
        0.066,
        0.031,
        black,
        "x",
        12,
        leather,
      );
      drum(
        q,
        dir * 0.166,
        -0.209,
        0.103,
        0.042,
        0.006,
        backing,
        "x",
        10,
        nylon,
      );
      block(
        q,
        dir * 0.101,
        0.192,
        0.151,
        0.029,
        0.008,
        0.009,
        stitch,
        0,
        [],
        nylon,
      );
    }
    block(q, 0, 0.187, 0.143, 0.233, 0.009, 0.015, black, 0, [], nylon);
    block(
      q,
      0.053,
      0.167,
      0.155,
      0.012,
      0.048,
      0.006,
      stitch,
      0,
      [0, 0, -0.17],
      nylon,
    );
  }
  const sidePocket = stage("", q, -0.199, -0.059, 0.024, [0, -pi / 2]);
  packet(sidePocket, 0, 0, 0, 0.131, 0.229, 0.088);
  block(q, 0.19, 0.012, 0.033, 0.087, 0.214, 0.132, black, 0.01, [], shell);
  const radio = stage("", q, 0.233, 0.012, 0.033, [0, pi / 2]);
  block(radio, 0, 0.067, 0.001, 0.101, 0.031, 0.007, 0x333932, 0, [], shell);
  block(radio, 0.016, 0.067, 0.005, 0.046, 0.017, 0.002, 0xa3925a);
  block(radio, -0.024, 0.067, 0.005, 0.016, 0.017, 0.003, 0x966033);
  for (let k = 0; k < 5; k++)
    block(radio, 0, 0.032 - k * 0.011, 0.002, 0.084, 0.005, 0.006, metal);
  for (const y of [-0.071, 0.093])
    block(radio, 0, y, -0.028, 0.139, 0.023, 0.074, 0x676047, 0, [], nylon);
  block(radio, 0, -0.071, 0.01, 0.048, 0.034, 0.009, black);
  block(radio, 0, -0.071, 0.015, 0.022, 0.022, 0.005, web, 0, [], nylon);
  drum(q, 0.192, 0.154, 0.076, 0.011, 0.096, black);
  link(q, [0.192, 0.16, 0.076], [0.234, 0.545, 0.093], 0.003, black, leather);
  for (let k = 0; k < 3; k++)
    drum(q, 0.19, 0.106, 0.04 - 0.026 * k, 0.011, 0.053, metal);
}
// Embroidered tape and the archipelago crest live in the mesh, not in
// a camera-facing overlay. Both are legible from oblique angles.
function edgeStitch(p, w, h) {
  for (const side of both) {
    for (let i = 0; i < 18; i++)
      block(
        p,
        w * ((i + 0.5) / 18 - 0.5),
        (side * h) / 2,
        0,
        w / 30,
        0.00128,
        0.0017,
        0xb1a177,
        0,
        [],
        nylon,
      );
    for (let i = 0; i < 8; i++)
      block(
        p,
        (side * w) / 2,
        h * ((i + 0.5) / 8 - 0.5),
        0,
        0.0012,
        h / 14,
        0.0018,
        0x8d8865,
        0,
        [],
        nylon,
      );
  }
}
function nameTape(root) {
  const tag = stage("", root, 0, 1.413, -0.257, [0, pi]);
  edgeStitch(tag, 0.134, 0.048);
  const shapes = [
    [
      [0, 7],
      [5, 7],
      [5, 5.6],
      [3.25, 5.6],
      [3.25, 0],
      [1.75, 0],
      [1.75, 5.6],
      [0, 5.6],
    ],
    [
      [0, 7],
      [3, 7],
      [3, 5.8],
      [2.27, 5.8],
      [2.27, 1.2],
      [3, 1.2],
      [3, 0],
      [0, 0],
      [0, 1.2],
      [0.73, 1.2],
      [0.73, 5.8],
      [0, 5.8],
    ],
    [
      [0, 7],
      [3.55, 7],
      [5, 5.55],
      [5, 1.45],
      [3.55, 0],
      [0, 0],
    ],
    [
      [0, 7],
      [4.8, 7],
      [4.8, 5.7],
      [1.4, 5.7],
      [1.4, 4.2],
      [4.1, 4.2],
      [4.1, 2.85],
      [1.4, 2.85],
      [1.4, 1.3],
      [4.8, 1.3],
      [4.8, 0],
      [0, 0],
    ],
    [
      [0, 4.15],
      [2.6, 4.15],
      [2.6, 2.86],
      [0, 2.86],
    ],
    [
      [0, 6],
      [1, 7],
      [4, 7],
      [5, 6],
      [5, 1],
      [4, 0],
      [1, 0],
      [0, 1],
    ],
    [
      [0, 5.7],
      [1.56, 7],
      [2.8, 7],
      [2.8, 1.17],
      [3.6, 1.17],
      [3.6, 0],
      [0.2, 0],
      [0.2, 1.17],
      [1.29, 1.17],
      [1.29, 5.13],
      [0, 4.2],
    ],
  ];
  const offsets = [0, 6.2, 10.45, 16.75, 22.92, 26.88, 33.11];
  const voids = {
    2: [
      [1.4, 5.7],
      [2.92, 5.7],
      [3.52, 5.1],
      [3.52, 1.9],
      [2.92, 1.3],
      [1.4, 1.3],
    ],
    5: [
      [1.42, 5.66],
      [3.58, 5.66],
      [3.58, 1.34],
      [1.42, 1.34],
    ],
  };
  for (const [i, glyph] of shapes.entries()) {
    const scale = ([x, y]) => [
      (x + offsets[i] - 18.36) * 0.00331,
      (y - 3.5) * 0.0041,
    ];
    profile(
      tag,
      glyph.map(scale),
      0.0011,
      0.0023,
      i < 4 ? 0xe6d9b0 : 0x99d1c1,
      0,
      nylon,
      voids[i] ? [voids[i].map(scale)] : [],
    );
  }
}
function crest(band, side) {
  const panel = stage("", band, side * 0.1353, -0.049, 0, [0, (side * pi) / 2]);
  edgeStitch(panel, 0.101, 0.072);
  drum(panel, 0.0234, 0.014, 0.001, 0.011, 0.0024, 0xf3b45b, "z", 18, nylon);
  const land = [
    [-44, -9],
    [-21, 18],
    [-16, 13],
    [-10, 23],
    [5, 6],
    [11, 12],
    [25, -3],
    [34, 2],
    [46, -10],
    [21, -6],
    [11, 0],
    [6, -3],
    [-10, 11],
    [-18, 2],
    [-21, 8],
  ];
  profile(
    panel,
    land.map(([x, y]) => [x * 0.001, y * 0.001]),
    0.002,
    0.0023,
    0xb5c7b2,
    0,
    nylon,
  );
  for (let j = 0; j < 2; j++) {
    const edge = Array.from({ length: 23 }, (_, i) => [
      (i - 11) * 0.00374,
      -0.014 - 0.009 * j + 0.00165 * sin(i * 0.837 + j),
    ]);
    const wave = edge.concat(edge.map(([x, y]) => [x, y - 0.0047]).reverse());
    profile(panel, wave, 0.001, 0.002, 0x7abbad, 0, nylon);
  }
}

function torso(root) {
  loft(
    root,
    [
      [0.791, 0.173, 0.118],
      [0.89, 0.209, 0.157],
      [0.98, 0.193, 0.136],
      [1.087, 0.184, 0.134, 0, -0.015],
      [1.227, 0.225, 0.141, 0, -0.027],
      [1.384, 0.245, 0.16, 0, -0.042],
      [1.48, 0.259, 0.125, 0, -0.053],
      [1.531, 0.118, 0.111, 0, -0.053],
      [1.54, 0.064, 0.068, 0, -0.059],
    ],
    uniform,
    cloth,
    detail ? 32 : 14,
    (v, t, j) => {
      v.x *= 1 + 0.046 * sin(t * 8 + j * 3);
    },
  );
  loft(
    root,
    [
      [1.038, 0.192, 0.128, 0, -0.012, 0.72],
      [1.071, 0.228, 0.16, 0, -0.017, 0.72],
      [1.288, 0.238, 0.176, 0, -0.035, 0.72],
      [1.408, 0.218, 0.178, 0, -0.04, 0.72],
      [1.493, 0.182, 0.146, 0, -0.051, 0.82],
    ],
    backing,
    nylon,
    detail ? 32 : 12,
  );
  loft(
    root,
    [
      [0.91, 0.203, 0.162],
      [0.926, 0.216, 0.164],
      [1, 0.213, 0.167],
      [1.01, 0.198, 0.132],
    ],
    0x453f30,
    nylon,
    20,
  );
  block(root, 0, 0.966, -0.171, 0.107, 0.068, 0.027, black, 0.008, [], shell);
  (hero ? padded : detail ? fieldPad : block)(
    root,
    0,
    1.302,
    -0.196,
    0.349,
    0.32,
    0.064,
    0x625a41,
    0.015,
    [-0.046],
    nylon,
  );
  for (let j = -1; j <= 1; j++)
    packet(root, j * 0.117, 1.16, -0.217, 0.109, 0.19, 0.101, pouch, -1);
  pack(root);
  if (!detail) return;
  // The belt follows its ellipse. Leave the hip pockets and their folding
  // clearance over the thighs free, including when kneeling or seated.
  for (const sign of both) {
    for (const phase of [0.39, 0.94, 1.48, 2.13, 2.68]) {
      if ((sign > 0 && phase === 0.94) || (sign < 0 && phase === 2.13))
        continue;
      const t = sign * phase;
      const band = stage("", root, 0.209 * sin(t), 0.964, -0.161 * cos(t), [
        0,
        -t,
      ]);
      block(band, 0, 0, 0, 0.027, 0.091, 0.018, 0x786d51, 0, [], nylon);
      block(band, 0, 0.014, -0.01, 0.033, 0.022, 0.005, backing, 0, [], nylon);
      block(band, 0, 0.012, -0.014, 0.019, 0.004, 0.003, stitch, 0, [], nylon);
    }
    block(root, sign * 0.043, 0.965, -0.186, 0.013, 0.046, 0.007, metal);
    block(
      root,
      sign * 0.027,
      0.965,
      -0.186,
      0.007,
      0.022,
      0.006,
      web,
      0,
      [],
      nylon,
    );
    for (const v of both)
      block(
        root,
        sign * 0.017,
        0.965 + 0.022 * v,
        -0.188,
        0.036,
        0.006,
        0.006,
        0x92816a,
      );
  }
  block(root, 0, 0.966, -0.185, 0.034, 0.032, 0.008, 0x534f3f, 0, [], nylon);
  block(root, 0, 0.966, -0.19, 0.021, 0.008, 0.004, 0xaca08a);
  for (const s of both) {
    const x = s * 0.14;
    block(
      root,
      x,
      1.412,
      -0.162,
      0.079,
      0.238,
      0.069,
      pouch,
      0.014,
      [-0.227, 0, -0.11 * s],
      nylon,
    );
    block(
      root,
      x,
      1.502,
      -0.042,
      0.087,
      0.066,
      0.28,
      web,
      0.015,
      [0.094],
      nylon,
    );
    block(
      root,
      x,
      1.424,
      -0.22,
      0.064,
      0.075,
      0.038,
      black,
      0.009,
      [-0.146],
      shell,
    );
    block(
      root,
      x,
      1.424,
      -0.24,
      0.044,
      0.044,
      0.014,
      0x968568,
      0.003,
      [],
      nylon,
    );
    packet(
      root,
      s * 0.178,
      0.954,
      s < 0 ? 0.137 : -0.112,
      0.105,
      0.12,
      0.077,
      web,
      -s,
    );
    for (const y of [1.104, 1.159, 1.217])
      block(
        root,
        s * 0.231,
        y,
        -0.033,
        0.011,
        0.035,
        0.195,
        web,
        0.002,
        [],
        nylon,
      );
  }
  for (let j = 0; j < 3; j++)
    block(
      root,
      0,
      1.281 + j * 0.046,
      -0.244,
      0.294,
      0.027,
      0.013,
      backing,
      0.002,
      [],
      nylon,
    );
  if (!hero) {
    for (let x = -3; x <= 3; x++)
      for (let k = 0; k < 3; k++)
        block(
          root,
          x * 0.042,
          1.281 + 0.046 * k,
          -0.251,
          0.005,
          0.032,
          0.006,
          web,
          0,
          [],
          nylon,
        );
    for (const s of both) {
      for (const z of [-0.089, -0.023, 0.043]) {
        block(
          root,
          s * 0.235,
          1.169,
          z,
          0.012,
          0.196,
          0.022,
          backing,
          0,
          [],
          nylon,
        );
        for (let k = 0; k < 3; k++)
          block(
            root,
            s * 0.243,
            1.104 + k * 0.056,
            z,
            0.006,
            0.012,
            0.018,
            0x928369,
            0,
            [],
            nylon,
          );
      }
    }
  }
  block(root, 0, 1.413, -0.249, 0.144, 0.06, 0.015, black, 0.002, [], nylon);
  if (hero) nameTape(root);
  else
    for (let i = -2; i <= 2; i++)
      block(
        root,
        i * 0.022,
        1.411,
        -0.259,
        0.012,
        0.029,
        0.003,
        i === -2 ? stripe : stitch,
        0,
        [0, 0, 0.27],
        "patch",
      );
  if (hero) {
    // Webbing tunnels, stitching and elastic keepers on the front and flanks.
    for (const side of both) {
      const x = side * 0.143;
      for (let j = 0; j < 5; j++) {
        const y = 1.297 + j * 0.036;
        for (const edge of [-1, 1])
          block(
            root,
            x + edge * 0.025,
            y,
            -0.202 - (y - 1.32) * 0.23,
            0.002,
            0.013,
            0.005,
            stitch,
            0,
            [-0.21],
            nylon,
          );
      }
      for (let i = 0; i < 3; i++) {
        const z = 0.038 - i * 0.062;
        const strap = stage("", root, side * 0.225, 1.222, z, [
          0,
          side * 1.513,
          0,
        ]);
        block(strap, 0, 0, 0, 0.047, 0.264, 0.019, web, 0.007, [], nylon);
        for (let j = 0; j < 6; j++) {
          block(
            strap,
            0,
            0.1 - j * 0.04,
            0.011,
            0.045,
            0.027,
            0.012,
            backing,
            0.003,
            [],
            nylon,
          );
          block(
            strap,
            0.016,
            0.1 - j * 0.04,
            0.019,
            0.003,
            0.013,
            0.003,
            0x998866,
          );
        }
      }
      for (let j = 0; j < 3; j++) {
        const z = -0.04 + j * 0.071;
        const band = stage("", root, side * (0.213 - j * 0.012), 0.969, z, [
          0,
          (side * pi) / 2,
        ]);
        block(band, 0, 0, 0, 0.036, 0.097, 0.027, backing, 0.005, [], nylon);
        block(band, 0, 0, 0.014, 0.027, 0.084, 0.011, web, 0.003, [], nylon);
        drum(band, 0, 0.018, 0.022, 0.005, 0.004, metal, "z", 10);
      }
    }
    for (let i = -3; i <= 3; i++)
      for (let j = 0; j < 3; j++) {
        const y = 1.277 + j * 0.046,
          x = 0.042 * i;
        block(root, x, y, -0.251, 0.004, 0.029, 0.006, web, 0, [], nylon);
        for (const s of both)
          block(
            root,
            x + 0.009 * s,
            y + 0.01,
            -0.253,
            0.011,
            0.001,
            0.003,
            stitch,
            0,
            [],
            nylon,
          );
      }
    const radio = stage("", root, 0.131, 1.39, -0.245, [-0.223, 0, 0.129]);
    block(radio, 0, 0, 0, 0.081, 0.103, 0.039, 0x262925, 0.009, [], leather);
    for (let j = 0; j < 8; j++)
      block(radio, 0, -0.025 + j * 0.008, -0.021, 0.056, 0.003, 0.004, metal);
    block(radio, 0.038, 0.012, 0, 0.011, 0.05, 0.024, 0x966c39, 0.003);
    block(radio, -0.021, -0.033, -0.02, 0.014, 0.008, 0.003, 0xf0c770);
    cord(
      root,
      [
        [0.12, 1.453, -0.24],
        [0.119, 1.522, -0.149],
        [0.172, 1.553, -0.089],
        [0.196, 1.466, 0.021],
        [0.198, 1.396, 0.147],
      ],
      0.006,
      0x28281e,
      leather,
      8,
      24,
    );
    for (let i = 0; i < 9; i++)
      drum(
        root,
        0.123,
        1.45 + i * 0.005,
        -0.244 + i * 0.006,
        0.009,
        0.003,
        black,
        "y",
        10,
        leather,
      );
    hem(
      root,
      [
        [0.122, 1.441, -0.247],
        [0.124, 1.469, -0.229],
        [0.121, 1.492, -0.194],
        [0.119, 1.527, -0.144],
      ],
      black,
      0.006,
    );
    // Soft side pocket that bridges the gap between the pack and the hip belt.
    const sidePack = stage(
      "",
      root,
      -0.206,
      1.078,
      0.098,
      [0.06, -1.36, -0.14],
    );
    packet(sidePack, 0, 0, 0, 0.123, 0.159, 0.107, backing);
  }
  cord(
    root,
    [
      [-0.188, 1.41, 0.144],
      [-0.202, 1.545, -0.009],
      [-0.175, 1.534, -0.178],
      [-0.112, 1.364, -0.252],
      [-0.209, 1.159, -0.148],
    ],
    0.011,
    black,
    leather,
  );
}
function limb(p, s) {
  const thigh = stage(s > 0 ? "hipR" : "hipL", p, s * 0.113, 0.907, 0);
  const calf = stage(s > 0 ? "kneeR" : "kneeL", p, s * 0.139, 0.492, -0.029);
  fold(
    thigh,
    [0, 0, 0],
    [s * 0.026, -0.438, -0.032],
    0.126,
    0.09,
    uniform,
    cloth,
    detail ? 22 : 10,
    detail ? 24 : 7,
  );
  fold(
    calf,
    [0, 0.018, 0],
    [s * 0.015, -0.334, 0.041],
    0.091,
    0.073,
    uniform,
    cloth,
    detail ? 20 : 9,
    detail ? 20 : 7,
  );
  orb(
    calf,
    0,
    -0.017,
    -0.067,
    0.083,
    0.118,
    0.057,
    0x494437,
    leather,
    detail ? 20 : 9,
  );
  block(calf, 0, -0.014, -0.111, 0.117, 0.117, 0.041, web, 0.018, [], shell);
  for (const h of [-0.093, 0.036]) {
    const x = h < 0 ? calf : thigh;
    drum(
      x,
      h < 0 ? 0 : s * 0.018,
      h < 0 ? h : -0.334,
      h < 0 ? 0.012 : -0.025,
      0.1,
      0.044,
      backing,
      "y",
      detail ? 24 : 10,
      nylon,
    );
  }
  const shoe = stage(s > 0 ? "bootR" : "bootL", calf, s * 0.015, -0.492, 0.039);
  loft(
    shoe,
    [
      [0.008, 0.081, 0.153, 0, -0.067, 0.68],
      [0.043, 0.083, 0.161, 0, -0.067, 0.64],
      [0.085, 0.081, 0.15, 0, -0.057, 0.62],
      [0.119, 0.075, 0.127, 0, -0.039],
      [0.17, 0.082, 0.091, 0, 0],
      [0.242, 0.075, 0.078],
    ],
    0x504636,
    leather,
    detail ? 20 : 10,
  );
  block(
    shoe,
    0,
    0.024,
    -0.065,
    0.157,
    0.048,
    0.319,
    0x201f19,
    detail ? 0.017 : 0,
    [],
    leather,
  );
  if (!detail) return;
  for (let i = 0; i < 8; i++)
    block(
      shoe,
      0,
      0.012,
      -0.198 + i * 0.038,
      0.164,
      0.024,
      0.022,
      black,
      0.004,
      [],
      leather,
    );
  for (let i = 0; i < 5; i++)
    for (const u of both)
      link(
        shoe,
        [u * 0.045, 0.121 + i * 0.019, -0.106 + 0.007 * i],
        [-u * 0.045, 0.139 + i * 0.019, -0.099 + 0.007 * i],
        0.0045,
        0x9a8059,
        nylon,
      );
  for (let i = 0; i < 3; i++)
    block(
      calf,
      0,
      0.009 - 0.029 * i,
      -0.131,
      0.087,
      0.01,
      0.008,
      backing,
      0.002,
    );
  const side = stage("", thigh, s * 0.132, -0.19, 0, [0, (s * pi) / 2]);
  packet(side, 0, 0, 0, 0.143, 0.173, 0.071);
}
function arms(root, short = false) {
  for (const s of short ? [-1] : both) {
    const p = detail
      ? stage(short ? "sleeveShort" : s > 0 ? "sleeveR" : "sleeveL", root)
      : root;
    const a = [s * 0.218, 1.442, -0.078],
      e =
        s > 0
          ? [0.328, 1.183, -0.178]
          : short
            ? [-0.301, 1.178, -0.274]
            : [-0.242, 1.192, -0.301];
    const b =
      s > 0
        ? [0.132, 1.342, -0.368]
        : short
          ? [0.026, 1.351, -0.443]
          : [0.012, 1.388, -0.661];
    fold(
      p,
      a,
      e,
      0.119,
      0.083,
      uniform,
      cloth,
      detail ? 20 : 10,
      detail ? 17 : 8,
    );
    fold(
      p,
      e,
      b,
      0.091,
      0.068,
      uniform,
      cloth,
      detail ? 20 : 10,
      detail ? 17 : 8,
    );
    orb(p, ...e, 0.085, 0.084, 0.092, web, nylon, detail ? 18 : 8);
    const delta = vec(...e).sub(vec(...a)),
      band = stage("", p, ...a);
    band.quaternion.setFromUnitVectors(vec(0, -1, 0), delta.normalize());
    loft(
      band,
      [
        [-0.154, 0.116, 0.118],
        [-0.15, 0.119, 0.119],
        [-0.132, 0.118, 0.119],
        [-0.122, 0.119, 0.121],
        [-0.119, 0.117, 0.117],
      ],
      stripe,
      "patch",
      detail ? 28 : 10,
      (v, t, k) => {
        const m =
          (detail ? 1.027 : 1) + 0.032 * sin(7 * t) + 0.015 * sin(13 * t + k);
        v.x *= m;
        v.z *= m;
        v.y += 0.004 * cos(t * 4);
      },
    );
    if (detail) {
      block(
        band,
        s * 0.106,
        -0.053,
        0,
        0.041,
        0.118,
        0.145,
        web,
        0.02,
        [],
        nylon,
      );
      block(
        band,
        s * 0.129,
        -0.049,
        0,
        0.011,
        0.081,
        0.111,
        black,
        0.004,
        [],
        nylon,
      );
      if (hero) crest(band, s);
      else
        for (let i = -1; i <= 1; i++)
          block(
            band,
            s * 0.136,
            -0.049,
            i * 0.021,
            0.004,
            0.047,
            0.012,
            stripe,
            0,
            [0.33],
            "patch",
          );
    }
    const cuff = vec(...b),
      end = vec(...e);
    link(
      p,
      cuff.clone().lerp(end, 0.017).toArray(),
      cuff.clone().lerp(end, 0.24).toArray(),
      0.078,
      backing,
      nylon,
      18,
    );
    link(
      p,
      cuff.clone().lerp(end, 0.061).toArray(),
      cuff.clone().lerp(end, 0.15).toArray(),
      0.079,
      black,
      leather,
      20,
    );
    if (detail) {
      const cap = stage("", p, ...e, [0.31, (s * pi) / 2]);
      (hero ? padded : fieldPad)(
        cap,
        0,
        0,
        0.057,
        0.153,
        0.148,
        0.061,
        0x545038,
        0.024,
        [],
        nylon,
      );
      block(cap, 0, 0, 0.09, 0.079, 0.084, 0.015, 0x373930, 0.007, [], shell);
      for (let j = -1; j <= 1; j++)
        block(
          cap,
          0,
          j * 0.018,
          0.098,
          0.063,
          0.007,
          0.005,
          0x5d5c4c,
          hero ? 0.002 : 0,
        );
    }
    if (hero) {
      // Hand seams and watch are attached to the forearm, not the torso.
      for (const dir of both) {
        const start = vec(...e),
          finish = vec(...b);
        const path = [];
        for (let i = 0; i < 14; i++) {
          const t = i / 13,
            point = start.clone().lerp(finish, t);
          const offset = 0.079 + 0.006 * sin(i * 2.7) - 0.012 * t;
          const lateral =
            s < 0 ? [-0.76, dir * 0.33, -0.523] : [0.74, dir * 0.33, -0.65];
          point.addScaledVector(vec(...lateral), offset);
          path.push(point.toArray());
        }
        hem(p, path, 0x4c523e, 0.0024);
      }
      const strap = stage("", p, ...b);
      strap.quaternion.setFromUnitVectors(
        vec(0, 1, 0),
        vec(...e)
          .sub(vec(...b))
          .normalize(),
      );
      for (const y of [0.014, 0.083]) {
        ring(strap, 0, y, 0, 0.077, 0.0045, 0x6e634b, "y", 22, nylon);
        ring(strap, 0, y + 0.004, 0, 0.079, 0.0011, 0xb6a685, "y", 22, nylon);
      }
      for (let i = 0; i < 18; i++) {
        const t = (i * tau) / 18;
        block(
          strap,
          0.079 * cos(t),
          0.048,
          0.079 * sin(t),
          0.003,
          0.032,
          0.007,
          0x4e4c3f,
          0,
          [0, -t],
          nylon,
        );
      }
    }
    const hand = stage("", p, ...b);
    if (hero) hand.scale.setScalar(1.075);
    if (s < 0) {
      orb(
        hand,
        -0.003,
        0.009,
        0.005,
        0.04,
        0.055,
        0.071,
        0x544e3e,
        nylon,
        detail ? 22 : 10,
        [0.34, 0, 0.09],
      );
      orb(
        hand,
        0.026,
        -0.007,
        -0.015,
        0.052,
        0.039,
        0.069,
        0x3e3d2e,
        leather,
        detail ? 20 : 8,
      );
      if (detail) {
        for (let j = 0; j < 4; j++) {
          const z = -0.064 + 0.029 * j;
          const pts = [
            [-0.021, 0.006, z],
            [0.017, -0.023, z - 0.008],
            [0.063, -0.029, z - 0.008],
            [0.103, -0.009, z],
            [0.104, 0.03, z],
          ];
          cord(hand, pts, 0.016 - j * 0.00065, 0x807355, nylon, 9);
          orb(hand, -0.021, 0.009, z, 0.019, 0.017, 0.014, 0x302f25, shell, 12);
          orb(hand, 0.103, 0.018, z, 0.017, 0.022, 0.015, backing, leather, 12);
        }
        cord(
          hand,
          [
            [-0.007, -0.012, 0.031],
            [0.002, 0.039, 0.024],
            [0.028, 0.073, 0.007],
            [0.033, 0.075, -0.034],
          ],
          0.021,
          pouch,
          nylon,
          12,
        );
        link(
          hand,
          [-0.014, 0.034, 0.001],
          [0.024, 0.065, -0.005],
          0.023,
          backing,
          leather,
        );
        block(
          hand,
          -0.041,
          0.016,
          0.017,
          0.014,
          0.052,
          0.075,
          black,
          0.006,
          [0.35, -0.1],
          leather,
        );
        for (let i = 0; i < 3; i++)
          block(
            hand,
            -0.051,
            0.016,
            0.005 + i * 0.011,
            0.004,
            0.029,
            0.005,
            web,
            0,
            [0.16],
            nylon,
          );
        const watch = stage(
          "",
          p,
          ...vec(...b)
            .lerp(vec(...e), 0.29)
            .add(vec(-0.049, 0.006, -0.04))
            .toArray(),
          [0.41, -0.54, 0.078],
        );
        drum(watch, 0, 0, 0, 0.046, 0.031, black, "x", 28, leather);
        drum(watch, -0.017, 0, 0, 0.038, 0.008, metal, "x", 28);
        drum(watch, -0.022, 0, 0, 0.031, 0.006, 0x182523, "x", 28, "visor");
        link(
          watch,
          [-0.029, 0, 0],
          [-0.029, 0.012, 0.017],
          0.0015,
          0xefebbf,
          nylon,
          7,
        );
        link(
          watch,
          [-0.029, 0, 0],
          [-0.029, 0.013, -0.009],
          0.002,
          0xf5c964,
          nylon,
          7,
        );
        drum(watch, -0.031, 0, 0, 0.003, 0.002, metal, "x", 9);
        for (let i = 0; i < 12; i++)
          block(
            watch,
            -0.026,
            0.024 * cos((i * pi) / 6),
            0.024 * sin((i * pi) / 6),
            0.002,
            0.007,
            0.002,
            stitch,
            0,
            [(i * pi) / 6],
          );
      }
    } else {
      orb(
        hand,
        0.011,
        0.002,
        0.009,
        0.048,
        0.064,
        0.062,
        backing,
        leather,
        detail ? 18 : 8,
      );
      if (detail)
        for (let i = 0; i < 4; i++) {
          const y = 0.063 - i * 0.026;
          cord(
            hand,
            [
              [0.032, y, -0.034],
              [0.013, y, -0.063],
              [-0.033, y, -0.065],
              [-0.065, y, -0.031],
            ],
            0.015,
            0x70644a,
            nylon,
            9,
          );
          orb(hand, 0.014, y, -0.063, 0.023, 0.016, 0.017, black, leather, 9);
        }
    }
  }
}
function carried(p) {
  const a = stage("carried", p, 0.096, 1.426, -0.459, [0, 0.075, 0]);
  block(a, 0, 0, 0.029, 0.069, 0.09, 0.474, gun, 0.009);
  block(a, 0, -0.072, 0.18, 0.061, 0.177, 0.067, black, 0.008, [], shell);
  block(a, 0, -0.103, -0.062, 0.057, 0.198, 0.104, black, 0.005, [0.17]);
  block(a, 0, 0, -0.206, 0.074, 0.073, 0.31, 0x7e7459, 0.009, [], "paint");
  drum(a, 0, 0, -0.421, 0.023, 0.199, black, "z");
  block(a, 0, 0.06, 0.056, 0.064, 0.057, 0.09, metal, 0.007);
  if (!detail) return;
  block(a, 0, 0.039, -0.19, 0.031, 0.017, 0.377, gun);
  for (let i = 0; i < 16; i++)
    block(a, 0, 0.05, -0.37 + i * 0.024, 0.039, 0.009, 0.012, black);
  for (const s of both)
    for (let i = 0; i < 9; i++)
      block(a, s * 0.037, 0.01, -0.32 + i * 0.028, 0.002, 0.021, 0.017, black);
  for (let i = 0; i < 3; i++)
    drum(a, 0, 0, -0.517 + 0.009 * i, 0.027, 0.004, metal, "z");
}
export async function operators() {
  for (const variant of ["lead", "operator", "patrol"]) {
    detail = variant !== "patrol";
    hero = variant === "lead";
    const p = stage("chest");
    torso(p);
    helmet(p);
    arms(p);
    carried(p);
    for (const s of both) limb(p, s);
    if (hero) arms(p, true);
    await writeModel(p, variant, {
      ao: hero ? 96 : detail ? 48 : 24,
      distance: 0.24,
      lod: hero ? 0.87 : detail ? 0.46 : 0.34,
    });
  }
}

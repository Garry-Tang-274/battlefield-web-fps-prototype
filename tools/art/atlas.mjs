// AT-06. Cab-over supply lorry. The open tail reveals individually strapped
// supply boxes under a tensioned canvas roof, not a painted cargo texture.
import { stage, block, side, ring, link, drum, cord, loft, writeModel, pi, tau, both } from "./sculpt.mjs";
import {
  ink,
  seal,
  steel,
  metal,
  cream,
  glass,
  red,
  orange,
  louvre,
  cornerLamp,
  grab,
  beacon,
  cab,
  boxyRig,
  skid,
  farBody,
} from "./transport.mjs";

const tide = 0x456862,
  foam = 0xa9b59a,
  sail = 0x81816b,
  tar = 0x3e463c;
const silhouette = [
  [-3.376, 1.207],
  [-3.469, 1.796],
  [-3.164, 2.842],
  [-3.059, 2.911],
  [-1.497, 2.935],
  [-1.426, 1.209],
];
const axles = [-2.28, 1.338, 2.656];

function tyre(g) {
  const wheel = stage("haulerWheel", g, -1.028, 0.56, axles[0]);
  const profile = [
    [-0.162, 0.249],
    [-0.195, 0.316],
    [-0.199, 0.412],
    [-0.159, 0.493],
    [-0.11, 0.526],
    [0.11, 0.526],
    [0.159, 0.493],
    [0.199, 0.412],
    [0.195, 0.316],
    [0.162, 0.249],
    [-0.162, 0.249],
  ];
  loft(
    wheel,
    profile.map(([x, r]) => [x, r, r]),
    seal,
    "rubber",
    28,
    null,
    [0, 0, -pi / 2],
  );
  for (let k = 0; k < 26; k++) {
    const lug = stage("", wheel, 0, 0, 0, [(tau * k) / 26]);
    for (const s of both) {
      block(
        lug,
        s * 0.094,
        0.528,
        0,
        0.185,
        0.062,
        0.068,
        ink,
        0,
        [0, (k % 2 ? 1 : -1) * s * 0.353, -0.124 * s],
        "rubber",
      );
      block(lug, s * 0.168, 0.479, 0.039, 0.081, 0.042, 0.056, ink, 0, [0, 0, -s * 0.749], "rubber");
    }
  }
  for (const y of [0.298, 0.39, 0.427]) ring(wheel, -0.194, 0, 0, y, 0.009, steel, "x", 27);
  drum(wheel, 0, 0, 0, 0.289, 0.36, steel, "x", 28);
  drum(wheel, -0.193, 0, 0, 0.276, 0.048, tar, "x", 26);
  drum(wheel, -0.216, 0, 0, 0.201, 0.075, foam, "x", 20, "alloy", 0.227);
  drum(wheel, -0.253, 0, 0, 0.086, 0.054, steel, "x", 17);
  for (let i = 0; i < 8; i++) {
    const lug = stage("", wheel, 0, 0, 0, [(tau * i) / 8]);
    drum(lug, -0.223, 0.247, 0, 0.023, 0.019, ink, "x", 10);
    drum(lug, -0.262, 0.152, 0, 0.019, 0.032, seal, "x", 6);
  }
}
function cabin(g) {
  side(g, silhouette, 0, 2.22, tide, 0.046, "paint");
  block(g, 0, 2.921, -2.303, 2.341, 0.124, 1.842, foam, 0.055, [], "paint");
  block(g, 0, 1.762, -3.415, 2.216, 0.457, 0.192, tide, 0.027, [], "paint");
  block(g, 0, 1.246, -3.371, 1.596, 0.584, 0.148, seal, 0.035);
  louvre(g, 0, 1.322, -3.468, 1.396, 0.478, 0.065, 7);
  for (const x of [-0.678, -0.273, 0.273, 0.678]) block(g, x, 1.315, -3.537, 0.029, 0.448, 0.038, steel);
  block(g, 0, 1.729, -3.512, 0.531, 0.089, 0.045, metal, 0.019);
  block(g, 0, 0.785, -3.417, 2.51, 0.476, 0.225, steel, 0.044);
  block(g, 0, 0.843, -3.529, 1.121, 0.249, 0.063, seal, 0.018);
  block(g, 0, 0.456, -3.109, 1.264, 0.124, 0.643, steel, 0.021, [-0.291]);
  for (const s of both) {
    block(g, s * 0.529, 2.353, -3.343, 1.007, 0.912, 0.064, ink, 0.036, [0.291]);
    block(g, s * 0.529, 2.358, -3.383, 0.936, 0.81, 0.051, glass, 0.017, [0.291], "visor");
    link(g, [s * 0.101, 1.944, -3.572], [s * 0.605, 2.204, -3.486], 0.013, steel);
    link(g, [s * 0.214, 2.178, -3.491], [s * 0.933, 2.215, -3.473], 0.018, seal);
    drum(g, s * 0.101, 1.944, -3.551, 0.031, 0.064, steel, "z", 9);
    link(g, [s * 1.041, 1.931, -3.497], [s * 1.041, 2.824, -3.237], 0.027, metal);
    for (let i = 0; i < 6; i++) drum(g, s * (0.399 + 0.112 * i), 1.655, -3.521, 0.014, 0.036, metal, "z", 6);
    block(g, s * 0.679, 2.867, -3.192, 0.984, 0.088, 0.327, tide, 0.021, [0.212], "paint");
    side(
      g,
      [
        [-3.245, 1.705],
        [-2.959, 2.769],
        [-1.669, 2.756],
        [-1.655, 1.613],
        [-2.752, 1.611],
      ],
      s * 1.116,
      0.076,
      foam,
      0.018,
      "paint",
    );
    side(
      g,
      [
        [-3.08, 1.997],
        [-2.909, 2.67],
        [-1.79, 2.67],
        [-1.786, 1.994],
      ],
      s * 1.154,
      0.037,
      seal,
      0.014,
    );
    side(
      g,
      [
        [-3.021, 2.046],
        [-2.868, 2.616],
        [-1.854, 2.618],
        [-1.854, 2.042],
      ],
      s * 1.182,
      0.023,
      glass,
      0.009,
      "visor",
    );
    link(g, [s * 1.196, 2.011, -2.721], [s * 1.196, 2.657, -2.71], 0.023, seal);
    grab(g, s * 1.154, 1.878, -1.947, 0.222);
    link(g, [s * 1.132, 2.674, -2.933], [s * 1.366, 2.62, -3.034], 0.024, steel);
    link(g, [s * 1.157, 1.939, -3.034], [s * 1.365, 2.105, -3.048], 0.023, steel);
    block(g, s * 1.36, 2.349, -3.042, 0.146, 0.527, 0.118, seal, 0.037, [0.022, s * 0.167]);
    block(g, s * 1.355, 2.35, -2.976, 0.126, 0.476, 0.022, 0x748288, 0.01, [], "visor");
    block(g, s * 0.974, 1.389, -3.352, 0.397, 0.316, 0.166, seal, 0.026);
    cornerLamp(g, s * 0.971, 1.397, -3.426);
    skid(g, s * 0.78, 0.639, -3.492);
    beacon(g, s * 0.944, 3.031, -2.439);
    for (let i = 0; i < 3; i++) {
      const y = 0.576 + 0.288 * i;
      block(g, s * 1.105, y, -1.472, 0.331, 0.073, 0.35, steel, 0.017);
      for (let k = 0; k < 4; k++)
        block(g, s * 1.12, y + 0.04, -1.595 + k * 0.078, 0.291, 0.016, 0.036, metal);
    }
    link(g, [s * 1.22, 0.601, -1.34], [s * 1.192, 1.587, -1.362], 0.032, steel);
    link(g, [s * 1.22, 0.591, -1.652], [s * 1.171, 1.219, -1.699], 0.023, steel);
    for (const z of [-1.677, -2.931, -2.597]) drum(g, s * 1.17, 1.713, z, 0.023, 0.033, steel, "x", 6);
  }
  for (let i = -2; i <= 2; i++)
    block(g, i * 0.347, 3.017, -3.094, 0.131, 0.071, 0.076, orange, 0.014, [], "glint");
  block(g, 0, 3.05, -1.961, 0.921, 0.232, 0.648, tar, 0.072, [], "paint");
  for (let i = 0; i < 8; i++) block(g, -0.37 + 0.106 * i, 3.169, -1.96, 0.048, 0.031, 0.477, metal);
}
function frame(g) {
  for (const s of both) {
    block(g, 0.631 * s, 0.756, 0.024, 0.183, 0.37, 6.432, steel, 0.035);
    block(g, 0.635 * s, 1.072, 0.044, 0.229, 0.124, 6.501, tar);
    block(g, 0.919 * s, 0.837, -0.193, 0.618, 0.576, 1.578, tar, 0.056, [], "paint");
    block(g, 1.222 * s, 0.838, -0.195, 0.043, 0.483, 1.48, steel, 0.019);
    for (let j = 0; j < 2; j++) {
      const z = -0.566 + j * 0.752;
      block(g, 1.256 * s, 0.817, z, 0.029, 0.412, 0.651, foam, 0.009);
      grab(g, 1.265 * s, 0.937, z, 0.193);
    }
    for (const z of axles) {
      side(
        g,
        [
          [z - 0.737, 0.624],
          [z - 0.569, 1.124],
          [z - 0.393, 1.23],
          [z + 0.398, 1.229],
          [z + 0.593, 1.096],
          [z + 0.71, 0.631],
          [z + 0.662, 0.629],
          [z + 0.542, 1.057],
          [z + 0.37, 1.151],
          [z - 0.376, 1.151],
          [z - 0.527, 1.055],
          [z - 0.679, 0.617],
        ],
        s * 1.042,
        0.472,
        seal,
        0.012,
      );
      block(g, s * 1.03, 0.464, z + 0.667, 0.399, 0.487, 0.045, seal, 0.014, [-0.117], "rubber");
    }
    cornerLamp(g, s * 0.974, 0.969, 3.435, true);
    block(g, s * 1.146, 0.933, 3.372, 0.274, 0.417, 0.083, tar, 0.012);
  }
  for (const z of axles) {
    drum(g, 0, 0.562, z, 0.099, 2.136, steel, "x", 18);
    drum(g, 0, 0.562, z, 0.188, 0.331, tar, "x", 16);
  }
  block(g, 0, 1.247, 1.068, 2.47, 0.161, 4.777, tide, 0.031, [], "paint");
  block(g, 0, 0.627, 3.421, 2.223, 0.226, 0.16, seal, 0.021);
  for (let i = -2; i <= 2; i++) block(g, 0.366 * i, 0.629, 3.514, 0.197, 0.058, 0.033, i === 0 ? cream : red);
}
function canvas(g) {
  // Continuous open-ended superellipse. A small scallop between the bows
  // catches grazing light; the rear opening stays hollow when viewed on foot.
  const stations = [];
  for (let j = 0; j <= 40; j++) stations.push([-1.26 + j * 0.115, 1.213, 0.887, 0, -2.279, 0.291]);
  const cloth = loft(
    g,
    stations,
    sail,
    "canvas",
    36,
    (p, a, j) => {
      const f = Math.sin((pi * j) / 8) ** 2;
      p.x += (p.x / 1.213) * f * (0.025 * Math.sin(29 * a + 0.51 * j) - 0.029);
      p.z += f * (0.028 + 0.012 * Math.sin(23 * a + 0.213 * j));
    },
    [pi / 2],
  );
  // The fabric is visible from both ends. Follow arc length around the
  // sharpened corners rather than stretching camo over the flat walls.
  const { position, uv } = cloth.geometry.attributes;
  let u = 0;
  for (let k = 0; k <= 36; k++) {
    if (k) u += Math.hypot(position.getX(k) - position.getX(k - 1), position.getZ(k) - position.getZ(k - 1));
    for (let j = 0; j <= 40; j++) uv.setXY(k + j * 37, u, j * 0.115);
  }
  loft(
    g,
    [
      [-1.258, 1.186, 0.853, 0, -2.277, 0.291],
      [3.331, 1.186, 0.853, 0, -2.277, 0.291],
    ].reverse(),
    tar,
    "canvas",
    28,
    null,
    [pi / 2],
  );
  block(g, 0, 2.126, -1.234, 2.135, 1.888, 0.029, tar);
  // Roll the rear curtain up and separate its straps from the visor.
  drum(g, 0, 3.062, 3.346, 0.103, 2.089, tar, "x", 18, "canvas");
  for (let i = 0; i <= 5; i++) {
    const z = -1.26 + i * 0.92;
    const path = [
      [-1.223, 1.661, z],
      [-1.239, 2.549, z],
      [-1.158, 3.001, z],
      [-0.703, 3.18, z],
      [0, 3.188, z],
      [0.703, 3.18, z],
      [1.158, 3.001, z],
      [1.239, 2.549, z],
      [1.223, 1.661, z],
    ];
    cord(g, path, 0.022, tar, "canvas", 6, 23);
  }
  for (const s of both) {
    block(g, s * 1.169, 1.606, 1.043, 0.118, 0.581, 4.576, tide, 0.023, [], "paint");
    for (let i = 0; i < 5; i++) {
      const z = -0.819 + 0.923 * i;
      block(g, s * 1.222, 1.638, z, 0.056, 0.397, 0.784, foam, 0.014, [], "paint");
      for (let j = 0; j < 3; j++) block(g, s * 1.251, 1.533 + j * 0.104, z, 0.025, 0.031, 0.744, tide);
      block(g, s * 1.157, 2.6, z, 0.14, 0.408, 0.653, tar, 0.017);
      block(g, s * 1.229, 2.6, z, 0.017, 0.337, 0.567, glass, 0.006, [], "visor");
      for (const d of both) link(g, [s * 1.218, 2.049, z], [s * 1.269, 1.749, z + d * 0.359], 0.014, metal);
    }
    for (let j = 0; j <= 5; j++) {
      const z = -1.26 + j * 0.92;
      block(g, s * 1.248, 1.601, z, 0.083, 0.604, 0.101, steel);
      drum(g, s * 1.293, 1.738, z, 0.023, 0.021, metal, "x", 6);
    }
    block(g, s * 1.065, 2.036, 3.334, 0.123, 1.519, 0.079, steel, 0.022);
    block(g, s * 0.776, 3.048, 3.308, 0.074, 0.271, 0.321, steel, 0.019);
    for (const z of [2.127, 2.918]) {
      boxyRig(g, s * 0.506, 1.617, z, 0.934, 0.51, 0.629, s > 0 ? foam : 0x7b8b6a);
      boxyRig(g, s * 0.506, 2.14, z, 0.867, 0.497, 0.604, s > 0 ? 0x627f7e : tar);
    }
    drum(g, s * 0.509, 2.542, 2.878, 0.154, 0.836, 0x5e6150, "x", 16, "canvas");
    for (const x of [0.361, 0.673]) link(g, [s * x, 2.54, 3.017], [s * x, 2.375, 3.037], 0.021, seal);
    for (const x of [0.361, 0.673]) ring(g, s * x, 2.544, 2.878, 0.151, 0.015, seal, "x", 16);
    block(g, s * 0.626, 1.417, 3.47, 1.206, 0.267, 0.101, tide, 0.017, [], "paint");
    for (let j = 0; j < 3; j++) block(g, s * (0.289 + 0.302 * j), 1.348, 3.518, 0.161, 0.116, 0.037, steel);
  }
}
export async function atlas() {
  const g = stage("atlasBody");
  cabin(g);
  frame(g);
  canvas(g);
  tyre(g);
  cab(g, 2.36, -2.21, 1.075, 0.527, tide, "atlas");
  const far = farBody(g, "atlas", silhouette, 2.269, tide);
  block(far, 0, 2.172, 1.056, 2.423, 1.932, 4.557, sail, 0, [], "paint");
  block(far, 0, 0.866, 0, 1.529, 0.611, 6.595, tar);
  block(far, 0, 2.935, -2.3, 2.325, 0.136, 1.816, foam, 0, [], "paint");
  block(far, 0, 1.34, -3.416, 1.635, 0.647, 0.17, seal);
  block(far, 0, 0.774, -3.365, 2.52, 0.42, 0.307, steel);
  block(far, 0, 1.552, 1.082, 2.522, 0.71, 4.626, tide, 0, [], "paint");
  for (const s of both) {
    block(far, s * 0.538, 2.38, -3.368, 0.986, 0.793, 0.081, glass, 0, [0.291]);
    block(far, s * 0.982, 1.261, -3.436, 0.351, 0.176, 0.142, cream);
    block(far, s * 1.007, 0.844, -0.201, 0.457, 0.56, 1.547, steel);
    for (let i = 0; i < 5; i++) block(far, s * 1.216, 2.626, -0.813 + 0.923 * i, 0.037, 0.367, 0.615, glass);
    block(far, s * 1.146, 2.355, -2.447, 0.041, 0.673, 1.092, glass);
    for (const z of axles) {
      drum(far, s * 1.028, 0.56, z, 0.561, 0.365, seal, "x", 11);
      drum(far, s * 1.213, 0.56, z, 0.241, 0.072, foam, "x", 9);
    }
  }
  await writeModel(g, "atlas", { distance: 0.437, ao: 48 });
}

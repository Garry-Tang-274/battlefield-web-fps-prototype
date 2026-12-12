// BI-15. An island shuttle built around a ramp, roof vents and two low tracks.
// A single shoe and a single road wheel are instanced along the moving belts.
import { stage, block, side, ring, link, drum, cord, writeModel, pi, tau, both } from "./sculpt.mjs";
import {
  ink,
  seal,
  steel,
  metal,
  cream,
  glass,
  red,
  orange,
  cornerLamp,
  grab,
  beacon,
  cab,
  farBody,
} from "./transport.mjs";
const lichen = 0x747956,
  olive = 0x525d42,
  khaki = 0xa8a585;
const lower = [
  [-2.892, 1.143],
  [-2.534, 1.422],
  [2.776, 1.416],
  [2.842, 0.768],
  [2.479, 0.29],
  [-1.942, 0.29],
];
const upper = [
  [-2.764, 1.269],
  [-1.656, 2.098],
  [-1.309, 2.196],
  [2.488, 2.191],
  [2.693, 1.308],
];

function tread(g) {
  const shoe = stage("trackLink", g, -1.166, 0.041, -2.223);
  block(shoe, 0, 0.017, 0, 0.488, 0.049, 0.151, steel);
  block(shoe, 0, -0.024, 0, 0.384, 0.034, 0.114, seal);
  for (const s of both) block(shoe, s * 0.206, -0.008, 0, 0.074, 0.042, 0.162, steel);
  block(shoe, 0, -0.009, 0.077, 0.536, 0.046, 0.018, khaki);

  const hub = stage("roller", g, -1.166, 0.458, -2.223);
  drum(hub, 0, 0, 0, 0.362, 0.344, seal, "x", 20);
  drum(hub, -0.174, 0, 0, 0.302, 0.025, olive, "x", 20);
  drum(hub, -0.199, 0, 0, 0.246, 0.046, lichen, "x", 18, "alloy", 0.253);
  drum(hub, -0.221, 0, 0, 0.091, 0.069, steel, "x", 12);
  for (let i = 0; i < 7; i++) {
    const arm = stage("", hub, 0, 0, 0, [(i * tau) / 7]);
    block(arm, -0.223, 0.184, 0, 0.023, 0.112, 0.083, olive);
    drum(arm, -0.233, 0.112, 0, 0.015, 0.022, metal, "x", 6);
  }
}
function sides(g, s) {
  // Cast mudguards, layered return panels, tie-downs and staggered inserts.
  side(
    g,
    [
      [-2.666, 0.405],
      [-2.499, 0.969],
      [2.483, 0.969],
      [2.644, 0.409],
      [2.376, 0.13],
      [-2.343, 0.13],
    ],
    s * 0.982,
    0.227,
    ink,
    0.018,
  );
  side(
    g,
    [
      [-2.821, 0.979],
      [-2.488, 1.36],
      [2.736, 1.337],
      [2.737, 0.963],
    ],
    s * 1.125,
    0.64,
    olive,
    0.018,
    "paint",
  );
  side(
    g,
    [
      [-2.271, 1.299],
      [-1.509, 1.953],
      [2.46, 1.918],
      [2.712, 1.269],
    ],
    s * 1.128,
    0.317,
    olive,
    0.019,
    "paint",
  );
  for (let i = 0; i < 6; i++) {
    const z = -1.954 + i * 0.815;
    side(
      g,
      [
        [z - 0.396, 0.948],
        [z - 0.358, 1.367],
        [z + 0.386, 1.363],
        [z + 0.395, 1.004],
        [z + 0.302, 0.943],
      ],
      1.401 * s,
      0.082,
      i % 2 ? lichen : olive,
      0.014,
      "paint",
    );
    block(g, s * 1.447, 1.237, z, 0.027, 0.122, 0.542, olive, 0, [], "paint");
    for (const d of both) drum(g, s * 1.454, 1.073, z + 0.257 * d, 0.022, 0.031, metal, "x", 6);
    if (i !== 0) {
      block(g, s * 1.285, 1.589, z, 0.051, 0.373, 0.744, lichen, 0.021, [], "paint");
      block(g, s * 1.291, 1.872, z, 0.063, 0.241, 0.541, seal, 0.019);
      block(g, s * 1.325, 1.879, z, 0.021, 0.178, 0.448, glass, 0.008, [], "visor");
      grab(g, s * 1.317, 1.713, z, 0.333);
    }
  }
  side(
    g,
    [
      [-2.186, 1.402],
      [-1.576, 1.923],
      [-1.434, 1.916],
      [-1.462, 1.418],
    ],
    s * 1.295,
    0.065,
    seal,
    0.011,
  );
  side(
    g,
    [
      [-2.034, 1.458],
      [-1.557, 1.861],
      [-1.493, 1.857],
      [-1.516, 1.457],
    ],
    s * 1.326,
    0.027,
    glass,
    0.009,
    "visor",
  );
  for (const z of [-1.312, -0.469, 0.435, 1.315, 2.232]) {
    link(g, [s * 1.138, 2.076, z], [s * 1.137, 2.283, z], 0.023, steel);
    link(g, [s * 1.264, 1.981, z], [s * 1.138, 2.288, z], 0.018, steel);
  }
  link(g, [s * 1.137, 2.282, -1.349], [s * 1.137, 2.282, 2.281], 0.024, olive);
  for (let i = 0; i < 14; i++) drum(g, s * 1.146, 2.058, -1.339 + 0.278 * i, 0.014, 0.036, metal, "x", 6);
  // Boarding treads hinged below the rear grab rails.
  for (let i = 0; i < 3; i++)
    link(g, [s * 0.863, 0.611 + 0.417 * i, 2.744], [s * 1.238, 0.611 + 0.417 * i, 2.744], 0.037, steel);
  cord(
    g,
    [
      [s * 0.969, 1.37, 2.671],
      [s * 0.974, 1.403, 2.826],
      [s * 0.973, 1.954, 2.732],
      [s * 0.97, 2.111, 2.557],
    ],
    0.023,
    metal,
  );
  cornerLamp(g, s * 1.185, 1.112, 2.758, true);
  cornerLamp(g, s * 1.104, 1.132, -2.799);
}

export async function bison() {
  const g = stage("bisonHull");
  side(g, lower, 0, 1.978, olive, 0.044, "paint");
  side(g, upper, 0, 2.265, lichen, 0.03, "paint");
  block(g, 0, 1.165, -2.802, 2.718, 0.218, 0.163, olive, 0.034);
  block(g, 0, 0.54, 2.762, 1.684, 0.238, 0.17, seal, 0.02);
  for (const s of both) {
    sides(g, s);
    block(g, s * 0.483, 1.811, -2.088, 0.904, 0.076, 0.648, seal, 0.022, [-0.643]);
    block(g, s * 0.483, 1.829, -2.132, 0.826, 0.04, 0.471, glass, 0.014, [-0.643], "visor");
    block(g, s * 0.519, 1.995, -1.919, 1.008, 0.082, 0.231, olive, 0.014, [-0.266], "paint");
    link(g, [s * 0.863, 1.661, -2.299], [s * 0.503, 1.816, -2.131], 0.016, ink);
    ring(g, s * 0.783, 0.764, -2.457, 0.109, 0.025, steel, "x", 15);
    block(g, s * 0.742, 1.243, -2.834, 0.074, 0.115, 0.092, orange, 0.015);
    for (let i = 0; i < 7; i++) drum(g, s * (0.164 + i * 0.106), 1.136, -2.894, 0.014, 0.028, metal, "z", 7);
    link(g, [s * 0.489, 1.196, -2.908], [s * 0.686, 1.373, -2.782], 0.027, steel);
    link(g, [s * 0.686, 1.373, -2.782], [s * 0.914, 1.623, -2.404], 0.026, steel);
    block(g, s * 0.675, 1.257, -2.871, 0.191, 0.036, 0.117, seal, 0.013, [-0.323]);
    drum(g, s * 0.702, 1.301, -2.875, 0.033, 0.069, metal, "y", 9);
    block(g, s * 1.22, 1.958, 2.379, 0.227, 0.143, 0.185, steel, 0.013);
    block(g, s * 1.304, 2.021, 2.388, 0.074, 0.119, 0.117, orange, 0.014, [], "glint");
    block(g, s * 0.748, 1.336, 2.683, 0.108, 1.557, 0.118, steel, 0.019, [-0.111]);
    for (const y of [0.727, 1.21, 1.78])
      drum(g, s * 0.738, y, 2.832 - 0.112 * y, 0.024, 0.127, metal, "z", 6);
    block(g, s * 1.161, 1.174, 2.681, 0.292, 0.732, 0.135, olive, 0.02, [], "paint");
    // Twin circular ventilation inlets; crossbars and a perforated cover.
    drum(g, s * 0.554, 2.203, 1.19, 0.459, 0.081, steel, "y", 25);
    drum(g, s * 0.554, 2.25, 1.19, 0.403, 0.022, ink, "y", 26);
    for (let i = -6; i <= 6; i++)
      block(
        g,
        s * 0.554,
        2.268,
        1.19 + i * 0.058,
        2 * Math.sqrt(0.391 ** 2 - (i * 0.058) ** 2),
        0.02,
        0.024,
        steel,
      );
    ring(g, s * 0.554, 2.271, 1.19, 0.395, 0.018, olive, "y", 25);
    block(g, s * 0.603, 2.217, -0.78, 0.787, 0.132, 0.832, olive, 0.024, [], "paint");
    block(g, s * 0.603, 2.293, -0.78, 0.691, 0.034, 0.726, lichen, 0.011, [], "paint");
    link(g, [s * 0.403, 2.339, -0.917], [s * 0.403, 2.339, -0.671], 0.021, steel);
    for (const z of [-0.924, -0.67]) link(g, [s * 0.403, 2.337, z], [s * 0.403, 2.304, z], 0.018, seal);
  }
  block(g, 0, 1.243, 2.724, 1.375, 1.656, 0.138, olive, 0.039, [-0.111], "paint");
  block(g, 0, 1.272, 2.795, 1.226, 1.378, 0.081, lichen, 0.022, [-0.111], "paint");
  block(g, 0, 1.692, 2.793, 0.667, 0.233, 0.089, seal, 0.013, [-0.111]);
  block(g, 0, 1.694, 2.84, 0.512, 0.159, 0.017, glass, 0.006, [-0.111], "visor");
  for (let i = 0; i < 6; i++) block(g, 0, 0.702 + 0.105 * i, 2.926 - 0.012 * i, 1.199, 0.034, 0.029, steel);
  block(g, 0, 2.231, 0.146, 1.938, 0.069, 0.366, olive, 0.025, [], "paint");
  for (let j = 0; j < 19; j++) block(g, -0.864 + 0.096 * j, 2.287, 0.145, 0.041, 0.061, 0.321, steel);
  for (let i = 0; i < 6; i++) {
    const z = -2.764 + i * 0.077;
    block(g, 0, 1.342 + i * 0.059, z, 1.007, 0.031, 0.033, khaki, 0, [-0.653]);
  }
  beacon(g, 0, 2.246, 2.023);
  tread(g);
  cab(g, 1.85, -1.41, 0.954, 0.329, olive, "bison");
  const far = farBody(g, "bison", upper, 2.276, lichen);
  side(far, lower, 0, 2.644, olive, 0, "paint");
  block(far, 0, 1.155, -2.806, 2.739, 0.244, 0.173, olive);
  block(far, 0, 1.453, -2.612, 1.02, 0.053, 0.368, steel, 0, [-0.642]);
  block(far, 0, 1.373, 2.72, 1.465, 1.494, 0.121, olive, 0, [-0.116], "paint");
  for (const s of both) {
    block(far, s * 0.474, 1.819, -2.103, 0.846, 0.052, 0.468, glass, 0, [-0.642]);
    block(far, s * 1.121, 1.137, -2.906, 0.281, 0.114, 0.067, cream);
    block(far, s * 0.575, 2.235, -0.631, 0.718, 0.143, 0.821, olive, 0, [], "paint");
    drum(far, s * 0.553, 2.24, 1.21, 0.427, 0.107, seal, "y", 11);
    side(
      far,
      [
        [-2.694, 0.456],
        [-2.39, 0.947],
        [2.413, 0.936],
        [2.672, 0.454],
        [2.448, 0.018],
        [-2.41, 0.017],
      ],
      s * 1.133,
      0.439,
      seal,
      0,
    );
    for (let i = -3; i <= 3; i++) drum(far, s * 1.354, 0.463, i * 0.738, 0.296, 0.076, olive, "x", 10);
    block(far, s * 1.174, 1.179, 0, 0.525, 0.461, 5.501, olive, 0, [], "paint");
    for (let i = 0; i < 5; i++) block(far, s * 1.161, 1.84, -1.181 + i * 0.812, 0.056, 0.238, 0.563, glass);
  }
  await writeModel(g, "bison", { distance: 0.38, ao: 48 });
}

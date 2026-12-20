// Red Kite. Two stepped crew stations below a swept, double rotor crown.
// A forked tail, copper wing tips and ceramic pulse halos distinguish its silhouette.
import {
  stage,
  block,
  drum,
  link,
  cord,
  ring,
  side,
  orb,
  loft,
  pi,
  tau,
  both,
  writeModel,
} from "./sculpt.mjs";
import {
  ink,
  seal,
  steel,
  metal,
  cream,
  glass,
  orange,
  louvre,
} from "./transport.mjs";
import { commandDeck } from "./command.mjs";
const vermilion = 0xb73c29,
  scarlet = 0xe05536,
  offWhite = 0xe0ddc6,
  mist = 0x939c94,
  ash = 0x525e63,
  dusk = 0x243138,
  cyan = 0x80edff;

const belly = [
  [-3.82, 0.023, 0.018, 0, -1.107],
  [-3.73, 0.276, 0.147, 0, -1.08, 0.731],
  [-3.294, 0.532, 0.292, 0, -1.03, 0.663],
  [-2.476, 0.627, 0.428, 0, -1.021, 0.738],
  [-1.785, 0.66, 0.491, 0, -1.123, 0.691],
  [-1.233, 0.684, 0.638, 0, -1.218, 0.698],
  [-0.412, 0.719, 0.734, 0, -1.293, 0.57],
  [0.73, 0.706, 0.773, 0, -1.377, 0.572],
  [1.521, 0.599, 0.638, 0, -1.52, 0.618],
  [2.173, 0.365, 0.39, 0, -1.665, 0.709],
  [2.637, 0.045, 0.029, 0, -1.829],
];
const spine = [
  [-0.698, 1.751],
  [-0.577, 2.579],
  [-0.319, 2.782],
  [0.784, 2.726],
  [1.397, 2.519],
  [2.177, 1.815],
  [1.549, 1.244],
];
const tail = [
  [4.282, 1.984],
  [4.907, 2.884],
  [5.343, 2.937],
  [5.172, 2.058],
  [4.939, 1.437],
  [4.64, 1.48],
  [4.572, 1.844],
];
const bay = [
  [-1.384, 1.428],
  [-0.915, 1.747],
  [0.344, 1.794],
  [0.744, 1.616],
  [0.526, 1.363],
  [-1.089, 1.212],
];
function hull(g) {
  loft(g, belly, ash, "paint", 32, null, [pi / 2]);
  side(g, spine, 0, 1.206, ash, 0.034, "paint");
  block(g, 0, 0.698, -0.824, 1.022, 0.281, 3.247, seal, 0.094, [0.022]);
  block(
    g,
    0,
    2.712,
    0.178,
    0.941,
    0.187,
    1.331,
    vermilion,
    0.068,
    [0.043],
    "paint",
  );
  block(g, 0, 2.784, 0.042, 0.729, 0.122, 0.858, dusk, 0.056);
  for (const s of both) {
    const wing = stage("", g, 0, 0, 0);
    side(
      wing,
      [
        [-3.45, 1.02],
        [-3.119, 1.299],
        [-2.662, 1.36],
        [-1.797, 1.512],
        [-1.237, 1.747],
        [-0.317, 1.814],
        [-0.227, 1.083],
        [-2.014, 0.803],
        [-3.093, 0.89],
      ],
      s * 0.524,
      0.213,
      vermilion,
      0.025,
      "paint",
    );
    side(
      wing,
      [
        [-3.028, 1.034],
        [-2.768, 1.209],
        [-1.671, 1.283],
        [-1.959, 1.122],
      ],
      s * 0.646,
      0.031,
      cream,
      0.009,
    );
    side(
      wing,
      [
        [-2.731, 1.017],
        [-2.542, 1.116],
        [-2.078, 1.126],
        [-2.182, 1.062],
      ],
      s * 0.662,
      0.024,
      ink,
      0,
    );
    for (let k = 0; k < 19; k++)
      drum(
        wing,
        s * 0.646,
        1.023 + k * 0.022,
        -2.675 + k * 0.111,
        0.012,
        0.015,
        metal,
        "x",
        6,
      );
    side(
      wing,
      [
        [-0.722, 1.244],
        [-0.546, 1.921],
        [0.784, 1.891],
        [1.241, 1.287],
        [0.743, 0.837],
        [-0.102, 0.887],
      ],
      s * 0.683,
      0.187,
      ash,
      0.023,
      "paint",
    );
    louvre(wing, 0.778 * s, 1.672, 0.196, 0.752, 0.267, 0.024, 4, "x");
    // The two nacelles each sit on an angular shoulder above the wing root.
    block(
      wing,
      0.71 * s,
      2.144,
      0.525,
      0.644,
      0.657,
      2.067,
      vermilion,
      0.154,
      [0.008],
      "paint",
    );
    block(wing, 0.909 * s, 2.116, 0.671, 0.272, 0.448, 1.417, dusk, 0.076);
    for (let i = 0; i < 8; i++)
      block(
        wing,
        1.049 * s,
        2.269,
        0.095 + i * 0.128,
        0.045,
        0.086,
        0.073,
        ash,
        0.008,
        [0.34],
      );
    block(wing, 1.053 * s, 2.143, 0.724, 0.028, 0.207, 0.779, ink, 0.008);
    for (let i = 0; i < 9; i++) {
      drum(
        wing,
        1.061 * s,
        1.968,
        0.064 + i * 0.132,
        0.012,
        0.023,
        metal,
        "x",
        7,
      );
      block(
        wing,
        0.715 * s,
        2.472,
        0.072 + i * 0.117,
        0.267,
        0.024,
        0.041,
        dusk,
        0,
        [0.081],
      );
    }
    for (const z of [-0.264, 1.339]) {
      block(wing, 0.715 * s, 2.47, z, 0.319, 0.014, 0.063, cream);
      block(wing, 0.715 * s, 2.476, z + 0.066, 0.319, 0.014, 0.045, ash);
    }
    drum(wing, 0.721 * s, 2.145, -0.531, 0.289, 0.073, metal, "z", 24);
    drum(wing, 0.721 * s, 2.145, -0.575, 0.263, 0.048, ink, "z", 24);
    ring(wing, 0.721 * s, 2.145, -0.602, 0.259, 0.027, seal, "z", 24);
    for (let i = 0; i < 12; i++) {
      const vane = stage("", wing, 0.721 * s, 2.145, -0.599, [
        0,
        0,
        (i * tau) / 12,
      ]);
      block(vane, 0, 0.14, 0, 0.048, 0.179, 0.024, steel, 0, [0, 0.511]);
    }
    drum(
      wing,
      0.721 * s,
      2.145,
      -0.619,
      0.085,
      0.087,
      metal,
      "z",
      13,
      "alloy",
      0.046,
    );
    link(
      wing,
      [0.763 * s, 2.166, 1.427],
      [0.821 * s, 2.128, 1.977],
      0.193,
      steel,
      "alloy",
      23,
      0.275,
    );
    drum(wing, 0.822 * s, 2.128, 1.978, 0.163, 0.023, ink, "z", 22);
    ring(wing, 0.822 * s, 2.128, 1.984, 0.182, 0.013, metal, "z", 24);
    // Two slender booms end in red pennant tips joined by a narrow shelf.
    link(
      wing,
      [s * 0.528, 1.341, 0.848],
      [s * 0.969, 2.024, 4.964],
      0.127,
      ash,
      "paint",
      12,
      0.287,
    );
    link(
      wing,
      [s * 0.696, 1.602, 2.508],
      [s * 0.737, 1.665, 2.872],
      0.206,
      scarlet,
      "paint",
      12,
      0.227,
    );
    link(
      wing,
      [s * 0.744, 1.676, 2.941],
      [s * 0.754, 1.691, 3.044],
      0.195,
      offWhite,
      "alloy",
      12,
      0.201,
    );
    side(wing, tail, s * 0.95, 0.152, vermilion, 0.021, "paint");
    side(
      wing,
      [
        [4.651, 2.528],
        [4.912, 2.86],
        [5.316, 2.91],
        [5.245, 2.593],
      ],
      s * 0.954,
      0.168,
      dusk,
      0.012,
    );
    side(
      wing,
      [
        [4.783, 2.697],
        [4.859, 2.794],
        [5.285, 2.843],
        [5.266, 2.762],
      ],
      s * 0.955,
      0.189,
      offWhite,
      0,
    );
    side(
      wing,
      [
        [4.586, 2.411],
        [4.714, 2.454],
        [4.837, 2.512],
        [4.684, 2.258],
      ],
      s * 0.951,
      0.182,
      orange,
      0,
    );
    orb(
      wing,
      0.968 * s,
      2.887,
      5.139,
      0.069,
      0.084,
      0.095,
      s > 0 ? 0x71fcda : 0xf54d1a,
      "glint",
      11,
    );
    for (const z of [-2.362, -1.012]) {
      for (const d of both)
        link(
          wing,
          [s * 0.59, z < -2 ? 1.049 : 1.216, z + 0.316 * d],
          [s * 0.814, z < -2 ? 0.921 : 1.008, z + 0.316 * d],
          0.028,
          steel,
        );
      block(
        wing,
        s * 0.816,
        z < -2 ? 0.921 : 1.008,
        z,
        0.087,
        0.063,
        0.739,
        dusk,
        0.017,
      );
      for (let i = -4; i <= 4; i++)
        block(
          wing,
          s * 0.816,
          z < -2 ? 0.956 : 1.045,
          z + 0.069 * i,
          0.076,
          0.011,
          0.022,
          metal,
        );
    }
  }
  block(g, 0, 1.983, 4.622, 2.249, 0.122, 0.527, ash, 0.036, [0.059], "paint");
  for (const s of both) {
    link(g, [s * 0.647, 1.711, 2.288], [s * 0.966, 2.151, 4.706], 0.028, dusk);
    for (let i = 0; i < 3; i++) {
      const z = 3.398 + 0.142 * i;
      link(
        g,
        [s * (0.802 + i * 0.015), 1.764 + 0.022 * i, z],
        [s * (0.81 + i * 0.015), 1.776 + 0.022 * i, z + 0.078],
        0.194 - i * 0.005,
        i === 1 ? cream : vermilion,
        "alloy",
        14,
      );
      block(
        g,
        s * 0.65,
        2.048,
        4.511 + 0.11 * i,
        0.162,
        0.013,
        0.058,
        metal,
        0,
        [0, s * 0.29],
      );
    }
    ring(g, s * 0.791, 2.144, 1.726, 0.226, 0.012, steel, "z", 16);
  }
  louvre(g, 0, 2.176, 1.871, 0.733, 0.203, 0.087, 4);
  block(g, 0, 2.018, 4.855, 0.247, 0.146, 0.131, dusk, 0.021);
  block(g, 0, 2.018, 4.927, 0.196, 0.063, 0.016, scarlet, 0, [], "glint");
  block(g, 0, 2.049, 4.791, 1.607, 0.034, 0.128, vermilion);
  drum(g, 0, 2.869, 0, 0.332, 0.162, dusk, "y", 24);
  drum(g, 0, 3.166, 0, 0.117, 0.679, steel, "y", 18);
  for (const y of [2.964, 3.146, 3.27, 3.397])
    drum(g, 0, y, 0, 0.177, 0.047, metal, "y", 17);
  orb(g, 0, 3.597, 0, 0.211, 0.116, 0.211, vermilion, "paint", 16);
}

function gear(g) {
  for (const s of both) {
    const x = s * 1.068;
    link(g, [0.603 * s, 1.194, 0.675], [x, 0.267, 0.881], 0.072, steel);
    link(g, [0.519 * s, 0.98, 1.361], [x, 0.267, 0.881], 0.045, metal);
    link(g, [0.55 * s, 0.846, 0.299], [x, 0.262, 0.885], 0.041, seal);
    link(g, [0.777 * s, 0.783, 0.748], [0.98 * s, 0.395, 0.851], 0.09, dusk);
    link(g, [0.946 * s, 0.489, 0.848], [x, 0.267, 0.881], 0.062, metal);
    for (const [u, y, z, r] of [
      [x, 0.275, 0.887, 0.277],
      [0.094 * s, 0.186, -2.031, 0.186],
    ]) {
      drum(g, u, y, z, r, r * 0.658, ink, "x", 22);
      drum(g, u, y, z, r * 0.658, r * 0.701, steel, "x", 18);
      drum(g, u, y, z, r * 0.445, r * 0.747, ash, "x", 16);
      drum(g, u, y, z, r * 0.193, r * 0.779, metal, "x", 10);
      for (let k = 0; k < 6; k++)
        drum(
          g,
          u + s * r * 0.364,
          y + r * 0.532 * Math.sin((k * tau) / 6),
          z + r * 0.532 * Math.cos((k * tau) / 6),
          r * 0.044,
          0.026,
          seal,
          "x",
          6,
        );
    }
  }
  link(g, [0, 0.77, -1.916], [0, 0.159, -2.042], 0.057, metal);
  link(g, [0, 0.826, -1.954], [0, 0.447, -1.986], 0.083, dusk);
  link(g, [0, 0.621, -2.38], [0, 0.27, -2.015], 0.038, steel);
  drum(g, 0, 0.167, -2.035, 0.059, 0.344, steel, "x", 12);
}
function fins(g) {
  for (const s of both) {
    const wing = stage("", g, 0.697 * s, 1.607, 0.147, [
      0,
      -0.207 * s,
      -0.132 * s,
    ]);
    block(wing, s * 1.055, 0, 0, 2.418, 0.182, 0.976, ash, 0.071, [], "paint");
    block(
      wing,
      s * 1.639,
      0.081,
      0,
      1.061,
      0.045,
      0.532,
      vermilion,
      0.014,
      [],
      "paint",
    );
    for (let i = 0; i < 3; i++)
      block(
        wing,
        s * (1.834 + i * 0.081),
        0.098,
        0,
        0.045,
        0.017,
        0.804,
        cream,
        0,
        [0, 0.291 * s],
      );
    block(
      wing,
      s * 2.244,
      -0.062,
      0,
      0.11,
      0.443,
      1.038,
      vermilion,
      0.038,
      [-0.083],
      "paint",
    );
    orb(
      wing,
      s * 2.264,
      0.072,
      -0.46,
      0.063,
      0.077,
      0.109,
      s < 0 ? 0xff421d : 0x55ffcc,
      "glint",
      12,
    );
    for (const x of [1.346, 2.374]) {
      const outer = x > 2;
      const bayRoot = stage(
        "",
        g,
        s * x,
        outer ? -0.482 : -0.312,
        outer ? 0.697 : 0.371,
      );
      side(
        bayRoot,
        bay,
        0,
        outer ? 0.484 : 0.382,
        outer ? vermilion : dusk,
        0.031,
        outer ? "paint" : "alloy",
      );
      block(bayRoot, 0, 1.706, -0.248, 0.252, 0.398, 0.656, steel, 0.036);
      drum(bayRoot, 0, 1.498, -0.872, 0.286, 0.93, ash, "z", 12, "paint");
      drum(bayRoot, 0, 1.498, -1.331, 0.277, 0.143, seal, "z", 12);
      ring(bayRoot, 0, 1.498, -1.411, 0.241, 0.033, metal, "z", 12);
      ring(bayRoot, 0, 1.498, -1.422, 0.189, 0.024, cyan, "z", 12, "glint");
      orb(bayRoot, 0, 1.498, -1.388, 0.137, 0.137, 0.064, glass, "visor", 14);
      for (let k = 0; k < 7; k++)
        block(
          bayRoot,
          s * (outer ? 0.249 : 0.199),
          1.527,
          -0.576 + k * 0.13,
          0.036,
          0.151,
          0.052,
          metal,
          0,
          [0.282],
        );
    }
  }
  const p = stage("iris", g, 0, 0.752, -3.195);
  orb(p, 0, 0, 0, 0.279, 0.261, 0.288, seal, "alloy", 18);
  for (const s of both) {
    drum(p, 0.224 * s, 0, 0, 0.179, 0.103, ash, "x", 14, "paint");
    drum(p, 0.132 * s, 0, -0.38, 0.114, 0.509, steel, "z", 10);
    drum(p, 0.132 * s, 0, -0.61, 0.097, 0.135, dusk, "z", 10);
    ring(p, 0.132 * s, 0, -0.68, 0.078, 0.015, cyan, "z", 10, "glint");
  }
  orb(p, 0, 0.149, -0.206, 0.082, 0.082, 0.067, cyan, "visor", 12);
}

function rotors(g) {
  for (const s of both) {
    const r = stage(
      s < 0 ? "lowerRotor" : "upperRotor",
      g,
      0,
      s < 0 ? 3.052 : 3.472,
      0,
    );
    const fan = stage(s < 0 ? "lowerSweep" : "upperSweep", r);
    drum(r, 0, 0, 0, 0.259, 0.136, dusk, "y", 20);
    for (let i = 0; i < 3; i++) {
      const rotation = [0, (tau * i) / 3 + s * 0.349];
      const b = stage("", r, 0, 0, 0, rotation);
      drum(b, 0.489, 0, 0, 0.077, 0.548, metal, "x", 12);
      link(b, [0.086, -0.133, 0.058], [0.379, -0.026, 0.067], 0.038, steel);
      block(b, 0.695, 0.006, 0, 0.377, 0.097, 0.215, ash, 0.024);
      for (const x of [0.59, 0.76])
        drum(b, x, 0.059, 0, 0.026, 0.023, ink, "y", 6);
      const blade = stage("", fan, 0, 0, 0, rotation);
      block(blade, 2.837, 0.009, 0, 4.06, 0.05, 0.266, dusk, 0.016, [
        s * 0.071,
      ]);
      block(blade, 4.907, 0.009, 0, 0.105, 0.057, 0.268, offWhite, 0.013, [
        s * 0.071,
      ]);
      block(
        blade,
        5.146,
        0.01,
        0.047 * s,
        0.481,
        0.058,
        0.25,
        vermilion,
        0.016,
        [s * 0.071, -0.209 * s],
      );
      block(blade, 5.418, 0.023, 0.119 * s, 0.113, 0.049, 0.21, orange, 0.01, [
        s * 0.071,
        -0.427 * s,
      ]);
    }
  }
}
export function crew(
  root,
  front,
  y = front ? 1.88 : 2.33,
  z = front ? -2.36 : -1.03,
) {
  const body = stage("", root, 0, y, z);
  const c = front ? 0x36403f : 0x434e47;
  const hat = front ? 0xffdc9d : 0xf4ecd5;
  block(body, 0, -0.198, 0.193, 0.427, 0.727, 0.134, seal, 0.049, [0.067]);
  block(body, 0, 0.022, 0.158, 0.276, 0.263, 0.126, ink, 0.047);
  orb(body, 0, -0.329, 0, 0.253, 0.306, 0.151, c, "canvas", 16);
  block(
    body,
    0,
    -0.426,
    -0.104,
    0.307,
    0.272,
    0.128,
    dusk,
    0.035,
    [-0.14],
    "canvas",
  );
  for (let k = 0; k < 3; k++)
    block(
      body,
      0,
      -0.315 - k * 0.043,
      -0.171,
      0.234,
      0.022,
      0.022,
      ash,
      0,
      [],
      "canvas",
    );
  block(body, 0, -0.42, -0.573, 0.617, 0.296, 0.167, dusk, 0.029, [-0.257]);
  block(body, 0, -0.294, -0.579, 0.668, 0.062, 0.216, ink, 0.02, [-0.091]);
  block(
    body,
    0,
    -0.371,
    -0.474,
    0.202,
    0.106,
    0.036,
    glass,
    0,
    [-0.257],
    "visor",
  );
  for (const s of both) {
    link(
      body,
      [s * 0.153, -0.13, -0.041],
      [s * 0.08, -0.462, -0.153],
      0.038,
      0xb28d49,
      "canvas",
    );
    block(body, s * 0.114, -0.271, -0.144, 0.071, 0.067, 0.026, metal, 0.005, [
      0,
      0,
      s * 0.191,
    ]);
    block(body, s * 0.114, -0.271, -0.164, 0.041, 0.038, 0.019, ink);
    orb(body, s * 0.2, -0.215, -0.022, 0.094, 0.102, 0.104, c, "canvas", 12);
    link(
      body,
      [s * 0.203, -0.204, 0.001],
      [s * 0.251, -0.436, -0.078],
      0.083,
      c,
      "canvas",
    );
    link(
      body,
      [s * 0.251, -0.436, -0.078],
      [s * 0.158, -0.355, -0.313],
      0.062,
      c,
      "canvas",
    );
    orb(
      body,
      s * 0.155,
      -0.347,
      -0.324,
      0.059,
      0.065,
      0.073,
      seal,
      "canvas",
      10,
    );
    link(
      body,
      [s * 0.16, -0.489, -0.41],
      [s * 0.154, -0.298, -0.363],
      0.023,
      ink,
    );
    block(body, s * 0.154, -0.295, -0.362, 0.063, 0.057, 0.077, seal, 0.016);
    block(body, s * 0.153, -0.261, -0.362, 0.034, 0.014, 0.038, scarlet);
    orb(
      body,
      s * 0.25,
      -0.433,
      -0.079,
      0.082,
      0.081,
      0.072,
      seal,
      "canvas",
      11,
    );
    link(
      body,
      [s * 0.164, -0.356, -0.295],
      [s * 0.177, -0.363, -0.261],
      0.07,
      ink,
      "canvas",
    );
    link(
      body,
      [s * 0.221, -0.265, -0.018],
      [s * 0.231, -0.3, -0.034],
      0.091,
      dusk,
      "canvas",
    );
    link(
      body,
      [s * 0.214, -0.234, -0.004],
      [s * 0.218, -0.261, -0.015],
      0.094,
      orange,
      "canvas",
    );
    block(body, s * 0.358, -0.442, -0.163, 0.108, 0.165, 0.491, dusk, 0.011);
    block(body, s * 0.353, -0.347, -0.161, 0.124, 0.032, 0.41, ink, 0.008);
    for (let k = 0; k < 8; k++)
      block(
        body,
        s * 0.352,
        -0.323,
        -0.333 + k * 0.045,
        0.072,
        0.016,
        0.019,
        k % 5 === 0 ? orange : steel,
      );
    block(
      body,
      s * 0.289,
      -0.365,
      -0.472,
      0.119,
      0.067,
      0.036,
      glass,
      0,
      [-0.209],
      "visor",
    );
    for (let k = 0; k < 4; k++)
      block(
        body,
        s * (0.148 + k * 0.032),
        -0.327,
        -0.458,
        0.021,
        0.017,
        0.017,
        k === 1 ? orange : metal,
      );
    for (let k = 0; k < 3; k++)
      block(
        body,
        s * 0.152,
        -0.326 - k * 0.023,
        -0.384,
        0.08,
        0.019,
        0.028,
        seal,
        0,
        [],
        "canvas",
      );
  }
  const head = stage(front ? "observer" : "pilot", root, 0, y, z - 0.054);
  orb(head, 0, 0.004, 0, 0.152, 0.183, 0.166, hat, "alloy", 18);
  orb(head, 0, 0.006, -0.113, 0.156, 0.101, 0.082, ink, "alloy", 18);
  orb(head, 0, 0.008, -0.12, 0.149, 0.088, 0.085, 0x24465a, "visor", 18);
  cord(
    head,
    [
      [-0.145, 0.043, -0.077],
      [-0.089, 0.091, -0.156],
      [0, 0.094, -0.18],
      [0.089, 0.091, -0.156],
      [0.145, 0.043, -0.077],
    ],
    0.013,
    steel,
  );
  cord(
    head,
    [
      [-0.128, 0.041, 0.066],
      [-0.112, 0.105, 0.073],
      [0, 0.174, 0.049],
      [0.117, 0.104, 0.059],
      [0.118, 0.041, 0.066],
    ],
    0.016,
    ash,
  );
  block(head, 0, 0.126, -0.082, 0.167, 0.052, 0.11, seal, 0.024);
  block(head, 0, 0.089, 0.136, 0.123, 0.047, 0.023, seal, 0.006, [-0.483]);
  block(
    head,
    0,
    0.089,
    0.15,
    0.091,
    0.023,
    0.008,
    front ? orange : scarlet,
    0,
    [-0.483],
  );
  block(head, 0, -0.085, -0.133, 0.129, 0.092, 0.109, ash, 0.021);
  for (const s of both) {
    drum(head, s * 0.142, 0, 0, 0.081, 0.061, seal, "x", 15);
    drum(head, s * 0.176, 0, 0, 0.054, 0.015, steel, "x", 14);
    drum(head, s * 0.185, 0, 0, 0.039, 0.018, ink, "x", 14);
    drum(head, s * 0.196, 0, 0, 0.017, 0.021, orange, "x", 10);
    link(
      head,
      [s * 0.18, 0.014, 0.047],
      [s * 0.131, 0.097, 0.079],
      0.011,
      metal,
    );
    block(head, s * 0.119, 0.062, -0.097, 0.039, 0.036, 0.088, steel, 0.007);
    for (let i = 0; i < 3; i++)
      block(
        head,
        s * 0.071,
        -0.084 + i * 0.016,
        -0.174,
        0.031,
        0.006,
        0.025,
        ink,
        0,
        [0, s * 0.412],
      );
  }
  cord(
    head,
    [
      [0.139, -0.041, 0.034],
      [0.19, -0.108, -0.104],
      [0.11, -0.084, -0.213],
      [0.041, -0.081, -0.192],
    ],
    0.012,
    ink,
  );
}
function canopy(g) {
  const hood = stage("crystal", g);
  const stations = [
    [-3.71, 0.178, 1.162, 1.191],
    [-3.48, 0.346, 1.189, 1.489],
    [-2.823, 0.538, 1.261, 1.996],
    [-2.538, 0.548, 1.349, 2.145],
    [-2.059, 0.548, 1.433, 2.181],
    [-1.587, 0.544, 1.554, 2.399],
    [-1.257, 0.567, 1.603, 2.622],
    [-0.719, 0.587, 1.661, 2.641],
    [-0.487, 0.558, 1.732, 2.512],
  ];
  loft(
    hood,
    stations.map(([z, x, a, b]) => [z, x, (b - a) / 2, 0, -(a + b) / 2, 0.57]),
    0x80b7ce,
    "visor",
    20,
    null,
    [pi / 2],
  );
  for (const s of both) {
    cord(
      g,
      stations.map(([z, x, a, b]) => [
        z < -3.1 ? s * x * 0.86 : s * x * 0.795,
        b - 0.056,
        z,
      ]),
      0.036,
      dusk,
    );
    cord(
      g,
      stations.map(([z, x, a, b]) => [s * x, a + 0.121, z]),
      0.044,
      ash,
    );
    cord(
      g,
      stations.map(([z, x, a, b]) => [s * x * 0.788, b - 0.03, z]),
      0.011,
      metal,
    );
    block(g, s * 0.637, 1.386, -2.607, 0.089, 0.043, 0.239, metal, 0.009, [
      -0.106,
    ]);
    block(g, s * 0.637, 1.831, -1.184, 0.089, 0.043, 0.239, metal, 0.009, [
      -0.146,
    ]);
  }
  for (const i of [3, 4, 6, 7]) {
    const [z, x, a, b] = stations[i];
    const y = (a + b) / 2;
    cord(
      g,
      [
        [-x, a + 0.12, z],
        [-x, y + 0.066, z + 0.043],
        [-x * 0.772, b - 0.058, z + 0.057],
        [0, b, z + 0.058],
        [x * 0.772, b - 0.058, z + 0.057],
        [x, y + 0.066, z + 0.043],
        [x, a + 0.12, z],
      ],
      i === 4 ? 0.054 : 0.03,
      i === 4 ? vermilion : ash,
    );
  }
  crew(g, true);
  crew(g, false);
}
function distant(root) {
  const d = stage("distant_kite", root);
  loft(d, belly, ash, "paint", 10, null, [pi / 2]);
  side(d, spine, 0, 1.164, ash, 0, "paint");
  side(
    d,
    [
      [-3.638, 1.132],
      [-2.546, 2.134],
      [-2.054, 2.181],
      [-1.26, 2.63],
      [-0.494, 2.582],
      [-0.41, 1.339],
    ],
    0,
    0.965,
    glass,
    0,
    "paint",
  );
  block(d, 0, 1.978, 4.622, 2.195, 0.135, 0.536, ash, 0, [], "paint");
  const pod = stage("distant_iris", root, 0, 0.752, -3.195);
  drum(pod, 0, 0, 0, 0.257, 0.481, seal, "x", 8, "paint");
  for (const s of both)
    drum(pod, 0.132 * s, 0, -0.42, 0.112, 0.541, steel, "z", 6, "paint");
  block(d, 0, 3.098, 0, 0.24, 0.883, 0.24, dusk, 0, [], "paint");
  drum(d, 0, 0.186, -2.031, 0.186, 0.286, ink, "x", 8, "paint");
  link(d, [0, 0.807, -1.925], [0, 0.181, -2.04], 0.071, steel, "paint", 6);
  for (const s of both) {
    block(
      d,
      0.723 * s,
      2.126,
      0.544,
      0.613,
      0.66,
      2.082,
      vermilion,
      0,
      [],
      "paint",
    );
    link(
      d,
      [s * 0.528, 1.341, 0.848],
      [s * 0.969, 2.024, 4.964],
      0.131,
      ash,
      "paint",
      7,
      0.284,
    );
    side(d, tail, s * 0.95, 0.152, vermilion, 0, "paint");
    block(
      d,
      s * 0.951,
      2.743,
      5.063,
      0.177,
      0.106,
      0.459,
      cream,
      0,
      [-0.114],
      "paint",
    );
    drum(d, s * 0.722, 2.12, -0.548, 0.257, 0.117, ink, "z", 9, "paint");
    drum(d, s * 0.756, 2.138, 1.756, 0.174, 0.415, steel, "z", 8, "paint");
    drum(d, s * 2.374, 1.053, -0.643, 0.273, 0.231, ash, "z", 9, "paint");
    drum(d, s * 1.346, 1.169, -0.864, 0.276, 0.487, ash, "z", 9, "paint");
    block(
      d,
      s * 1.715,
      1.463,
      0.351,
      2.499,
      0.192,
      0.951,
      ash,
      0,
      [0, -s * 0.209, -s * 0.133],
      "paint",
    );
    block(
      d,
      s * 2.374,
      1.046,
      0.391,
      0.484,
      0.559,
      1.824,
      vermilion,
      0,
      [],
      "paint",
    );
    block(
      d,
      s * 1.346,
      1.177,
      0.212,
      0.402,
      0.431,
      1.773,
      dusk,
      0,
      [],
      "paint",
    );
    block(
      d,
      s * 0.594,
      1.184,
      -1.872,
      0.127,
      0.314,
      2.339,
      vermilion,
      0,
      [-0.193],
      "paint",
    );
    drum(d, s * 1.068, 0.283, 0.887, 0.278, 0.196, ink, "x", 10, "paint");
    link(
      d,
      [s * 0.579, 1.118, 0.688],
      [s * 1.068, 0.276, 0.887],
      0.081,
      dusk,
      "paint",
      6,
    );
    const r = stage(
      s < 0 ? "distant_rotor" : "distant_counter",
      root,
      0,
      s < 0 ? 3.052 : 3.472,
      0,
    );
    drum(r, 0, 0, 0, 0.259, 0.136, dusk, "y", 8, "alloy");
    for (let i = 0; i < 3; i++) {
      const b = stage("", r, 0, 0, 0, [0, (tau * i) / 3 + s * 0.349]);
      block(b, 2.555, 0, 0, 4.71, 0.047, 0.247, dusk, 0, [], "alloy");
      block(b, 5.151, 0, 0, 0.495, 0.05, 0.239, vermilion, 0, [], "alloy");
    }
  }
}
export async function kite() {
  const g = stage("kiteHull");
  hull(g);
  canopy(g);
  gear(g);
  fins(g);
  rotors(g);
  distant(g);
  commandDeck(g, "flightDeck", scarlet);
  commandDeck(g, "scopeDeck", cyan);
  await writeModel(g, "kite", { distance: 0.249, ao: 48 });
}

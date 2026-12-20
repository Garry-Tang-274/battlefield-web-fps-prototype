// Orca: a low breakwater silhouette, rising pale flank and a floating luminous
// core between twin ceramic jaws. All moving parts pivot in game space.
import {
  stage,
  block,
  drum,
  link,
  cord,
  ring,
  side,
  orb,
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
  cornerLamp,
  louvre,
  grab,
} from "./transport.mjs";
import { commandDeck } from "./command.mjs";
const slate = 0x536875,
  deep = 0x354751,
  white = 0xcccbb2,
  cel = 0x61e7ee,
  copper = 0xde6d35;

function tread(g) {
  const shoe = stage("trackLink", g, -1.381, 0.061, -2.57);
  block(shoe, 0, 0.012, 0, 0.613, 0.08, 0.164, steel);
  for (const s of both) {
    block(shoe, 0.151 * s, -0.034, 0, 0.268, 0.053, 0.126, seal, 0, [
      0,
      0.128 * s,
    ]);
    block(shoe, 0.303 * s, 0.004, 0, 0.068, 0.073, 0.105, metal);
  }
  block(shoe, 0, -0.008, 0.078, 0.635, 0.059, 0.019, deep);
  const hub = stage("roller", g, -1.381, 0.463, -2.57);
  drum(hub, 0, 0, 0, 0.351, 0.405, seal, "x", 22);
  drum(hub, -0.211, 0, 0, 0.309, 0.034, deep, "x", 20);
  drum(hub, -0.241, 0, 0, 0.246, 0.072, slate, "x", 17, "alloy", 0.281);
  drum(hub, -0.276, 0, 0, 0.174, 0.026, seal, "x", 16);
  drum(hub, -0.301, 0, 0, 0.1, 0.057, metal, "x", 10);
  drum(hub, -0.334, 0, 0, 0.055, 0.02, steel, "x", 6);
  for (let k = 0; k < 8; k++) {
    const rim = stage("", hub, 0, 0, 0, [(tau * k) / 8]);
    block(rim, -0.28, 0.211, 0, 0.029, 0.058, 0.102, deep);
    drum(rim, -0.291, 0.139, 0, 0.017, 0.024, k === 2 ? orange : steel, "x", 6);
  }
}
const hull = [
  [-3.31, 0.887],
  [-3.27, 1.112],
  [-1.927, 1.509],
  [2.947, 1.509],
  [3.266, 1.294],
  [3.228, 0.614],
  [2.217, 0.31],
  [-2.561, 0.314],
];
const skirt = [
  [-3.28, 1.083],
  [-2.85, 1.349],
  [-1.946, 1.426],
  [3.091, 1.426],
  [3.286, 1.081],
  [2.509, 0.881],
  [-2.527, 0.881],
];
const top = [
  [-1.601, 0],
  [-1.287, 0.324],
  [-0.749, 0.41],
  [1.49, 0.43],
  [1.83, 0.335],
  [1.782, -0.258],
  [-1.325, -0.276],
];
const fin = [
  [-1.533, -0.041],
  [-1.007, 0.259],
  [0.057, 0.428],
  [1.381, 0.325],
  [1.646, 0.031],
  [1.52, -0.226],
  [-1.024, -0.207],
];
const jaw = [
  [-3.753, 0.062],
  [-3.45, 0.173],
  [-2.992, 0.184],
  [-2.841, 0.128],
  [-0.211, 0.12],
  [-0.21, -0.118],
  [-2.841, -0.118],
  [-3.44, -0.169],
  [-3.753, -0.078],
];

function base(g) {
  side(g, hull, 0, 2.344, slate, 0.031, "paint");
  block(g, 0, 1.154, -3.196, 2.644, 0.149, 0.221, deep, 0.034);
  block(g, 0, 0.754, 3.201, 2.353, 0.237, 0.181, seal, 0.044);
  louvre(g, 0, 1.094, 3.257, 1.811, 0.361, 0.072, 6);
  drum(g, 0, 1.551, 0, 1.074, 0.16, ink, "y", 36);
  ring(g, 0, 1.56, 0, 1.093, 0.042, steel, "y", 36);
  for (const s of both) {
    side(g, skirt, s * 1.369, 0.68, deep, 0.027, "paint");
    side(
      g,
      [
        [-2.911, 0.479],
        [-2.721, 0.903],
        [2.706, 0.892],
        [2.923, 0.463],
        [2.439, 0.244],
        [-2.327, 0.25],
      ],
      s * 1.148,
      0.138,
      ink,
      0.024,
    );
    for (let i = 0; i < 8; i++) {
      const z = -2.57 + i * 0.734;
      link(
        g,
        [s * 1.254, 0.756, z + 0.096],
        [s * 1.346, 0.463, z],
        0.084,
        steel,
      );
      drum(g, s * 1.434, 0.457, z, 0.051, 0.342, slate, "x", 8);
    }
    block(g, s * 0.477, 0.964, -3.304, 0.471, 0.128, 0.041, deep, 0.013);
    for (let k = 0; k < 5; k++)
      block(
        g,
        s * (0.329 + k * 0.078),
        0.971,
        -3.331,
        0.042,
        0.065,
        0.014,
        metal,
        0,
        [0, 0, s * 0.344],
      );
    block(
      g,
      s * 1.33,
      1.053,
      -3.154,
      0.562,
      0.114,
      0.375,
      deep,
      0.018,
      [-0.178],
      "paint",
    );
    cord(
      g,
      [
        [s * 1.082, 1.138, -3.379],
        [s * 1.089, 1.26, -3.377],
        [s * 1.344, 1.273, -3.371],
        [s * 1.506, 1.219, -3.356],
        [s * 1.522, 1.132, -3.285],
      ],
      0.018,
      steel,
    );
    for (let i = -3; i <= 3; i++) {
      const z = i * 0.829;
      side(
        g,
        [
          [z - 0.397, 0.985],
          [z - 0.299, 1.411],
          [z + 0.365, 1.409],
          [z + 0.402, 0.873],
          [z + 0.279, 0.781],
          [z - 0.305, 0.811],
        ],
        1.702 * s,
        0.117,
        i % 2 ? slate : 0x69818a,
        0.017,
        "paint",
      );
      block(g, 1.756 * s, 1.22, z, 0.035, 0.126, 0.653, deep);
      block(g, 1.762 * s, 1.333, z, 0.026, 0.026, 0.59, metal);
      block(
        g,
        1.533 * s,
        1.453,
        z,
        0.296,
        0.029,
        0.714,
        slate,
        0.011,
        [],
        "paint",
      );
      for (const d of both)
        drum(g, s * 1.625, 1.481, z + 0.286 * d, 0.022, 0.021, metal, "y", 6);
      if (!i) grab(g, s * 1.746, 1.218, z, 0.437);
      for (const d of both)
        drum(g, 1.768 * s, 0.959, z + 0.218 * d, 0.026, 0.021, metal, "x", 6);
      if (i === -2 || i === -1)
        block(g, 1.762 * s, 1.093, z, 0.02, 0.078, 0.746, white, 0, [-0.096]);
      if (i === 3 || i === -3)
        for (let k = 0; k < 3; k++)
          block(
            g,
            1.781 * s,
            1.212,
            z + (k - 1) * 0.128,
            0.032,
            0.123,
            0.059,
            orange,
            0,
            [-0.597],
          );
    }
    cornerLamp(g, s * 1.304, 1.121, -3.29);
    cornerLamp(g, s * 1.288, 1.127, 3.197, true);
    for (const z of [-3.31, 3.281]) {
      ring(g, s * 0.812, 0.783, z, 0.137, 0.037, steel, "x", 20);
      link(
        g,
        [s * 0.812, 0.792, z - 0.105],
        [s * 0.812, 0.952, z + 0.082],
        0.041,
        metal,
      );
    }
    block(
      g,
      s * 0.594,
      1.34,
      -2.586,
      0.899,
      0.075,
      1.113,
      deep,
      0.02,
      [-0.276],
      "paint",
    );
    for (let k = 0; k < 8; k++)
      block(
        g,
        s * 0.63,
        1.272 + k * 0.029,
        -2.962 + k * 0.105,
        0.621,
        0.032,
        0.056,
        steel,
        0,
        [-0.273],
      );
    block(
      g,
      s * 1.4,
      1.464,
      -2.242,
      0.449,
      0.076,
      0.767,
      slate,
      0.021,
      [],
      "paint",
    );
    block(g, s * 1.39, 1.495, -2.376, 0.262, 0.081, 0.213, ink, 0.011);
    block(
      g,
      s * 1.39,
      1.517,
      -2.48,
      0.228,
      0.052,
      0.037,
      glass,
      0.008,
      [],
      "visor",
    );
    for (let k = 0; k < 5; k++) {
      const z = 1.947 + k * 0.231;
      block(g, s * 1.399, 1.449, z, 0.462, 0.071, 0.15, seal, 0.014);
      block(g, s * 1.399, 1.491, z, 0.399, 0.022, 0.072, metal);
    }
    {
      const x = 0.592 * s,
        z = 2.522;
      drum(g, x, 1.528, z, 0.416, 0.068, steel, "y", 28);
      drum(g, x, 1.574, z, 0.371, 0.029, ink, "y", 28);
      for (let k = 0; k < 12; k++) {
        const vent = stage("", g, x, 1.591, z, [0, (tau * k) / 12]);
        block(vent, 0.204, 0, 0, 0.293, 0.021, 0.069, deep, 0, [0.318, 0.327]);
      }
      ring(g, x, 1.625, z, 0.37, 0.021, metal, "y", 28);
      for (let k = -4; k <= 4; k++)
        block(
          g,
          x,
          1.626,
          z + k * 0.073,
          2 * Math.sqrt(0.357 ** 2 - (k * 0.073) ** 2),
          0.023,
          0.019,
          steel,
        );
      drum(g, x, 1.647, z, 0.085, 0.043, slate, "y", 12);
    }
    cord(
      g,
      [
        [1.05 * s, 1.55, 1.73],
        [1.235 * s, 1.533, 2.742],
        [1.024 * s, 1.51, 3.142],
        [0.364 * s, 1.23, 3.317],
      ],
      0.031,
      steel,
    );
  }
}
function crown(root) {
  const g = stage("crown", root, 0, 1.987, 0);
  side(g, top, 0, 2.021, deep, 0.033, "paint");
  block(g, 0, -0.295, 0.085, 2.331, 0.131, 2.536, seal, 0.033);
  block(g, 0, 0.406, 0.208, 1.567, 0.065, 1.551, slate, 0.017, [], "paint");
  louvre(g, 0, -0.015, 1.817, 1.589, 0.365, 0.066, 5);
  block(g, 0, 0.448, 1.249, 1.042, 0.069, 0.481, ink, 0.019);
  for (let k = -5; k <= 5; k++)
    block(
      g,
      0.087 * k,
      0.49,
      1.25,
      0.039,
      0.048,
      0.411,
      steel,
      0,
      [0, 0, 0.29],
    );
  block(g, 0, 0.47, -0.502, 0.271, 0.136, 0.451, deep, 0.018, [], "paint");
  for (let k = 0; k < 6; k++)
    block(g, 0, 0.548, -0.643 + k * 0.062, 0.177, 0.022, 0.024, metal);
  for (const s of both) {
    block(g, s * 0.919, 0.06, 1.827, 0.182, 0.219, 0.083, seal, 0.017);
    for (let k = 0; k < 3; k++)
      block(
        g,
        s * 0.92,
        0.011 + 0.048 * k,
        1.869,
        0.136,
        0.026,
        0.028,
        k === 0 ? orange : copper,
        0,
        [],
        "glint",
      );
    link(g, [s * 0.978, 0.192, 1.839], [s * 0.978, 0.281, 1.908], 0.023, steel);
    link(g, [s * 0.978, 0.281, 1.908], [s * 0.652, 0.281, 1.908], 0.024, metal);
    link(g, [s * 0.652, 0.281, 1.908], [s * 0.652, 0.277, 1.789], 0.023, steel);
    block(g, s * 0.696, 0.435, 0.889, 0.371, 0.086, 0.107, deep, 0.017);
    for (let k = 0; k < 2; k++)
      drum(
        g,
        s * (0.603 + k * 0.174),
        0.482,
        0.893,
        0.024,
        0.021,
        metal,
        "y",
        7,
      );
    for (let i = 0; i < 9; i++) {
      const x = s * (0.186 + i * 0.088);
      drum(g, x, 0.462, 0.038, 0.021, 0.019, metal, "y", 6);
    }
    side(g, fin, 1.118 * s, 0.422, slate, 0.026, "paint");
    side(
      g,
      [
        [-1.502, -0.019],
        [-1.004, 0.213],
        [-0.227, 0.333],
        [-0.427, 0.141],
        [-1.112, -0.067],
      ],
      1.349 * s,
      0.05,
      white,
      0.008,
    );
    orb(g, s * 1.379, 0.116, -0.955, 0.012, 0.046, 0.129, ink, "alloy", 12, [
      -0.195,
    ]);
    block(
      g,
      s * 1.355,
      0.073,
      0.774,
      0.093,
      0.379,
      1.061,
      deep,
      0.036,
      [],
      "paint",
    );
    grab(g, s * 1.391, 0.164, 0.77, 0.684);
    for (let i = 0; i < 4; i++)
      block(
        g,
        s * 1.406,
        -0.034,
        0.403 + i * 0.074,
        0.012,
        0.134,
        0.042,
        i === 0 ? cream : orange,
        0,
        [-0.318],
      );
    for (const z of [-0.21, 1.344])
      drum(g, 1.356 * s, 0.073, z, 0.043, 0.042, metal, "x", 6);
    drum(g, s * 0.506, 0.46, 0.446, 0.35, 0.085, ink, "y", 26);
    drum(g, s * 0.506, 0.518, 0.446, 0.323, 0.051, slate, "y", 26, "paint");
    ring(g, s * 0.506, 0.542, 0.446, 0.286, 0.012, metal, "y", 26);
    block(g, s * 0.506, 0.569, 0.46, 0.224, 0.053, 0.043, steel, 0.012);
    block(
      g,
      s * 0.678,
      0.454,
      -0.505,
      0.454,
      0.174,
      0.411,
      deep,
      0.036,
      [],
      "paint",
    );
    block(g, s * 0.678, 0.447, -0.722, 0.361, 0.094, 0.051, ink, 0.011);
    block(
      g,
      s * 0.678,
      0.445,
      -0.756,
      0.296,
      0.064,
      0.028,
      cel,
      0.008,
      [],
      "visor",
    );
    block(
      g,
      s * 0.794,
      0.475,
      1.342,
      0.329,
      0.144,
      0.533,
      slate,
      0.025,
      [],
      "paint",
    );
    drum(g, s * 0.811, 0.583, 1.473, 0.063, 0.115, ink, "y", 12);
    cord(
      g,
      [
        [s * 0.811, 0.61, 1.473],
        [s * 0.823, 1.013, 1.527],
        [s * 0.838, 1.386, 1.703],
      ],
      0.012,
      seal,
    );
    for (let i = 0; i < 7; i++)
      drum(
        g,
        s * 1.288,
        -0.124,
        -0.871 + i * 0.294,
        0.035,
        0.082,
        metal,
        "x",
        6,
      );
    block(
      g,
      s * 1.023,
      0.111,
      -1.35,
      0.354,
      0.092,
      0.1,
      cel,
      0.016,
      [0, -0.11 * s],
      "glint",
    );
  }
  const emitter = stage("prism", root, 0, 1.987, -1.158);
  drum(emitter, 0, 0, -0.034, 0.363, 1.011, ink, "x", 26);
  drum(emitter, 0, 0, -0.034, 0.256, 1.042, steel, "x", 20);
  side(
    emitter,
    [
      [-0.95, 0.236],
      [-0.491, 0.312],
      [0.239, 0.21],
      [0.241, -0.231],
      [-0.863, -0.25],
    ],
    0,
    0.816,
    slate,
    0.021,
    "paint",
  );
  for (const s of both) {
    side(emitter, jaw, s * 0.177, 0.157, deep, 0.014, "paint");
    block(emitter, s * 0.261, 0.023, -1.912, 0.046, 0.108, 1.731, metal, 0.021);
    block(
      emitter,
      s * 0.273,
      0.034,
      -1.908,
      0.026,
      0.053,
      1.68,
      cel,
      0,
      [],
      "glint",
    );
    for (let k = 0; k < 8; k++)
      block(
        emitter,
        s * 0.29,
        0.022,
        -1.182 - k * 0.193,
        0.057,
        0.143,
        0.047,
        steel,
      );
    block(
      emitter,
      s * 0.261,
      0,
      -3.277,
      0.051,
      0.251,
      0.319,
      slate,
      0.016,
      [],
      "paint",
    );
    for (let k = 0; k < 3; k++)
      block(
        emitter,
        s * 0.291,
        0,
        -3.175 - k * 0.107,
        0.037,
        0.191,
        0.031,
        copper,
        0,
        [-0.187],
      );
  }
  for (const z of [-1.122, -2.701, -2.851])
    ring(emitter, 0, 0, z, 0.248, 0.041, steel, "z", 12);
  drum(emitter, 0, 0, -1.951, 0.077, 2.327, cel, "z", 12, "glint");
  orb(emitter, 0, 0, -3.312, 0.108, 0.11, 0.102, cel, "glint", 18);
}
function distant(root) {
  const d = stage("distant_orca", root);
  side(d, hull, 0, 2.315, slate, 0, "paint");
  drum(d, 0, 1.551, 0, 1.074, 0.16, ink, "y", 12, "paint");
  const c = stage("distant_crown", root, 0, 1.987, 0);
  side(c, top, 0, 2.595, slate, 0, "paint");
  block(c, 0, -0.295, 0.085, 2.331, 0.131, 2.536, seal, 0, [], "paint");
  // Keep the trunnion separate: the bore can climb above the turret roof
  // and recoil while a distant observer changes magnification.
  const tube = stage("distant_prism", root, 0, 1.987, -1.158);
  block(tube, 0, 0, -0.34, 0.814, 0.483, 1.2, slate, 0, [], "paint");
  drum(tube, 0, 0, -1.99, 0.081, 2.69, cel, "z", 6, "paint");
  for (const s of both) {
    side(tube, jaw, s * 0.177, 0.157, deep, 0, "paint");
    block(
      tube,
      s * 0.261,
      0,
      -3.277,
      0.051,
      0.251,
      0.319,
      slate,
      0,
      [],
      "paint",
    );
    side(d, skirt, 1.37 * s, 0.731, deep, 0, "paint");
    side(
      d,
      [
        [-3.075, 0.505],
        [-2.792, 1.056],
        [2.74, 1.023],
        [3.085, 0.542],
        [2.669, 0.01],
        [-2.664, 0.01],
      ],
      1.367 * s,
      0.612,
      seal,
      0,
      "paint",
    );
    block(d, s * 1.68, 1.121, 0, 0.145, 0.486, 5.861, slate, 0, [], "paint");
    for (let k = 0; k < 8; k++)
      drum(
        d,
        s * 1.662,
        0.515,
        -2.57 + k * 0.734,
        0.323,
        0.082,
        steel,
        "x",
        8,
        "paint",
      );
    drum(c, s * 0.506, 0.462, 0.446, 0.347, 0.143, deep, "y", 10, "paint");
    block(
      c,
      s * 1.318,
      0.156,
      -0.857,
      0.081,
      0.141,
      0.975,
      white,
      0,
      [-0.218],
      "paint",
    );
    block(
      c,
      s * 1.321,
      0.084,
      0.743,
      0.064,
      0.298,
      0.924,
      deep,
      0,
      [],
      "paint",
    );
    block(
      c,
      s * 0.723,
      0.452,
      -0.535,
      0.425,
      0.124,
      0.364,
      deep,
      0,
      [],
      "paint",
    );
    block(
      d,
      s * 1.227,
      1.101,
      -3.301,
      0.279,
      0.159,
      0.112,
      cream,
      0,
      [],
      "paint",
    );
    drum(d, s * 0.59, 1.549, 2.526, 0.382, 0.093, seal, "y", 10, "paint");
    block(
      d,
      s * 0.724,
      1.299,
      -2.615,
      0.61,
      0.083,
      0.723,
      deep,
      0,
      [-0.28],
      "paint",
    );
  }
}
export async function orca() {
  const g = stage("orcaHull");
  base(g);
  tread(g);
  crown(g);
  distant(g);
  commandDeck(g, "commandDeck", orange);
  await writeModel(g, "orca", { distance: 0.3, ao: 48 });
}

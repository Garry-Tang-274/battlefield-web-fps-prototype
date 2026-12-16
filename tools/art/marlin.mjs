// Marlin. Narrow wave-piercing bows extend well beyond the bridge deck.
// Recessed road wheels retract inside each float as the submerged wings open.
import {
  stage,
  block,
  side,
  profile,
  loft,
  drum,
  ring,
  cord,
  link,
  both,
  pi,
  tau,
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
  red,
  grab,
  louvre,
  cornerLamp,
} from "./transport.mjs";
import { commandDeck } from "./command.mjs";

const ice = 0xdce4d9,
  foam = 0xafd2c7,
  aquamarine = 0x388d89,
  slate = 0x42505a,
  brass = 0x996c47,
  fjord = 0x224b5c,
  vivid = 0xf06826,
  beacon = 0x50ebdc,
  blue = 0x488a95;

// Stations run from bow to stern, describing half beam, half depth and the
// centre of each waterline. Superegg sections make a clean knuckle at the chine.
const offsets = [
  [-3.692, 0.012, 0.023, 1.049],
  [-3.63, 0.071, 0.121, 0.989],
  [-3.454, 0.174, 0.222, 0.923],
  [-3.006, 0.372, 0.342, 0.819],
  [-2.153, 0.493, 0.407, 0.721],
  [-1.232, 0.536, 0.452, 0.681],
  [0.144, 0.568, 0.462, 0.696],
  [1.375, 0.545, 0.493, 0.739],
  [2.462, 0.517, 0.451, 0.806],
  [2.961, 0.478, 0.386, 0.784],
  [3.091, 0.412, 0.333, 0.754],
  [3.104, 0.012, 0.016, 0.749],
];
const bow = (z) => 1.172 + 0.046 * Math.max(-z, 0);
function float(g, s) {
  const ribs = offsets.map(([z, r, h, y]) => [z, r, h, s * bow(z), -y, 0.56]);
  loft(g, ribs, fjord, "paint", 24, null, [pi / 2]);
  loft(
    g,
    offsets
      .slice(0, -1)
      .map(([z, r, h, y]) => [
        z,
        r * 1.004,
        h * 0.463,
        s * bow(z),
        -(y + h * 0.627),
        0.36,
      ]),
    aquamarine,
    "paint",
    22,
    null,
    [pi / 2],
  );
  loft(
    g,
    offsets
      .slice(0, -1)
      .map(([z, r, h, y]) => [
        z,
        r * 0.904,
        h * 0.104,
        s * bow(z),
        -(y + h * 1.066),
        0.31,
      ]),
    ice,
    "paint",
    20,
    null,
    [pi / 2],
  );
  cord(
    g,
    offsets
      .slice(1, -1)
      .map(([z, r, h, y]) => [s * (bow(z) + r), y + 0.152 * h, z]),
    0.051,
    ink,
    "rubber",
    7,
    24,
  );
  cord(
    g,
    offsets
      .slice(1, -1)
      .map(([z, r, h, y]) => [s * (bow(z) + r * 0.927), y + 0.645 * h, z]),
    0.021,
    cream,
    "alloy",
    6,
    24,
  );
  for (const v of both) {
    const strip = offsets
      .slice(3, 9)
      .map(([z, r, h, y]) => [s * bow(z) + v * r * 0.523, y + h * 1.166, z]);
    cord(g, strip, 0.029, seal, "rubber", 7, 16);
    const rail = [
      [s * 1.531, 1.165, -2.625],
      [s * 1.595, 1.351, -2.211],
      [s * 1.62, 1.321, -1.086],
      [s * 1.62, 1.491, 1.791],
      [s * 1.559, 1.262, 2.176],
    ];
    if (v < 0) {
      cord(g, rail, 0.026, metal, "alloy", 7, 18);
      for (let i = 0; i < 4; i++) {
        const z = -1.997 + i * 1.256;
        const x = 1.616 * s;
        link(
          g,
          [x, 1.049, z],
          [x, 1.333 + Math.max(0, z + 1) * 0.056, z],
          0.022,
          metal,
        );
        drum(
          g,
          x,
          1.127 + Math.max(0, z) * 0.071,
          z,
          0.053,
          0.092,
          seal,
          "y",
          9,
        );
      }
    }
  }
  // Flush hatches and lifting eyes at the tips of both bows.
  block(g, 1.291 * s, 1.216, -2.5, 0.427, 0.056, 0.648, seal, 0.017, [
    0.027,
    -s * 0.046,
  ]);
  block(
    g,
    1.291 * s,
    1.248,
    -2.5,
    0.368,
    0.034,
    0.614,
    foam,
    0.009,
    [0.027, -s * 0.046],
    "paint",
  );
  for (let k = 0; k < 4; k++)
    block(
      g,
      1.29 * s,
      1.267,
      -2.69 + 0.098 * k,
      0.289,
      0.023,
      0.036,
      k === 0 ? vivid : steel,
      0,
      [0.027, -s * 0.046],
    );
  const stem = stage("", g, 1.336 * s, 1.223, -3.371, [-0.124]);
  block(stem, 0, -0.082, -0.029, 0.246, 0.077, 0.175, steel, 0.012);
  cornerLamp(stem, 0, 0, -0.073);
  block(g, 1.734 * s, 0.918, 0.084, 0.067, 0.178, 0.811, fjord, 0.018);
  ring(g, s * 1.312, 1.222, -3.015, 0.095, 0.022, brass, "x", 18);
  // Marine exhaust rings face aft, making foil deployment readable in chase.
  const hub = stage("", g, s * 1.153, 0.793, 2.708);
  drum(hub, 0, 0, 0.279, 0.431, 0.657, seal, "z", 28);
  drum(hub, 0, 0, 0.622, 0.42, 0.086, metal, "z", 24);
  drum(hub, 0, 0, 0.665, 0.364, 0.037, ink, "z", 24);
  ring(hub, 0, 0, 0.693, 0.32, 0.023, brass, "z", 24);
  ring(hub, 0, 0, 0.701, 0.297, 0.014, beacon, "z", 24, "glint");
  drum(hub, 0, 0, 0.791, 0.054, 0.258, steel, "z", 12, "alloy", 0.137);
  for (let i = 0; i < 9; i++) {
    const spoke = stage("", hub, 0, 0, 0.699, [0, 0, (tau * i) / 9]);
    block(spoke, 0, 0.213, 0, 0.056, 0.195, 0.029, steel, 0, [0, 0.328, 0.178]);
    drum(spoke, 0, 0.388, -0.025, 0.022, 0.033, seal, "z", 6);
  }
  const fin = stage(s < 0 ? "skegL" : "skegR", g, s * 1.599, 0.713, 2.569);
  side(
    fin,
    [
      [-0.466, 0.386],
      [0.064, 0.604],
      [0.844, 0.652],
      [0.986, 0.267],
      [0.823, -0.25],
      [0.116, -0.352],
      [-0.236, -0.199],
    ],
    0,
    0.082,
    fjord,
    0.017,
    "paint",
  );
  side(
    fin,
    [
      [0.16, 0.59],
      [0.792, 0.618],
      [0.876, 0.426],
      [0.454, 0.396],
    ],
    s * 0.05,
    0.028,
    vivid,
    0.006,
  );
  for (const z of [0.171, 0.693])
    drum(fin, s * 0.062, 0, z, 0.091, 0.059, metal, "x", 6);
}
function deck(root) {
  const g = stage("marlinHull", root);
  for (const s of both) float(g, s);
  // A high bridge leaves daylight between the hulls, especially from the bow.
  for (const z of [-1.569, -0.633, 0.453, 1.771, 2.21]) {
    block(g, 0, 0.978, z, 2.482, 0.174, 0.203, steel, 0.034);
    for (const s of both)
      link(
        g,
        [s * 0.442, 1.147, z],
        [s * 1.019, 0.658, z],
        0.089,
        seal,
        "alloy",
        8,
      );
  }
  side(
    g,
    [
      [-2.394, 1.21],
      [-1.419, 1.082],
      [1.78, 1.106],
      [2.294, 1.221],
      [2.235, 1.327],
      [0.38, 1.326],
      [-1.528, 1.251],
    ],
    0,
    2.274,
    ice,
    0.036,
    "paint",
  );
  const spine = [
    [-2.41, 0.067, 0.014, 0, -1.223],
    [-2.27, 0.313, 0.095, 0, -1.267, 0.4],
    [-1.897, 0.625, 0.151, 0, -1.312, 0.48],
    [-1.116, 0.878, 0.217, 0, -1.413, 0.37],
    [-0.116, 0.921, 0.273, 0, -1.49, 0.35],
    [0.891, 0.879, 0.254, 0, -1.461, 0.34],
    [1.82, 0.741, 0.188, 0, -1.41, 0.36],
    [2.176, 0.638, 0.128, 0, -1.366, 0.32],
    [2.207, 0.012, 0.011, 0, -1.359],
  ];
  loft(g, spine, aquamarine, "paint", 24, null, [pi / 2]);
  block(g, 0, 1.435, -1.733, 0.494, 0.045, 0.79, fjord, 0.014, [-0.237]);
  for (const s of both) {
    const line = [
      [s * 0.168, 1.371, -2.175],
      [s * 0.638, 1.543, -1.18],
      [s * 0.717, 1.665, -0.871],
      [s * 0.749, 1.691, -0.16],
      [s * 0.714, 1.659, 0.794],
      [s * 0.558, 1.504, 1.849],
    ];
    cord(g, line, 0.044, ice, "alloy", 8, 21);
    for (let i = 0; i < 7; i++)
      block(
        g,
        1.191 * s,
        1.247,
        -1.466 + 0.181 * i,
        0.374,
        0.014,
        0.126,
        i % 4 === 0 ? vivid : slate,
        0,
        [-0.021, -s * 0.277],
      );
    block(
      g,
      s * 1.222,
      1.332,
      1.917,
      0.593,
      0.152,
      1.416,
      fjord,
      0.052,
      [-0.026],
      "paint",
    );
    for (let i = 0; i < 9; i++)
      block(
        g,
        s * 1.222,
        1.451,
        1.404 + i * 0.118,
        0.473,
        0.085,
        0.079,
        i < 2 ? orange : steel,
        0,
        [0.231],
      );
    grab(g, s * 1.449, 1.472, 1.939, 1.088);
    cornerLamp(g, s * 1.192, 1.263, 2.852, true);
    // Tapered dorsal fins and small wingtip lights.
    const q = stage("", g, s * 0.934, 1.249, 1.491, [0, 0, -s * 0.381]);
    side(
      q,
      [
        [-0.429, 0.083],
        [0.265, 0.934],
        [0.585, 1.102],
        [0.769, 1.108],
        [0.558, 0.328],
        [0.721, 0.076],
      ],
      0,
      0.094,
      ice,
      0.01,
      "paint",
    );
    side(
      q,
      [
        [0.005, 0.599],
        [0.641, 0.701],
        [0.657, 0.84],
        [0.098, 0.734],
      ],
      0.054 * s,
      0.022,
      vivid,
      0.004,
    );
    block(
      q,
      0,
      1.11,
      0.649,
      0.104,
      0.052,
      0.297,
      s > 0 ? beacon : red,
      0.013,
      [],
      "glint",
    );
    link(g, [s * 0.71, 1.467, 1.876], [s * 1.017, 1.823, 1.979], 0.034, steel);
    louvre(g, s * 0.286, 1.371, 2.225, 0.481, 0.203, 0.088, 3);
    block(g, s * 0.614, 1.167, 2.238, 0.108, 0.152, 0.163, orange, 0.022);
  }
  // Open transom and boarding rungs.
  for (const s of both)
    cord(
      g,
      [
        [0.297 * s, 1.373, 1.879],
        [0.297 * s, 1.454, 2.461],
        [0.297 * s, 1.241, 2.718],
        [0.297 * s, 0.478, 2.718],
      ],
      0.025,
      metal,
    );
  for (const y of [0.529, 0.793, 1.056])
    block(g, 0, y, 2.739, 0.626, 0.062, 0.146, steel, 0.016);
  // Glass observation bubble and its slim structural ribs.
  loft(
    g,
    [
      [-1.776, 0.081, 0.013, 0, -1.446],
      [-1.527, 0.459, 0.071, 0, -1.494, 0.5],
      [-1.061, 0.621, 0.232, 0, -1.672, 0.65],
      [-0.481, 0.726, 0.342, 0, -1.763, 0.57],
      [0.002, 0.719, 0.382, 0, -1.813, 0.53],
      [0.348, 0.649, 0.361, 0, -1.796, 0.57],
      [0.563, 0.478, 0.224, 0, -1.804, 0.44],
      [0.591, 0.012, 0.012, 0, -1.765],
    ],
    blue,
    "visor",
    30,
    null,
    [pi / 2],
  );
  for (const s of both) {
    const rail = [
      [s * 0.311, 1.43, -1.721],
      [s * 0.437, 1.853, -0.95],
      [s * 0.526, 2.072, -0.456],
      [s * 0.544, 2.141, 0.035],
      [s * 0.539, 2.109, 0.351],
      [s * 0.627, 1.607, 0.683],
    ];
    cord(g, rail, 0.046, ink, "alloy", 8, 16);
    cord(
      g,
      rail.map(([x, y, z]) => [x, y + 0.017, z]),
      0.033,
      cream,
      "alloy",
      8,
      16,
    );
    block(g, s * 0.745, 1.724, -0.237, 0.083, 0.084, 0.269, seal, 0.022);
    drum(g, s * 0.789, 1.723, -0.214, 0.026, 0.018, metal, "x", 12);
    link(
      g,
      [s * 0.623, 1.66, -0.874],
      [s * 0.883, 1.805, -0.704],
      0.026,
      steel,
    );
    block(
      g,
      s * 0.912,
      1.837,
      -0.677,
      0.233,
      0.124,
      0.128,
      ice,
      0.031,
      [0, -s * 0.37],
      "paint",
    );
    block(
      g,
      s * 0.906,
      1.832,
      -0.605,
      0.181,
      0.081,
      0.021,
      glass,
      0.009,
      [0, -s * 0.37],
      "visor",
    );
  }
  block(
    g,
    0,
    2.189,
    0.051,
    0.888,
    0.094,
    0.436,
    fjord,
    0.04,
    [-0.039],
    "paint",
  );
  for (let i = -2; i <= 2; i++)
    block(
      g,
      i * 0.153,
      2.232,
      0.077,
      0.103,
      0.038,
      0.262,
      i === 0 ? vivid : ice,
      0.009,
      [-0.043],
    );
}

function nacelle(root) {
  // The gimballed resonator is above the transom, free to scan across either
  // ama. Its centreline stays clear of the raised cockpit fairing.
  const heel = stage("carousel", root, 0, 1.619, 1.048);
  drum(heel, 0, 0.114, 0, 0.45, 0.303, seal, "y", 24, "alloy", 0.481);
  drum(heel, 0, 0.265, 0, 0.484, 0.097, metal, "y", 22);
  drum(heel, 0, 0.357, 0, 0.408, 0.109, fjord, "y", 22, "paint");
  ring(heel, 0, 0.398, 0, 0.437, 0.024, vivid, "y", 20);
  for (const s of both) {
    block(
      heel,
      0.334 * s,
      0.61,
      0,
      0.172,
      0.527,
      0.51,
      ice,
      0.058,
      [-0.144],
      "paint",
    );
    drum(heel, 0.355 * s, 0.875, 0, 0.195, 0.269, steel, "x", 16);
    drum(heel, 0.503 * s, 0.875, 0, 0.107, 0.039, brass, "x", 8);
    drum(heel, 0.517 * s, 0.875, 0, 0.06, 0.048, metal, "x", 6);
  }
  const q = stage("sonar", root, 0, 2.494, 1.048);
  block(q, 0, 0, 0.127, 0.513, 0.441, 0.89, fjord, 0.073, [], "paint");
  for (const s of both) {
    block(q, 0, 0.203 * s, 0.096, 0.406, 0.097, 0.754, ice, 0.035, [], "paint");
    for (let i = 0; i < 4; i++)
      block(q, 0, s * 0.261, -0.113 + i * 0.103, 0.325, 0.032, 0.068, steel);
  }
  drum(q, 0, 0, -0.326, 0.217, 0.298, ink, "z", 20);
  for (let i = 0; i < 3; i++) {
    ring(q, 0, 0, -0.428 - i * 0.096, 0.227 - i * 0.016, 0.03, metal, "z", 22);
    drum(
      q,
      0,
      0,
      -0.427 - i * 0.096,
      0.178 - i * 0.014,
      0.092,
      beacon,
      "z",
      22,
      "glint",
    );
  }
  drum(q, 0, 0, -0.678, 0.125, 0.042, glass, "z", 16, "visor");
  ring(q, 0, 0, -0.705, 0.102, 0.014, beacon, "z", 18, "glint");
  louvre(q, 0, 0, 0.58, 0.359, 0.28, 0.069, 5);
}

function landing(root) {
  // A single tyre, cloned at all four pivots. Its 360 mm rolling radius
  // defines the parked stance; the wing and gear carry different linkages.
  const g = stage("beachWheel", root, 4.7, 0.36);
  drum(g, 0, 0, 0, 0.347, 0.291, seal, "x", 28, "rubber");
  for (let k = 0; k < 24; k++) {
    const rib = stage("", g, 0, 0, 0, [(tau * k) / 24]);
    block(rib, 0, 0.338, 0, 0.282, 0.044, 0.048, ink, 0, [0, 0.112], "rubber");
  }
  for (const s of both) {
    drum(g, 0.152 * s, 0, 0, 0.244, 0.042, steel, "x", 24);
    ring(g, 0.164 * s, 0, 0, 0.23, 0.014, metal, "x", 22);
    drum(g, 0.172 * s, 0, 0, 0.151, 0.075, seal, "x", 16);
    for (let i = 0; i < 8; i++) {
      const p = stage("", g, s * 0.184, 0, 0, [(i * tau) / 8]);
      block(p, 0, 0.146, 0, 0.037, 0.119, 0.042, metal);
    }
    drum(g, 0.209 * s, 0, 0, 0.084, 0.039, brass, "x", 8);
  }
  const v = stage("foilWing", root, 0, 0.51, -5.8);
  for (const s of both) {
    block(v, s * 1.104, -0.443, 0, 0.078, 0.957, 0.295, metal, 0.013, [
      0.228,
      0,
      s * 0.208,
    ]);
    link(v, [s * 1.24, 0, 0.267], [s * 1.204, -0.87, -0.084], 0.035, steel);
  }
  profile(
    v,
    [
      [-1.596, -0.846],
      [-0.337, -1.047],
      [0.337, -1.047],
      [1.596, -0.846],
      [1.64, -0.919],
      [0.319, -1.131],
      [-0.319, -1.131],
      [-1.64, -0.919],
    ],
    0,
    0.496,
    slate,
    0.021,
    "paint",
  );
  for (const d of both)
    block(v, d * 1.531, -0.923, 0, 0.081, 0.113, 0.509, vivid);
}

function proxy(root) {
  const g = stage("distant_marlin", root);
  block(g, 0, 1.163, 0, 2.43, 0.26, 4.119, ice, 0, [], "paint");
  block(g, 0, 1.439, 0, 1.73, 0.411, 3.269, aquamarine, 0, [], "paint");
  block(g, 0, 1.823, -0.352, 1.443, 0.56, 1.507, glass);
  block(g, 0, 2.018, 1.068, 0.807, 0.778, 0.635, ice, 0, [], "paint");
  block(g, 0, 2.465, 0.862, 0.518, 0.448, 1.022, fjord);
  for (const s of both) {
    loft(
      g,
      offsets
        .filter((_, i) => i % 2 === 0 || i === 11)
        .map(([z, r, h, y]) => [z, r, h * 1.141, s * bow(z), -y, 0.42]),
      fjord,
      "paint",
      8,
      null,
      [pi / 2],
    );
    drum(g, s * 1.142, 0.788, 3.079, 0.441, 0.671, steel, "z", 10);
    block(
      g,
      s * 1.108,
      1.747,
      1.885,
      0.096,
      1.129,
      0.381,
      ice,
      0,
      [0.457, 0, -0.312 * s],
      "paint",
    );
    for (const v of both)
      drum(g, 1.362 * s, 0.358, v * 1.682, 0.356, 0.331, ink, "x", 8);
  }
}

export async function marlin() {
  const root = stage();
  deck(root);
  nacelle(root);
  landing(root);
  commandDeck(root, "commandDeck", aquamarine, "marlin");
  proxy(root);
  await writeModel(root, "marlin", { distance: 0.344, ao: 48 });
}

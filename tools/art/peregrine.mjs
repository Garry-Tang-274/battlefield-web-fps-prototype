// PG·12 Peregrine. A gull-like double crescent, a ceramic beak and navy
// chevrons edged with gold. The feather tabs and tail tips animate in flight.
import {
  stage,
  block,
  side,
  profile,
  ring,
  link,
  drum,
  cord,
  loft,
  orb,
  writeModel,
  pi,
  tau,
  both,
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
  louvre,
} from "./transport.mjs";
import { crew } from "./kite.mjs";

const navy = 0x23374d,
  lake = 0x406687,
  shell = 0xb3c2c4,
  stone = 0x859498,
  gold = 0xffb139,
  slate = 0x404c58,
  white = 0xeee5c7,
  ice = 0x85dddd;

const body = [
  [-5.8, 0.02, 0.021, 0, -1.33],
  [-5.611, 0.132, 0.116, 0, -1.342],
  [-5.24, 0.246, 0.197, 0, -1.365, 0.93],
  [-4.62, 0.368, 0.312, 0, -1.392, 0.86],
  [-4.08, 0.46, 0.408, 0, -1.417, 0.74],
  [-3.34, 0.591, 0.473, 0, -1.437, 0.703],
  [-2.711, 0.665, 0.507, 0, -1.478, 0.66],
  [-2.113, 0.735, 0.563, 0, -1.503, 0.614],
  [-1.208, 0.807, 0.651, 0, -1.569, 0.65],
  [-0.7, 0.913, 0.694, 0, -1.633, 0.621],
  [0.377, 1.027, 0.693, 0, -1.593, 0.628],
  [1.294, 1.124, 0.644, 0, -1.522, 0.701],
  [2.467, 1.068, 0.563, 0, -1.484, 0.708],
  [3.553, 0.827, 0.461, 0, -1.476, 0.643],
  [4.182, 0.612, 0.381, 0, -1.513, 0.78],
  [4.606, 0.334, 0.216, 0, -1.541, 0.673],
  [4.993, 0.098, 0.086, 0, -1.628, 0.715],
  [5.134, 0.011, 0.016, 0, -1.655],
];
const canopy = [
  [-4.452, 0.053, 0.049, 0, -1.705],
  [-4.082, 0.26, 0.178, 0, -1.83],
  [-3.781, 0.38, 0.289, 0, -1.94],
  [-3.329, 0.478, 0.411, 0, -2.061],
  [-2.839, 0.519, 0.47, 0, -2.15],
  [-2.291, 0.521, 0.476, 0, -2.17],
  [-1.722, 0.434, 0.401, 0, -2.178],
  [-1.092, 0.312, 0.298, 0, -2.114],
  [-0.692, 0.146, 0.227, 0, -2.062],
];
const spine = [
  [-2.113, 0.309, 0.336, 0, -2.143, 0.87],
  [-1.762, 0.45, 0.417, 0, -2.166, 0.837],
  [-1.241, 0.553, 0.463, 0, -2.051, 0.819],
  [0.1, 0.572, 0.418, 0, -1.982, 0.72],
  [1.278, 0.482, 0.293, 0, -1.942, 0.682],
  [2.628, 0.277, 0.179, 0, -1.876, 0.737],
  [3.471, 0.081, 0.116, 0, -1.763, 0.69],
];
const nacelle = [
  [-1.294, 0.356, 0.325, 0.965, -1.394, 0.538],
  [-0.623, 0.458, 0.487, 1.043, -1.42, 0.605],
  [0.363, 0.568, 0.571, 1.061, -1.462, 0.718],
  [1.599, 0.64, 0.619, 1.053, -1.544, 0.86],
  [2.328, 0.609, 0.599, 1.047, -1.53, 0.861],
  [3.396, 0.53, 0.53, 1.011, -1.487, 0.934],
  [3.776, 0.486, 0.486, 0.996, -1.466],
];
const dorsal = [
  [-2.436, 1.537],
  [-0.369, 2.003],
  [1.272, 2.048],
  [2.031, 1.87],
  [1.827, 1.443],
  [-0.733, 1.229],
];
const primary = [
  [0.522, -2.966],
  [0.935, -2.515],
  [2.031, -0.994],
  [4.919, 1.325],
  [5.727, 1.76],
  [5.875, 1.976],
  [5.867, 2.889],
  [5.632, 3.215],
  [5.224, 3.196],
  [5.099, 2.551],
  [1.832, 2.551],
  [1.498, 3.747],
  [0.501, 3.906],
];
const secondary = [
  [1.801, 0.006],
  [5.139, 0.006],
  [5.226, 0.717],
  [4.412, 0.674],
  [3.788, 0.698],
  [3.577, 0.895],
  [2.018, 0.985],
  [1.778, 0.911],
];
const tail = [
  [1.832, -0.002],
  [2.54, 0.383],
  [4.053, 1.75],
  [4.769, 1.825],
  [4.901, 1.626],
  [4.716, 0.264],
  [4.156, 0.043],
];
const rudder = [
  [0.007, 1.619],
  [0.303, 1.611],
  [0.523, 0.569],
  [0.367, 0.297],
  [-0.151, 0.28],
];
// A thin planform holds the livery just above the upper wing surface.
function panel(g, s, path, y, d, c, b = 0, mat = "alloy") {
  const p = stage("", g, 0, y, 0, [pi / 2]);
  profile(
    p,
    path.map(([x, z]) => [s * x, z]),
    0,
    d,
    c,
    b,
    mat,
  );
}
// Push the upper skin down between the cockpit sills, leaving the seat,
// hand controls and instrument hood visible beneath the bubble.
function seatWell(p, angle, row, [z, w]) {
  if (z < -4.14 || z > -1.65 || p.z > -1.764) return;
  const inset = Math.min(0.496, 0.912 * w) - Math.abs(p.x);
  p.z -= Math.max(0, Math.min(1, inset / 0.053)) * (p.z + 1.764);
}
function fuselage(g) {
  loft(g, body.slice(0, 4), navy, "alloy", 30, null, [pi / 2]);
  loft(g, body.slice(3), shell, "paint", 42, seatWell, [pi / 2]);
  loft(g, spine, navy, "paint", 24, null, [pi / 2]);
  loft(
    g,
    [
      [-4.714, 0.351, 0.299, 0, -1.391, 0.86],
      [-4.612, 0.376, 0.321, 0, -1.393, 0.86],
    ],
    gold,
    "alloy",
    30,
    null,
    [pi / 2],
  );
  const glasswork = stage("bubble", g);
  loft(glasswork, canopy, 0x496f81, "visor", 36, null, [pi / 2]);
  // A deep, dark tub keeps the outside finish off the instrument consoles.
  loft(
    g,
    canopy
      .slice(0, -1)
      .map(([z, w, , , y]) => [
        z,
        w + 0.018,
        (-y - 1.613) / 2,
        0,
        (y - 1.611) / 2 + 0.007,
        0.277,
      ]),
    slate,
    "alloy",
    36,
    seatWell,
    [pi / 2],
  );
  block(g, 0, 2.028, -2.203, 0.784, 0.242, 0.572, seal, 0.086, [0.194]);
  block(g, 0, 1.771, -2.799, 0.827, 0.054, 1.271, ink, 0.016);
  block(g, 0, 1.952, -3.39, 0.715, 0.198, 0.169, slate, 0.047);
  block(g, 0, 2.073, -3.32, 0.429, 0.088, 0.195, seal, 0.031);
  block(g, 0, 2.131, -3.33, 0.217, 0.038, 0.072, glass, 0.014, [], "visor");
  crew(g, false, 2.32, -2.69);
  // Coaming and lock plates curve over the glazing rather than a box frame.
  for (const s of both) {
    cord(
      g,
      canopy.slice(0, -1).map(([z, w, h, _, y]) => [s * w, -y - 0.025, z]),
      0.038,
      navy,
    );
    cord(
      g,
      canopy
        .slice(0, -2)
        .map(([z, w, h, _, y]) => [s * (w + 0.035), -y - 0.045, z]),
      0.01,
      metal,
    );
    cord(
      g,
      [
        [-4.246, 0.334, 1.593],
        [-4.094, 0.413, 1.62],
        [-3.425, 0.565, 1.645],
        [-2.756, 0.658, 1.722],
        [-2.002, 0.748, 1.749],
        [-1.456, 0.785, 1.804],
        [-1.353, 0.738, 1.805],
      ].map(([z, x, y]) => [x * s, y, z]),
      0.038,
      lake,
    );
    side(
      g,
      [
        [-3.256, 1.624],
        [-2.632, 1.653],
        [-2.272, 1.575],
        [-2.256, 1.317],
        [-3.072, 1.327],
      ],
      s * 0.641,
      0.079,
      navy,
      0.016,
    );
    side(
      g,
      [
        [-3.156, 1.562],
        [-2.793, 1.565],
        [-2.962, 1.372],
      ],
      s * 0.685,
      0.034,
      gold,
      0.003,
    );
    side(
      g,
      [
        [-3.09, 1.536],
        [-2.851, 1.534],
        [-2.965, 1.419],
      ],
      s * 0.707,
      0.021,
      ink,
      0.003,
    );
    block(g, s * 0.706, 1.404, -2.426, 0.037, 0.056, 0.273, cream);
    for (let k = 0; k < 7; k++) {
      const x = 0.466 + k * 0.013;
      drum(
        g,
        s * x,
        1.955 + 0.016 * k,
        -3.391 + k * 0.122,
        0.012,
        0.015,
        metal,
        "x",
        7,
      );
    }
    for (let i = 0; i < 8; i++)
      drum(
        g,
        s * (0.613 + 0.021 * i),
        1.245 + 0.023 * i,
        -3.012 + 0.174 * i,
        0.016,
        0.025,
        steel,
        "x",
        7,
      );
    block(g, s * 0.175, 2.415, -0.598, 0.093, 0.033, 1.076, stone, 0.008, [
      0.085,
    ]);
    for (let i = 0; i < 7; i++)
      block(
        g,
        s * 0.311,
        2.385 - i * 0.015,
        0.097 + i * 0.088,
        0.206,
        0.036,
        0.035,
        seal,
        0,
        [0.244],
      );
    for (let i = 0; i < 3; i++) {
      block(
        g,
        s * 0.087,
        2.398 - 0.012 * i,
        0.263 + 0.084 * i,
        0.125,
        0.023,
        0.053,
        i === 2 ? gold : cream,
        0,
        [0.126],
      );
      link(
        g,
        [0.927 * s, 1.069, 2.917 + i * 0.104],
        [0.652 * s, 1.107, 2.836 + i * 0.104],
        0.029,
        metal,
      );
    }
  }
  for (const i of [3, 6]) {
    const [z, w, h, _, y] = canopy[i];
    const hoop = Array.from({ length: 17 }, (_, k) => [
      w * Math.cos((k * pi) / 16),
      -y + h * Math.sin((k * pi) / 16),
      z + Math.sin((k * pi) / 16) * (i === 3 ? 0.094 : -0.052),
    ]);
    cord(g, hoop, i === 3 ? 0.022 : 0.037, slate);
  }
  block(g, 0, 2.399, 0.15, 0.131, 0.052, 0.357, ink, 0.025, [0.093]);
  orb(g, 0, 2.438, 0.095, 0.053, 0.051, 0.089, red, "glint", 13);
  block(g, 0, 1.041, -2.086, 0.52, 0.164, 2.35, stone, 0.076, [0.023], "paint");
  louvre(g, 0, 1.447, 4.681, 0.286, 0.16, 0.024, 4);
}
function engine(g, s) {
  const rows = nacelle.map(([z, w, h, x, y, e]) => [z, w, h, x * s, y, e]);
  loft(g, rows, stone, "paint", 28, null, [pi / 2]);
  side(g, dorsal, 0.818 * s, 0.342, lake, 0.038, "paint");
  // Recessed faceted intakes set off the narrow waist below the wings.
  const lip = stage("", g, s * 1.001, 1.388, -1.331, [-0.079, 0.125 * s]);
  block(lip, 0, 0, 0.083, 0.807, 0.761, 0.491, slate, 0.143);
  block(lip, 0, 0, -0.147, 0.79, 0.749, 0.158, metal, 0.069);
  block(lip, 0, 0, -0.225, 0.721, 0.684, 0.076, ink, 0.035);
  block(lip, 0, 0, -0.267, 0.604, 0.581, 0.033, 0x060a0c, 0.015);
  for (const d of both) {
    block(lip, 0.257 * d, 0, -0.295, 0.052, 0.587, 0.094, seal, 0, [
      0,
      0,
      0.169 * s,
    ]);
    for (let k = 0; k < 9; k++)
      drum(
        lip,
        0.356 * d,
        0.271 - k * 0.068,
        -0.269,
        0.01,
        0.015,
        metal,
        "z",
        7,
      );
  }
  for (let k = 0; k < 11; k++)
    block(lip, 0, 0.233 - k * 0.046, -0.286, 0.516, 0.013, 0.016, 0x242932, 0, [
      0.248,
    ]);
  block(lip, 0, -0.367, -0.125, 0.643, 0.04, 0.24, gold, 0.012);
  const v = stage("", g, s * 1.037, 2.121, 1.501);
  block(v, 0, 0, 0, 0.371, 0.068, 0.814, seal, 0.026);
  for (let i = 0; i < 9; i++)
    block(v, 0, 0.038, -0.337 + i * 0.083, 0.324, 0.037, 0.047, steel, 0, [
      0.31,
    ]);
  orb(g, s * 0.996, 1.466, 3.736, 0.468, 0.468, 0.477, seal, "alloy", 22);
  const ex = stage(s < 0 ? "ventL" : "ventR", g, s * 0.996, 1.466, 3.736);
  drum(ex, 0, 0, 0.198, 0.472, 0.455, slate, "z", 28, "alloy", 0.491);
  for (const [z, r, c] of [
    [0.051, 0.498, metal],
    [0.159, 0.485, steel],
    [0.356, 0.464, seal],
    [0.526, 0.432, metal],
  ])
    ring(ex, 0, 0, z, r, 0.023, c, "z", 31);
  for (let i = 0; i < 18; i++) {
    const p = stage("", ex, 0, 0, 0, [0, 0, (tau * i) / 18]);
    block(
      p,
      0,
      0.451,
      0.367,
      0.149,
      0.059,
      0.437,
      i % 2 ? steel : slate,
      0.013,
      [0.206],
    );
    block(p, 0, 0.457, 0.413, 0.064, 0.063, 0.266, i % 3 ? metal : slate, 0, [
      0.203,
    ]);
    drum(p, 0, 0.505, 0.201, 0.022, 0.029, seal, "y", 7);
  }
  drum(ex, 0, 0, 0.469, 0.427, 0.108, ink, "z", 24);
  ring(ex, 0, 0, 0.541, 0.32, 0.035, slate, "z", 24);
  ring(ex, 0, 0, 0.536, 0.159, 0.019, steel, "z", 20);
  drum(ex, 0, 0, 0.533, 0.106, 0.139, slate, "z", 14, "alloy", 0.139);
  for (let k = 0; k < 14; k++) {
    const f = stage("", ex, 0, 0, 0, [0, 0, (k * tau) / 14]);
    block(f, 0, 0.243, 0.536, 0.047, 0.163, 0.033, seal, 0, [0, 0, 0.313]);
  }
}
function wing(g, s) {
  const y = 1.574;
  panel(g, s, primary, y, 0.202, slate, 0.042, "paint");
  panel(
    g,
    s,
    [
      [0.568, -2.516],
      [1.998, -0.961],
      [4.879, 1.363],
      [5.61, 1.814],
      [5.686, 2.383],
      [5.103, 2.482],
      [1.938, 2.423],
      [1.62, 3.221],
      [0.559, 3.437],
    ],
    y + 0.095,
    0.056,
    shell,
    0.02,
    "paint",
  );
  panel(
    g,
    s,
    [
      [0.73, -2.74],
      [1.114, -2.361],
      [2.481, -0.644],
      [4.895, 1.264],
      [5.796, 1.782],
      [5.812, 2.074],
      [4.747, 1.609],
      [2.027, -0.282],
      [1.798, -0.274],
      [0.677, -1.662],
    ],
    y + 0.126,
    0.046,
    navy,
    0.012,
    "paint",
  );
  panel(
    g,
    s,
    [
      [1.619, -1.619],
      [1.94, -1.164],
      [2.269, -0.807],
      [4.91, 1.31],
      [5.751, 1.799],
      [5.716, 1.928],
      [4.988, 1.6],
      [2.083, -0.634],
    ],
    y + 0.157,
    0.017,
    gold,
  );
  panel(
    g,
    s,
    [
      [1.112, -1.708],
      [2.319, -0.423],
      [4.246, 1.025],
      [5.437, 2.303],
      [5.28, 2.437],
      [4.657, 2.437],
      [3.588, 1.331],
      [2.694, 1.157],
      [1.738, 0.57],
    ],
    y + 0.127,
    0.044,
    lake,
    0.011,
    "paint",
  );
  panel(
    g,
    s,
    [
      [1.396, -0.787],
      [2.314, 0.19],
      [4.584, 1.745],
      [3.369, 1.234],
      [1.992, 0.867],
    ],
    y + 0.152,
    0.014,
    white,
  );
  panel(
    g,
    s,
    [
      [5.139, 1.53],
      [5.844, 1.887],
      [5.845, 2.881],
      [5.605, 3.172],
      [5.255, 3.171],
      [5.239, 2.739],
    ],
    y + 0.159,
    0.019,
    navy,
  );
  // A split fan of fine feathers and two white finger stripes mark the tips.
  for (let k = 0; k < 3; k++) {
    const u = 4.3 + k * 0.11;
    panel(
      g,
      s,
      [
        [u, 2.403],
        [u + 0.02, 2.129],
        [u + 0.239, 2.403],
      ],
      y + 0.15,
      0.021,
      k === 2 ? gold : navy,
    );
    block(
      g,
      s * (5.355 + 0.089 * k),
      1.752,
      2.646,
      0.049,
      0.016,
      0.681,
      k === 2 ? gold : white,
      0,
      [0, -s * 0.229],
    );
  }
  panel(
    g,
    s,
    [
      [5.706, 2.233],
      [5.837, 2.133],
      [5.825, 2.749],
      [5.735, 2.919],
    ],
    y + 0.036,
    0.24,
    gold,
    0.019,
  );
  const tip = stage("", g, s * 5.761, 1.573, 2.429, [0, 0, s * 0.068]);
  side(
    tip,
    [
      [-0.492, 0],
      [-0.162, 0.165],
      [0.449, 0.417],
      [0.737, 0.39],
      [0.679, -0.042],
      [-0.098, -0.083],
    ],
    0,
    0.097,
    navy,
    0.019,
  );
  side(
    tip,
    [
      [0.154, 0.273],
      [0.441, 0.401],
      [0.726, 0.382],
      [0.716, 0.26],
    ],
    0,
    0.111,
    gold,
    0.006,
  );
  orb(
    tip,
    0,
    0.122,
    -0.233,
    0.089,
    0.077,
    0.113,
    s < 0 ? 0xff3323 : 0x42ffd3,
    "glint",
    13,
  );
  for (const d of both) {
    // Concentric roundel and a forked feather, not borrowed insignia.
    const pad = stage("", g, s * 3.173, 1.574 + d * 0.161, 1.766);
    drum(pad, 0, 0, 0, 0.453, 0.016, navy, "y", 32);
    ring(pad, 0, d * 0.012, 0, 0.39, 0.016, cream, "y", 32);
    panel(
      pad,
      1,
      [
        [-0.346, 0.052],
        [-0.144, -0.052],
        [0, -0.338],
        [0.146, -0.049],
        [0.339, 0.046],
        [0.102, 0.06],
        [0, 0.29],
        [-0.097, 0.06],
      ],
      d * 0.017,
      0.013,
      cream,
    );
    panel(
      pad,
      1,
      [
        [0, -0.197],
        [0.062, 0.003],
        [0, 0.137],
        [-0.068, 0.003],
      ],
      d * 0.032,
      0.016,
      gold,
    );
  }
  // Thin inspection seams break up the broad surfaces without new batches.
  for (const [x, z, h] of [
    [1.892, -0.387, 2.75],
    [2.296, 0.84, 1.54],
    [3.778, 1.554, 0.813],
    [4.054, 1.754, 0.628],
  ]) {
    block(g, s * x, 1.697, z + h / 2, 0.01, 0.01, h, slate);
    for (let k = 0; k < 9; k++)
      drum(
        g,
        s * (x + 0.033),
        1.701,
        z + (h * (k + 0.35)) / 9,
        0.011,
        0.012,
        steel,
        "y",
        6,
      );
  }
  block(g, s * 3.491, 1.704, 2.409, 3.05, 0.018, 0.024, steel);
  for (let k = 0; k < 4; k++)
    block(
      g,
      s * 2.112,
      1.705,
      1.408 + k * 0.088,
      0.274,
      0.015,
      0.045,
      k === 3 ? orange : navy,
    );
  // The rear panel turns around the span, with its hinge kept in the wing.
  const flap = stage(s < 0 ? "foilL" : "foilR", g, 0, y, 2.604);
  panel(flap, s, secondary, 0, 0.157, stone, 0.021, "paint");
  panel(
    flap,
    s,
    [
      [1.977, 0.826],
      [3.491, 0.756],
      [3.729, 0.581],
      [5.143, 0.618],
      [5.196, 0.698],
      [3.781, 0.674],
      [3.561, 0.874],
      [2.009, 0.962],
    ],
    0.081,
    0.015,
    navy,
  );
  for (const x of [2.088, 3.514, 4.814]) {
    block(flap, s * x, 0.078, 0.161, 0.173, 0.058, 0.183, slate, 0.014);
    drum(g, s * x, y + 0.036, 2.583, 0.09, 0.277, steel, "x", 12);
    block(g, s * x, y + 0.087, 2.452, 0.19, 0.069, 0.248, shell, 0.015);
    drum(g, s * x, y + 0.117, 2.447, 0.019, 0.017, seal, "y", 8);
    block(flap, s * x, -0.045, 0.239, 0.128, 0.158, 0.445, steel, 0.034);
  }
  block(flap, s * 3.739, 0.082, 0.344, 0.015, 0.013, 0.57, seal);
}
function fin(g, s) {
  const base = stage("", g, 1.285 * s, 1.679, 0, [0, 0, -0.513 * s]);
  side(base, tail, 0, 0.159, lake, 0.029, "paint");
  side(
    base,
    [
      [2.418, 0.372],
      [4.091, 1.718],
      [4.766, 1.789],
      [4.853, 1.622],
      [4.701, 0.826],
      [3.732, 0.815],
    ],
    0,
    0.18,
    navy,
    0.012,
    "paint",
  );
  side(
    base,
    [
      [3.787, 1.448],
      [4.113, 1.719],
      [4.766, 1.801],
      [4.874, 1.637],
      [4.855, 1.569],
    ],
    0,
    0.214,
    gold,
    0.005,
  );
  side(
    base,
    [
      [3.536, 1.067],
      [4.085, 1.368],
      [4.565, 1.364],
      [4.182, 1.217],
      [4.365, 1.164],
      [3.989, 1.111],
      [3.73, 0.908],
      [3.866, 1.072],
    ],
    0,
    0.204,
    white,
    0.005,
  );
  side(
    base,
    [
      [3.293, 0.568],
      [4.368, 0.676],
      [4.35, 0.622],
      [3.401, 0.509],
    ],
    0,
    0.19,
    cream,
    0,
  );
  side(
    base,
    [
      [3.497, 0.487],
      [4.426, 0.579],
      [4.404, 0.496],
      [3.703, 0.412],
    ],
    0,
    0.191,
    gold,
    0,
  );
  for (let i = 0; i < 9; i++)
    drum(
      base,
      s * 0.089,
      0.206 + 0.02 * i,
      3.02 + 0.158 * i,
      0.015,
      0.034,
      steel,
      "x",
      7,
    );
  const r = stage(s < 0 ? "rudderL" : "rudderR", base, 0, 0, 4.881);
  side(r, rudder, 0, 0.105, stone, 0.019, "paint");
  side(
    r,
    [
      [0.038, 1.492],
      [0.089, 1.596],
      [0.276, 1.591],
      [0.329, 1.441],
    ],
    0,
    0.119,
    gold,
    0.006,
  );
  for (let k = 0; k < 4; k++)
    block(r, 0, 0.491 + 0.206 * k, 0.096, 0.124, 0.029, 0.184, seal, 0, [
      0.054,
    ]);
  orb(base, 0, 1.778, 4.681, 0.072, 0.069, 0.127, red, "glint", 12);
}
function gear(g, s) {
  const id = s < 0 ? "L" : s > 0 ? "R" : "F";
  const u = s ? 1.025 * s : 0;
  const z = s ? 1.091 : -3.073;
  const y = s ? 1.129 : 1.167;
  const r = s ? 0.301 : 0.226;
  const x = s * 0.137,
    d = s ? 0.107 : -0.071;
  const h = r - y;
  const base = stage("gear" + id, g, u, y, z);
  const wheel = stage("tyre" + id, base, x, h, d);
  drum(wheel, 0, 0, 0, r, r * 0.697, ink, "x", 24);
  for (const a of both) {
    ring(wheel, a * r * 0.249, 0, 0, r * 0.879, r * 0.117, ink, "x", 24);
    drum(wheel, a * r * 0.316, 0, 0, r * 0.627, 0.048, metal, "x", 18);
    drum(wheel, a * r * 0.387, 0, 0, r * 0.544, 0.021, steel, "x", 16);
    drum(wheel, a * r * 0.438, 0, 0, r * 0.158, 0.028, metal, "x", 12);
    for (let i = 0; i < 9; i++) {
      const t = (i * tau) / 9;
      drum(
        wheel,
        a * r * 0.451,
        Math.sin(t) * r * 0.391,
        Math.cos(t) * r * 0.391,
        r * 0.086,
        0.019,
        ink,
        "x",
        6,
      );
    }
  }
  for (const a of both) {
    const off = r * 0.506 * a;
    link(base, [off, -0.145, 0], [x + off, h, d], 0.038, metal);
    link(
      base,
      [off, -0.198, 0],
      [x * 0.366 + off, -0.447, d * 0.42],
      0.051,
      steel,
    );
    link(base, [x + off, h, d], [x + off, h + 0.19, d - 0.053], 0.045, steel);
    block(base, off, -0.252, -0.006, 0.063, 0.077, 0.104, gold);
  }
  link(base, [0, 0.053, -0.045], [x * 0.532, -0.391, d * 0.65], 0.08, steel);
  link(base, [0, -0.122, 0.353], [x * 0.449, -0.385, d * 0.517], 0.049, metal);
  drum(base, 0, -0.165, 0, 0.046, r * 1.264, metal, "x", 11);
  block(base, x * 0.504, -0.284, -0.115, 0.245, 0.318, 0.064, shell, 0.018);
  if (!s) {
    drum(base, 0, -0.285, -0.183, 0.096, 0.106, seal, "z", 16);
    drum(base, 0, -0.285, -0.249, 0.079, 0.04, cream, "z", 16, "glint");
  } else {
    side(
      base,
      [
        [-0.161, -0.172],
        [0.312, -0.138],
        [0.223, -0.494],
        [-0.103, -0.643],
      ],
      s * 0.353,
      0.061,
      stone,
      0.013,
      "paint",
    );
    block(base, s * 0.376, -0.461, 0.083, 0.033, 0.051, 0.266, navy);
    link(base, [0, -0.237, 0], [s * 0.351, -0.231, 0.018], 0.027, metal);
  }
  block(g, u, s ? 0.965 : 1.051, z, 0.617, 0.148, 1.278, slate, 0.071);
}

function deck(root) {
  const g = stage("jetDeck", root, 0, 10);
  const base = -0.326;
  // Swept arch around a broad single bubble, with no overhead beam.
  const arch = [
    [0.967, -0.421, -0.966],
    [0.981, -0.182, -0.902],
    [0.947, 0.092, -0.798],
    [0.799, 0.365, -0.713],
    [0.566, 0.553, -0.656],
    [0.269, 0.666, -0.601],
    [0, 0.692, -0.586],
  ];
  block(g, 0, -0.864, -0.446, 2.284, 0.137, 1.466, ink);
  block(g, 0, -0.72, -1.013, 1.949, 0.483, 0.447, slate, 0.06);
  block(g, 0, base - 0.188, -0.86, 1.489, 0.367, 0.237, seal, 0.061);
  block(g, 0, base - 0.075, -0.938, 1.191, 0.183, 0.425, ink, 0.036);
  block(g, 0, base + 0.022, -1.014, 0.822, 0.049, 0.224, slate, 0.023);
  block(g, 0, base + 0.039, -0.952, 0.301, 0.061, 0.233, seal, 0.029);
  block(
    g,
    0,
    base + 0.07,
    -0.937,
    0.214,
    0.016,
    0.186,
    glass,
    0.007,
    [],
    "visor",
  );
  block(g, 0, base + 0.081, -0.887, 0.174, 0.01, 0.014, ice, 0, [], "glint");
  for (const s of both) {
    cord(
      g,
      arch.map(([x, y, z]) => [x * s, y, z]),
      0.061,
      seal,
      "alloy",
      12,
      24,
    );
    cord(
      g,
      arch.map(([x, y, z]) => [(x + 0.003) * s, y, z + 0.042]),
      0.035,
      navy,
      "alloy",
      10,
      24,
    );
    cord(
      g,
      arch.map(([x, y, z]) => [x * s, y, z + 0.067]),
      0.016,
      steel,
      "alloy",
      9,
      24,
    );
    for (const [x, y, z] of arch.slice(1, 6)) {
      drum(g, x * s, y, z + 0.086, 0.021, 0.016, metal, "z", 10);
      drum(g, x * s, y, z + 0.098, 0.011, 0.011, seal, "z", 6);
    }
    for (let k = 0; k < 3; k++)
      block(
        g,
        s * 0.965,
        -0.141 + k * 0.031,
        -0.831 + k * 0.011,
        0.139,
        0.019,
        0.113,
        k === 0 ? white : gold,
        0.006,
        [0.316, 0, 0.146 * s],
      );
    const frame = stage("", g, s * 0.909, -0.472, -0.61, [
      0,
      -s * 0.138,
      0.128 * s,
    ]);
    block(frame, 0, 0.031, 0, 0.352, 0.197, 1.497, ink, 0.033);
    block(frame, 0, 0.116, 0, 0.269, 0.068, 1.493, slate, 0.024);
    block(frame, 0, 0.147, 0, 0.148, 0.013, 1.371, lake);
    block(frame, 0, -0.236, 0.117, 0.42, 0.413, 1.834, navy, 0.034);
    for (let k = 0; k < 15; k++)
      block(
        frame,
        0,
        0.144,
        k * 0.081 - 0.64,
        0.126,
        0.022,
        0.029,
        k < 5 ? steel : k < 8 ? gold : seal,
      );
    link(
      g,
      [0.679 * s, base - 0.237, -0.716],
      [0.814 * s, base - 0.341, -0.523],
      0.051,
      ink,
    );
    const dial = stage("", g, s * 0.62, base - 0.135, -0.791);
    drum(dial, 0, 0, 0, 0.106, 0.119, slate, "z", 24);
    drum(dial, 0, 0, 0.056, 0.081, 0.009, ink, "z", 28);
    ring(dial, 0, 0, 0.056, 0.09, 0.008, metal, "z", 26);
    drum(dial, 0, 0, 0.075, 0.014, 0.016, steel, "z", 12);
    for (let i = -6; i <= 6; i++) {
      const m = stage("", dial, 0, 0, 0.064, [0, 0, (i * pi) / 8]);
      block(
        m,
        0,
        0.066,
        0,
        0.006,
        i % 2 ? 0.011 : 0.018,
        0.005,
        i > 3 ? gold : cream,
      );
    }
    const edge = stage("", g, s * 0.291, base - 0.014, -0.77);
    for (let i = 0; i < 5; i++) {
      block(edge, s * i * 0.048, 0, 0, 0.036, 0.027, 0.061, seal);
      block(
        edge,
        s * i * 0.048,
        0,
        0.034,
        0.026,
        0.016,
        0.017,
        i > 3 ? red : i > 1 ? orange : metal,
      );
      drum(edge, s * i * 0.048, -0.266, 0.029, 0.019, 0.081, steel, "z", 12);
      block(edge, s * i * 0.048, -0.262, 0.067, 0.006, 0.021, 0.011, cream);
    }
    const handle = stage("", g, s * 0.511, -0.693, -0.518, [0, 0, -s * 0.237]);
    block(handle, 0, 0, 0, 0.139, 0.217, 0.142, ink, 0.046);
    drum(handle, 0, 0.071, 0.073, 0.037, 0.023, metal, "z", 13);
    drum(handle, 0, 0.071, 0.094, 0.032, 0.019, s > 0 ? gold : red, "z", 13);
    for (let i = 0; i < 5; i++)
      block(handle, 0, 0.023 - 0.019 * i, 0.071, 0.092, 0.011, 0.015, seal);
  }
  for (let k = -1; k <= 1; k++) {
    const face = stage("", g, 0.351 * k, base - 0.14, k ? -0.742 : -0.733);
    block(
      face,
      0,
      0,
      0,
      k ? 0.324 : 0.356,
      k ? 0.221 : 0.274,
      0.074,
      slate,
      0.016,
    );
    block(
      face,
      0,
      0,
      0.021,
      k ? 0.304 : 0.326,
      k ? 0.191 : 0.236,
      0.041,
      ink,
      0.013,
    );
    for (const s of both) {
      for (let i = -3; i <= 3; i++)
        block(
          face,
          i * 0.042,
          s * (k ? 0.098 : 0.108),
          0.046,
          0.029,
          0.014,
          0.019,
          i === -1 ? orange : steel,
        );
      for (let i = -2; i <= 2; i++)
        drum(
          face,
          s * 0.151,
          i * 0.036,
          0.044,
          0.009,
          0.016,
          i !== 2 ? metal : gold,
          "z",
          9,
        );
    }
  }
}
function distant(root) {
  const d = stage("distant_peregrine", root);
  const wheels = stage("distant_gear", root);
  drum(wheels, 0, 0.226, -3.144, 0.226, 0.18, ink, "x", 8);
  link(
    wheels,
    [0, 1.154, -3.073],
    [0, 0.226, -3.144],
    0.069,
    metal,
    "alloy",
    6,
  );
  loft(d, body.slice(0, 4), navy, "paint", 11, null, [pi / 2]);
  loft(d, body.slice(3), stone, "paint", 11, null, [pi / 2]);
  loft(d, canopy, glass, "paint", 8, null, [pi / 2]);
  loft(d, spine, navy, "paint", 10, null, [pi / 2]);
  for (const s of both) {
    drum(wheels, s * 1.162, 0.301, 1.198, 0.301, 0.209, ink, "x", 8);
    link(
      wheels,
      [s * 1.025, 1.12, 1.091],
      [s * 1.162, 0.301, 1.198],
      0.087,
      metal,
      "alloy",
      6,
    );
    loft(
      d,
      nacelle.map(([z, w, h, x, y, e]) => [z, w, h, x * s, y, e]),
      slate,
      "paint",
      11,
      null,
      [pi / 2],
    );
    drum(d, 0.996 * s, 1.466, 4.007, 0.428, 0.591, seal, "z", 12, "paint");
    block(
      d,
      s * 1.001,
      1.391,
      -1.343,
      0.751,
      0.667,
      0.428,
      ink,
      0,
      [],
      "paint",
    );
    panel(d, s, primary, 1.566, 0.205, shell, 0, "paint");
    panel(
      d,
      s,
      [
        [1.016, -2.286],
        [5.759, 1.826],
        [5.733, 2.216],
        [4.177, 1.561],
      ],
      1.674,
      0.017,
      navy,
      0,
      "paint",
    );
    panel(
      d,
      s,
      [
        [5.134, 1.589],
        [5.811, 1.912],
        [5.837, 3.094],
        [5.441, 3.044],
      ],
      1.694,
      0.025,
      gold,
      0,
      "paint",
    );
    panel(
      d,
      s,
      secondary.map(([x, z]) => [x, z + 2.584]),
      1.559,
      0.131,
      stone,
      0,
      "paint",
    );
    const v = stage("", d, 1.285 * s, 1.679, 0, [0, 0, -0.513 * s]);
    side(v, tail, 0, 0.15, navy, 0, "paint");
    side(
      v,
      rudder.map(([z, y]) => [z + 4.879, y]),
      0,
      0.129,
      stone,
      0,
      "paint",
    );
    side(
      v,
      [
        [3.809, 1.457],
        [4.113, 1.721],
        [4.766, 1.802],
        [4.84, 1.554],
      ],
      0,
      0.187,
      gold,
      0,
      "paint",
    );
  }
}
export async function peregrine() {
  const g = stage("peregrineHull");
  fuselage(g);
  for (const s of both) {
    engine(g, s);
    wing(g, s);
    fin(g, s);
    gear(g, s);
  }
  gear(g, 0);
  distant(g);
  deck(g);
  await writeModel(g, "peregrine", { distance: 0.243, ao: 48 });
}

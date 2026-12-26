// SQUALL — an amphibious task group's armoured shore battery. The narrow
// prow, split four-cell bridge and paired drop feet define the silhouette.
// All sockets are in chassis metres. The inner displays are baked apart.
import {
  stage,
  block,
  drum,
  link,
  cord,
  ring,
  side,
  profile,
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
  red,
  orange,
  cornerLamp,
  louvre,
  grab,
} from "./transport.mjs";
import { commandDeck } from "./command.mjs";

const lichen = 0x777e68,
  pale = 0x9eab87,
  pine = 0x434f49;
const asphalt = 0x303b3e,
  oxide = 0xa34e30,
  amber = 0xf5b04e;
const prow = [
  [-3.34, 1.06],
  [-3.26, 1.28],
  [-2.71, 1.55],
  [-1.15, 1.66],
  [-0.61, 1.43],
  [2.93, 1.43],
  [3.12, 1.1],
  [3.02, 0.7],
  [2.37, 0.346],
  [-2.34, 0.346],
  [-3.29, 0.797],
];
const belt = [
  [-3.15, 1.05],
  [-2.76, 1.34],
  [-0.98, 1.42],
  [2.67, 1.39],
  [3.01, 1.15],
  [2.43, 0.896],
  [-2.41, 0.896],
];
const canopy = [
  [-3.13, 1.27],
  [-3.03, 1.84],
  [-2.684, 2.316],
  [-2.517, 2.405],
  [-1.342, 2.405],
  [-1.004, 2.267],
  [-0.898, 1.487],
  [-1.55, 1.286],
];
const cellX = [-0.92, 0.92, -0.32, 0.32];

function runningGear(g) {
  // Templates for the same 64-shoe / seven-roller circuit as Bison.
  const t = stage("trackLink", g, -1.166, 0.041, -2.223);
  block(t, 0, 0.016, 0, 0.528, 0.066, 0.155, steel);
  for (const s of both) {
    block(t, s * 0.249, 0.019, 0.015, 0.076, 0.066, 0.083, asphalt);
    block(t, s * 0.124, -0.014, 0, 0.222, 0.05, 0.114, seal, 0, [
      0,
      -s * 0.159,
    ]);
  }
  block(t, 0, -0.02, -0.064, 0.478, 0.038, 0.023, asphalt);
  const hub = stage("roller", g, -1.166, 0.458, -2.223);
  drum(hub, 0, 0, 0, 0.362, 0.381, seal, "x", 22);
  drum(hub, -0.2, 0, 0, 0.327, 0.045, pine, "x", 20);
  drum(hub, -0.236, 0, 0, 0.256, 0.047, lichen, "x", 17, "alloy", 0.281);
  drum(hub, -0.261, 0, 0, 0.157, 0.044, ink, "x", 15);
  drum(hub, -0.289, 0, 0, 0.117, 0.032, steel, "x", 10);
  drum(hub, -0.313, 0, 0, 0.069, 0.024, pine, "x", 6);
  for (let i = 0; i < 8; i++) {
    const d = stage("", hub, 0, 0, 0, [(i * tau) / 8]);
    block(d, -0.259, 0.216, 0, 0.035, 0.064, 0.09, pine);
    drum(d, -0.298, 0.136, 0, 0.016, 0.028, i === 1 ? orange : metal, "x", 6);
  }
}

function lower(g) {
  side(g, prow, 0, 2.17, lichen, 0.027, "paint");
  for (const s of both) {
    side(g, belt, 1.208 * s, 0.603, pine, 0.02, "paint");
    side(
      g,
      [
        [-2.63, 0.512],
        [-2.32, 0.986],
        [2.367, 0.998],
        [2.695, 0.553],
        [2.261, 0.26],
        [-2.29, 0.26],
      ],
      s * 0.965,
      0.16,
      ink,
    );
    for (let i = 0; i < 7; i++) {
      const z = -2.223 + i * 0.741;
      link(
        g,
        [s * 0.932, 0.724, z - 0.129],
        [s * 1.113, 0.458, z],
        0.072,
        steel,
      );
      const panel = [
        [z - 0.357, 1.239],
        [z - 0.283, 1.374],
        [z + 0.349, 1.364],
        [z + 0.354, 0.716],
        [z + 0.242, 0.631],
        [z - 0.334, 0.707],
      ];
      side(
        g,
        panel,
        1.467 * s,
        0.115,
        i === 0 || i === 4 ? pale : lichen,
        0.011,
        "paint",
      );
      block(g, 1.531 * s, 0.8, z, 0.034, 0.057, 0.618, asphalt, 0, [-0.049]);
      block(g, 1.532 * s, 1.253, z, 0.034, 0.062, 0.569, steel);
      block(g, 1.552 * s, 1.262, z, 0.021, 0.018, 0.497, metal);
      for (const d of both) {
        drum(g, 1.541 * s, 0.943, z + d * 0.252, 0.031, 0.042, steel, "x", 6);
        drum(g, 1.551 * s, 1.206, z + d * 0.241, 0.021, 0.023, metal, "x", 6);
        block(g, 1.45 * s, 1.392, z + d * 0.262, 0.123, 0.048, 0.058, steel);
      }
      if (i === 1 || i === 6)
        for (let j = -1; j <= 1; j++)
          block(
            g,
            1.549 * s,
            1.069,
            z + j * 0.127,
            0.026,
            0.192,
            0.068,
            j ? amber : cream,
            0,
            [-0.476],
          );
      else if (i === 2) grab(g, 1.54 * s, 1.07, z, 0.318);
    }
    // Tow shackles, fender guards and lamps rather than painted dots.
    for (const z of [-3.287, 3.039]) {
      const x = 0.703 * s;
      block(g, x, 0.862, z, 0.235, 0.256, 0.123, steel, 0.023);
      ring(g, x, 0.758, z + Math.sign(z) * 0.067, 0.125, 0.031, metal, "x", 15);
      drum(
        g,
        x,
        0.875,
        z + Math.sign(z) * 0.068,
        0.034,
        0.237,
        asphalt,
        "x",
        10,
      );
    }
    block(
      g,
      s * 1.269,
      1.133,
      -3.038,
      0.474,
      0.239,
      0.317,
      pine,
      0.024,
      [-0.07],
      "paint",
    );
    cornerLamp(g, s * 1.273, 1.142, -3.209);
    cord(
      g,
      [
        [s * 1.06, 1.12, -3.226],
        [s * 1.128, 1.307, -3.302],
        [s * 1.415, 1.32, -3.297],
        [s * 1.486, 1.245, -3.254],
        [s * 1.49, 1.082, -3.094],
      ],
      0.024,
      seal,
    );
    for (let n = 0; n < 3; n++)
      block(
        g,
        s * (1.189 + n * 0.081),
        1.142,
        -3.309,
        0.018,
        0.168,
        0.021,
        asphalt,
      );
    // The deck remains lowered aft. Keep the turntable sweep unobstructed.
    const z = 0.21;
    block(
      g,
      1.298 * s,
      1.457,
      z,
      0.403,
      0.231,
      1.92,
      lichen,
      0.023,
      [],
      "paint",
    );
    for (let n = 0; n < 11; n++)
      block(
        g,
        1.301 * s,
        1.578,
        z - 0.666 + 0.133 * n,
        0.31,
        0.037,
        0.074,
        seal,
        0,
        [-0.182],
      );
    for (const at of [1.537, 2.129]) {
      block(
        g,
        1.291 * s,
        1.458,
        at,
        0.413,
        0.203,
        0.528,
        pine,
        0.018,
        [],
        "paint",
      );
      block(g, 1.362 * s, 1.562, at, 0.11, 0.014, 0.203, metal);
      for (const d of both)
        block(g, 1.302 * s, 1.574, at + d * 0.175, 0.384, 0.02, 0.062, steel);
    }
    louvre(g, s * 1.529, 1.01, 0.247, 0.65, 0.337, 0.058, 5, "x");
    cornerLamp(g, s * 0.759, 1.218, 3.049, true);
  }
  block(g, 0, 1.037, -3.315, 1.941, 0.186, 0.135, asphalt, 0.023);
  louvre(g, 0, 1.203, -3.306, 1.026, 0.158, 0.071, 3);
  block(g, 0, 1.457, 1.06, 2.206, 0.139, 3.68, pine, 0.026, [], "paint");
  louvre(g, 0, 0.935, 3.087, 1.033, 0.345, 0.048, 5);
  // Recessed coolant fans under the folded cradle.
  for (const s of both) {
    const x = s * 0.56,
      z = -0.254;
    drum(g, x, 1.524, z, 0.393, 0.046, ink, "y", 22);
    ring(g, x, 1.552, z, 0.371, 0.014, metal, "y", 27);
    for (let i = 0; i < 8; i++) {
      const h = stage("", g, x, 1.547, z, [0, (i * tau) / 8]);
      block(h, 0.223, 0, 0, 0.227, 0.016, 0.074, steel, 0, [0.237, 0.411]);
    }
    for (let i = -2; i <= 2; i++)
      block(
        g,
        x,
        1.569,
        z + i * 0.12,
        0.74 * Math.sqrt(1 - (i * 0.32) ** 2),
        0.012,
        0.012,
        asphalt,
      );
    drum(g, x, 1.567, z, 0.105, 0.053, lichen, "y", 12);
  }
}

function cab(g) {
  side(g, canopy, 0, 2.213, lichen, 0.036, "paint");
  block(g, 0, 2.405, -1.99, 2.266, 0.091, 1.317, pine, 0.032, [], "paint");
  // The engine hatch sits flush with the lower glacis. Split the two
  // latches around its recessed intake; keep this in the hull draw.
  const plate = stage("", g, 0, 1.584, -3.089, [0.174]);
  block(plate, 0, 0, 0, 1.467, 0.338, 0.047, asphalt, 0.017);
  block(plate, 0, 0, -0.032, 1.434, 0.305, 0.038, pale, 0.012, [], "paint");
  block(plate, 0, 0, -0.049, 0.817, 0.171, 0.026, seal);
  for (let j = -1; j <= 1; j++)
    block(plate, 0, j * 0.054, -0.068, 0.785, 0.023, 0.053, steel, 0, [-0.424]);
  for (const s of both) {
    block(plate, 0.528 * s, 0.005, -0.066, 0.083, 0.184, 0.047, asphalt);
    block(plate, 0.528 * s, 0.038, -0.089, 0.095, 0.064, 0.038, metal);
    for (const d of both) {
      drum(plate, 0.638 * s, 0.097 * d, -0.052, 0.022, 0.019, steel, "z", 6);
      block(
        plate,
        0.865 * s + 0.057 * d,
        0.006,
        -0.012,
        0.055,
        0.242,
        0.019,
        d === s ? amber : cream,
        0,
        [0, 0, 0.469 * s],
      );
      drum(
        g,
        (0.643 + 0.177 * d) * s,
        1.035,
        -3.387,
        0.029,
        0.019,
        metal,
        "z",
        6,
      );
    }
  }
  // Three sunken ports across the raked front. The top slat floats clear
  // of each pane and houses a small amber flood light.
  for (let i = -1; i <= 1; i++) {
    const visor = stage("", g, i * 0.681, 2.089, -2.892, [0.624]);
    block(visor, 0, 0, 0, 0.679, 0.535, 0.077, ink, 0.021);
    block(
      visor,
      0,
      0.008,
      -0.044,
      0.598,
      0.381,
      0.04,
      glass,
      0.018,
      [],
      "visor",
    );
    block(
      visor,
      0,
      0.233,
      -0.082,
      0.663,
      0.084,
      0.148,
      pale,
      0.012,
      [],
      "paint",
    );
    block(visor, 0, 0.212, -0.159, 0.25, 0.041, 0.023, cream, 0, [], "glint");
    const arm = stage("", visor, 0.259, -0.221, -0.071, [0, 0, 0.43]);
    link(arm, [0, 0, 0], [-0.245, 0.196, 0], 0.009, ink);
    block(
      arm,
      -0.236,
      0.178,
      -0.027,
      0.418,
      0.022,
      0.029,
      asphalt,
      0,
      [0, 0, -0.347],
    );
    for (const s of both)
      drum(visor, 0.28 * s, -0.198, -0.051, 0.017, 0.029, metal, "z", 6);
  }
  for (const s of both) {
    const door = [
      [-2.739, 1.203],
      [-2.769, 1.884],
      [-2.531, 2.239],
      [-1.469, 2.253],
      [-1.383, 1.31],
      [-1.714, 1.202],
    ];
    side(g, door, s * 1.119, 0.079, asphalt, 0.009);
    side(
      g,
      door.map(([z, y]) => [
        -2.05 + (z + 2.05) * 0.952,
        1.738 + (y - 1.738) * 0.944,
      ]),
      s * 1.162,
      0.064,
      pale,
      0.013,
      "paint",
    );
    const window = [
      [-2.65, 1.892],
      [-2.464, 2.177],
      [-1.593, 2.177],
      [-1.582, 1.858],
      [-2.509, 1.81],
    ];
    side(g, window, s * 1.198, 0.059, ink, 0.009);
    side(
      g,
      window.map(([z, y]) => [
        -2.093 + (z + 2.093) * 0.89,
        2 + (y - 2) * 0.789,
      ]),
      s * 1.231,
      0.031,
      glass,
      0.008,
      "visor",
    );
    for (const z of [-2.643, -1.552]) {
      drum(g, s * 1.208, 1.58, z, 0.033, 0.316, steel, "y", 8);
      for (const h of [1.698, 1.451])
        block(g, s * 1.194, h, z, 0.065, 0.048, 0.121, asphalt);
    }
    grab(g, s * 1.209, 1.668, -2.019, 0.226);
    block(g, s * 1.069, 2.399, -2.34, 0.167, 0.076, 0.586, steel, 0.014);
    for (let i = 0; i < 4; i++)
      block(g, s * 1.09, 2.438, -2.472 + 0.104 * i, 0.118, 0.03, 0.037, amber);
    const post = stage("", g, s * 1.29, 1.879, -2.824, [0, s * 0.23]);
    link(post, [-s * 0.274, -0.2, 0], [0, 0, 0], 0.031, steel);
    block(post, 0, 0.108, 0, 0.206, 0.346, 0.103, pine, 0.039, [], "paint");
    block(post, 0, 0.118, 0.047, 0.156, 0.27, 0.029, glass, 0.015, [], "visor");
    // Rear service hatch under the two forward-facing pods.
    louvre(g, s * 1.118, 1.995, -1.195, 0.294, 0.391, 0.055, 4, "x");
    drum(g, s * 0.741, 2.469, -1.873, 0.231, 0.051, asphalt, "y", 18);
    drum(g, s * 0.741, 2.502, -1.873, 0.206, 0.047, lichen, "y", 17, "paint");
    block(g, s * 0.741, 2.539, -1.873, 0.239, 0.035, 0.044, steel, 0.008);
    cord(
      g,
      [
        [s * 1.123, 1.809, -1.103],
        [s * 1.301, 1.706, -1.041],
        [s * 1.365, 1.522, -0.817],
        [s * 1.055, 1.49, -0.493],
      ],
      0.023,
      seal,
    );
    for (let i = 0; i < 4; i++) {
      const at = -2.99 + i * 0.09;
      block(
        g,
        s * 0.538,
        1.454 + i * 0.043,
        at,
        0.749,
        0.031,
        0.037,
        asphalt,
        0,
        [-0.277],
      );
    }
  }
}

function carriage(g) {
  const y = 2.55,
    z = 1.72;
  drum(g, 0, 1.54, z, 0.937, 0.113, ink, "y", 32);
  drum(g, 0, 1.615, z, 0.905, 0.118, steel, "y", 32);
  ring(g, 0, 1.671, z, 0.866, 0.036, seal, "y", 28);
  const turn = stage("pivot", g, 0, y, z);
  // Lowered saddle leaves the exhaust bells exposed at full elevation.
  drum(turn, 0, -0.863, 0, 0.845, 0.088, asphalt, "y", 27);
  block(turn, 0, -0.829, 0, 2.508, 0.137, 1.031, lichen, 0.021, [], "paint");
  for (const s of both) {
    const support = [
      [-0.68, -0.674],
      [-0.212, 0.104],
      [0.158, 0.117],
      [0.437, -0.566],
      [0.371, -0.693],
    ];
    side(turn, support, s * 1.343, 0.116, pine, 0.019, "paint");
    block(turn, s * 1.307, -0.709, 0, 0.236, 0.268, 0.692, steel, 0.015);
    drum(turn, s * 1.363, 0, 0, 0.212, 0.199, seal, "x", 19);
    drum(turn, s * 1.477, 0, 0, 0.172, 0.07, steel, "x", 17);
    drum(turn, s * 1.518, 0, 0, 0.136, 0.025, pine, "x", 14);
    drum(turn, s * 1.542, 0, 0, 0.073, 0.039, metal, "x", 7);
    for (let i = 0; i < 8; i++) {
      const theta = (i * tau) / 8;
      drum(
        turn,
        s * 1.531,
        0.113 * Math.cos(theta),
        0.113 * Math.sin(theta),
        0.013,
        0.022,
        ink,
        "x",
        6,
      );
    }
    cord(
      turn,
      [
        [s * 0.903, -0.622, 0.406],
        [s * 1.139, -0.584, 0.559],
        [s * 1.227, -0.361, 0.461],
        [s * 1.377, -0.173, 0.121],
      ],
      0.029,
      ink,
    );
    drum(turn, s * 0.85, -0.853, -0.54, 0.113, 0.312, pine, "x", 12);
    for (const d of both)
      block(
        turn,
        s * 0.85 + d * 0.125,
        -0.759,
        -0.535,
        0.059,
        0.246,
        0.207,
        steel,
        0.018,
      );
  }
  // One exported pair of nested piston sections; mirrored in the viewer.
  const cylinder = stage("hoist", g, 0.85, y - 0.853, z - 0.54);
  drum(cylinder, 0, 0.402, 0, 0.116, 0.72, pine, "y", 15);
  for (const h of [0.126, 0.63, 0.714])
    drum(cylinder, 0, h, 0, 0.132, 0.055, steel, "y", 14);
  drum(cylinder, 0, 0.745, 0, 0.122, 0.051, orange, "y", 14);
  const rod = stage("ram", g, 0.85, y - 0.229, z - 0.54);
  drum(rod, 0, 0.496, 0, 0.074, 1.008, metal, "y", 13);
}

function cassette(g) {
  const rack = stage("battery", g, 0, 2.55, 1.72);
  block(rack, 0, -0.303, -1.003, 2.476, 0.118, 2.804, pine, 0.032, [], "paint");
  block(rack, 0, 0.038, -0.973, 0.116, 0.68, 2.822, steel, 0.015);
  for (const x of cellX) {
    // The bore is recessed rather than a painted disk. A dark throat and
    // insulated rear bell remain visible even after the charge has gone.
    const lip = (z, front) => {
      const axis = front ? -1 : 1;
      const point = (r, i) => [
        x + r * Math.cos((tau * i) / 24),
        r * Math.sin((tau * i) / 24),
      ];
      profile(
        rack,
        Array.from({ length: 24 }, (_, i) => point(0.259, i)),
        z,
        0.171,
        front ? steel : asphalt,
        0.007,
        "alloy",
        [Array.from({ length: 24 }, (_, i) => point(0.207, i))],
      );
      ring(
        rack,
        x,
        0,
        z + axis * 0.081,
        0.226,
        0.019,
        front ? metal : steel,
        "z",
        24,
      );
      drum(rack, x, 0, z - axis * 0.081, 0.229, 0.016, ink, "z", 23);
      if (front) {
        drum(rack, x, 0, z - axis * 0.063, 0.155, 0.021, pine, "z", 18);
        drum(rack, x, 0, z - axis * 0.046, 0.128, 0.028, seal, "z", 18);
        ring(rack, x, 0, z - axis * 0.032, 0.133, 0.013, oxide, "z", 21);
      } else {
        drum(rack, x, 0, z - axis * 0.073, 0.173, 0.026, steel, "z", 19);
        drum(rack, x, 0, z - axis * 0.055, 0.123, 0.025, ink, "z", 19);
      }
      for (let k = 0; k < 8; k++) {
        const bolt = stage("", rack, x, 0, z, [0, 0, ((k + 0.5) * tau) / 8]);
        drum(
          bolt,
          0,
          0.249,
          0.082 * axis,
          0.014,
          0.023,
          k === 1 || k === 5 ? amber : ink,
          "z",
          6,
        );
      }
    };
    lip(-2.47, true);
    lip(0.568, false);
  }
  for (const s of both) {
    const x = s * 0.622;
    block(
      rack,
      x,
      0.016,
      -0.958,
      1.136,
      0.616,
      2.867,
      lichen,
      0.054,
      [],
      "paint",
    );
    block(
      rack,
      x,
      0.328,
      -0.939,
      1.098,
      0.041,
      2.724,
      pale,
      0.012,
      [],
      "paint",
    );
    // Corrugated caps separated by recessed tie rails and handling ribs.
    for (const k of [-1, 0, 1]) {
      block(rack, x + k * 0.263, 0.356, -0.96, 0.172, 0.025, 2.523, pine);
      block(
        rack,
        x + k * 0.263,
        0.369,
        -0.96,
        0.139,
        0.015,
        2.416,
        lichen,
        0,
        [],
        "paint",
      );
    }
    for (let i = 0; i < 5; i++) {
      const za = -2.311 + i * 0.678;
      block(
        rack,
        x,
        0.392,
        za,
        1.173,
        0.052,
        0.08,
        i === 0 || i === 4 ? metal : steel,
      );
      for (const d of both) {
        const p = x + d * 0.539;
        block(rack, p, 0.33, za, 0.124, 0.165, 0.116, steel);
        drum(rack, p, 0.419, za, 0.031, 0.031, ink, "y", 6);
      }
      block(rack, s * 1.184, 0.005, za, 0.083, 0.626, 0.099, steel);
    }
    for (const z of [-2.273, 0.341]) {
      block(rack, x, 0.364, z, 1.072, 0.035, 0.138, amber);
      block(rack, 1.22 * s, -0.019, z, 0.036, 0.593, 0.136, amber);
      for (let n = 0; n < 4; n++)
        block(
          rack,
          s * 1.244,
          -0.219 + n * 0.133,
          z,
          0.016,
          0.054,
          0.155,
          ink,
          0,
          [0.51],
        );
    }
    for (const z of [-1.971, -1.298, -0.624, 0.056]) {
      block(
        rack,
        s * 1.19,
        0,
        z,
        0.055,
        0.499,
        0.554,
        pine,
        0.019,
        [],
        "paint",
      );
      block(
        rack,
        s * 1.224,
        -0.148,
        z,
        0.047,
        0.078,
        0.496,
        lichen,
        0,
        [],
        "paint",
      );
      if (z < -0.9)
        for (let i = 0; i < 4; i++)
          block(
            rack,
            s * 1.22,
            0.001 + i * 0.053,
            z,
            0.034,
            0.022,
            0.365,
            seal,
            0,
            [0.05],
          );
      for (const d of both)
        drum(
          rack,
          s * 1.234,
          0.187,
          z + d * 0.214,
          0.018,
          0.021,
          metal,
          "x",
          6,
        );
    }
    block(rack, s * 1.246, 0.06, -0.619, 0.03, 0.219, 0.55, ink, 0.008);
    for (const za of [-2.012, -0.309]) {
      const hoop = stage("", rack, x, 0.392, za);
      ring(hoop, 0, 0.047, 0, 0.079, 0.024, steel, "z", 12);
      block(hoop, 0, 0.006, 0, 0.279, 0.059, 0.118, seal, 0.011);
    }
    const end = stage("", rack, x, 0, 0.496);
    block(end, 0, 0.307, 0, 1.124, 0.075, 0.133, asphalt);
    block(end, 0, -0.313, 0, 1.124, 0.053, 0.153, asphalt);
    for (let j = 0; j < 7; j++)
      block(
        end,
        (j - 3) * 0.156,
        0.306,
        0.073,
        0.072,
        0.071,
        0.019,
        j === 3 ? cream : amber,
        0,
        [0, 0, -0.58],
      );
    drum(rack, 0.85 * s, -0.349, -1.523, 0.111, 0.343, steel, "x", 14);
    // Flexible locking pins on the underside of the launcher.
    for (let j = 0; j < 4; j++) {
      const z = -2.226 + j * 0.418;
      block(rack, s * 0.291, -0.375, z, 0.113, 0.066, 0.171, steel);
      drum(rack, s * 0.291, -0.411, z, 0.027, 0.033, metal, "y", 6);
    }
  }
  const cap = stage("sealPlug", g, cellX[0], 2.55, 1.72 - 2.477);
  drum(cap, 0, 0, 0, 0.112, 0.14, 0x5b635d, "z", 18, "alloy", 0.039);
  drum(cap, 0, 0, -0.073, 0.039, 0.02, orange, "z", 12);
}

function guardian(g) {
  drum(g, 0, 2.469, -2.11, 0.482, 0.113, ink, "y", 22);
  drum(g, 0, 2.541, -2.11, 0.391, 0.103, steel, "y", 21);
  const turret = stage("guardian", g, 0, 2.77, -2.11);
  block(turret, 0, -0.168, 0, 0.767, 0.148, 0.665, pine, 0.039, [], "paint");
  for (const s of both) {
    block(
      turret,
      s * 0.274,
      -0.047,
      0,
      0.155,
      0.403,
      0.421,
      lichen,
      0.031,
      [],
      "paint",
    );
    drum(turret, s * 0.337, 0, 0, 0.104, 0.111, seal, "x", 13);
    drum(turret, s * 0.395, 0, 0, 0.064, 0.025, metal, "x", 8);
  }
  const barrel = stage("guardTube", g, 0, 2.77, -2.11);
  block(
    barrel,
    0,
    0.015,
    0.104,
    0.37,
    0.266,
    0.742,
    asphalt,
    0.046,
    [],
    "paint",
  );
  block(barrel, 0, 0.126, 0.137, 0.279, 0.078, 0.518, steel, 0.013);
  block(barrel, 0, 0.045, 0.467, 0.236, 0.075, 0.029, red, 0, [], "glint");
  drum(barrel, 0, 0, -0.271, 0.129, 0.353, ink, "z", 15);
  drum(barrel, 0, 0, -0.579, 0.084, 0.581, pine, "z", 16);
  for (let i = 0; i < 5; i++)
    drum(barrel, 0, 0, -0.472 - i * 0.081, 0.09, 0.038, steel, "z", 13);
  drum(barrel, 0, 0, -0.924, 0.063, 0.324, metal, "z", 14);
  drum(barrel, 0, 0, -1.07, 0.095, 0.192, seal, "z", 10);
  drum(barrel, 0, 0, -1.165, 0.065, 0.02, ink, "z", 12);
  for (const s of both)
    for (let j = -1; j <= 1; j++)
      block(barrel, 0.091 * s, 0, -1.071 + j * 0.051, 0.02, 0.087, 0.029, ink);
  // Side-mounted optical pod and cable loop.
  block(
    turret,
    0.427,
    0.098,
    -0.072,
    0.227,
    0.218,
    0.406,
    pine,
    0.023,
    [],
    "paint",
  );
  block(turret, 0.428, 0.11, -0.285, 0.178, 0.123, 0.028, ink);
  drum(turret, 0.429, 0.109, -0.301, 0.056, 0.025, glass, "z", 13, "visor");
  cord(
    turret,
    [
      [-0.313, 0.011, 0.055],
      [-0.359, 0.009, 0.381],
      [-0.188, -0.041, 0.527],
      [0, 0.022, 0.396],
    ],
    0.026,
    seal,
  );
}

function outriggers(g) {
  // Each foot drops behind a track; sockets allow the ram to telescope
  // down to the grade even when the vehicle is parked on a slope.
  for (const s of both) {
    const x = s * 1.177;
    block(g, x, 1.033, 2.869, 0.476, 0.568, 0.622, pine, 0.051, [], "paint");
    block(g, x, 1.323, 2.967, 0.441, 0.154, 0.407, steel, 0.022);
    drum(g, x, 1.121, 3.036, 0.16, 0.642, seal, "y", 14);
    drum(g, x, 0.814, 3.036, 0.166, 0.115, steel, "y", 14);
    drum(g, x, 1.422, 3.036, 0.166, 0.116, steel, "y", 14);
    drum(g, x, 1.474, 3.036, 0.089, 0.063, metal, "y", 8);
    link(g, [s * 1.452, 0.945, 2.478], [x, 0.808, 2.955], 0.07, steel);
    cord(
      g,
      [
        [s * 0.914, 1.499, 2.27],
        [s * 0.886, 1.56, 2.739],
        [s * 1.152, 1.494, 2.993],
      ],
      0.027,
      seal,
    );
    block(g, x, 1.238, 3.19, 0.412, 0.089, 0.041, orange);
  }
  const foot = stage("spade", g, -1.177, 0.72, 3.036);
  drum(foot, 0, 0.344, 0, 0.088, 0.686, metal, "y", 12);
  profile(
    foot,
    [
      [-0.348, -0.265],
      [-0.327, -0.022],
      [-0.207, 0.096],
      [0.207, 0.096],
      [0.327, -0.022],
      [0.348, -0.265],
    ],
    0.033,
    0.328,
    pine,
    0.015,
  );
  block(foot, 0, -0.27, 0.037, 0.737, 0.099, 0.54, steel, 0.016);
  for (let i = -2; i <= 2; i++) {
    block(foot, i * 0.132, -0.308, 0.116, 0.089, 0.098, 0.347, asphalt, 0, [
      -0.075,
    ]);
    block(
      foot,
      i * 0.123,
      -0.096,
      0.212,
      0.054,
      0.121,
      0.034,
      i === 0 ? cream : amber,
      0,
      [0, 0, 0.469],
    );
  }
  block(foot, 0, 0.036, 0.213, 0.375, 0.056, 0.036, seal);
}

function distant(g) {
  // Closed proxy silhouettes. The launcher keeps both axes and a muzzle
  // cross-section; only the fittings, crew console and struts disappear.
  const hull = stage("distant_squall", g);
  side(hull, prow, 0, 2.16, lichen, 0, "paint");
  side(hull, canopy, 0, 2.264, lichen, 0, "paint");
  block(
    hull,
    0,
    2.074,
    -2.881,
    2.036,
    0.379,
    0.094,
    glass,
    0,
    [0.624],
    "paint",
  );
  block(hull, 0, 2.419, -2.024, 2.217, 0.086, 1.385, pine, 0, [], "paint");
  drum(hull, 0, 1.544, 1.72, 0.903, 0.292, steel, "y", 12, "paint");
  const crown = stage("distant_pivot", g, 0, 2.55, 1.72);
  block(crown, 0, -0.819, 0, 2.304, 0.19, 1.02, pine, 0, [], "paint");
  const rack = stage("distant_battery", g, 0, 2.55, 1.72);
  const gun = stage("distant_guardTube", g, 0, 2.77, -2.11);
  drum(hull, 0, 2.629, -2.11, 0.367, 0.331, asphalt, "y", 10, "paint");
  block(gun, 0, 0.024, 0, 0.598, 0.272, 0.65, pine, 0, [], "paint");
  block(gun, 0, 0, -0.685, 0.178, 0.173, 0.99, steel, 0, [], "paint");
  for (const s of both) {
    side(hull, belt, 1.239 * s, 0.598, pine, 0, "paint");
    block(
      hull,
      s * 1.237,
      0.976,
      0,
      0.611,
      0.719,
      5.147,
      lichen,
      0,
      [],
      "paint",
    );
    block(
      hull,
      s * 1.127,
      2.034,
      -2.12,
      0.032,
      0.34,
      0.789,
      glass,
      0,
      [],
      "paint",
    );
    block(
      hull,
      s * 1.224,
      1.139,
      -3.235,
      0.329,
      0.121,
      0.097,
      cream,
      0,
      [],
      "paint",
    );
    side(
      hull,
      [
        [-2.607, 0.567],
        [-2.287, 0.924],
        [2.265, 0.913],
        [2.68, 0.499],
        [2.415, 0.044],
        [-2.185, 0.034],
      ],
      s * 1.166,
      0.53,
      seal,
      0,
      "paint",
    );
    for (let i = 0; i < 7; i++)
      drum(
        hull,
        s * 1.423,
        0.456,
        -2.223 + i * 0.741,
        0.326,
        0.127,
        pine,
        "x",
        8,
        "paint",
      );
    block(
      hull,
      s * 1.168,
      0.865,
      2.948,
      0.527,
      0.756,
      0.492,
      pine,
      0,
      [],
      "paint",
    );
    block(
      hull,
      s * 1.161,
      0.373,
      3.025,
      0.661,
      0.29,
      0.463,
      steel,
      0,
      [],
      "paint",
    );
    side(
      crown,
      [
        [-0.639, -0.687],
        [-0.224, 0.104],
        [0.201, 0.114],
        [0.42, -0.652],
      ],
      s * 1.346,
      0.176,
      pine,
      0,
      "paint",
    );
    block(
      rack,
      s * 0.621,
      0,
      -0.936,
      1.184,
      0.755,
      2.924,
      lichen,
      0,
      [],
      "paint",
    );
    for (const z of [-2.258, 0.316])
      block(rack, s * 0.624, 0, z, 1.243, 0.81, 0.134, orange, 0, [], "paint");
  }
  for (const x of cellX) {
    drum(rack, x, 0, -2.418, 0.264, 0.27, steel, "z", 10, "paint");
    drum(rack, x, 0, -2.551, 0.192, 0.025, ink, "z", 10, "paint");
    drum(rack, x, 0, 0.582, 0.246, 0.16, asphalt, "z", 10, "paint");
  }
}

function batteryDeck(g) {
  commandDeck(g, "commandDeck", amber);
  const cab = g.getObjectByName("commandDeck");
  // Four arm switches with a raised guard. An illuminated repeater above
  // the road shows the physical tube order, independent of the HUD.
  block(cab, 0, 0.427, -0.723, 0.554, 0.154, 0.121, asphalt, 0.015);
  block(cab, 0, 0.407, -0.651, 0.486, 0.101, 0.041, ink, 0.009);
  for (const s of both) {
    block(cab, s * 0.281, 0.421, -0.673, 0.048, 0.134, 0.096, steel, 0.012);
    for (const d of both)
      drum(
        cab,
        s * 0.281,
        0.417 + d * 0.044,
        -0.619,
        0.011,
        0.01,
        metal,
        "z",
        8,
      );
    block(cab, s * 0.623, -0.309, -0.816, 0.198, 0.068, 0.176, asphalt, 0.015);
    for (const d of both) {
      block(
        cab,
        s * 0.621 + d * 0.036,
        -0.286,
        -0.793,
        0.046,
        0.062,
        0.082,
        d * s > 0 ? red : amber,
        0.009,
        [-0.52],
      );
      cord(
        cab,
        [
          [s * 0.658 + d * 0.037, -0.312, -0.76],
          [s * 0.658 + d * 0.037, -0.253, -0.756],
          [s * 0.658 + d * 0.037, -0.251, -0.845],
          [s * 0.658 + d * 0.037, -0.307, -0.85],
        ],
        0.006,
        steel,
        "alloy",
        5,
        7,
      );
    }
  }
}

export async function squall() {
  const g = stage("squallHull");
  lower(g);
  runningGear(g);
  cab(g);
  carriage(g);
  cassette(g);
  guardian(g);
  outriggers(g);
  distant(g);
  batteryDeck(g);
  await writeModel(g, "squall", { distance: 0.275, ao: 48 });
}

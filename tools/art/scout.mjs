// The SC-07 is an original, compact four-wheel island patrol car. Local X is
// across the axles. Only the left tyre is stored; the game reuses it five times.
import {
  stage,
  block,
  drum,
  link,
  ring,
  side,
  cord,
  orb,
  padded,
  writeModel,
  pi,
  tau,
  both,
} from "./sculpt.mjs";
const { sin, cos } = Math;
const dark = 0x262826,
  steel = 0x565953,
  zinc = 0x93958a,
  olive = 0x71745a,
  panel = 0x858568,
  charcoal = 0x3f4338,
  frame = 0x4d503f,
  ochre = 0xe5a14f,
  black = 0x191c1d;
const paint = "paint",
  poly = "polymer",
  rubber = "rubber",
  glass = "visor",
  lamp = "glint";
function wheel(p) {
  const q = stage("wheel", p, -1.105, 0.492, -1.333);
  drum(q, 0, 0, 0, 0.447, 0.365, dark, "x", 52, rubber);
  for (const s of both) {
    ring(q, s * 0.134, 0, 0, 0.367, 0.099, 0x2a2c2c, "x", 48, rubber, 12);
    ring(q, s * 0.219, 0, 0, 0.358, 0.012, 0x40413c, "x", 48, rubber);
    ring(q, s * 0.219, 0, 0, 0.324, 0.011, 0x373835, "x", 48, rubber);
  }
  for (let i = 0; i < 40; i++) {
    const t = (tau * i) / 40,
      rad = stage("", q, 0, 0.454 * cos(t), 0.454 * sin(t), [t]);
    for (const s of both) {
      block(
        rad,
        s * 0.111,
        0,
        0,
        0.193,
        0.065,
        0.071,
        0x393b38,
        0,
        [0, s * (i % 2 ? 0.23 : -0.22)],
        rubber,
      );
      block(
        rad,
        s * 0.205,
        -0.044,
        0,
        0.042,
        0.07,
        0.046,
        0x353733,
        0,
        [0.13, 0, s * 0.26],
        rubber,
      );
    }
  }
  drum(q, -0.167, 0, 0, 0.298, 0.139, steel, "x", 48);
  drum(q, -0.238, 0, 0, 0.25, 0.029, charcoal, "x", 48, paint);
  ring(q, -0.237, 0, 0, 0.278, 0.019, zinc, "x", 48);
  drum(q, -0.269, 0, 0, 0.147, 0.068, frame, "x", 24, paint);
  drum(q, -0.316, 0, 0, 0.088, 0.061, dark, "x", 18);
  for (let i = 0; i < 10; i++) {
    const t = (i * tau) / 10;
    drum(q, -0.311, 0.118 * sin(t), 0.118 * cos(t), 0.018, 0.025, zinc, "x", 6);
    drum(
      q,
      -0.253,
      0.199 * sin(t),
      0.199 * cos(t),
      0.043,
      0.012,
      black,
      "x",
      12,
    );
    drum(q, -0.253, 0.28 * sin(t), 0.28 * cos(t), 0.012, 0.023, steel, "x", 6);
  }
}
function chassis(p) {
  block(p, 0, 0.515, 0, 1.532, 0.32, 3.88, black, 0.092, [], rubber);
  for (const z of [-1.333, 1.331]) {
    drum(p, 0, 0.477, z, 0.113, 2.08, steel, "x");
    orb(p, 0, 0.476, z, 0.29, 0.229, 0.279, frame);
    for (const s of both) {
      link(p, [s * 0.51, 0.338, z], [s * 1.11, 0.432, z], 0.065, steel);
      link(p, [s * 0.64, 0.74, z], [s * 0.925, 0.41, z], 0.059, ochre);
    }
  }
  side(
    p,
    [
      [-2.09, 0.566],
      [-2.094, 0.993],
      [-1.874, 1.113],
      [-0.662, 1.311],
      [-0.337, 1.883],
      [1.039, 1.901],
      [1.919, 1.449],
      [2.056, 0.593],
      [1.63, 0.498],
      [-1.69, 0.449],
    ],
    0,
    1.785,
    olive,
    0.039,
    "enamel",
  );
  for (const s of both) {
    const rail = stage("", p, s * 0.996, 0.384, -0.006);
    for (const z of [-0.45, 0.4])
      block(rail, 0, 0, z, 0.547, 0.101, 0.122, steel, 0.019);
    block(rail, s * 0.106, -0.01, 0, 0.32, 0.056, 1.255, charcoal, 0.019);
    for (let k = 0; k < 13; k++)
      block(
        rail,
        s * 0.144,
        0.027,
        -0.562 + 0.09 * k,
        0.225,
        0.025,
        0.048,
        0x737465,
      );
    for (const z of [-1.333, 1.331]) {
      const q = stage("", p, s * 1.014, 0, z);
      side(
        q,
        [
          [-0.7, 0.733],
          [-0.458, 1.065],
          [-0.323, 1.112],
          [0.388, 1.112],
          [0.679, 0.724],
          [0.607, 0.695],
          [0.342, 1.003],
          [-0.329, 1.003],
          [-0.635, 0.666],
        ],
        0,
        0.509,
        olive,
        0.013,
        paint,
      );
      for (let k = -1; k <= 1; k++)
        drum(q, s * 0.257, 1.059, k * 0.293, 0.019, 0.016, zinc, "x", 6);
      block(
        q,
        0,
        0.52,
        0.628,
        0.418,
        0.417,
        0.04,
        black,
        0.009,
        [-0.14],
        rubber,
      );
    }
  }
  // Split hood planes and recessed vents.
  block(p, 0, 1.21, -1.371, 1.744, 0.123, 1.35, panel, 0.043, [-0.138], paint);
  block(
    p,
    0,
    1.312,
    -1.287,
    0.869,
    0.077,
    0.726,
    frame,
    0.036,
    [-0.118],
    paint,
  );
  for (let k = 0; k < 11; k++) {
    block(
      p,
      0,
      1.332 + 0.0067 * k,
      -1.569 + 0.055 * k,
      0.739,
      0.036,
      0.031,
      black,
      0.004,
      [-0.52],
    );
  }
  for (const s of both) {
    block(
      p,
      s * 0.739,
      1.232,
      -1.434,
      0.073,
      0.111,
      1.064,
      frame,
      0.018,
      [-0.133],
      paint,
    );
    block(p, s * 0.856, 1.044, -1.79, 0.053, 0.199, 0.09, dark, 0.012);
    ring(p, s * 0.706, 1.197, -1.893, 0.067, 0.018, dark, "x");
    block(
      p,
      s * 0.48,
      1.259,
      -1.429,
      0.146,
      0.026,
      0.58,
      0xbda269,
      0,
      [-0.139],
      paint,
    );
  }
}
function cabin(p) {
  const c = stage("", p, 0, 1.291, -0.721, [-0.51]);
  block(c, 0, 0.322, 0, 1.825, 0.737, 0.118, charcoal, 0.043);
  for (const s of both) {
    block(c, s * 0.443, 0.322, -0.065, 0.842, 0.574, 0.045, black, 0.012);
    block(
      c,
      s * 0.443,
      0.322,
      -0.094,
      0.784,
      0.515,
      0.019,
      0x1c333e,
      0.008,
      [],
      glass,
    );
    block(c, s * 0.53, 0.121, -0.117, 0.47, 0.015, 0.02, dark, 0.003, [
      0,
      0,
      s * 0.067,
    ]);
    link(c, [s * 0.33, 0.046, -0.112], [s * 0.54, 0.121, -0.133], 0.011, black);
    for (let j = 0; j < 6; j++)
      drum(c, s * 0.885, 0.041 + j * 0.106, -0.06, 0.013, 0.013, zinc, "z", 6);
  }
  block(p, 0, 1.96, 0.344, 1.873, 0.158, 1.648, frame, 0.054, [], paint);
  for (const s of both) {
    const wall = stage("", p, s * 0.927, 0, 0);
    side(
      wall,
      [
        [-0.69, 1.182],
        [-0.307, 1.881],
        [1.078, 1.85],
        [1.793, 1.467],
        [1.788, 1.089],
        [-0.522, 1.089],
      ],
      0,
      0.088,
      frame,
      0.011,
      paint,
    );
    side(
      wall,
      [
        [-0.583, 0.549],
        [-0.577, 1.139],
        [-0.267, 1.818],
        [0.548, 1.812],
        [0.547, 0.528],
      ],
      s * 0.054,
      0.058,
      olive,
      0.013,
      "enamel",
    );
    side(
      wall,
      [
        [-0.536, 1.224],
        [-0.219, 1.751],
        [0.466, 1.745],
        [0.463, 1.233],
      ],
      s * 0.083,
      0.044,
      black,
      0.009,
    );
    side(
      wall,
      [
        [-0.471, 1.267],
        [-0.196, 1.707],
        [0.427, 1.701],
        [0.425, 1.269],
      ],
      s * 0.115,
      0.023,
      0x263d48,
      0.004,
      glass,
    );
    side(
      wall,
      [
        [0.658, 1.263],
        [0.659, 1.723],
        [0.977, 1.728],
        [1.457, 1.439],
        [1.451, 1.254],
      ],
      s * 0.069,
      0.039,
      black,
      0.008,
    );
    side(
      wall,
      [
        [0.691, 1.29],
        [0.693, 1.686],
        [0.957, 1.695],
        [1.425, 1.427],
        [1.414, 1.287],
      ],
      s * 0.094,
      0.014,
      0x213341,
      0.003,
      glass,
    );
    for (let k = 0; k < 4; k++)
      block(
        wall,
        s * 0.119,
        1.336 + k * 0.099,
        1.046,
        0.038,
        0.036,
        0.792 - 0.126 * k,
        charcoal,
        0,
        [-0.33],
      );
    block(
      wall,
      s * 0.085,
      0.87,
      -0.026,
      0.066,
      0.496,
      0.95,
      panel,
      0.027,
      [],
      paint,
    );
    block(wall, s * 0.135, 0.747, -0.026, 0.056, 0.082, 0.858, frame, 0.012);
    for (const y of [0.646, 1.067]) {
      for (const z of [-0.48, 0.398])
        drum(wall, s * 0.124, y, z, 0.018, 0.027, steel, "x", 6);
      block(wall, s * 0.118, y, -0.54, 0.072, 0.089, 0.163, charcoal, 0.004);
      drum(wall, s * 0.163, y, -0.549, 0.029, 0.16, zinc);
    }
    block(wall, s * 0.121, 1.14, 0.309, 0.035, 0.073, 0.216, black, 0.011);
    block(wall, s * 0.152, 1.144, 0.312, 0.023, 0.025, 0.165, zinc, 0.003);
    link(
      wall,
      [s * 0.134, 1.231, -0.471],
      [s * 0.372, 1.51, -0.613],
      0.022,
      steel,
    );
    block(wall, s * 0.364, 1.564, -0.62, 0.206, 0.27, 0.084, frame, 0.036, [
      0,
      -s * 0.28,
    ]);
    block(
      wall,
      s * 0.362,
      1.573,
      -0.576,
      0.183,
      0.225,
      0.019,
      0x374154,
      0.008,
      [0, -s * 0.28],
      glass,
    );
    for (const z of [-0.233, 0.91])
      link(wall, [0, 1.92, z], [s * 0.113, 2.062, z], 0.024, steel);
    link(
      wall,
      [s * 0.112, 2.062, -0.233],
      [s * 0.112, 2.062, 0.91],
      0.024,
      steel,
    );
  }
}
function fascia(p) {
  block(p, 0, 0.886, -2.104, 1.962, 0.462, 0.124, frame, 0.054, [], paint);
  block(p, 0, 0.893, -2.184, 1.052, 0.419, 0.056, black, 0.022, [], rubber);
  for (let k = -6; k <= 6; k++)
    block(p, k * 0.077, 0.896, -2.217, 0.033, 0.372, 0.034, steel, 0.008);
  for (const s of both) {
    const x = s * 0.751;
    drum(p, x, 0.899, -2.165, 0.197, 0.145, black, "z", 28);
    drum(p, x, 0.899, -2.244, 0.147, 0.017, 0xf9e4b8, "z", 30, lamp);
    ring(p, x, 0.899, -2.258, 0.158, 0.018, zinc, "z");
    for (let k = -1; k < 2; k++)
      block(p, x, 0.899 + k * 0.075, -2.279, 0.353, 0.019, 0.018, frame, 0.003);
    block(
      p,
      s * 0.939,
      1.046,
      -2.181,
      0.131,
      0.064,
      0.05,
      0xff8819,
      0.012,
      [],
      lamp,
    );
    block(p, s * 0.821, 0.523, -2.139, 0.784, 0.201, 0.222, steel, 0.033);
    block(p, s * 0.858, 0.542, -2.254, 0.236, 0.105, 0.069, black, 0.016);
    for (let k = -1; k <= 1; k++)
      drum(
        p,
        s * 0.858 + 0.058 * k,
        0.542,
        -2.293,
        0.023,
        0.008,
        0xcfaa71,
        "z",
        10,
        lamp,
      );
    ring(p, s * 0.397, 0.367, -2.237, 0.079, 0.022, 0xb35e33, "x");
    link(p, [s * 0.569, 0.611, -2.28], [s * 0.54, 1.152, -2.332], 0.037, steel);
  }
  block(p, 0, 0.532, -2.168, 1.105, 0.251, 0.262, dark, 0.04);
  block(p, 0, 0.536, -2.308, 0.643, 0.176, 0.064, charcoal, 0.009);
  drum(p, 0, 0.522, -2.342, 0.045, 0.485, zinc, "x");
  link(p, [-0.55, 1.146, -2.334], [0.55, 1.146, -2.334], 0.035, steel);
}
// Rear stowage follows the angle of the tailgate. The wide bedroll and
// the paired grab handles make the back easy to read from the chase camera.
function stowage(p) {
  const rack = stage("", p, 0, 1.71, 1.464, [0.475]);
  const web = 0x625641,
    canvas = 0xab9361,
    stencil = 0xd5c9aa;
  block(rack, 0, 0.032, -0.03, 1.23, 0.056, 0.68, dark, 0.021, [], paint);
  padded(rack, 0, 0.128, -0.032, 1.127, 0.22, 0.506, 0x74765c, 0.091);
  drum(rack, 0, 0.209, 0.084, 0.122, 1.16, canvas, "x", 32, "canvas");
  cord(
    rack,
    [
      [-0.543, 0.263, 0.191],
      [-0.271, 0.256, 0.197],
      [0.045, 0.248, 0.202],
      [0.554, 0.261, 0.193],
    ],
    0.009,
    0xd0b382,
    "canvas",
  );
  for (const s of both) {
    const x = s * 0.356;
    for (const r of [0.049, 0.099])
      ring(rack, s * 0.58, 0.209, 0.084, r, 0.009, 0x796c4c, "x", 22, "canvas");
    drum(rack, x, 0.209, 0.084, 0.133, 0.073, web, "x", 24, "canvas");
    block(
      rack,
      x,
      0.248,
      -0.151,
      0.074,
      0.026,
      0.396,
      web,
      0.004,
      [-0.38],
      "canvas",
    );
    link(rack, [x, 0.052, -0.352], [x, 0.208, -0.262], 0.026, web, "canvas");
    block(
      rack,
      x,
      0.146,
      0.227,
      0.072,
      0.027,
      0.236,
      web,
      0.004,
      [1.344],
      "canvas",
    );
    for (const a of both) {
      block(rack, x + a * 0.046, 0.312, 0.169, 0.012, 0.018, 0.092, zinc, 0, [
        0.67,
      ]);
      block(
        rack,
        x,
        0.312 - a * 0.025,
        0.169 + a * 0.031,
        0.1,
        0.018,
        0.014,
        zinc,
        0,
        [0.67],
      );
    }
    const base = s * 0.705;
    block(p, base, 2.047, 0.724, 0.287, 0.037, 0.588, olive, 0.024, [], paint);
    for (let k = 0; k < 6; k++)
      block(
        p,
        base,
        2.07,
        0.52 + k * 0.08,
        0.221,
        0.018,
        0.035,
        charcoal,
        0.005,
        [-0.29],
      );
    for (const z of [-0.327, 0.115, 1.083])
      drum(p, s * 0.797, 2.04, z, 0.024, 0.022, zinc, "y", 6);
    for (const t of both) {
      block(
        p,
        s * 0.63 + t * 0.078,
        0.534,
        2.172,
        0.116,
        0.085,
        0.016,
        t < 0 ? stencil : ochre,
        0.006,
        [],
        paint,
      );
      block(
        p,
        s * 0.56,
        1.02 + t * 0.105,
        2.123,
        0.09,
        0.049,
        0.058,
        charcoal,
        0.006,
      );
    }
    link(p, [s * 0.56, 0.912, 2.151], [s * 0.56, 1.128, 2.151], 0.019, zinc);
    ring(p, s * 0.83, 0.378, 2.101, 0.091, 0.022, 0xb55e31, "z", 16);
    block(p, s * 0.83, 0.443, 2.104, 0.094, 0.101, 0.074, steel, 0.012);
    for (let n = 0; n < 6; n++) {
      const angle = ((n + s * 0.5) * pi) / 6;
      drum(
        p,
        0.51 * cos(angle) * s,
        2.128,
        0.027 + 0.51 * sin(angle) * s,
        0.019,
        0.023,
        zinc,
        "y",
        6,
      );
    }
  }
  // Faded island patrol number painted on the roof, read from above.
  for (const dx of [-0.31, -0.096])
    block(p, dx, 2.041, 0.838, 0.06, 0.006, 0.346, stencil, 0, [], paint);
  for (const dz of [-0.146, 0.146])
    block(
      p,
      -0.202,
      2.041,
      0.838 + dz,
      0.168,
      0.006,
      0.054,
      stencil,
      0,
      [],
      paint,
    );
  block(p, 0.178, 2.041, 0.692, 0.281, 0.006, 0.054, stencil, 0, [], paint);
  block(
    p,
    0.188,
    2.041,
    0.852,
    0.063,
    0.006,
    0.373,
    stencil,
    0,
    [0, -0.539],
    paint,
  );
}
function equipment(p) {
  block(p, 0, 0.498, 2.048, 2.2, 0.248, 0.218, dark, 0.037);
  block(p, 0, 0.939, 2.032, 1.824, 0.764, 0.118, olive, 0.027, [], paint);
  for (const s of both) {
    block(p, s * 0.836, 0.892, 2.121, 0.228, 0.364, 0.083, black, 0.027);
    for (let j = 0; j < 3; j++)
      block(
        p,
        s * 0.838,
        0.77 + 0.117 * j,
        2.177,
        0.166,
        0.078,
        0.043,
        [0x841a0e, 0xaf2213, 0xe27c17][j],
        0.012,
        [],
        paint,
      );
    block(
      p,
      s * 0.798,
      1.437,
      1.757,
      0.367,
      0.503,
      0.289,
      frame,
      0.039,
      [0.19],
      paint,
    );
    for (const x of [-0.087, 0.087])
      block(
        p,
        s * 0.798 + x,
        1.466,
        1.886,
        0.056,
        0.567,
        0.061,
        black,
        0.009,
        [0.19],
        rubber,
      );
  }
  drum(p, 0.687, 1.893, 1.07, 0.056, 0.219, metalColour);
  // Keep the whip separate from its socket: the gunner looks straight
  // through it when the turret traverses the rear starboard quarter.
  const aerial = stage("aerial", p, 0.687, 1.91, 1.07);
  cord(
    aerial,
    [
      [0, 0, 0],
      [0.018, 0.494, 0.039],
      [0.06, 1.217, 0.23],
    ],
    0.009,
    black,
  );
  drum(p, 0, 2.065, 0.027, 0.54, 0.107, charcoal, "y", 36);
  ring(p, 0, 2.119, 0.027, 0.467, 0.034, steel, "y", 40);
  const t = stage("turret", p, 0, 2.136, 0.026);
  block(t, 0, 0.108, 0.012, 0.162, 0.267, 0.35, dark, 0.02);
  block(t, 0, 0.287, -0.379, 0.242, 0.181, 0.812, 0x41483e, 0.031);
  for (const s of both) {
    block(
      t,
      s * 0.192,
      0.22,
      -0.212,
      0.092,
      0.272,
      0.468,
      olive,
      0.024,
      [],
      paint,
    );
    block(t, s * 0.168, 0.287, -0.22, 0.056, 0.061, 0.282, charcoal, 0.009);
    for (let j = 0; j < 3; j++)
      drum(t, s * 0.244, 0.233, -0.338 + j * 0.106, 0.021, 0.024, zinc, "x", 8);
  }
  drum(t, 0, 0.306, -0.964, 0.061, 0.748, dark, "z", 24);
  drum(t, 0, 0.306, -1.33, 0.074, 0.19, metalColour, "z", 24);
  for (let i = 0; i < 7; i++)
    drum(t, 0, 0.306, -0.831 - 0.045 * i, 0.068, 0.024, steel, "z", 18);
  block(t, 0, 0.398, -0.338, 0.127, 0.047, 0.427, steel, 0.009);
  for (let k = -3; k <= 3; k++)
    block(t, 0, 0.426, -0.337 + 0.053 * k, 0.097, 0.017, 0.028, dark);
}
const metalColour = 0x636864;
export async function vehicle() {
  const p = stage("chassis");
  chassis(p);
  cabin(p);
  fascia(p);
  equipment(p);
  stowage(p);
  wheel(p);
  await writeModel(p, "scout", { distance: 0.83, ao: 88, lod: 0.76 });
}

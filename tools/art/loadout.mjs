// Breakwater's fictional equipment. Each silhouette has its own animation anchors.
// The "window" opening stays clear through the transition to the HUD reticle.
import {
  stage,
  block,
  drum,
  link,
  ring,
  profile,
  side,
  cord,
  orb,
  loft,
  writeModel,
  pi,
  tau,
  both,
} from "./sculpt.mjs";
const { sin, cos } = Math;
const rubber = 0x252626,
  black = 0x25282b,
  steel = 0x565957,
  edge = 0x85827a,
  dark = 0x383c3d,
  bone = 0xd6c6a0,
  signal = 0xf6ac45,
  olive = 0x6e6959,
  strap = 0x494838;
const paint = "paint",
  poly = "polymer",
  matte = "rubber",
  glass = "visor",
  light = "glint";
const colors = [0x9a896a, 0x465860, 0x885638, 0x656b50, 0x696966];
function stud(p, x, y, z, r = 0.004, axis = "x", h = 0.002) {
  drum(p, x, y, z, r, h, steel, axis, 14);
  const end = (axis === "x" ? Math.sign(x) : 1) * (h * 0.51);
  drum(
    p,
    x + (axis === "x" ? end : 0),
    y + (axis === "y" ? end : 0),
    z + (axis === "z" ? end : 0),
    r * 0.57,
    h * 0.27,
    0x181917,
    axis,
    6,
    matte,
  );
}
function ridges(p, x, y, z, count, gap, width, c = dark) {
  // Profile the undercut rather than rounding six faces on every tooth.
  // The stepped cross-section also catches a thin line of reflected sky.
  const tooth = [
    [-0.34, -0.005],
    [0.34, -0.005],
    [0.34, -0.003],
    [0.5, 0.0005],
    [0.5, 0.002],
    [0.45, 0.0045],
    [-0.45, 0.0045],
    [-0.5, 0.002],
    [-0.5, 0.0005],
    [-0.34, -0.003],
  ].map(([a, b]) => [x + a * width, y + b]);
  for (let i = 0; i < count; i++) {
    const dz = z + i * gap;
    profile(p, tooth, dz, gap * 0.61, c);
    if (i % 4 === 0)
      block(p, x, y + 0.0047, dz, width * 0.27, 0.0002, 0.0009, edge);
  }
}
function marked(p, x, y, z, c) {
  for (let j = 0; j < 12; j++)
    block(
      p,
      x,
      y,
      z + j * 0.0016,
      0.0006,
      0.008,
      j % 3 === 0 ? 0.0012 : 0.0006,
      c,
    );
}
function back(p, smg, wide) {
  const t = smg ? 0.3 : 0.395;
  if (smg) {
    for (const s of both) {
      const x = s * 0.022;
      block(p, x, -0.012, 0.208, 0.011, 0.022, 0.156, dark, 0.002);
      link(p, [x, -0.02, 0.156], [x, -0.083, t], 0.007, steel);
      for (let j = 0; j < 8; j++)
        block(p, x, -0.001, 0.166 + j * 0.011, 0.008, 0.002, 0.004, black);
      block(p, x, -0.003, 0.27, 0.017, 0.013, 0.014, olive, 0.002);
      stud(p, x, 0.004, 0.27, 0.004, "y");
    }
    block(p, 0, -0.026, 0.156, 0.062, 0.05, 0.032, black, 0.005, [], poly);
    drum(p, -0.029, -0.017, 0.159, 0.013, 0.013, steel, "x", 16);
    stud(p, -0.036, -0.017, 0.159, 0.008, "x");
    block(p, 0, -0.037, t, 0.056, 0.138, 0.047, black, 0.006, [-0.1], matte);
  } else {
    drum(p, 0, 0, 0.21, 0.022, 0.178, black, "z", 24);
    for (let k = 0; k < 6; k++)
      drum(p, 0, 0, 0.147 + 0.0042 * k, 0.025, 0.0028, dark, "z", 24);
    side(
      p,
      [
        [0.205, 0.016],
        [0.355, 0.019],
        [t, -0.011],
        [t - 0.007, -0.131],
        [0.326, -0.108],
        [0.276, -0.048],
        [0.215, -0.032],
      ],
      0,
      0.064,
      dark,
      0.005,
      poly,
    );
    block(
      p,
      0,
      0.014,
      0.3,
      0.072,
      0.027,
      0.163,
      wide ? olive : black,
      0.009,
      [],
      poly,
    );
    block(p, 0, -0.057, t, 0.075, 0.155, 0.028, black, 0.007, [-0.09], matte);
    for (const s of both) {
      side(
        p,
        [
          [0.29, -0.032],
          [0.365, -0.009],
          [0.367, -0.095],
          [0.336, -0.077],
        ],
        s * 0.033,
        0.006,
        black,
        0.002,
        matte,
      );
      stud(p, s * 0.036, -0.025, 0.358, 0.006);
      for (let j = 0; j < 6; j++)
        block(
          p,
          s * 0.0365,
          -0.038,
          0.32 + j * 0.006,
          0.0025,
          0.023,
          0.003,
          rubber,
          0,
          [0.27],
          matte,
        );
      block(
        p,
        s * 0.036,
        -0.005,
        0.271,
        0.007,
        0.036,
        0.024,
        black,
        0.002,
        [0.23],
        matte,
      );
      stud(p, s * 0.041, -0.004, 0.271, 0.006);
      cord(
        p,
        [
          [s * 0.022, 0.01, 0.36],
          [s * 0.04, 0.005, 0.37],
          [s * 0.041, -0.012, 0.37],
          [s * 0.023, -0.016, 0.36],
        ],
        0.0025,
        steel,
      );
    }
  }
}
// Layered, bevelled hood with a hollow aperture rather than a solid painted reticle.
function reflex(p, compact) {
  const y = compact ? 0.098 : 0.112,
    z = compact ? 0.004 : 0.022,
    r = compact ? 0.036 : 0.042,
    h = r * 0.89;
  // VX has an open arch on two light feet; AR has a squared armour hood.
  const oct = (w, h, b) =>
    (compact
      ? [
          [-w, -h + b],
          [-w + b, -h],
          [w - b, -h],
          [w, -h + b],
          ...Array.from({ length: 17 }, (_, j) => [
            w * cos((pi * j) / 16),
            h * (0.42 + 0.58 * sin((pi * j) / 16)),
          ]),
        ]
      : [
          [-w, -h + b],
          [-w + b, -h],
          [w - b, -h],
          [w, -h + b],
          [w, h - b],
          [w - b, h],
          [-w + b, h],
          [-w, h - b],
        ]
    ).map(([x, k]) => [x, k + y]);
  const shell = compact ? 0x363c3d : 0x625f53;
  block(p, 0, 0.053, z, 0.073, 0.032, 0.122, black, 0.004, [], paint);
  block(p, 0, 0.066, z, 0.067, 0.022, 0.109, dark, 0.004);
  for (const s of both) {
    block(p, s * 0.036, 0.049, z, 0.008, 0.023, 0.112, steel, 0.002);
    for (const k of [-0.04, 0.04])
      stud(p, s * 0.042, 0.048, z + k, 0.006, "x", 0.006);
  }
  const rim = compact ? 0.005 : 0.009;
  profile(
    p,
    oct(r + rim, h + rim, 0.014),
    z,
    compact ? 0.024 : 0.049,
    shell,
    0.0015,
    paint,
    [oct(r, h, 0.011).reverse()],
  );
  profile(
    p,
    oct(r + 0.003, h + 0.003, 0.012),
    z + (compact ? 0.004 : 0.012),
    compact ? 0.024 : 0.04,
    black,
    0.0009,
    poly,
    [oct(r - 0.005, h - 0.005, 0.009).reverse()],
  );
  profile(
    p,
    oct(r + 0.001, h + 0.001, 0.012),
    z + (compact ? 0.0164 : 0.0324),
    0.002,
    steel,
    0.0003,
    "alloy",
    [oct(r - 0.002, h - 0.002, 0.01).reverse()],
  );
  for (const s of both) {
    block(
      p,
      s * (r + rim),
      y - 0.013,
      z,
      0.006,
      0.033,
      compact ? 0.025 : 0.038,
      shell,
      0.0015,
      [],
      paint,
    );
    stud(p, s * (r + rim + 0.004), y - 0.009, z, 0.0056);
    if (compact) {
      stud(p, s * r, y - 0.015, z + 0.017, 0.003, "z");
      block(
        p,
        s * (r + 0.003),
        y - 0.006,
        z + 0.014,
        0.003,
        0.011,
        0.002,
        signal,
        0,
        [],
        poly,
      );
    }
  }
  block(
    p,
    0,
    y - h - 0.009,
    z + 0.053,
    0.076,
    0.026,
    0.022,
    dark,
    0.004,
    [],
    poly,
  );
  block(
    p,
    0,
    y - h - 0.009,
    z + 0.065,
    0.062,
    0.019,
    0.005,
    black,
    0.001,
    [],
    matte,
  );
  for (let i = -1; i <= 1; i++) {
    if (compact || i === 0) continue;
    block(
      p,
      i * 0.019,
      y - h - 0.009,
      z + 0.069,
      0.016,
      0.015,
      0.003,
      0x444744,
      0.001,
      [],
      matte,
    );
    block(p, i * 0.019, y - h - 0.009, z + 0.0707, 0.0065, 0.001, 0.0003, bone);
    if (i === 1)
      block(
        p,
        i * 0.019,
        y - h - 0.009,
        z + 0.0707,
        0.001,
        0.0065,
        0.0003,
        bone,
      );
  }
  if (compact) {
    // Crown on the right only. The curved front shell is the edge
    // seal; keep the compass and target clear of any floating screws.
    drum(p, 0.047, y - 0.014, z, 0.012, 0.015, dark, "x", 18);
    for (let k = 0; k < 3; k++)
      drum(
        p,
        0.045 + k * 0.004,
        y - 0.014,
        z,
        0.0135,
        0.0017,
        k === 2 ? signal : black,
        "x",
        18,
      );
    for (const s of both) {
      block(p, s * 0.037, 0.043, z + 0.037, 0.012, 0.016, 0.041, edge, 0.002);
      stud(p, s * 0.043, 0.044, z + 0.034, 0.005);
    }
    return;
  }
  for (const s of both) {
    const corners = [
      [s * (r + 0.004), y - h + 0.013],
      [s * (r + 0.004), y + h - 0.012],
      [s * (r - 0.009), y + h + 0.001],
    ];
    for (const [px, py] of corners)
      stud(p, px, py, z + 0.031, 0.00265, "z", 0.002);
  }
  for (let i = 0; i < 6; i++)
    block(
      p,
      -0.026 + i * 0.0036,
      y + h + 0.0051,
      z + 0.0252,
      0.0015,
      0.003,
      0.0006,
      i === 0 ? signal : edge,
    );
  {
    // An outer bridge shelters the battery drum and dial. Cut the sides
    // away along their lower edge to leave the controls physically open.
    const hood = [
      [-0.06, 0.12],
      [-0.06, 0.146],
      [-0.041, 0.165],
      [0.04, 0.165],
      [0.057, 0.148],
      [0.057, 0.092],
      [0.052, 0.092],
      [0.052, 0.146],
      [0.039, 0.159],
      [-0.038, 0.159],
      [-0.054, 0.143],
      [-0.054, 0.12],
    ];
    profile(p, hood, z - 0.007, 0.072, shell, 0.001, paint);
    for (const s of both) {
      block(p, s * 0.035, 0.166, z - 0.011, 0.006, 0.001, 0.049, edge);
      stud(p, s * 0.031, 0.166, z + 0.018, 0.0033, "y");
      stud(p, s * 0.043, 0.064, z + 0.031, 0.0058, "x", 0.015);
    }
    const xx = -r - 0.006;
    drum(p, xx, y - 0.004, z, 0.016, 0.018, black, "x", 24);
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24;
      block(
        p,
        xx - 0.01,
        y - 0.004 + 0.016 * cos(a),
        z + 0.016 * sin(a),
        0.009,
        0.002,
        0.002,
        steel,
        0,
        [a],
      );
    }
    stud(p, xx - 0.016, y - 0.004, z, 0.01, "x", 0.004);
    ring(p, xx - 0.011, y - 0.004, z, 0.012, 0.0014, 0xc98b42, "x", 24);
    block(p, 0, 0.166, z - 0.005, 0.032, 0.0007, 0.009, black);
    for (let i = -2; i <= 2; i++)
      block(
        p,
        i * 0.0045,
        0.1665,
        z - 0.005,
        0.002,
        0.0003,
        0.005,
        i === -2 ? signal : bone,
      );
    // A low-profile auxiliary cell under the windage dial.
    drum(p, -0.046, 0.072, z - 0.002, 0.012, 0.089, dark, "z", 24);
    for (let j = 0; j < 3; j++)
      drum(
        p,
        -0.046,
        0.072,
        z + 0.029 + 0.004 * j,
        0.013,
        0.002,
        j === 0 ? 0xc58a42 : black,
        "z",
        20,
      );
    stud(p, -0.046, 0.072, z + 0.043, 0.009, "z");
    cord(
      p,
      [
        [-0.046, 0.08, z - 0.045],
        [-0.06, 0.086, z - 0.063],
        [-0.066, 0.104, z - 0.023],
        [-0.06, 0.124, z - 0.012],
      ],
      0.0019,
      rubber,
      matte,
    );
  }
}
function telescope(p) {
  const y = 0.119;
  for (const z of [-0.091, 0.044]) {
    block(p, 0, 0.055, z, 0.071, 0.032, 0.039, dark, 0.005);
    block(p, 0, 0.084, z, 0.034, 0.039, 0.025, black, 0.003);
    ring(p, 0, y, z, 0.033, 0.006, dark, "z", 36);
    for (const s of both) {
      block(p, s * 0.034, y, z, 0.026, 0.015, 0.025, dark, 0.002);
      for (const k of [-0.006, 0.006])
        stud(p, s * 0.041, y + 0.008, z + k, 0.004, "y");
    }
  }
  drum(p, 0, y, -0.035, 0.032, 0.36, 0x2b2d2c, "z", 40);
  for (const [z, r, h, c] of [
    [-0.173, 0.046, 0.078, black],
    [-0.221, 0.048, 0.022, olive],
    [0.103, 0.042, 0.062, olive],
    [0.157, 0.052, 0.088, black],
    [0.192, 0.055, 0.039, dark],
    [0.21, 0.055, 0.012, black],
  ]) {
    drum(p, 0, y, z, r, h, c, "z", 40);
    ring(p, 0, y, z + h * 0.5, r - 0.002, 0.0026, steel, "z", 40);
  }
  drum(p, 0, y, 0.218, 0.046, 0.002, 0x293843, "z", 48, glass);
  ring(p, 0, y, 0.218, 0.048, 0.0035, black, "z", 40);
  for (let i = 0; i < 42; i++) {
    const a = (i * tau) / 42;
    block(
      p,
      0.055 * cos(a),
      y + 0.055 * sin(a),
      0.192,
      0.003,
      0.0046,
      0.032,
      dark,
      0,
      [0, 0, a],
    );
  }
  for (const [x, dy, ax] of [
    [0, 0.045, "y"],
    [-0.042, 0, "x"],
    [0.042, 0, "x"],
  ]) {
    drum(p, x, y + dy, -0.018, 0.026, 0.043, black, ax, 28);
    const tilt = ax === "x" ? (-Math.sign(x) * pi) / 2 : 0;
    const dial = stage("", p, x, y + dy, -0.018, [0, 0, tilt]);
    drum(dial, 0, 0.017, 0, 0.029, 0.013, dark, "y", 36);
    ring(dial, 0, 0.01, 0, 0.027, 0.001, olive, "y", 36);
    ring(dial, 0, 0.024, 0, 0.025, 0.001, steel, "y", 36);
    for (let k = 0; k < 28; k++) {
      const a = (k * tau) / 28;
      block(
        dial,
        0.029 * sin(a),
        0.017,
        0.029 * cos(a),
        0.003,
        0.009,
        0.002,
        k % 7 ? 0x565a59 : 0xac8651,
        0,
        [0, a],
      );
    }
    drum(dial, 0, 0.024, 0, 0.018, 0.002, black, "y", 24);
    block(dial, 0, 0.0251, 0, 0.025, 0.0009, 0.002, edge);
    for (const s of both) stud(dial, 0, 0.025, s * 0.01, 0.003, "y");
  }
  // Fast-focus ring and throw lever, below the ocular rim at handoff.
  ring(p, 0, y, 0.162, 0.051, 0.002, 0xc29556, "z", 40);
  const lever = stage("zoomLever", p, 0, y, 0.159, [0, 0, 0.72]);
  drum(lever, 0, 0.065, 0, 0.005, 0.033, steel, "y", 12);
  drum(lever, 0, 0.083, 0, 0.009, 0.018, black, "y", 16);
  for (let j = 0; j < 3; j++)
    drum(
      lever,
      0,
      0.079 + j * 0.005,
      0,
      0.0095,
      0.002,
      j === 2 ? olive : steel,
      "y",
      16,
    );
  cord(
    p,
    [
      [-0.03, 0.094, 0.134],
      [-0.073, 0.11, 0.137],
      [-0.046, 0.16, 0.143],
      [0, 0.172, 0.138],
    ],
    0.003,
    rubber,
  );
}

function handguard(p, i, end, c) {
  const smg = i === 1,
    dmr = i === 3;
  const len = -end - 0.13,
    mid = end + len * 0.5;
  const slots = [];
  // Recess the inner heat shield behind real through-ports. Shape each
  // outer panel in the -Z/Y plane so both banks of holes share one mesh.
  const step = smg ? 0.033 : dmr ? 0.047 : 0.029;
  for (let a = 0.148; a < -end - step - 0.003; a += step) {
    for (const y of [0.008, -0.02]) {
      const b = a + step - 0.007;
      const offset = smg ? 0.006 : 0;
      slots.push([
        [a, y + 0.003],
        [a + 0.003, y],
        [b - 0.003, y],
        [b, y + 0.003],
        [b + offset, y + 0.009],
        [b + offset - 0.003, y + 0.012],
        [a + offset + 0.003, y + 0.012],
        [a + offset, y + 0.009],
      ]);
    }
  }
  block(p, 0, 0, mid, 0.062, 0.063, len - 0.002, 0x24272a, 0.005, [], matte);
  for (const s of both) {
    const panel = stage("", p, s * 0.034, 0, 0, [0, pi / 2]);
    profile(
      panel,
      [
        [0.132, -0.026],
        [0.137, -0.031],
        [-end - 0.009, -0.031],
        [-end, -0.021],
        [-end, 0.021],
        [-end - 0.008, 0.03],
        [0.137, 0.03],
        [0.132, 0.026],
      ],
      0,
      0.006,
      c,
      0.0008,
      paint,
      slots,
    );
    block(p, 0, s * 0.029, mid, 0.067, 0.014, len, c, 0.004, [], paint);
    for (const z of [end + 0.012, -0.145]) stud(p, s * 0.038, 0, z, 0.004);
    const grip = i === 0 ? -0.296 : smg ? -0.223 : -0.317;
    const rib = smg ? 0.083 : 0.116;
    block(
      p,
      s * 0.039,
      -0.012,
      grip,
      0.009,
      0.039,
      rib,
      black,
      0.004,
      [],
      matte,
    );
    for (let j = -3; j <= 3; j++) {
      const z = grip + (j * rib) / 8;
      block(
        p,
        s * 0.044,
        -0.012,
        z,
        0.004,
        0.032,
        0.005,
        dark,
        0,
        [smg ? -0.32 : 0.24],
        matte,
      );
    }
    if (dmr) {
      // Short bipod folds towards the muzzle, away from the forward hand.
      const x = s * 0.026;
      drum(p, x, -0.039, -0.436, 0.019, 0.025, dark, "x", 18);
      stud(p, s * 0.039, -0.039, -0.436, 0.008);
      link(p, [x, -0.041, -0.435], [x, -0.042, -0.641], 0.008, steel);
      drum(p, x, -0.042, -0.523, 0.012, 0.14, olive, "z", 18);
      for (let k = 0; k < 5; k++)
        drum(p, x, -0.042, -0.585 + k * 0.007, 0.013, 0.003, dark, "z", 18);
      drum(p, x, -0.042, -0.65, 0.016, 0.021, black, "z", 18, matte);
    }
  }
  if (!dmr) {
    const catchZ = smg ? -0.299 : -0.381;
    side(
      p,
      [
        [catchZ - 0.006, -0.024],
        [catchZ + 0.034, -0.029],
        [catchZ + 0.013, -0.054],
        [catchZ + 0.015, -0.081],
        [catchZ, -0.081],
        [catchZ - 0.009, -0.053],
      ],
      0,
      0.049,
      dark,
      0.003,
      poly,
    );
    stud(p, -0.026, -0.044, catchZ + 0.004, 0.005);
  }
}

function saddle(p) {
  // Four capped hulls in a sprung rack, all behind the loading port.
  block(p, -0.041, 0.002, 0.064, 0.013, 0.052, 0.127, black, 0.004, [], poly);
  for (let j = 0; j < 4; j++) {
    const z = 0.018 + 0.03 * j;
    drum(p, -0.054, -0.002, z, 0.011, 0.059, 0xb13c2b, "y", 16, poly);
    drum(p, -0.054, 0.027, z, 0.0114, 0.014, 0xd59e53, "y", 16);
    drum(p, -0.054, 0.034, z, 0.0125, 0.002, 0xecbe73, "y", 16);
    drum(p, -0.054, 0.035, z, 0.004, 0.002, steel, "y", 12);
    ring(p, -0.054, 0.036, z, 0.005, 0.0007, strap, "y", 12);
    drum(p, -0.054, -0.003, z, 0.014, 0.026, dark, "y", 16, matte);
    ring(p, -0.054, -0.012, z, 0.014, 0.0012, olive, "y", 16);
  }
  block(p, 0, -0.069, -0.079, 0.029, 0.002, 0.083, 0x151717, 0, [], matte);
  for (const s of both)
    block(p, s * 0.018, -0.068, -0.079, 0.005, 0.007, 0.094, steel, 0.001);
}

function shuttleRail(p, shuttle, s, smg, dmr) {
  side(
    p,
    [
      [0.009, 0.01],
      [0.126, 0.01],
      [0.138, 0.024],
      [0.019, 0.024],
    ],
    s * 0.036,
    0.006,
    black,
    0.001,
  );
  block(shuttle, s * 0.041, 0.016, 0.052, 0.012, 0.014, 0.06, dark, 0.002);
  for (let k = 0; k < 5; k++)
    block(
      shuttle,
      s * 0.0475,
      0.016,
      0.03 + k * 0.008,
      0.002,
      0.012,
      0.004,
      steel,
      0,
      [0.4],
    );
  block(shuttle, s * 0.047, 0.015, 0.079, 0.009, 0.015, 0.014, edge, 0.002);
  block(shuttle, s * 0.052, 0.015, 0.079, 0.001, 0.002, 0.01, signal);
  if (dmr && s < 0) {
    link(shuttle, [-0.042, 0.015, 0.079], [-0.076, 0.005, 0.091], 0.005, steel);
    orb(shuttle, -0.08, 0.003, 0.092, 0.014, 0.013, 0.013, black, "alloy", 14);
  } else if (smg) {
    drum(shuttle, s * 0.054, 0.017, 0.076, 0.01, 0.012, dark, "x", 16);
    drum(shuttle, s * 0.061, 0.017, 0.076, 0.01, 0.002, signal, "x", 16);
  }
}

function longBody(p, i) {
  const smg = i === 1,
    dmr = i === 3,
    shot = i === 2,
    c = colors[i],
    front = smg ? -0.352 : shot ? -0.563 : dmr ? -0.672 : -0.512;
  back(p, smg, dmr);
  // A separate shuttle gives the first-person view a moving silhouette at
  // each shot, while keeping the sight, stock and authored grip stationary.
  const shuttle = stage("shuttle", p);
  side(
    p,
    [
      [-0.028, -0.045],
      [-0.019, -0.077],
      [-0.009, -0.085],
      [0.08, -0.085],
      [0.079, -0.073],
      [0.002, -0.073],
      [-0.008, -0.066],
      [-0.011, -0.042],
    ],
    0,
    0.019,
    black,
    0.002,
    poly,
  );
  side(
    p,
    [
      [0.026, -0.029],
      [0.025, -0.045],
      [0.032, -0.058],
      [0.046, -0.067],
      [0.037, -0.067],
      [0.019, -0.052],
      [0.015, -0.031],
    ],
    0,
    0.012,
    steel,
    0.0015,
  );
  side(
    p,
    [
      [-0.17, 0.02],
      [0.127, 0.021],
      [0.159, 0.002],
      [0.14, -0.04],
      [0.088, -0.047],
      [0.06, -0.026],
      [-0.005, -0.028],
      [-0.03, -0.069],
      [-0.128, -0.068],
      [-0.15, -0.037],
    ],
    0,
    0.062,
    shot ? dark : c,
    0.004,
    paint,
  );
  block(
    p,
    0,
    0.012,
    -0.003,
    0.072,
    0.043,
    0.3,
    shot ? 0x363a3b : c,
    0.007,
    [],
    paint,
  );
  side(
    p,
    [
      [0.062, -0.033],
      [0.114, -0.038],
      [0.154, -0.158],
      [0.095, -0.168],
      [0.081, -0.095],
    ],
    0,
    0.049,
    black,
    0.005,
    matte,
  );
  for (const s of both) {
    block(
      p,
      s * 0.036,
      0.002,
      -0.01,
      0.005,
      0.012,
      0.262,
      smg ? dark : steel,
      0.001,
    );
    if (!shot || s === 1) shuttleRail(p, shuttle, s, smg, dmr);
    for (const [y, z] of [
      [0.018, -0.115],
      [-0.017, 0.102],
      [-0.02, 0.022],
      [-0.023, -0.027],
    ])
      stud(p, s * 0.034, y, z, 0.0048);
    if (!shot || s === 1) {
      drum(p, s * 0.036, -0.023, 0.038, 0.01, 0.009, dark, "x", 16);
      block(p, s * 0.038, -0.025, 0.055, 0.008, 0.012, 0.036, black, 0.002, [
        0.21,
      ]);
      block(p, s * 0.042, -0.025, 0.055, 0.002, 0.003, 0.025, signal, 0, [
        0.21,
      ]);
      stud(p, s * 0.042, -0.023, 0.038, 0.005);
    }
    marked(p, s * 0.033, -0.03, -0.122, black);
    if (!shot) {
      // Flared magazine well with a bright lip and ribbed latch.
      side(
        p,
        [
          [-0.135, -0.055],
          [-0.025, -0.055],
          [-0.025, -0.073],
          [-0.13, -0.071],
        ],
        s * 0.032,
        0.007,
        dark,
        0.002,
        poly,
      );
      block(p, s * 0.036, -0.064, -0.079, 0.002, 0.003, 0.095, steel);
      block(p, s * 0.037, -0.021, -0.036, 0.007, 0.023, 0.024, dark, 0.002);
      for (let k = -2; k <= 2; k++)
        block(
          p,
          s * 0.041,
          -0.022,
          -0.036 + k * 0.004,
          0.002,
          0.014,
          0.0015,
          k === 0 ? edge : black,
        );
    }
    for (let j = 0; j < 5; j++)
      block(
        p,
        s * 0.027,
        -0.083 - 0.011 * j,
        0.109 + j * 0.003,
        0.003,
        0.002,
        0.034,
        dark,
        0,
        [0.16],
      );
  }
  const mount = smg ? 0.144 : 0.15;
  block(p, 0, 0.024, mount, 0.081, 0.026, 0.024, dark, 0.004);
  block(p, 0, 0.012, mount + 0.009, 0.053, 0.034, 0.021, black, 0.004);
  // Inset plate on the part nearest the player's eye. Slight variations in
  // the inlays keep the families readable even under a matched livery.
  block(p, 0, 0.024, mount + 0.02, 0.038, 0.016, 0.004, dark, 0.001);
  for (let k = -3; k <= 3; k++)
    block(
      p,
      k * 0.0046,
      0.023,
      mount + 0.0222,
      0.0018,
      0.007,
      0.0008,
      k === i - 2 ? signal : black,
    );
  for (const s of both) {
    stud(p, s * 0.031, 0.03, mount + 0.014, 0.003, "z", 0.002);
    block(
      p,
      s * 0.028,
      0.035,
      mount - 0.009,
      0.009,
      0.004,
      0.021,
      steel,
      0.0008,
    );
  }
  for (const s of both) {
    block(p, s * 0.044, 0.026, mount, 0.024, 0.017, 0.027, black, 0.003, [
      0,
      s * 0.24,
    ]);
    for (let j = -1; j <= 1; j++)
      block(
        p,
        s * 0.046 + j * 0.005,
        0.026,
        mount + 0.014,
        0.002,
        0.012,
        0.003,
        steel,
      );
    stud(p, s * 0.028, 0.019, 0.164, 0.0039, "z");
  }
  block(p, 0, 0.033, -0.014, 0.046, 0.013, 0.29, black, 0.002);
  if (!shot) ridges(p, 0, 0.041, -0.15, 23, 0.0128, 0.049, dmr ? steel : dark);
  if (shot) {
    saddle(p);
    // Low ventilated barrel rib rather than a rifle optic rail.
    block(p, 0, 0.037, -0.195, 0.019, 0.008, 0.596, black, 0.002);
    for (let j = 0; j < 11; j++) {
      const z = -0.481 + j * 0.031;
      block(p, 0, 0.03, z, 0.013, 0.012, 0.013, steel);
      block(p, 0, 0.041, z, 0.012, 0.001, 0.006, dark);
    }
    for (const s of both) {
      block(p, s * 0.016, 0.039, -0.014, 0.007, 0.006, 0.288, dark, 0.001);
      for (let k = 0; k < 12; k++)
        block(
          p,
          s * 0.016,
          0.042,
          -0.137 + 0.021 * k,
          0.005,
          0.001,
          0.006,
          k === 11 ? signal : black,
        );
    }
    drum(p, 0, 0.003, -0.357, 0.025, 0.492, 0x424242, "z", 28);
    drum(p, 0, -0.048, -0.312, 0.022, 0.395, black, "z", 20);
    drum(p, 0, 0.003, -0.59, 0.028, 0.048, steel, "z", 24);
    for (const k of [-0.48, -0.17])
      block(p, 0, -0.024, k, 0.039, 0.052, 0.032, black, 0.004);
    block(p, 0, 0.038, -0.556, 0.014, 0.024, 0.023, black, 0.002);
    block(p, 0, 0.05, -0.556, 0.006, 0.007, 0.018, signal, 0.001, [], light);
    for (const s of both) {
      block(p, s * 0.027, 0.048, 0.107, 0.011, 0.024, 0.019, black, 0.001);
      drum(p, s * 0.027, 0.056, 0.117, 0.0022, 0.001, bone, "z", 12, light);
    }
    for (let k = 0; k < 3; k++) {
      const z = -0.377 - 0.033 * k;
      ring(p, 0, 0.003, z, 0.025, 0.0018, k === 0 ? olive : steel, "z", 24);
    }
  } else {
    const end = smg ? -0.3 : dmr ? -0.46 : -0.414;
    const len = -end - 0.13;
    handguard(p, i, end, c);
    drum(p, 0, 0, end - 0.035, 0.016, 0.17, steel, "z", 24);
    drum(p, 0, 0, front, 0.027, dmr ? 0.242 : 0.1, black, "z", 32);
    const tip = front - (dmr ? 0.121 : 0.05);
    ring(p, 0, 0, tip, 0.022, 0.003, steel, "z", 28);
    drum(p, 0, 0, tip - 0.001, 0.016, 0.002, 0x101314, "z", 28, matte);
    for (let j = 0; j < 4; j++)
      drum(p, 0, 0, front + 0.014 + j * 0.007, 0.0285, 0.0036, dark, "z", 24);
    ridges(p, 0, 0.04, end + 0.005, Math.floor(len / 0.0128), 0.0128, 0.05);
    block(p, 0, 0.053, end + 0.027, 0.046, 0.021, 0.048, black, 0.004);
    if (!dmr) {
      for (const s of both)
        block(
          p,
          s * 0.018,
          0.057,
          end + 0.018,
          0.005,
          0.018,
          0.014,
          dark,
          0.001,
          [0, 0, s * 0.15],
        );
      block(p, 0, 0.06, end + 0.018, 0.004, 0.012, 0.009, steel);
      reflex(p, smg);
    } else telescope(p);
  }
}
function handgun(p) {
  const top = stage("shuttle", p);
  side(
    p,
    [
      [-0.161, -0.015],
      [-0.16, 0.012],
      [0.055, 0.01],
      [0.066, -0.027],
      [0.096, -0.154],
      [0.041, -0.154],
      [0.016, -0.074],
      [0.019, -0.049],
      [0.008, -0.027],
      [-0.081, -0.024],
    ],
    0,
    0.047,
    0x383c39,
    0.004,
    poly,
  );
  // A real cutout in the translating slide. The fixed chamber shows
  // through until the slide reaches the backstop and exposes the well.
  const section = [
    [-0.026, 0.002],
    [-0.026, 0.038],
    [-0.018, 0.046],
    [0.018, 0.046],
    [0.026, 0.038],
    [0.026, 0.002],
  ];
  profile(top, section, -0.113, 0.106, colors[4], 0.0011);
  profile(top, section, 0.024, 0.062, colors[4], 0.0011);
  for (const s of both) {
    block(top, s * 0.021, 0.02, -0.033, 0.012, 0.039, 0.064, colors[4], 0.002);
    block(top, s * 0.018, 0.04, -0.033, 0.005, 0.01, 0.068, dark, 0.001);
    block(top, s * 0.024, 0.044, -0.1, 0.003, 0.003, 0.042, steel, 0, [
      0,
      0,
      pi / 4,
    ]);
  }
  block(top, 0, 0.046, -0.113, 0.033, 0.004, 0.088, dark, 0.001);
  block(top, 0, 0.046, 0.023, 0.033, 0.004, 0.048, dark, 0.001);
  block(p, 0, 0.027, -0.038, 0.028, 0.034, 0.046, 0x938c7a, 0.003);
  block(p, 0, 0.012, 0.012, 0.03, 0.004, 0.061, black, 0, [], matte);
  drum(p, 0, 0.018, 0.008, 0.005, 0.033, 0x424b50, "z", 16);
  for (let i = 0; i < 4; i++)
    block(p, 0.01, 0.044, -0.05 + 0.0034 * i, 0.005, 0.0004, 0.001, black);
  side(
    p,
    [
      [-0.079, -0.018],
      [-0.077, -0.047],
      [-0.065, -0.064],
      [-0.049, -0.069],
      [0.023, -0.072],
      [0.02, -0.058],
      [-0.044, -0.059],
      [-0.059, -0.055],
      [-0.065, -0.044],
      [-0.067, -0.017],
    ],
    0,
    0.022,
    black,
    0.002,
    poly,
  );
  side(
    p,
    [
      [-0.038, -0.021],
      [-0.035, -0.038],
      [-0.024, -0.052],
      [-0.013, -0.053],
      [-0.022, -0.043],
      [-0.026, -0.036],
      [-0.025, -0.02],
    ],
    0,
    0.012,
    steel,
    0.001,
  );
  for (const s of both) {
    drum(p, s * 0.025, -0.026, 0.022, 0.0068, 0.0044, dark, "x", 24);
    stud(p, s * 0.028, -0.026, 0.022, 0.004, "x", 0.003);
    block(p, s * 0.026, -0.019, -0.099, 0.008, 0.013, 0.116, dark, 0.002);
    for (let i = 0; i < 5; i++)
      block(
        p,
        s * 0.03,
        -0.019,
        -0.143 + i * 0.011,
        0.002,
        0.009,
        0.004,
        black,
      );
    for (let i = 0; i < 3; i++)
      block(
        p,
        s * 0.036,
        -0.019,
        -0.012 + i * 0.007,
        0.002,
        0.008,
        0.002,
        steel,
      );
  }
  drum(p, 0, 0.025, -0.131, 0.011, 0.079, steel, "z", 20);
  ring(p, 0, 0.025, -0.171, 0.009, 0.0022, black, "z", 20);
  for (let i = 0; i < 7; i++)
    block(top, 0, 0.048, -0.128 + i * 0.008, 0.027, 0.001, 0.002, black);
  for (let i = 0; i < 5; i++)
    block(top, 0, 0.048, 0.004 + i * 0.008, 0.017, 0.0014, 0.003, black);
  for (const s of both) {
    for (let i = 0; i < 11; i++) {
      const z = i < 6 ? 0.039 - 0.008 * i : -0.12 - (i - 6) * 0.008;
      block(top, s * 0.0272, 0.02, z, 0.002, 0.032, 0.004, black, 0, [
        i < 6 ? 0.26 : -0.19,
      ]);
    }
    block(
      p,
      s * 0.024,
      -0.098,
      0.051,
      0.009,
      0.095,
      0.053,
      black,
      0.004,
      [-0.25],
      matte,
    );
    stud(p, s * 0.029, -0.063, 0.045, 0.0045);
    block(p, s * 0.031, -0.018, -0.004, 0.009, 0.011, 0.046, dark, 0.002);
    block(top, s * 0.018, 0.054, 0.03, 0.014, 0.018, 0.024, black, 0.002);
    drum(top, s * 0.017, 0.057, 0.042, 0.0022, 0.001, bone, "z", 12, light);
    ring(top, s * 0.017, 0.057, 0.042, 0.0036, 0.0007, steel, "z", 14);
    block(top, s * 0.018, 0.048, 0.044, 0.01, 0.002, 0.005, dark);
    stud(top, s * 0.018, 0.031, 0.055, 0.003, "z", 0.002);
    for (let k = 0; k < 6; k++) {
      block(
        p,
        s * 0.0285,
        -0.069 - k * 0.013,
        0.045 + k * 0.003,
        0.003,
        0.005,
        0.044,
        steel,
        0.001,
        [-0.25],
      );
    }
  }
  block(top, 0, 0.026, 0.055, 0.037, 0.026, 0.005, black, 0.002);
  for (let k = -3; k < 4; k++)
    block(top, 0, 0.025 + k * 0.0025, 0.058, 0.022, 0.001, 0.001, steel);
  drum(top, 0, 0.028, 0.0585, 0.0035, 0.002, black, "z", 12);
  block(top, 0, 0.028, 0.0598, 0.004, 0.001, 0.0007, signal);
  block(top, 0, 0.053, -0.15, 0.008, 0.015, 0.017, black, 0.001);
  drum(top, 0, 0.058, -0.141, 0.002, 0.001, signal, "z", 12, light);
  block(p, 0, -0.033, -0.116, 0.048, 0.023, 0.07, black, 0.004);
}
export const frontZ = [-0.296, -0.223, -0.282, -0.317, -0.008];
export function prop(p, i) {
  if (i === 4) handgun(p);
  else longBody(p, i);
}
function moving(p, i) {
  if (i === 2) {
    const piece = stage("slide", p, 0, -0.052, -0.279);
    block(piece, 0, 0, 0, 0.078, 0.068, 0.193, colors[i], 0.011, [], paint);
    for (let k = -5; k <= 5; k++)
      block(
        piece,
        0,
        -0.004,
        k * 0.015,
        0.083 + Math.abs(k) * 0.001,
        0.07,
        0.007,
        0x5f412c,
        0.003,
        [],
        poly,
      );
    for (const s of both) {
      block(
        piece,
        0,
        -0.005,
        s * 0.089,
        0.087,
        0.075,
        0.012,
        dark,
        0.004,
        [],
        matte,
      );
      for (const a of both) stud(piece, a * 0.044, -0.005, s * 0.089, 0.0047);
    }
  } else {
    const x = i === 4,
      smg = i === 1,
      mag = stage("cassette", p, 0, x ? -0.156 : -0.051, x ? 0.065 : -0.077);
    if (x) {
      block(mag, 0, 0, 0, 0.052, 0.017, 0.065, dark, 0.003);
      block(mag, 0, 0.067, -0.015, 0.032, 0.131, 0.037, steel, 0.003, [-0.22]);
      for (let k = 0; k < 3; k++)
        drum(
          mag,
          -0.016,
          0.045 + k * 0.017,
          -0.01 - k * 0.004,
          0.003,
          0.002,
          black,
          "x",
          12,
        );
      return;
    }
    const h = i === 3 ? 0.114 : 0.182,
      w = smg ? 0.052 : 0.095;
    const curve = (t) => 0.003 - h * 0.18 * t * (0.68 + 0.32 * t);
    loft(
      mag,
      [1, 0.96, 0.93, 0.76, 0.68, 0.61, 0.46, 0.32, 0.15, 0.07, 0].map((t) => [
        -t * h,
        0.023,
        w * 0.5,
        0,
        curve(t),
        0.23,
      ]),
      smg ? 0x494b42 : i === 3 ? 0x4b4d43 : 0x403e37,
      poly,
      24,
    );
    for (const s of both) {
      for (let k = -1; k <= 1; k++)
        block(
          mag,
          s * 0.0235,
          -h * 0.56,
          curve(0.56) + k * w * 0.26,
          0.004,
          h * 0.79,
          0.005,
          dark,
          0.001,
          [0.18],
        );
      for (let j = 0; j < (i === 3 ? 3 : 5); j++) {
        const t = 0.22 + j * 0.102;
        drum(
          mag,
          s * 0.023,
          -t * h,
          curve(t) + w * 0.13,
          smg ? 0.0027 : 0.0042,
          0.002,
          black,
          "x",
          10,
        );
        drum(
          mag,
          s * 0.024,
          -t * h,
          curve(t) + w * 0.13,
          smg ? 0.0017 : 0.0028,
          0.001,
          0xb78e54,
          "x",
          10,
        );
      }
    }
    block(mag, 0, -h, curve(1), 0.052, 0.014, w + 0.007, dark, 0.002, [0.18]);
    block(
      mag,
      0,
      -h + 0.016,
      curve(0.91),
      0.05,
      0.01,
      w + 0.002,
      smg ? 0xb47c45 : i === 3 ? 0x82917b : 0xb1a380,
      0.001,
      [0.18],
      poly,
    );
    block(mag, 0, -0.003, 0.002, 0.047, 0.012, w, black, 0.002, [0.18], poly);
    block(mag, 0, 0.009, 0.004, 0.038, 0.018, w * 0.8, steel, 0.003, [0.18]);
    for (const s of both) {
      block(
        mag,
        s * 0.0245,
        -h * 0.731,
        curve(0.731),
        0.002,
        0.008,
        w,
        olive,
        0.0006,
        [0.18],
      );
      for (let k = 0; k < 5; k++)
        block(
          mag,
          s * 0.026,
          -h * 0.731,
          k * 0.006 + curve(0.731) - 0.012,
          0.002,
          0.006,
          0.002,
          k === 0 ? signal : bone,
          0,
          [0.18],
        );
    }
  }
}
export async function generate() {
  for (let i = 0; i < 5; i++) {
    const s = stage("body");
    prop(s, i);
    moving(s, i);
    await writeModel(s, ["ar", "vx", "m12", "s82", "p17"][i], {
      distance: 0.119,
      ao: 94,
    });
  }
}

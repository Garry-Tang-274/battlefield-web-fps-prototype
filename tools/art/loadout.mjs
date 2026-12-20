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
  for (let i = 0; i < count; i++) {
    const dz = z + i * gap;
    block(p, x, y, dz, width, 0.009, gap * 0.61, c, 0.00135);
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
    for (const s of both)
      block(p, s * 0.022, -0.016, t - 0.053, 0.012, 0.043, 0.154, dark, 0.003);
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
  const oct = (w, h, b) =>
    [
      [-w, -h + b],
      [-w + b, -h],
      [w - b, -h],
      [w, -h + b],
      [w, h - b],
      [w - b, h],
      [-w + b, h],
      [-w, h - b],
    ].map(([x, k]) => [x, k + y]);
  const shell = compact ? 0x363c3d : 0x625f53;
  block(p, 0, 0.053, z, 0.073, 0.032, 0.122, black, 0.004, [], paint);
  block(p, 0, 0.066, z, 0.067, 0.022, 0.109, dark, 0.004);
  for (const s of both) {
    block(p, s * 0.036, 0.049, z, 0.008, 0.023, 0.112, steel, 0.002);
    for (const k of [-0.04, 0.04])
      stud(p, s * 0.042, 0.048, z + k, 0.006, "x", 0.006);
  }
  profile(p, oct(r + 0.009, h + 0.009, 0.014), z, 0.049, shell, 0.0015, paint, [
    oct(r, h, 0.011).reverse(),
  ]);
  profile(
    p,
    oct(r + 0.003, h + 0.003, 0.012),
    z + 0.012,
    0.04,
    black,
    0.0009,
    poly,
    [oct(r - 0.005, h - 0.005, 0.009).reverse()],
  );
  profile(
    p,
    oct(r + 0.001, h + 0.001, 0.012),
    z + 0.0324,
    0.002,
    steel,
    0.0003,
    "alloy",
    [oct(r - 0.002, h - 0.002, 0.01).reverse()],
  );
  for (const s of both) {
    block(
      p,
      s * (r + 0.009),
      y - 0.013,
      z,
      0.006,
      0.033,
      0.038,
      shell,
      0.0015,
      [],
      paint,
    );
    stud(p, s * (r + 0.013), y - 0.009, z, 0.0056);
    for (const yy of [y - h + 0.001, y + h - 0.0003])
      stud(p, s * (r - 0.002), yy, z + 0.025, 0.0026, "z");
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
    block(
      p,
      i * 0.019,
      y - h - 0.009,
      z + 0.0707,
      0.0065,
      0.001,
      0.0003,
      i === 0 ? signal : bone,
    );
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
  if (!compact) {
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
    block(p, 0, y + h + 0.0106, z - 0.005, 0.032, 0.0007, 0.009, black);
    for (let i = -2; i <= 2; i++)
      block(
        p,
        i * 0.0045,
        y + h + 0.0111,
        z - 0.005,
        0.002,
        0.0003,
        0.005,
        i === -2 ? signal : bone,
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
      0.0007,
      [0, 0, a],
    );
  }
  for (const [x, dy, ax] of [
    [0, 0.045, "y"],
    [-0.042, 0, "x"],
    [0.042, 0, "x"],
  ]) {
    drum(p, x, y + dy, -0.018, 0.026, 0.043, black, ax, 28);
    for (let i = 0; i < 5; i++)
      drum(
        p,
        x * (1 + i * 0.096),
        y + dy * (1 + i * 0.096),
        -0.018,
        0.028,
        0.0025,
        steel,
        ax,
        28,
      );
  }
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
    side(
      p,
      [
        [0.019, 0.011],
        [0.12, 0.011],
        [0.133, 0.022],
        [0.031, 0.022],
      ],
      s * 0.036,
      0.006,
      black,
      0.001,
    );
    block(shuttle, s * 0.041, 0.016, 0.064, 0.012, 0.014, 0.052, dark, 0.003);
    for (let k = 0; k < 4; k++)
      block(
        shuttle,
        s * 0.0475,
        0.016,
        0.052 + k * 0.009,
        0.002,
        0.012,
        0.004,
        steel,
        0.0008,
        [0.4],
      );
    block(shuttle, s * 0.047, 0.014, 0.084, 0.009, 0.015, 0.012, edge, 0.002);
    block(shuttle, s * 0.052, 0.014, 0.084, 0.001, 0.002, 0.008, signal);
    for (const [y, z] of [
      [0.018, -0.115],
      [-0.017, 0.102],
      [-0.02, 0.022],
      [-0.023, -0.027],
    ])
      stud(p, s * 0.034, y, z, 0.0048);
    block(p, s * 0.035, -0.025, 0.062, 0.008, 0.013, 0.039, black, 0.002, [
      0.35,
    ]);
    block(p, s * 0.041, -0.025, 0.062, 0.002, 0.003, 0.025, signal, 0, [0.35]);
    marked(p, s * 0.033, -0.03, -0.122, black);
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
  ridges(p, 0, 0.041, -0.15, 23, 0.0128, 0.049, dmr ? steel : dark);
  if (shot) {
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
    const len = -end - 0.13,
      mid = end + len * 0.5;
    block(p, 0, 0, mid, 0.074, 0.071, len, c, 0.011, [], paint);
    drum(p, 0, 0, end - 0.035, 0.016, 0.17, steel, "z", 24);
    drum(p, 0, 0, front, 0.027, dmr ? 0.242 : 0.1, black, "z", 32);
    const tip = front - (dmr ? 0.121 : 0.05);
    ring(p, 0, 0, tip, 0.022, 0.003, steel, "z", 28);
    drum(p, 0, 0, tip - 0.001, 0.016, 0.002, 0x101314, "z", 28, matte);
    for (let j = 0; j < 4; j++)
      drum(p, 0, 0, front + 0.014 + j * 0.007, 0.0285, 0.0036, dark, "z", 24);
    for (const s of both) {
      for (let j = 0; j < (smg ? 5 : 9); j++) {
        const z = -0.161 - 0.027 * j;
        for (const y of [0.016, -0.016])
          block(
            p,
            s * 0.0374,
            y,
            z,
            0.0015,
            0.0115,
            0.022,
            black,
            0.0006,
            [0.08],
            matte,
          );
        block(p, s * 0.038, 0, z, 0.002, 0.003, 0.019, steel);
      }
      for (const z of [end + 0.012, -0.145])
        stud(p, s * 0.038, 0.006, z, 0.004);
      block(
        p,
        s * 0.041,
        -0.006,
        end + 0.067,
        0.012,
        0.031,
        0.099,
        black,
        0.002,
      );
      for (let j = 0; j < 8; j++)
        block(
          p,
          s * 0.049,
          -0.006,
          end + 0.026 + 0.0117 * j,
          0.007,
          0.032,
          0.0065,
          dark,
          0.001,
        );
    }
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
  block(top, 0, 0.023, -0.056, 0.052, 0.047, 0.221, colors[4], 0.005);
  block(top, 0, 0.044, -0.055, 0.04, 0.008, 0.201, dark, 0.002);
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
  block(top, 0, 0.048, -0.034, 0.021, 0.002, 0.036, steel, 0.0008);
  for (let i = 0; i < 7; i++)
    block(top, 0, 0.048, -0.128 + i * 0.008, 0.027, 0.001, 0.002, black);
  for (let i = 0; i < 5; i++)
    block(top, 0, 0.048, 0.004 + i * 0.008, 0.017, 0.0014, 0.003, black);
  for (const s of both) {
    for (let i = 0; i < 11; i++) {
      const z = i < 6 ? 0.039 - 0.008 * i : -0.12 - (i - 6) * 0.008;
      block(top, s * 0.026, 0.023, z, 0.002, 0.035, 0.004, black, 0.0008, [
        0.26,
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
        0.084,
        0.068,
        0.007,
        0x5f412c,
        0.003,
        [],
        poly,
      );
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
    for (let k = 0; k < 3; k++)
      block(
        mag,
        0,
        (-h * (k + 0.5)) / 3,
        k * -0.011,
        0.047,
        h / 3 + 0.01,
        w,
        black,
        0.004,
        [0.18],
        poly,
      );
    for (const s of both) {
      for (let k = -1; k <= 1; k++)
        block(
          mag,
          s * 0.024,
          -h * 0.56,
          -0.013 + k * w * 0.25,
          0.004,
          h * 0.79,
          0.005,
          steel,
          0.001,
          [0.18],
        );
    }
    block(mag, 0, -h, -0.025, 0.052, 0.014, w + 0.007, dark, 0.002, [0.18]);
    block(mag, 0, 0.009, 0.004, 0.038, 0.018, w * 0.8, steel, 0.003, [0.18]);
    for (const s of both) {
      block(
        mag,
        s * 0.0245,
        -h * 0.731,
        -0.019,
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
          k * 0.006 - 0.024,
          0.002,
          0.006,
          0.002,
          k === 0 ? signal : bone,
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

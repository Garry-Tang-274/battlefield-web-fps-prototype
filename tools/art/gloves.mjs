import {
  stage,
  vec,
  block,
  drum,
  link,
  ring,
  cord,
  orb,
  loft,
  writeModel,
  pi,
  tau,
  both,
} from "./sculpt.mjs";
const { sin, cos, abs } = Math;
const dark = 0x272a27,
  leather = 0x383b35,
  sand = 0x837962,
  thread = 0xc3b490,
  leaves = 0x6b6d54;
const textile = "canvas",
  hard = "polymer",
  hide = "rubber";

export function fold(p, a, b, r, R, c, mat = "camo", n = 22, m = 22) {
  const start = vec(...a),
    end = vec(...b),
    length = start.distanceTo(end);
  const group = stage("", p, ...a);
  group.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(start).normalize());
  const rows = [[0, 0.001, 0.001]];
  for (let i = 0; i <= m; i++) {
    const f = i / m,
      rad =
        (r * (1 - f) + R * f) *
        (0.88 + 0.19 * Math.sin(pi * f) + 0.045 * sin(f * 39));
    rows.push([f * length, rad, rad * 0.94]);
  }
  rows.push([length, 0.001, 0.001]);
  loft(group, rows, c, mat, n, (v, t, k) => {
    const f = (k - 1) / m;
    const wrinkle =
      sin(f * 32 + sin(t * 2 + f * 9) * 1.6 + t) +
      sin(t * 6 - f * 8) * 0.43 +
      sin(f * 43 + sin(t) * 2.4) * 0.42;
    const gain = 1 + wrinkle * 0.077;
    v.x *= gain;
    v.z *= gain;
    v.y += sin(t * 3 + f * 25) * 0.06 * r;
  });
  return group;
}

function fieldWatch(p, point) {
  const a = stage("", p, ...point, [-1.014, -0.59, 0.31]);
  drum(a, 0, 0, 0.003, 0.049, 0.026, 0x292c29, "z", 48, hard);
  drum(a, 0, 0, 0.018, 0.043, 0.011, 0x696962, "z", 48);
  ring(a, 0, 0, 0.023, 0.042, 0.0035, 0x242729, "z", 48, hard);
  drum(a, 0, 0, 0.024, 0.038, 0.004, 0x142321, "z", 48, "visor");
  ring(a, 0, 0, 0.028, 0.034, 0.0008, 0x8c9c80, "z", 48);
  for (let i = 0; i < 48; i++) {
    const t = (i * tau) / 48;
    block(
      a,
      0.04 * sin(t),
      0.04 * cos(t),
      0.026,
      0.001,
      0.004,
      0.0015,
      i % 4 ? dark : thread,
      0,
      [0, 0, -t],
    );
    if (i % 4 === 0)
      block(
        a,
        0.029 * sin(t),
        0.029 * cos(t),
        0.028,
        0.0027,
        0.0063,
        0.001,
        0xcceae0,
        0,
        [0, 0, -t],
        "glint",
      );
  }
  for (const d of both) {
    for (const x of [-0.03, 0.03])
      block(
        a,
        x,
        d * 0.037,
        0.001,
        0.018,
        0.026,
        0.024,
        leather,
        0.003,
        [],
        hard,
      );
    drum(a, 0, d * 0.046, -0.004, 0.006, 0.046, 0x767b6f, "x", 10);
    drum(a, d * 0.05, 0, 0.003, 0.009, 0.008, 0x7a7f74, "x", 20);
    drum(a, d * 0.054, 0, 0.003, 0.0068, 0.003, dark, "x", 18, hide);
    for (const y of [-0.017, 0.017]) {
      block(a, d * 0.047, y, 0.004, 0.011, 0.013, 0.013, dark, 0.003, [], hard);
      drum(
        a,
        d * 0.052,
        y,
        0.004,
        0.004,
        0.004,
        d * y > 0 ? 0xc78c46 : 0x827e72,
        "x",
      );
    }
  }
  for (let k = 0; k < 64; k++) {
    const t = (tau * k) / 64;
    block(
      a,
      0.0468 * sin(t),
      0.0468 * cos(t),
      0.016,
      0.0022,
      0.0036,
      0.013,
      k % 4 ? dark : 0x605f57,
      0,
      [0, 0, -t],
    );
  }
  // Separate hands: motion is driven by time elapsed in the current match.
  const hour = stage("hour", a, 0, 0, 0.028);
  const minute = stage("minute", a, 0, 0, 0.029);
  const second = stage("second", a, 0, 0, 0.03);
  link(hour, [0, -0.004, 0], [0, 0.017, 0], 0.0021, 0xe7dfac, hard);
  link(minute, [0, -0.005, 0], [0, 0.024, 0], 0.0016, 0xc2d3c8, hard);
  link(second, [0, -0.009, 0], [0, 0.028, 0], 0.0008, 0xfa8534, "glint");
  drum(a, 0, 0, 0.031, 0.0023, 0.002, 0xefa255, "z", 12);
}

function wrist(p, left) {
  const a = left ? [-0.079, -0.088, 0.069] : [0.041, -0.126, 0.176];
  const b = left ? [-0.331, -0.409, 0.78] : [0.319, -0.389, 0.62];
  const q = stage("", p, ...a);
  q.quaternion.setFromUnitVectors(
    vec(0, 1, 0),
    vec(...b)
      .sub(vec(...a))
      .normalize(),
  );
  const section = vec(...a)
    .lerp(vec(...b), 0.127)
    .toArray();
  fold(p, section, b, 0.084, 0.099, leaves, "camo", 36, 44);
  const k = vec(...a).distanceTo(vec(...section));
  loft(
    q,
    [
      [-0.037, 0.001, 0.001],
      [-0.023, 0.042, 0.037],
      [0, 0.056, 0.049],
      [0.015, 0.063, 0.055],
      [0.062, 0.056, 0.051],
      [k, 0.067, 0.057],
      [k + 0.064, 0.069, 0.067],
    ],
    leather,
    hide,
    36,
  );
  const off = k - 0.013;
  for (let i = 0; i < 3; i++)
    ring(
      q,
      0,
      0.017 + 0.011 * i,
      0,
      0.0585 - 0.0012 * i,
      0.002,
      i === 0 ? 0x625f4f : leather,
      "y",
      32,
      hide,
    );
  drum(q, 0, off, 0, 0.068, 0.064, 0x555346, "y", 40, textile);
  for (const y of [off - 0.027, off + 0.027])
    ring(q, 0, y, 0, 0.068, 0.0015, 0x87806a, "y", 40, textile);
  for (let j = 0; j < 42; j++) {
    const t = (j * tau) / 42;
    block(
      q,
      cos(t) * 0.067,
      off,
      sin(t) * 0.067,
      0.004,
      0.034,
      0.004,
      0x3c4037,
      0,
      [0, -t],
      hide,
    );
  }
  const dir = left ? -1 : 1;
  block(q, dir * 0.066, off, 0, 0.012, 0.037, 0.07, leather, 0.004, [], hide);
  block(
    q,
    dir * 0.073,
    off,
    0,
    0.004,
    0.024,
    0.05,
    0x585749,
    0.001,
    [],
    textile,
  );
  for (let j = -1; j <= 1; j++)
    block(
      q,
      dir * 0.076,
      off,
      0.009 * j,
      0.001,
      0.015,
      0.004,
      j === 1 ? 0xe4a044 : thread,
      0,
      [-0.48],
      textile,
    );
  ring(q, 0, k + 0.013, 0, 0.079, 0.009, leaves, "y", 40, textile);
  ring(q, 0, k + 0.023, 0, 0.08, 0.003, dark, "y", 40, textile);
  // A folded keeper breaks the circular sleeve outline. Keep the woven
  // trim clear of the watch and the short support-hand morph envelope.
  const tab = stage("", q, 0, k + 0.037, 0, [0, left ? -1.94 : 1.84]);
  block(tab, 0, 0, 0.08, 0.052, 0.052, 0.011, leather, 0.004, [0.13], textile);
  block(tab, 0, 0, 0.086, 0.047, 0.041, 0.004, leaves, 0.002, [0.13], textile);
  for (let j = -3; j <= 3; j++) {
    for (const s of both)
      block(
        tab,
        j * 0.006,
        s * 0.016,
        0.088 + s * 0.002,
        0.003,
        0.0016,
        0.0008,
        thread,
        0,
        [0.13],
        textile,
      );
  }
  drum(tab, -0.01, 0, 0.09, 0.009, 0.004, dark, "z", 16);
  ring(tab, -0.01, 0, 0.092, 0.0064, 0.0009, sand, "z", 16);
  if (left) {
    const center = vec(...a).lerp(vec(...b), 0.132);
    fieldWatch(p, center.add(vec(-0.031, 0.057, 0.021)).toArray());
    for (let h = 0; h < 2; h++)
      for (let i = 0; i < 46; i++) {
        const a = (i * tau) / 46;
        block(
          q,
          cos(a) * 0.068,
          off + (h ? 1 : -1) * 0.022,
          sin(a) * 0.068,
          0.002,
          0.0013,
          0.004,
          0xb7a383,
          0,
          [0, -a],
          textile,
        );
      }
  }
}
function digits(p, pts, r) {
  const group = stage("", p);
  // One continuous glove panel, with a tapered tip and a gathered fold
  // on either side of the sewn joints. Preserve the index centreline:
  // the runtime picks *connected* pieces for its three trigger poses.
  const steps = 6 * (pts.length - 1);
  const tube = cord(group, pts, r, sand, textile, 12, steps).geometry;
  const { position, normal } = tube.attributes;
  for (let j = 0; j <= steps; j++) {
    const t = j / steps;
    const gather = j % 6 === 4 ? -0.057 : j % 6 === 3 ? 0.045 : 0;
    const delta = r * (0.085 - 0.19 * t * t + gather);
    for (let k = 0; k <= 12; k++) {
      const i = j * 13 + k;
      position.setXYZ(
        i,
        position.getX(i) + delta * normal.getX(i),
        position.getY(i) + delta * normal.getY(i),
        position.getZ(i) + delta * normal.getZ(i),
      );
    }
    if (j % 6 !== 4) continue;
    const v = tube.parameters.path;
    link(
      group,
      v.getPointAt(t - 0.008).toArray(),
      v.getPointAt(t + 0.008).toArray(),
      r * (1.056 - 0.19 * t * t),
      leather,
      hide,
      12,
    );
  }
  orb(group, ...pts[0], r * 1.1, r * 1.1, r * 1.1, sand, textile, 12);
  orb(group, ...pts.at(-1), r * 0.95, r * 0.96, r * 0.95, leather, hide, 16);
}
function support(root) {
  const p = stage("support", root);
  wrist(p, true);
  orb(p, -0.058, -0.048, 0.003, 0.034, 0.059, 0.084, sand, textile, 26, [0.18]);
  orb(p, -0.05, -0.078, 0.019, 0.047, 0.034, 0.08, leather, hide, 22);
  orb(p, -0.068, -0.066, 0.048, 0.038, 0.044, 0.057, sand, textile, 18);
  // Four individual bent fingers and reinforced knuckles.
  for (let j = 0; j < 4; j++) {
    const z = -0.054 + 0.0325 * j,
      dy = j === 0 ? 0.007 : 0;
    digits(
      p,
      [
        [-0.061, -0.042, z],
        [-0.042, -0.069 + dy, z - 0.005],
        [0.01, -0.07 + dy, z - 0.005],
        [0.049, -0.053, z - 0.002],
        [0.047, -0.012 - 0.003 * j, z + 0.003],
      ],
      0.0165 - j * 0.00055,
    );
    orb(p, -0.085, -0.043, z, 0.012, 0.027, 0.014, dark, hard, 14);
    orb(p, -0.09, -0.043, z, 0.01, 0.021, 0.011, 0x525141, hard, 14);
  }
  digits(
    p,
    [
      [-0.067, -0.051, 0.063],
      [-0.068, -0.004, 0.041],
      [-0.057, 0.016, 0.005],
      [-0.045, 0.021, -0.037],
    ],
    0.021,
  );
  orb(p, -0.069, 0.015, 0.007, 0.014, 0.017, 0.031, leather, hide, 26, [-0.25]);
  // Textured knuckle guard follows the side of the thumb. Its stiff
  // rubber folds stay outside the four-finger unroll on the right.
  const shield = stage("", p, -0.071, 0.022, 0.005, [-0.41, -0.17, -0.76]);
  block(shield, 0, 0, 0, 0.027, 0.01, 0.049, dark, 0.004, [], hide);
  for (let j = -2; j <= 2; j++)
    block(
      shield,
      0,
      0.005,
      j * 0.008,
      0.023 - abs(j) * 0.002,
      0.004,
      0.005,
      j === 2 ? 0xb47d45 : 0x615e4e,
      0.001,
      [0, 0.25],
      hide,
    );
  const cuff = stage("", p, -0.067, -0.018, 0.068, [-0.47]);
  block(cuff, 0, 0, 0, 0.026, 0.034, 0.006, leather, 0.0025, [], hide);
  for (let i = 0; i < 4; i++)
    block(
      cuff,
      0,
      0.011 - i * 0.007,
      0.0038,
      0.018,
      0.0035,
      0.002,
      i === 0 ? 0xb7854c : sand,
      0,
      [0, 0, 0.16],
      hide,
    );
  for (const s of both)
    cord(
      p,
      [
        [-0.067 + s * 0.013, -0.047, 0.081],
        [-0.068 + s * 0.014, -0.028, 0.076],
        [-0.067 + s * 0.014, -0.005, 0.061],
        [-0.064 + s * 0.012, 0.009, 0.045],
      ],
      0.00085,
      thread,
      textile,
      5,
      9,
    );
  cord(
    p,
    [
      [-0.077, 0.009, 0.039],
      [-0.081, 0.022, 0.018],
      [-0.074, 0.027, -0.011],
      [-0.061, 0.027, -0.028],
    ],
    0.0013,
    thread,
    textile,
  );
  for (let j = 0; j < 4; j++) {
    const y = -0.019 - j * 0.006;
    cord(
      p,
      [
        [-0.087, y - 0.012, 0.043],
        [-0.093, y + 0.008, 0.059],
        [-0.085, y - 0.006, 0.081],
      ],
      0.0018,
      0x49493b,
      hide,
      6,
      9,
    );
  }
  block(
    p,
    -0.079,
    0.004,
    0.032,
    0.009,
    0.019,
    0.031,
    0x49483c,
    0.003,
    [0.18, 0, 0.58],
    hide,
  );
  for (let j = 0; j < 3; j++)
    block(
      p,
      -0.084,
      0.013,
      0.025 + j * 0.006,
      0.009,
      0.0028,
      0.003,
      thread,
      0,
      [0.18, 0.15, 0.61],
      textile,
    );
  for (let i = -1; i <= 1; i++)
    block(
      p,
      -0.08,
      0.012,
      0.003 + i * 0.008,
      0.005,
      0.022,
      0.003,
      sand,
      0,
      [0.24],
      hide,
    );
  cord(
    p,
    [
      [-0.094, -0.037, 0.055],
      [-0.098, -0.058, 0.034],
      [-0.093, -0.068, -0.023],
      [-0.083, -0.054, -0.055],
    ],
    0.0018,
    thread,
    textile,
  );
  block(
    p,
    -0.1,
    -0.06,
    0.068,
    0.007,
    0.039,
    0.047,
    leather,
    0.003,
    [0.32, -0.25],
    hide,
  );
  for (let j = -1; j <= 1; j++)
    block(
      p,
      -0.104,
      -0.06,
      0.068 + 0.007 * j,
      0.002,
      0.019,
      0.003,
      thread,
      0,
      [0.03, -0.25],
      textile,
    );
}
function grip(root) {
  const p = stage("grip", root);
  wrist(p, false);
  orb(p, 0.044, -0.096, 0.125, 0.037, 0.063, 0.068, sand, textile, 24, [-0.19]);
  orb(p, 0.016, -0.116, 0.139, 0.045, 0.046, 0.047, leather, hide, 20);
  for (let i = 0; i < 4; i++) {
    const y = -0.066 - 0.023 * i,
      z = 0.096 + 0.008 * i;
    digits(
      p,
      [
        [0.047, y, z],
        [0.028, y, z - 0.031],
        [-0.012, y, z - 0.033],
        [-0.035, y, z - 0.012],
      ],
      0.014,
    );
    orb(p, 0.068, y, z, 0.018, 0.011, 0.029, dark, hard, 12);
  }
  digits(
    p,
    [
      [0.028, -0.085, 0.144],
      [-0.017, -0.065, 0.132],
      [-0.044, -0.052, 0.105],
      [-0.041, -0.039, 0.063],
    ],
    0.019,
  );
  orb(p, -0.042, -0.052, 0.106, 0.016, 0.012, 0.027, leather, hide, 14);
  for (let i = 0; i < 5; i++) {
    const z = 0.076 + i * 0.008;
    block(
      p,
      -0.0615 + abs(i - 2) * 0.001,
      -0.047 - (i - 2) * 0.002,
      z,
      0.008,
      0.02 - abs(i - 2) * 0.002,
      0.005,
      i === 0 ? 0xb17e49 : dark,
      0.0013,
      [0.42, -0.04, 0.13],
      hide,
    );
  }
  for (const s of both)
    cord(
      p,
      [
        [-0.055, -0.039 + s * 0.012, 0.067],
        [-0.058, -0.048 + s * 0.013, 0.094],
        [-0.055, -0.057 + s * 0.013, 0.116],
        [-0.036, -0.065 + s * 0.012, 0.136],
        [-0.01, -0.074 + s * 0.012, 0.15],
      ],
      0.001,
      thread,
      textile,
      5,
      10,
    );
}

// Bake the handheld away from both wrists; the player's support socket
// brings it in only while working a panel or connecting a ship relay.
function handheld(root) {
  const p = stage("terminal", root, 0.64);
  const caseTint = 0x545e58,
    steel = 0x90918a,
    signal = 0xe39138;
  block(p, 0, 0, 0, 0.089, 0.201, 0.051, dark, 0.013, [], hide);
  block(p, 0, 0.01, 0.005, 0.092, 0.173, 0.05, caseTint, 0.008);
  block(p, 0, 0.029, 0.028, 0.087, 0.115, 0.015, 0x20292b, 0.004, [], hide);
  block(p, 0, 0.03, 0.035, 0.078, 0.106, 0.004, 0x67716a, 0.001);
  for (const s of both) {
    block(p, 0, s * 0.09, 0, 0.099, 0.026, 0.063, dark, 0.006, [], hide);
    for (const sign of both) {
      block(
        p,
        sign * 0.041,
        s * 0.086,
        0.021,
        0.019,
        0.033,
        0.031,
        leather,
        0.005,
        [],
        hide,
      );
      drum(p, sign * 0.041, s * 0.088, 0.036, 0.004, 0.003, steel, "z");
      drum(p, sign * 0.041, s * 0.088, 0.038, 0.002, 0.001, dark, "z", 6);
    }
    for (let j = 0; j < 8; j++)
      block(
        p,
        s * 0.045,
        -0.056 + j * 0.014,
        -0.004,
        0.008,
        0.008,
        0.047,
        dark,
        0.002,
        [],
        hide,
      );
  }
  const aerial = stage("", p, -0.027, 0.1, -0.005);
  drum(aerial, 0, 0.007, 0, 0.013, 0.018, steel, "y");
  drum(aerial, 0, 0.027, 0, 0.01, 0.038, dark, "y", 20, hide, 0.013);
  drum(aerial, 0, 0.065, 0, 0.006, 0.049, dark, "y", 20, hide, 0.01);
  drum(aerial, 0, 0.087, 0, 0.0063, 0.004, signal);
  for (let j = 0; j < 4; j++)
    ring(
      aerial,
      0,
      0.016 + j * 0.004,
      0,
      0.011,
      0.0016,
      leather,
      "y",
      18,
      hide,
    );
  for (let i = 0; i < 2; i++) {
    const x = 0.031 - i * 0.028;
    drum(p, x, 0.109, 0.003, 0.011, 0.02, leather, "y", 16, hide);
    ring(p, x, 0.113, 0.003, 0.011, 0.0017, i ? steel : signal, "y");
    block(p, x, 0.116, 0.014, 0.003, 0.006, 0.002, thread);
  }
  // Thumb rocker, ridged guard and a recessed loudspeaker.
  for (let j = -1; j <= 1; j++) {
    block(
      p,
      j * 0.024,
      -0.041,
      0.032,
      0.022,
      0.017,
      0.009,
      j ? dark : signal,
      0.003,
      [],
      hide,
    );
    block(p, j * 0.024, -0.041, 0.037, 0.01, 0.002, 0.001, j ? thread : dark);
  }
  for (let k = -4; k <= 4; k++)
    block(
      p,
      k * 0.006,
      -0.062,
      0.03,
      0.003,
      0.014,
      0.003,
      0x171e1f,
      0,
      [0, 0, -0.18],
      hide,
    );
  block(p, 0, -0.09, 0.032, 0.047, 0.005, 0.002, signal);
}

export async function hands() {
  const root = stage("gloves");
  support(root);
  grip(root);
  handheld(root);
  await writeModel(root, "gloves", { ao: 88, distance: 0.095 });
}

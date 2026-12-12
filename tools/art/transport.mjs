// Common pieces of the island service fleet. The cab uses the driver's eye
// as its local origin so the live panel can occupy the same slot in four rigs.
import { stage, block, drum, link, cord, ring, side, pi, tau, both } from "./sculpt.mjs";

export const ink = 0x10181b,
  seal = 0x242c2c,
  steel = 0x53605c,
  metal = 0xb2b5a6,
  cream = 0xe0ddc7,
  glass = 0x173845,
  red = 0xb74825,
  orange = 0xe3a040;

export function louvre(p, x, y, z, w, h, d, count, axis = "z") {
  const frame = stage("", p, x, y, z, [0, axis === "z" ? (z < 0 ? pi : 0) : (Math.sign(x) * pi) / 2]);
  block(frame, 0, 0, 0, w, h, d, ink);
  for (let i = 1; i <= count; i++)
    block(
      frame,
      0,
      h * (i / (count + 1) - 0.5),
      d * 0.53,
      w * 0.93,
      (h / (count + 1)) * 0.42,
      d * 0.88,
      steel,
      0,
      [0.19],
    );
}

export function cornerLamp(p, x, y, z, reverse = false) {
  const socket = stage("", p, x, y, z, [0, z < 0 ? pi : 0]);
  block(socket, 0, 0, 0, 0.321, 0.143, 0.118, seal, 0.022);
  for (const s of both) {
    drum(socket, s * 0.076, 0, 0.067, 0.057, 0.039, metal, "z", 16);
    drum(
      socket,
      s * 0.076,
      0,
      0.089,
      0.046,
      0.014,
      reverse ? (s < 0 ? red : orange) : cream,
      "z",
      16,
      "glint",
    );
  }
}

export function grab(p, x, y, z, length) {
  for (const s of both)
    link(p, [x, y, z + length * s * 0.5], [x + 0.062 * Math.sign(x), y, z + length * s * 0.5], 0.014, ink);
  link(
    p,
    [x + 0.062 * Math.sign(x), y, z - length * 0.51],
    [x + 0.062 * Math.sign(x), y, z + length * 0.51],
    0.016,
    metal,
  );
}

export function beacon(p, x, y, z) {
  drum(p, x, y, z, 0.115, 0.093, seal, "y", 15);
  drum(p, x, y + 0.098, z, 0.096, 0.132, orange, "y", 19, "glint", 0.103);
  drum(p, x, y + 0.16, z, 0.092, 0.017, steel, "y", 15);
}

function instrument(p, x, y, z, r, turn, name) {
  const g = stage("", p, x, y, z);
  drum(g, 0, 0, 0, r, 0.046, steel, "z", 32);
  drum(g, 0, 0, 0.023, r * 0.89, 0.014, ink, "z", 32);
  ring(g, 0, 0, 0.021, r * 0.95, r * 0.046, metal, "z", 32);
  for (let k = 0; k <= 18; k++) {
    const mark = stage("", g, 0, 0, 0.032, [0, 0, (0.79 - k * 0.0878) * pi]);
    block(mark, 0, 0.74 * r, 0, k % 3 ? 0.003 : 0.006, k % 3 ? 0.01 : 0.018, 0.004, k > 15 ? red : cream);
  }
  const needle = stage(name || "", g, 0, 0, 0.036, [0, 0, turn]);
  block(needle, 0, r * 0.301, 0, 0.005, r * 0.86, 0.005, orange);
  drum(needle, 0, 0, 0.005, 0.013, 0.006, steel, "z", 14);
}

// Fully enclosed driver view, separate from the opaque exterior glazing.
// Low dash, overhanging brow, rocker switches, breakers and analogue backups.
export function cab(p, eye, eyeZ, w, top, paint, vehicle) {
  const g = stage("bridge", p, 0, eye, eyeZ);
  const flight = vehicle === "osprey",
    tracked = vehicle === "bison",
    marine = vehicle === "ray";
  const panel = marine ? 0x9fa89d : tracked ? paint : flight ? 0x303f44 : seal;
  const trim = marine ? 0x315568 : tracked ? 0x75714c : flight ? 0x273138 : 0x5e5e59;
  const lower = tracked ? -0.266 : -0.34;
  const bay = flight ? 0.716 : 0.86;
  block(g, 0, -0.62, -0.984, w * 2.18, 0.64, 0.316, seal, 0.057);
  block(g, 0, -0.613, -0.87, w * 2.02, 0.431, 0.117, steel, 0.026, [-0.12]);
  block(g, 0, -0.605, -0.794, bay * 2, 0.407, 0.071, panel, 0.03, [-0.12]);
  block(g, 0, -0.473, -0.749, 0.306, 0.192, 0.037, ink, 0.012, [-0.096]);
  block(g, 0, -0.294, -0.946, w * 2.09, 0.067, 0.371, ink, 0.025);
  block(g, 0, -0.275, -0.854, w * 2.05, 0.023, 0.18, trim, 0.007);
  block(g, 0, -1.154, -0.069, w * 2.17, 0.09, 2.462, ink);
  block(g, 0, top + 0.051, -0.114, w * 2.17, 0.125, 2.195, seal, 0.026);
  block(g, 0, -0.206, 0.758, w * 2.23, top + 1.648, 0.139, steel);
  for (const s of both) {
    // Window returns recede into the front corners and preserve side sightlines.
    link(g, [s * w, lower, -1.121], [s * w * 0.846, top, -0.806], 0.053, paint);
    link(g, [s * w, lower, -1.051], [s * w * 0.846, top, -0.741], 0.034, ink);
    link(g, [s * w * 0.846, top, -0.811], [s * w * 0.873, top, 0.721], 0.062, paint);
    block(g, s * w, -0.732, -0.169, 0.122, 0.89, 1.85, steel, 0.037);
    block(g, s * w, -0.277, -0.123, 0.162, 0.087, 1.872, ink, 0.017);
    link(g, [s * w, lower, 0.38], [s * w * 0.88, top, 0.486], 0.092, seal);
    cord(
      g,
      [
        [s * w * 0.976, -0.346, -0.49],
        [s * w * 0.875, -0.307, -0.36],
        [s * w * 0.875, -0.304, 0.109],
        [s * w * 0.976, -0.342, 0.187],
      ],
      0.023,
      metal,
    );
    if (!marine) block(g, s * w * 0.49, top - 0.029, -0.784, w * 0.66, 0.091, 0.247, ink, 0.034, [0.09]);
    if (flight) {
      block(g, s * 0.355, -0.47, -0.753, 0.309, 0.202, 0.049, ink, 0.013, [-0.083]);
    } else {
      instrument(g, s * 0.278, -0.442, -0.763, 0.091, 0, s < 0 ? "rateGauge" : "powerGauge");
      instrument(g, s * 0.468, -0.452, -0.763, 0.065, s * 0.7 - 0.54);
    }
    for (let i = 0; i < 6; i++) {
      const x = s * (0.196 + i * 0.067);
      block(g, x, -0.613, -0.742, 0.05, 0.081, 0.027, ink, 0.006);
      block(g, x, -0.617, -0.721, 0.038, 0.052, 0.021, i === 4 ? red : steel, 0, [i % 2 ? 0.29 : -0.29]);
      block(g, x, -0.569, -0.72, 0.026, 0.009, 0.008, i === 4 ? orange : metal);
      block(g, x, -0.598, -0.705, 0.021, 0.007, 0.005, cream);
    }
    if (!flight)
      for (let i = 0; i < 5; i++)
        block(g, s * 0.676, -0.39 - i * 0.026, -0.746, 0.139, 0.012, 0.047, ink, 0, [0.17]);
    for (const x of [0.165, 0.567, 0.774]) drum(g, s * x, -0.377, -0.74, 0.01, 0.017, metal, "z", 6);
    if (flight) {
      link(g, [s * w * 0.626, -0.308, -1.154], [s * w * 0.833, top, -0.849], 0.024, steel);
      block(g, s * 0.766, -0.764, -0.122, 0.311, 0.833, 1.396, seal, 0.035);
      for (let j = 0; j < 3; j++) {
        link(
          g,
          [s * (0.716 + j * 0.051), -0.388, -0.354],
          [s * (0.716 + j * 0.051), -0.251, -0.421],
          0.012,
          metal,
        );
        block(g, s * (0.716 + j * 0.051), -0.256, -0.421, 0.044, 0.057, 0.058, j === 2 ? red : ink, 0.014);
      }
    }
    if (!flight) {
      const mirror = stage("", g, s * w * 1.266, 0.002, -0.798, [0, -s * 0.32, 0]);
      link(g, [s * w, -0.292, -1.055], [s * w * 1.294, -0.13, -0.83], 0.026, steel);
      block(mirror, 0, 0, 0, 0.226, 0.402, 0.074, ink, 0.028);
      block(mirror, 0, 0.012, 0.04, 0.192, 0.342, 0.023, 0x78a3ad, 0.009, [], "visor");
    }
  }
  link(g, [-w * 0.886, top, -0.794], [w * 0.886, top, -0.794], 0.061, steel);
  // A different driving station for each job: overhead avionics, a marine
  // compass, suspended optics on the crawler and a service radio in the cab.
  if (flight) {
    block(g, 0, top - 0.061, -0.961, 1.146, 0.127, 0.345, seal, 0.018, [-0.294]);
    for (let k = -6; k <= 6; k++) {
      block(g, 0.081 * k, top - 0.139, -0.931, 0.052, 0.018, 0.139, ink, 0, [-0.294]);
      link(
        g,
        [0.081 * k, top - 0.134, -0.934],
        [0.081 * k, top - 0.166, -0.899],
        0.01,
        k % 4 ? metal : orange,
      );
    }
  } else if (marine) {
    drum(g, -0.439, -0.241, -0.932, 0.105, 0.039, ink, "y", 22);
    drum(g, -0.439, -0.204, -0.932, 0.087, 0.072, paint, "y", 21, "alloy", 0.101);
    drum(g, -0.439, -0.157, -0.932, 0.072, 0.036, seal, "y", 22, "alloy", 0.087);
    for (let i = 0; i < 16; i++) {
      const mark = stage("", g, -0.439, -0.201, -0.932, [0, (i * tau) / 16]);
      block(mark, 0, 0, 0.097, 0.007, 0.024, 0.014, i % 4 ? cream : orange);
    }
    for (const s of both) link(g, [s * 0.782, -0.27, -0.75], [s * 0.782, -0.108, -0.768], 0.017, steel);
    link(g, [-0.782, -0.108, -0.768], [-0.432, -0.108, -0.768], 0.019, metal);
    link(g, [0.782, -0.108, -0.768], [0.432, -0.108, -0.768], 0.019, metal);
  } else if (tracked) {
    for (const s of both) {
      block(g, s * 0.591, 0.199, -0.879, 0.266, 0.142, 0.088, trim, 0.02);
      block(g, s * 0.591, 0.196, -0.828, 0.218, 0.096, 0.023, glass, 0.008, [], "visor");
      for (let i = 0; i < 8; i++)
        block(
          g,
          s * (0.242 + 0.057 * i),
          -0.323,
          -0.753,
          0.037,
          0.016,
          0.021,
          i < 5 ? 0x82b78e : i > 6 ? red : orange,
        );
    }
  } else {
    block(g, 0.547, -0.206, -0.946, 0.314, 0.138, 0.184, seal, 0.016);
    block(g, 0.513, -0.197, -0.847, 0.173, 0.061, 0.019, ink, 0.007);
    for (let i = 0; i < 9; i++)
      block(
        g,
        0.446 + 0.017 * i,
        -0.196,
        -0.836,
        0.011,
        i < 6 ? 0.034 : 0.014,
        0.007,
        i < 7 ? 0x648b73 : orange,
      );
    drum(g, 0.647, -0.2, -0.84, 0.033, 0.031, steel, "z", 14);
    cord(
      g,
      [
        [0.396, -0.178, -0.88],
        [0.326, -0.225, -0.847],
        [0.263, -0.256, -0.87],
        [0.234, -0.295, -0.969],
      ],
      0.009,
      ink,
    );
    for (const s of both) link(g, [s * w * 0.939, lower, -1.115], [s * w * 0.802, top, -0.804], 0.019, metal);
  }
  if (!flight) {
    const g = stage("helm", p, 0, eye - 0.706, eyeZ - 0.491);
    const wheel = stage("", g, 0, 0, 0, [-0.59]);
    drum(wheel, 0, 0, 0, 0.08, 0.121, seal, "z", 28);
    drum(wheel, 0, 0, 0.067, 0.06, 0.012, paint, "z", 24);
    if (tracked) {
      block(wheel, 0, 0.083, 0, 0.566, 0.065, 0.072, trim, 0.022);
      for (const s of both) {
        link(wheel, [s * 0.242, -0.043, 0], [s * 0.242, 0.237, 0], 0.033, ink);
        block(wheel, s * 0.241, 0.228, 0.033, 0.064, 0.074, 0.026, steel, 0.012);
        block(wheel, s * 0.241, 0.228, 0.05, 0.031, 0.035, 0.012, s > 0 ? red : orange, 0.004);
      }
      return;
    }
    ring(wheel, 0, 0, 0, 0.212, 0.024, marine ? trim : ink, "z", 42, "alloy", 9);
    for (const a of marine ? [0, pi / 2, pi, (3 * pi) / 2] : [-0.076, pi + 0.076, -pi / 2]) {
      const spoke = stage("", wheel, 0, 0, 0, [0, 0, a]);
      block(spoke, 0.131, 0, 0, 0.167, 0.059, 0.052, steel, 0.018);
      block(spoke, 0.121, 0, 0.029, 0.064, 0.038, 0.014, ink, 0.006);
    }
  }
}

export function boxyRig(p, x, y, z, w, h, d, color) {
  const g = stage("", p, x, y, z);
  block(g, 0, 0, 0, w, h, d, color, 0.035, [], "paint");
  block(g, 0, h * 0.42, 0, w + 0.037, h * 0.16, d + 0.043, steel, 0.019);
  for (const s of both) {
    block(g, s * w * 0.305, 0.011, 0, 0.048, h + 0.027, d + 0.066, seal);
    block(g, s * w * 0.305, 0.021, d * 0.5 + 0.044, 0.083, 0.079, 0.025, metal);
  }
}

export function skid(p, x, y, z) {
  const g = stage("", p, x, y, z);
  link(g, [-0.14, 0, 0], [0.14, 0, 0], 0.034, ink);
  for (const s of both) link(g, [s * 0.118, 0, 0], [s * 0.118, 0, -0.144], 0.031, steel);
}

export function farBody(p, which, outline, width, color) {
  const far = stage("distant_" + which, p);
  side(far, outline, 0, width, color, 0, "paint");
  return far;
}

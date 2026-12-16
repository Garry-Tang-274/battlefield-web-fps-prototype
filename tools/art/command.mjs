// A detached interior around the viewpoint. Keep the bake outside the hull so
// the solid outer shell cannot darken the glass, instruments or crew screens.
import { stage, block, drum, ring, cord, link, both, tau } from "./sculpt.mjs";
import { ink, seal, steel, cream, metal, orange, red } from "./transport.mjs";

export function commandDeck(root, name, accent, rig) {
  const flight = name === "flightDeck",
    turret = name === "scopeDeck";
  const marine = rig === "marlin",
    walker = rig === "bastion";
  const g = stage(name, root, 0, flight ? 10 : 14);
  const w = flight ? 0.904 : turret ? 1.02 : 1.116;
  const top = flight ? 0.664 : turret ? 0.536 : 0.489;
  const base = flight ? -0.348 : turret ? -0.407 : -0.338;
  const bar = flight || marine ? 0.037 : turret ? 0.052 : 0.078;
  // The rear station has a swept canopy and a hood over the front seat.
  // The lower station uses a wraparound observation arch and side controls.
  block(g, 0, base - 0.357, -0.952, w * 2, 0.739, 0.257, seal, 0.028);
  block(g, 0, base - 0.651, -0.438, w * 2, 0.047, 1.706, ink);
  block(g, 0, base - 0.477, -0.733, 0.498, 0.482, 0.311, ink, 0.024);
  block(g, 0, base - 0.017, -0.901, 1.23, 0.053, 0.366, ink, 0.014, [-0.043]);
  // Leave the sky visible through the cutter's canopy. The upright walker
  // instead gets an opaque sun visor and a pair of slotted suspension posts.
  if (!marine)
    block(g, 0, top + 0.097, -0.158, w * 2.13, 0.159, 1.27, steel, 0.042);
  block(
    g,
    0,
    top + 0.031,
    -0.806,
    w * 1.81,
    0.062,
    0.156,
    marine ? cream : seal,
    0.013,
  );
  for (const s of both) {
    const frame = [
      [s * w, base - 0.365, -1.063],
      [s * w, base, -1.066],
      [s * (w - 0.12), top - 0.062, -0.808],
      [s * (w - 0.18), top, -0.764],
      [s * 0.44, top, -0.749],
    ];
    cord(g, frame, bar, marine ? cream : seal);
    if (marine) {
      cord(
        g,
        frame.map(([x, y, z]) => [x - s * 0.034, y - 0.018, z]),
        0.014,
        ink,
      );
      link(
        g,
        [s * 0.57, top, -0.755],
        [s * 0.467, top + 0.238, -0.103],
        0.027,
        metal,
      );
      link(
        g,
        [s * 0.467, top + 0.238, -0.103],
        [s * 0.427, top + 0.266, 0.379],
        0.028,
        metal,
      );
      block(
        g,
        s * 0.776,
        base - 0.014,
        -0.91,
        0.627,
        0.074,
        0.308,
        cream,
        0.027,
      );
      block(
        g,
        s * 0.776,
        base - 0.001,
        -0.748,
        0.612,
        0.028,
        0.037,
        accent,
        0.008,
      );
      for (let i = 0; i < 6; i++)
        block(
          g,
          s * (0.712 + i * 0.052),
          base + 0.019,
          -0.898,
          0.021,
          0.012,
          0.132,
          ink,
          0,
          [0, s * 0.345],
        );
    }
    if (walker) {
      const pillar = stage("", g, s * 0.988, 0.067, -0.888, [
        0.337,
        0,
        s * 0.142,
      ]);
      drum(pillar, 0, 0, 0, 0.038, 0.81, metal, "y", 12);
      for (const d of both) {
        drum(pillar, 0, d * 0.283, 0, 0.061, 0.231, accent, "y", 12);
        for (let i = 0; i < 3; i++)
          drum(
            pillar,
            0,
            d * (0.185 + i * 0.056),
            0,
            0.065,
            0.023,
            seal,
            "y",
            12,
          );
      }
      block(g, s * 0.787, top - 0.073, -0.742, 0.447, 0.12, 0.12, ink, 0.029);
      for (let i = 0; i < 7; i++)
        block(
          g,
          s * (0.623 + i * 0.05),
          top - 0.083,
          -0.68,
          0.024,
          0.072,
          0.01,
          accent,
          0,
          [0, 0, s * 0.304],
        );
    }
    for (const [x, y, z] of frame.slice(1, 4)) {
      drum(g, x, y, z + bar, 0.023, 0.016, steel, "z", 10);
      drum(g, x, y, z + bar + 0.011, 0.012, 0.009, metal, "z", 6);
    }
    for (const frac of [0.11, 0.19, 0.27]) {
      const x = s * (w - 0.12 * frac),
        y = base + frac * (top - 0.062 - base);
      block(
        g,
        x,
        y,
        -1.066 + 0.258 * frac + bar,
        bar * 1.11,
        0.028,
        0.015,
        accent,
        0,
        [0.28, 0, s * 0.135],
      );
    }
    // A return rib above each side window, plus two inboard braces on the
    // low command cab, keep the viewpoint inside a complete shell.
    link(g, [s * (w - 0.145), top, -0.751], [s * w, top, 0.252], bar, seal);
    if (!flight && !turret && !marine) {
      link(
        g,
        [s * w, base, -0.733],
        [s * (w - 0.132), top, -0.434],
        0.053,
        steel,
      );
      link(
        g,
        [s * w, base + 0.114, -0.634],
        [s * (w - 0.142), top - 0.052, -0.384],
        0.016,
        metal,
      );
    }
    block(g, s * (w + 0.075), base - 0.341, -0.298, 0.158, 0.688, 1.582, steel);
    block(g, s * 0.818, base - 0.413, -0.65, 0.309, 0.37, 0.371, seal, 0.018);
    block(
      g,
      s * (w + 0.07),
      base - 0.13,
      -0.41,
      0.172,
      0.259,
      1.39,
      ink,
      0.036,
    );
    block(g, s * (w + 0.06), base, -0.41, 0.151, 0.019, 1.34, steel);
    link(g, [s * w, base, -1.04], [s * (w + 0.04), base, 0.32], 0.033, seal);
    // Rounded instrument shrouds; three live displays share the same sockets.
    const h = stage("", g, s * 0.351, base - 0.14, -0.774);
    block(
      h,
      0,
      0,
      0,
      0.328,
      0.236,
      0.112,
      marine ? cream : walker ? accent : steel,
      0.021,
    );
    block(h, 0, 0, 0.046, 0.308, 0.221, 0.053, ink, 0.012);
    for (let k = -2; k <= 2; k++) {
      block(
        h,
        k * 0.052,
        -0.095,
        0.077,
        0.034,
        0.013,
        0.019,
        k === s ? orange : metal,
      );
      block(h, k * 0.052, 0.095, 0.077, 0.041, 0.012, 0.017, seal);
    }
    for (let i = -1; i <= 1; i++)
      for (const d of both)
        drum(h, 0.146 * d, 0.052 * i, 0.077, 0.008, 0.013, steel, "z", 8);
    // Guarded toggles on the upper brow, artificial horizon controls beneath.
    for (let i = 0; i < 6; i++) {
      const x = s * (0.281 + 0.051 * i);
      if (!marine) {
        block(g, x, top + 0.006, -0.713, 0.037, 0.041, 0.077, ink);
        block(
          g,
          x,
          top - 0.002,
          -0.688,
          0.021,
          0.025,
          0.056,
          i === 0 ? red : i === 1 ? orange : steel,
          0,
          [i % 2 ? 0.36 : -0.34],
        );
      }
      drum(
        g,
        s * (0.198 + i * 0.062),
        base - 0.319,
        -0.774,
        0.023,
        0.072,
        ink,
        "z",
        12,
      );
      block(
        g,
        s * (0.198 + i * 0.062),
        base - 0.312,
        -0.736,
        0.006,
        0.022,
        0.008,
        cream,
      );
    }
    const d = stage("", g, s * 0.62, base - 0.135, -0.791);
    drum(d, 0, 0, 0, 0.098, 0.115, seal, "z", 24);
    drum(d, 0, 0, 0.056, 0.079, 0.004, ink, "z", 24);
    ring(d, 0, 0, 0.06, 0.085, 0.006, metal, "z", 24);
    for (let i = -6; i <= 6; i++) {
      const m = stage("", d, 0, 0, 0.067, [0, 0, (i * tau) / 16]);
      block(
        m,
        0,
        0.063,
        0,
        0.005,
        i % 2 ? 0.01 : 0.018,
        0.004,
        i > 3 ? orange : cream,
      );
    }
    drum(d, 0, 0, 0.071, 0.014, 0.013, metal, "z", 10);
    const lever = stage(
      "",
      g,
      s * (turret ? 0.329 : 0.49),
      base - 0.399,
      -0.548,
      [0, 0, -s * 0.197],
    );
    drum(lever, 0, -0.072, 0, 0.061, 0.223, seal, "y", 16);
    block(lever, 0, 0.079, 0, 0.116, 0.123, 0.115, ink, 0.029, [0.133]);
    drum(lever, 0, 0.088, 0.062, 0.033, 0.031, steel, "z", 12);
    drum(lever, 0, 0.088, 0.085, 0.023, 0.018, s < 0 ? red : orange, "z", 12);
    for (let i = 0; i < 4; i++)
      ring(lever, 0, -0.032 * i, 0, 0.059, 0.005, steel, "y", 14);
    if (!flight) {
      block(
        g,
        0.859 * s,
        base - 0.117,
        -0.813,
        0.192,
        0.222,
        0.184,
        ink,
        0.021,
      );
      for (let i = 0; i < 4; i++)
        block(
          g,
          s * 0.859,
          base - 0.19 + 0.048 * i,
          -0.709,
          0.14,
          0.023,
          0.024,
          i === 0 ? accent : steel,
        );
    }
  }
  const centre = stage("", g, 0, base - 0.14, -0.774);
  block(
    centre,
    0,
    0,
    0,
    0.351,
    0.284,
    0.118,
    marine ? cream : walker ? accent : steel,
    0.024,
  );
  block(centre, 0, 0, 0.057, 0.324, 0.263, 0.066, ink, 0.016);
  for (const s of both)
    for (let i = -3; i <= 3; i++)
      block(
        centre,
        i * 0.039,
        s * 0.107,
        0.088,
        0.021,
        0.009,
        0.014,
        i === 1 && s > 0 ? accent : cream,
      );
  if (marine) {
    block(g, 0, top + 0.006, -0.751, 0.893, 0.053, 0.078, accent, 0.019);
    for (const s of both)
      link(
        g,
        [s * 0.692, base - 0.219, -0.772],
        [s * 0.991, base - 0.189, -0.725],
        0.023,
        metal,
      );
    return;
  }
  block(g, 0, top + 0.018, -0.717, 0.419, 0.109, 0.084, ink, 0.018);
  for (let i = 0; i < 11; i++)
    block(
      g,
      (i - 5) * 0.032,
      top - 0.005,
      -0.668,
      0.021,
      0.046,
      0.048,
      i > 7 ? orange : i > 4 ? accent : steel,
    );
  if (flight) {
    // Back of the forward station just below the centre of the pilot's view.
    block(g, 0, base - 0.016, -1.16, 0.393, 0.151, 0.27, seal, 0.042);
    block(g, 0, base + 0.023, -1.13, 0.357, 0.105, 0.19, ink, 0.033);
    block(g, 0, base + 0.033, -1.024, 0.273, 0.016, 0.022, accent);
    for (let i = -3; i <= 3; i++)
      block(g, 0.031 * i, base + 0.036, -1.011, 0.011, 0.022, 0.016, steel);
    for (const s of both)
      link(
        g,
        [s * 0.178, base - 0.012, -1.032],
        [s * 0.178, base + 0.045, -1.08],
        0.013,
        metal,
      );
  } else if (turret) {
    for (const s of both) {
      const brow = stage("", g, s * 0.654, base + 0.009, -0.957, [
        0,
        s * -0.173,
        0,
      ]);
      block(brow, 0, 0, 0, 0.427, 0.087, 0.196, ink, 0.019);
      for (let i = -4; i <= 4; i++)
        block(
          brow,
          i * 0.038,
          0.021,
          0.099,
          0.018,
          i % 2 ? 0.022 : 0.038,
          0.009,
          i % 2 ? steel : accent,
        );
      block(g, s * 0.618, top, -0.707, 0.25, 0.074, 0.122, ink, 0.015);
      for (const x of [-0.064, 0, 0.064])
        drum(
          g,
          s * 0.618 + x,
          top - 0.01,
          -0.644,
          0.013,
          0.021,
          x === 0 ? accent : metal,
          "z",
          10,
        );
    }
  } else {
    for (const s of both) {
      block(
        g,
        s * 0.803,
        base + 0.022,
        -0.877,
        0.247,
        0.121,
        0.267,
        ink,
        0.023,
      );
      for (let k = -2; k <= 2; k++)
        block(
          g,
          s * 0.803 + 0.041 * k,
          base + 0.027,
          -0.739,
          0.019,
          0.022,
          0.015,
          k === 0 ? orange : steel,
        );
    }
  }
}

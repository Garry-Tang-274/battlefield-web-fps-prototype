// Broad, wandering resonance in a turbulent jet. On launch it surges up
// through the first 140 ms. A distant incoming round has a narrower band
// that falls in pitch and breaks up as it approaches.
function slipstream(row, rate, random, incoming) {
  const damp = incoming ? 0.992 : 0.976;
  const drive = Math.sqrt(1 - damp * damp) * 1.92;
  let air = 0,
    x = 0,
    y = 0,
    wobble = 0;
  for (let i = 0; i < row.length; i++) {
    const t = i / rate,
      u = i / row.length,
      noise = random() * 2 - 1;
    air += (noise - air) * 0.247;
    wobble += (noise - wobble) * 0.0036;
    const pitch = incoming
      ? 1520 - 689 * u * u
      : 347 + 831 * Math.min(1, t / 0.163) - 309 * u;
    const angle = ((2 * Math.PI) / rate) * (pitch + 1248 * wobble);
    const c = damp * Math.cos(angle),
      s = damp * Math.sin(angle);
    const a = c * x - s * y + drive * noise;
    y = s * x + c * y;
    x = a;
    const env = incoming
      ? Math.min(1, t / 0.187) * (1 - u ** 4)
      : Math.min(1, t / 0.11) * (1 - u) ** 2;
    row[i] += env * (incoming ? 0.217 * x + 0.43 * air : 0.53 * x + 1.43 * air);
  }
}

// Squall's short rack reports are fired individually by the simulation.
// Keep the approach cue separate: an observer hears the launch; only a
// listener in the marked footprint gets the pre-impact warning.
export function barrageBank(add, random) {
  add("spades", 0.674, (ring, rub, grit) => {
    rub(0, 0.248, 356, 2763, 0.911, 0.019);
    ring(0.002, 0.314, 974, 456, 0.641, 0.018);
    ring(0.013, 0.291, 621, 278, 0.539, 0.023);
    rub(0.012, 0.312, 1740, 7231, 1.013, 0.021);
    // Two shoes bite into the ground, then the locking bar engages.
    for (const t of [0.043, 0.127]) {
      rub(t, 0.067, 813, 5340, 0.893, 0.00082);
      rub(t + 0.006, 0.173, 112, 821, 0.711, 0.003);
      ring(t + 0.003, 0.247, 274, 84, 0.471);
      ring(t + 0.008, 0.199, 733, 662, 0.376);
      grit(t + 0.032, 0.167, 32, 4623, 0.584);
    }
    rub(0.197, 0.194, 127, 1197, 1.353, 0.014);
    rub(0.269, 0.097, 562, 6913, 1.51, 0.00025);
    ring(0.273, 0.271, 384, 273, 0.481);
    ring(0.276, 0.247, 1462, 1403, 0.31);
    rub(0.306, 0.304, 68, 923, 1.183, 0.021);
    grit(0.334, 0.153, 27, 3738, 0.361);
  });
  add(
    "rack",
    0.692,
    (ring, rub, grit, row, rate) => {
      slipstream(row, rate, random, false);
      const tube = 408 + random() * 80;
      const exit = 0.028 + random() * 0.017;
      rub(0, 0.029, 1287, 9923, 1.213, 0.00017);
      rub(0.001, 0.121, 162, 3893, 0.872);
      ring(0.003, 0.165, tube, tube * 0.491, 0.557);
      ring(0.003, 0.171, 196, 66, 0.771, 0.0012);
      rub(0.008, 0.189, 39, 537, 1.311, 0.004);
      rub(exit, 0.167, 533, 7509, 1.514, 0.0042);
      ring(exit, 0.196, tube * 0.847, tube * 2.181, 0.321, 0.013);
      ring(exit + 0.011, 0.298, 163, 49, 0.739, 0.004);
      rub(exit + 0.003, 0.484, 171, 2156, 1.63, 0.013);
      rub(exit + 0.011, 0.379, 781, 7032, 1.071, 0.029);
      grit(exit + 0.014, 0.25, 35, 5566, 0.49);
      rub(0.092, 0.511, 45, 614, 1.362, 0.044);
      ring(0.136, 0.264, 417, 379, 0.203, 0.031);
      rub(0.237, 0.449, 246, 2297, 0.547, 0.046);
    },
    4,
    24000,
  );
  // One descending shriek with a double leading edge, not four beeps.
  // At the 1.25 s warning mark it leaves the last 350 ms to footsteps.
  add(
    "incoming",
    0.9,
    (ring, rub, grit, row, rate) => {
      slipstream(row, rate, random, true);
      for (const t of [0, 0.126]) {
        rub(t, 0.124, 724, 6180, 0.89, 0.004);
        ring(t, 0.201, 956, 931, 0.517, 0.002);
        ring(t, 0.146, 1912, 1862, 0.287, 0.003);
      }
      rub(0, 0.579, 673, 4371, 0.716, 0.093);
      rub(0.174, 0.642, 277, 2841, 0.927, 0.139);
      rub(0.331, 0.512, 494, 6417, 1.089, 0.127);
      rub(0.471, 0.418, 157, 1924, 1.136, 0.084);
      grit(0.465, 0.264, 45, 4335, 0.321);
    },
    1,
    24000,
  );
}

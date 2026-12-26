// The reports, motor and collapsing hull are spatial effects, independent of
// the score. The motor follows the same physical trajectory as the missile.
import { clamp } from "./core.js?rev=20261226-r2";
import { salvoPoint } from "./flotilla.js?rev=20261226-r2";
import { FLIGHT_TIME } from "./broadside.js?rev=20261226-r2";

export function navalBank(add, random) {
  add("cell", 1.968, (ring, rub, grit) => {
    // A latch, the opening cell, then the hotter second stage.
    rub(0, 0.043, 1460, 10640, 2.056, 0.00018);
    ring(0, 0.214, 578, 199, 0.65);
    ring(0.014, 0.216, 1276, 1084, 0.31);
    rub(0.019, 0.178, 154, 2780, 1.79);
    ring(0.026, 0.34, 199, 69, 1.12);
    rub(0.038, 0.492, 41, 541, 1.63, 0.007);
    grit(0.051, 0.184, 37, 6431, 0.68);
    rub(0.128, 0.13, 391, 5420, 2.2, 0.0007);
    rub(0.141, 0.807, 62, 1270, 1.69, 0.007);
    rub(0.149, 1.357, 27, 248, 2.16, 0.012);
    ring(0.152, 0.824, 126, 43, 1.327, 0.009);
    rub(0.168, 1.49, 235, 4357, 1.13, 0.019);
    for (const t of [0.229, 0.295, 0.472, 0.66, 0.785]) {
      rub(t, 0.569, 40, 597, 1.013 - t * 0.62, 0.02);
      ring(t, 0.648, 136 + t * 88, 49, 0.564 - t * 0.33, 0.008);
    }
    rub(0.47, 1.48, 41, 344, 0.991, 0.078);
  });
  // The mono roar is neither periodic nor a clean electronic slide. A pair
  // of broad, slowly wandering resonances rides above the turbulent air.
  // Extra length accommodates the growing travel time and pitch modulation.
  add(
    "flypast",
    FLIGHT_TIME + 1.77,
    (ring, rub, grit, row, rate) => {
      let bass = 0,
        mid = 0,
        hiss = 0,
        flutter = 0,
        wavering = 0,
        phase = 0;
      for (let i = 0; i < row.length; i++) {
        const n = random() * 2 - 1,
          t = i / rate;
        bass += (n - bass) * 0.035;
        mid += (n - mid) * 0.227;
        hiss += (n - hiss) * 0.737;
        flutter += (n - flutter) * 0.0043;
        wavering += (n - wavering) * 0.00053;
        phase +=
          ((2 * Math.PI) / rate) *
          (757 + 91 * Math.min(1, t) + 146 * flutter + 51 * wavering);
        const power = clamp(0.59 + 2.48 * flutter + 4.1 * wavering, 0.27, 1);
        const level = Math.min(
          1,
          Math.max(0, (t - 0.12) / 0.42),
          (row.length - i) / rate / 0.39,
        );
        const whistle =
          Math.sin(phase) + 0.72 * Math.sin(phase * 1.034 + 3.2 * wavering);
        row[i] =
          level *
          power *
          (bass * 2.41 + mid * 0.47 + (hiss - mid) * 0.47 + whistle * 0.128);
      }
      grit(0.17, 1.084, 91, 4426, 0.34);
    },
    1,
    24000,
  );
  add("hullBreak", 2.971, (ring, rub, grit) => {
    rub(0, 0.081, 710, 9980, 2.41, 0.00017);
    rub(0.004, 0.283, 176, 3490, 1.918);
    rub(0.01, 0.84, 67, 629, 2.19, 0.004);
    ring(0.006, 0.407, 203, 64, 1.267, 0.002);
    ring(0.031, 0.97, 111, 39, 1.123, 0.019);
    rub(0.068, 1.93, 28, 196, 1.69, 0.054);
    // Progressive buckling travels along the hull; space the stress
    // fractures asymmetrically before the splash and receding wake.
    for (const t of [0.042, 0.081, 0.145, 0.285, 0.43, 0.689, 1.036, 1.42]) {
      const amp = 1.26 / (1 + t * 1.7);
      rub(t, 0.136, 397, 4910, 1.13 * amp, 0.0003);
      rub(t + 0.017, 0.74, 63, 1358, 1.156 * amp, 0.017);
      for (const f of [157, 342, 764, 1546]) {
        const pitch = f * (0.84 + random() * 0.28);
        ring(t + 0.009, 0.546, pitch * 1.19, pitch, amp * 0.31, 0.004);
      }
      grit(t + 0.03, 0.29, 25, 5390, 0.731 * amp);
    }
    rub(0.361, 1.465, 29, 331, 1.289, 0.029);
    ring(0.437, 0.892, 139, 48, 0.712, 0.033);
    rub(0.601, 2.1, 145, 2804, 1.08, 0.13);
    rub(0.801, 2.13, 62, 563, 0.934, 0.227);
    grit(0.597, 1.781, 136, 4478, 0.572);
    rub(1.173, 1.77, 35, 229, 0.716, 0.14);
  });
}

// Retarded time: a motor heard now was at an earlier point on the arc.
// Two local corrections track the changing distance even during a turn.
// Use the change in radial distance, not the sign of the camera's pan.
export function audibleArc(source, ear, now) {
  const flight = source.flight;
  let d = flight.distance,
    u = 0;
  for (let i = 0; i < 2; i++) {
    u = clamp(
      (now - flight.start - Math.max(0, d - 3) / 343) / FLIGHT_TIME,
      0,
      1,
    );
    salvoPoint(flight.team, flight.lane, u, source);
    d = Math.hypot(source.x - ear.x, source.y - ear.y, source.z - ear.z);
  }
  const elapsed = now - flight.last;
  if (elapsed > 0 && u > 0) {
    const speed = (flight.distance - d) / elapsed;
    const rate = flight.pitch * clamp(1 + speed / 343, 0.8, 1.24);
    flight.source.playbackRate.setTargetAtTime(rate, now, 0.056);
  }
  flight.last = now;
  flight.distance = d;
  if (u >= 1) {
    flight.gain.setTargetAtTime(0, now, 0.027);
    flight.source.stop(now + 0.151);
    source.flight = null;
  }
}

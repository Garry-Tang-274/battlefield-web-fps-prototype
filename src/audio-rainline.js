import { clamp } from "./core.js?rev=20261226-r1";
import { filteredLoop, spatialLoop } from "./motor-audio.js?rev=20261226-r1";
import { arcAt } from "./barrage.js?rev=20261226-r1";
import { flooded, WATER } from "./theatre.js?rev=20261226-r1";

// RL-12 sends two things back to the operator: a video feed with a very
// quiet onboard mic, and the launch battery's narrow-band voice channel.
// Neither runs on the ground. The rounds themselves belong to the world.
export function rainlineBank(add, random) {
  // Four small high-revving motors. Integer revolutions and a slow
  // periodic speed correction keep both ends of the loop in phase.
  add(
    "rlProps",
    2.5,
    (_ring, _rub, _grit, row, rate) => {
      const rotors = [313, 319, 324, 332];
      let air = 0;
      for (let i = 0; i < row.length; i++) {
        const u = i / row.length,
          t = u * Math.PI * 2;
        let mix = 0;
        for (const turns of rotors) {
          const phase =
            t * turns +
            0.47 * Math.sin(t * 3 + turns) +
            0.109 * Math.sin(t * 8 - turns);
          mix +=
            0.091 * Math.sin(phase) +
            0.149 * Math.sin(phase * 2) +
            0.053 * Math.sin(phase * 4 + 0.16) +
            0.023 * Math.sin(phase * 14);
        }
        air += (random() * 2 - 1 - air) * 0.293;
        const fade = Math.min(
          1,
          i / (rate * 0.026),
          (row.length - i) / (rate * 0.026),
        );
        row[i] =
          mix +
          air *
            fade *
            (0.27 + 0.13 * Math.sin(t * 7) + 0.052 * Math.sin(t * 12));
      }
    },
    1,
    24000,
  );
  add("rlLink", 0.964, (ring, rub, grit, row, rate) => {
    rub(0, 0.062, 410, 4472, 1.263, 0.00041);
    ring(0.002, 0.102, 573, 417, 0.582);
    rub(0.019, 0.197, 552, 2706, 1.04, 0.014);
    grit(0.021, 0.129, 29, 5892, 0.46);
    for (const t of [0.071, 0.09, 0.128, 0.219, 0.244]) {
      rub(t, 0.027, 1356, 5644, 1.13, 0.00036);
      ring(t, 0.049, 2631, 2118, 0.331);
    }
    ring(0.097, 0.151, 1738, 1726, 0.316, 0.004);
    ring(0.139, 0.094, 756, 711, 0.262);
    rub(0.218, 0.19, 819, 3331, 0.746, 0.007);
    ring(0.25, 0.241, 1334, 1325, 0.432, 0.005);
    ring(0.251, 0.217, 2676, 2655, 0.186, 0.005);
    rub(0.308, 0.219, 317, 2143, 0.476, 0.039);
    // Spool up under the screen handshake before the two live loops enter.
    let phase = 0;
    for (let i = Math.floor(0.28 * rate); i < row.length; i++) {
      const u = (i / rate - 0.28) / 0.684;
      phase += ((2 * Math.PI) / rate) * (66 + 164 * Math.sin(1.42 * u));
      const level = Math.min(1, u * 3.1, (1 - u) * 5.7);
      row[i] +=
        level *
        (0.077 * Math.sin(phase) +
          0.059 * Math.sin(phase * 1.041) +
          0.037 * Math.sin(phase * 2.03));
    }
    rub(0.33, 0.59, 319, 1842, 0.517, 0.137);
  });
  add("rlLock", 0.278, (ring, rub) => {
    for (const t of [0, 0.083]) {
      rub(t, 0.036, 831, 6927, 1.012, 0.00022);
      ring(t, 0.143, t ? 1357 : 1824, t ? 1348 : 1813, 0.611, 0.003);
      ring(t + 0.001, 0.118, 401, 234, 0.397);
    }
    rub(0.087, 0.13, 304, 3665, 0.886);
    ring(0.108, 0.163, 2582, 2564, 0.236);
  });
  add("rlZoom", 0.162, (ring, rub) => {
    rub(0, 0.073, 764, 5931, 0.89);
    ring(0.004, 0.112, 551, 1336, 0.529, 0.01);
    rub(0.014, 0.119, 216, 3124, 1.203, 0.018);
    ring(0.079, 0.068, 811, 631, 0.531);
    rub(0.081, 0.058, 1021, 7643, 0.927, 0.00042);
  });
  // Unfiltered launch heard in person: latch, a sharp exhaust kick,
  // then a narrower and higher jet clearing the rail.
  const launch = (ring, rub, grit, row, rate) => {
    stream(row, rate, random, false);
    rub(0, 0.038, 692, 9467, 1.181, 0.00018);
    ring(0.002, 0.127, 715, 382, 0.439);
    ring(0.003, 0.178, 191, 71, 0.861);
    rub(0.009, 0.179, 61, 612, 1.34, 0.006);
    rub(0.014, 0.119, 338, 5361, 1.327, 0.003);
    ring(0.033, 0.237, 288, 827 + random() * 231, 0.292, 0.018);
    rub(0.043, 0.358, 461, 7214, 1.211, 0.023);
    rub(0.057, 0.442, 198, 2363, 1.493, 0.027);
    grit(0.071, 0.178, 43, 5612, 0.533);
    rub(0.134, 0.411, 87, 1001, 1.173, 0.071);
    rub(0.182, 0.369, 331, 2648, 0.676, 0.034);
  };
  add("rlPod", 0.589, launch, 3, 24000);
  // On the feed, hear the ignition through the handset and feel the
  // nearby launcher through the operator's headset. Let the low exhaust
  // tails overlap; leave the first latch of each tube distinct.
  add(
    "rlCast",
    0.465,
    (ring, rub, grit, row, rate) => {
      launch(ring, rub, grit, row, rate);
      let base = 0,
        mid = 0,
        voice = 0;
      for (let i = 0; i < row.length; i++) {
        base += (row[i] - base) * 0.118;
        mid += (row[i] - mid) * 0.527;
        voice += (mid - base - voice) * 0.521;
        const gate = Math.min(
          1,
          i / (rate * 0.009),
          (row.length - i) / (rate * 0.057),
        );
        row[i] = (Math.tanh(voice * 1.32) * 0.68 + 0.36 * base) * gate;
      }
      rub(0.001, 0.039, 1141, 5280, 0.741, 0.00031);
      ring(0.004, 0.223, 141 + 23 * random(), 49 + random() * 13, 0.807);
      rub(0.008, 0.413, 32, 253, 1.61, 0.004);
      rub(0.023, 0.381, 314, 7480, 1.09, 0.027);
      rub(0.076, 0.381, 46, 740, 1.19, 0.047);
      rub(0.15, 0.29, 82, 361, 0.74, 0.043);
    },
    3,
    24000,
  );
  add(
    "rlDive",
    0.5,
    (_ring, rub, grit, row, rate) => {
      // A narrow turbulent band sweeps down, opening into air and grit.
      // The next incoming round is already audible before this one lands.
      stream(row, rate, random, true);
      rub(0, 0.412, 1523, 5817, 0.531, 0.093);
      rub(0.136, 0.314, 378, 3462, 0.94, 0.11);
      rub(0.231, 0.268, 290, 5230, 1.428, 0.12);
      rub(0.356, 0.141, 91, 1017, 1.26, 0.058);
      grit(0.261, 0.161, 29, 6521, 0.408);
    },
    4,
    24000,
  );
  // One compact report per impact. A short gap between the initial crack
  // and the dirt shower keeps dense patterns legible without twelve long
  // overlapping tails. The shared room impulse supplies the distant wash.
  add(
    "rlStrike",
    1.385,
    (ring, rub, grit) => {
      const pitch = 168 + random() * 49;
      rub(0, 0.044, 1572, 9381, 1.844, 0.00017);
      rub(0.002, 0.132, 467, 4982, 1.74, 0.00046);
      ring(0.002, 0.276, pitch, 51, 1.123, 0.001);
      rub(0.006, 0.23, 164, 2021, 1.831, 0.002);
      ring(0.015, 0.339, 126, 43, 0.949, 0.0031);
      rub(0.017, 0.491, 32, 377, 2.091, 0.004);
      rub(0.026, 0.229, 291, 3153, 1.083, 0.004);
      grit(0.044, 0.278, 58, 5572, 0.641);
      rub(0.089, 0.455, 129, 1034, 1.13, 0.023);
      rub(0.143, 0.657, 39, 289, 1.189, 0.026);
      for (let i = 0; i < 9; i++) {
        const at = 0.112 + random() ** 1.49 * 0.472,
          f = 512 + random() * 1329;
        rub(at, 0.073, 341, 4228, 0.572 * (1 - at));
        ring(at, 0.089, f, f * 0.515, 0.32 * (1 - at));
      }
      rub(0.246, 0.928, 53, 534, 0.791, 0.094);
      grit(0.329, 0.456, 39, 3562, 0.378);
      rub(0.441, 0.921, 32, 197, 0.56, 0.137);
    },
    4,
    24000,
  );
}

// An accelerating, broad exhaust resonance on takeoff; a tighter
// descending whistle on the unpowered, terminal approach.
function stream(row, rate, random, falling) {
  let real = 0,
    imag = 0,
    wander = 0;
  const high = 1480 + random() * 419,
    low = 633 + random() * 316;
  const damp = falling ? 0.99 : 0.971;
  for (let i = 0; i < row.length; i++) {
    const u = falling ? i / row.length : i / (0.589 * rate),
      n = random() * 2 - 1;
    wander += (n - wander) * 0.0061;
    const f = falling
      ? high + (low - high) * u * u
      : 371 + low * Math.min(1, u * 5.26) - 398 * u;
    const a = (2 * Math.PI * (f + 1381 * wander)) / rate;
    const c = damp * Math.cos(a),
      s = damp * Math.sin(a);
    const x = c * real - s * imag + n * (falling ? 0.263 : 0.474);
    imag = c * imag + s * real;
    real = x;
    const level = falling
      ? Math.min(1, u * 7, (1 - u) * 12) * (0.076 + 0.513 * u)
      : Math.min(1, u * 6.73) * (1 - u) ** 2 * 0.836;
    row[i] = real * level;
  }
}

// Follow the same parabola as the visible rocket. A coordinate alone
// represents a vertical descent, e.g. for an isolated spatial audition.
function divePoint(flight, t, out) {
  if (flight.shot)
    return arcAt(flight.shot, 1 - ((1 - t) * 0.5) / flight.shot.duration, out);
  out.x = flight.x;
  out.z = flight.z;
  out.y = flight.y + 24 * (1 - t) * (1 + 0.38 * t);
  return out;
}

export function fallingRound(source, now) {
  const flight = source.flight;
  if (now < flight.start) return;
  const t = Math.min(1, (now - flight.start) / flight.duration);
  divePoint(flight, t, source);
  if (t === 1) source.flight = null;
}

export class RainlineMix {
  radio = new Map();
  air = null;
  last = -1;
  energy = 0;

  reset(ctx) {
    this.close(ctx, true);
    this.last = -1;
    this.energy = 0;
  }

  // Air and handset cues cut together. Never cancel missile sounds on
  // camera exit: an operator can leave the feed before the first impact.
  close(ctx, immediate = false) {
    if (!ctx || (!immediate && !this.air)) return;
    const now = ctx.currentTime;
    for (const [source, level] of this.radio) {
      level.cancelScheduledValues(now);
      if (immediate) level.setValueAtTime(0, now);
      else level.setTargetAtTime(0, now, 0.012);
      source.stop(immediate ? now : now + 0.069);
    }
    this.air = null;
    if (immediate) this.radio.clear();
  }

  camera(a, state) {
    const ctx = a.ctx;
    if (!state || !a.frontActive || !a.volume || ctx?.state !== "running")
      return this.close(ctx, ctx?.state !== "running" || !a.volume);
    const now = ctx.currentTime;
    if (!this.air) {
      const props = spatialLoop(ctx, a.master, a.beds.foley.rlProps[0]);
      const air = filteredLoop(ctx, a.master, a.windBed, "lowpass", 0.04);
      for (const loop of [props, air]) {
        this.radio.set(loop.source, loop.level);
        loop.source.addEventListener(
          "ended",
          () => this.radio.delete(loop.source),
          { once: true },
        );
      }
      this.air = { props, air, zoom: state.zoom, time: -1, servo: -1 };
    }
    const feed = this.air;
    if (feed.zoom === state.zoom && now - feed.time < 0.03) return;
    feed.time = now;
    if (feed.zoom !== state.zoom && now - feed.servo > 0.081) {
      const closer = state.zoom > feed.zoom;
      a.sample(
        "rlZoom",
        0.143,
        closer ? 1.098 : 0.783,
        closer ? 0.131 : -0.131,
        { dry: true, group: this.radio },
      );
      feed.servo = now;
    }
    feed.zoom = state.zoom;
    const speed = clamp(state.speed, 0, 1);
    const focus = state.zoom === 4 ? 0.67 : state.zoom === 2 ? 0.83 : 1;
    const { props, air } = feed;
    const drift = 0.011 * Math.sin(now * 3.38) + 0.0061 * Math.sin(now * 7.35);
    props.rate.setTargetAtTime(0.921 + 0.234 * speed + drift, now, 0.124);
    props.level.setTargetAtTime((0.048 + 0.022 * speed) * focus, now, 0.082);
    air.rate.setTargetAtTime(0.621 + 0.56 * speed, now, 0.116);
    air.level.setTargetAtTime((0.027 + 0.061 * speed) * focus, now, 0.092);
    air.frequency.setTargetAtTime(496 + speed * 1313, now, 0.084);
  }

  event(a, kind, pos, shot) {
    if (!a.frontActive || !a.volume || a.ctx?.state !== "running") return;
    const radio = { dry: true, group: this.radio };
    if (kind === "deploy") return a.sample("rlLink", 0.312, 1, -0.113, radio);
    if (kind === "mark") return a.sample("rlLock", 0.381, 1, 0.056, radio);
    if (kind === "launch") {
      const rate = 0.925 + a.random() * 0.164;
      if (!pos)
        return a.sample(
          "rlCast",
          0.152 + 0.038 * a.random(),
          rate,
          -0.13 + 0.071 * ((shot?.beat.tube ?? 0) % 4),
          radio,
        );
      const b = a.bus(pos, 0.728, true, true, { report: true, spread: 0.73 });
      if (b) a.playTake("rlPod", b, rate);
      return;
    }
    if (!pos) return;
    const now = a.ctx.currentTime;
    const y = pos.y ?? 0;
    const { x: ex, y: ey, z: ez } = a.listener;
    const d = Math.hypot(pos.x - ex, y - ey, pos.z - ez);
    if (kind === "fall") {
      // The caller supplies the projected point of impact, not the
      // launch rail. Move down onto it during the last half second,
      // allowing for the difference in sound travel time at either end.
      if (d > (this.air ? 165 : 103)) return;
      const flight = { x: pos.x, y, z: pos.z, shot, drop: true };
      const b = a.bus(divePoint(flight, 0, {}), 0.396, true, true, {
        flight,
        spread: 0.784,
      });
      if (!b) return;
      flight.start = b.arrival;
      flight.duration = now + 0.5 + Math.max(0, d - 3) / 343 - b.arrival;
      flight.gain = b.input.gain;
      flight.source = a.playTake("rlDive", b, 0.5 / flight.duration);
    } else if (kind === "impact") {
      // An early collision ends only this projectile's approach, at
      // the audible impact time, not every round of the battery.
      if (shot)
        for (const { flight } of a.emitters) {
          if (flight?.shot !== shot) continue;
          const at = now + Math.max(0, d - 3) / 343;
          flight.gain.setTargetAtTime(0, at, 0.007);
          flight.source.stop(at + 0.039);
          break;
        }
      // Pull back the bed as successive rounds overlap. Measure overlap
      // on the audio clock; never synthesize a fixed twelve-shot clip.
      const overlap = this.energy * Math.exp(-(now - this.last) / 0.437);
      const b = a.bus(pos, 0.871 / Math.sqrt(1 + 0.467 * overlap), true, true, {
        report: true,
        concussion: true,
        spread: 0.49,
      });
      if (!b) return;
      this.last = now;
      this.energy = overlap + 1 / (1 + (d / 64) ** 2);
      if (!this.air && !a.downed) a.hearing?.blast(b, a.enclosed);
      a.playTake("rlStrike", b, 0.936 + a.random() * 0.143);
      const face = shot?.wall?.collider;
      if (y <= WATER + 0.26 && flooded(pos.x, pos.z))
        a.sample("spatter", 1.034, 0.547 + a.random() * 0.154, 0, {
          position: pos,
          delay: 0.134,
        });
      else if (face?.surface === "metal" || face?.surface === "wood")
        a.sample(
          face.surface === "metal" ? "clang" : "splinter",
          0.509,
          0.807 + a.random() * 0.217,
          0,
          { position: pos, delay: 0.039 },
        );
    }
  }
}

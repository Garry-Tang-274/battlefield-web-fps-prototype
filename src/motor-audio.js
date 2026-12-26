import { lineOfSight, rng } from "./core.js?rev=20261226-r2";

// Distinct fundamentals and harmonics share one smoothly automated graph.
// Pitch of the tread links follows distance travelled, not motor throttle.
export const hornHz = {
  scout: 272,
  mako: 465,
  petrel: 683,
  swift: 539,
  bison: 171,
  atlas: 205,
  ray: 348,
  osprey: 584,
  orca: 139,
  squall: 153,
  kite: 742,
  peregrine: 856,
  bastion: 124,
  marlin: 389,
};

export function motorVoice(j) {
  const speed = Math.abs(j.speed),
    load = Math.abs(j.throttle);
  const { air, tilt, tracked, amphibious, bike, combat } = j.chassis;
  const rpm = j.rpm,
    brake = j.braking ? Math.min(1, speed * 0.24) : 0;
  if (j.chassis.walker) {
    // The pump follows sideways steps as well as forward motion. When
    // planted, the frame settles and the holding servos rise in pitch.
    const pace = Math.hypot(speed, j.drift),
      anchor = j.brace;
    return {
      body: 32 + pace * 1.86 - 8 * anchor,
      cutoff: 124 + pace * 13,
      level: 0.057 + rpm * 0.023,
      whine: 149 + pace * 9.4 + anchor * 241,
      tone: 0.01 + anchor * 0.009,
      filter: 450 + pace * 64,
      wind: 0.018 + pace * 0.008,
      beat: 2 + pace * 0.67,
      pulse: Math.min(0.071, pace * 0.009),
    };
  }
  if (j.chassis.foil) {
    const lift = j.foil;
    return {
      body: 39 + rpm * 33 + speed * 1.35,
      cutoff: 210 + speed * 4.1,
      level: 0.028 + rpm * 0.03,
      whine: 165 + 156 * rpm + speed * 6.2 + 206 * lift,
      tone: 0.007 + 0.009 * rpm + lift * 0.003,
      filter: 520 + speed * 27 + lift * 820,
      wind: 0.023 + speed * (j.afloat ? 0.005 : 0.0027) + 0.037 * lift,
      beat: 10 + 33 * rpm,
      pulse: 0.014 + lift * 0.025,
    };
  }
  if (j.chassis.jet) {
    const flow = speed / j.chassis.top;
    return {
      body: 37 + rpm * 71,
      cutoff: 176 + load * 181,
      level: 0.018 + rpm * 0.056,
      whine: 270 + rpm * 810 + flow * 180,
      tone: 0.006 + 0.008 * rpm,
      filter: 320 + rpm * 730 + flow * 1300,
      wind: 0.045 + 0.102 * rpm + 0.156 * flow,
      beat: 0,
      pulse: 0,
    };
  }
  if (air) {
    const thrust = rpm * (1 + 0.16 * Math.max(0, j.vertical / 9));
    if (combat)
      return {
        body: 31 + rpm * 64,
        cutoff: 169 + thrust * 68,
        level: 0.062 * thrust,
        whine: 164 + 562 * rpm + 27 * load,
        tone: 0.014 * thrust,
        filter: 240 + rpm * 441 + speed * 7,
        wind: 0.135 * thrust + speed * 0.0028,
        beat: 3 + rpm * 19,
        pulse: 0.109 * thrust,
      };
    return {
      body: 24 + (tilt ? 43 : 56) * rpm,
      cutoff: 149 + j.cruise * 93,
      level: 0.069 * thrust,
      whine: 137 + (tilt ? 391 : 510) * rpm + 198 * j.cruise,
      tone: 0.012 * thrust,
      filter: 120 + rpm * 391 + 560 * j.cruise,
      wind: 0.172 * thrust + 0.056 * j.cruise,
      beat: 2 + rpm * (tilt ? 9.5 : 11),
      pulse: (0.129 - 0.071 * j.cruise) * thrust,
    };
  }
  if (amphibious)
    return {
      body: 24 + rpm * 64,
      cutoff: 175 + rpm * 92,
      level: 0.055 * rpm,
      whine: 62 + rpm * 286,
      tone: 0.013 * rpm,
      filter: j.afloat ? 840 + speed * 48 : 600 + speed * 19,
      wind: 0.124 * rpm + (j.afloat ? 0.052 : 0),
      beat: 5 + rpm * 24,
      pulse: 0.069 * rpm,
    };
  // Counter-rotating tracks should still clatter while pivoting in place.
  if (j.id === "squall") {
    // A separate hydraulic circuit raises the rack. The diesel idles down
    // under the pump; the track pitch still follows the sprockets.
    const pace = Math.max(speed, Math.abs(j.steering ?? 0) * 2.7);
    const anchor = j.brace ?? 0;
    return {
      body: 25 + 31.5 * rpm - 4 * anchor,
      cutoff: 151 + 92 * rpm + 27 * load,
      level: 0.049 + 0.031 * rpm,
      whine: 103 + 91 * rpm + 4.7 * pace + 132 * anchor,
      tone: 0.007 + 0.011 * rpm + 0.009 * anchor,
      filter: 512 + pace * 43 + 146 * anchor,
      wind: 0.027 + pace * 0.0053 + 0.033 * brake,
      beat: 3.2 + pace * 3.7,
      pulse: Math.min(0.067, pace * 0.015),
    };
  }
  if (tracked && combat) {
    const pace = Math.max(speed, Math.abs(j.steering) * 2.7);
    return {
      body: 20 + rpm * 27,
      cutoff: 128 + rpm * 71,
      level: 0.053 + 0.036 * rpm,
      whine: 61 + pace * 6.8 + load * 4,
      tone: 0.022 * rpm,
      filter: 622 + pace * 44,
      wind: 0.034 + pace * 0.005 + 0.028 * brake,
      beat: 4 + pace * 3.3,
      pulse: Math.min(0.081, pace * 0.016),
    };
  }
  if (tracked)
    return {
      body: 22 + rpm * 33,
      cutoff: 146 + load * 92,
      level: 0.048 + rpm * 0.032,
      whine: 87 + speed * 9,
      tone: 0.016 * rpm,
      filter: 790 + speed * 39,
      wind: 0.03 + speed * 0.0046 + 0.02 * brake,
      beat: 3 + speed * 4.1,
      pulse: Math.min(0.054, speed * 0.011),
    };
  if (j.id === "mako")
    return {
      body: 43 + speed * 7,
      cutoff: 217,
      level: 0.021,
      whine: 119 + speed * 18,
      tone: 0.009 + load * 0.018,
      filter: 710 + speed * 42,
      wind: speed * 0.0032 + brake * 0.053,
      beat: 0,
      pulse: 0,
    };
  const truck = j.id === "atlas";
  // A short drop in pitch marks the upshift. The electric quad and fans
  // above use a continuous sweep instead of artificial gears.
  const gear = Math.min(3, Math.floor(speed / (bike ? 7 : truck ? 4.5 : 5.1)));
  const frequency =
    (bike ? 53 : truck ? 28 : 32) +
    speed * (bike ? 5.7 : truck ? 3.1 : 3.4) -
    gear * (bike ? 22 : 9) +
    load * (bike ? 23 : 8);
  return {
    body: frequency,
    cutoff: (bike ? 394 : truck ? 154 : 180) + 85 * load,
    level: truck ? 0.05 + 0.019 * load : 0.028 + speed * 0.0015,
    whine: frequency * (bike ? 2.03 : truck ? 3.56 : 2.4),
    tone: 0.006 + load * 0.01,
    filter: (bike ? 960 : 710) + speed * 42,
    wind: speed * 0.0032 + brake * 0.053,
    beat: truck ? frequency * 0.51 : 0,
    pulse: truck ? 0.023 * rpm : 0,
  };
}

// A four-blade disk at ~4.36 rev/s for the twin lift fans. Put the
// blade loading in the bass, *not* on the whole spectrum: gating the
// wash and compressor as well makes an approaching aircraft sound like fire.
export function rotorBed(twin = false) {
  const sampleRate = 24000;
  const buffer = new AudioBuffer({
    numberOfChannels: 1,
    length: sampleRate * 2,
    sampleRate,
  });
  const row = buffer.getChannelData(0);
  const random = rng(twin ? 276 : 593);
  const order = twin ? 3 : 5;
  let wake = 0,
    slip = 0,
    flow = 0,
    intake = 0;
  for (let i = 0; i < row.length; i++) {
    const t = (2 * Math.PI * i) / sampleRate;
    const swell = Math.sin(t * 1.5) + 0.51 * Math.sin(t * 2.5);
    const blade = (twin ? 17.5 : 11) * t + 0.142 * swell;
    const beat = Math.sin(blade) + 0.22 * Math.sin(2 * blade);
    const load =
      0.086 * Math.sin(blade * order) +
      0.061 * Math.sin(blade * (order + 1) + 0.7) +
      0.039 * Math.sin(blade * (order + 2) - 0.4);
    const white = random() * 2 - 1;
    flow += 0.151 * (white - flow);
    wake += 0.047 * (flow - wake);
    slip += 0.122 * (flow - slip);
    intake += 0.41 * (white - intake);
    const fade = Math.min(1, i / 260, (row.length - i) / 260);
    // The slow difference between the two fans never cuts the wash out.
    // On a helo, the blade crossings add a higher beating partial.
    const second = twin
      ? 0.047 * Math.sin(51 * t - 0.26 * swell) + 0.021 * Math.sin(85 * t)
      : 0.031 * Math.sin(10 * blade - 0.45 * swell) +
        0.017 * Math.sin(16 * blade);
    const spool = (twin ? 412 : 536) * t + 2.7 * swell + 0.73 * Math.sin(t * 6);
    row[i] =
      (1 + (twin ? 0.29 : 0.46) * beat) * load +
      second +
      0.014 * Math.sin(spool) +
      0.007 * Math.sin(spool * 2 + 0.53) +
      fade *
        (wake * (0.72 + 0.33 * beat) +
          (slip - wake) * (0.71 + (twin ? 0.25 : 0.42) * beat) +
          (flow - slip) * (0.193 + 0.035 * swell) +
          (intake - flow) * 0.055);
  }
  return buffer;
}

// Blade-pass frequencies from the visible hubs: three blades at
// 23 rad/s (Kite), four at 21 (Petrel), three at 24 (Osprey).
const rotorPitch = (chassis) =>
  chassis.combat ? 1 : chassis.tilt ? 0.655 : 1.215;
const airBed = (chassis, beds) =>
  chassis.jet ? "jet" : chassis.tilt && beds.tilt ? "tilt" : "air";

// A single baked mono loop for all travelling trucks. Each live instance
// only changes playback speed, pan and gain. Rotorcraft and jets use
// their own loops.
function diesel(ctx) {
  const buffer = ctx.createBuffer(1, 24000, 24000);
  const row = buffer.getChannelData(0);
  const random = rng(5621);
  let low = 0,
    exhaust = 0;
  for (let i = 0; i < row.length; i++) {
    const t = (i * Math.PI * 2) / row.length;
    const throb = 0.81 + 0.17 * Math.sin(t * 17) + 0.08 * Math.sin(t * 19);
    const phase = 43 * t + 0.16 * Math.sin(t * 11) + 0.17 * Math.sin(t * 7);
    const valve = (0.5 + 0.5 * Math.cos(phase)) ** 5;
    const noise = random() * 2 - 1;
    low += (noise - low) * 0.116;
    exhaust += (noise - exhaust) * 0.418;
    const wrap = Math.min(1, i / 211, (row.length - i) / 211);
    row[i] =
      throb *
        (0.33 * Math.sin(phase) +
          0.17 * Math.sin(phase * 2) +
          0.067 * Math.sin(phase * 5) +
          wrap * (low * 0.54 + (0.619 * exhaust + 0.39 * low) * valve)) +
      0.082 * Math.sin(t * 63 + 0.47 * Math.sin(t * 11)) +
      0.031 * Math.sin(t * 279 + 0.4 * Math.sin(t * 9));
  }
  return buffer;
}

// The intake's two drifting orders cut through a continuous exhaust roll.
// No blade envelope here, including on a low attack pass.
function turbine(ctx) {
  const buffer = ctx.createBuffer(1, 24000, 24000);
  const row = buffer.getChannelData(0);
  const random = rng(8463);
  let rumble = 0,
    airflow = 0;
  for (let n = 0; n < row.length; n++) {
    const t = (2 * Math.PI * n) / row.length;
    const air = random() * 2 - 1;
    airflow += 0.29 * (air - airflow);
    rumble += 0.042 * (airflow - rumble);
    const spool = 645 * t + 3.23 * Math.sin(t * 5) + 1.4 * Math.sin(t * 9);
    const fade = Math.min(1, n / 240, (row.length - n) / 240);
    row[n] =
      fade * (0.94 * rumble + 0.238 * (airflow - rumble)) +
      Math.sin(91 * t + 0.279 * Math.sin(t * 5)) * 0.035 +
      Math.sin(spool) * 0.032 +
      Math.sin(spool * 2 + Math.sin(t * 4)) * 0.015;
  }
  return buffer;
}

// Two staggered chains share a loop. Baked contacts avoid a new sound
// source for each link, even when the driver pivots at full speed.
function trackBed(ctx) {
  const length = 24000,
    buffer = ctx.createBuffer(2, length, length);
  const random = rng(621);
  for (let i = 0; i < 2; i++) {
    const row = buffer.getChannelData(i);
    for (let n = 0; n < 18; n++) {
      const start = Math.floor((length * (n + i * 0.33)) / 18);
      const gain = 0.63 + random() * 0.37;
      const pitch = 323 + random() * 60;
      let body = 0;
      for (let k = 0; k < 1320; k++) {
        const t = k / length;
        body += (random() - 0.5 - body) * 0.42;
        row[(start + k) % length] +=
          gain *
          Math.min(k / 16, 1) *
          Math.exp(-t * 112) *
          (1.35 * body +
            0.23 * Math.sin(2 * Math.PI * t * pitch) +
            0.11 * Math.sin(2 * Math.PI * t * 893));
      }
    }
  }
  return buffer;
}

export function motorBeds(ctx, rotors, fans = rotors) {
  return {
    air: rotors,
    tilt: fans,
    jet: turbine(ctx),
    road: diesel(ctx),
    track: trackBed(ctx),
  };
}

// One additional texture while driving, never a second fleet of idle
// sources. Crossfade out on dismount; a fresh seat shares the same motor.
export function runningGear(
  ctx,
  master,
  rotors,
  beds = motorBeds(ctx, rotors),
) {
  let playing;
  return (ride, enclosed = false) => {
    const now = ctx.currentTime,
      c = ride?.chassis;
    const bed = c?.air
      ? airBed(c, beds)
      : c?.tracked
        ? "track"
        : c && ["atlas", "scout", "swift"].includes(ride.id)
          ? "road"
          : null;
    if (playing && playing.bed !== bed) {
      playing.level.setTargetAtTime(0, now, 0.057);
      playing.source.stop(now + 0.31);
      playing = null;
    }
    if (!bed) return;
    if (!playing) {
      const source = ctx.createBufferSource(),
        fader = ctx.createGain();
      source.buffer = beds[bed];
      source.loop = true;
      fader.gain.value = 0;
      source.connect(fader);
      fader.connect(master);
      source.onended = () => {
        source.disconnect();
        fader.disconnect();
      };
      source.start();
      playing = { source, level: fader.gain, bed };
    }
    const pace = Math.max(Math.abs(ride.speed), Math.abs(ride.steering) * 2.7);
    const rpm = ride.rpm;
    let rate, level;
    if (bed === "track") {
      rate = (c.combat ? 0.41 : 0.52) + pace * 0.092;
      level = Math.min(c.combat ? 0.31 : 0.23, pace * 0.062);
    } else if (bed === "jet") {
      rate = 0.517 + 0.642 * rpm + pace * 0.004;
      level = 0.139 * rpm * (ride.sport ? 1.48 : 1) * (enclosed ? 0.7 : 1);
    } else if (bed === "air" || bed === "tilt") {
      rate = Math.max(0.15, rpm) * rotorPitch(c);
      level = rpm * (c.combat ? 0.2 : 0.155) * (enclosed ? 0.65 : 1);
    } else {
      rate = (c.bike ? 1.66 : 0.8) + rpm * (c.bike ? 2.6 : 0.63);
      level = (c.bike ? 0.048 : 0.107) * (0.48 + rpm);
    }
    playing.source.playbackRate.setTargetAtTime(rate, now, 0.09);
    playing.level.setTargetAtTime(level, now, 0.06);
  };
}

export function spatialLoop(ctx, master, buffer, speed = 1) {
  const source = ctx.createBufferSource(),
    amp = ctx.createGain(),
    pan = ctx.createStereoPanner();
  source.buffer = buffer;
  source.loop = true;
  source.playbackRate.value = speed;
  amp.gain.value = 0;
  source.connect(amp);
  amp.connect(pan);
  pan.connect(master);
  source.onended = () => {
    source.disconnect();
    amp.disconnect();
    pan.disconnect();
  };
  source.start();
  return { source, rate: source.playbackRate, level: amp.gain, pan: pan.pan };
}

export function filteredLoop(ctx, output, buffer, type, resonance) {
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = resonance;
  filter.connect(output);
  const bed = spatialLoop(ctx, filter, buffer);
  bed.source.addEventListener("ended", () => filter.disconnect(), {
    once: true,
  });
  bed.frequency = filter.frequency;
  return bed;
}

// A rotor heard across the inlet loses intake hiss before its blade note.
// The same propagation applies to an actual ship and the supply flight.
export function flightCutoff(distance, indoors, blocked = false) {
  return Math.min(
    blocked ? 530 : indoors ? 850 : 12000,
    400 + 11700 / (1 + (distance / 24) ** 1.72),
  );
}

export function trafficMixer(
  ctx,
  master,
  rotors,
  beds = motorBeds(ctx, rotors),
) {
  const voices = new Map(),
    tails = new Map();
  let previous = -1;
  let lastX = 0,
    lastY = 0,
    lastZ = 0;
  return (fleet, listener, indoors, walls) => {
    const t = ctx.currentTime;
    const elapsed = t - previous;
    if (fleet && elapsed < 0.045) return;
    previous = fleet ? t : -1;
    for (const [source, end] of tails) {
      if (t >= end) tails.delete(source);
      else if (!fleet) source.stop?.(t);
    }
    if (!fleet) {
      for (const voice of voices.values()) voice.source.stop?.(t);
      voices.clear();
      tails.clear();
      return;
    }
    const { x, y, z, yaw } = listener;
    // Only the listener needs a motion estimate. Ignore a respawn, a
    // dismount camera jump or the gap between operations.
    const vx = (x - lastX) / elapsed,
      vy = (y - lastY) / elapsed,
      vz = (z - lastZ) / elapsed;
    const moving = elapsed < 0.2 && Math.hypot(vx, vy, vz) < 94;
    lastX = x;
    lastY = y;
    lastZ = z;
    for (let i = 0; i < fleet.length; i++) {
      const j = fleet[i];
      if (
        (!j.ai && !j.returning) ||
        j.enabled === false ||
        j.destroyed ||
        j.dummy
      )
        continue;
      const dx = j.x - x,
        dy = j.y + 1 - y,
        dz = j.z - z,
        d = Math.hypot(dx, dy, dz);
      let voice = voices.get(j);
      const reach = j.chassis.pass
        ? 272
        : j.chassis.combat || j.chassis.jet
          ? 132
          : 105;
      if (d > reach + (voice ? 7 : 0)) continue;
      const air = j.chassis.air;
      if (!voice) {
        // Identity, not the fleet index: the next operation can park a
        // truck in the slot previously occupied by a helicopter.
        const texture = air ? beds[airBed(j.chassis, beds)] : beds.road;
        voice = air
          ? filteredLoop(ctx, master, texture, "lowpass", 0)
          : spatialLoop(ctx, master, texture);
        voices.set(j, voice);
      }
      // Project the actual drivetrain velocity along the current bearing.
      // Differencing ranges loses the first note and a symmetric fly-by.
      const sin = Math.sin(j.yaw ?? 0),
        cos = Math.cos(j.yaw ?? 0),
        drift = (air ? j.airDrift : j.drift) ?? 0,
        distance = Math.max(1, d);
      const radial =
        (-(j.speed ?? 0) * (sin * dx + cos * dz) +
          drift * (cos * dx - sin * dz) +
          (j.vertical ?? 0) * dy) /
        distance;
      const approach = moving ? (vx * dx + vy * dy + vz * dz) / distance : 0;
      voice.seen = t;
      const revs = air
        ? j.rpm
        : j.chassis.tracked
          ? 0.67 + 0.56 * j.rpm
          : 0.88 + 0.69 * j.rpm;
      const pitch =
        air && !j.chassis.jet
          ? rotorPitch(j.chassis)
          : j.id === "squall"
            ? 0.854
            : j.chassis.combat
              ? 0.77
              : 1;
      voice.rate.setTargetAtTime(
        (pitch * Math.max(0.19, revs) * (343 + approach)) / (343 + radial),
        t,
        0.079,
      );
      const pan = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(3, d);
      voice.pan.setTargetAtTime(pan, t, 0.057);
      if (d < 54 && walls?.length && t >= (voice.nextCheck ?? 0)) {
        voice.nextCheck = t + 0.16;
        voice.blocked = !lineOfSight(
          listener,
          { x: j.x, y: j.y + 1, z: j.z },
          walls,
        );
      }
      const blocked = walls?.length && d < 54 && voice.blocked;
      // Looking up the exhaust cone after the pass is louder and darker
      // than hearing the intake on approach. Use the actual body heading.
      const exhaust = j.chassis.jet
        ? Math.max(0, -(dx * sin + dz * cos) / distance)
        : 0;
      if (air)
        voice.frequency.setTargetAtTime(
          flightCutoff(d, indoors, blocked) * (1 - 0.47 * exhaust),
          t,
          0.08,
        );
      const shade = (blocked ? 0.48 : 1) * (indoors ? 0.48 : 1);
      const level = j.chassis.pass
        ? 0.827
        : air
          ? (j.chassis.jet ? 0.467 : 0.29) * j.rpm
          : 0.186;
      const radius = j.chassis.pass ? 70 : air ? 31 : 19;
      const target =
        (shade * level * (1 + 0.43 * exhaust)) / (1 + (d / radius) ** 2);
      // Release automatically when a match ends or this vehicle disappears.
      voice.level.cancelScheduledValues(t);
      voice.level.setTargetAtTime(target, t, 0.072);
      voice.level.setTargetAtTime(0, t + 0.12, 0.086);
    }
    for (const [vehicle, voice] of voices) {
      if (voice.seen === t) continue;
      // Let the last scheduled fade run, then release the graph after
      // five time constants. Do not restart the envelope on removal.
      const end = Math.max(t, voice.seen + 0.55);
      voice.source.stop?.(end);
      if (end > t) tails.set(voice.source, end);
      voices.delete(vehicle);
    }
  };
}

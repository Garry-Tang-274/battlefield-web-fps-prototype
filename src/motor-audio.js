import { lineOfSight, rng } from "./core.js?rev=20261216-r7";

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
      beat: 2 + rpm * (tilt ? 16 : 11),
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

// A single baked mono loop for all travelling trucks. Each live instance
// only changes playback speed, pan and gain. Rotorcraft and jets use
// their own loops. No per-frame filters or one-shots are required.
function diesel(ctx) {
  const buffer = ctx.createBuffer(1, 24000, 24000);
  const row = buffer.getChannelData(0);
  for (let i = 0; i < row.length; i++) {
    const t = (i * Math.PI * 2) / row.length;
    const throb = 0.6 + 0.29 * Math.sin(t * 17) + 0.1 * Math.sin(t * 19);
    row[i] =
      throb *
        (0.38 * Math.sin(t * 43) +
          0.18 * Math.sin(t * 86) +
          0.13 * Math.sin(t * 151)) +
      0.08 * Math.sin(t * 63 + 0.47 * Math.sin(t * 11)) +
      0.024 * Math.sin(t * 279);
  }
  return buffer;
}

// The unoccupied jet gets a soft turbine wash rather than a blade loop.
function turbine(ctx) {
  const buffer = ctx.createBuffer(1, 24000, 24000);
  const row = buffer.getChannelData(0);
  const random = rng(8463);
  let rumble = 0;
  for (let n = 0; n < row.length; n++) {
    const t = (2 * Math.PI * n) / row.length;
    rumble = rumble * 0.89 + 0.1 * (random() - 0.5);
    const fade = Math.min(1, n / 120, (row.length - n) / 120);
    row[n] =
      fade * rumble +
      Math.sin(91 * t) * 0.054 +
      Math.sin(645 * t + Math.sin(t * 6) * 2) * 0.032;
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

// One additional texture while driving, never a second fleet of idle
// sources. Crossfade out on dismount; a fresh seat shares the same motor.
export function runningGear(ctx, master, rotors) {
  const beds = { air: rotors, road: diesel(ctx), track: trackBed(ctx) };
  let playing;
  return (ride, enclosed = false) => {
    const now = ctx.currentTime,
      c = ride?.chassis;
    const bed = c?.rotor
      ? "air"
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
    } else if (bed === "air") {
      rate = 0.25 + rpm * (c.combat ? 1 : c.tilt ? 0.65 : 0.82);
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

export function trafficMixer(ctx, master, rotors) {
  const voices = [],
    road = diesel(ctx);
  let previous = -1;
  return (fleet, listener, indoors, walls) => {
    const t = ctx.currentTime;
    if (t - previous < 0.045) return;
    previous = t;
    const { x, y, z, yaw } = listener;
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
        dz = j.z - z,
        d = Math.hypot(dx, j.y + 1 - y, dz);
      if (d > (j.chassis.combat ? 132 : 105)) continue;
      const air = j.chassis.air;
      const voice = (voices[i] ??= spatialLoop(
        ctx,
        master,
        j.chassis.jet ? turbine(ctx) : air ? rotors : road,
      ));
      const radial =
        (-j.speed * (Math.sin(j.yaw) * dx + Math.cos(j.yaw) * dz)) /
        Math.max(1, d);
      const revs = air
        ? j.rpm
        : j.chassis.tracked
          ? 0.67 + 0.56 * j.rpm
          : 0.88 + 0.69 * j.rpm;
      const pitch = j.chassis.combat ? (air ? 1.24 : 0.77) : 1;
      voice.rate.setTargetAtTime(
        (pitch * revs * 342) / (342 + radial),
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
      const shade = walls?.length && d < 54 && voice.blocked ? 0.48 : 1;
      const level =
        (shade * (air ? 0.34 : 0.186) * (indoors ? 0.48 : 1)) /
        (1 + (d / (air ? 31 : 19)) ** 2);
      // Release automatically when a match ends or this vehicle disappears.
      voice.level.cancelScheduledValues(t);
      voice.level.setTargetAtTime(level, t, 0.072);
      voice.level.setTargetAtTime(0, t + 0.12, 0.086);
    }
  };
}

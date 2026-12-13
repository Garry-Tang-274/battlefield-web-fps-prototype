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
};

export function motorVoice(j) {
  const speed = Math.abs(j.speed),
    load = Math.abs(j.throttle);
  const { air, tilt, tracked, amphibious, bike, combat } = j.chassis;
  const rpm = j.rpm,
    brake = j.braking ? Math.min(1, speed * 0.24) : 0;
  if (j.chassis.jet) {
    const flow = speed / j.chassis.top;
    return {
      body: 37 + rpm * 71,
      cutoff: 176 + load * 181,
      level: 0.018 + rpm * 0.056,
      whine: 270 + rpm * 810 + flow * 180,
      tone: 0.006 + 0.008 * rpm,
      filter: 320 + rpm * 730 + flow * 1300,
      wind: 0.045 + 0.125 * rpm + 0.19 * flow,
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
        wind: 0.162 * thrust + speed * 0.003,
        beat: 3 + rpm * 19,
        pulse: 0.148 * thrust,
      };
    return {
      body: 24 + (tilt ? 43 : 56) * rpm,
      cutoff: 149 + j.cruise * 93,
      level: 0.069 * thrust,
      whine: 137 + (tilt ? 391 : 510) * rpm + 198 * j.cruise,
      tone: 0.012 * thrust,
      filter: 120 + rpm * 391 + 560 * j.cruise,
      wind: 0.203 * thrust + 0.056 * j.cruise,
      beat: 2 + rpm * (tilt ? 16 : 11),
      pulse: (0.17 - 0.09 * j.cruise) * thrust,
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
  let rumble = 0;
  for (let n = 0; n < row.length; n++) {
    const t = (2 * Math.PI * n) / row.length;
    rumble = rumble * 0.89 + 0.1 * (Math.random() - 0.5);
    const fade = Math.min(1, n / 120, (row.length - n) / 120);
    row[n] =
      fade * rumble +
      Math.sin(91 * t) * 0.054 +
      Math.sin(645 * t + Math.sin(t * 6) * 2) * 0.032;
  }
  return buffer;
}

function distant(ctx, master, buffer) {
  const source = ctx.createBufferSource(),
    amp = ctx.createGain(),
    pan = ctx.createStereoPanner();
  source.buffer = buffer;
  source.loop = true;
  amp.gain.value = 0;
  source.connect(amp);
  amp.connect(pan);
  pan.connect(master);
  source.start();
  return { rate: source.playbackRate, level: amp.gain, pan: pan.pan };
}

export function trafficMixer(ctx, master, rotors) {
  const voices = [],
    road = diesel(ctx);
  let previous = -1;
  return (fleet, listener, indoors) => {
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
      const voice = (voices[i] ??= distant(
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
      const level =
        ((air ? 0.34 : 0.186) * (indoors ? 0.48 : 1)) /
        (1 + (d / (air ? 31 : 19)) ** 2);
      // Release automatically when a match ends or this vehicle disappears.
      voice.level.cancelScheduledValues(t);
      voice.level.setTargetAtTime(level, t, 0.072);
      voice.level.setTargetAtTime(0, t + 0.12, 0.086);
    }
  };
}

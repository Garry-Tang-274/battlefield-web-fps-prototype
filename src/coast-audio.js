import { clamp, distance, rng, surfaceHeight } from "./core.js?rev=20261226-r2";
import { CROSSINGS, highway } from "./theatre.js?rev=20261226-r2";

// All three maps share the channels, western light and the flight
// paths of the four flocks drawn by atmosphere.js. The calls stay in the
// scene when the player turns rather than following the camera like UI.
const light = { x: -155, y: 22, z: 66 };
const birds = [
  { x: -96, y: 24, z: 18 },
  { x: 79, y: 26, z: -88 },
  { x: 112, y: 23, z: 44 },
  { x: -36, y: 25, z: -87 },
];

// Use the shoreline rather than the nearest road. A causeway separates
// the two lobes of surf; the centre of the crossing isn't open water.
function shoreline({ x, y, z, yaw }) {
  const a = Math.abs(x),
    b = Math.abs(z);
  const coast = 310 - Math.max(a, b);
  const axis =
    134 + 2.4 * Math.sin(0.073 * z) + 1.3 * Math.sin(0.131 * z + x * 0.03);
  let bridge = Infinity;
  for (const strip of CROSSINGS) bridge = Math.min(bridge, Math.abs(z - strip));
  const inlet = Math.hypot(
    Math.max(0, Math.abs(a - axis) - 24),
    Math.max(0, 14 - bridge),
  );
  const side =
    inlet < coast
      ? Math.sign(x) * clamp((axis - a) / 24, -1, 1) * Math.cos(yaw)
      : a > b
        ? Math.sign(x) * Math.cos(yaw)
        : -Math.sign(z) * Math.sin(yaw);
  const edge =
    clamp(1 - Math.min(coast, inlet) / 53, 0, 1) * clamp((37 - y) / 32, 0, 1);
  return { side, edge };
}

function scrub(ear, random) {
  // A single patch, not a loop in each ear. Keep it on dry ground and
  // outside the road and apron surfaces.
  const angle = random() * 6.283;
  for (let i = 0; i < 5; i++) {
    const radius = 13 + random() * 11;
    const x = ear.x + Math.cos(angle + i * 2.4) * radius;
    const z = ear.z + Math.sin(angle + i * 2.4) * radius;
    const h = surfaceHeight(x, z);
    if ((h === 0 || h > 0.13) && !highway(x, z)) return { x, y: h + 0.37, z };
  }
}

// Reuse the wind and spray beds already made for the vehicles and rain.
// One fader gates the entire backdrop. No weather, even a manually
// selected storm, leaks into a menu audition.
export class Coast {
  constructor(ctx, remote, noise, shower) {
    this.ctx = ctx;
    this.random = rng(7502);
    this.calls = new Map();
    this.active = false;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(remote);
    const loop = (buffer, rate) => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.playbackRate.value = rate;
      source.start();
      return source;
    };
    const modulate = (target, rate, amount) => {
      const lfo = ctx.createOscillator(),
        depth = ctx.createGain();
      lfo.frequency.value = rate;
      depth.gain.value = amount;
      lfo.connect(depth);
      depth.connect(target);
      lfo.start();
      return lfo;
    };
    const low = ctx.createBiquadFilter(),
      air = ctx.createGain();
    low.frequency.value = 430;
    air.gain.value = 0;
    loop(noise, 1).connect(low);
    low.connect(air);
    air.connect(this.out);
    this.gust = modulate(low.frequency, 0.118, 97).frequency;
    this.wind = low.frequency;
    this.air = air.gain;
    const foam = ctx.createBiquadFilter(),
      wash = ctx.createGain();
    const shore = ctx.createStereoPanner();
    this.pan = shore.pan;
    foam.frequency.value = 663;
    wash.gain.value = 0;
    loop(noise, 0.719).connect(foam);
    foam.connect(shore);
    // The surge grows as it breaks. The stereo foam decays at its own
    // slower rate, rather than pulsing in lockstep with the breaker.
    const surge = ctx.createGain(),
      strength = ctx.createGain();
    surge.gain.value = 0.798;
    strength.gain.value = 0.342;
    shore.connect(surge);
    surge.connect(wash);
    wash.connect(this.out);
    const swell = modulate(foam.frequency, 0.164, 284);
    swell.connect(strength);
    strength.connect(surge.gain);
    this.swell = swell.frequency;
    this.foam = foam.frequency;
    this.wash = wash.gain;
    // A slower, stereo crest keeps the mono swell from repeating.
    const crest = ctx.createBiquadFilter(),
      spray = ctx.createGain();
    crest.frequency.value = 1210;
    spray.gain.value = 0.47;
    loop(shower, 0.567).connect(crest);
    crest.connect(spray);
    spray.connect(wash);
    this.crest = crest.frequency;
    modulate(spray.gain, 0.096, 0.41);
  }

  quiet() {
    const t = this.ctx.currentTime;
    for (const [source, gain] of this.calls) {
      gain.setTargetAtTime(0, t, 0.009);
      source.stop(this.ctx.state === "running" ? t + 0.054 : t);
    }
    this.calls.clear();
  }

  reset(active, newRound = false) {
    this.active = !!active;
    this.quiet();
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, t, 0.008);
    this.air.setTargetAtTime(0, t, 0.016);
    this.wash.setTargetAtTime(0, t, 0.016);
    this.nextMix = this.quietUntil = t;
    // Pausing or moving the volume slider cannot re-arm the beacon.
    this.nextHorn = newRound ? t : (this.nextHorn ?? t);
    const earliest = t + 4.7 + this.random() * 2.1;
    this.nextCall = newRound
      ? earliest
      : Math.max(this.nextCall ?? t, earliest);
    this.level = 0;
  }

  weather(wet, dusk) {
    const now = this.ctx.currentTime;
    const raining = wet >= 0.43;
    const change = dusk !== this.dusk || raining !== this.raining;
    // A dynamic front can report a new float every video frame.
    if (!change && wet !== 0 && wet !== 1 && Math.abs(wet - this.rain) < 0.018)
      return;
    if (change) {
      this.quiet();
      this.nextCall = now + 3.7 + this.random() * 3;
      this.nextMix = now;
    }
    this.dusk = dusk;
    this.raining = raining;
    this.rain = wet;
    // Calmer ground air at dusk; a front opens the high end of the surf.
    this.wind.setTargetAtTime((dusk ? 228 : 497) + wet * 177, now, 0.42);
    this.gust.setTargetAtTime((dusk ? 0.076 : 0.118) + wet * 0.067, now, 0.5);
    this.foam.setTargetAtTime((dusk ? 498 : 797) + wet * 231, now, 0.61);
    this.swell.setTargetAtTime((dusk ? 0.112 : 0.164) + wet * 0.051, now, 0.5);
    this.crest.setTargetAtTime((dusk ? 918 : 1616) + wet * 691, now, 0.56);
  }

  // Never add a call in a firefight, while sighting, or over a score cue.
  // A nearby step opens a little more space, without touching its direction.
  soften(seconds) {
    if (!this.active) return;
    const now = this.ctx.currentTime;
    if (now >= this.quietUntil) this.nextMix = now;
    this.quietUntil = Math.max(this.quietUntil, now + seconds);
  }

  listen(ear, player, cabin, busy) {
    const now = this.ctx.currentTime;
    if (!this.active || now < this.nextMix || this.ctx.state !== "running")
      return;
    this.nextMix = now + 0.105;
    const { side, edge } = shoreline(ear);
    const searching = player.ads > 0.28 || player.focus > 0.2;
    const quiet = now < this.quietUntil || busy || player.pressure > 0.19;
    const level = player.dead ? 0.28 : quiet ? 0.53 : searching ? 0.67 : 1;
    if (level !== this.level) {
      this.out.gain.setTargetAtTime(
        level,
        now,
        level < this.level ? 0.055 : 0.31,
      );
      this.level = level;
    }
    this.pan.setTargetAtTime(side * 0.67, now, 0.16);
    this.air.setTargetAtTime(
      cabin ? 0.011 : (this.dusk ? 0.031 : 0.044) + 0.011 * this.rain,
      now,
      0.25,
    );
    this.wash.setTargetAtTime(
      cabin ? 0 : edge * edge * (0.127 + this.rain * 0.023),
      now,
      0.43,
    );
    if (
      cabin ||
      quiet ||
      searching ||
      player.dead ||
      player.vehicle ||
      player.para
    ) {
      if (this.calls.size) this.quiet();
      this.nextCall = Math.max(this.nextCall, now + 2.7);
      return;
    }
    if (now < this.nextCall || ear.y > 26 || this.calls.size) return;
    this.nextCall = now + 14 + this.random() * 19;
    const tower = distance(light, ear);
    if (
      tower < 156 &&
      (this.rain > 0.57 || (this.dusk && edge > 0.37)) &&
      now >= this.nextHorn
    ) {
      this.nextHorn = now + 51 + this.random() * 34;
      return {
        id: "foghorn",
        position: light,
        gain: Math.min(0.893, 0.22 + tower * 0.0057),
        rate: 0.978 + this.random() * 0.045,
      };
    }
    if (this.raining) return;
    if (this.dusk) {
      const position = scrub(ear, this.random);
      if (position)
        return {
          id: "crickets",
          position,
          gain: 0.117,
          rate: 0.895 + this.random() * 0.22,
        };
      return;
    }
    let position,
      nearest = 173;
    for (const bird of birds) {
      const d = distance(bird, ear);
      if (d < nearest) {
        position = bird;
        nearest = d;
      }
    }
    if (position)
      return {
        id: "shearwater",
        position,
        gain: Math.min(0.642, 0.194 + nearest * 0.0036),
        rate: 0.876 + this.random() * 0.193,
      };
  }
}

// Short, non-looping takes. Put the distant returns in the take rather
// than running a second reverb or creating a synthetic contact on the map.
// A low fog signal needs much less bandwidth than a wing rasp.
export function coastalBank(add, random) {
  const tau = 2 * Math.PI;
  add(
    "shearwater",
    1.16,
    (_ring, rub, _grit, row, hz) => {
      const throat = 771 + random() * 197;
      const replies =
        random() < 0.5
          ? [
              [0.764, 0.176, 0.39],
              [0.98, 0.135, 0.24],
            ]
          : [[0.706, 0.299, 0.43]];
      for (const [start, length, strength] of [[0, 0.598, 1], ...replies]) {
        let phase = 0,
          jitter = 0;
        const from = Math.floor(hz * start),
          n = Math.floor(hz * length);
        rub(start, length, 632, 5468, 1.16 * strength, 0.059);
        rub(
          start + length * 0.53,
          length * 0.461,
          618,
          4791,
          0.79 * strength,
          0.031,
        );
        for (let i = 0; i < n; i++) {
          const t = i / n;
          jitter += 0.21 * (row[from + i] - jitter);
          const rasp = Math.sin(tau * length * (30 * t + 13 * t * t));
          const pitch =
            throat *
            (0.891 +
              0.27 * Math.min(1, t * 5.6) -
              0.43 * t +
              0.026 * rasp +
              0.23 * jitter);
          phase += (tau * pitch) / hz;
          const level =
            Math.min(1, t * 9) * (1 - t * t) * strength * (0.84 + 0.24 * rasp);
          row[from + i] +=
            level *
            ((0.25 + 0.08 * rasp) * Math.sin(phase) +
              0.275 * Math.sin(phase * 2.008) +
              0.206 * Math.sin(phase * 3.02) +
              0.173 * Math.sin(phase * 0.496));
        }
      }
    },
    2,
    16000,
  );
  add(
    "crickets",
    1.92,
    (_ring, rub, _grit, row, hz) => {
      // Two insects calling out of phase, with irregular trains of
      // wing strokes. Avoid a regular beeping cadence like the terminals.
      for (const start of [0, 0.127, 0.271, 0.689, 0.913, 1.241, 1.27]) {
        const pitch = 3290 + random() * 1240;
        let t = start + random() * 0.142;
        const count = 3 + Math.floor(random() * 9);
        for (let syllable = 0; syllable < count; syllable++) {
          const from = Math.floor(hz * t),
            n = Math.floor(hz * (0.009 + random() * 0.012));
          const level =
            (0.53 + random() * 0.434) *
            Math.sin((Math.PI * (syllable + 0.69)) / (count + 0.39));
          let phase = 0;
          for (let i = 0; i < n; i++) {
            const u = i / n;
            phase += (tau * pitch * (1.051 - 0.093 * u)) / hz;
            row[from + i] +=
              level *
              Math.sin(Math.PI * u) *
              (0.394 * Math.sin(phase) + 0.195 * Math.sin(1.07 * phase));
          }
          rub(t, 0.034, 2440, 7260, 0.856 * level, 0.005);
          t += 0.018 + random() * 0.011;
        }
      }
    },
    2,
    22050,
  );
  add(
    "foghorn",
    2.837,
    (_ring, rub, _grit, row, hz) => {
      let a = 0,
        b = 0;
      for (let i = 0; i < hz * 1.74; i++) {
        const t = i / hz,
          attack = Math.min(1, t / 0.224),
          vent = Math.max(0, t - 1.28) / 0.46;
        const pitch =
          114.3 + 2.3 * attack - 4.9 * vent + 0.46 * Math.sin(11.37 * t);
        a += (tau * pitch) / hz;
        b += (tau * (pitch + 1.213 + 0.34 * Math.sin(5.7 * t))) / hz;
        const level = attack * attack * (1 - vent * vent);
        row[i] =
          level *
          (0.284 * Math.sin(a) +
            0.179 * Math.sin(a * 2) +
            0.113 * Math.sin(3 * a) +
            0.149 * Math.sin(b) +
            0.078 * Math.sin(b * 4) +
            0.064 * Math.sin(b * 5));
      }
      rub(0, 1.71, 64, 779, 0.93, 0.192);
      rub(0.126, 1.46, 232, 1420, 0.58, 0.191);
      rub(1.26, 0.583, 119, 718, 0.321, 0.081);
      // A diffuse answer off the seawall, with the upper partials lost.
      let echo = 0;
      const delay = Math.round(hz * 0.417);
      for (let i = delay; i < row.length; i++) {
        echo += (row[i - delay] - echo) * 0.086;
        row[i] += echo * 0.396 * Math.min(1, (row.length - i) / (0.31 * hz));
      }
    },
    1,
    8000,
  );
}

import {
  hornHz,
  motorVoice,
  trafficMixer,
} from "./motor-audio.js?rev=20261213-r6";
import { Score } from "./music.js?rev=20261213-r6";
import { clamp, rng } from "./core.js?rev=20261213-r6";

// Each report has a brittle onset, overlapping noisy bands and the early
// reflections from the quayside. Bake the short events in advance so a
// whole squad can play them without allocating many live filters per shot.
// Columns: body (Hz), brightness, decay (s), gain and slapback delay (s).
const reports = {
  rifle: [146, 0.75, 0.34, 0.92, 0.079],
  smg: [192, 0.91, 0.235, 0.76, 0.063],
  shotgun: [93, 0.54, 0.53, 1.16, 0.098],
  sniper: [106, 0.89, 0.67, 1.18, 0.124],
  pistol: [233, 0.93, 0.28, 0.8, 0.092],
  turret: [117, 0.58, 0.44, 1.07, 0.088],
};

function reportBank(seed, sampleRate) {
  function voice([pitch, bright, decay, level, slap]) {
    const length = Math.ceil((decay + (slap + 0.007) * 2.52) * sampleRate);
    const buffer = new AudioBuffer({ numberOfChannels: 1, length, sampleRate });
    const row = buffer.getChannelData(0);
    const w = (2 * Math.PI * pitch * (0.95 + seed() * 0.1)) / sampleRate;
    const offset = Math.round((slap + seed() * 0.007) * sampleRate);
    const second = Math.round(offset * (1.63 + seed() * 0.2));
    const third = Math.round(offset * 2.51);
    let lp = 0,
      bp = 0,
      mid = 0,
      soft = 0,
      air = 0;
    let bass = 1,
      body = 1,
      snap = 1,
      tail = 0;
    const fade = (seconds) => Math.exp(-1 / (seconds * sampleRate));
    const a = fade(decay * 0.136),
      b = fade(decay * 0.091),
      c = fade(0.009);
    for (let i = 0; i < Math.floor(decay * sampleRate); i++) {
      const noise = seed() * 2 - 1;
      mid += (noise - mid) * (0.16 + 0.31 * bright);
      soft += (noise - soft) * 0.077;
      air += (noise - air) * 0.67;
      // Damped resonator excited by a noisy burst, not a pitched kick.
      bp += w * (noise - lp - bp * 0.52);
      lp += w * bp;
      const transient = (air - soft) * snap * (0.94 + bright);
      const crunch = (mid - soft) * body * 1.67 + (9 * lp + soft) * bass;
      const attack = Math.min(1, i / (sampleRate * 0.00055));
      const dry = level * attack * Math.tanh(transient + crunch);
      row[i] += dry;
      tail += (dry - tail) * 0.32;
      row[i + offset] += tail * 0.297;
      row[i + second] -= tail * 0.153;
      row[i + third] += tail * 0.072;
      bass *= a;
      body *= b;
      snap *= c;
    }
    return buffer;
  }
  return Object.fromEntries(
    Object.entries(reports).map(([id, profile]) => [
      id,
      [voice(profile), voice(profile), voice(profile)],
    ]),
  );
}

// Original, layered Web Audio synthesis. No samples or network requests.
export class BattlefieldAudio {
  constructor() {
    this.ctx = null;
    this.score = new Score();
    this.volume = 0.65;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this.voices = 0;
    this.lastPass = -1;
    this.active = false;
  }
  // These free-running loops do not require an output device. Build them
  // during loading; the Web Audio source handles the device sample rate.
  prepare() {
    if (!window.AudioBuffer) return;
    const seed = rng(431),
      sampleRate = 48000;
    // Two decorrelated beds: wind-driven spray and resonant drops on metal.
    const shower = new AudioBuffer({
      numberOfChannels: 2,
      length: sampleRate * 3,
      sampleRate,
    });
    for (let ch = 0; ch < 2; ch++) {
      const v = shower.getChannelData(ch);
      let air = 0;
      for (let i = 0; i < v.length; i++) {
        air += (seed() * 2 - 1 - air) * 0.237;
        v[i] = air * 0.64;
      }
      // Reuse the short decay envelope instead of evaluating a fresh
      // exponential for every sample of every drop.
      const env = Float32Array.from(
        { length: Math.round(0.026 * sampleRate) },
        (_, i) => Math.exp((-267 * i) / sampleRate),
      );
      for (let j = 0; j < 682; j++) {
        const start = Math.floor(seed() * v.length),
          gain = 0.164 + 0.42 * seed() ** 4;
        const pitch = 680 + 3180 * seed();
        for (let k = 0; k < env.length; k++) {
          const t = k / sampleRate;
          v[(start + k) % v.length] +=
            gain * env[k] * (0.5 * Math.sin(t * pitch * 6.283) + seed() - 0.5);
        }
      }
    }
    // A seamless two-second loop. Two slightly different rotor rates produce
    // a slow beat. The moving source only updates three parameters at runtime.
    const loop = new AudioBuffer({
      numberOfChannels: 1,
      length: sampleRate * 2,
      sampleRate,
    });
    const a = loop.getChannelData(0);
    let rumble = 0,
      buzz = 0;
    for (let i = 0; i < a.length; i++) {
      const t = (i / sampleRate) * Math.PI * 2;
      const pulse =
        (0.5 + 0.5 * Math.cos(17.5 * t)) ** 5 +
        0.74 * (0.5 + 0.5 * Math.cos(17 * t)) ** 6;
      const air = seed() * 2 - 1;
      rumble += (air - rumble) * 0.035;
      buzz += (air - buzz) * 0.145;
      a[i] =
        (0.34 + pulse) *
          (0.85 * rumble +
            0.35 * buzz +
            0.14 * Math.sin(t * 51) +
            0.067 * Math.sin(t * 87.5)) +
        0.073 * Math.sin(132 * t) +
        0.019 * Math.sin(557 * t + 0.4 * Math.sin(t * 3));
    }
    this.beds = { shower, loop, reports: reportBank(seed, sampleRate) };
  }
  // A gesture can open the output device before the subsequent click.
  // Only create a device in response to a user gesture.
  prime() {
    if (this.device || !this.beds) return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      try {
        this.device = new AudioContext({ latencyHint: "interactive" });
      } catch {
        this.device = null;
      }
    }
  }
  async unlock() {
    if (!this.ctx) {
      this.prime();
      if (!this.device) return false;
      this.ctx = this.device;
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.volume;
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 12;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.16;
      this.master.connect(limiter);
      this.score.connect(c, this.master);
      this.analyser = c.createAnalyser();
      this.analyser.fftSize = 256;
      this.meterData = new Float32Array(256);
      limiter.connect(this.analyser);
      this.analyser.connect(c.destination);
      this.peak = 0;
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = white * 0.7 + last * 3;
      }
      this.buildSoundstage();
      this.forecast(this.squall);
      this.ambience = c.createGain();
      this.ambience.gain.value = 0.045;
      this.ambience.connect(this.master);
      const wind = c.createBufferSource();
      wind.buffer = this.noise;
      wind.loop = true;
      const low = c.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 380;
      wind.connect(low);
      low.connect(this.ambience);
      const gust = c.createOscillator(),
        gustDepth = c.createGain();
      gust.frequency.value = 0.118;
      gustDepth.gain.value = 97;
      gust.connect(gustDepth);
      gustDepth.connect(low.frequency);
      gust.start();
      wind.start();
      this.surf = c.createGain();
      this.surf.gain.value = 0;
      this.surf.connect(this.master);
      const swell = c.createOscillator(),
        depth = c.createGain();
      swell.frequency.value = 0.164;
      depth.gain.value = 284;
      const foam = c.createBiquadFilter(),
        wash = c.createBufferSource();
      foam.type = "lowpass";
      foam.frequency.value = 663;
      wash.buffer = this.noise;
      wash.loop = true;
      wash.playbackRate.value = 0.719;
      swell.connect(depth);
      depth.connect(foam.frequency);
      wash.connect(foam);
      foam.connect(this.surf);
      swell.start();
      wash.start();
      this.engine = c.createOscillator();
      this.engine.type = "sawtooth";
      this.engine.frequency.value = 35;
      this.engineGain = c.createGain();
      this.engineGain.gain.value = 0;
      const engineLow = c.createBiquadFilter();
      engineLow.type = "lowpass";
      engineLow.frequency.value = 230;
      this.engine.connect(engineLow);
      engineLow.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engine.start();
      this.motorLow = engineLow;
      this.whine = c.createOscillator();
      this.whineGain = c.createGain();
      this.whineGain.gain.value = 0;
      this.whine.type = "triangle";
      this.whine.connect(this.whineGain);
      this.whineGain.connect(this.master);
      this.whine.start();
      const air = c.createBufferSource();
      air.buffer = this.noise;
      air.loop = true;
      this.airFilter = c.createBiquadFilter();
      this.airFilter.type = "lowpass";
      this.airGain = c.createGain();
      this.airGain.gain.value = 0;
      air.connect(this.airFilter);
      this.airFilter.connect(this.airGain);
      this.airGain.connect(this.master);
      air.start();
      this.blades = c.createOscillator();
      this.blades.type = "sine";
      this.bladePulse = c.createGain();
      this.bladePulse.gain.value = 0;
      this.blades.connect(this.bladePulse);
      this.bladePulse.connect(this.airGain.gain);
      this.blades.start();
    }
    try {
      await this.ctx.resume();
      this.active = true;
      return true;
    } catch {
      return false;
    }
  }
  buildSoundstage() {
    const c = this.ctx;
    // Short, asymmetric early returns followed by a filtered outdoor tail.
    // One shared stereo impulse for the entire scene, never on UI sounds.
    const seed = rng(169);
    const impulse = c.createBuffer(
      2,
      Math.round(c.sampleRate * 1.15),
      c.sampleRate,
    );
    for (let ch = 0; ch < 2; ch++) {
      const row = impulse.getChannelData(ch);
      let hf = 0;
      for (let i = 0; i < row.length; i++) {
        const t = i / c.sampleRate;
        hf += (seed() * 2 - 1 - hf) * (0.47 - 0.24 * t);
        row[i] =
          hf *
          Math.exp(-5.42 * t) *
          Math.min(1, Math.max(0, t - 0.023) * 19) *
          0.126;
      }
      for (const t of [0.027, 0.048, 0.089, 0.126, 0.235]) {
        row[Math.round(c.sampleRate * (t + 0.009 * seed()))] =
          0.53 * Math.exp(-t * 6.5);
      }
    }
    const echo = c.createConvolver();
    echo.normalize = false;
    echo.buffer = impulse;
    this.wet = c.createGain();
    this.wet.gain.value = 0.147;
    this.wet.connect(echo);
    echo.connect(this.master);
    this.cabin = false;
    const { shower, loop } = this.beds;
    const noise = c.createBufferSource();
    noise.buffer = shower;
    noise.loop = true;
    this.rainGain = c.createGain();
    this.rainGain.gain.value = 0;
    this.damper = c.createBiquadFilter();
    this.damper.type = "lowpass";
    this.damper.frequency.value = 6400;
    noise.connect(this.damper);
    this.damper.connect(this.rainGain);
    this.rainGain.connect(this.master);
    noise.start();

    this.rotor = c.createBufferSource();
    this.rotor.buffer = loop;
    this.rotor.loop = true;
    this.lift = c.createGain();
    this.lift.gain.value = 0;
    this.azimuth = c.createStereoPanner();
    this.rotor.connect(this.lift);
    this.lift.connect(this.azimuth);
    this.azimuth.connect(this.master);
    this.rotor.start();
    this.traffic = trafficMixer(c, this.master, loop);
    this.lastFlight = null;
  }
  flyover(position) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!position) {
      if (this.lastFlight) this.lift.gain.setTargetAtTime(0, now, 0.095);
      this.lastFlight = null;
      return;
    }
    const { x, y, z, yaw } = this.listener;
    const dx = position.x - x,
      dz = position.z - z;
    const d = Math.hypot(dx, dz, position.y - y);
    const elapsed = now - (this.lastFlight?.time ?? 0);
    if (this.lastFlight && elapsed < 0.024) return;
    const radial =
      this.lastFlight && elapsed < 0.15
        ? clamp((d - this.lastFlight.distance) / elapsed, -48, 48)
        : 0;
    this.lastFlight = { time: now, distance: d };
    const pan = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(1, d);
    this.azimuth.pan.setTargetAtTime(pan, now, 0.042);
    this.rotor.playbackRate.setTargetAtTime(342 / (342 + radial), now, 0.085);
    this.lift.gain.setTargetAtTime(
      (this.cabin ? 0.19 : 0.58) / (1 + (d / 51) ** 2),
      now,
      0.076,
    );
  }
  setVolume(value) {
    this.volume = clamp(value, 0, 1);
    if (this.master)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }
  meter() {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.meterData);
    const peak = this.meterData.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    this.peak = Math.max(peak, (this.peak || 0) * 0.98);
    return this.peak;
  }
  pause() {
    if (this.ctx?.state === "running") this.ctx.suspend();
    this.active = false;
  }
  forecast(wet) {
    this.squall = wet;
    if (this.rainGain)
      this.rainGain.gain.setTargetAtTime(
        wet ? 0.164 : 0,
        this.ctx.currentTime,
        0.18,
      );
  }
  setListener(p, yaw, inside = false) {
    Object.assign(this.listener, { x: p.x, y: p.y, z: p.z, yaw });
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (inside !== this.cabin) {
      this.cabin = inside;
      this.damper.frequency.setTargetAtTime(inside ? 980 : 6400, now, 0.104);
      this.wet.gain.setTargetAtTime(inside ? 0.34 : 0.147, now, 0.135);
      this.ambience.gain.setTargetAtTime(inside ? 0.014 : 0.045, now, 0.25);
    }
    if (!this.lastSurf || now - this.lastSurf > 0.19) {
      // The outlying islands are mostly dry. Follow the two shipping lanes
      // and the outer coast, with less surf at flight altitude.
      const coast = 310 - Math.max(Math.abs(p.x), Math.abs(p.z));
      const inlet = Math.abs(Math.abs(p.x) - 134) - 24;
      const edge =
        clamp(1 - Math.min(coast, inlet) / 53, 0, 1) *
        clamp((37 - p.y) / 32, 0, 1);
      this.surf.gain.setTargetAtTime(
        inside ? 0 : edge * edge * 0.155,
        now,
        0.45,
      );
      this.lastSurf = now;
    }
  }
  convoy(fleet) {
    this.traffic?.(fleet, this.listener, this.cabin);
  }
  engineSpeed(speed, on, ride = null) {
    if (!this.ctx || (!on && !this.driving)) return;
    const now = this.ctx.currentTime;
    if (on === this.driving && now - this.engineUpdate < 0.024) return;
    this.driving = on;
    this.engineUpdate = now;
    const sweep = (param, v, dt = 0.08) => param.setTargetAtTime(v, now, dt);
    if (!on) {
      for (const stage of [
        this.engineGain,
        this.whineGain,
        this.airGain,
        this.bladePulse,
      ])
        sweep(stage.gain, 0);
      return;
    }
    const m = motorVoice(ride || { speed, throttle: 0, chassis: {} });
    sweep(this.engine.frequency, m.body, 0.125);
    sweep(this.motorLow.frequency, m.cutoff);
    sweep(this.engineGain.gain, m.level);
    sweep(this.whine.frequency, m.whine);
    sweep(this.whineGain.gain, m.tone);
    sweep(this.airFilter.frequency, m.filter);
    sweep(this.airGain.gain, m.wind);
    sweep(this.blades.frequency, m.beat);
    sweep(this.bladePulse.gain, m.pulse);
  }
  horn(id) {
    const bus = this.bus(null, 0.184, true);
    if (!bus) return;
    const t = this.ctx.currentTime;
    const a = hornHz[id] ?? hornHz.scout;
    this.tone(bus, t, 0.38, a, a - 6, 0.38, "triangle");
    this.tone(bus, t + 0.017, 0.335, a * 1.265, a * 1.244, 0.22, "square");
    this.finish(bus, this.noiseBurst(bus, t + 0.27, 0.14, 0.17, 710));
  }
  bus(position, volume = 1, worldSound = !!position) {
    if (!this.ctx || this.ctx.state !== "running" || this.voices > 52)
      return null;
    let attenuation = 1,
      stereo = 0,
      d = 0;
    if (position) {
      const dx = position.x - this.listener.x,
        dz = position.z - this.listener.z;
      d = Math.hypot(dx, dz, (position.y ?? 0) - this.listener.y);
      // Large operations have several simultaneous fronts. Reserve the final
      // voices for the local player, HUD and horn. Cull before allocating.
      if (d > 220 || this.voices >= (d > 96 ? 16 : d > 42 ? 28 : 44))
        return null;
      attenuation = 1 / (1 + d * 0.045 + d * d * 0.0007);
      stereo = clamp(
        (dx * Math.cos(this.listener.yaw) - dz * Math.sin(this.listener.yaw)) /
          Math.max(6, d),
        -0.95,
        0.95,
      );
    }
    const c = this.ctx,
      gain = c.createGain(),
      low = c.createBiquadFilter(),
      pan = c.createStereoPanner();
    low.type = "lowpass";
    low.frequency.value = position
      ? clamp(14000 / (1 + d * 0.05), 900, 14000)
      : 16000;
    gain.gain.value = volume * attenuation;
    pan.pan.value = stereo;
    gain.connect(low);
    low.connect(pan);
    pan.connect(this.master);
    if (worldSound) pan.connect(this.wet);
    this.voices++;
    return {
      input: gain,
      close: () => {
        gain.disconnect();
        low.disconnect();
        pan.disconnect();
        this.voices--;
      },
    };
  }
  noiseBurst(
    bus,
    start,
    duration,
    gain,
    filter = 1800,
    type = "lowpass",
    rate = 1,
  ) {
    const c = this.ctx,
      source = c.createBufferSource(),
      f = c.createBiquadFilter(),
      env = c.createGain();
    source.buffer = this.noise;
    source.loop = true;
    source.playbackRate.value = rate;
    f.type = type;
    f.frequency.value = filter;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(f);
    f.connect(env);
    env.connect(bus.input);
    source.start(start, Math.random());
    source.stop(start + duration + 0.02);
    source.onended = () => {
      source.disconnect();
      f.disconnect();
      env.disconnect();
    };
    return source;
  }
  tone(bus, start, duration, freq, end, gain, type = "sine") {
    const c = this.ctx,
      o = c.createOscillator(),
      env = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    o.frequency.exponentialRampToValueAtTime(
      Math.max(20, end),
      start + duration,
    );
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(gain, start + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    o.connect(env);
    env.connect(bus.input);
    o.start(start);
    o.stop(start + duration + 0.02);
    o.onended = () => {
      o.disconnect();
      env.disconnect();
    };
    return o;
  }
  finish(bus, source) {
    source.addEventListener("ended", bus.close, { once: true });
  }
  gun(kind, position = null) {
    const bus = this.bus(position, position ? 0.57 : 0.72, true);
    if (!bus) return;
    const bank = this.beds.reports[kind] || this.beds.reports.rifle;
    const event = this.ctx.createBufferSource();
    event.buffer = bank[Math.floor(Math.random() * bank.length)];
    event.playbackRate.value = 0.965 + Math.random() * 0.07;
    event.connect(bus.input);
    this.finish(bus, event);
    event.onended = () => event.disconnect();
    event.start();
  }
  rift(pos) {
    const bus = this.bus(pos, pos ? 0.46 : 0.71, true);
    if (!bus) return;
    const t = this.ctx.currentTime;
    this.tone(bus, t, 0.112, 371, 1435, 0.172, "triangle");
    this.tone(bus, t + 0.058, 0.41, 172, 37, 0.61);
    this.tone(bus, t + 0.098, 0.31, 2678, 477, 0.091, "triangle");
    this.noiseBurst(bus, t + 0.061, 0.098, 1.36, 3810, "highpass");
    this.finish(bus, this.noiseBurst(bus, t + 0.086, 0.57, 1.12, 730));
  }
  pulse(v, special, crew) {
    const heavy = v.chassis.tracked || v.chassis.tilt;
    const pitch = {
      orca: 138,
      kite: crew ? 372 : v.crewSeat ? 203 : 423,
      peregrine: 624,
      atlas: 354,
      swift: 684,
      mako: 560,
      petrel: 462,
      bison: 176,
      ray: 316,
      osprey: 231,
      scout: 405,
    }[v.id];
    const b = this.bus(
      v.ai ? v : null,
      v.ai ? 0.39 : crew ? 0.28 : special ? 0.72 : heavy ? 0.61 : 0.46,
      true,
    );
    if (!b) return;
    const t = this.ctx.currentTime;
    const body = v.id === "orca" ? 0.63 : special ? 0.48 : heavy ? 0.34 : 0.16;
    if (v.chassis.jet && special) {
      for (let i = 0; i < 4; i++)
        this.tone(
          b,
          t + i * 0.055,
          0.32,
          370 + i * 140,
          1810 + i * 102,
          0.1,
          "triangle",
        );
    }
    if (v.id === "orca") {
      this.tone(b, t, 0.46, 141, 33, 0.73);
      this.noiseBurst(b, t + 0.13, 0.56, 1.64, 435);
      this.noiseBurst(b, t + 0.34, 0.36, 0.79, 1280, "bandpass");
    }
    this.tone(b, t, body, pitch * 0.49, 44, 0.56);
    this.tone(b, t, body * 0.62, pitch * 2.21, pitch * 0.39, 0.155, "triangle");
    this.noiseBurst(b, t, 0.095, 0.61, 5400, "highpass");
    if (special) {
      this.tone(b, t + 0.05, 0.21, 194, 798, 0.17, "triangle");
      this.noiseBurst(b, t + 0.12, 0.36, 0.63, 2220, "bandpass");
    }
    this.finish(
      b,
      this.noiseBurst(
        b,
        t + 0.02,
        body + 0.2,
        1.42,
        heavy ? 580 : 1160,
        "lowpass",
      ),
    );
  }
  resonance(pos, radius) {
    const b = this.bus(pos, Math.min(0.84, 0.23 + radius * 0.055));
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.27, 137, 34, 0.66);
    this.noiseBurst(b, t, 0.09, 0.95, 2960, "bandpass");
    this.finish(b, this.noiseBurst(b, t + 0.014, 0.48, 1.74, 780));
  }
  lineChange(push) {
    const b = this.bus(null, 0.24);
    if (!b) return;
    const t = this.ctx.currentTime;
    const chord = push ? [220, 293.66, 440] : [349.23, 293.66, 220];
    this.noiseBurst(b, t, 0.22, 0.38, 1300, "bandpass");
    this.tone(b, t, 0.82, 107, 44, 0.53);
    this.tone(b, t, 0.48, chord[0], chord[0], 0.31, "triangle");
    this.tone(b, t + 0.16, 0.46, chord[1], chord[1], 0.29, "triangle");
    this.finish(
      b,
      this.tone(b, t + 0.32, 0.86, chord[2], chord[2], 0.28, "triangle"),
    );
  }
  step(surface = "sand", sprint = false, position = null) {
    const bus = this.bus(
      position,
      position ? 0.105 : sprint ? 0.204 : 0.148,
      true,
    );
    if (!bus) return;
    if (surface === "water") {
      const t = this.ctx.currentTime;
      this.noiseBurst(bus, t, 0.24, 0.62, 980, "lowpass", 0.81);
      this.noiseBurst(bus, t + 0.055, 0.153, 0.35, 3340, "bandpass");
      this.finish(
        bus,
        this.noiseBurst(bus, t + 0.13, 0.29, 0.45, 1250, "bandpass", 0.62),
      );
      return;
    }
    const hard = surface === "pavement" || surface === "slab",
      brush = surface === "grass";
    const t = this.ctx.currentTime,
      rate = 0.89 + Math.random() * 0.235;
    this.tone(
      bus,
      t,
      hard ? 0.095 : 0.082,
      (hard ? 154 : 96) * rate,
      41,
      hard ? 0.59 : 0.37,
    );
    this.noiseBurst(bus, t, 0.106, 0.52, hard ? 3120 : 1010, "lowpass", rate);
    if (brush)
      this.noiseBurst(bus, t + 0.013, 0.19, 0.24, 4360, "bandpass", rate);
    // A thin splash under the heel, followed by the lighter toe release.
    if (this.squall && !this.cabin && surface !== "slab") {
      this.noiseBurst(bus, t + 0.009, 0.074, 0.51, 5830, "highpass", rate);
      this.noiseBurst(bus, t + 0.071, 0.122, 0.32, 3340, "bandpass", rate);
    }
    if (surface === "slab")
      this.tone(bus, t + 0.021, 0.093, 610 * rate, 235, 0.088, "triangle");
    this.finish(
      bus,
      this.noiseBurst(
        bus,
        t + 0.052,
        0.163,
        hard ? 0.14 : 0.43,
        brush ? 3300 : 1720,
        "bandpass",
        rate,
      ),
    );
  }
  pass(position) {
    if (!this.ctx || this.ctx.currentTime - this.lastPass < 0.19) return;
    const b = this.bus(position, 0.25);
    if (!b) return;
    const t = (this.lastPass = this.ctx.currentTime);
    this.noiseBurst(b, t, 0.026, 0.66, 4900, "highpass");
    this.tone(b, t + 0.012, 0.068, 1440, 382, 0.143, "triangle");
    this.finish(
      b,
      this.noiseBurst(b, t + 0.011, 0.123, 0.29, 1990, "bandpass", 0.88),
    );
  }
  reload(stage = 0) {
    const b = this.bus(null, 0.22);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.06, stage ? 1100 : 650, 200, 0.12, "square");
    this.finish(b, this.noiseBurst(b, t, 0.12, 0.75, 2300, "highpass"));
  }
  touchdown(position) {
    const b = this.bus(position, 0.74);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.39, 118, 34, 0.81);
    this.noiseBurst(b, t, 0.35, 0.95, 1130, "lowpass");
    this.noiseBurst(b, t + 0.101, 0.13, 0.48, 2130, "bandpass");
    for (const at of [0.29, 0.49]) this.tone(b, t + at, 0.124, 917, 917, 0.167);
    this.finish(b, this.noiseBurst(b, t + 0.59, 0.38, 0.106, 2145, "highpass"));
  }
  breakWood(position) {
    const b = this.bus(position, 0.46);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.24, 155, 51, 0.51);
    this.noiseBurst(b, t, 0.162, 1.05, 1260, "bandpass");
    for (const at of [0.017, 0.051, 0.096, 0.295, 0.456, 0.555]) {
      this.noiseBurst(
        b,
        t + at,
        0.079,
        0.38,
        1180 + 2200 * Math.random(),
        "bandpass",
      );
      this.tone(
        b,
        t + at,
        0.066,
        410 + Math.random() * 220,
        129,
        0.13,
        "triangle",
      );
    }
    this.finish(b, this.noiseBurst(b, t + 0.62, 0.19, 0.17, 1180, "highpass"));
  }
  impact(surface, position) {
    const b = this.bus(position, 0.18);
    if (!b) return;
    const t = this.ctx.currentTime;
    if (surface === "metal") this.tone(b, t, 0.18, 1400, 520, 0.25, "triangle");
    this.finish(
      b,
      this.noiseBurst(
        b,
        t,
        0.16,
        surface === "sand" ? 0.35 : 0.8,
        surface === "metal" ? 6500 : 2200,
        "highpass",
      ),
    );
  }
  explosion(position) {
    const b = this.bus(position, 1.1);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.64, 86, 28, 0.82);
    this.noiseBurst(b, t, 0.15, 0.86, 3460, "bandpass");
    this.noiseBurst(b, t + 0.006, 0.78, 2.17, 1530);
    this.noiseBurst(b, t + 0.038, 1.31, 1.12, 500);
    this.noiseBurst(b, t + 0.093, 0.77, 0.59, 820, "bandpass");
    // Debris and a second, softer rumble come back across the apron.
    for (let i = 0; i < 6; i++) {
      const at = 0.104 + Math.random() * 0.616;
      this.noiseBurst(
        b,
        t + at,
        0.082 + Math.random() * 0.087,
        0.18 * (1 - at),
        1360 + Math.random() * 2810,
        "bandpass",
      );
    }
    this.finish(b, this.noiseBurst(b, t + 0.23, 2.09, 0.89, 330));
  }
  confirm(kill = false, head = false) {
    const b = this.bus(null, 0.22);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(
      b,
      t,
      0.06,
      head ? 1700 : 1100,
      head ? 1100 : 900,
      0.3,
      "triangle",
    );
    this.finish(
      b,
      this.tone(
        b,
        t + 0.025,
        kill ? 0.17 : 0.07,
        kill ? 1400 : 850,
        kill ? 600 : 650,
        0.24,
        "sine",
      ),
    );
  }
  ui(kind = "select") {
    const b = this.bus(null, 0.16);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.finish(
      b,
      this.tone(
        b,
        t,
        kind === "capture" ? 0.45 : 0.1,
        kind === "capture" ? 660 : 440,
        kind === "capture" ? 990 : 620,
        0.35,
        "sine",
      ),
    );
  }
  hurt() {
    const b = this.bus(null, 0.25);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.finish(b, this.noiseBurst(b, t, 0.23, 0.7, 550));
  }
  motion(cue, surface) {
    const slide = cue === "slide";
    const bus = this.bus(
      null,
      slide ? 0.19 : cue === "crawl" ? 0.046 : 0.125,
      true,
    );
    if (!bus) return;
    const t = this.ctx.currentTime,
      hard = surface === "slab" || surface === "pavement";
    if (slide || cue === "vault") this.tone(bus, t, 0.18, 112, 45, 0.54);
    this.noiseBurst(bus, t, 0.13, 0.55, 1600, "bandpass");
    const end = this.noiseBurst(
      bus,
      t + 0.06,
      slide ? 0.63 : 0.22,
      0.64,
      slide && hard ? 2900 : 930,
      "lowpass",
    );
    this.finish(bus, end);
  }
  jump(land = false) {
    const b = this.bus(null, land ? 0.24 : 0.1);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.tone(b, t, 0.12, land ? 85 : 150, 40, 0.6);
    this.finish(b, this.noiseBurst(b, t, 0.16, 0.5, 900));
  }
  empty() {
    const b = this.bus(null, 0.16);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.finish(b, this.noiseBurst(b, t, 0.045, 0.9, 3800, "bandpass"));
  }
}

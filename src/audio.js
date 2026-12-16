import {
  hornHz,
  motorVoice,
  runningGear,
  spatialLoop,
  trafficMixer,
} from "./motor-audio.js?rev=20261216-r7";
import { Score } from "./music.js?rev=20261216-r7";
import { clamp, lineOfSight, rng } from "./core.js?rev=20261216-r7";
import { foleyBank } from "./foley.js?rev=20261216-r7";
import { GATE_SECONDS } from "./gates.js?rev=20261216-r7";
import { DOCK_HEIGHT } from "./escort.js?rev=20261216-r7";

// Each report has a brittle onset, overlapping noisy bands and the early
// reflections from the quayside. Bake the short events in advance so a
// whole squad can play them without allocating many live filters per shot.
// Body (Hz), brightness, decay (s), gain, slapback (s), after-rattle (Hz).
const reports = {
  rifle: [146, 0.71, 0.34, 0.92, 0.079, 858],
  smg: [192, 0.91, 0.214, 0.72, 0.052, 1202],
  shotgun: [87, 0.43, 0.58, 1.14, 0.098, 461],
  sniper: [105, 0.98, 0.72, 1.16, 0.135, 1557],
  pistol: [248, 0.93, 0.257, 0.81, 0.091, 629],
  turret: [117, 0.57, 0.398, 1.01, 0.088, 288],
};

const commsCues = {
  pin: ["map", 0.3],
  unpin: ["map", 0.28],
  invalid: ["map", 0.279],
  order: ["squad", 0.284],
  dismiss: ["squad", 0.276],
  link: ["relay", 0.313],
  powered: ["relay", 0.329],
  lost: ["relay", 0.309],
};

// Sample, level, speed, minimum spacing between the two passenger contacts.
// Panel cues have no spacing: a cancelled call must replace the open call.
const liftCues = {
  boarding: ["bayOpen", 0.33],
  boarded: ["harness", 0.39, 1.04, 0.134],
  release: ["bayGo", 0.356],
  drop: ["inflate", 0.427, 1.23, 0.166],
  ashore: ["ramp", 0.348, 1, 0.119],
  cancel: ["bayClose", 0.32],
};

const sourcePan = (dx, dz, d, c, s) =>
  clamp((dx * c - dz * s) / Math.max(2.3, d), -0.83, 0.83);

function retire(source, level, now, immediate = false) {
  if (!immediate) level.setTargetAtTime(0, now, 0.008);
  source.stop(immediate ? now : now + 0.048);
}

function airflow(ctx, output, buffer, type, resonance) {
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

function reportBank(seed, sampleRate) {
  function voice([pitch, bright, decay, level, slap, clang]) {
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
      const transient = (air - soft) * snap * (0.72 + bright);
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
    // Two irregular, separated contacts after the dry transient. Give
    // each equipment voice its own short resonances and release time.
    const color = clang * (0.962 + seed() * 0.076);
    for (const at of [0.38, 1.31]) {
      const start = Math.floor(at * offset);
      const life = Math.floor((at < 1 ? 0.129 : 0.079) * sampleRate);
      for (let i = 0; i < life; i++) {
        const t = i / sampleRate;
        const f = 2 * Math.PI * t * color;
        const strike =
          0.35 * Math.sin(f) + 0.169 * Math.sin(f * 1.78) + seed() - 0.5;
        row[start + i] +=
          level *
          (at < 1 ? 0.27 : 0.166) *
          Math.min(1, i / 29) *
          Math.exp((-6.5 * i) / life) *
          strike;
      }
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

// Sound effects are synthesized locally; the score has its own bus.
export class BattlefieldAudio {
  constructor() {
    this.ctx = null;
    this.score = new Score();
    this.volume = 0.65;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this.random = rng(21791);
    this.emitters = new Set();
    this.gates = new Map();
    this.fanBeds = [];
    this.fanTime = -1;
    this.carrierTime = -1;
    this.carrier = null;
    this.canopy = null;
    this.rigSounds = new Map();
    this.panTime = -1;
    this.voices = 0;
    this.lastPass = -1;
    this.lastBreath = -2;
    this.lastPulse = -2;
    this.fieldTime = {};
    this.transmissions = new Map();
    this.callSources = new Set();
    this.foot = 1;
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
    this.beds = {
      shower,
      loop,
      reports: reportBank(seed, sampleRate),
      foley: foleyBank(),
    };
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
      this.remote = c.createGain();
      this.remote.connect(this.master);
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
      // The compressor's attack can pass coincident peaks on a busy front.
      // Keep normal transients linear; round only the crest of the mix.
      const ceiling = c.createWaveShaper();
      ceiling.curve = Float32Array.from({ length: 4097 }, (_, i) => {
        const x = i / 2048 - 1;
        return Math.abs(x) < 0.56
          ? x
          : Math.sign(x) *
              (0.56 + 0.28 * Math.tanh((Math.abs(x) - 0.56) / 0.28));
      });
      limiter.connect(ceiling);
      this.output = c.createGain();
      ceiling.connect(this.output);
      this.output.connect(this.analyser);
      this.analyser.connect(c.destination);
      this.peak = 0;
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = this.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = white * 0.7 + last * 3;
      }
      this.buildSoundstage();
      this.forecast(this.squall);
      this.ambience = c.createGain();
      this.ambience.gain.value = 0.045;
      this.ambience.connect(this.remote);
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
      this.surf.connect(this.remote);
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
      this.shorePan = c.createStereoPanner();
      wash.connect(foam);
      foam.connect(this.shorePan);
      this.shorePan.connect(this.surf);
      swell.start();
      wash.start();
      // A second, slower stereo swell breaks up the repeating mono wash.
      // The loop is the decorrelated, unfiltered spray used for squalls.
      const spray = c.createBufferSource(),
        crest = c.createBiquadFilter(),
        drift = c.createOscillator(),
        modulation = c.createGain(),
        fade = c.createGain();
      spray.buffer = this.beds.shower;
      spray.loop = true;
      spray.playbackRate.value = 0.567;
      crest.frequency.value = 1210;
      drift.frequency.value = 0.096;
      fade.gain.value = 0.47;
      modulation.gain.value = 0.41;
      drift.connect(modulation);
      modulation.connect(fade.gain);
      spray.connect(crest);
      crest.connect(fade);
      fade.connect(this.surf);
      drift.start();
      spray.start();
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
      // Wind at the two sides of a frame is partially correlated but
      // never the same signal. Retain a centre component on mono playback.
      air.buffer = c.createBuffer(2, data.length, c.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const wing = air.buffer.getChannelData(channel);
        const lag = Math.round(c.sampleRate * (channel ? 0.234 : 0.573));
        for (let i = 0; i < wing.length; i++)
          wing[i] = data[i] * 0.73 + data[(i + lag) % data.length] * 0.62;
      }
      air.loop = true;
      this.windBed = air.buffer;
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
      if (this.resumeFade) {
        // A suspended compressor retains a few milliseconds of look-ahead.
        // Don't replay the last sliver of a stopped machine on resume.
        const t = this.ctx.currentTime;
        const level = this.output.gain;
        level.cancelScheduledValues(t);
        level.setValueAtTime(0, t);
        level.setValueAtTime(0, t + 0.012);
        level.linearRampToValueAtTime(1, t + 0.028);
        this.resumeFade = false;
      }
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
    echo.connect(this.remote);
    // Close walls give an earlier, darker return than the open docks.
    // A single tapped bus preserves any outdoor tail when crossing a door.
    const walls = c.createBiquadFilter();
    walls.frequency.value = 3230;
    this.early = c.createGain();
    this.early.gain.value = 0;
    this.wet.connect(walls);
    walls.connect(this.early);
    for (const side of [-1, 1]) {
      const tap = c.createDelay(0.05),
        pan = c.createStereoPanner();
      tap.delayTime.value = side < 0 ? 0.012 : 0.021;
      pan.pan.value = side * 0.86;
      this.early.connect(tap);
      tap.connect(pan);
      pan.connect(this.remote);
    }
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
    this.rainGain.connect(this.remote);
    noise.start();

    this.rotor = c.createBufferSource();
    this.rotor.buffer = loop;
    this.rotor.loop = true;
    this.lift = c.createGain();
    this.lift.gain.value = 0;
    this.azimuth = c.createStereoPanner();
    this.rotor.connect(this.lift);
    this.lift.connect(this.azimuth);
    this.azimuth.connect(this.remote);
    this.rotor.start();
    this.traffic = trafficMixer(c, this.remote, loop);
    this.runningGear = runningGear(c, this.master, loop);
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
    if (!this.volume) {
      this.stopComms();
      this.stopGlide();
    }
    if (this.master)
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }
  meter() {
    if (!this.analyser || this.ctx.state !== "running") return 0;
    this.analyser.getFloatTimeDomainData(this.meterData);
    const peak = this.meterData.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    // Snapshot reads can be seconds apart. Release on the audio clock,
    // not the number of times diagnostics happened to be polled.
    const now = this.ctx.currentTime;
    const carry = this.volume
      ? this.peak * Math.exp(-5 * (now - (this.peakAt ?? now)))
      : 0;
    this.peakAt = now;
    this.peak = Math.max(peak, carry);
    return this.peak;
  }
  pause() {
    this.stopGlide(true);
    this.stopComms();
    this.stopPlant(true);
    this.carrierSound(null, true);
    if (this.ctx?.state === "running") {
      this.peak = 0;
      this.resumeFade = true;
      this.ctx.suspend();
    }
    this.active = false;
  }
  forecast(wet = 0) {
    this.squall = wet;
    if (this.rainGain)
      this.rainGain.gain.setTargetAtTime(
        wet * 0.146,
        this.ctx.currentTime,
        0.18,
      );
  }
  thunder(side = 0) {
    if (this.roll) {
      retire(this.roll.source, this.roll.level, this.ctx.currentTime);
      this.roll = null;
    }
    if (!side || !this.squall) return;
    const bus = this.bus(null, this.cabin ? 0.081 : 0.158, true);
    if (!bus) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.beds.foley.thunder[0];
    source.playbackRate.value = side < 0 ? 1.08 : 0.84;
    bus.pan.value = side * 0.47 * Math.cos(this.listener.yaw);
    bus.pan.setTargetAtTime(-bus.pan.value * 0.35, bus.arrival + 0.53, 0.81);
    source.connect(bus.input);
    source.onended = () => {
      if (this.roll?.source === source) this.roll = null;
      source.disconnect();
    };
    this.finish(bus, source);
    this.roll = { source, level: bus.input.gain };
    source.start(bus.arrival);
  }
  setListener(p, yaw, inside = false, walls, player, exterior = player?.chase) {
    Object.assign(this.listener, { x: p.x, y: p.y, z: p.z, yaw });
    this.walls = walls;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const enclosed = Boolean(
      player?.vehicle && !exterior && !player.ride?.chassis?.bike,
    );
    const cabin = inside || enclosed;
    if (cabin !== this.cabin || enclosed !== this.enclosed) {
      this.cabin = cabin;
      this.enclosed = enclosed;
      this.damper.frequency.setTargetAtTime(cabin ? 980 : 6400, now, 0.104);
      this.wet.gain.setTargetAtTime(
        enclosed ? 0.082 : inside ? 0.24 : 0.136,
        now,
        0.135,
      );
      this.early.gain.setTargetAtTime(inside ? 0.77 : 0, now, 0.051);
      this.ambience.gain.setTargetAtTime(cabin ? 0.014 : 0.045, now, 0.25);
    }
    if (player?.swimming && !this.swimming) this.sample("water", 0.48);
    this.swimming = player?.swimming;
    // Keep trailing echoes and delayed arrivals attached to the world
    // during a camera turn. One-shots must retain their original position,
    // not follow a reused vector, runner, or vehicle across the map.
    if (now - this.panTime > 0.032 && this.emitters.size) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      for (const source of this.emitters) {
        const dx = source.x - p.x,
          dz = source.z - p.z;
        const pan = sourcePan(dx, dz, Math.hypot(dx, source.y - p.y, dz), c, s);
        if (Math.abs(pan - source.last) < 0.018) continue;
        source.pan.setTargetAtTime(pan, now, 0.018);
        source.last = pan;
      }
      this.panTime = now;
    }
    if (!this.lastSurf || now - this.lastSurf > 0.19) {
      if (
        player &&
        !player.dead &&
        !player.vehicle &&
        player.stamina < 23 &&
        !(player.focus > 0.2) &&
        now - this.lastBreath > 1.45
      ) {
        this.sample("breath", 0.17, 0.88 + this.random() * 0.24);
        this.lastBreath = now;
      }
      // The outlying islands are mostly dry. Follow the two shipping lanes
      // and the outer coast, with less surf at flight altitude.
      const coast = 310 - Math.max(Math.abs(p.x), Math.abs(p.z));
      const inlet = Math.abs(Math.abs(p.x) - 134) - 24;
      const side =
        inlet < coast
          ? Math.sign(p.x) *
            clamp((134 - Math.abs(p.x)) / 24, -1, 1) *
            Math.cos(yaw)
          : Math.abs(p.x) > Math.abs(p.z)
            ? Math.sign(p.x) * Math.cos(yaw)
            : -Math.sign(p.z) * Math.sin(yaw);
      const edge =
        clamp(1 - Math.min(coast, inlet) / 53, 0, 1) *
        clamp((37 - p.y) / 32, 0, 1);
      this.shorePan.pan.setTargetAtTime(side * 0.67, now, 0.24);
      this.surf.gain.setTargetAtTime(
        cabin ? 0 : edge * edge * 0.148,
        now,
        0.45,
      );
      this.lastSurf = now;
    }
  }
  convoy(fleet) {
    this.traffic?.(fleet, this.listener, this.cabin, this.walls);
  }
  carrierSound(lanes, immediate = false) {
    const c = this.ctx;
    if (
      !c ||
      (lanes &&
        (c.state !== "running" || c.currentTime - this.carrierTime < 0.04))
    )
      return;
    const now = c.currentTime;
    this.carrierTime = lanes ? now : -1;
    const { x, y, z, yaw } = this.listener;
    // The routes are 220 m apart. Only one can ever be within earshot.
    const q = lanes?.find((q) => !q.locked && Math.abs(x - q.x) < 46);
    const d = q ? Math.hypot(x - q.x, y - DOCK_HEIGHT, z - q.z) : Infinity;
    if (d >= 46) {
      if (this.carrier)
        retire(this.carrier.source, this.carrier.level, now, immediate);
      this.carrier = null;
      return;
    }
    if (!this.carrier && d >= 42) return;
    const voice = (this.carrier ??= spatialLoop(
      c,
      this.remote,
      this.beds.foley.courier[0],
    ));
    const pan = sourcePan(q.x - x, q.z - z, d, Math.cos(yaw), Math.sin(yaw));
    const clear =
      !this.walls?.length ||
      lineOfSight(
        this.listener,
        { x: q.x, y: DOCK_HEIGHT, z: q.z },
        this.walls,
      );
    const level =
      (clear ? 1 : 0.39) *
      (this.cabin ? 0.091 : 0.18) *
      Math.max(0, 1 - d / 42) ** 1.6;
    voice.pan.setTargetAtTime(pan, now, 0.032);
    voice.rate.setTargetAtTime(0.86 + 0.077 * Math.abs(q.speed), now, 0.19);
    voice.level.setTargetAtTime(level, now, 0.093);
  }
  stopGlide(immediate = false) {
    if (!this.canopy && !this.rigSounds.size) return;
    const now = this.ctx.currentTime;
    if (this.canopy) {
      const { wind, lines, silk } = this.canopy;
      for (const bed of [wind, lines, silk])
        retire(bed.source, bed.level, now, immediate);
      this.canopy = null;
    }
    for (const [source, level] of this.rigSounds)
      retire(source, level, now, immediate);
    this.rigSounds.clear();
  }
  glide(p) {
    const c = this.ctx;
    if (!p?.para || p.dead || !this.volume || c?.state !== "running")
      return this.stopGlide();
    const now = c.currentTime;
    if (this.canopy && now - this.canopy.time < 0.027) return;
    const bank = p.canopyBank ?? 0,
      dive = p.canopyDive ?? 0,
      age = p.canopyAge ?? 1;
    const turn = Math.abs(bank),
      brake = Math.max(-dive, 0),
      push = Math.max(dive, 0);
    const braking = brake > 0.55;
    const pull = braking ? "both" : turn > 0.51 ? Math.sign(bank) : 0;
    // Reuse the vehicle's stereo noise buffer, not its motor graph. These
    // three layers have independent movement and exist only under canopy.
    const rig = (this.canopy ??= {
      wind: airflow(c, this.master, this.windBed, "lowpass", 0.3),
      lines: airflow(c, this.master, this.noise, "bandpass", 12.6),
      silk: spatialLoop(c, this.master, this.beds.foley.silk[0]),
      pull,
      lastPull: -1,
    });
    rig.time = now;
    const { wind, lines, silk } = rig;
    const flow = clamp((Math.hypot(p.vx, p.vy, p.vz) - 2) / 13, 0, 1);
    const high = clamp((p.canopyHeight ?? 14) / 11, 0, 1);
    const gust =
      0.96 + 0.073 * Math.sin(age * 2.61) + 0.049 * Math.sin(age * 5.17 + bank);
    const load = clamp(0.14 + 0.38 * flow + 0.41 * turn + 0.63 * brake, 0, 1);
    const fill = clamp(age / 0.55, 0.38, 1);
    // In the flare the rush recedes, while the loaded lines tighten and
    // the loose trailing edge of the canopy becomes easier to hear.
    const rush =
      (0.078 + 0.088 * flow + 0.041 * push + 0.012 * turn) * (1 - 0.24 * brake);
    wind.level.setTargetAtTime(
      rush * fill * gust * (0.46 + 0.54 * high),
      now,
      0.067,
    );
    wind.frequency.setTargetAtTime(
      (411 + 1240 * flow + 510 * push + 120 * turn) * (0.67 + 0.33 * high),
      now,
      0.084,
    );
    wind.pan.setTargetAtTime(0.29 * bank, now, 0.052);
    wind.rate.setTargetAtTime(0.61 + 0.57 * flow + 0.08 * turn, now, 0.128);
    lines.level.setTargetAtTime(
      fill * (0.093 + 0.243 * load + 0.124 * push),
      now,
      0.058,
    );
    lines.frequency.setTargetAtTime(
      gust * (373 + 296 * flow + 528 * load),
      now,
      0.084,
    );
    lines.pan.setTargetAtTime(0.63 * bank, now, 0.05);
    silk.level.setTargetAtTime(
      (0.082 + 0.113 * brake + 0.066 * turn + 0.04 * (1 - high)) * fill,
      now,
      0.082,
    );
    silk.rate.setTargetAtTime(
      0.81 + 0.46 * flow + 0.12 * turn + 0.11 * brake,
      now,
      0.093,
    );
    silk.pan.setTargetAtTime(
      0.34 * bank + 0.17 * Math.sin(age * 3.17),
      now,
      0.068,
    );
    if (pull && pull !== rig.pull && now - rig.lastPull > 0.245) {
      this.sample(
        "riser",
        braking ? 0.34 : 0.273,
        braking ? 0.83 : 1.03,
        braking ? 0 : 0.55 * pull,
        { dry: true, group: this.rigSounds },
      );
      rig.lastPull = now;
    }
    if (pull || (brake < 0.27 && turn < 0.26)) rig.pull = pull;
  }
  gate(position, opening) {
    // The two hoists can run independently. A blocked gate reverses on
    // the same object, so retire only that gate and skip the travelled
    // portion of the lift. Its latch then lands at the real end of travel.
    const previous = this.gates.get(position);
    if (previous) {
      retire(previous.source, previous.level, this.ctx.currentTime);
      this.gates.delete(position);
    }
    const bus = this.bus(position, 0.58, false);
    if (!bus) return;
    const progress = position.progress ?? (opening ? 0 : 1);
    const offset = (opening ? progress : 1 - progress) * GATE_SECONDS;
    const source = this.ctx.createBufferSource(),
      level = bus.input.gain;
    source.buffer = this.beds.foley[opening ? "gateUp" : "gateDown"][0];
    if (offset > 0) {
      const target = level.value;
      level.setValueAtTime(0, bus.arrival);
      level.linearRampToValueAtTime(target, bus.arrival + 0.018);
    }
    source.connect(bus.input);
    this.gates.set(position, { source, level });
    source.onended = () => {
      if (this.gates.get(position)?.source === source)
        this.gates.delete(position);
      source.disconnect();
    };
    this.finish(bus, source);
    source.start(bus.arrival, offset);
  }
  stopPlant(immediate = false) {
    if (!this.gates.size && !this.fanBeds.length) return;
    const now = this.ctx.currentTime;
    for (const { source, level } of this.gates.values())
      retire(source, level, now, immediate);
    for (const fan of this.fanBeds)
      if (fan) retire(fan.source, fan.level, now, immediate);
    this.gates.clear();
    this.fanBeds.length = 0;
    this.fanTime = -1;
  }
  fans(vents) {
    if (!vents?.length) return this.stopPlant();
    const c = this.ctx;
    if (c?.state !== "running" || c.currentTime - this.fanTime < 0.043) return;
    const now = c.currentTime;
    this.fanTime = now;
    const { x, y, z, yaw } = this.listener;
    for (let i = 0; i < vents.length; i++) {
      const v = vents[i];
      const dx = v.x - x,
        dz = v.z - z,
        d = Math.hypot(dx, v.y - y, dz);
      let fan = this.fanBeds[i];
      // Hysteresis keeps a listener near the edge from churning sources.
      if (d >= 32) {
        if (fan) {
          retire(fan.source, fan.level, now);
          this.fanBeds[i] = null;
        }
        continue;
      }
      if (!fan) {
        if (d >= 30) continue;
        fan = this.fanBeds[i] = spatialLoop(
          c,
          this.remote,
          this.beds.foley.fan[0],
          i ? 1.041 : 0.967,
        );
      }
      const pan = sourcePan(dx, dz, d, Math.cos(yaw), Math.sin(yaw));
      const gain =
        Math.max(0, 1 - (d / 30) ** 2) ** 2 * (this.cabin ? 0.056 : 0.106);
      fan.pan.setTargetAtTime(pan, now, 0.038);
      fan.level.setTargetAtTime(gain, now, 0.073);
    }
  }
  engineSpeed(speed, on, ride = null) {
    if (!this.ctx || (!on && !this.driving)) return;
    const now = this.ctx.currentTime;
    if (on === this.driving && now - this.engineUpdate < 0.024) return;
    this.driving = on;
    this.engineUpdate = now;
    this.runningGear(on ? ride : null, this.enclosed);
    const sweep = (param, v, dt = 0.08) => param.setTargetAtTime(v, now, dt);
    if (!on) {
      this.stopIntercom();
      this.motor = null;
      for (const stage of [
        this.engineGain,
        this.whineGain,
        this.airGain,
        this.bladePulse,
      ])
        sweep(stage.gain, 0);
      return;
    }
    if (ride) this.driveCues(ride);
    const m = motorVoice(ride || { speed, rpm: 0, throttle: 0, chassis: {} });
    sweep(this.engine.frequency, m.body, 0.125);
    sweep(this.motorLow.frequency, m.cutoff);
    sweep(this.engineGain.gain, m.level);
    sweep(this.whine.frequency, m.whine);
    // The frame is still audible from a seat, but there is much less
    // slipstream than outside. Preserve open-air sound on the bike.
    const wind = this.enclosed ? 0.58 : 1;
    sweep(this.whineGain.gain, m.tone * (this.enclosed ? 0.79 : 1));
    sweep(this.airFilter.frequency, m.filter * (this.enclosed ? 0.69 : 1));
    sweep(this.airGain.gain, m.wind * wind);
    sweep(this.blades.frequency, m.beat);
    sweep(this.bladePulse.gain, m.pulse * wind);
  }
  driveCues(ride) {
    // Hold lift across minor speed changes near the planing threshold.
    const planted = ride.brace >= 1,
      lifted = ride.foil >= (this.motor === ride && this.lifted ? 0.48 : 0.65),
      step = Math.floor(ride.stride ?? 0);
    // Reboarding does not replay a transition on a stationary chassis.
    if (this.motor === ride) {
      if (ride.chassis.walker) {
        if (step > this.lastStride) {
          const pace = Math.hypot(ride.speed, ride.drift);
          this.sample(
            "press",
            0.26 / (1 + pace * 0.052),
            0.92 + this.random() * 0.133,
            step % 2 ? 0.28 : -0.28,
          );
        }
        if (planted !== this.planted)
          this.sample(
            planted ? "press" : "catch",
            planted ? 0.45 : 0.33,
            planted ? 0.64 : 0.73,
          );
      }
      if (ride.chassis.foil) {
        if (ride.afloat !== this.afloat) this.sample("water", 0.36, 0.71);
        if (lifted !== this.lifted) {
          this.sample("swish", 0.42, lifted ? 0.65 : 0.9);
          this.sample("waterfall", 0.27, 0.77, 0.23, { delay: 0.13 });
        }
      }
    }
    this.motor = ride;
    this.lastStride = step;
    this.planted = planted;
    this.lifted = lifted;
    this.afloat = ride.afloat;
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
      d = 0,
      cutoff = 16000;
    if (position) {
      const dx = position.x - this.listener.x,
        dz = position.z - this.listener.z;
      d = Math.hypot(dx, dz, (position.y ?? 0) - this.listener.y);
      // Large operations have several simultaneous fronts. Reserve the final
      // voices for the local player, HUD and horn. Cull before allocating.
      if (d > 220 || this.voices >= (d > 96 ? 16 : d > 42 ? 28 : 44))
        return null;
      // Avoid a map-wide query for distant fighting. Within earshot use
      // the game's indexed walls: an open door or a broken crate matters.
      const blocked =
        d > 2 &&
        d < 72 &&
        this.walls?.length &&
        !lineOfSight(this.listener, position, this.walls);
      const cosine = Math.cos(this.listener.yaw),
        sine = Math.sin(this.listener.yaw),
        behind = clamp((dx * sine + dz * cosine) / Math.max(1, d), 0, 1);
      attenuation =
        ((blocked ? 0.44 : 1) *
          (this.enclosed ? 0.73 : 1) *
          (1 - behind * 0.12)) /
        (1 + d * 0.044 + d * d * 0.00052);
      cutoff = Math.min(
        blocked ? 1140 : 16000,
        this.enclosed ? 2980 : 16000,
        (14600 * (1 - 0.64 * behind)) / (1 + d * 0.063),
      );
      stereo = sourcePan(dx, dz, d, cosine, sine);
    }
    const c = this.ctx,
      gain = c.createGain(),
      low = c.createBiquadFilter(),
      pan = c.createStereoPanner();
    low.type = "lowpass";
    low.frequency.value = Math.max(810, cutoff);
    gain.gain.value = volume * attenuation;
    pan.pan.value = stereo;
    gain.connect(low);
    low.connect(pan);
    pan.connect(position ? this.remote : this.master);
    if (worldSound) pan.connect(this.wet);
    const emitter =
      d > 2.3
        ? {
            x: position.x,
            y: position.y ?? 0,
            z: position.z,
            pan: pan.pan,
            last: stereo,
          }
        : null;
    if (emitter) this.emitters.add(emitter);
    this.voices++;
    return {
      input: gain,
      pan: pan.pan,
      // No propagation delay on UI or the player's own movements.
      arrival: c.currentTime + Math.max(d - 3, 0) / 343,
      close: () => {
        if (emitter) this.emitters.delete(emitter);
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
    source.start(start, this.random());
    source.stop(start + duration + 0.02);
    source.onended = () => {
      source.disconnect();
      f.disconnect();
      env.disconnect();
    };
    return source;
  }
  tone(bus, start, duration, freq, end, gain, type = "sine", attack = 0.002) {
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
    env.gain.linearRampToValueAtTime(gain, start + attack);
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
  sample(
    name,
    level,
    rate = 1,
    pan = 0,
    { position, delay = 0, dry = false, group } = {},
  ) {
    const bus = this.bus(position, level, !dry);
    if (!bus) return;
    const takes = this.beds.foley[name];
    const source = this.ctx.createBufferSource();
    source.buffer = takes[Math.floor(this.random() * takes.length)];
    source.playbackRate.value = rate;
    if (!position) bus.pan.value = pan;
    source.connect(bus.input);
    group?.set(source, bus.input.gain);
    source.onended = () => {
      group?.delete(source);
      source.disconnect();
    };
    this.finish(bus, source);
    source.start(bus.arrival + delay);
    return source;
  }
  gun(kind, position = null) {
    const bus = this.bus(position, position ? 0.49 : 0.62, true);
    if (!bus) return;
    const bank = this.beds.reports[kind] || this.beds.reports.rifle;
    const event = this.ctx.createBufferSource();
    event.buffer = bank[Math.floor(this.random() * bank.length)];
    event.playbackRate.value = 0.939 + this.random() * 0.122;
    if (!position) bus.pan.value = kind === "turret" ? 0 : 0.07;
    event.connect(bus.input);
    this.finish(bus, event);
    event.onended = () => event.disconnect();
    event.start(bus.arrival);
  }
  rift(pos) {
    const bus = this.bus(pos, pos ? 0.46 : 0.71, true);
    if (!bus) return;
    const t = bus.arrival;
    this.tone(bus, t, 0.112, 371, 1435, 0.172, "triangle");
    this.tone(bus, t + 0.058, 0.41, 172, 37, 0.61);
    this.tone(bus, t + 0.098, 0.31, 2678, 477, 0.091, "triangle");
    this.noiseBurst(bus, t + 0.061, 0.098, 1.36, 3810, "highpass");
    this.finish(bus, this.noiseBurst(bus, t + 0.086, 0.57, 1.12, 730));
  }
  pulse(v, special, crew) {
    const heavy = v.chassis.tracked || v.chassis.tilt || v.chassis.walker;
    const pitch = {
      bastion: v.brace === 1 ? 106 : 184,
      marlin: 516,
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
    const t = b.arrival;
    const body = v.id === "orca" ? 0.63 : special ? 0.48 : heavy ? 0.34 : 0.16;
    if (v.chassis.walker) {
      this.noiseBurst(b, t + 0.05, 0.39, 1.27, 438);
      this.tone(b, t + 0.052, 0.418, v.brace === 1 ? 80 : 132, 36, 0.63);
      if (special) {
        this.tone(b, t + 0.182, 0.44, 143, 71, 0.52, "triangle");
        this.noiseBurst(b, t + 0.217, 0.327, 0.85, 1320, "bandpass");
      }
    }
    if (v.chassis.foil) {
      if (!v.ai) {
        b.pan.setValueAtTime(-0.34, t);
        b.pan.linearRampToValueAtTime(0.34, t + 0.089);
      }
      this.tone(b, t + 0.066, 0.236, 255, 52, 0.51);
      this.noiseBurst(b, t + 0.066, 0.239, 0.87, 1230);
    }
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
    if (special && !v.chassis.walker) {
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
    const t = b.arrival;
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
    const rate = 0.91 + 0.179 * this.random();
    if (!position) this.foot *= -1;
    this.sample(
      surface,
      position ? 0.217 : sprint ? 0.258 : 0.193,
      rate,
      this.foot * 0.117,
      { position },
    );
    if (position) return;
    if (sprint)
      this.sample("cloth", 0.107, rate * 1.22, -this.foot * 0.21, {
        delay: 0.036,
      });
    if (this.squall && !this.cabin && surface !== "water")
      this.sample("waterfall", 0.136 * this.squall, rate, this.foot * 0.2, {
        delay: 0.013,
      });
  }
  pass(position, direction) {
    if (!this.ctx || this.ctx.currentTime - this.lastPass < 0.17) return;
    const b = this.bus(position, 0.56);
    if (!b) return;
    const t = (this.lastPass = this.ctx.currentTime);
    if (direction) {
      const { yaw } = this.listener;
      const across = direction.x * Math.cos(yaw) - direction.z * Math.sin(yaw);
      const side = b.pan.value;
      b.pan.setValueAtTime(clamp(side - across, -0.96, 0.96), t);
      b.pan.linearRampToValueAtTime(
        clamp(side + across, -0.96, 0.96),
        t + 0.066,
      );
    }
    this.noiseBurst(b, t, 0.038, 0.83, 4530, "highpass");
    this.tone(
      b,
      t + 0.008,
      0.132,
      2080 + 480 * this.random(),
      347,
      0.174,
      "triangle",
    );
    this.finish(
      b,
      this.noiseBurst(b, t + 0.026, 0.205, 0.84, 1590, "bandpass", 0.88),
    );
  }
  reload(stage = 0) {
    if (stage === 2) this.sample("latch", 0.33, 1.08, 0.21);
    else {
      this.sample("catch", stage ? 0.32 : 0.26, stage ? 1.13 : 0.91, 0.148);
      if (!stage) this.sample("cloth", 0.178, 0.92, -0.224, { delay: 0.093 });
    }
  }
  touchdown(position) {
    const b = this.bus(position, 0.74);
    if (!b) return;
    const t = b.arrival;
    this.tone(b, t, 0.39, 118, 34, 0.81);
    this.noiseBurst(b, t, 0.35, 0.95, 1130, "lowpass");
    this.noiseBurst(b, t + 0.101, 0.13, 0.48, 2130, "bandpass");
    for (const at of [0.29, 0.49]) this.tone(b, t + at, 0.124, 917, 917, 0.167);
    this.finish(b, this.noiseBurst(b, t + 0.59, 0.38, 0.106, 2145, "highpass"));
  }
  breakWood(position) {
    const b = this.bus(position, 0.46);
    if (!b) return;
    const t = b.arrival;
    this.tone(b, t, 0.24, 155, 51, 0.51);
    this.noiseBurst(b, t, 0.162, 1.05, 1260, "bandpass");
    for (const at of [0.017, 0.051, 0.096, 0.295, 0.456, 0.555]) {
      this.noiseBurst(
        b,
        t + at,
        0.079,
        0.38,
        1180 + 2200 * this.random(),
        "bandpass",
      );
      this.tone(
        b,
        t + at,
        0.066,
        410 + this.random() * 220,
        129,
        0.13,
        "triangle",
      );
    }
    this.finish(b, this.noiseBurst(b, t + 0.62, 0.19, 0.17, 1180, "highpass"));
  }
  impact(surface, position) {
    const metal = surface === "metal";
    // Collision damage travels through the occupied frame. The separate
    // contact on the wall keeps its own metallic ring in world space.
    if (metal && position && position === this.motor) {
      this.sample("press", 0.32, 1.31, 0, { dry: true });
      return;
    }
    if (metal || surface === "water") {
      this.sample(
        metal ? "clang" : "water",
        0.3,
        0.88 + this.random() * 0.31,
        0,
        { position },
      );
      return;
    }
    const b = this.bus(position, 0.27);
    if (!b) return;
    const t = b.arrival;
    if (surface === "wood") this.tone(b, t, 0.14, 680, 279, 0.28, "triangle");
    const soft = surface === "grass" || surface === "sand";
    this.noiseBurst(b, t, 0.092, 0.71, soft ? 1530 : 6900);
    this.finish(b, this.noiseBurst(b, t + 0.018, 0.18, 0.42, 1030, "bandpass"));
  }
  explosion(position) {
    const b = this.bus(position, 0.96);
    if (!b) return;
    const t = b.arrival;
    this.tone(b, t, 0.64, 82 + 16 * this.random(), 31, 0.82);
    this.noiseBurst(b, t, 0.15, 0.86, 3460, "bandpass");
    this.noiseBurst(b, t + 0.006, 0.78, 2.17, 1530);
    this.noiseBurst(b, t + 0.038, 1.31, 1.12, 500);
    this.noiseBurst(b, t + 0.093, 0.77, 0.59, 820, "bandpass");
    // Debris and a second, softer rumble come back across the apron.
    for (let i = 0; i < 6; i++) {
      const at = 0.104 + this.random() * 0.616;
      this.noiseBurst(
        b,
        t + at,
        0.082 + this.random() * 0.087,
        0.18 * (1 - at),
        1360 + this.random() * 2810,
        "bandpass",
      );
    }
    this.finish(b, this.noiseBurst(b, t + 0.23, 2.09, 0.89, 330));
  }
  confirm(kill = false, head = false, chain = 0, kind = "unit") {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const down = kill && kind === "unit";
    const step = down ? clamp(chain - 1, 0, 5) : 0;
    // The simulation picks a single result per render. If a burst spans
    // several renders before the queued attack, keep the latest finish
    // (and its updated chain pitch) rather than stacking identical clicks.
    if (this.mark && now < this.mark.start) {
      if (!kill && (this.mark.kill || !head)) return;
      this.mark.source.stop(now);
    }
    let name, gain;
    switch (kind) {
      case "vehicle":
        name = "vehicle";
        gain = 0.58;
        break;
      case "hull":
        name = "hull";
        gain = 0.49;
        break;
      case "plate":
        name = kill ? (head ? "bullseye" : "plate") : "hull";
        gain = kill ? 0.45 : 0.37;
        break;
      case "assist":
        name = "assist";
        gain = 0.38;
        break;
      default:
        name = kill
          ? head
            ? "precisionDown"
            : "down"
          : head
            ? "precise"
            : "hit";
        gain = kill ? 0.635 : 0.5;
    }
    const rate = [1, 1.122, 1.26, 1.335, 1.498, 1.587][step];
    const delay = 0.022;
    const source = this.sample(name, gain, rate, 0, { dry: true, delay });
    if (!source) return;
    this.mark = { start: now + delay, source, kill };
    if (down || kind === "vehicle") {
      // Pull the distant fronts behind the cue for a moment; never duck
      // the local actions, interface or the score.
      const bed = this.remote.gain;
      bed.cancelScheduledValues(now);
      bed.setTargetAtTime(0.61, now, 0.016);
      bed.setTargetAtTime(1, now + 0.118, 0.095);
    }
  }
  comms(kind) {
    if (
      !this.volume ||
      this.ctx?.state !== "running" ||
      !Object.hasOwn(commsCues, kind)
    )
      return;
    const [channel, gain] = commsCues[kind];
    this.transmit(channel, kind, gain, {
      pan: channel === "squad" ? -0.13 : 0,
    });
  }
  airlift(kind, at) {
    if (
      !this.volume ||
      this.ctx?.state !== "running" ||
      !Object.hasOwn(liftCues, kind) ||
      (kind === "drop" && !at)
    )
      return;
    const [clip, gain, rate = 1, gap = 0] = liftCues[kind];
    const channel = gap ? kind : "bay";
    const first = this.transmissions.get(channel);
    const now = this.ctx.currentTime;
    const elapsed = first ? now - first.time : Infinity;
    if (!gap && kind !== "cancel" && elapsed < 0.04) return;
    // Two people can move in one simulation tick. Spread just those two
    // contacts, leaving the pilot's headset and the live canopy independent.
    const second = Boolean(gap && first);
    const release = kind === "drop" && this.transmissions.get("bay");
    const lead = release?.kind === "release" ? 0.104 - (now - release.time) : 0;
    const { x, z, yaw } = this.listener;
    // A returning transport can let passengers off long after the pilot
    // switched vehicles. Then the ramp belongs in the world, not in the cab.
    const outside =
      kind === "drop" ||
      ((kind === "ashore" || kind === "cancel") && !this.motor?.chassis?.tilt);
    const side =
      at && !outside
        ? sourcePan(at.x - x, at.z - z, 6, Math.cos(yaw), Math.sin(yaw))
        : 0;
    this.transmit(second ? channel + "2" : channel, kind, gain, {
      clip,
      rate: second ? rate * 0.919 : rate,
      delay: Math.max(0, gap - elapsed, lead),
      pan: side * (gap ? 0.5 : 0.12),
      position: outside ? at : null,
    });
  }
  transmit(
    channel,
    kind,
    gain,
    { clip = kind, rate = 1, delay = 0, pan, position },
  ) {
    const prior = this.transmissions.get(channel);
    // A relay may finish while the player edits the map. Let both play,
    // but replace stale feedback for the same device, without stacking.
    if (prior?.kind === kind) return;
    const bus = this.bus(position, gain, false);
    if (!bus) return;
    if (prior) retire(prior.source, prior.level, this.ctx.currentTime);
    const source = this.ctx.createBufferSource();
    source.buffer = this.beds.foley[clip][0];
    source.playbackRate.value = rate;
    if (!position) bus.pan.value = pan;
    source.connect(bus.input);
    const voice = {
      kind,
      source,
      level: bus.input.gain,
      time: this.ctx.currentTime + delay,
    };
    this.transmissions.set(channel, voice);
    this.callSources.add(source);
    source.onended = () => {
      this.callSources.delete(source);
      if (this.transmissions.get(channel) === voice)
        this.transmissions.delete(channel);
      source.disconnect();
    };
    this.finish(bus, source);
    source.start(bus.arrival + delay);
  }
  stopComms() {
    // A replaced call fades for another 48 ms. Stop that tail as well
    // as the current call, or the audio clock replays it on resume.
    for (const source of this.callSources) source.stop(this.ctx.currentTime);
    this.callSources.clear();
    this.transmissions.clear();
  }
  stopIntercom() {
    for (const [channel, { kind, source, level }] of this.transmissions) {
      // Dismount clears the intercom, not spatial chutes already in flight,
      // passengers stepping outside, or the map and squad channels.
      if (channel !== "bay" && kind !== "boarded") continue;
      retire(source, level, this.ctx.currentTime);
      this.transmissions.delete(channel);
    }
  }
  field(cue) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime;
    const periodic = cue === "repair" || cue === "scan";
    if (t - (this.fieldTime[cue] ?? -Infinity) < (periodic ? 2 : 0.11)) return;
    this.fieldTime[cue] = t;
    if (cue === "deploy") {
      this.sample("catch", 0.42, 0.79, 0.18);
      this.sample("pavement", 0.38, 0.74, 0, { delay: 0.087 });
      return;
    }
    if (cue === "collect" || cue === "deposit")
      this.sample("catch", 0.42, cue === "collect" ? 1.31 : 0.82);
    const b = this.bus(null, periodic ? 0.29 : 0.4);
    if (!b) return;
    switch (cue) {
      case "repair":
        this.noiseBurst(b, t, 0.25, 0.56, 1250, "bandpass");
        this.tone(b, t + 0.055, 0.128, 715, 997, 0.22, "triangle");
        this.finish(b, this.tone(b, t + 0.147, 0.205, 1024, 1324, 0.24));
        break;
      case "scan":
        b.pan.setValueAtTime(-0.52, t);
        b.pan.linearRampToValueAtTime(0.52, t + 0.31);
        this.tone(b, t, 0.27, 1588, 1400, 0.37);
        this.tone(b, t + 0.143, 0.25, 1477, 1390, 0.23);
        this.finish(b, this.tone(b, t + 0.288, 0.26, 1440, 1370, 0.14));
        break;
      case "collect":
        this.finish(b, this.tone(b, t + 0.07, 0.204, 702, 1260, 0.37));
        break;
      case "deposit":
        this.tone(b, t + 0.031, 0.37, 287, 103, 0.44);
        this.tone(b, t + 0.09, 0.22, 803, 816, 0.34);
        this.finish(b, this.tone(b, t + 0.185, 0.33, 1214, 1192, 0.32));
        break;
      case "dock":
        this.noiseBurst(b, t, 0.528, 0.74, 853);
        this.tone(b, t, 0.654, 121, 126, 0.48, "triangle", 0.05);
        this.tone(b, t + 0.013, 0.69, 252, 257, 0.19, "triangle", 0.071);
        this.finish(
          b,
          this.tone(b, t + 0.026, 0.757, 181, 185, 0.38, "triangle", 0.054),
        );
        break;
      default:
        b.close();
    }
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
  hurt(direction = 0, health = 100) {
    const b = this.bus(null, 0.41);
    if (!b) return;
    const t = this.ctx.currentTime;
    b.pan.value = Math.sin(direction) * 0.71;
    this.tone(b, t, 0.194, 132, 57, 0.74);
    this.noiseBurst(b, t, 0.089, 1.11, 2750);
    this.finish(b, this.noiseBurst(b, t, 0.25, 1.39, 660));
    if (health > 0 && health <= 33 && t - this.lastPulse > 1.9) {
      this.lastPulse = t;
      this.sample("pulse", 0.46, 1, 0, { dry: true, delay: 0.144 });
      this.sample("pulse", 0.29, 1.07, 0, { dry: true, delay: 0.691 });
    }
  }
  motion(cue, surface = "sand") {
    const rate = 0.91 + 0.18 * this.random();
    const hard = ["pavement", "slab", "metal"].includes(surface);
    switch (cue) {
      case "equip":
        this.sample("cloth", 0.255, 0.96, 0.14);
        this.sample("latch", 0.267, 0.87, 0.25, { delay: 0.143 });
        break;
      case "throw":
        this.sample("latch", 0.282, 1.27, -0.26);
        this.sample("swish", 0.322, 1.49, 0.23, { delay: 0.042 });
        break;
      case "supply":
        this.sample("catch", 0.35, 0.72, -0.21);
        this.sample("latch", 0.41, 1.36, 0.169, { delay: 0.148 });
        break;
      case "crouch":
        this.sample(surface, 0.089, 0.87 * rate);
        break;
      case "crawl":
        this.sample("skid", 0.123, (hard ? 1.34 : 0.92) * rate);
        break;
      case "slide":
        this.sample("skid", 0.34, (hard ? 1.15 : 0.87) * rate);
        this.sample(surface, 0.24, 0.84 * rate, -0.22, { delay: 0.122 });
        if (this.squall) this.sample("water", 0.38 * this.squall, 0.74);
        break;
      case "vault":
        this.sample("cloth", 0.31, 1.18);
        this.sample("swish", 0.34, 0.74, 0.16, { delay: 0.091 });
        this.sample("slab", 0.26, 0.88, -0.25, { delay: 0.113 });
        break;
      case "dive":
        this.sample("cloth", 0.31, 1.14, -0.17);
        this.sample("swish", 0.39, 0.92, 0.14);
        break;
      case "diveLand":
        this.jump(true, surface, 1.65);
        this.sample("skid", 0.3, 1.15, 0.18, { delay: 0.08 });
        break;
      case "canopy":
        if (this.volume)
          this.sample("inflate", 0.54, 1, 0, {
            dry: true,
            group: this.rigSounds,
          });
        break;
      case "melee":
        this.sample("swish", 0.53, 1.23, -0.23);
        this.sample("cloth", 0.29, 1.09, 0.28, { delay: 0.095 });
        break;
      default:
        this.sample("cloth", 0.27, rate);
    }
  }
  jump(land = false, surface = "sand", weight = 1) {
    if (land) {
      this.sample(surface, 0.262 + weight * 0.082, 0.84, -0.087);
      this.sample(surface, 0.227, 1.066, 0.29, { delay: 0.053 });
    }
    this.sample("cloth", land ? 0.25 : 0.31, land ? 0.63 : 1.13);
  }
  empty() {
    const b = this.bus(null, 0.16);
    if (!b) return;
    const t = this.ctx.currentTime;
    this.finish(b, this.noiseBurst(b, t, 0.045, 0.9, 3800, "bandpass"));
  }
}

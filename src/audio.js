import {
  hornHz,
  filteredLoop,
  flightCutoff,
  motorBeds,
  motorVoice,
  rotorBed,
  runningGear,
  spatialLoop,
  trafficMixer,
} from "./motor-audio.js?rev=20261229-r4";
import { Score } from "./music.js?rev=20261229-r4";
import { Dispatch } from "./dispatch.js?rev=20261229-r4";
import { Coast } from "./coast-audio.js?rev=20261229-r4";
import { audibleArc } from "./audio-naval.js?rev=20261229-r4";
import { RainlineMix, fallingRound } from "./audio-rainline.js?rev=20261229-r4";
import { clamp, lineOfSight, rng } from "./core.js?rev=20261229-r4";
import { foleyBank } from "./foley.js?rev=20261229-r4";
import { GEAR } from "./config.js?rev=20261229-r4";
import { flareWarning } from "./canopy.js?rev=20261229-r4";
import {
  FieldHearing,
  shotVoice,
  soundShadow,
  reflections,
  powerVoice,
} from "./combat-audio.js?rev=20261229-r4";
import { GATE_SECONDS } from "./gates.js?rev=20261229-r4";
import { DOCK_HEIGHT } from "./escort.js?rev=20261229-r4";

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

const fieldCues = {
  spot: ["target", 0.337],
  send: ["support", 0.413],
  arrive: ["support", 0.449],
  arm: ["device", 0.428],
  clear: ["device", 0.401],
  cutout: ["device", 0.364],
  select: ["selector", 0.379],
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

// Slew base speed, then brake pitch for each rotating mount.
const traverseRates = {
  orca: [0.72, 0.87],
  bison: [0.91, 1.11],
  squall: [0.614, 0.784],
};

// Use a point-in-time origin for each report, but a live position and
// orientation for the ear. Keep the dulling behind the head even in mono.
function directPath(d, behind, shadow, enclosed) {
  const gain =
    ((1 - 0.62 * shadow) * (enclosed ? 0.73 : 1) * (1 - behind * 0.17)) /
    (1 + d * 0.044 + d * d * 0.00052);
  const cutoff = Math.max(
    721,
    Math.min(
      shadow ? 912 + 8460 * (1 - shadow) ** 2 : 16000,
      enclosed ? 2980 : 16000,
      (15800 * (1 - 0.713 * behind)) / (1 + d * 0.061 + d * d * 0.00032),
    ),
  );
  return { gain, cutoff };
}

function retire(source, level, now, immediate = false) {
  if (!immediate) level.setTargetAtTime(0, now, 0.008);
  source.stop(immediate ? now : now + 0.048);
}

// Sound effects are synthesized locally; the score has its own bus.
export class BattlefieldAudio {
  constructor() {
    this.ctx = null;
    this.score = new Score();
    this.dispatcher = new Dispatch();
    this.dispatchEnabled = false;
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
    this.slew = null;
    this.driveTails = new Map();
    this.effects = new Map();
    this.impacts = new Map();
    this.rainlineMix = new RainlineMix();
    this.vitals = new Map();
    this.downed = false;
    this.terminals = new Map();
    this.panTime = -1;
    this.voices = 0;
    this.lastPass = -1;
    this.lastRicochet = -1;
    this.lastCase = -1;
    this.lastBreath = -2;
    this.nextRaise = 0;
    this.stress = 0;
    this.lastPulse = -2;
    this.fieldTime = {};
    this.transmissions = new Map();
    this.callSources = new Set();
    this.foot = 1;
    this.active = false;
    this.frontActive = false;
    this.dusk = false;
    this.squall = 0;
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
    this.beds = {
      shower,
      loop: rotorBed(),
      twin: rotorBed(true),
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
      // Under sustained fire pull back only the high end of the outside
      // world. Keep the player's own actions, hit cues and comms clear.
      this.pressureFilter = c.createBiquadFilter();
      this.pressureFilter.type = "highshelf";
      this.pressureFilter.frequency.value = 1450;
      this.remote.connect(this.pressureFilter);
      const background = c.createGain();
      this.hearing = new FieldHearing(c, this.pressureFilter, background);
      background.connect(this.master);
      this.dispatcher.connect(c, this.master, background.gain);
      const limiter = c.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 12;
      limiter.ratio.value = 5;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.113;
      this.master.connect(limiter);
      this.score.connect(c, background);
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
      this.coast = new Coast(c, this.remote, this.noise, this.beds.shower);
      this.buildSoundstage();
      this.forecast(this.squall, this.dusk);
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
      if (this.frontActive && this.volume && !this.coast?.active)
        this.coast?.reset(true);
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
          Math.min(1, Math.max(0, t - 0.012) * 46) *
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
    this.wet.gain.value = 0.085;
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
    const { shower, loop, twin } = this.beds;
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
    this.rainGain.connect(this.coast.out);
    noise.start();

    this.rotor = c.createBufferSource();
    this.rotor.buffer = twin;
    this.rotor.loop = true;
    const inlet = c.createBiquadFilter();
    inlet.type = "lowpass";
    inlet.Q.value = 0;
    this.inlet = inlet.frequency;
    this.lift = c.createGain();
    this.lift.gain.value = 0;
    this.azimuth = c.createStereoPanner();
    this.rotor.connect(inlet);
    inlet.connect(this.lift);
    this.lift.connect(this.azimuth);
    this.azimuth.connect(this.remote);
    this.rotor.start();
    const beds = motorBeds(c, loop, twin);
    this.traffic = trafficMixer(c, this.remote, loop, beds);
    this.runningGear = runningGear(c, this.master, loop, beds);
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
    this.inlet.setTargetAtTime(flightCutoff(d, this.cabin), now, 0.073);
    this.lift.gain.setTargetAtTime(
      (this.cabin ? 0.143 : 0.421) / (1 + (d / 51) ** 2),
      now,
      0.076,
    );
  }
  setVolume(value) {
    const muted = !this.volume;
    this.volume = clamp(value, 0, 1);
    if (muted !== !this.volume) {
      this.coast?.reset(this.volume && this.frontActive && this.active);
      this.dispatcher.enable(this.dispatchEnabled && this.volume > 0);
    }
    if (!this.volume) {
      this.stopVitals();
      this.thunder();
      this.stopComms();
      this.stopEffects();
      this.stopGlide();
      this.stopTraverse(true);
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
    this.rainlineMix.close(this.ctx, true);
    this.coast?.reset(false);
    this.dispatcher.stop();
    this.stopVitals();
    this.stopGlide(true);
    this.stopTraverse(true);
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
  forecast(wet = 0, dusk = this.dusk) {
    this.squall = wet;
    this.dusk = dusk;
    this.coast?.weather(wet, dusk);
    if (!wet && this.roll) this.thunder();
    if (this.rainGain)
      this.rainGain.gain.setTargetAtTime(
        wet * 0.146,
        this.ctx.currentTime,
        0.18,
      );
  }
  // Drop even the sounds still travelling to the listener on a map
  // change. A simple pause, on the other hand, freezes them in flight.
  stopEffects(keepImpact = false) {
    this.rainlineMix.reset(this.ctx);
    for (const group of keepImpact
      ? [this.effects]
      : [this.effects, this.impacts]) {
      for (const [source, level] of group)
        retire(
          source,
          level,
          this.ctx.currentTime,
          this.ctx.state !== "running",
        );
      group.clear();
    }
    this.mark = null;
    this.lastImpact = null;
    this.lastPass = this.lastBreath = this.lastPulse = -2;
    this.lastRicochet = -1;
    this.lastCase = -1;
  }
  clearFront(open = false, keepImpact = false) {
    this.frontActive = open;
    this.casualty("deploy");
    this.dispatcher.reset();
    this.coast?.reset(open && this.volume, open);
    this.thunder();
    this.traffic?.(null);
    this.stopTraverse(true);
    // The last ship strike can resolve a match before its sound has
    // reached the listener. Only the debrief may keep that arrival.
    this.stopEffects(!open && keepImpact);
    this.stopComms();
    this.terminals.clear();
    this.sighted = false;
    this.steadyAt = null;
    this.nextRaise = 0;
    this.fieldTime = {};
    if (this.remote) {
      const now = this.ctx.currentTime;
      this.remote.gain.cancelScheduledValues(now);
      this.remote.gain.setTargetAtTime(1, now, 0.035);
      this.pressureFilter?.gain.setTargetAtTime(0, now, 0.025);
      this.stress = 0;
    }
  }
  thunder(side = 0) {
    if (this.roll) {
      retire(this.roll.source, this.roll.level, this.ctx.currentTime);
      this.roll = null;
    }
    if (!side || !this.squall || !this.volume || this.coast?.active === false)
      return;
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
    // Switching between the airborne microphone and the player is a cut,
    // not a movement across the intervening map. Re-seat live arrivals
    // on this frame rather than leaving the old mix audible for a tick.
    const cut =
      Math.abs(p.x - this.listener.x) + Math.abs(p.z - this.listener.z) > 24;
    Object.assign(this.listener, { x: p.x, y: p.y, z: p.z, yaw });
    this.walls = walls;
    this.tool = GEAR[player?.weapon];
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
        enclosed ? 0.052 : inside ? 0.139 : 0.085,
        now,
        0.135,
      );
      this.early.gain.setTargetAtTime(inside ? 1.37 : 0, now, 0.051);
    }
    if (player?.swimming && !this.swimming) this.sample("water", 0.48);
    this.swimming = player?.swimming;
    this.aimCues(player, now);
    const stress =
      !player || player.dead || player.vehicle ? 0 : (player.pressure ?? 0);
    if (Math.abs(stress - this.stress) > 0.033 || (!stress && this.stress)) {
      if (
        stress > 0.6 &&
        this.stress <= 0.6 &&
        now - this.lastBreath > 1.48 &&
        !player.focus
      ) {
        this.sample("breath", 0.293, 1.31, 0.06, {
          dry: true,
          group: this.vitals,
        });
        this.lastBreath = now;
      }
      this.pressureFilter?.gain.setTargetAtTime(
        stress ? -7.7 * stress : 0,
        now,
        stress > this.stress ? 0.036 : 0.172,
      );
      this.stress = stress;
    }
    // Keep trailing echoes and delayed arrivals attached to the world
    // during a camera turn. One-shots must retain their original position,
    // not follow a reused vector, runner, or vehicle across the map.
    if ((cut || now - this.panTime > 0.032) && this.emitters.size) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      // Stagger costly wall checks; turns, distance and cabin changes
      // update continuously even on a 64-person front.
      let checks = 4;
      for (const source of this.emitters) {
        // Fragments slow on their reflected path. A falling rocket
        // accelerates onto the target. Ordinary reports stay put.
        const flight = source.flight;
        if (flight?.salvo) audibleArc(source, this.listener, now);
        else if (flight?.drop) fallingRound(source, now);
        else if (flight && now >= flight.start) {
          const t = Math.min(1, (now - flight.start) / flight.duration);
          const u = t * (2 - t);
          source.x += flight.x * (u - flight.progress);
          source.y += flight.y * (u - flight.progress);
          source.z += flight.z * (u - flight.progress);
          flight.progress = u;
          if (t === 1) source.flight = null;
        }
        const dx = source.x - p.x,
          dz = source.z - p.z;
        const d = Math.hypot(dx, source.y - p.y, dz);
        const pan = sourcePan(dx, dz, d, c, s);
        if (Math.abs(pan - source.last) >= 0.018) {
          source.pan.setTargetAtTime(pan, now, cut ? 0.006 : 0.018);
          source.last = pan;
        }
        if (d <= 2 || !walls?.length) source.shadow = 0;
        else if (checks > 0 && (cut || now >= source.checkAt)) {
          source.checkAt = now + 0.137;
          source.shadow = soundShadow(this.listener, source, d, walls);
          checks--;
        }
        const behind = clamp((dx * s + dz * c) / Math.max(1, d), 0, 1);
        const path = directPath(
          d * source.spread,
          behind,
          source.shadow,
          enclosed,
        );
        if (Math.abs(path.cutoff - source.cutoff) > 73) {
          source.frequency.setTargetAtTime(
            path.cutoff,
            now,
            cut ? 0.007 : 0.027,
          );
          source.cutoff = path.cutoff;
        }
        if (Math.abs(path.gain - source.gain) > 0.006) {
          source.fader.setTargetAtTime(
            path.gain / source.initial,
            now,
            cut ? 0.008 : 0.039,
          );
          source.gain = path.gain;
        }
      }
      this.panTime = now;
    }
    if (player && this.coast?.active) {
      const call = this.coast.listen(
        this.listener,
        player,
        cabin,
        this.voices > 18 || this.score.voice,
      );
      if (call) {
        const bus = this.bus(call.position, call.gain, false, false, {
          output: this.coast.out,
        });
        if (bus) this.playTake(call.id, bus, call.rate, 0, this.coast.calls);
      }
    }
    if (!this.lastExertion || now - this.lastExertion > 0.19) {
      if (
        player &&
        !player.dead &&
        !player.vehicle &&
        player.stamina < 23 &&
        !(player.focus > 0.2) &&
        now - this.lastBreath > 1.45
      ) {
        this.sample("breath", 0.17, 0.88 + this.random() * 0.24, 0, {
          group: this.vitals,
        });
        this.lastBreath = now;
      }
      this.lastExertion = now;
    }
  }
  aimCues(p, now) {
    if (!p || p.dead || p.vehicle || p.para || p.switchTime || p.reloadTime) {
      this.sighted = false;
      this.steadyAt = null;
      return;
    }
    // Follow the actual sight motion, not mouse presses. Hysteresis avoids
    // a second strap sound when the player feathers aim during a sprint.
    if (p.ads > 0.26 && !this.sighted) {
      this.sighted = true;
      if (now >= this.nextRaise) {
        const rate = clamp((p.aimSpeed ?? 14) / 14, 0.612, 1.54);
        this.sample("sight", 0.231, rate, 0.126, { dry: true });
        this.nextRaise = now + 0.264;
      }
    } else if (this.sighted && p.ads < 0.094) {
      this.sighted = false;
      if (now >= this.nextRaise)
        this.sample("cloth", 0.138, 1.247, -0.177, { dry: true });
    }
    if (p.focus > 0.58) this.steadyAt ??= now;
    else if (this.steadyAt != null && p.focus < 0.19) {
      const held = now - this.steadyAt;
      this.steadyAt = null;
      if (held > 0.772 && now - this.lastBreath > 1.39) {
        this.sample(
          "breath",
          clamp(0.168 + 0.029 * held, 0.17, 0.29),
          1.13,
          0.036,
          { dry: true, group: this.vitals },
        );
        this.lastBreath = now;
      }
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
      wind: filteredLoop(c, this.master, this.windBed, "lowpass", 0.3),
      lines: filteredLoop(c, this.master, this.noise, "bandpass", 12.6),
      silk: spatialLoop(c, this.master, this.beds.foley.silk[0]),
      pull,
      lastPull: -1,
    });
    rig.time = now;
    const { wind, lines, silk } = rig;
    // The wrist altimeter gives one short double chirp per fast descent.
    if (!p.reefing) rig.warned = false;
    if (!rig.warned && flareWarning(p)) {
      const b = this.bus(null, 0.42);
      if (b) {
        this.tone(b, now, 0.134, 1220, 1214, 0.32, "triangle", 0.007);
        this.finish(
          b,
          this.tone(b, now + 0.104, 0.168, 1570, 1554, 0.34, "triangle", 0.006),
        );
        rig.warned = true;
      }
    }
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
  stopTraverse(immediate = false) {
    const drive = this.slew;
    if (!drive && !(immediate && this.driveTails.size)) return;
    this.slew = null;
    const now = this.ctx.currentTime;
    if (immediate) {
      drive?.source.stop(now);
      for (const source of this.driveTails.keys()) source.stop(now);
      this.driveTails.clear();
      return;
    }
    this.driveTails.set(drive.source, drive.level);
    drive.source.addEventListener(
      "ended",
      () => this.driveTails.delete(drive.source),
      { once: true },
    );
    drive.rate.setTargetAtTime(0.31, now, 0.047);
    drive.level.setTargetAtTime(0, now, 0.032);
    drive.source.stop(now + 0.193);
    // Don't play a brake on every fine correction or momentary reversal.
    if (drive.peak > 0.2 && now - drive.start > 0.151) {
      this.sample(
        "slewStop",
        0.058 + 0.055 * drive.peak,
        traverseRates[drive.ride.id][1],
        drive.pan.value,
        { dry: true, delay: 0.032, group: this.driveTails },
      );
    }
  }
  traverse(v, speed = 0) {
    const c = this.ctx;
    if (!this.volume || c?.state !== "running") return;
    const now = c.currentTime;
    const load = Math.min(1, Math.abs(speed) / 2.8);
    if (!v || v.ai || v.destroyed || !Object.hasOwn(traverseRates, v.id))
      return this.stopTraverse();
    if (this.slew && this.slew.ride !== v) this.stopTraverse(true);
    // A fast monitor can present the same simulation angle twice.
    // Bridge a skipped step but never hold across a seat change.
    if (load < (this.slew ? 0.014 : 0.038)) {
      if (this.slew && now - this.slew.motion >= 0.043) this.stopTraverse();
      return;
    }
    const rate = traverseRates[v.id][0] + load * 0.52;
    if (!this.slew) {
      this.slew = spatialLoop(c, this.master, this.beds.foley.slew[0], rate);
      this.slew.ride = v;
      this.slew.start = now;
      this.slew.peak = 0;
    }
    const drive = this.slew;
    drive.motion = now;
    drive.peak = Math.max(drive.peak, load);
    drive.pan.setTargetAtTime(-0.178 * Math.sign(speed), now, 0.052);
    drive.rate.setTargetAtTime(rate, now, 0.048);
    drive.level.setTargetAtTime(
      (0.019 + 0.073 * Math.sqrt(load)) * (this.enclosed ? 1 : 0.74),
      now,
      0.039,
    );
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
      this.stopTraverse(true);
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
    const hot = ride.overheated || ride.power?.locked;
    const belt = ride.power?.aux;
    const planted = ride.brace >= 1,
      lifted = ride.foil >= (this.motor === ride && this.lifted ? 0.48 : 0.65),
      step = Math.floor(ride.stride ?? 0);
    // Reboarding does not replay a transition on a stationary chassis.
    if (this.motor === ride) {
      const now = this.ctx.currentTime;
      if (hot && !this.hot)
        this.sample("vent", 0.349, ride.chassis.air ? 1.16 : 0.87, 0.21, {
          delay: 0.124,
        });
      // The belt can overheat while the main cannon is still locked.
      // Announce recovery only to someone still on the coax sight.
      if (belt?.lock && !this.beltHot)
        this.sample("vent", 0.409, 1.29, -0.168, { delay: 0.089 });
      else if (this.beltHot && !belt?.lock && belt?.selected)
        this.sample("catch", 0.339, 0.901, -0.104);
      if (ride.sport && !this.sport && now >= (this.nextBoost ?? 0)) {
        this.sample("swish", 0.437, ride.chassis.jet ? 0.577 : 0.869, -0.132);
        this.nextBoost = now + 0.69;
      }
      if (
        ride.braking &&
        !this.braking &&
        Math.abs(ride.speed) > 4.5 &&
        !ride.chassis.air &&
        !ride.afloat &&
        now >= (this.nextBrake ?? 0)
      ) {
        this.sample("brake", 0.272, ride.chassis.tracked ? 0.764 : 1.132);
        this.nextBrake = now + 0.541;
      }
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
    this.hot = hot;
    this.beltHot = belt?.lock;
    this.braking = ride.braking;
    this.sport = ride.sport;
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
  bus(
    position,
    volume = 1,
    worldSound = !!position,
    priority = false,
    { flight, output, concussion, report, spread = 1 } = {},
  ) {
    if (!this.ctx || this.ctx.state !== "running" || this.voices >= 60)
      return null;
    let attenuation = 1,
      stereo = 0,
      d = 0,
      cutoff = 16000,
      shadow = 0;
    if (position) {
      const dx = position.x - this.listener.x,
        dz = position.z - this.listener.z;
      d = Math.hypot(dx, dz, (position.y ?? 0) - this.listener.y);
      // Reserve voices for direct feedback and nearby shock waves. Never
      // spend a live filter or a line-of-sight check on an inaudible cue.
      const limit =
        spread < 1
          ? 51
          : priority && d < 43
            ? 48
            : d > 96
              ? 16
              : d > 42
                ? 27
                : 39;
      if (d * spread > 220 || this.voices >= limit) return null;
      if (d > 2 || concussion)
        shadow = soundShadow(this.listener, position, d, this.walls);
      const cosine = Math.cos(this.listener.yaw),
        sine = Math.sin(this.listener.yaw);
      const behind = clamp((dx * sine + dz * cosine) / Math.max(1, d), 0, 1);
      const path = directPath(d * spread, behind, shadow, this.enclosed);
      attenuation = path.gain;
      cutoff = path.cutoff;
      stereo = sourcePan(dx, dz, d, cosine, sine);
    }
    const c = this.ctx,
      gain = c.createGain(),
      pan = c.createStereoPanner();
    gain.gain.value = volume * attenuation;
    pan.pan.value = stereo;
    let low, fader, emitter;
    if (position) {
      low = c.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = cutoff;
      gain.connect(low);
      if (d > 2.3 || flight) {
        // Separate distance from the cue envelope. Turning towards an
        // outgoing hoist must never bring its cancelled sound back up.
        fader = c.createGain();
        low.connect(fader);
        fader.connect(pan);
        emitter = {
          x: position.x,
          y: position.y ?? 0,
          z: position.z,
          flight,
          spread,
          pan: pan.pan,
          last: stereo,
          shadow,
          checkAt: c.currentTime + 0.097 + this.voices * 0.002,
          frequency: low.frequency,
          cutoff,
          fader: fader.gain,
          gain: attenuation,
          initial: attenuation,
        };
        this.emitters.add(emitter);
      } else low.connect(pan);
    } else gain.connect(pan);
    pan.connect(output ?? (position ? this.remote : this.master));
    // A far report's return arrives from both banks. Feeding an already
    // panned shot to the stereo impulse used to pin the whole tail to one
    // speaker. Tap *after* cover and the live fader but before direction.
    let send;
    if (worldSound && report) {
      send = c.createGain();
      send.gain.value = 0.923 + 1.207 * Math.min(1, d / 92);
      (fader ?? low ?? gain).connect(send);
      send.connect(this.wet);
    } else if (worldSound) pan.connect(this.wet);
    this.voices++;
    return {
      input: gain,
      pan: pan.pan,
      distance: d,
      blocked: shadow > 0,
      arrival: c.currentTime + Math.max(0, d - 3) / 343,
      close: () => {
        if (emitter) this.emitters.delete(emitter);
        gain.disconnect();
        low?.disconnect();
        fader?.disconnect();
        send?.disconnect();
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
    {
      position,
      delay = 0,
      dry = false,
      priority = false,
      concussion = false,
      report = concussion,
      group = this.effects,
    } = {},
  ) {
    if (!this.volume) return;
    const bus = this.bus(position, level, !dry, priority, {
      concussion,
      report,
    });
    if (!bus) return;
    if (!position) bus.pan.value = pan;
    if (concussion && position && this.frontActive && !this.downed)
      this.hearing?.blast(bus, this.enclosed);
    return this.playTake(name, bus, rate, delay, group);
  }
  playTake(name, bus, rate, delay = 0, group = this.effects) {
    const takes = this.beds.foley[name];
    const source = this.ctx.createBufferSource();
    source.buffer = takes[Math.floor(this.random() * takes.length)];
    source.playbackRate.value = rate;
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
  gun(kind, position = null, remaining = Infinity, hushed = false) {
    const { id, level, cycle } = shotVoice(kind, hushed);
    const belt = id === "coax";
    const rate = belt
      ? 0.971 + this.random() * 0.058
      : 0.957 + this.random() * 0.091;
    // As fronts overlap, pull the mass of rifle fire behind the local
    // action. Passes, approaching footsteps and terminal warnings stay put.
    const crowd = Math.max(0, this.emitters.size - 10);
    const report = this.sample(
      id,
      level * (position ? 0.69 / (1 + 0.022 * crowd) : 1),
      rate,
      belt ? -0.079 : kind === "turret" ? 0 : 0.053,
      { position, report: !hushed },
    );
    if (!report) return;
    if (position) {
      if (
        Math.hypot(position.x - this.listener.x, position.z - this.listener.z) <
        32
      )
        this.coast?.soften(0.71);
      return;
    }
    this.coast?.soften(hushed ? 0.94 : 0.77);
    if (cycle) {
      const empty = remaining === 0;
      const low = remaining <= (kind === "sniper" ? 1 : 3);
      this.sample(
        empty ? "lock" : low ? "low" : "cycle",
        empty ? 0.693 : low ? 0.589 : 0.331,
        cycle * (low ? 1 + (3 - remaining) * 0.059 : 1),
        0.246,
        { dry: true, delay: empty ? 0.084 : 0.011 },
      );
    }
    for (const tap of reflections(
      this.listener,
      this.walls,
      this.cabin && !this.enclosed,
    )) {
      this.sample(
        tap.name,
        level * tap.gain * (belt ? 0.61 : hushed ? 0.22 : 1),
        tap.rate * rate,
        tap.pan,
        {
          dry: true,
          delay: tap.delay,
        },
      );
    }
  }
  rift(position) {
    this.sample("shock", position ? 0.513 : 0.79, 1.125, 0, {
      position,
      report: true,
    });
    this.sample("arc", position ? 0.374 : 0.718, 0.837, 0.121, {
      position,
      delay: 0.053,
    });
  }
  pulse(v, special, crew) {
    const [cue, level, rate] = powerVoice(v, crew);
    const position = v.ai
      ? { x: v.x, y: v.y + v.chassis.roof + 0.14, z: v.z }
      : null;
    const gain = level * (v.ai ? 0.764 : crew ? 0.5 : 1);
    const pitch = rate * (0.959 + this.random() * 0.082);
    const sweep = v.chassis.foil || v.id === "mako" || v.id === "kite";
    if (
      !this.sample(cue, gain, pitch, sweep ? -0.243 : 0, {
        position,
        report: true,
      })
    )
      return;
    if (!v.ai && !special && v.power?.ap)
      this.sample("latch", 0.4, 0.62, -0.18, { delay: 0.079 });
    if (special) {
      const bank = v.chassis.air || v.chassis.amphibious;
      this.sample(bank ? "salvo" : "shock", 0.648, bank ? 1.12 : 0.76, 0.196, {
        position,
        delay: 0.084,
      });
    } else if (sweep || (v.chassis.walker && v.brace === 1)) {
      this.sample(cue, gain * 0.682, pitch * 0.918, 0.243, {
        position,
        delay: v.chassis.walker ? 0.135 : crew ? 0.18 : 0.077,
      });
    }
  }
  penetration(position) {
    this.sample("plateRing", 0.94, 0.944 + 0.09 * this.random(), 0, {
      position,
    });
  }
  resonance(position, radius, onboard = false) {
    const level = clamp(0.25 + radius * 0.058, 0.27, 0.95);
    this.sample(
      radius >= 7 ? "blast" : "shock",
      level,
      clamp(1.65 - radius * 0.049, 0.89, 1.67) + 0.101 * this.random(),
      0,
      { position, concussion: radius >= 7 && !onboard, report: true },
    );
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
    if (position) {
      // A squad running off the pad can make 30 contacts a second.
      // Keep the closest allies, leave room for a flanker's approach
      // and don't spend the voice budget on the back of the column.
      const friend = position.team === 1;
      const d = Math.hypot(
        position.x - this.listener.x,
        (position.y ?? 0) - this.listener.y,
        position.z - this.listener.z,
      );
      // A runner directly under an open chute is not at the player's ear.
      if (d > 19) return;
      const gain =
        ((sprint ? 0.292 : 0.244) * (friend ? 0.63 : 1)) /
        (1 + (d / (friend ? 6 : 16)) ** 2);
      if (gain < 0.025) return;
      const step = this.sample(surface, gain, rate, 0, {
        position,
        priority: !friend && d < 7,
      });
      if (step && d < (friend ? 7 : 17)) this.coast?.soften(0.47);
      return;
    }
    this.foot *= -1;
    this.sample(surface, sprint ? 0.258 : 0.193, rate, this.foot * 0.117);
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
    const now = this.ctx?.currentTime;
    if (!this.volume || now == null || now - this.lastPass < 0.114) return;
    const d = Math.hypot(
      position.x - this.listener.x,
      position.y - this.listener.y,
      position.z - this.listener.z,
    );
    const near = clamp(1 - d / 1.85, 0, 1);
    const b = this.bus(position, 0.438 + 0.341 * near, true, true);
    if (!b) return;
    this.lastPass = now;
    const t = b.arrival;
    if (direction) {
      const { yaw } = this.listener;
      const across = direction.x * Math.cos(yaw) - direction.z * Math.sin(yaw);
      const side = b.pan.value;
      b.pan.setValueAtTime(clamp(side - across, -0.96, 0.96), t);
      b.pan.linearRampToValueAtTime(side, t + 0.018);
      b.pan.linearRampToValueAtTime(
        clamp(side + across, -0.96, 0.96),
        t + 0.083,
      );
    }
    this.playTake("whip", b, 0.87 + this.random() * 0.26);
  }
  reload(stage = 0, tactical = false) {
    const light = this.tool?.sound === "pistol" || this.tool?.sound === "smg";
    const heavy = this.tool?.sound === "sniper" || this.tool?.id === "rift";
    const rate =
      (light ? 1.26 : heavy ? 0.819 : 1) * (0.974 + this.random() * 0.052);
    if (stage === 2 && tactical)
      this.sample("cloth", 0.274, rate * 1.34, -0.24);
    else if (stage === 2) this.sample("latch", 0.429, rate, 0.17);
    else if (stage === 1) this.sample("insert", 0.548, rate, -0.086);
    else {
      if (this.tool?.sound === "shotgun")
        this.sample("catch", 0.31, 1.17, -0.181);
      else this.sample("eject", 0.471, rate, 0.16);
      this.sample("cloth", 0.261, rate * 0.91, -0.31, { delay: 0.117 });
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
    // Collision damage travels through the occupied frame. The separate
    // contact on the wall keeps its own metallic ring in world space.
    if (surface === "metal" && position && position === this.motor) {
      this.sample("press", 0.32, 1.31, 0, { dry: true });
      return;
    }
    if (!position || !this.volume || this.ctx?.state !== "running") return;
    // Neighbouring pellets hitting the same patch make one spray of chips,
    // not nine simultaneous copies. Keep separate impacts on other surfaces.
    const now = this.ctx.currentTime,
      prior = this.lastImpact;
    const repeated =
      prior &&
      now - prior.time < 0.18 &&
      prior.surface === surface &&
      Math.hypot(
        position.x - prior.x,
        position.z - prior.z,
        (position.y ?? 0) - prior.y,
      ) < 2.7;
    if (repeated && now - prior.time < 0.021) return;
    this.lastImpact = {
      x: position.x,
      y: position.y ?? 0,
      z: position.z,
      time: now,
      surface,
    };
    const kind =
      surface === "metal"
        ? "clang"
        : surface === "water"
          ? "spatter"
          : surface === "wood"
            ? "splinter"
            : surface === "sand" || surface === "grass"
              ? "dirt"
              : "chip";
    this.sample(
      kind,
      kind === "dirt" ? 0.354 : kind === "clang" && repeated ? 0.237 : 0.434,
      0.851 + 0.287 * this.random(),
      0,
      { position },
    );
  }
  explosion(position) {
    if (!position) return;
    this.sample("blast", 1.196, 0.872 + this.random() * 0.231, 0, {
      position,
      priority: true,
      concussion: true,
    });
  }
  downlink(state) {
    this.rainlineMix.camera(this, state);
  }
  rainline(kind, position = null, shot = null) {
    this.rainlineMix.event(this, kind, position, shot);
  }
  barrage(kind, position = null) {
    if (!this.frontActive || !this.volume || this.ctx?.state !== "running")
      return;
    if (kind === "incoming") {
      // Direction is a snapshot of the marked footprint, not a round
      // striking the ground. The alert must not wait for propagation.
      const { x, z, yaw } = this.listener;
      const dx = position ? position.x - x : 0,
        dz = position ? position.z - z : 0;
      const pan = sourcePan(
        dx,
        dz,
        Math.hypot(dx, dz),
        Math.cos(yaw),
        Math.sin(yaw),
      );
      this.sample("incoming", 0.573, 1, pan * 0.724, { dry: true });
    } else if (kind === "brace") {
      this.sample("spades", 0.542, 0.965 + this.random() * 0.064, -0.079, {
        position,
      });
    } else if (kind === "launch") {
      const bus = this.bus(position, 0.831, true, true, {
        report: true,
        spread: 0.717,
      });
      if (!bus) return;
      if (!position) bus.pan.value = (this.random() - 0.5) * 0.264;
      this.playTake("rack", bus, 0.934 + this.random() * 0.139);
      this.coast?.soften(0.751);
    }
  }
  naval(kind, position, team, lane = 0) {
    const impact = kind === "impact";
    if (
      !this.volume ||
      !this.frontActive ||
      !position ||
      (!impact && kind !== "launch")
    )
      return;
    // Large, low-frequency reports carry across the islands. Range only
    // changes attenuation: both waves still travel at 343 m/s.
    const bus = this.bus(position, impact ? 1.16 : 0.88, true, true, {
      report: true,
      concussion: impact,
      spread: impact ? 0.185 : 0.215,
    });
    if (!bus) return;
    const pitch = (team > 0 ? 0.972 : 1.04) + lane * 0.039;
    if (impact) {
      // At the result screen camera updates stop. Carry the matching
      // motor only to the sound of impact, never for its entire buffer.
      for (const { flight } of this.emitters) {
        if (flight?.salvo && flight.team === team && flight.lane === lane) {
          flight.gain.setTargetAtTime(0, bus.arrival, 0.021);
          flight.source.stop(bus.arrival + 0.12);
        }
      }
      if (!this.downed) this.hearing?.blast(bus, this.enclosed);
      this.playTake("hullBreak", bus, pitch, 0, this.impacts);
      return;
    }
    this.playTake("cell", bus, pitch);
    const now = this.ctx.currentTime;
    const flight = {
      salvo: true,
      team,
      lane,
      pitch,
      start: now,
      last: now,
      distance: bus.distance,
    };
    const motor = this.bus(position, 0.655, true, true, {
      flight,
      spread: 0.34,
    });
    if (!motor) return;
    flight.gain = motor.input.gain;
    flight.source = this.playTake("flypast", motor, pitch, 0, this.impacts);
  }
  crash(position, water, force) {
    if (!(force > 0)) return;
    this.sample(
      water ? "ditching" : "airframe",
      0.58 + 0.69 * force,
      1.12 - 0.24 * force,
      0,
      {
        position,
        priority: true,
        report: true,
      },
    );
  }
  wedge(event, position) {
    if (!this.volume) return;
    if (event === "switch") {
      this.sample("catch", 0.52, 1.43, -0.31, { dry: true, priority: true });
      return;
    }
    if (event === "plant") {
      this.sample("cloth", 0.39, 1.15, 0, { position });
      this.sample("catch", 0.77, 0.83, 0, {
        position,
        delay: 0.095,
        priority: true,
      });
      this.sample("catch", 0.47, 1.26, 0, { position, delay: 0.17 });
      return;
    }
    const ready = event === "armed";
    const b = this.bus(
      ready ? null : position,
      ready ? 0.21 : 0.92,
      !ready,
      true,
      {
        spread: 0.68,
        report: !ready,
      },
    );
    if (b) {
      const t = b.arrival;
      if (ready) {
        this.tone(b, t, 0.043, 1290, 1230, 0.24);
        this.finish(b, this.tone(b, t + 0.06, 0.082, 1740, 1630, 0.26));
      } else {
        this.noiseBurst(b, t, 0.105, 1.52, 4720);
        this.tone(b, t, 0.26, 186, 47, 0.75, "triangle");
        this.noiseBurst(b, t + 0.026, 0.49, 1.67, 730);
        this.finish(b, this.tone(b, t + 0.035, 0.57, 90, 37, 0.45));
      }
    }
    if (!ready) this.breach(position, 1);
  }
  toll(position) {
    // One bronze impact, with the upper partials dying before the hum.
    if (!this.volume) return;
    const b = this.bus(position, 1.13, true, true, { spread: 0.25 });
    if (!b) return;
    const t = b.arrival;
    this.noiseBurst(b, t, 0.112, 0.57, 1920);
    for (const [hz, gain, decay] of [
      [1583, 0.09, 1.18],
      [1197, 0.085, 2.08],
      [716, 0.16, 2.68],
      [527, 0.132, 3.5],
      [422.7, 0.21, 4],
      [420.6, 0.18, 4.15],
    ])
      this.tone(b, t, decay, hz, hz, gain, "sine", 0.009);
    this.finish(b, this.tone(b, t, 4.66, 209, 209, 0.24, "sine", 0.03));
  }
  breach(position, count) {
    if (!position || !(count > 0) || !this.volume) return;
    // One crack and debris bed per hole, not a stack per removed block.
    const size = clamp((count - 1) / 3, 0, 1);
    this.sample(
      "breach",
      0.604 + 0.241 * size,
      1.072 - 0.219 * size + this.random() * 0.073,
      0,
      { position, delay: 0.068, priority: true },
    );
  }
  ricochet(position, direction, length = 18) {
    if (
      !position ||
      !direction ||
      !this.volume ||
      this.ctx?.state !== "running"
    )
      return;
    const elapsed = this.ctx.currentTime - this.lastRicochet;
    if (elapsed < 0.183 || length < 0.3) return;
    const dx = position.x - this.listener.x,
      dy = (position.y ?? 0) - this.listener.y,
      dz = position.z - this.listener.z,
      d = Math.hypot(dx, dy, dz);
    if (d > 72) return;
    const distance = Math.min(length, 18);
    const x = direction.x,
      y = direction.y ?? 0,
      z = direction.z;
    const away = (dx * x + dy * y + dz * z) / Math.max(1, d);
    const flight = {
      x: x * distance,
      y: y * distance,
      z: z * distance,
      progress: 0,
      duration: 0.016 + 0.0094 * distance * (1 + 0.244 * away),
    };
    // The impact has its own voice. Keep the first deflection distinct;
    // reduce both density and level under sustained automatic fire.
    const level =
      (elapsed < 0.48 ? 0.2 : 0.412) * Math.min(1, 0.47 + distance * 0.106);
    const bus = this.bus(position, level, true, false, { flight });
    if (!bus) return;
    this.lastRicochet = this.ctx.currentTime;
    flight.start = bus.arrival + 0.011;
    bus.input.gain.setTargetAtTime(0, flight.start + flight.duration, 0.027);
    this.playTake(
      "ricochet",
      bus,
      0.943 + this.random() * 0.125 - 0.097 * away,
      0.011,
    );
  }
  confirm(kill = false, head = false, chain = 0, kind = "unit") {
    if (!this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const down = kill && kind === "unit";
    const step = down ? clamp(chain - 1, 0, 5) : 0;
    // Mirror the simulation's priority across render boundaries. A stronger
    // result inherits the pending attack time instead of drifting later as
    // more pellets land. Successive finishes can still raise chain pitch.
    const rank = kind === "assist" ? 0 : kill ? 4 + Number(head) : head ? 2 : 1;
    let delay = 0.022;
    if (this.mark && now < this.mark.start) {
      if (rank <= this.mark.rank && !(down && step > this.mark.step)) return;
      delay = this.mark.start - now;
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
        name = kill ? (head ? "bullseye" : "plate") : "plateTap";
        gain = kill ? 0.611 : 0.491;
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
        gain = kill ? 0.786 : 0.639;
    }
    const rate = [1, 1.122, 1.26, 1.335, 1.498, 1.587][step];
    const source = this.sample(name, gain, rate, 0, { dry: true, delay });
    if (!source) return;
    this.mark = { start: now + delay, source, rank, step };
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
  radio(kind) {
    if (
      !this.volume ||
      this.ctx?.state !== "running" ||
      !Object.hasOwn(fieldCues, kind)
    )
      return;
    const [channel, level] = fieldCues[kind];
    this.transmit(channel, kind, level, {
      pan: kind === "select" ? 0.15 : -0.087,
    });
  }
  setDispatch(enabled) {
    this.dispatchEnabled = !!enabled;
    this.dispatcher.enable(this.dispatchEnabled && this.volume > 0);
  }
  dispatch(id) {
    return this.active && this.dispatcher.play(id);
  }
  get dispatchState() {
    return this.dispatcher.state;
  }
  lockAlarm() {
    const b = this.bus(null, 0.43);
    if (!b) return;
    const t = b.arrival;
    this.tone(b, t, 0.198, 702, 645, 0.32, "triangle", 0.01);
    this.tone(b, t + 0.117, 0.193, 713, 680, 0.31, "triangle", 0.009);
    this.finish(
      b,
      this.tone(b, t + 0.233, 0.223, 1140, 916, 0.31, "triangle", 0.008),
    );
  }
  flares(position = null) {
    if (position) {
      this.sample("flares", 0.73, 1, 0, { position });
      return;
    }
    this.sample("flares", 0.52, 1, -0.38, { dry: true });
    this.sample("flares", 0.47, 0.957, 0.42, { delay: 0.033, dry: true });
  }
  smoke(position) {
    this.sample("smoke", 0.54, 0.94 + this.random() * 0.127, 0, { position });
  }
  countdown(position, secondsLeft) {
    if (!position || !this.volume || this.ctx?.state !== "running") return;
    const second = Math.ceil(secondsLeft);
    const id = position.id ?? position.x + ":" + position.z;
    if (!(second > 0 && second <= 5)) {
      this.terminals.delete(id);
      return;
    }
    if (this.terminals.get(id) === second) return;
    if (
      Math.hypot(position.x - this.listener.x, position.z - this.listener.z) >
      45
    )
      return;
    // The panel origin is at its foot. Put the horn above the metal
    // cabinet so only actual intervening cover can occlude its warning.
    const top = position.bodies?.at(-1)?.maxY;
    const horn = {
      x: position.x,
      y: top != null ? top + 0.12 : (position.y ?? 0) + 1.79,
      z: position.z,
    };
    const source = this.sample(
      second <= 2 ? "urgent" : "timer",
      0.624,
      0.904 + (5 - second) * 0.076,
      0,
      { position: horn, priority: true },
    );
    if (source) this.terminals.set(id, second);
  }
  blackout(spark) {
    const position = { x: spark.x, y: spark.y + 0.49, z: spark.z };
    this.sample("blackout", 0.937, 0.967 + this.random() * 0.067, 0, {
      position,
      priority: true,
    });
  }
  casing(surface, position, type) {
    if (!position || !this.volume || this.ctx?.state !== "running") return;
    const now = this.ctx.currentTime;
    // Fast automatic fire can throw several cases onto the same slab
    // almost simultaneously. Each take already includes two short hops.
    if (now - this.lastCase < 0.081) return;
    this.lastCase = now;
    const soft = surface === "grass" || surface === "sand";
    const tone =
      { ar: 1, smg: 1.19, sg: 0.78, dmr: 0.89, pistol: 1.16 }[type] ?? 1;
    const wet = surface === "water";
    const clip = wet
      ? "plip"
      : soft
        ? "husk"
        : type === "sg"
          ? "spent"
          : "brass";
    const level = wet
      ? 0.174
      : soft
        ? 0.114
        : surface === "metal"
          ? 0.217
          : 0.159;
    this.sample(clip, level, tone * (0.944 + this.random() * 0.112), 0, {
      position,
    });
  }
  bounce(surface, position, count = 1) {
    const soft = surface === "sand" || surface === "grass";
    this.sample(
      surface === "water" ? "spatter" : soft ? "sink" : "bounce",
      0.585 / Math.max(1, count) ** 0.86,
      (surface === "metal" ? 1.23 : 0.89) + this.random() * 0.132,
      0,
      { position },
    );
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
  stopVitals(immediate = true) {
    for (const source of this.vitals.keys()) source.stop(this.ctx.currentTime);
    this.vitals.clear();
    this.hearing?.posture(this.downed, immediate);
  }
  casualty(event) {
    if (event === "deploy") {
      this.dispatcher.leaveSquad();
      this.downed = false;
      this.lastBreath = this.lastPulse = -2;
      this.stopVitals();
      return;
    }
    if (!this.frontActive || event !== (this.downed ? "revived" : "down"))
      return;
    // A local warning or acknowledgement belongs to the last encounter;
    // a report from Control stays relevant across a change of life state.
    this.dispatcher.leaveSquad();
    this.downed = event === "down";
    const audible = this.active && this.volume && this.ctx?.state === "running";
    this.stopVitals(!audible);
    if (!audible) return;
    this.lastBreath = this.ctx.currentTime;
    this.sample(
      this.downed ? "fallKit" : "riseKit",
      this.downed ? 0.53 : 0.54,
      0.96 + this.random() * 0.08,
      this.downed ? -0.119 : 0.068,
      { dry: true, group: this.vitals },
    );
  }
  hurt(direction = 0, health = 100) {
    const danger = 1 - clamp(health / 66, 0, 1);
    if (
      !this.sample(
        "hurt",
        0.579 + 0.067 * danger,
        0.989 + 0.12 * this.random() - 0.162 * danger,
        Math.sin(direction) * 0.71,
        { dry: true },
      )
    )
      return;
    const t = this.ctx.currentTime;
    if (
      !this.downed &&
      health > 0 &&
      health <= 33 &&
      t - this.lastPulse > 1.9
    ) {
      this.lastPulse = t;
      for (const [level, rate, delay] of [
        [0.46, 1, 0.144],
        [0.29, 1.07, 0.691],
      ])
        this.sample("pulse", level, rate, 0, {
          dry: true,
          group: this.vitals,
          delay,
        });
    }
  }
  motion(cue, surface = "sand") {
    const rate = 0.91 + 0.18 * this.random();
    const hard = ["pavement", "slab", "metal", "wood"].includes(surface);
    switch (cue) {
      case "chamber":
        this.sample("rammer", 0.65, 1, -0.18, { dry: true });
        break;
      case "breech":
        this.sample("breech", 0.52, rate, 0.14, { dry: true });
        break;
      case "shell":
        this.sample("shell", 0.49, rate, -0.11, { dry: true });
        break;
      case "pump":
        this.sample("pump", 0.56, rate, 0.074);
        break;
      case "equip":
        this.sample("cloth", 0.255, 0.96, 0.14);
        this.sample("latch", 0.267, 0.87, 0.25, { delay: 0.143 });
        break;
      case "passCase":
        this.sample("latch", 0.29, 1.13, -0.28, { dry: true });
        this.sample("cloth", 0.28, rate, -0.18, { delay: 0.052 });
        this.sample("catch", 0.23, 0.82, -0.04, { delay: 0.241 });
        break;
      case "takeCase":
        this.sample("cloth", 0.26, rate, -0.08);
        this.sample("catch", 0.35, 0.81, -0.23, { delay: 0.16 });
        this.sample("latch", 0.32, 0.93, -0.29, { dry: true, delay: 0.264 });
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
      case "pull":
        this.sample("cloth", 0.24, rate * 0.81, -0.22, { dry: true });
        this.sample("skid", 0.224, (hard ? 1.12 : 0.74) * rate, 0.1, {
          delay: 0.031,
        });
        this.sample(surface, 0.13, 0.75 * rate, 0.08, { delay: 0.136 });
        break;
      case "slide":
        this.sample("skid", 0.34, (hard ? 1.15 : 0.87) * rate);
        this.sample(surface, 0.24, 0.84 * rate, -0.22, { delay: 0.122 });
        if (this.squall) this.sample("water", 0.38 * this.squall, 0.74);
        break;
      case "slideStop":
        this.sample(surface, 0.23, (hard ? 0.89 : 0.72) * rate, 0.19);
        this.sample("skid", 0.16, 1.53 * rate, -0.1, { delay: 0.025 });
        break;
      case "vault": {
        const grip =
          surface === "wood"
            ? "gripWood"
            : surface === "metal"
              ? "gripMetal"
              : null;
        this.sample("cloth", grip ? 0.235 : 0.31, 1.18);
        this.sample("swish", grip ? 0.218 : 0.34, 0.74, 0.16, { delay: 0.091 });
        this.sample(
          grip ?? "slab",
          grip ? 0.364 : 0.26,
          grip ? rate : 0.88,
          -0.25,
          { delay: 0.113 },
        );
        break;
      }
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
        this.coast?.soften(0.64);
        this.sample("swish", 0.53, 1.23, -0.23);
        this.sample("cloth", 0.29, 1.09, 0.28, { delay: 0.095 });
        break;
      case "strike":
        this.sample("strike", 0.732, rate, 0.054);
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
    this.sample("empty", 0.486, 0.977 + this.random() * 0.073, 0.147, {
      dry: true,
    });
  }
}

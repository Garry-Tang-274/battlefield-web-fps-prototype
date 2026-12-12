import { BUILD } from "./config.js?rev=20261213-r5";
import { clamp, distance } from "./core.js?rev=20261213-r5";

// Northbound: harmonic bed, theme and rhythm on one 96 BPM transport.
// Vary the arrangement rather than restarting a track every time a flag flips.
const score = {
  menu: [0.95, 0.983, 0.419],
  opening: [0.61, 0.54, 0.75],
  calm: [0.344, 0.043, 0.026],
  range: [0.231, 0.159, 0],
  flying: [0.46, 0.5, 0.365],
  push: [0.395, 0.21, 0.568],
  contact: [0.24, 0.052, 0.477],
  down: [0.343, 0.33, 0.037],
  final: [0.6, 0.618, 0.736],
  arrival: [0, 0, 0],
  adrift: [0, 0, 0],
};
export function scoreCue(g) {
  if (g.phase === "menu") return "menu";
  if (g.phase === "ended") return g.outcome?.winner < 0 ? "adrift" : "arrival";
  const p = g.player;
  if (p.dead) return "down";
  if (g.mode === "training") return p.ride?.altitude > 4 ? "flying" : "range";
  const final =
    g.mode === "challenge" ? 12 : g.mode === "breakthrough" ? 26 : 38;
  if (
    g.overtime ||
    g.remaining < final ||
    (g.mode === "conquest" &&
      Math.min(g.tickets.red, g.tickets.blue) < Math.max(30, g.bank * 0.15)) ||
    ((g.signal || g.mode === "skirmish") &&
      Math.max(g.tickets.red, g.tickets.blue) >=
        g.goal - Math.ceil(g.goal * 0.1))
  )
    return "final";
  if (g.time < 7) return "opening";
  if (g.time - p.lastDamage < 4.25 || g.time - p.lastShot < 3.67)
    return "contact";
  if (p.ride?.altitude > 4) return "flying";
  if (
    g.mode === "challenge" ||
    g.signal?.carrier ||
    g.world.points.some((q) => q.contested && distance(p, q) < 32)
  )
    return "push";
  return "calm";
}

const parts = ["soundings", "beacon", "wake", "arrival", "adrift"];
export class Score {
  constructor() {
    this.level = 0;
    this.status = "locked";
    this.cue = "menu";
  }
  connect(ctx, master) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.level;
    this.out.connect(master);
    this.start();
  }
  async start() {
    if (!this.ctx || !this.level || this.status !== "locked") return;
    this.status = "loading";
    try {
      const ctx = this.ctx;
      const tracks = await Promise.all(
        parts.map(async (name) => {
          const res = await fetch(
            new URL(
              "../assets/music/" + name + ".ogg?rev=" + BUILD,
              import.meta.url,
            ),
          );
          if (!res.ok)
            throw new Error("Score unavailable: " + name + " " + res.status);
          return ctx.decodeAudioData(await res.arrayBuffer());
        }),
      );
      const when = ctx.currentTime + 0.09;
      this.startAt = when;
      this.mixer = tracks.slice(0, 3).map((buffer, index) => {
        const signal = ctx.createBufferSource(),
          bus = ctx.createGain();
        signal.buffer = buffer;
        signal.loop = true;
        signal.loopEnd = 60;
        signal.connect(bus);
        bus.connect(this.out);
        bus.gain.value = score[this.cue][index];
        signal.start(when);
        return bus.gain;
      });
      this.codas = { arrival: tracks[3], adrift: tracks[4] };
      this.status = "playing";
      if (this.codas[this.cue]) this.coda(this.cue);
    } catch (e) {
      this.status = "failed";
      console.warn("Northbound", e);
    }
  }
  volume(v) {
    this.level = clamp(v, 0, 1);
    if (!this.out) return;
    this.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.045);
    this.start();
  }
  coda(name) {
    const sting = this.ctx.createBufferSource(),
      bus = this.ctx.createGain();
    sting.buffer = this.codas[name];
    sting.connect(bus);
    bus.connect(this.out);
    sting.start(this.ctx.currentTime + 0.038);
    this.ending = { sting, bus };
  }
  follow(g) {
    const name = scoreCue(g);
    if (name === this.cue) return;
    this.cue = name;
    if (!this.mixer) return;
    const now = this.ctx.currentTime,
      stop = !!this.codas[name];
    if (this.ending) {
      this.ending.bus.gain.setTargetAtTime(0, now, 0.082);
      this.ending.sting.stop(now + 0.41);
      this.ending = null;
    }
    if (stop) this.coda(name);
    // A quiet stretch can breathe out slowly; pause, death and dense
    // close action need space for the game sounds almost immediately.
    const speed = stop
      ? 0.062
      : name === "contact"
        ? 0.22
        : name === "calm"
          ? 1.67
          : 0.581;
    for (const [i, gain] of this.mixer.entries()) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(score[name][i], now, speed);
    }
  }
  get state() {
    return {
      cue: this.cue,
      level: this.level,
      status: this.status,
      position: this.startAt
        ? Math.round(
            (Math.max(0, this.ctx.currentTime - this.startAt) % 60) * 10,
          ) / 10
        : 0,
    };
  }
}

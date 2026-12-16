import { BUILD } from "./config.js?rev=20261216-r7";
import { SPRINT_METRES } from "./escort.js?rev=20261216-r7";
import { clamp, distance } from "./core.js?rev=20261216-r7";
import { home, teamKey, HOLD_SECONDS } from "./modes.js?rev=20261216-r7";

// Northbound is a set of one-shot phrases. Outside a cue there is no
// running music source, not even a silent loop.
const lastBars = (8 * 60) / 128;
const cues = {
  preview: { file: "beacon" },
  rise: { file: "beacon" },
  danger: { file: "soundings" },
  surge: { file: "beacon", offset: lastBars },
  alarm: { file: "soundings", offset: lastBars },
  crosscurrent: { file: "crosscurrent" },
  relief: { file: "beacon", offset: lastBars },
  setback: { file: "wake" },
  arrival: { file: "arrival" },
  adrift: { file: "adrift" },
};

// Return the side making a consequential push. Hysteresis on the compact
// map and the courier keeps a bobble at the threshold from sounding a loss.
function push(g, previous) {
  if (g.front) return g.front.hold >= 3 ? g.attack : 0;
  if (g.mode === "breakthrough") {
    const q = g.world.points[g.stage];
    if (!q) return 0;
    const gaining = (q.blue - q.red) * g.attack > 0;
    const active = previous ? q.pressure > 0.43 : gaining && q.pressure >= 0.62;
    return active ? g.attack : 0;
  }
  if (g.escort) {
    // Near a winning dock, small stalls don't count as a failed push.
    for (const q of g.escort.lanes) {
      if (q.locked) continue;
      const side = Math.sign(q.progress);
      if (!side || g.tickets[teamKey(side)] !== g.goal - 1) continue;
      if (
        previous === side
          ? Math.abs(q.progress) > 0.59
          : q.owner === side && Math.abs(q.progress) >= 0.83
      )
        return side;
    }
    return 0;
  }
  const s = g.signal;
  if (
    s?.side &&
    g.tickets[teamKey(s.side)] === g.goal - 1 &&
    distance(s, home(s.side)) <= (previous === s.side ? 36 : 27)
  )
    return s.side;
  return 0;
}

// Leave the full theme for the last line. Time each shorter entrance so
// that its downbeat resolves just before the 12-second hold finishes.
function phrase(g, side) {
  if (!side) return null;
  if (g.front) {
    const left = HOLD_SECONDS - g.front.hold;
    if (g.stage === 0) {
      if (left > 5.4) return null;
      return side > 0 ? "surge" : "alarm";
    }
    if (g.stage === 1) return left <= 7.15 ? "crosscurrent" : null;
  }
  return side > 0 ? "rise" : "danger";
}

function closing(g) {
  if (g.overtime || g.remaining <= 9) return true;
  const { blue, red } = g.tickets;
  if (g.mode === "conquest")
    return Math.min(blue, red) <= clamp(g.bank * 0.03, 9, 18);
  if (g.salvage) return Math.max(blue, red) >= g.goal - 3;
  if (g.escort?.sprint)
    return (
      Math.max(g.escort.sprint.blue, g.escort.sprint.red) >= SPRINT_METRES - 13
    );
  if (g.mode === "skirmish")
    return Math.max(blue, red) >= g.goal - clamp(Math.ceil(g.goal / 20), 3, 8);
  return false;
}

// Pick the mood, not the duration. The director below only plays an edge.
export function scoreCue(g) {
  if (g.phase === "ended")
    return g.outcome?.winner > 0
      ? "arrival"
      : g.outcome?.winner < 0
        ? "adrift"
        : "silence";
  if (g.phase !== "active" || g.mode === "training") return "silence";
  const driving = push(g, 0);
  const motif = phrase(g, driving);
  if (motif) return motif;
  if (!closing(g)) return "silence";
  const lead =
    driving ||
    (g.mode === "breakthrough"
      ? -g.attack
      : g.tickets.blue - g.tickets.red ||
        (g.escort?.sprint ? g.escort.sprint.blue - g.escort.sprint.red : 0) ||
        (g.escort?.lanes.reduce((sum, q) => sum + q.progress, 0) ?? 0));
  return lead > 0 && !g.overtime ? "rise" : "danger";
}

// Follow the game clock, not wall time: pausing cannot age a hold or
// re-arm its music. A reversal can interrupt its own build-up;
// unrelated reversals must leave space for the soundscape.
export class CueDirector {
  phase = "menu";

  next(g) {
    const transition = this.phase !== g.phase;
    this.phase = g.phase;
    if (g.phase !== "active") return transition ? scoreCue(g) : null;

    const fresh = transition || this.round !== g.stats || g.time < this.time;
    this.time = g.time;
    if (fresh) {
      this.round = g.stats;
      this.stage = g.stage;
      this.nextCue = 0;
      this.deliveries = g.escort ? g.tickets.blue + g.tickets.red : 0;
      this.closingSeen = this.pushScored = false;
      this.side = 0;
      this.motif = null;
    }
    if (g.mode === "training") return fresh ? "silence" : null;
    const available = g.time >= this.nextCue;
    const before = this.side;
    const advanced = this.stage !== g.stage;
    this.stage = g.stage;
    if (advanced) this.closingSeen = false;
    this.side = push(g, advanced ? 0 : before);
    const previous = this.motif;
    this.motif = phrase(g, this.side);
    const close = closing(g);
    const firstClose = close && !this.closingSeen;
    if (close) this.closingSeen = true;
    let cue = null;
    const docked =
      g.escort && this.deliveries !== g.tickets.blue + g.tickets.red;
    if (docked) {
      // A delivery is a one-time swing, not a cue on every change of
      // possession. A 1-1 split opens the decider rather than a setback.
      this.deliveries = g.tickets.blue + g.tickets.red;
      if (available)
        cue = g.escort.sprint
          ? "crosscurrent"
          : g.tickets.blue > g.tickets.red
            ? "surge"
            : "setback";
      this.pushScored = false;
    } else if (advanced || (before && this.side !== before)) {
      // Sector lost by defenders, or the attacker's progress erased.
      // A successful push already ends on a downbeat: don't double it.
      if (available || this.pushScored) {
        if (advanced ? g.attack < 0 : before > 0) cue = "setback";
        else if (!advanced || !this.pushScored) cue = "relief";
      }
      this.pushScored = false;
    } else if (available && ((this.motif && !previous) || firstClose)) {
      cue = this.motif || scoreCue(g);
      this.pushScored = !!this.side;
    }
    if (cue) this.nextCue = g.time + 27;
    return cue || (fresh ? "silence" : null);
  }
}

export class Score {
  constructor() {
    this.director = new CueDirector();
    this.level = 0;
    this.status = "locked";
    this.cue = "silence";
    this.voice = null;
    this.pending = null;
  }

  connect(ctx, master) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.level;
    this.out.connect(master);
    this.prepare();
  }

  async prepare() {
    if (!this.ctx || !this.level || this.status !== "locked") return;
    this.status = "loading";
    try {
      const files = [...new Set(Object.values(cues).map((c) => c.file))];
      this.tracks = new Map(
        await Promise.all(
          files.map(async (file) => {
            const url = new URL(
              "../assets/music/" + file + ".ogg?rev=" + BUILD,
              import.meta.url,
            );
            const response = await fetch(url);
            if (!response.ok) throw new Error(file + " " + response.status);
            return [
              file,
              await this.ctx.decodeAudioData(await response.arrayBuffer()),
            ];
          }),
        ),
      );
      this.status = "ready";
      const job = this.pending;
      this.pending = null;
      if (job && this.ctx.currentTime < job.expires) this.play(job.name);
    } catch (e) {
      this.pending = null;
      this.status = "failed";
      console.warn("Northbound", e);
    }
  }

  volume(v) {
    this.level = clamp(v, 0, 1);
    if (!this.level) this.stop();
    if (!this.out) return;
    this.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.045);
    this.prepare();
  }

  // Explicit title-screen audition. Merely unlocking audio must be silent.
  start() {
    if (this.director.phase !== "menu") return;
    if (this.status === "failed") this.status = "locked";
    this.play("preview");
  }

  stop() {
    this.pending = null;
    if (!this.voice) return;
    const { source, bus } = this.voice;
    const now = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(0, now, 0.037);
    source.stop(now + 0.21);
    this.voice = null;
    this.status = "ready";
    this.cue = "silence";
  }

  play(name) {
    this.stop();
    if (!this.level || !this.ctx || name === "silence") return;
    const now = this.ctx.currentTime;
    if (!this.tracks) {
      // A late download must not replay a missed in-game event.
      this.pending = { name, expires: name === "preview" ? Infinity : now + 1 };
      this.prepare();
      return;
    }
    const { file, offset = 0 } = cues[name];
    const source = this.ctx.createBufferSource();
    const bus = this.ctx.createGain();
    source.buffer = this.tracks.get(file);
    source.connect(bus);
    bus.connect(this.out);
    source.onended = () => {
      source.disconnect();
      bus.disconnect();
      // When a reversal cuts off a phrase the outgoing source ends later.
      if (this.voice?.source !== source) return;
      this.voice = null;
      this.cue = "silence";
      this.status = "ready";
    };
    const start = now + 0.018;
    if (offset) {
      bus.gain.setValueAtTime(0, start);
      bus.gain.linearRampToValueAtTime(1, start + 0.043);
    }
    source.start(start, offset);
    this.voice = { source, bus, start };
    this.cue = name;
    this.status = "playing";
  }

  follow(g) {
    if (g.paused) return;
    const name = this.director.next(g);
    if (name) this.play(name);
  }

  get state() {
    return {
      cue: this.cue,
      level: this.level,
      status: this.status,
      position: this.voice
        ? Math.round(
            Math.max(0, this.ctx.currentTime - this.voice.start) * 10,
          ) / 10
        : 0,
    };
  }
}

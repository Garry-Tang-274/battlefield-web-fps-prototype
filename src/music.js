import { BUILD } from "./config.js?rev=20261229-r3";
import { SPRINT_METRES } from "./escort.js?rev=20261229-r3";
import { clamp, distance } from "./core.js?rev=20261229-r3";
import { home, teamKey, HOLD_SECONDS, LINES } from "./modes.js?rev=20261229-r3";

// Northbound is a set of one-shot phrases. Outside a cue there is no
// running music source, not even a silent loop.
const beat = 60 / 128;
const lastBars = 8 * beat;
const cues = {
  preview: { file: "beacon" },
  rise: { file: "beacon" },
  danger: { file: "soundings" },
  surge: { file: "beacon", offset: lastBars },
  alarm: { file: "soundings", offset: lastBars },
  crosscurrent: { file: "crosscurrent" },
  undertow: { file: "undertow", optional: true },
  relief: { file: "beacon", offset: lastBars },
  setback: { file: "wake" },
  arrival: { file: "arrival" },
  adrift: { file: "adrift" },
};
const files = [
  ...new Set(
    Object.values(cues)
      .filter((c) => !c.optional)
      .map((c) => c.file),
  ),
];

// The first hit in every render follows the same 75 ms pickup. Lock to
// the outgoing beat, taking the offbeat if a whole beat would feel late.
// Only the new audio source waits; the match and its UI never wait on us.
function handoff(start, now) {
  const earliest = now + 0.018;
  // If a result overtakes a not-yet-audible reversal, reuse its entrance.
  if (start >= now) return Math.max(start, earliest);
  const next = start + Math.ceil((earliest - start) / beat) * beat;
  return next - earliest > 0.29 ? next - beat / 2 : next;
}

// Return the side making a consequential push. Hysteresis on the compact
// map and the courier keeps a bobble at the threshold from sounding a loss.
function push(g, previous) {
  if (g.broadside) {
    // Count a volley, not just the nearest mast. Launching a missile
    // transfers its point to flight; impact transfers it to the score.
    // Neither transition means the attackers have lost their foothold.
    let { blue, red } = g.tickets;
    if (Math.max(blue, red) >= g.goal) return previous;
    for (const q of g.broadside.lanes) {
      if (
        q.phase !== "flight" &&
        !(q.phase === "link" && q.left <= lastBars + 0.09)
      )
        continue;
      if (q.side === 1) blue++;
      else if (q.side === -1) red++;
    }
    // Keep the current phrase when both broadsides can still sink a ship.
    if (blue >= g.goal && red >= g.goal) return previous || -1;
    return blue >= g.goal ? 1 : red >= g.goal ? -1 : 0;
  }
  if (g.mode === "breakthrough" && g.blackout) {
    // A single active panel need not be enough to break the line.
    // Only a real breach countdown that survives its first six seconds
    // can earn a reversal. Never read the ordinary capture bar here.
    const { armed, critical } = g.blackout;
    return armed > 0 && critical != null && critical <= 12 ? g.attack : 0;
  }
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
// that its downbeat resolves just before the hold or countdown finishes.
function phrase(g, side) {
  if (!side) return null;
  if (g.broadside) return side > 0 ? "undertow" : "danger";
  if (g.front || g.blackout) {
    const left = g.blackout ? g.blackout.critical : HOLD_SECONDS - g.front.hold;
    if (g.stage === 0) {
      if (left > 5.4) return null;
      return side > 0 ? "surge" : "alarm";
    }
    if (g.stage === 1) return left <= 7.15 ? "crosscurrent" : null;
    if (g.blackout && left > 9.15) return null;
  }
  return side > 0 ? "rise" : "danger";
}

function closing(g) {
  // Last Light opens in overtime. Save the cue for the final phrase.
  if (g.blackout?.lastLight) return false;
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
    this.live = new Set();
    this.pending = null;
    this.loading = new Set();
    this.tracks = new Map();
  }

  connect(ctx, master) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.level;
    this.out.connect(master);
    this.prepare();
  }

  prepare() {
    if (!this.ctx || !this.level || this.status !== "locked") return;
    return Promise.all(files.map((file) => this.load(file)));
  }

  // The preview can start while the other five files are still in flight.
  // A missed file leaves the others playable; retry that file only when a
  // *new* relevant event arrives. Never play a stale download on the field.
  async load(file) {
    if (this.loading.has(file) || this.tracks.has(file)) return;
    this.loading.add(file);
    if (file === cues.preview.file && !this.voice) this.status = "loading";
    try {
      const url = new URL(
        "../assets/music/" + file + ".ogg?rev=" + BUILD,
        import.meta.url,
      );
      const response = await fetch(url);
      if (!response.ok) throw new Error(file + " " + response.status);
      this.tracks.set(
        file,
        await this.ctx.decodeAudioData(await response.arrayBuffer()),
      );
    } catch (e) {
      console.warn("Northbound", e);
    }
    this.loading.delete(file);
    if (!this.voice && file === cues.preview.file)
      this.status = this.previewStatus();
    const job = this.pending;
    if (!job || cues[job.name].file !== file) return;
    this.pending = null;
    if (this.tracks.has(file) && this.ctx.currentTime < job.expires)
      this.play(job.name, job.finale);
  }

  previewStatus() {
    const { file } = cues.preview;
    return this.loading.has(file)
      ? "loading"
      : this.tracks.has(file)
        ? "ready"
        : "failed";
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
    this.play("preview");
  }

  // Keep a short, fading tail across the incoming attack. Explicit
  // stop, mute, or redeployment must also retire any outgoing tails and
  // preempt a cue scheduled for a beat that the player hasn't heard yet.
  retire(voice, join) {
    const now = this.ctx.currentTime;
    const snap =
      !this.level ||
      (!join && this.ctx.state === "suspended") ||
      voice.start >= now;
    const end = snap ? now : join ? join + 0.478 : now + 0.065;
    if (voice.stopAt <= end) return;
    voice.stopAt = end;
    const gain = voice.bus.gain;
    gain.cancelScheduledValues(snap || !join ? now : join);
    if (snap) gain.setValueAtTime(0, now);
    else if (join) {
      gain.setTargetAtTime(0.124, join, 0.033);
      gain.setTargetAtTime(0, join + 0.093, 0.069);
    } else gain.setTargetAtTime(0, now, 0.011);
    for (const source of voice.parts) source.stop(end);
  }

  stop() {
    this.pending = null;
    for (const voice of this.live) this.retire(voice);
    if (!this.voice) return;
    this.voice = null;
    this.status = this.previewStatus();
    this.cue = "silence";
  }

  layer(voice, track, offset, channel = voice.bus) {
    const source = this.ctx.createBufferSource();
    source.buffer = track;
    source.connect(channel);
    voice.parts.add(source);
    source.onended = () => {
      source.disconnect();
      if (channel !== voice.bus) channel.disconnect();
      voice.parts.delete(source);
      if (voice.parts.size) return;
      voice.bus.disconnect();
      this.live.delete(voice);
      // The counterline outlasts either theme. Its final note owns the
      // release, but an old release never silences a more recent cue.
      if (this.voice !== voice) return;
      this.voice = null;
      this.cue = "silence";
      this.status = this.previewStatus();
    };
    source.start(voice.start, offset);
    return source;
  }

  play(name, finale = false) {
    if (!this.level || !this.ctx || name === "silence") return this.stop();
    const now = this.ctx.currentTime;
    const { file, offset = 0 } = cues[name];
    if (!this.tracks.has(file)) {
      // A late download must not replay a missed in-game event.
      this.stop();
      this.pending = {
        name,
        finale,
        expires: name === "preview" ? Infinity : now + 1,
      };
      this.load(file);
      return;
    }
    this.pending = null;
    const join = this.voice && this.cue !== "preview" && name !== "preview";
    const start = join ? handoff(this.voice.start, now) : now + 0.018;
    if (this.voice) this.retire(this.voice, join ? start : null);
    const bus = this.ctx.createGain();
    bus.connect(this.out);
    const voice = { bus, start, parts: new Set() };
    this.live.add(voice);
    if (offset) {
      bus.gain.setValueAtTime(0, start);
      bus.gain.linearRampToValueAtTime(1, start + 0.043);
    }
    voice.source = this.layer(voice, this.tracks.get(file), offset);
    if (finale && this.tracks.has("crest")) {
      // The open fifth under the final three beats works with either
      // ending. Let it come forward as the four-bar theme drops away.
      bus.gain.value = 0.923;
      const accent = this.ctx.createGain();
      accent.connect(bus);
      accent.gain.setValueAtTime(0.55, start);
      accent.gain.setValueAtTime(0.55, start + 16 * beat + 0.12);
      accent.gain.linearRampToValueAtTime(0.9, start + 17.55 * beat);
      this.layer(voice, this.tracks.get("crest"), 0, accent);
    }
    this.voice = voice;
    this.cue = name;
    this.status = "playing";
  }

  follow(g) {
    if (g.paused) return;
    const name = this.director.next(g);
    const lastLine =
      g.phase === "active" &&
      g.mode === "breakthrough" &&
      (g.front
        ? g.stage === LINES - 1
        : g.blackout && g.stage === g.world.points.length - 1);
    const finale =
      lastLine &&
      this.director.motif === name &&
      (name === "rise" || name === "danger");
    // Six independent cues at unlock. Fetch the optional stem only on
    // reaching the last line. Never splice in a late or missing layer.
    if (
      lastLine &&
      this.ctx &&
      this.level &&
      (g.stats !== this.stemRound || finale)
    ) {
      this.stemRound = g.stats;
      this.load("crest");
    }
    // Warm the sea phrase only for this mode. If its download misses the
    // launch window, keep the rally theme in time without a late splice.
    if (
      g.phase === "active" &&
      g.broadside &&
      this.ctx &&
      this.level &&
      (g.stats !== this.seaRound || name === "undertow")
    ) {
      this.seaRound = g.stats;
      this.load("undertow");
    }
    if (name)
      this.play(
        name === "undertow" && !this.tracks.has("undertow") ? "rise" : name,
        finale,
      );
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

import { BUILD } from "./config.js?rev=20261220-r1";

// Start and length (ms) in the single radio reel. Higher priorities can
// break in; the final number is the repeat interval for that report (s).
// A warning or hands-on rescue may interrupt a routine report (1), but
// never the last reserves (2), a terminal alert or a change of front.
const squad = {
  grenade: [28240, 800, 1.5, 6],
  reviving: [29140, 1100, 1.5, 12],
  thanks: [30340, 760, 0, 18],
  follow: [31200, 860, 0, 14],
  hold: [32160, 940, 0, 14],
  rally: [33200, 1360, 0, 14],
  cover: [34660, 1060, 0, 14],
  lock: [35820, 1080, 1.5, 24],
  inbound: [37000, 1320, 0, 28],
};
export const isSquadCall = (id) => Object.hasOwn(squad, id);

const calls = {
  drop: [0, 2100, 3, 18],
  defend: [2200, 1860, 3, 10],
  linked: [4160, 1800, 3, 10],
  cleared: [6060, 1240, 3, 10],
  advance: [7400, 1920, 4, 9],
  retreat: [9420, 2300, 4, 9],
  smoke: [11820, 1600, 1, 18],
  supply: [13520, 1020, 1, 22],
  low: [14640, 1460, 2, 60],
  victory: [16200, 1260, 6, 60],
  defeat: [17560, 1640, 6, 60],
  overtime: [19300, 1760, 5, 40],
  secure: [21160, 1240, 1, 15],
  lost: [22500, 1180, 1, 15],
  sprint: [23780, 2200, 3, 24],
  extract: [26080, 2060, 3, 18],
  ...squad,
};

// This channel is intentionally separate from positional effects, the
// short equipment pips and the score. It never queues a spoken report.
export class Dispatch {
  constructor() {
    this.enabled = false;
    this.cooldowns = new Map();
    this.next = 0;
    this.replyAt = 0;
    this.retry = 0;
    this.current = null;
  }

  connect(ctx, master, bed) {
    this.ctx = ctx;
    this.bed = bed;
    this.out = ctx.createGain();
    this.out.gain.value = 1.24;
    this.out.connect(master);
    this.prepare();
  }

  enable(value) {
    this.enabled = value;
    if (value) this.prepare();
    else this.stop();
  }

  async prepare() {
    if (
      !this.enabled ||
      !this.ctx ||
      this.buffer ||
      this.loading ||
      this.ctx.currentTime < this.retry
    )
      return;
    this.loading = true;
    try {
      const url = new URL(
        "../assets/radio/dispatch.ogg?rev=" + BUILD,
        import.meta.url,
      );
      const response = await fetch(url);
      if (!response.ok) throw new Error("HTTP " + response.status);
      const bytes = await response.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(bytes);
      if (
        Object.values(calls).some(
          ([start, ms]) => start + ms > decoded.duration * 1000,
        )
      )
        throw new Error("Truncated radio reel");
      this.buffer = decoded;
    } catch (error) {
      this.retry = this.ctx.currentTime + 8;
      console.warn("Dispatch", error);
    } finally {
      this.loading = false;
    }
  }

  play(id) {
    if (
      !this.enabled ||
      this.ctx?.state !== "running" ||
      !Object.hasOwn(calls, id)
    )
      return false;
    if (!this.buffer) {
      this.prepare();
      return false;
    }
    const [start, ms, priority, interval] = calls[id];
    const now = this.ctx.currentTime;
    if (
      now < (this.cooldowns.get(id) ?? 0) ||
      (priority === 0 && now < this.replyAt) ||
      (now < this.next && priority <= this.priority)
    )
      return false;
    if (this.current) this.stop();
    const end = now + ms / 1000;
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.connect(this.out);
    source.onended = () => {
      source.disconnect();
      if (this.current?.source === source) this.current = null;
    };
    source.start(now, start / 1000, ms / 1000);
    this.current = { id, source, end };
    this.cooldowns.set(id, now + interval);
    // Cycling orders should not cycle through all the voice lines.
    if (priority === 0) this.replyAt = now + 7;
    this.priority = priority;
    this.next = end + (isSquadCall(id) ? 0 : priority === 1 ? 3 : 1);
    // Squad voices are mixed separately on the reel. Keep more of the
    // surroundings under quiet replies than under a grenade warning.
    const duck = id === "grenade" ? 0.78 : isSquadCall(id) ? 0.89 : 0.82;
    this.bed.cancelScheduledValues(now);
    this.bed.setTargetAtTime(duck, now, 0.014);
    this.bed.setTargetAtTime(1, end - 0.075, 0.074);
    return true;
  }

  get state() {
    if (!this.current || this.ctx.state !== "running") return null;
    const { id, end } = this.current;
    const remaining = end - this.ctx.currentTime;
    return remaining > 0 ? { id, remaining } : null;
  }

  stop() {
    if (!this.current) return;
    const now = this.ctx.currentTime;
    this.current.source.stop(now);
    this.current = null;
    this.bed.cancelScheduledValues(now);
    this.bed.setValueAtTime(1, now);
  }

  leaveSquad() {
    if (!isSquadCall(this.current?.id)) return;
    this.stop();
    this.next = 0;
  }

  reset() {
    this.stop();
    this.cooldowns.clear();
    this.next = 0;
    this.replyAt = 0;
  }
}

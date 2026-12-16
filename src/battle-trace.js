// Tactical debrief, not a video. Own only numbers and display strings: no
// references back to actors, WebGL objects, saved settings or the live match.
import { activePoint, home, isRange } from "./modes.js?rev=20261216-r8";
import { clamp } from "./core.js?rev=20261216-r8";

const PERIOD = 0.5;
const STRIDE = 3;
export function beginTrace(g) {
  if (isRange(g.mode)) return null;
  const tape = new BattleTrace(g);
  tape.mark(g.time, "部署出击 / DEPLOY", g.player);
  tape.sample(g);
  return tape;
}

// Binary search also handles extra frames taken at the exact time of events.
export function beforeTime(list, time) {
  let low = 0,
    high = list.length;
  while (low < high) {
    const mid = (high + low) >> 1;
    if (list[mid].time <= time) low = mid + 1;
    else high = mid;
  }
  return low - 1;
}

class BattleTrace {
  constructor(g) {
    this.mode = g.mode;
    this.size = g.teamSize;
    this.attack = g.attack;
    this.map = g.world.map.name + " / " + g.world.map.en;
    this.frames = [];
    this.events = [];
    this.next = 0;
    this.bases = g.salvage
      ? g.salvage.depots.map(({ x, z, team }) => ({ x, z, team }))
      : g.signal
        ? [1, -1].map((team) => ({ ...home(team), team }))
        : [];
  }

  mark(time, label, at, team = 1, detail = "", from = null) {
    const personal = from && { x: from.x, z: from.z };
    this.events.push({
      time,
      label,
      team,
      detail,
      personal,
      x: at?.x,
      z: at?.z,
    });
    this.next = time;
  }

  objective(g, event) {
    if (event.type === "advance")
      this.mark(
        g.time,
        "防线突破 / LINE TAKEN",
        event.point,
        g.attack,
        g.stage + " / 3",
      );
    if (event.type === "overtime")
      this.mark(g.time, "加时 / OVERTIME", null, 0);
    if (event.type === "deposit")
      this.mark(g.time, "黑匣入库 / BANKED", g.player, 1, "×" + event.count);
    if (event.type === "pickup")
      this.mark(g.time, "拾取信标 / PICKUP", g.signal, event.team);
    if (event.type === "capture" || event.type === "dock") this.next = g.time;
  }

  sample(g) {
    if (g.time < this.next - 1e-6) return;
    const prev = this.frames.at(-1);
    const { player: p, world: w, stats: s, time, mode, tickets } = g;
    const positions = new Int16Array(
      (1 + g.bots.length + w.fleet.length) * STRIDE,
    );
    // Decimetres cover the entire map. The sign carries allegiance, magnitude
    // distinguishes foot, vehicle, aircraft and cargo courier. Zero is absent.
    function put(slot, actor, type) {
      const i = slot * STRIDE;
      positions[i] = Math.round(actor.x * 10);
      positions[i + 1] = Math.round(actor.z * 10);
      positions[i + 2] = type;
    }
    put(
      0,
      p,
      p.dead ? 0 : p.ride ? (p.ride.chassis.air ? 3 : 2) : p.haul ? 4 : 1,
    );
    g.bots.forEach((u, i) => {
      if ((u.alive || u.insertion) && !u.passenger)
        put(i + 1, u, u.team * (u.haul ? 4 : 1));
    });
    w.fleet.forEach((v, i) => {
      if (v.enabled && !v.destroyed && v.ai)
        put(g.bots.length + i + 1, v, v.team * (v.chassis.air ? 3 : 2));
    });
    const flags = (
      g.escort?.lanes ?? w.points.filter((q) => activePoint(g, q))
    ).map(({ x, z, id, owner, locked, contested, span, relay }) => ({
      x,
      z,
      id,
      owner,
      locked,
      contested,
      span,
      relay:
        relay && !locked ? { x: relay.x, z: relay.z, team: relay.team } : null,
    }));
    const frame = {
      time,
      positions,
      flags,
      blue: Math.ceil(tickets.blue),
      red: Math.ceil(tickets.red),
      kills: s.kills,
      deaths: s.deaths,
      score: s.score,
      stage: g.stage,
      sprint: g.escort?.sprint && { ...g.escort.sprint },
      signal:
        g.signal && !g.signal.delay
          ? { x: g.signal.x, z: g.signal.z, team: g.signal.side }
          : null,
      cases: g.salvage?.items.map(({ x, z }) => ({ x, z })),
      kit: g.field.station && { x: g.field.station.x, z: g.field.station.z },
      gates: w.gates.map(({ x, z, progress }) => ({ x, z, progress })),
    };
    if (prev && prev.time !== time) {
      for (const q of flags) {
        const old = prev.flags.find((a) => a.id === q.id);
        if (!old) continue;
        if (q.locked && !old.locked)
          this.mark(time, "航标送达 / DOCKED", q, q.locked, q.id);
        if (!g.escort && q.owner && q.owner !== old.owner)
          this.mark(time, "控制据点 / SECURED", q, q.owner, q.id);
      }
      if (frame.sprint && !prev.sprint)
        this.mark(time, "决胜航标 / SPRINT", null, 0);
      for (const side of ["blue", "red"]) {
        const team = side === "blue" ? 1 : -1;
        if (mode === "signal" && frame[side] > prev[side])
          this.mark(time, "信标送达 / UPLINK", home(team), team);
        if (mode === "skirmish" || mode === "salvage") {
          const step = Math.floor((4 * frame[side]) / g.goal);
          if (step > Math.floor((4 * prev[side]) / g.goal) && step < 4)
            this.mark(
              time,
              mode === "skirmish"
                ? "团队击倒 / TEAM KILLS"
                : "团队入库 / RECOVERED",
              null,
              team,
              frame[side] + " / " + g.goal,
            );
        }
      }
    }
    if (prev?.time === time) this.frames.pop();
    this.frames.push(frame);
    this.next = time + PERIOD;
  }

  finish(g) {
    this.next = g.time;
    this.sample(g);
    const net = g.outcome.net;
    this.mark(
      g.time,
      g.outcome.reason,
      null,
      g.outcome.winner,
      net != null ? net.toFixed(1) + " m" : "",
    );
    this.duration = g.time;
  }
}

// Interpolate motion only. Never tween across respawns, vehicle changes,
// transfers or discontinuities in position.
export function readTrace(tape, time) {
  const frames = tape.frames;
  const index = Math.max(0, beforeTime(frames, time));
  const frame = frames[index],
    next = frames[index + 1] ?? frame;
  const delta = next.time - frame.time;
  const mix = delta > 0 ? clamp((time - frame.time) / delta, 0, 1) : 0;
  const positions = [];
  const a = frame.positions,
    b = next.positions;
  for (let i = 0; i < a.length; i += STRIDE) {
    const type = a[i + 2];
    if (i && !type) continue;
    const dx = b[i] - a[i],
      dz = b[i + 1] - a[i + 1];
    const weight =
      type &&
      type === b[i + 2] &&
      dx * dx + dz * dz <
        (15 + delta * (Math.abs(type) === 3 ? 1500 : 510)) ** 2
        ? mix
        : 0;
    positions.push({
      x: (a[i] + dx * weight) / 10,
      z: (a[i + 1] + dz * weight) / 10,
      type,
    });
  }
  return { frame, positions, index };
}

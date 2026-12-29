// Tactical debrief, not a video. Own only numbers and display strings: no
// references back to actors, WebGL objects, saved settings or the live match.
import { activePoint, home, isRange, LINES } from "./modes.js?rev=20261229-r4";
import { CLEAR_SECONDS } from "./blackout.js?rev=20261229-r4";
import {
  DELIVERY_BONUS,
  RELAY_BONUS,
  inbound,
  UPLINK_TIME,
} from "./signal-run.js?rev=20261229-r4";
import { LOOKBACK } from "./reentry.js?rev=20261229-r4";
import { clamp } from "./core.js?rev=20261229-r4";

const PERIOD = 0.5;
const STRIDE = 3;
export function beginTrace(g) {
  if (isRange(g.mode)) return null;
  const tape = new BattleTrace(g);
  tape.mark(g.time, "部署出击 / DEPLOY", g.player, 1, "", null, "deploy");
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

// One stable view for the whole exchange. Include movement before the
// opening hit so the map does not pan away from the player during a sprint.
export function exchangeView(tape, exchange, span) {
  const { start, end, hits } = exchange;
  let x0 = Infinity,
    z0 = Infinity,
    x1 = -Infinity,
    z1 = -Infinity;
  const include = (x, z) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  };
  for (const hit of hits) {
    include(hit.x, hit.z);
    if (hit.from) include(hit.from.x, hit.from.z);
  }
  for (
    let i = Math.max(0, beforeTime(tape.frames, start));
    i < tape.frames.length;
    i++
  ) {
    const { time, positions } = tape.frames[i];
    if (time > end) break;
    if (positions[2]) include(positions[0] / 10, positions[1] / 10);
  }
  const reach = clamp(0.62 * Math.max(x1 - x0, z1 - z0) + 5, 20, span);
  return {
    x: clamp((x0 + x1) / 2, reach - span, span - reach),
    z: clamp((z0 + z1) / 2, reach - span, span - reach),
    reach,
  };
}

// Pick different chapters rather than three notices from the same burst.
// Keep indices: a score, a kill and a win can have identical timestamps.
export function featuredMoments(events) {
  const order = [
    "objective",
    "fight",
    "armor",
    "rescue",
    "support",
    "advance",
    "turn",
    "down",
    "post",
    "deploy",
  ];
  const chosen = [];
  const sorted = events
    .map((_, i) => i)
    .filter((i) => events[i].cue)
    .sort(
      (a, b) =>
        order.indexOf(events[a].cue) - order.indexOf(events[b].cue) ||
        events[b].grade - events[a].grade ||
        b - a,
    );
  for (const distinct of [true, false]) {
    for (const i of sorted) {
      if (chosen.length === 3) break;
      const e = events[i];
      if (
        chosen.some(
          (j) =>
            Math.abs(e.time - events[j].time) < 3 ||
            (distinct && events[j].cue === e.cue),
        )
      )
        continue;
      if (e.cue === "deploy" && chosen.length) continue;
      chosen.push(i);
    }
  }
  return chosen.sort((a, b) => a - b);
}

class BattleTrace {
  constructor(g) {
    this.mode = g.mode;
    this.size = g.teamSize;
    this.attack = g.attack;
    this.lines = g.front ? LINES : g.world.points.length;
    this.blackout = !!g.blackout;
    this.lastLight = !!g.blackout?.lastLight;
    this.repairs = [];
    this.impacts = [];
    // The aerial photo is low-resolution when zoomed to street level.
    // Freeze the collision footprints once. A breach changes a timestamp
    // rather than copying the whole map into every frame.
    const footprint = ({ minX, minZ, maxX, maxZ }) => ({
      x: minX,
      z: minZ,
      w: maxX - minX,
      d: maxZ - minZ,
    });
    this.walls = (g.world.staticMap ?? [])
      .filter((b) => !b.shutter && b.minY <= 0 && b.maxY >= 0.55 && !b.disabled)
      .map((b) => ({ ...footprint(b), tall: b.maxY > 2.25 }));
    this.cover = [...(g.world.barricades ?? []), ...(g.world.crates ?? [])].map(
      ({ collider, kind }) => ({
        ...footprint(collider),
        seal: kind === "seal",
        until: collider.disabled ? 0 : Infinity,
      }),
    );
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

  openCover(g, wall) {
    const { barricades, crates } = g.world;
    const index = wall.crate
      ? barricades.length + crates.indexOf(wall.crate)
      : barricades.indexOf(wall.barricade);
    this.cover[index].until = g.time;
  }

  mark(
    time,
    label,
    at,
    team = 1,
    detail = "",
    from = null,
    cue = "",
    grade = 0,
  ) {
    const personal = from && { x: from.x, z: from.z };
    this.events.push({
      time,
      label,
      team,
      detail,
      personal,
      cue,
      grade,
      x: at?.x,
      z: at?.z,
    });
    this.next = time;
  }

  // The live death report keeps coarse bearings. Only the post-match
  // tape keeps exact endpoints, and never a reference to the firer.
  impact(g, origin, through) {
    const p = g.player;
    const loss = p.incoming.at(-1);
    const hits = this.impacts;
    while (hits.length && g.time - hits[0].time > LOOKBACK) hits.shift();
    hits.push({
      ...loss,
      health: p.health,
      through,
      x: p.x,
      z: p.z,
      from: loss.arc == null ? null : { x: origin.x, z: origin.z },
    });
    this.next = g.time;
  }

  down(g) {
    const p = g.player;
    this.mark(
      g.time,
      "阵亡 / DOWN",
      p,
      -1,
      p.incoming.at(-1).bearing ?? "",
      null,
      "down",
    );
    const event = this.events.at(-1);
    event.exchange = {
      start: Math.max(p.lifeStart, g.time - LOOKBACK),
      end: g.time,
      hits: this.impacts,
    };
    this.impacts = [];
  }

  objective(g, event) {
    if (event.type === "advance")
      this.mark(
        g.time,
        "防线突破 / LINE TAKEN",
        event.point,
        g.attack,
        g.stage + " / " + this.lines,
        null,
        "advance",
      );
    if (event.type === "overtime")
      this.mark(g.time, "加时 / OVERTIME", null, 0, "", null, "turn");
    if (event.type === "pickup")
      this.mark(
        g.time,
        "拾取信标 / PICKUP",
        g.signal,
        event.team,
        "",
        null,
        g.signal.carrier === g.player ? "support" : "",
      );
    if (event.type === "drop")
      this.mark(g.time, "信标掉落 / DROPPED", g.signal, 0);
    if (event.type === "return")
      this.mark(g.time, "信标归中 / RESET", g.signal, 0);
    if (["capture", "dock", "delivery", "deposit"].includes(event.type))
      this.next = g.time;
  }

  // The dial is public to both sides. Catch hand-offs even within one
  // sampling interval; never copy the technician's position into an event.
  followRepair(g) {
    const t = g.world.points.at(-1).panel;
    if (this.worker !== t.worker) {
      if (this.work > 0) {
        this.repairs.push(
          t.state === "online"
            ? { end: g.time, work: 1 }
            : { end: this.heldAt, work: this.work },
        );
      }
      if (this.work > 0 && t.state === "armed") {
        const hit = g.stats.interrupts > this.stops;
        const mine = this.worker === "player";
        this.mark(
          g.time,
          hit
            ? "打断修复 / REPAIR STOPPED"
            : mine
              ? "你的抢修中断 / HOLD LOST"
              : "抢修中断 / RESET",
          t,
          g.attack,
          this.work < 0.01 ? "<1%" : Math.floor(this.work * 100 + 1e-7) + "%",
          null,
          hit ? "objective" : mine ? "down" : "turn",
          this.work,
        );
      }
      this.next = g.time;
    }
    this.heldAt = g.time;
    this.worker = t.worker;
    this.work = t.work;
    this.stops = g.stats.interrupts;
  }

  sample(g) {
    if (this.lastLight) this.followRepair(g);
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
    const finished = mode === "breakthrough" && g.stage === this.lines;
    const flags = (
      g.escort?.lanes ??
      w.points.filter((q, i) =>
        finished ? (g.front ? q.band : i) === g.stage - 1 : activePoint(g, q),
      )
    ).map(
      ({
        x,
        z,
        id,
        owner,
        locked,
        contested,
        span,
        relay,
        panel,
        present,
        radius,
      }) => ({
        x: panel?.x ?? x,
        z: panel?.z ?? z,
        state: panel?.state,
        left: panel?.left,
        work: panel?.work,
        id,
        owner,
        locked,
        present,
        radius,
        contested,
        span,
        relay:
          relay && !locked
            ? { x: relay.x, z: relay.z, team: relay.team }
            : null,
      }),
    );
    const frame = {
      time,
      positions,
      flags,
      blue: Math.ceil(tickets.blue),
      red: Math.ceil(tickets.red),
      kills: s.kills,
      deaths: s.deaths,
      deliveries: s.deliveries,
      relayAssists: s.relayAssists,
      captures: s.captures,
      score: s.score,
      stage: g.stage,
      smoke: g.smoke?.length
        ? g.smoke.map(({ x, z, radius, density }) => ({
            x,
            z,
            radius,
            density,
          }))
        : null,
      sprint: g.escort?.sprint && { ...g.escort.sprint },
      broadside: g.broadside && {
        line: g.broadside.line,
        lanes: g.broadside.lanes.map(
          ({ x, z, phase, id, lane, side, left }) => ({
            x,
            z,
            phase,
            id,
            lane,
            side,
            left,
          }),
        ),
      },
      signal:
        g.signal && !(g.outcome && inbound(g.signal))
          ? {
              x: g.signal.x,
              z: g.signal.z,
              team: g.signal.side,
              drop: inbound(g.signal) ? g.signal.delay : 0,
              jam: g.signal.reconnect > 0,
              work: g.signal.uplink / UPLINK_TIME,
            }
          : null,
      cases: g.salvage?.items.map(({ x, z }) => ({ x, z })),
      kit: g.field.station && { x: g.field.station.x, z: g.field.station.z },
      gates: w.gates.map(({ x, z, progress }) => ({ x, z, progress })),
    };
    if (prev && prev.time !== time) {
      // The last deposit or uplink can return a win, not a progress event.
      // Use credit from the resulting frame, including that last tick.
      const delivered = s.deliveries - prev.deliveries;
      if (mode === "salvage" && delivered > 0)
        this.mark(
          time,
          "黑匣入库 / BANKED",
          p,
          1,
          "×" + delivered,
          null,
          "objective",
          delivered,
        );
      if (
        mode === "breakthrough" &&
        !g.front &&
        !g.blackout &&
        s.captures > prev.captures
      ) {
        const q = w.points[g.stage - 1];
        this.mark(time, "占领据点 / CAPTURE", q, 1, q.id, null, "objective");
      }
      for (const q of flags) {
        const old = prev.flags.find((a) => a.id === q.id);
        if (!old) continue;
        if (q.locked && !old.locked)
          this.mark(
            time,
            "航标送达 / DOCKED",
            q,
            q.locked,
            q.id,
            null,
            q.locked === 1 && q.present ? "objective" : "turn",
          );
        if (!g.escort && !g.blackout && q.owner && q.owner !== old.owner)
          this.mark(
            time,
            "控制据点 / SECURED",
            q,
            q.owner,
            q.id,
            null,
            q.owner === 1 &&
              s.captures > prev.captures &&
              Math.hypot(p.x - q.x, p.z - q.z) < (q.radius ?? 8)
              ? "objective"
              : "post",
          );
      }
      if (frame.sprint && !prev.sprint)
        this.mark(time, "决胜航标 / SPRINT", null, 0, "", null, "turn");
      for (const side of ["blue", "red"]) {
        const team = side === "blue" ? 1 : -1;
        if (mode === "signal" && frame[side] > prev[side]) {
          const relay = team === 1 && s.relayAssists > prev.relayAssists;
          const personal = team === 1 && (delivered || relay);
          this.mark(
            time,
            relay ? "接力送达 / RELAY" : "信标送达 / UPLINK",
            home(team),
            team,
            personal ? "+" + (relay ? RELAY_BONUS : DELIVERY_BONUS) : "",
            null,
            personal ? "objective" : "turn",
            personal ? 1 : 0,
          );
        }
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
              null,
              "turn",
            );
        }
      }
    }
    if (prev?.time === time) this.frames.pop();
    this.frames.push(frame);
    this.next =
      time +
      (this.lastLight || frame.signal?.work || frame.signal?.jam
        ? 0.1
        : PERIOD);
  }

  finish(g) {
    this.next = g.time;
    this.sample(g);
    this.duration = g.time;
    // The terminal report is the finish in Last Light. Keep its coordinates,
    // not an adjacent duplicate with the same time and no location.
    if (this.lastLight && this.events.at(-1)?.time === g.time) return;
    const net = g.outcome.net;
    this.mark(
      g.time,
      g.outcome.reason,
      null,
      g.outcome.winner,
      net != null ? net.toFixed(1) + " m" : "",
    );
  }
}

// Shared by interpolation and the route overlay. In particular, don't
// draw a connecting line from a death to the next deployment.
export function continuous(a, b, i, delta) {
  const type = a[i + 2];
  if (!type || type !== b[i + 2]) return false;
  const dx = b[i] - a[i],
    dz = b[i + 1] - a[i + 1];
  return (
    dx * dx + dz * dz < (15 + delta * (Math.abs(type) === 3 ? 1500 : 510)) ** 2
  );
}

// Never tween across respawns, vehicle changes, transfers or teleports.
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
    const weight = continuous(a, b, i, delta) ? mix : 0;
    positions.push({
      x: (a[i] + dx * weight) / 10,
      z: (a[i + 1] + dz * weight) / 10,
      type,
    });
  }
  // Every hand-off, interruption and finish forces a frame. Between those
  // edges both clocks advance at known rates. Do not lerp a lost hold to 0.
  if (tape.lastLight && mix && frame.flags[0]?.state === "armed") {
    const t = frame.flags[0];
    const step = mix * delta;
    const dial = {
      ...t,
      left: Math.max(0, t.left - step),
      work: t.work ? Math.min(1, t.work + step / CLEAR_SECONDS) : 0,
    };
    return { frame: { ...frame, flags: [dial] }, positions, index };
  }
  return { frame, positions, index };
}

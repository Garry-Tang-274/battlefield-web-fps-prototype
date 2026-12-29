// Match-scale decisions. A four-member squad has a route, an assignment
// and a short-lived shared sighting; no world-wide target is broadcast.
import { clamp, distance } from "./core.js?rev=20261229-r4";
import { carries, home } from "./modes.js?rev=20261229-r4";
import { cutoff } from "./signal-run.js?rev=20261229-r4";
import { STRIP } from "./theatre.js?rev=20261229-r4";
import { escortPost, escortGoal } from "./escort.js?rev=20261229-r4";
import { salvageGoal } from "./salvage.js?rev=20261229-r4";
import {
  atRisk,
  leadCovers,
  secureGround,
  securityGoal,
} from "./consolidation.js?rev=20261229-r4";
import {
  planPanels,
  redirectOffline,
} from "./terminal-tactics.js?rev=20261229-r4";

import { lanePressure } from "./broadside-tactics.js?rev=20261229-r4";

const axes = [-1, 0, 1];
export const laneOf = (q) => (Math.abs(q.x) < 100 ? 0 : Math.sign(q.x));
export const linePoint = (g, lane, band = g.stage) =>
  g.world.points.find((q) => q.band === band && laneOf(q) === lane);
export function laneObjective(g) {
  if (g.broadside) return supportPost(g, g.axis);
  if (g.escort) return escortPost(g, g.axis);
  if (g.front) {
    const q = linePoint(g, g.axis);
    return g.blackout && q?.panel?.state === "off"
      ? (g.columns?.groups[0].post ?? q)
      : q;
  }
  return g.mode === "conquest" ? g.columns?.groups[0].post : null;
}

// The pilot's waypoint is independent of the squad's ground rally. Switching
// seats must not divert three infantry across the map or cancel their orders.
export function crewFocus(g) {
  const v = g.player.ride;
  if (!v?.crewSeat || v.holdPosition) return null;
  return v.orbit || laneObjective(g) || g.signal || null;
}
export function commandPoint(g) {
  const v = g.player.ride;
  return v?.crewSeat ? v.orbit : g.order?.kind === "follow" ? null : g.order;
}
const section = (g, lane, team) => {
  const strip = g.world.points.filter((q) => laneOf(q) === lane);
  if (team < 0) strip.reverse();
  return strip;
};
// A frame funds only a few new paths. Feeding that budget the roster
// (all blue, then all red) gives one side a head start at every drop.
// Pair the two files, alternating who goes first. Do not reorder the
// roster itself: orders, battle traces and incoming hits use its IDs.
export function relayTurns(bots) {
  const blue = bots.filter((b) => b.team === 1);
  const red = bots.filter((b) => b.team === -1);
  const turns = [];
  for (let i = 0; i < Math.max(blue.length, red.length); i++) {
    if (i % 2) turns.push(red[i], blue[i]);
    else turns.push(blue[i], red[i]);
  }
  return turns.filter(Boolean);
}

function split(g, team, reserves) {
  const order = [0, -1, 1, ...reserves];
  if (team === 1 && g.axis) {
    const i = order.indexOf(g.axis);
    [order[0], order[i]] = [order[i], order[0]];
  }
  const count = [0, 0, 0];
  return order.slice(0, g.teamSize / 4).map((lane, id) => ({
    id,
    team,
    lane,
    rank: count[lane + 1]++,
    contact: null,
    task: "advance",
    post: null,
    changed: 0,
  }));
}

export function formSquads(g, rng = Math.random) {
  g.columns = null;
  if (!g.bots.length) return;
  if (g.teamSize <= 6) {
    if (g.signal) g.signal.flank = rng() < 0.5 ? 1 : -1;
    return;
  }
  // With a moving objective, mirrored reserves virtually guarantee a trade
  // on the wings. Pick each side's rotation independently; every island
  // still gets a full squad before any receives its second or third.
  const rotation = () => {
    const first = Math.floor(rng() * 3);
    const next = rng() < 0.5 ? 1 : 2;
    return Array.from({ length: 5 }, (_, i) => axes[(first + i * next) % 3]);
  };
  const rotate = g.escort || g.broadside;
  const flank = rotate ? 0 : rng() < 0.5 ? -1 : 1;
  const reserve = (side) => (rotate ? rotation() : [side, 0, -side, 0, -side]);
  const blue = split(g, 1, reserve(flank)),
    red = split(g, -1, reserve(-flank));
  if (g.signal) {
    g.signal.flank = rng() < 0.5 ? 1 : -1;
    g.signal.westFirst = rng() < 0.5;
  }
  g.columns = {
    groups: [...blue, ...red],
    next: 0,
    stage: g.stage,
    shifts: 0,
    aidAt: 1,
    saves: 0,
    turn: 0,
    relief: null,
    forward: [],
  };
  for (const b of g.bots) {
    const n = b.role + (b.team === 1 ? 1 : 0);
    b.squad = Math.floor(n / 4);
    b.slot = n % 4;
    b.specialist = b.slot === 2;
    b.column = (b.team === 1 ? blue : red)[b.squad];
    b.lane = b.column.lane;
  }
  planColumns(g, true);
}

// A player changing lanes on redeployment changes the orders of the
// accompanying trio. Everybody already in the field must still walk there.
export function setAxis(g, lane) {
  g.axis = lane;
  if (!g.columns) return;
  const allies = g.columns.groups.filter((s) => s.team === 1);
  const leader = allies[0];
  if (leader.lane === lane) return;
  const swap = allies.find((s) => s.lane === lane);
  if (swap) {
    if (g.columns.relief?.squad === swap.id) g.columns.relief = null;
    swap.lane = leader.lane;
    swap.changed = g.time;
    swap.contact = null;
  }
  leader.lane = lane;
  leader.contact = null;
  leader.changed = g.time;
  planColumns(g, true);
}

export function mainPost(g, team, lane) {
  const strip = section(g, lane, team);
  return (
    strip.find((q) => q.owner !== team || atRisk(g, q)) ||
    strip[strip.length - 1]
  );
}
export function frontPost(g, team, lane) {
  // First raises take place on the deployment side of the objective. On
  // later lines the attacking post moves out from the previous district,
  // never beyond the column's actual progress.
  const stage = Math.min(2, g.stage),
    q = linePoint(g, lane, stage);
  const taking = team === g.attack;
  if (!taking || !stage)
    return {
      x: q.x,
      z: q.z + (taking ? 53 : -54),
    };
  const prior = linePoint(g, lane, stage - 1);
  const z = g.columns?.forward[lane + 1] ?? prior.z;
  const f = clamp((prior.z - z) / (prior.z - q.z), 0, 1);
  return { x: prior.x + (q.x - prior.x) * f, z };
}

export function openingPost(g, team, lane) {
  if (g.escort) {
    const q = escortPost(g, lane);
    return { x: q.x, z: q.z + team * 51 };
  }
  if (g.front) return frontPost(g, team, lane);
  if (g.mode === "signal") return { x: lane * 40, z: team * 72 };
  if (g.mode === "skirmish" || g.salvage || g.broadside)
    return { x: lane * STRIP, z: team * 56 };
  const q = mainPost(g, team, lane);
  const anchor = section(g, lane, team)
    .filter((p) => p.owner === team && !p.contested && (p.z - q.z) * team > 0)
    .pop();
  if (anchor) {
    // The halfway outpost is always on our side of the gap.
    const back = clamp(Math.abs(anchor.z - q.z) * 0.48, 49, 91);
    return { x: q.x * 0.62 + anchor.x * 0.38, z: q.z + team * back };
  }
  return { x: q.x, z: q.z + team * (q.owner === team ? 28 : 58) };
}

const spread = [0, -23, 24];
export function billet(g, b, initial) {
  if (g.signal && signalWing(b) && b.lane === g.signal.flank * b.team) {
    // Only two scouts stage here. The centre and the other flank still
    // deploy behind the receiver. Every new life uses the safety search.
    return {
      x: b.lane * (b.slot === 1 ? 45 : 52),
      z: b.team * (b.slot === 1 ? 19 : 13),
    };
  }
  const base = openingPost(g, b.team, b.lane),
    rank = b.column.rank;
  const step = b.slot - 1.5;
  const facing = g.front ? b.team * g.attack : b.team;
  const paused = initial && g.front && facing < 0;
  const shift = spread[rank] ?? (rank % 2 ? -32 : 32);
  let x = base.x + shift + step * 4.7;
  if (b.lane && !g.signal && !g.escort)
    x = b.lane * clamp(Math.abs(x), 176, 243);
  if (g.signal) {
    // The single spare in 16v16 starts one street inward. A fixed west
    // offset used to put one reserve on the centre road and the other
    // beyond the shops. In 32v32 the centre has two spare files.
    x =
      g.teamSize === 16
        ? base.x + (rank ? -b.lane * 12 : 0) + step * 5 * b.team
        : base.x + shift * 0.55 + step * 5;
  }
  // A defender needs time to return AND spend three seconds at the
  // cabinet. Retain the opening formation and the human deployment post.
  const repairWave = !initial && g.blackout && g.front && facing < 0;
  const depth = paused
    ? -26 + rank * 9
    : repairWave
      ? -18 + rank * 5
      : rank * 9 + (initial ? -5 : 1);
  const z = base.z + facing * (depth + (b.slot % 2 === 0 ? -4 : 3));
  return { x, z: clamp(z, -284, 284) };
}

// Reassign only the spare column, not the whole team. The change has a
// travel cost: a unit that switches islands has to use a real bridge.
function reinforce(g, groups) {
  const team = groups[0].team;
  const target = (lane) =>
    g.broadside
      ? supportPost(g, lane)
      : g.escort
        ? g.escort.lanes[lane + 1]
        : g.front
          ? linePoint(g, lane)
          : mainPost(g, team, lane);
  const load = axes.map((lane) => groups.filter((s) => s.lane === lane).length);
  const weight = axes.map((lane) => {
    const q = target(lane);
    if (g.broadside) return lanePressure(g, q, team) - load[lane + 1] * 0.87;
    const deficit = (q.red - q.blue) * team;
    if (g.escort) {
      if (q.locked) return -Infinity;
      // Commit a reserve when a drone is slipping away, not for a
      // one-frame dip in occupancy. A docked route is never a destination.
      const lost = -q.progress * team;
      return 3 * lost + clamp(deficit * 0.46, -1, 2) - load[lane + 1] * 0.65;
    }
    const threatened = g.front ? q.contested : atRisk(g, q);
    return (
      (q.owner === team ? (threatened ? 3 : 0) : 2.5) +
      clamp(deficit * 0.47, -1.6, 2.5) -
      load[lane + 1] * 1.05
    );
  });
  const dest = weight.indexOf(Math.max(...weight)) - 1;
  if (load[dest + 1] >= (g.teamSize === 16 ? 2 : 3)) return;
  let spare = null;
  for (const s of groups) {
    if (
      !s.rank ||
      s.id === 0 ||
      s.lane === dest ||
      load[s.lane + 1] < 2 ||
      g.time - s.changed <
        ((g.escort || g.broadside) && !s.changed ? 18 : 48) ||
      (g.broadside &&
        g.broadside.lanes.some(
          (q) =>
            q.carrier?.column === s ||
            (q.operator?.column === s && q.phase === "link"),
        )) ||
      (team === 1 && g.columns.relief?.squad === s.id)
    )
      continue;
    if (weight[dest + 1] - weight[s.lane + 1] < 2.35) continue;
    if (!spare || weight[s.lane + 1] < weight[spare.lane + 1]) spare = s;
  }
  if (spare) {
    spare.lane = dest;
    spare.changed = g.time;
    spare.contact = null;
    g.columns.shifts++;
  }
}

function chooseAssignment(g, s) {
  const { team, lane, rank } = s;
  if (team === 1 && g.columns.relief?.squad === s.id) {
    s.task = "relief";
    return g.columns.relief.post;
  }
  if (g.broadside || g.escort) {
    const q = g.broadside ? supportPost(g, lane) : escortPost(g, lane, rank);
    s.task = (g.broadside ? q.side : q.owner) === team ? "escort" : "intercept";
    return q;
  }
  if (g.salvage) {
    s.task = "recover";
    return null;
  }
  if (g.signal) {
    s.task = g.signal.side === team ? "escort" : "recover";
    return null;
  }
  if (g.mode === "skirmish") {
    s.task = s.contact ? "respond" : "patrol";
    return null;
  }
  if (g.front) {
    const q = linePoint(g, lane);
    const owns = q.owner === team;
    s.task = owns
      ? q.contested
        ? "hold"
        : rank === 1
          ? "screen"
          : "hold"
      : q.contested || rank !== 1
        ? "advance"
        : "sweep";
    return q;
  }
  const strip = section(g, lane, team);
  const post = mainPost(g, team, lane);
  let goal = post;
  if (
    rank > 0 &&
    post.owner === team &&
    atRisk(g, post) &&
    strip.indexOf(s.post) > strip.indexOf(post) &&
    s.post.owner !== team &&
    leadCovers(g, post)
  ) {
    // Keep an existing push, never start a new one during a raid.
    goal = s.post;
  } else if (rank && post.owner === team && !atRisk(g, post)) {
    // One group protects the last flag. Additional groups cross to
    // another island instead of all camping the same flag pole.
    const pool = g.world.points.filter((q) => q.owner !== team || atRisk(g, q));
    let cost = Infinity;
    for (const q of pool) {
      const d = distance(q, post) - (q.contested ? 56 : 0);
      if (d < cost) {
        cost = d;
        goal = q;
      }
    }
  } else if (rank > 0) {
    const home = strip.find(
      (q) => q.owner === team && (atRisk(g, q) || Math.abs(q.progress) < 0.9),
    );
    if (home) goal = home;
  }
  s.task = goal.owner === team ? "hold" : rank === 1 ? "sweep" : "advance";
  return goal;
}

export function planColumns(g, force = false) {
  const staff = g.columns;
  if (!staff || g.stage >= 3) {
    if (g.blackout) planPanels(g, force);
    return;
  }
  if (g.stage !== staff.stage) {
    staff.stage = g.stage;
    staff.relief = null;
    staff.forward = [];
    staff.turn = g.time + 32;
    for (const s of staff.groups) s.contact = null;
    force = true;
  }
  if (
    staff.relief &&
    (g.time >= staff.relief.until ||
      staff.relief.post.locked ||
      (g.blackout && staff.relief.post.panel?.state === "off"))
  ) {
    staff.relief = null;
    force = true;
  }
  if (!force && g.time < staff.next) return;
  if (g.front && g.stage > 0) updateFront(g);
  staff.next = g.time + (g.blackout ? 0.32 : g.escort ? 0.8 : 1.38);
  if (g.escort) {
    const open = g.escort.lanes.filter((q) => !q.locked);
    // Re-task, don't redeploy. First squad follows the player's new line.
    if (open.length) {
      if (g.escort.lanes[g.axis + 1].locked) g.axis = open[0].lane;
      for (const s of staff.groups) {
        if (!g.escort.lanes[s.lane + 1].locked) continue;
        s.lane =
          s.team === 1 && !s.id
            ? g.axis
            : open[(s.id + Number(s.team < 0)) % open.length].lane;
        s.contact = null;
        s.changed = g.time;
        staff.shifts++;
      }
    }
  }
  for (const team of [1, -1]) {
    const groups = staff.groups.filter((s) => s.team === team);
    if (
      (g.mode === "conquest" ||
        g.front ||
        g.broadside ||
        (g.escort && !g.escort.sprint)) &&
      !g.blackout &&
      g.time >= staff.turn &&
      !force
    )
      reinforce(g, groups);
    for (const lane of axes) {
      let rank = 0;
      for (const s of groups) {
        if (s.lane !== lane) continue;
        s.rank = rank++;
        if (s.contact && s.contact.until < g.time) s.contact = null;
        s.post = chooseAssignment(g, s);
      }
    }
    if (g.blackout) redirectOffline(g, groups);
  }
  if (g.time >= staff.turn) staff.turn = g.time + 13;
  const watch = g.mode === "conquest" ? secureGround(g) : null;
  for (const b of g.bots) {
    const c = watch?.get(b) || b.column;
    const lane = g.blackout ? laneOf(c.post) : c.lane;
    if (force || lane !== b.lane || c.post !== b.post || c.task !== b.duty)
      b.navTime = 0;
    b.lane = lane;
    b.duty = c.task;
    b.post = c.post;
    b.objective = c.post ? g.world.points.indexOf(c.post) : -1;
  }
  if (g.blackout) planPanels(g, true);
  if (g.signal?.carrier) for (const b of g.bots) b.runner = false;
  if (g.signal && !g.signal.carrier) {
    // Only the best-placed runner converges exactly on the case.
    for (const team of [1, -1]) {
      let closest = null,
        cost = Infinity;
      for (const b of g.bots) {
        if (
          b.team !== team ||
          !b.alive ||
          b.evade ||
          b.assisting ||
          b.rampGoal ||
          b === g.player.medic ||
          (team === 1 && b.squad === 0 && g.order)
        )
          continue;
        const d = distance(b, g.signal);
        if (d < cost) {
          cost = d;
          closest = b;
        }
      }
      for (const b of g.bots) if (b.team === team) b.runner = b === closest;
    }
  }
}

export const signalWing = (b) =>
  b.column
    ? b.column.rank === 0 && !!b.lane && (b.slot === 1 || b.slot === 2)
    : b.role === 4;

// A flank is a one-way approach, not a leash. Once the scout turns
// inward, a detour around a building must not restart the long leg.
export function wingGoal(s, b) {
  const team = b.team;
  const compact = !b.column;
  const lane = compact ? s.flank * team : b.lane;
  const deep = b.slot === 2;
  const outside = lane === s.flank * team;
  const same = s.side === team;
  if (same && !compact && !(outside && deep)) return null;
  if (compact && s.resetIn) return null;
  const lateralDrop = !s.side && !s.resetIn && Math.abs(s.x) > 30;
  // On a side drop the far pair holds the inside road. Crossing the
  // entire field after the case would put them behind both escorts.
  if (lateralDrop && s.x * lane < 0)
    return {
      x: Math.sign(s.x) * (deep ? 10 : 20),
      z: -team * (deep ? 31 : 19),
      stop: 2,
    };
  if (outside && !lateralDrop && !s.resetIn) {
    if (b.z * team <= (compact ? -10 : -14)) b.signalCutLife = b.lives;
    else if (b.x * lane > 18 && b.signalCutLife !== b.lives) {
      if (compact) return { x: lane * 29, z: -team * 22, stop: 1.5 };
      if (!s.side)
        return {
          x: b.lane * (deep ? 56 : 51),
          z: -team * (deep ? 42 : 36),
          stop: 1.7,
        };
      return {
        x: b.lane * (deep ? 41 : 33),
        z: -team * (deep ? 34 : 26),
        stop: 1.7,
      };
    }
  }
  // Leave a single rifle on the next return route, not six escorts
  // running at the same heels. A loose beacon always has priority.
  if (same || (compact && !s.side))
    return {
      x: lane * (compact ? 11 : 13),
      z: -team * (compact ? 30 : 24),
      stop: 1.8,
    };
  const point = cutoff(s, compact ? 21 : deep ? 29 : 16, -team);
  const offset = lane * (compact ? 4.2 : deep ? 7 : 4);
  const edge = compact ? 78 : 292;
  return {
    x: clamp(point.x + offset, -edge, edge),
    z: clamp(point.z, -edge, edge),
    stop: 1.7,
  };
}

// A 16-person side only has one spare squad. Its inside pair meets the
// runner on the return leg; the other two keep the original flank.
export const relayEscort = (g, b) =>
  g.teamSize === 16 &&
  g.signal?.side === b.team &&
  b.column?.rank === 1 &&
  !!b.lane &&
  (b.slot === 1 || b.slot === 2);

function caseGoal(g, b) {
  const s = g.signal,
    team = b.team,
    rank = b.column.rank;
  if (carries(g, b)) return { ...home(team), stop: 2 };
  if (!s.side && b.runner) return { x: s.x, z: s.z, stop: 0.8 };
  const same = team === s.side;
  // Each lead wing sends its SMG and rifle to different depths of the
  // opposing return route, starting before pickup. Only the broadcast
  // beacon and the receiver are known, not the carrier's intended path.
  if (signalWing(b)) {
    const goal = wingGoal(s, b);
    if (goal) return goal;
  }
  if (relayEscort(g, b)) {
    const ahead = b.slot === 1;
    return {
      x: clamp(s.x + b.lane * (ahead ? 5 : 8), -292, 292),
      z: clamp(s.z + team * (ahead ? 6 : -5), -292, 292),
      stop: 2.3,
    };
  }
  // Two centre reserves used to occupy the same street. Split those
  // columns, then keep the outer screens off the courier's heels.
  if (rank && g.teamSize === 32) {
    const side = b.lane || (rank === 1 ? -1 : 1);
    const inner = !b.lane;
    const outer = b.lane && rank === 2;
    // When the beacon switches wings, the outside file moves only part
    // of the way. It can cut back across the far road instead of
    // chasing the convoy out into the channel.
    const width = inner ? 20 : outer ? 52 : 39;
    const shift = inner ? clamp(s.x, -38, 38) : s.x * (outer ? 0.16 : 0.33);
    const depth = s.z * (inner ? 1 : outer ? 0.56 : 0.87);
    let row;
    if (inner) row = !s.side ? 30 : same ? 4 : 19;
    else if (outer) row = b.lane * s.x < -30 ? -29 : 25;
    else row = !s.side ? 19 : same ? -11 : 13;
    return {
      x: clamp(shift + side * width + (b.slot - 1.5) * 6.5, -292, 292),
      z: clamp(depth + team * row + (b.slot % 2 ? 8 : -8), -292, 292),
      stop: 2.3,
    };
  }
  // The spare file on a 16-person side covers the road out of the
  // district. A pickup across the island shouldn't pull the whole
  // file behind the leading squad. Its inside pair can still escort.
  if (rank && b.lane && g.teamSize === 16) {
    const deep = b.slot === 0 || b.slot === 3;
    const far = b.lane * s.x < -28;
    return {
      x:
        b.lane * (deep ? 36 : 22) +
        clamp(s.x, -64, 64) * 0.31 +
        (b.slot < 2 ? -6 : 6) * team,
      z:
        team * (far ? -22 : same ? -6 : deep ? 14 : 26) + (b.slot % 2 ? 7 : -7),
      stop: 2.3,
    };
  }
  const span = 15 + rank * 11;
  const singleReserve = g.teamSize === 16;
  const cross = (b.slot - 1.5) * 5.5 * (singleReserve ? team : 1);
  // Face the moving formation towards its own receiver on either team.
  // The centre runs with the carrier, with wider rear guards and a
  // reserve still covering the original approach after a turnover.
  const moving = s.side && rank === 0;
  const zStep = (b.slot % 2 ? 6 : -5) * (moving || singleReserve ? team : 1);
  let row;
  if (!s.side) row = rank === 0 ? 6 : 24;
  else if (rank) row = same ? -11 : 14;
  else if (!same) row = -9;
  else row = b.lane ? -6 : 5;
  const x = clamp(s.x + b.lane * span + cross, -292, 292);
  return {
    x,
    z: clamp(s.z + row * team + zStep + team * rank * 6, -292, 292),
    stop: 2.3,
  };
}

function patrolGoal(g, b) {
  const { lane, rank, contact } = b.column;
  const leg = Math.floor((g.time + b.squad * 3) / 15);
  const x = lane * STRIP + [-3, -22, 21][rank] + (b.slot - 1.5) * 5;
  if (contact && contact.until > g.time && distance(b, contact) < 65) {
    return {
      x: contact.x * 0.68 + x * 0.32,
      z: contact.z + b.team * (13 + (b.slot % 2) * 9),
      stop: 2.8,
    };
  }
  return {
    x,
    z: b.team * ([-25, 3, 21][leg % 3] + (b.slot % 2 ? 5 : -5)),
    stop: 2.3,
  };
}

// A group is allocated a sector of the district, not the same x/z for
// everyone. Only part of each group needs to be inside the boundary.
function districtGoal(g, b) {
  const q = b.post,
    col = b.column;
  const n = col.rank % 3;
  const r = q.radius ?? 8;
  const heading = g.front ? b.team * g.attack : b.team;
  const side = n === 0 ? 0 : n === 1 ? -1 : 1;
  const phase = Math.floor((g.time + b.slot * 1.8 + b.squad * 0.9) / 11);
  const stride = Math.sin(phase * 1.84 + b.id * 3.7);
  const depth = (b.z - q.z) * heading;
  // Keep separate routes on the longer walks. Stop using the approach
  // point before arrival so that a dynamic blocker cannot cause a loop.
  if (depth > 58 && laneOf(b) === laneOf(q)) {
    const x = q.x + side * 23 + (b.slot - 1.5) * 5;
    return {
      x: b.lane ? Math.sign(q.x) * clamp(Math.abs(x), 176, 241) : x,
      z: q.z + heading * (26 + (b.slot % 2) * 10),
      stop: 3.3,
    };
  }
  const opposing = b.team === 1 ? q.red : q.blue;
  const friendly = b.team === 1 ? q.blue : q.red;
  if (b.duty === "secure" || b.duty === "picket")
    return securityGoal(b, q, stride, opposing);
  // A tied district needs one extra body, not another whole squad.
  // Let the route's lead scout step in; the reserve keeps its screen.
  const closeRace =
    col.rank === 0 &&
    opposing > 0 &&
    (opposing >= friendly || (distance(b, q) < r && friendly === opposing + 1));
  const outer =
    col.task !== "relief" &&
    !closeRace &&
    (b.slot === 3 ||
      (col.task === "screen" && b.slot !== 1) ||
      (b.slot === 0 && n > 0 && !opposing && q.owner === b.team));
  // Conquest approaches use world-space left and right. Compensate
  // for the southbound half-turn so the wings don't cross at the gate.
  const angle =
    side * (g.front ? 1 : heading) * 1.97 +
    b.slot * 0.47 -
    0.72 +
    stride * 0.32 +
    (heading < 0 ? Math.PI : 0);
  const radius = outer
    ? r + 6 + stride * 3.6
    : r * ([0.7, 0.36, 0.77, 0.63][b.slot] + 0.08 * stride);
  let x = q.x + Math.sin(angle) * radius,
    z = q.z + Math.cos(angle) * radius;
  const report = col.contact;
  if (outer && report && report.until > g.time && distance(report, q) < 42) {
    x += clamp((report.x - x) * 0.36, -8, 8);
    z += clamp((report.z - z) * 0.36, -8, 8);
  }
  return { x, z, stop: outer ? 2 : 1.2 };
}

export function columnGoal(g, b) {
  if (g.escort) return escortGoal(g, b);
  if (g.salvage) return salvageGoal(g, b);
  if (g.signal) return caseGoal(g, b);
  if (g.mode === "skirmish") return patrolGoal(g, b);
  return districtGoal(g, b);
}

// Stagger reinforcement windows per group; losses return from different
// posts, never by moving a living squad to its new assignment.
export function returnDelay(g, b, rng = Math.random) {
  const rapid = g.mode === "skirmish";
  if (!b.column) return (rapid ? 3.8 : 6) + rng() * 2;
  const attacking = g.front && b.team === g.attack;
  const repairWave = g.front && g.blackout && !attacking;
  const period = rapid ? 3.8 : attacking ? 5 : repairWave ? 4.5 : 6.8;
  const wait = rapid ? 3.2 : attacking ? 5.3 : repairWave ? 4 : 6.3;
  const when = g.time + wait,
    offset = (b.squad * 2.3 + (b.team < 0 ? 0.85 : 0)) % period;
  return (
    Math.ceil((when - offset) / period) * period +
    offset -
    g.time +
    b.slot * 0.16
  );
}

// A forward post follows the advance of at least two people on that island.
// Losing the lead pair cannot instantly send the next wave back 200 metres.
function updateFront(g) {
  const staff = g.columns;
  const dt = clamp(g.time - (staff.checked ?? g.time), 0, 2);
  staff.checked = g.time;
  for (const lane of axes) {
    const previous = linePoint(g, lane, g.stage - 1),
      q = linePoint(g, lane);
    let first = previous.z,
      second = first;
    const count = (u) => {
      if (laneOf(u) !== lane || u.y > 6) return;
      second = Math.min(second, Math.max(u.z, first));
      first = Math.min(first, u.z);
    };
    for (const b of g.bots) if (b.alive && b.team === g.attack) count(b);
    if (g.attack === 1 && !g.player.dead) count(g.player);
    const next = clamp(second + 24, q.z + 49, previous.z);
    const old = staff.forward[lane + 1] ?? previous.z;
    staff.forward[lane + 1] = old + clamp(next - old, -dt * 4.8, dt * 0.95);
  }
}

export const canDirect = (g) =>
  !!(
    g.columns &&
    (g.front || g.escort || g.broadside || g.mode === "conquest") &&
    g.stage < 3
  );
export function supportPost(g, lane) {
  if (g.broadside) {
    const { lanes } = g.broadside;
    return lanes[lanes.length === 1 ? 0 : lane + 1];
  }
  if (g.escort) return g.escort.lanes[lane + 1];
  return g.front ? linePoint(g, lane) : mainPost(g, 1, lane);
}

// A map order moves one mobile squad, never the last squad on an island.
// It changes destinations, not positions, eligibility or respawn timers.
export function directRelief(g, lane) {
  if (!canDirect(g) || !axes.includes(lane) || g.player.dead) return null;
  const staff = g.columns;
  if (staff.relief && g.time < staff.relief.readyAt) return null;
  const post = supportPost(g, lane);
  if (post.locked || (g.blackout && post.panel?.state === "off")) return null;
  const groups = staff.groups.filter((s) => s.team === 1);
  // A diverted squad's rank is temporary. Keep the first squad of each
  // home lane on the roster for the next line, even if it is now a reserve.
  const spare = groups.filter(
    (s) => s.id !== 0 && groups.some((u) => u.lane === s.lane && u.id < s.id),
  );
  const nearest = spare.find((s) => s.lane === lane);
  const full =
    groups.filter((s) => s.lane === lane).length >= (g.teamSize === 16 ? 2 : 4);
  let choice = nearest;
  let best = Infinity;
  for (const s of spare) {
    if (full || s.lane === lane) continue;
    const people = g.bots.filter((b) => b.column === s && b.alive);
    const dist = people.length
      ? Math.min(...people.map((b) => distance(b, post)))
      : 65;
    const cost =
      dist + Math.abs(s.lane - lane) * 24 + (s.post.contested ? 90 : 0);
    if (cost < best) {
      choice = s;
      best = cost;
    }
  }
  if (!choice) return null;
  choice.lane = lane;
  choice.changed = g.time;
  choice.contact = null;
  const duration = clamp(
    34 + (Number.isFinite(best) ? best : 0) / 5.5,
    42,
    106,
  );
  staff.relief = {
    lane,
    post,
    squad: choice.id,
    readyAt: g.time + 32,
    until: g.time + duration,
  };
  planColumns(g, true);
  return staff.relief;
}

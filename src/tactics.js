import {
  clamp,
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261229-r4";
import {
  billet,
  columnGoal,
  frontPost,
  linePoint,
  openingPost,
  mainPost,
  supportPost,
  signalWing,
  wingGoal,
  laneOf,
} from "./squads.js?rev=20261229-r4";
import {
  canRelay,
  cutoff,
  receiving,
  relaySlot,
  HOME_RADIUS,
} from "./signal-run.js?rev=20261229-r4";
export { laneOf };
import {
  activePoint,
  carries,
  home,
  teamKey,
} from "./modes.js?rev=20261229-r4";
import { escortGoal, escortPost } from "./escort.js?rev=20261229-r4";
import { salvageGoal } from "./salvage.js?rev=20261229-r4";
import { squadSlot } from "./orders.js?rev=20261229-r4";
import { panelGoal } from "./terminal-tactics.js?rev=20261229-r4";
import { REACH } from "./blackout.js?rev=20261229-r4";

export function frontAnchor(g, team, lane = 0) {
  if (g.front) return frontPost(g, team, lane);
  const points = g.world.points;
  const stage = Math.min(g.stage, points.length - 1);
  const q = points[stage];
  const attacking = team === g.attack;
  // Split the wave around the train and the winches. Keep the right
  // file on the original road; only new deployments use these posts.
  if (lane <= 0 && q.approach?.attack === attacking) {
    // At the western gantry, a Blackout reinforcement file can screen
    // the far side of the wagons without redirecting the player's post.
    if (lane < 0 && g.blackout && q.approach.relief) return q.approach.relief;
    return { x: q.approach.x, z: q.approach.z };
  }
  const dir = attacking ? -1 : 1;
  const next =
    points[stage + dir] ||
    (dir === -1 ? { x: q.x + 6, z: q.z + 36 } : { x: q.x + 10, z: q.z - 34 });
  const scale = (dir === -1 ? 30 : 25) / distance(q, next);
  return { x: q.x + (next.x - q.x) * scale, z: q.z + (next.z - q.z) * scale };
}

// A deliberate side approach, not another roll of the automatic spawn.
// Rotation preserves the staging distance on each side. Tie the selection
// to this sector so that an advance cannot move a pending deployment.
export function flankPost(g) {
  if (g.mode !== "breakthrough" || g.teamSize !== 6) return null;
  const q = g.world.points[g.stage];
  const turns = g.world.map?.flanks?.[q?.id];
  if (!turns) return null;
  const road = frontAnchor(g, 1, 1);
  const a = (turns[g.attack === 1 ? 0 : 1] * Math.PI) / 180;
  const dx = road.x - q.x,
    dz = road.z - q.z;
  return {
    x: q.x + dx * Math.cos(a) - dz * Math.sin(a),
    z: q.z + dz * Math.cos(a) + dx * Math.sin(a),
    flank: true,
    value: "flank:" + q.id,
  };
}

// A path can end at the nearest free cell on the wrong side of a
// blockage. A compact approach must end inside the actual objective.
export function approachRoute(nav, from, q, mobile) {
  const target = q.panel ?? q;
  const path = nav.route(from, target, mobile);
  const reach = q.panel ? REACH : (q.radius ?? 8);
  return path.length && distance(path.at(-1), target) <= reach ? path : [];
}

// The map, player and squad planner use the same physical staging posts.
export function spawnFocus(g, team, lane = 0) {
  if (g.blackout?.lastLight && g.time === 0) {
    const { attack, defend } = g.world.map.lastLight;
    const side = team === g.attack ? attack : defend;
    return lane > 0 ? side.wing : side.main;
  }
  if (g.mode === "breakthrough") return frontAnchor(g, team, lane);
  if (g.teamSize > 6) return openingPost(g, team, lane);
  if (g.escort)
    return { x: lane * 18, z: clamp(g.escort.lanes[0].z + team * 35, -65, 65) };
  if (g.broadside) return { x: lane * 16, z: team * 43 };
  if (g.salvage) return { x: lane * 16, z: team * 48 };
  if (g.mode === "skirmish") return { x: lane * 27, z: team * 29 };
  if (g.mode === "conquest")
    return { x: lane * 23, z: g.world.points[1].z + team * 60 };
  return { x: lane * 23, z: team * 62 };
}

// Prefer open, connected spots with room for the next squadmate. A weak
// random term varies the exact position without trumping a safe approach.
export function chooseSpawn(
  g,
  nav,
  team,
  lane,
  initial = false,
  requested = null,
  rng = Math.random,
  member = null,
) {
  const landing = !!requested?.ai;
  const full = g.teamSize > 6;
  const scout = !full && g.signal && member && signalWing(member) && !requested;
  const focus =
    requested ||
    (scout && { x: g.signal.flank * team * 43, z: team * 10 }) ||
    (member?.column ? billet(g, member, initial) : spawnFocus(g, team, lane));
  const obstacles = g.world.obstacles,
    limit = nav.size - 4;
  let best = null,
    bestScore = -Infinity;
  const friend = [],
    foe = [];
  for (const b of g.bots) if (b.alive) (b.team === team ? friend : foe).push(b);
  if (!g.player.dead) (team === 1 ? friend : foe).push(g.player);
  // A stationary player blocks the tracked patrol's whole lane. Prefer a
  // shoulder on ordinary deployments, but keep every legal fallback and
  // never redirect a requested post, crew drop-off or squad formation.
  const ordinary = !requested && !member;
  const flank = !full && requested?.flank;
  const checkExit = flank || (ordinary && (initial || !full));
  const patrols =
    full && ordinary
      ? g.world.fleet.filter(
          (v) =>
            v.ai &&
            v.chassis?.tracked &&
            v.chassis.combat &&
            v.enabled &&
            !v.destroyed,
        )
      : [];
  function exitCost(at) {
    // Check a sprint in the actual starting direction. An empty spawn
    // cell one metre behind a parked vehicle is still a blocked start.
    const yaw = deployHeading(g, at, team, lane);
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const clear = (r) =>
      nav.clear(
        at,
        {
          x: at.x - sin * r,
          z: at.z - cos * r,
        },
        g.world.mobile,
        0.74,
      );
    if (!full) {
      // A compact post can face across the map, not down the Z axis.
      // Look for two seconds of walking room. On a contested return the
      // whole corridor bonus is worth less than one enemy sightline.
      const ahead = (focus.x - at.x) * sin + (focus.z - at.z) * cos;
      const blocked = clear(9) ? 0 : clear(4) ? 9 : clear(2) ? 12 : 16;
      if (flank && blocked > 9) return Infinity;
      return blocked + Math.max(0, ahead - 5) * 2;
    }
    // Prefer a shoulder or a few steps back to jumping a whole echelon
    // ahead of the squad, especially when the same start is used for a drop.
    const advance = (focus.z - at.z) * team * (g.front ? g.attack : 1);
    const blocked = clear(31) ? 0 : clear(19) ? 9 : clear(9) ? 18 : 34;
    return blocked + Math.max(0, advance - 6) * 1.35;
  }
  function trySpot(x, z, tier) {
    x = Math.round(x / nav.cell) * nav.cell;
    z = Math.round(z / nav.cell) * nav.cell;
    if (
      Math.abs(x) > limit ||
      Math.abs(z) > limit ||
      !nav.cells[
        ((z + nav.size) / nav.cell) * nav.n + (x + nav.size) / nav.cell
      ] ||
      !circleFree(x, z, 0.8, obstacles, surfaceHeight(x, z)) ||
      g.world.fleet.some(
        (car) =>
          car.enabled !== false &&
          !car.destroyed &&
          car.altitude < 2 &&
          distance(car, { x, z }) < 4,
      )
    )
      return;
    const at = { x, z, y: surfaceHeight(x, z) + 1.5 };
    if (friend.some((f) => distance(f, at) < (full && !landing ? 3.6 : 2)))
      return;
    let score = 55 - tier * 4 - distance(at, focus) * 0.48 + rng() * 4;
    if (checkExit) score -= exitCost(at);
    for (const v of patrols) {
      const c = Math.cos(v.yaw),
        s = Math.sin(v.yaw);
      const across = (x - v.x) * c - (z - v.z) * s;
      const along = (x - v.x) * s + (z - v.z) * c;
      if (Math.abs(across) < 5 && along >= -17 && along < 5) score -= 24;
    }
    for (const b of foe) {
      const d = distance(b, at);
      if (landing ? d < 1.9 : d < 14 && (requested || full || scout)) return;
      if (d < 22) score -= (22 - d) * 5;
      if (
        !initial &&
        d < 42 &&
        lineOfSight(at, { x: b.x, y: (b.y ?? 0) + 1.45, z: b.z }, obstacles)
      ) {
        if ((full || flank || scout) && !landing && d < 25) return;
        score -= !full && ordinary ? 18 : 10;
      }
    }
    if (score > bestScore) {
      // A side post can be cut off by a moving gate. Check only on a
      // deliberate return, never in the per-frame map or AI spawn path.
      if (flank) {
        const q = g.world.points[g.stage];
        if (!approachRoute(nav, at, q, g.world.mobile).length) return;
      }
      best = at;
      bestScore = score;
    }
  }
  // A timed retry starts in the same lane. Check the exact block like
  // any other spawn and face the first clear leg, not a wall hiding C.
  if (initial && ordinary && g.blackout?.lastLight) {
    const { attack, defend } = g.world.map.lastLight;
    const start = (team === g.attack ? attack : defend).lead;
    trySpot(start.x, start.z, 0);
    if (best) {
      const post = g.world.points[g.stage];
      const [turn] = approachRoute(nav, best, post, g.world.mobile);
      if (turn) {
        best.yaw = Math.atan2(best.x - turn.x, best.z - turn.z);
        return best;
      }
      best = null;
      bestScore = -Infinity;
    }
  }
  for (let tier = 0; tier < 3; tier++) {
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const r = requested ? 5 + tier : 3 + (full ? 8 : 6) * tier + rng() * 4;
      trySpot(
        focus.x + Math.cos(angle) * r,
        focus.z + Math.sin(angle) * r,
        tier,
      );
    }
    if (checkExit) {
      if (bestScore > 49) break;
    } else if (bestScore > 37 || (initial && best)) break;
  }
  if (!requested && !best && full) {
    const forward = g.front ? team * g.attack : team;
    for (let back = 28; !best && back <= 82; back += 18) {
      for (const across of [-18, 0, 18])
        trySpot(
          focus.x + across,
          clamp(focus.z + back * forward, -292, 292),
          4,
        );
    }
  }
  if (!requested && bestScore < 0 && !full) {
    // In a defensive round blue owns the opposite edge. An overrun
    // post must not put reinforcements behind the attacking team.
    const rear = g.mode === "breakthrough" ? team * g.attack : team;
    for (const x of [-36, -16, 0, 16, 36]) trySpot(x, rear * 66, 3);
  }
  return best;
}

export function deployGoal(g, spawn, team, lane = 0) {
  if (g.broadside) return supportPost(g, lane);
  if (g.mode === "skirmish" && g.teamSize > 6) return { x: spawn.x, z: 0 };
  return g.escort
    ? escortPost(g, lane)
    : g.salvage
      ? g.salvage.lanes[g.teamSize > 6 ? lane + 1 : 0]
      : g.front
        ? linePoint(g, lane)
        : g.teamSize > 6 && g.mode === "conquest"
          ? mainPost(g, team, lane)
          : g.mode === "breakthrough"
            ? g.world.points[Math.min(g.stage, g.world.points.length - 1)]
            : { x: 0, z: 0 };
}

export function deployHeading(g, spawn, team, lane = 0) {
  const goal = deployGoal(g, spawn, team, lane);
  return (g.mode === "conquest" && g.teamSize <= 6) ||
    (g.teamSize > 6 && g.mode === "skirmish")
    ? team === 1
      ? 0
      : Math.PI
    : Math.atan2(spawn.x - goal.x, spawn.z - goal.z);
}

// Both close pushes follow A → B → C, even with blue on defence. Sweep
// the opposing approach when idle; a report or an order takes precedence.
export function patrolBearing(g, bot) {
  if (g.mode !== "breakthrough" || g.front)
    return (g.front ? g.attack : 1) * bot.team === 1 ? 0 : Math.PI;
  const at = frontAnchor(g, -bot.team);
  return Math.atan2(bot.x - at.x, bot.z - at.z);
}

// Stagger the teams by 30° around the incoming road. Defenders 2 and 4
// cover opposite wings, both staffed even with a human in the blue squad.
const screenArc = [-1, 1, -3, 5, 3, -5];
const assaultArc = [2, 6, -2, 0, 4, -4];

function reachablePost(g, nav, x, z) {
  if (!circleFree(x, z, 0.72, g.world.obstacles ?? [], surfaceHeight(x, z)))
    return false;
  if (!nav) return true;
  const cell = nav.anchor({ x, z }, 2.4);
  return !!cell && nav.clear(cell, { x, z }, g.world.mobile, 0.43);
}

function sectorSlot(g, bot, role, q, nav) {
  const defend = bot.team !== g.attack;
  const sector = (defend ? screenArc : assaultArc)[role];
  const wing = Math.abs(sector) === 3;
  const outer = wing && !q.pressure && !q.contested;
  const push = frontAnchor(g, g.attack);
  const approach = Math.atan2(push.z - q.z, push.x - q.x);
  const angle = approach + (sector * Math.PI) / 6;
  const radius = q.radius ?? 8;
  const preferred = outer
    ? 1.26
    : role === 3 || wing
      ? 0.72
      : role === 1
        ? 0.46
        : 0.58;
  const entry = {
    x: q.x + radius * Math.cos(approach),
    z: q.z + radius * Math.sin(approach),
  };
  entry.y = surfaceHeight(entry.x, entry.z) + 1.5;
  const walls = g.world.obstacles ?? [];
  let reserve = null;
  // Keep the same wing if a door is shut or the flag is contested. A
  // clear floor still needs a walkable last step from the routing grid.
  for (const fraction of [preferred, outer ? 1.14 : 0.65, 0.52, 0.41]) {
    for (const bias of [0, 0.24, -0.24, 0.45, -0.45]) {
      const x = q.x + Math.cos(angle + bias) * radius * fraction;
      const z = q.z + Math.sin(angle + bias) * radius * fraction;
      const y = surfaceHeight(x, z);
      const goal = { x, z, stop: 1.2 };
      if (!reachablePost(g, nav, x, z)) continue;
      // Look for a view of the entrance, not of any hidden enemy. When
      // the entire road is screened, hold the first usable post instead.
      if (!defend || lineOfSight({ x, y: y + 1.5, z }, entry, walls))
        return goal;
      reserve ??= goal;
    }
  }
  return reserve ?? { x: q.x, z: q.z, stop: 1.2 };
}

// Orders only affect the player's squad and never redirect a live courier.
export function following(g, bot) {
  return (
    g.order &&
    bot.team === 1 &&
    bot.id < (g.teamSize > 6 ? 3 : 2) &&
    !carries(g, bot)
  );
}
// Meet the player on the homeward side, rather than chasing the spot
// they occupied last second. Retain the shoulder on turns, and make way
// for a rescue, a direct order, covering fire or a retreat to hard cover.
export function planHandoff(g) {
  const { signal: s, player: p } = g;
  if (s.carrier !== p) return;
  const current = s.receiver == null ? null : g.bots[s.receiver];
  // A runner who misses the handoff must get their rifle back up.
  if (s.meetUntil && g.time >= s.meetUntil) {
    if (current) current.navTime = 0;
    s.receiver = null;
    s.meetUntil = 0;
    s.meetAt = g.time + 2;
    return;
  }
  const available = (b) =>
    canRelay(g, b) &&
    !following(g, b) &&
    !b.evade &&
    !(b.coverTime > 0) &&
    !(b.underFire > 0) &&
    !(b.pressure > 0.42) &&
    !b.arc &&
    !g.coverFire?.shooters.some((shot) => shot.id === b.id);
  if (g.time < s.meetAt && (!current || available(current))) return;
  s.meetAt = g.time + 0.25;
  let mate = null,
    best = 26;
  const at = cutoff(p, 3, 1);
  const end = home(1),
    left = distance(p, end);
  if (!p.dead && !p.swimming && left > HOME_RADIUS + 1.8) {
    for (const b of g.bots) {
      if (!available(b)) continue;
      const cost =
        distance(at, b) +
        (distance(b, end) > left ? 4 : 0) -
        (b === current ? 5 : 0);
      if (cost < best) {
        best = cost;
        mate = b;
      }
    }
  }
  if (current !== mate) s.meetUntil = 0;
  if (
    mate &&
    !s.meetUntil &&
    distance(p, mate) < 7.5 &&
    lineOfSight(
      { x: p.x, y: p.y + p.eye, z: p.z },
      { x: mate.x, y: mate.y + 1.2, z: mate.z },
      g.world.obstacles,
    )
  )
    s.meetUntil = g.time + 2.5;
  if (current === mate) return;
  if (current) current.navTime = 0;
  s.receiver = mate?.id ?? null;
  if (!mate) return;
  mate.navTime = 0;
  s.shoulder =
    (mate.x - p.x) * (at.z - p.z) - (mate.z - p.z) * (at.x - p.x) < 0 ? -1 : 1;
}

export function assignGoal(g, bot, nav) {
  const points = g.world.points;
  const role = bot.role ?? (bot.team === 1 ? bot.id : bot.id - 5);
  const flank = role % 2 ? -1 : 1;
  if (following(g, bot)) return squadSlot(g, bot, nav);
  if (receiving(g, bot)) return relaySlot(g);
  if (g.blackout && bot.panelJob) return panelGoal(g, bot);
  if (bot.column) return columnGoal(g, bot);
  if (g.escort) return escortGoal(g, bot);
  if (g.salvage) return salvageGoal(g, bot);
  if (g.mode === "breakthrough") {
    const q = points[Math.min(g.stage, points.length - 1)];
    if (!g.front && !g.blackout) return sectorSlot(g, bot, role, q, nav);
    // Fan out across the sector rather than stacking on a flag pole.
    const angle = role * 2.39996 + (bot.team === g.attack ? 0 : Math.PI / 6);
    const radius =
      bot.team === g.attack ? 2.4 + (role % 4) : [4.6, 6.25, 10.5][role % 3];
    return {
      x: q.x + Math.cos(angle) * radius,
      z: q.z + Math.sin(angle) * radius,
      stop: 1.35,
    };
  }
  if (g.signal) {
    const s = g.signal;
    if (carries(g, bot)) return { ...home(bot.team), stop: 2.3 };
    if (!s.side) {
      // Keep the scout on the flank unless they are the only runner
      // left, already at the case, or recovering an actual drop.
      const cost = (unit) => {
        const gap = distance(unit, s);
        return gap + (signalWing(unit) && gap > 10 && !s.resetIn ? 28 : 0);
      };
      const own = cost(bot);
      const closer = g.bots.some((mate) => {
        if (
          mate.team !== bot.team ||
          !mate.alive ||
          mate === bot ||
          mate.evade ||
          mate.assisting ||
          g.player.medic === mate ||
          following(g, mate)
        )
          return false;
        const gap = cost(mate);
        return gap < own || (gap === own && mate.id < bot.id);
      });
      if (!closer) return { x: s.x, z: s.z, stop: 0.75 };
    }
    if (signalWing(bot)) {
      const goal = wingGoal(s, bot);
      if (goal) return goal;
    }
    if (s.side === bot.team) {
      // Ahead, behind and beside the courier.
      return {
        x: s.x + flank * (role < 2 ? 3.2 : 6.1),
        z: s.z + ((role % 3) - 1) * 5 * bot.team,
        stop: 2.4,
      };
    }
    // When the opposing side is carrying, two members cut across its
    // route to the bank instead of all chasing the carrier from behind.
    return {
      x: s.x + flank * (s.side ? 2.8 + (role % 3) * 2 : 5 + (role % 3) * 3.2),
      z:
        s.z +
        (s.side
          ? s.side * (role >= 3 ? 11 : 1)
          : bot.team * (role >= 3 ? -5 : 4)),
      stop: 1.85,
    };
  }
  if (g.mode === "skirmish") {
    const report = g.intel[teamKey(bot.team)];
    const enemy = bot.target && bot.recalled;
    if (enemy) {
      const n = Math.max(1, distance(bot, enemy));
      return {
        x: enemy.x + ((bot.x - enemy.x) * 13) / n + flank * 3,
        z: enemy.z + ((bot.z - enemy.z) * 13) / n,
        stop: 2.2,
      };
    }
    if (
      report &&
      report.until > g.time &&
      ((g.teamSize <= 6 && role < 4) || distance(bot, report) < 55)
    )
      return {
        x: report.x + flank * (role < 2 ? 3 : 9),
        z: report.z + bot.team * 3,
        stop: 2.4,
      };
    const leg = Math.floor(g.time / 12);
    const lane = ((Math.floor(role / 2) + leg) % 3) - 1;
    return {
      x: lane * 23 + flank * 4,
      z: bot.team * (leg % 2 === 0 ? -8 : 13),
      stop: 2.4,
    };
  }
  // Close conquest: keep a pair at B, a rear guard and a flanker.
  // The reserve reacts to visible flag pressure, not hidden contacts or
  // the score. Don't vacate a flag just because we own it.
  const rear = points[bot.team === 1 ? 0 : 2];
  const away = points[bot.team === 1 ? 2 : 0];
  const mid = points[1];
  const secure = (point) => point.progress === bot.team && !point.contested;
  let q = mid;
  if (role === 2 || (role === 4 && !secure(rear))) q = rear;
  else if (role === 3 || (role >= 4 && secure(mid))) q = away;
  const sector = role * 2.39996 + (bot.team > 0 ? 0 : Math.PI);
  const spread = (q.radius ?? 8) * (role % 2 ? 0.7 : 0.43);
  // Slide a blocked post along its own capture arc. A route that ends
  // at a wall is not a defence, even if the flag itself is reachable.
  for (const arc of [
    0,
    0.34,
    -0.34,
    0.72,
    -0.72,
    1.18,
    -1.18,
    1.65,
    -1.65,
    Math.PI,
  ]) {
    const x = q.x + Math.sin(sector + arc) * spread;
    const z = q.z + Math.cos(sector + arc) * spread;
    if (reachablePost(g, nav, x, z)) return { x, z, stop: 1.25 };
  }
  return { x: q.x, z: q.z, stop: 1.25 };
}

export function rallyTarget(g, origin, dir, reach) {
  // Snap to a flag in the reticle. Otherwise take the near side of the
  // first surface, keeping the order on navigable ground.
  for (const q of g.escort?.lanes ?? g.world.points) {
    if (g.escort ? q.locked : !activePoint(g, q)) continue;
    const x = q.x - origin.x,
      z = q.z - origin.z,
      y = (g.escort ? 4.06 : 6.6) - origin.y;
    const dot = (x * dir.x + y * dir.y + z * dir.z) / Math.hypot(x, y, z);
    if (dot > 0.996) return { x: q.x, z: q.z, label: q.id };
  }
  const edge = g.teamSize > 6 ? 298 : 78;
  const r = clamp(reach - 1, 1.2, edge);
  return {
    x: clamp(origin.x + r * dir.x, -edge, edge),
    z: clamp(origin.z + r * dir.z, -edge, edge),
    label: "",
  };
}

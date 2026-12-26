import {
  clamp,
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r3";
import {
  billet,
  columnGoal,
  frontPost,
  linePoint,
  openingPost,
  mainPost,
  supportPost,
  laneOf,
} from "./squads.js?rev=20261226-r3";
export { laneOf };
import {
  activePoint,
  carries,
  home,
  teamKey,
} from "./modes.js?rev=20261226-r3";
import { escortGoal, escortPost } from "./escort.js?rev=20261226-r3";
import { salvageGoal } from "./salvage.js?rev=20261226-r3";
import { squadSlot } from "./orders.js?rev=20261226-r3";
import { panelGoal } from "./terminal-tactics.js?rev=20261226-r3";

export function frontAnchor(g, team, lane = 0) {
  if (g.front) return frontPost(g, team, lane);
  const points = g.world.points;
  const q = points[Math.min(g.stage, points.length - 1)];
  const dir = team === g.attack ? -1 : 1;
  const next =
    points[g.stage + dir] ||
    (dir === -1 ? { x: q.x + 6, z: q.z + 36 } : { x: q.x + 10, z: q.z - 34 });
  const scale = (dir === -1 ? 30 : 25) / distance(q, next);
  return { x: q.x + (next.x - q.x) * scale, z: q.z + (next.z - q.z) * scale };
}

// The map, player and squad planner use the same physical staging posts.
export function spawnFocus(g, team, lane = 0) {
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
  const focus =
    requested ||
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
  const checkExit = ordinary && (initial || !full);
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
      if (landing ? d < 1.9 : d < 14 && (requested || full)) return;
      if (d < 22) score -= (22 - d) * 5;
      if (
        !initial &&
        d < 42 &&
        lineOfSight(at, { x: b.x, y: (b.y ?? 0) + 1.45, z: b.z }, obstacles)
      ) {
        if (full && !landing && d < 25) return;
        score -= !full && ordinary ? 18 : 10;
      }
    }
    if (score > bestScore) {
      best = at;
      bestScore = score;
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

// Orders only affect the player's squad and never redirect a live courier.
export function following(g, bot) {
  return (
    g.order &&
    bot.team === 1 &&
    bot.id < (g.teamSize > 6 ? 3 : 2) &&
    !carries(g, bot)
  );
}
export function assignGoal(g, bot) {
  const points = g.world.points;
  const role = bot.role ?? (bot.team === 1 ? bot.id : bot.id - 5);
  const flank = role % 2 ? -1 : 1;
  if (following(g, bot)) return squadSlot(g, bot);
  if (g.blackout && bot.panelJob) return panelGoal(g, bot);
  if (bot.column) return columnGoal(g, bot);
  if (g.escort) return escortGoal(g, bot);
  if (g.salvage) return salvageGoal(g, bot);
  if (g.mode === "breakthrough") {
    const q = points[Math.min(g.stage, points.length - 1)];
    // Fan out across the sector rather than stacking on a flag pole.
    const angle = role * 2.39996 + (bot.team === g.attack ? 0 : Math.PI / 6);
    // Perimeter guards return to separate posts inside the circle as
    // soon as the attackers gain ground. Blackout uses its own panel jobs.
    const radius =
      bot.team === g.attack
        ? 2.4 + (role % 4)
        : !g.front && !g.blackout && q.pressure > 0
          ? 3.5 + (role % 4) * 0.8
          : [4.6, 6.25, 10.5][role % 3];
    return {
      x: q.x + Math.cos(angle) * radius,
      z: q.z + Math.sin(angle) * radius,
      stop: 1.35,
    };
  }
  if (g.signal) {
    const s = g.signal;
    if (carries(g, bot)) return { ...home(bot.team), stop: 2.3 };
    if (s.side === bot.team) {
      // Ahead, behind and beside the courier.
      return {
        x: s.x + flank * (role < 2 ? 3.2 : 6.1),
        z: s.z + ((role % 3) - 1) * 5 * bot.team,
        stop: 2.4,
      };
    }
    if (!s.side) {
      // Close maps have no columns. Give the hand-off to the nearest
      // available runner and let the other four cover the approach.
      const own = distance(bot, s);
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
        const gap = distance(mate, s);
        return gap < own || (gap === own && mate.id < bot.id);
      });
      if (!closer) return { x: s.x, z: s.z, stop: 0.75 };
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
  return {
    x: q.x + Math.sin(sector) * spread,
    z: q.z + Math.cos(sector) * spread,
    stop: 1.25,
  };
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

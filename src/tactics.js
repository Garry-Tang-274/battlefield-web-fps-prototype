import {
  clamp,
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261216-r8";
import {
  billet,
  columnGoal,
  frontPost,
  linePoint,
  openingPost,
  mainPost,
  laneOf,
} from "./squads.js?rev=20261216-r8";
export { laneOf };
import {
  activePoint,
  carries,
  home,
  teamKey,
} from "./modes.js?rev=20261216-r8";
import { escortGoal, escortPost } from "./escort.js?rev=20261216-r8";
import { salvageGoal } from "./salvage.js?rev=20261216-r8";
import { squadSlot } from "./orders.js?rev=20261216-r8";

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
  if (g.salvage) return { x: lane * 16, z: team * 48 };
  if (g.mode === "skirmish") return { x: lane * 27, z: team * 29 };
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
  const patrols =
    full && !requested && !member
      ? g.world.fleet.filter(
          (v) =>
            v.ai &&
            v.chassis?.tracked &&
            v.chassis.combat &&
            v.enabled &&
            !v.destroyed,
        )
      : [];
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
        score -= 10;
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
    if (bestScore > 37 || (initial && best && !patrols.length)) break;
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
  if (!requested && bestScore < 0 && g.teamSize <= 6) {
    for (const x of [-36, -16, 0, 16, 36]) trySpot(x, team * 66, 3);
  }
  return best;
}

export function deployHeading(g, spawn, team, lane = 0) {
  const goal = g.escort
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
  if (bot.column) return columnGoal(g, bot);
  if (g.escort) return escortGoal(g, bot);
  if (g.salvage) return salvageGoal(g, bot);
  if (g.mode === "breakthrough") {
    const q = points[Math.min(g.stage, points.length - 1)];
    // Fan out across the sector rather than stacking on a flag pole.
    const angle = role * 2.39996 + (bot.team === g.attack ? 0 : Math.PI / 6);
    const radius =
      bot.team === g.attack
        ? 2.4 + (role % 4)
        : role % 3 === 0
          ? 4.6
          : role % 3 === 1
            ? 6.25
            : 10.5;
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
    if (!s.side && role >= 3)
      return {
        x: s.x + flank * (role === 4 ? 11 : 6),
        z: s.z + bot.team * 4,
        stop: 2.5,
      };
    return {
      x: s.x,
      z: s.z + (s.side && role >= 3 ? s.side * 10 : 0),
      stop: s.side ? 3 : 0.75,
    };
  }
  if (g.mode === "skirmish") {
    const report = g.intel[teamKey(bot.team)];
    const enemy = bot.target;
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
  let q = points[bot.objective];
  if (q.owner === bot.team && !q.contested && distance(bot, q) < 8) {
    const free = points.filter(
      (point) => point.owner !== bot.team || point.contested,
    );
    if (free.length) {
      q = free[(bot.id + Math.floor(g.time / 7)) % free.length];
      bot.objective = points.indexOf(q);
    }
  }
  return { x: q.x, z: q.z, stop: 4.7 };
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

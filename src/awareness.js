import {
  clamp,
  circleFree,
  distance,
  lineOfSight,
  local,
  surfaceHeight,
} from "./core.js?rev=20261216-r7";
import { canEngage, heavyHull, hullCenter } from "./armor.js?rev=20261216-r7";
import { DIFFICULTIES } from "./config.js?rev=20261216-r7";
import { carries } from "./modes.js?rev=20261216-r7";
import { notices, shareContact } from "./steering.js?rev=20261216-r7";

export function sightPoint(g, u) {
  if (u.chassis) return hullCenter(u);
  if (u === g.player)
    return { x: u.x + u.offsetX, y: u.y + u.eye, z: u.z + u.offsetZ };
  return { x: u.x, y: (u.y || 0) + 1.5 - (u.duck || 0), z: u.z };
}
export function visible(g, b, u) {
  if (
    u.chassis
      ? !canEngage(g, u, b.team)
      : u === g.player
        ? u.dead || u.ride || u.invulnerable > 0
        : !u.alive
  )
    return false;
  return lineOfSight(
    sightPoint(g, b),
    sightPoint(g, u),
    u.obstacles || g.world.obstacles,
  );
}

// An empty vehicle is scenery. Once boarded, the hull replaces the
// vulnerable pedestrian instead of becoming a second, overlapping target.
export function acquire(g, b) {
  let best = null,
    score = Infinity;
  function consider(u) {
    const d2 = (b.x - u.x) ** 2 + (b.z - u.z) ** 2 + (b.y - u.y) ** 2;
    const enabled = b.specialist && g.time >= b.arcAt;
    const reach = u.chassis ? (enabled ? 91 : 49) : 60;
    if (d2 > reach * reach) return;
    if (u.chassis && heavyHull(u) && !enabled) return;
    const d = Math.sqrt(d2);
    const priority =
      d *
      (b.target === u ? 0.79 : 1) *
      (u.chassis
        ? enabled
          ? u.chassis.combat
            ? 0.42
            : 0.64
          : 1.42
        : carries(g, u)
          ? 0.71
          : 1);
    if (priority >= score || !notices(g, b, u, d) || !visible(g, b, u)) return;
    best = u;
    score = priority;
  }
  for (const u of g.bots) if (u.team !== b.team && u.alive) consider(u);
  const p = g.player;
  if (b.team < 0 && !p.dead && !p.vehicle && p.invulnerable <= 0) consider(p);
  for (const v of g.world.fleet) if (canEngage(g, v, b.team)) consider(v);
  if (best !== b.target) {
    b.reaction =
      (b.team === 1 ? 0.58 : DIFFICULTIES[g.difficulty].reaction) +
      0.027 * (b.id % 4);
    b.burst = 0;
    b.arc = 0;
  }
  b.target = best;
  shareContact(g, b, best);
  return best;
}

function freePatch(g, b, c) {
  if (Math.max(Math.abs(c.x), Math.abs(c.z)) > g.world.limit - 5) return false;
  const ground = surfaceHeight(c.x, c.z);
  if (
    !circleFree(c.x, c.z, 0.62, g.world.navigable, ground) ||
    !circleFree(c.x, c.z, 0.53, g.world.mobile, ground)
  )
    return false;
  for (const u of g.bots) {
    if (!u.alive || u === b) continue;
    if (
      distance(u, c) < 1.76 ||
      (u.coverTime > 0 && u.coverDest && distance(u.coverDest, c) < 2.2)
    )
      return false;
  }
  return true;
}

export function seekCover(g, b, enemy) {
  let best = null,
    bestScore = Infinity;
  const from = sightPoint(g, enemy);
  // Copy local(): the spatial grid reuses its result on nested queries.
  const walls = new Set(
    local(g.world.colliders, b.x - 13, b.z - 13, b.x + 13, b.z + 13),
  );
  for (const wall of walls) {
    if (wall.disabled || wall.maxY - b.y < 1.12 || wall.minY - b.y > 0.64)
      continue;
    for (const x of [wall.minX - 0.85, wall.maxX + 0.85]) {
      for (const z of [wall.minZ - 0.85, wall.maxZ + 0.85]) {
        const c = { x, z },
          d = distance(b, c);
        if (d > 11 || d < 0.8) continue;
        const leavesZone =
          b.post &&
          distance(b, b.post) < b.post.radius &&
          distance(c, b.post) > b.post.radius;
        const cost = d + (leavesZone ? 3.8 : 0);
        if (cost >= bestScore || !freePatch(g, b, c)) continue;
        const y = surfaceHeight(x, z);
        if (lineOfSight(from, { x, y: y + 1.05, z }, g.world.colliders))
          continue;
        if (
          !lineOfSight(
            sightPoint(g, b),
            { x, y: y + 1.18, z },
            g.world.colliders,
          )
        )
          continue;
        best = c;
        bestScore = cost;
      }
    }
  }
  return best;
}

// Hold a burst if someone steps across it, then find a different patch.
// This also makes a human player moving through the formation feel present.
export function obstructed(g, b, u) {
  const dx = u.x - b.x,
    dz = u.z - b.z;
  const length2 = dx * dx + dz * dz;
  if (length2 < 1) return false;
  const from = sightPoint(g, b),
    to = sightPoint(g, u);
  function between(f) {
    const x = f.x - b.x,
      z = f.z - b.z;
    const t = (x * dx + z * dz) / length2;
    if (t <= 0 || t >= 1 || (x - dx * t) ** 2 + (z - dz * t) ** 2 > 0.31)
      return false;
    const y = from.y + (to.y - from.y) * t - f.y;
    return y > 0 && y < (f === g.player ? f.eye + 0.25 : 1.92 - (f.duck || 0));
  }
  if (b.team === 1 && !g.player.dead && !g.player.vehicle && between(g.player))
    return true;
  for (const f of g.bots)
    if (f !== b && f.team === b.team && f.alive && between(f)) return true;
  return false;
}
export function sidestep(g, b, enemy) {
  if (b.coverTime > 0 || b.assisting || g.player.medic === b || carries(g, b))
    return;
  const d = Math.max(1, distance(b, enemy));
  for (const sign of [b.id % 2 ? 1 : -1, b.id % 2 ? -1 : 1]) {
    const c = {
      x: b.x + (sign * 3.3 * (b.z - enemy.z)) / d,
      z: b.z - (sign * 3.3 * (b.x - enemy.x)) / d,
    };
    if (
      !freePatch(g, b, c) ||
      !lineOfSight(sightPoint(g, b), { ...c, y: b.y + 1.2 }, g.world.obstacles)
    )
      continue;
    b.coverDest = c;
    b.coverTime = 1.2;
    b.navTime = 0;
    return;
  }
}

export function hazardEscape(g, b) {
  // React only to a nearby, visible in-game hazard; pick a free exit,
  // not its future landing point. The normal route and speed still apply.
  for (const hazard of g.grenades) {
    if (hazard.source === g.player && b.team === 1) continue;
    const at = hazard.mesh.position,
      d = distance(b, at);
    if (
      hazard.fuse > 1.85 ||
      d > 8.5 ||
      Math.abs(b.y - at.y) > 3.5 ||
      !lineOfSight(sightPoint(g, b), at, g.world.obstacles)
    )
      continue;
    const theta = Math.atan2(b.x - at.x, b.z - at.z);
    const r = clamp(11 - d, 4, 10);
    for (const turn of [0, -0.57, 0.57, -1.18, 1.18]) {
      const x = b.x + r * Math.sin(theta + turn),
        z = b.z + r * Math.cos(theta + turn);
      if (
        freePatch(g, b, { x, z }) &&
        lineOfSight(sightPoint(g, b), { x, y: b.y + 1, z }, g.world.obstacles)
      )
        return { x, z, until: g.time + hazard.fuse + 0.18 };
    }
  }
  return null;
}

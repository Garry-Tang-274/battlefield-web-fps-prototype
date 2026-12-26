// A radio mast anchors new infantry lives; a standing soldier never moves
// when the post comes online. Keep a separate charge for the player.
import { distance, lineOfSight } from "./core.js?rev=20261226-r1";

export const LINK_TIME = 3;
export const OVERRUN_TIME = 2.5;

export function insideObjective(g, at) {
  const inZone = (q) => distance(at, q) < (q.radius ?? 8) + 4;
  if (g.escort)
    return g.escort.lanes.some(
      (q) => !q.locked && (inZone(q) || (q.relay && inZone(q.relay))),
    );
  if (g.salvage) return g.salvage.depots.some(inZone);
  if (g.signal)
    return (
      Math.hypot(at.x, Math.abs(at.z) - 46) < 12 ||
      (!g.signal.carrier && distance(at, g.signal) < 9)
    );
  return (
    (g.mode === "conquest" || g.mode === "breakthrough") &&
    g.world.points.some(inZone)
  );
}

function live(v) {
  return v.enabled && !v.destroyed && v.team < 0 && v.altitude < 12;
}

export function unsafe(g, at) {
  const radius = g.teamSize > 6 ? 24 : 17;
  if (g.bots.some((b) => b.team < 0 && b.alive && distance(b, at) < radius))
    return true;
  if (g.world.fleet.some((v) => live(v) && distance(v, at) < radius))
    return true;
  return !!g.grenades?.some((f) => !f.smoke && distance(f.at, at) < 12);
}

export function linkPost(g, at) {
  Object.assign(at, {
    yaw: g.player.yaw,
    lane: g.axis,
    stage: g.stage,
    nextLink: g.time + LINK_TIME,
    personal: true,
    squad: 2,
    users: 0,
    count: 3,
    overrun: 0,
    jammed: false,
  });
}

// A nearby patrol jams a post. To dismantle it they must reach the mast,
// not just stand behind a building, and hold it uncontested.
export function updatePost(g, at) {
  if (at.stage !== g.stage && g.mode === "breakthrough") return "line";
  const antenna = { x: at.x, y: at.y + 0.76, z: at.z };
  const onSite = (u) =>
    distance(u, at) < 5 &&
    Math.abs(u.y - at.y) < 2 &&
    lineOfSight(antenna, { x: u.x, y: u.y + 0.8, z: u.z }, g.world.obstacles);
  let hostile = false,
    guarded = !g.player.dead && onSite(g.player);
  for (const b of g.bots) {
    if (!b.alive || !onSite(b)) continue;
    if (b.team === 1) guarded = true;
    else hostile = true;
  }
  if (hostile && !guarded) {
    at.since ??= g.time;
    at.overrun = (g.time - at.since) / OVERRUN_TIME;
    if (at.overrun >= 1) return "lost";
  } else {
    at.since = null;
    at.overrun = 0;
  }
  at.jammed = unsafe(g, at) || insideObjective(g, at);
  return null;
}

export function exposedPost(g, at, strength, radius) {
  const beacon = g.field.station;
  if (beacon?.id !== "post" || !(strength > 0 && radius > 0)) return false;
  const antenna = { x: beacon.x, y: beacon.y + 0.6, z: beacon.z };
  const d = Math.hypot(at.x - antenna.x, at.z - antenna.z, at.y - antenna.y);
  return (
    strength * (1 - d / radius) > 45 &&
    lineOfSight(at, antenna, g.world.colliders)
  );
}

// Commit only after a live check found a free spot. A deploy, revive,
// bay transfer or lane change elsewhere doesn't consume a return.
export function usePost(g, b = null) {
  const at = g.field.station;
  if (b) {
    at.squad--;
    at.users |= 1 << b.id;
    g.stats.score += 25;
    g.stats.support += 25;
  } else at.personal = false;
  at.count--;
  at.nextLink = g.time + 1.5;
  if (!at.count) g.field.station = null;
}

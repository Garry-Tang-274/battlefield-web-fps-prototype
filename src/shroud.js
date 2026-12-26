// Armour smoke is real concealment, not damage immunity. An oncoming
// projectile or a second spotter at the flank is still a live threat.
import { castWorld, surfaceHeight } from "./core.js?rev=20261226-r3";
import { releaseSmoke, screened } from "./smoke.js?rev=20261226-r3";

export const SHROUD_DELAY = 28;
export const rack = (v) =>
  !!v &&
  !v.dummy &&
  !v.chassis.air &&
  !!(v.chassis.armored || v.chassis.combat);
export const rackTime = (g, v) => Math.max(0, (v.power.shroudAt || 0) - g.time);

export function chargeSource(g) {
  const v = g.player.ride;
  if (!v || v.destroyed || g.player.dead) return null;
  let soonest = null;
  for (const b of g.bots) {
    if (b.team < 0 && b.alive && b.target === v && b.arc > (soonest?.arc || 0))
      soonest = b;
  }
  return soonest;
}
export function alarmHeading(p, source) {
  const rad = Math.atan2(source.x - p.x, p.z - source.z) + p.yaw;
  return (Math.round((rad * 4) / Math.PI) * Math.PI) / 4;
}
export function eject(g, v, threat = null) {
  if (!rack(v) || !v.enabled || v.destroyed || rackTime(g, v) > 0) return null;
  const at = { x: v.x, y: v.y + v.chassis.roof * 0.56, z: v.z };
  const angle = threat
    ? Math.atan2(v.x - threat.x, v.z - threat.z)
    : g.player.yaw;
  const dir = { x: -Math.sin(angle), y: 0, z: -Math.cos(angle) };
  // Keep a steep sight line inside the smoke rather than firing the
  // screen six metres past the observer's view of the roof.
  const horizontal = threat
    ? Math.hypot(v.x - threat.x, v.z - threat.z)
    : Infinity;
  const rise = (threat?.y ?? at.y) - at.y;
  const distance = Math.min(
    5.9,
    horizontal * 0.64,
    rise > 0 ? (horizontal * 1.75) / rise : Infinity,
  );
  const hit = castWorld(at, dir, v.obstacles, distance, 0.1, surfaceHeight);
  const reach = hit ? Math.max(0, hit.distance - 0.28) : distance;
  const x = v.x + dir.x * reach,
    z = v.z + dir.z * reach;
  const point = { x, y: Math.max(surfaceHeight(x, z), v.y - 0.9), z };
  const c = releaseSmoke(g, point, !!v.ai, true);
  if (!c) return null;
  v.power.shroudAt = g.time + SHROUD_DELAY;
  return point;
}

// AI returns a screen after serious damage. React to the impact's
// bearing, not a hidden enemy's new location or a player's input.
export function rallyScreen(g, v, origin, loss, cast = null) {
  if (!v.ai || !origin || !rack(v) || !v.health || rackTime(g, v) > 0)
    return null;
  // Count a short burst of direct fire as one threat. Splash and barrage
  // hits still need to pass the original threshold on their own.
  if (loss < 55) {
    if (!cast?.v || cast.special || cast.rack) return null;
    const hits = v.power.shroudHits;
    while (hits.length && g.time - hits[0].time > 0.5) hits.shift();
    hits.push({ time: g.time, loss });
    if (hits.reduce((sum, hit) => sum + hit.loss, 0) < 55) return null;
  }
  if (
    v.health > v.chassis.health * 0.55 ||
    g.smoke.some((c) => Math.hypot(v.x - c.x, v.z - c.z) < 10) ||
    screened(g, { x: v.x, y: v.y + v.chassis.roof * 0.56, z: v.z }, origin)
  )
    return null;
  return eject(g, v, origin);
}

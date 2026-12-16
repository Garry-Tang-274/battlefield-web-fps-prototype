import {
  castWorld,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261216-r7";
import { GEAR, RIFT } from "./config.js?rev=20261216-r7";

// Arcade damage classes. Every route, including AI, goes through this rule.
// Light hits can make sparks, but they cannot chip away a heavy health bar.
export const heavyHull = (v) => !!(v.chassis.armored || v.chassis.combat);
export function hullLoss(g, v, amount, source, kind) {
  if (!v.enabled || v.destroyed || !(amount > 0)) return 0;
  const p = g.player;
  if (source && (source === p ? 1 : source.team) === v.team) return 0;
  if (p.ride === v && p.invulnerable > 0 && source) return 0;
  if (v.chassis.walker && v.brace === 1 && kind !== "collision") amount *= 0.67;
  if (kind === "light") {
    if (heavyHull(v)) return 0;
    // A few stray hits shouldn't make a buggy useless.
    return amount * (v.chassis.bike ? 0.47 : 0.26);
  }
  if (kind === "blast") return amount * (heavyHull(v) ? 0.14 : 0.76);
  if (kind === "pulse" && heavyHull(v)) return amount * 0.43;
  return amount;
}

export function hullCenter(v) {
  return { x: v.x, y: v.y + v.chassis.roof * 0.56, z: v.z };
}

export function canEngage(g, v, team) {
  if (!v.enabled || v.destroyed || v.team === team) return false;
  if (v.ai) return true;
  return g.player.ride === v && !g.player.dead && g.player.invulnerable <= 0;
}

// Pick a visible enemy hull near the reticle. A direct hit wins; the small
// allowance is for a distant moving silhouette, not for looking through walls.
export function riftFocus(g, origin, dir) {
  const range = GEAR[RIFT].range;
  const hit = castWorld(
    origin,
    dir,
    g.world.obstacles,
    range,
    0,
    surfaceHeight,
  );
  const car = hit?.collider.vehicle;
  if (car) return canEngage(g, car, 1) ? car : null;
  let best = null,
    error = 0.043;
  for (const v of g.world.fleet) {
    if (!canEngage(g, v, 1)) continue;
    const pt = hullCenter(v);
    const dx = pt.x - origin.x,
      dy = pt.y - origin.y,
      dz = pt.z - origin.z;
    const depth = dir.x * dx + dir.y * dy + dir.z * dz;
    if (depth < 1 || depth > range) continue;
    const sin =
      Math.hypot(dx - dir.x * depth, dy - dir.y * depth, dz - dir.z * depth) /
      depth;
    if (sin < error && lineOfSight(origin, pt, v.obstacles)) {
      error = sin;
      best = v;
    }
  }
  return best;
}

// A visible charge gives the player time to move away. Only specialists
// may reserve a contact; every bot rechecks sight before it can finish.
export function pendingArc(g, b, enemy, dt) {
  if (
    !b.specialist ||
    !enemy?.chassis ||
    !canEngage(g, enemy, b.team) ||
    b.reaction > 0 ||
    b.assistTime > 0 ||
    (b.underFire > 0 && b.health < 40) ||
    g.time < b.arcAt
  ) {
    b.arc = 0;
    return false;
  }
  if (!b.arc) {
    let active = 0;
    for (const mate of g.bots)
      if (
        mate.team === b.team &&
        mate.alive &&
        mate.target === enemy &&
        mate.arc > 0
      )
        active++;
    if (active >= 2) return false;
  }
  b.arc += dt;
  if (b.arc < 1.18) return false;
  b.arc = 0;
  b.arcAt = g.time + 8.4;
  b.lastFired = g.time;
  return true;
}

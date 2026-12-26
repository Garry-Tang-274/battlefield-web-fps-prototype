import {
  castWorld,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r3";
import { GEAR, RIFT } from "./config.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";
import { hullFace } from "./hull-fault.js?rev=20261226-r3";
import { interference } from "./decoys.js?rev=20261226-r3";

// Arcade damage classes. Every route, including AI, goes through this rule.
// Light hits can make sparks, but they cannot chip away a heavy health bar.
export const heavyHull = (v) => !!(v.chassis.armored || v.chassis.combat);

// Resolve the mount before the target's armour. Area damage keeps its full
// effect on light vehicles, but cannot replace deliberately loading AP.
// Use the seat recorded at launch, including a Kite's independent gunner.
export function mountedLoss(cast, target, amount) {
  if (cast.ap) return amount;
  const impact = amount * 1.24;
  if (cast.rack || !heavyHull(target)) return impact;
  const { id, chassis } = cast.v;
  // Light pulses have their own reduction in hullLoss. Keep the two
  // dedicated rocket barrages separate from rapid direct-fire weapons.
  if (!chassis.combat || (chassis.artillery && cast.special)) return impact;
  if (cast.special) return impact * 0.48;
  if (chassis.artillery || (id === "kite" && !cast.forwardSeat))
    return impact * 0.62;
  return impact * 0.75;
}

// A blocked round sheds a brief, harmless metal streak. Clip it against the
// actual walls and relief rather than drawing a second shot through cover.
export function deflection(at, incoming, normal, walls) {
  const dot =
    incoming.x * normal.x + incoming.y * normal.y + incoming.z * normal.z;
  if (dot >= 0) return null;
  const d = {
    x: incoming.x - 2 * dot * normal.x,
    y: incoming.y - 2 * dot * normal.y,
    z: incoming.z - 2 * dot * normal.z,
  };
  const from = {
    x: at.x + 0.022 * normal.x,
    y: at.y + 0.022 * normal.y,
    z: at.z + 0.022 * normal.z,
  };
  const length =
    castWorld(from, d, walls, 18, 0, surfaceHeight)?.distance ?? 18;
  if (length < 0.3) return null;
  return { from, dir: d, length };
}
// Penetrators reward a flank. Only tracked hulls have directional
// plates. The range dummy keeps its calibrated three-cell practice cycle.
const protection = {
  ap: { front: 0.86, side: 1.1, rear: 1.26 },
  rift: { front: 1, side: 1.15, rear: 1.4 },
};
export function armorFace(v, from) {
  return v?.chassis.tracked && !v.dummy ? hullFace(v, from) : null;
}
export function hullLoss(g, v, amount, source, kind, cast = null) {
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
  if (kind === "rift" || (kind === "siege" && cast?.ap)) {
    const face = armorFace(v, cast?.origin ?? source);
    if (face) return amount * protection[kind === "rift" ? "rift" : "ap"][face];
  }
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
  const v = riftSight(g, origin, dir);
  return interference(g, v) ? null : v;
}
export function riftSight(g, origin, dir) {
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
  if (car)
    return canEngage(g, car, 1) && !screened(g, origin, hullCenter(car))
      ? car
      : null;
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
    // A constant angle alone lets a 190 m shot lock eight metres off
    // centre. Cap only the assist; a direct silhouette hit still wins.
    const miss = Math.hypot(
      dx - dir.x * depth,
      dy - dir.y * depth,
      dz - dir.z * depth,
    );
    const angle = miss / depth;
    if (
      miss <= 3.5 &&
      angle < error &&
      !screened(g, origin, pt) &&
      lineOfSight(origin, pt, v.obstacles)
    ) {
      error = angle;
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
    interference(g, enemy) > 0 ||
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
  b.report = { x: b.x, y: b.y + 1.4, z: b.z };
  return true;
}

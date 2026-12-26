import { clamp, lineOfSight } from "./core.js?rev=20261226-r3";
import { hullCenter } from "./armor.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";

// Share the last observed position, never a target handle. A small allowance
// for a distant silhouette still requires a clear ray through the reticle.
export function designate(g, origin, dir, trace) {
  const was = trace.target || trace.env?.collider.vehicle;
  let subject = was;
  if (!subject) {
    let best = Infinity;
    for (const b of g.bots) {
      if (!b.alive || b.team !== -1) continue;
      const dx = b.x - origin.x,
        dy = b.y + 1.3 - (b.duck || 0) - origin.y,
        dz = b.z - origin.z;
      const depth = dx * dir.x + dy * dir.y + dz * dir.z;
      if (depth < 1 || depth > trace.length) continue;
      const miss = Math.hypot(
        dx - dir.x * depth,
        dy - dir.y * depth,
        dz - dir.z * depth,
      );
      if (miss >= Math.min(1.28, 0.46 + depth * 0.012) || miss / depth >= best)
        continue;
      const point = { x: b.x, y: origin.y + dy, z: b.z };
      if (
        !lineOfSight(origin, point, g.world.obstacles) ||
        screened(g, origin, point)
      )
        continue;
      best = miss / depth;
      subject = b;
    }
  }
  if (!subject || subject.team !== -1) return null;
  const hull = !!subject.chassis;
  const at = hull
    ? hullCenter(subject)
    : {
        x: subject.x,
        y: subject.y + 1.38 - (subject.duck || 0),
        z: subject.z,
      };
  if (screened(g, origin, at)) return null;
  const until = g.time + 5;
  subject.tagUntil = Math.max(subject.tagUntil || 0, until);
  g.spot = { ...at, until, team: 1, hull };
  return g.spot;
}

// Project only onto the actual travelled segment. A wall between the line
// and a bystander absorbs the cue even when the round passes the wall's edge.
export function nearPass(g, eye, origin, dir, length, min = 0.6) {
  const dx = eye.x - origin.x,
    dy = eye.y - origin.y,
    dz = eye.z - origin.z;
  const t = dx * dir.x + dy * dir.y + dz * dir.z;
  if (t < min || t >= length) return null;
  const d2 = dx * dx + dy * dy + dz * dz - t * t;
  if (d2 > 2.25 * 2.25) return null;
  const pos = {
    x: origin.x + dir.x * t,
    y: origin.y + dir.y * t,
    z: origin.z + dir.z * t,
  };
  if (!lineOfSight(eye, pos, g.world.obstacles)) return null;
  return {
    pos,
    gain: clamp(0.435 - 0.148 * Math.sqrt(Math.max(0, d2)), 0.08, 0.42),
  };
}

export function applyPressure(g, u, amount, fromPlayer = false) {
  // Nine pellets at the same instant make one near-pass, not nine. A
  // stronger direct hit is still allowed to supersede the earlier graze.
  const fresh = g.time - (u.stressAt ?? -99) >= 0.045;
  const existing = fresh ? 0 : u.stressPeak;
  if (existing >= amount) return;
  u.pressure = Math.min(1, (u.pressure || 0) + amount - existing);
  u.stressAt = g.time;
  u.stressPeak = amount;
  if (fromPlayer && u.pressure > 0.42) u.pinnedUntil = g.time + 2.3;
}

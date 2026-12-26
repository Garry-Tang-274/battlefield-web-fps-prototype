import { clamp, lineOfSight, local } from "./core.js?rev=20261226-r1";

// The exposed fraction of a stance, not a binary test at the eyes.
// The hips stay over the feet during a lean. The weights sum to one so a
// fully exposed actor takes exactly the weapon's normal splash damage.
export function exposure(from, unit, obstacles) {
  const height = unit.eye ?? 1.5 - (unit.duck || 0);
  const head = {
    x: unit.x + (unit.offsetX || 0),
    y: unit.y + height,
    z: unit.z + (unit.offsetZ || 0),
  };
  const shoulders = {
    x: unit.x + (unit.offsetX || 0) * 0.65,
    y: unit.y + height * 0.72,
    z: unit.z + (unit.offsetZ || 0) * 0.65,
  };
  const legs = { x: unit.x, y: unit.y + height * 0.31, z: unit.z };
  return (
    (lineOfSight(from, head, obstacles) ? 0.2 : 0) +
    (lineOfSight(from, shoulders, obstacles) ? 0.55 : 0) +
    (lineOfSight(from, legs, obstacles) ? 0.25 : 0)
  );
}

// Collect all exposed surfaces *before* knocking down a barricade or
// lighting a barrel. A blast cannot see a new opening of its own making.
// local() borrows a scratch array; the sight tests below reuse that grid.
export function blastProps(walls, at, strength, radius, scale = 1) {
  const hits = [];
  const nearby = new Set(
    local(walls, at.x - radius, at.z - radius, at.x + radius, at.z + radius),
  );
  for (const b of nearby) {
    if (b.disabled || !(b.crate || b.barrel)) continue;
    const face = {
      x: clamp(at.x, b.minX, b.maxX),
      y: clamp(at.y, b.minY, b.maxY),
      z: clamp(at.z, b.minZ, b.maxZ),
    };
    const d = Math.hypot(face.x - at.x, face.y - at.y, face.z - at.z);
    if (d >= radius * (b.barrel ? 0.75 : 1) || !lineOfSight(at, face, walls))
      continue;
    const amount = strength * (b.barrel ? 1 : scale * (1 - d / radius));
    hits.push({ collider: b, amount });
  }
  return hits;
}

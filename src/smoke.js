// A low, expanding volume. Sights, observers and the renderer share the same
// ellipsoid. The gas conceals but does not stop rounds or blast damage.
export const SMOKE_LIFE = 14;
export const CLOUD_HEIGHT = 0.61;
export const MAX_CLOUDS = 8;

export function releaseSmoke(g, at, ai = false, armor = false) {
  if (g.smoke.length >= MAX_CLOUDS) {
    if (ai) return null;
    const old = g.smoke.findIndex((c) => c.ai);
    g.smoke.splice(Math.max(0, old), 1);
  }
  const c = {
    ai,
    armor,
    seed: Math.sin(at.x * 7.53 + at.z * 2.21 + g.time * 0.785),
    x: at.x,
    base: at.y,
    z: at.z,
    start: g.time,
    until: g.time + (armor ? 7.5 : SMOKE_LIFE),
  };
  g.smoke.push(c);
  grow(c, g.time);
  return c;
}

function grow(c, time) {
  const age = Math.max(0, time - c.start);
  const rise = 1 - Math.exp(-age * (c.armor ? 8.5 : 1.75));
  c.radius = 0.48 + rise * (4.7 + c.seed * 0.235) + age * 0.063;
  c.y = c.base + c.radius * (0.32 + c.seed * 0.033) + age * 0.022;
  c.density = Math.min(
    1,
    age * (c.armor ? 9 : 3),
    Math.max(0, (c.until - time) / (c.armor ? 2 : 3.2)),
  );
}

export function smokeStep(g) {
  for (let i = g.smoke.length - 1; i >= 0; i--) {
    const c = g.smoke[i];
    if (g.time >= c.until) g.smoke.splice(i, 1);
    else grow(c, g.time);
  }
}

export function screened(g, from, to) {
  if (!g.smoke?.length) return false;
  const dx = to.x - from.x,
    dy = to.y - from.y,
    dz = to.z - from.z;
  const metres = Math.sqrt(dx * dx + dy * dy + dz * dz);
  // A silhouette at arm's length is still visible, even in overlapping clouds.
  if (metres < 2.1) return false;
  const vy = dy / CLOUD_HEIGHT;
  const a = dx * dx + vy * vy + dz * dz;
  let veil = 0;
  for (const c of g.smoke) {
    if (!c.density) continue;
    const x = from.x - c.x,
      y = (from.y - c.y) / CLOUD_HEIGHT,
      z = from.z - c.z;
    const t = -(x * dx + y * vy + z * dz) / a;
    const d2 = x * x + y * y + z * z - t * t * a;
    const r2 = c.radius * c.radius;
    if (d2 >= r2) continue;
    const span = Math.sqrt((r2 - d2) / a);
    const length = Math.min(1, t + span) - Math.max(0, t - span);
    if (length <= 0) continue;
    veil += length * metres * c.density * Math.min(1, 2.4 * (1 - d2 / r2));
    if (veil >= 2.1) return true;
  }
  return false;
}

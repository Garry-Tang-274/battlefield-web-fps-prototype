// The light pairs break RIFT guidance only. An aircraft remains visible
// to spotters, gunners and shells, and already applied damage stands.
export const FLARE_HEIGHT = 4;
// A gunship that responds to the first hit must still have a short
// escape window when the attacker's automatic reload finishes.
export const FLARE_BURN = 3.2;
export const FLARE_DELAY = 23;

export function flareCharge(g, v) {
  const pack = v?.power?.decoys;
  return pack ? Math.max(0, pack.at + FLARE_DELAY - g.time) : 0;
}
export function interference(g, v) {
  const pack = v?.power?.decoys;
  return pack ? Math.max(0, pack.at + FLARE_BURN - g.time) : 0;
}

export function releaseFlares(g, v) {
  if (
    !v?.enabled ||
    !v.chassis.air ||
    v.destroyed ||
    v.altitude < FLARE_HEIGHT ||
    flareCharge(g, v)
  )
    return null;
  const { x, y, z, yaw, speed, vertical, airDrift } = v;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const pack = (v.power.decoys = {
    at: g.time,
    x,
    y,
    z,
    yaw,
    vx: -s * speed + c * airDrift,
    vy: vertical,
    vz: -c * speed - s * airDrift,
  });
  let broken = 0;
  for (const b of g.bots) {
    if (b.team !== v.team && b.alive && b.target === v && b.arc > 0) {
      b.arc = 0;
      broken++;
    }
  }
  return { pack, broken };
}

// The gunship's receiver needs a sustained signal. No access to the
// player's mouse or reticle. A real RIFT impact can also trigger a salvo.
export function reactToCharge(g, v) {
  if (
    !v.ai ||
    !v.chassis.air ||
    v.destroyed ||
    v.returning ||
    v.altitude < FLARE_HEIGHT ||
    flareCharge(g, v)
  )
    return null;
  if (
    g.bots.some(
      (b) => b.alive && b.team !== v.team && b.target === v && b.arc >= 0.57,
    )
  )
    return releaseFlares(g, v);
  return null;
}

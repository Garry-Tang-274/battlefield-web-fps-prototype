import { castWorld, damp, clamp, lineOfSight } from "./core.js?rev=20261226-r1";
import { armed } from "./gunplay.js?rev=20261226-r1";

// Pull a long weapon back at the wall rather than poking the muzzle into it.
// No input or aim changes here. A stable sight above a ledge or a deliberate
// lean around a jamb gives the forward hand a physical rest.
export function shoulders(p, eye, dir, dt, walls) {
  const free =
    p.grounded &&
    !p.swimming &&
    !p.prone &&
    !p.slide &&
    !p.rescuing &&
    !p.para &&
    !p.dive &&
    !p.vault &&
    !p.stanceTime &&
    !p.prepare &&
    !p.using &&
    !p.operating &&
    !p.grenadeTime &&
    !p.meleeTime &&
    !p.reloadTime &&
    !p.switchTime &&
    p.fieldTime <= 0.16;
  let pull = 0,
    support = "";
  if (free) {
    const short = p.weapon === 4;
    const reach =
      (short ? 0.58 : p.weapon === 1 ? 0.83 : 1.03) + armed(p).extension;
    const wall = castWorld(eye, dir, walls, reach, 0.048);
    if (wall) pull = clamp((reach - wall.distance) / (reach - 0.34), 0, 1);
    else if (
      !short &&
      p.weapon < 4 &&
      p.ads > 0.6 &&
      Math.hypot(p.vx, p.vz) < 0.95 &&
      Math.abs(dir.y) < 0.52
    ) {
      const hand = { x: eye.x, y: eye.y - 0.59, z: eye.z };
      const sill = castWorld(hand, dir, walls, 1.16, 0.015);
      if (sill && usable(sill)) {
        const gap = eye.y + dir.y * sill.distance - sill.collider.maxY;
        if (gap > 0.052 && gap < 0.6) support = "sill";
      }
      if (!support && Math.abs(p.lean) > 0.5) {
        const inset = 0.33 * Math.sign(p.lean);
        hand.x -= Math.cos(p.yaw) * inset;
        hand.z += Math.sin(p.yaw) * inset;
        hand.y = eye.y - 0.14;
        const edge = castWorld(hand, dir, walls, 1.04, 0.034);
        if (edge && usable(edge)) support = "corner";
      }
    }
  }
  p.close = damp(p.close, pull, 18, dt);
  p.rest = support;
  p.braced = damp(p.braced, support ? 1 : 0, support ? 13 : 25, dt);
}
function usable(hit) {
  const b = hit.collider;
  return (
    !b.vehicle &&
    !b.barrel &&
    !b.ground &&
    !b.gate &&
    !b.airdrop &&
    hit.distance > 0.08
  );
}

export const STRIKE = 0.52;
export const CONTACT_AT = 0.096;
// At full extension, resolve against a vertical torso, not a cylinder of
// unlimited height. Cover and a friendly in the swing can stop it.
export function strikeTarget(origin, direction, units, walls) {
  let selected = null,
    best = 2.38;
  for (const u of units) {
    if (!u.alive) continue;
    const feet = u.y ?? 0;
    const at = {
      x: u.x,
      y: clamp(origin.y, feet + 0.69, feet + 1.62 - (u.duck || 0)),
      z: u.z,
    };
    const x = at.x - origin.x,
      y = at.y - origin.y,
      z = at.z - origin.z;
    const distance = Math.hypot(x, y, z);
    if (distance >= best) continue;
    const alignment =
      (direction.x * x + direction.y * y + direction.z * z) /
      Math.max(0.01, distance);
    if (alignment < 0.68 || !lineOfSight(origin, at, walls)) continue;
    selected = { u, at };
    best = distance;
  }
  return selected?.u.team === -1 ? selected : null;
}

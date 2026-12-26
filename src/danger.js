import { clamp, lineOfSight } from "./core.js?rev=20261226-r1";
import { CONTACT_AT } from "./close-quarters.js?rev=20261226-r1";

// A warning describes a live projectile at its current position. The player
// gets neither a through-wall locator nor the AI's predicted landing point.
const reach = 2.34;
export function canSwing(p) {
  return (
    !p.dead &&
    !p.vehicle &&
    !p.para &&
    !p.vault &&
    !p.dive &&
    !p.rescuing &&
    !p.operating &&
    !p.switchTime &&
    !(p.fieldTime > 0.16) &&
    !p.meleeTime &&
    !p.grenadeTime
  );
}
export function nearbyFrag(g, contact = false) {
  const p = g.player;
  if (!g.grenades.length || p.dead || p.vehicle || p.para) return null;
  let best = null,
    priority = Infinity;
  for (const prop of g.grenades) {
    if (
      prop.smoke ||
      prop.fuse <= 0 ||
      (prop.source !== p && prop.source?.team !== -1)
    )
      continue;
    // Do not sound the alarm for the opening flight of our own throw or
    // a recently batted grenade. A bounce off the wall is an exception.
    const { at, fuse } = prop;
    if (
      prop.source === p &&
      !prop.bounces &&
      fuse > (prop.returnedAt ?? 2.8) - 0.45
    )
      continue;
    const dx = at.x - p.x,
      dz = at.z - p.z;
    const ground = Math.hypot(dx, dz);
    const height = at.y - p.y;
    const d = Math.hypot(ground, height - p.eye);
    if (d > 10.5 || Math.abs(height) > 5.5) continue;
    const angle = Math.atan2(dx, -dz) + p.yaw;
    const inReach =
      !prop.returnedAt &&
      ground <= reach &&
      height > -0.36 &&
      height < p.eye + 0.38 &&
      (ground < 0.8 || Math.cos(angle) > 0.24);
    if (contact && !inReach) continue;
    const urgency = fuse + d * 0.09 - (inReach ? 0.55 : 0);
    if (urgency >= priority) continue;
    const eye = {
      x: p.x + (p.offsetX || 0),
      y: p.y + p.eye,
      z: p.z + (p.offsetZ || 0),
    };
    if (!lineOfSight(eye, at, g.world.obstacles)) continue;
    // A shoulder leaning around a corner cannot pull a grenade through it.
    if (
      inReach &&
      !lineOfSight(
        { x: p.x, y: p.y + Math.min(1, p.eye), z: p.z },
        at,
        g.world.obstacles,
      )
    ) {
      if (contact) continue;
      best = { prop, angle, canReturn: false };
    } else
      best = {
        prop,
        angle,
        canReturn:
          inReach && fuse > CONTACT_AT + 0.09 && canSwing(p) && !p.prepare,
      };
    priority = urgency;
  }
  return best;
}

// Only a nearby, live teammate who can see the same grenade can call
// it out. Use the player's existing warning radius, never a predicted arc.
export function shoutWarning(g) {
  const { prop } = nearbyFrag(g) ?? {};
  if (!prop || prop.warned || prop.source === g.player || prop.fuse < 0.58)
    return false;
  for (const b of g.bots) {
    if (
      b.team !== 1 ||
      !b.alive ||
      b.passenger ||
      b.insertion ||
      Math.hypot(b.x - g.player.x, b.z - g.player.z, b.y - g.player.y) > 16
    )
      continue;
    const eye = { x: b.x, y: b.y + 1.5 - (b.duck || 0), z: b.z };
    if (!lineOfSight(eye, prop.at, g.world.obstacles)) continue;
    prop.warned = true;
    return true;
  }
  return false;
}

// Resolve at the same contact tick as a melee strike. Redirect the original
// object: no teleport, extra ammunition, velocity from a target or new fuse.
export function returnFrag(g) {
  const live = nearbyFrag(g, true);
  if (!live) return false;
  const { player: p } = g,
    { prop } = live;
  prop.v.x = -Math.sin(p.yaw) * 18;
  prop.v.z = -Math.cos(p.yaw) * 18;
  prop.v.y = 5.8 + clamp(p.pitch, -0.45, 0.72) * 6.4;
  prop.returnedAt = prop.fuse;
  prop.atRest = false;
  prop.support = null;
  prop.bounces = 0;
  prop.counter = prop.source !== p;
  prop.source = p;
  return true;
}

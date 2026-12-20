// A one-pass engineering flight. Plan against the static survey, never
// against enemy positions. The pilot gets a fixed heading and five release
// slots: occluded drops are skipped, not retargeted to the next soldier.
import {
  castWorld,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261220-r1";
import { flooded } from "./theatre.js?rev=20261220-r1";
import { applyPressure } from "./contact.js?rev=20261220-r1";

export const RUN_RADIUS = 9,
  PASS_SPEED = 54,
  FALL = 0.74;
const STEP = 8,
  HIGH = 49;
const down = { x: 0, y: -1, z: 0 };

function pad(world, x, z) {
  if (Math.max(Math.abs(x), Math.abs(z)) > world.limit - 1 || flooded(x, z))
    return null;
  const y = surfaceHeight(x, z);
  const roof = castWorld({ x, y: 64, z }, down, world.colliders, 64 - y - 0.1);
  if (roof && !roof.collider.barricade) return null;
  return { x, y: roof?.collider.maxY ?? y, z };
}

export function runPlan(g, plan, dx, dz) {
  const { x, z } = plan;
  plan.dx = dx;
  plan.dz = dz;
  for (let i = -2; i <= 2; i++) {
    const site = pad(g.world, x + dx * STEP * i, z + dz * STEP * i);
    if (site)
      plan.sites.push({ ...site, delay: ((i + 2) * STEP) / PASS_SPEED });
  }
  if (plan.sites.length < 3) plan.reason = "航路受阻 / NEED OPEN SKY";
  else {
    plan.y = surfaceHeight(x, z);
    const first = plan.sites[0].delay;
    for (const q of plan.sites) q.delay -= first;
    plan.lead = 2 * STEP - PASS_SPEED * first;
  }
  return plan;
}

// Shared position for the model, engine Doppler and falling pods. The run
// is level through the release corridor, then climbs and banks out to sea.
export function passPoint(f, t, out = {}) {
  const d = PASS_SPEED * t - f.lead;
  const climb = t > 0 ? Math.max(0, t - 0.72) : Math.min(0, t + 1.32);
  const bend = climb > 0 ? Math.min(4, climb) : 0;
  const drift = bend * bend * 5.6;
  const lateral = 11.2 * bend;
  out.x = f.x + f.dx * d - f.dz * drift;
  out.z = f.z + f.dz * d + f.dx * drift;
  out.y = HIGH + climb * climb * (climb > 0 ? 4.4 : 2.3);
  out.speed = Math.hypot(PASS_SPEED, lateral);
  out.vertical = climb * (climb > 0 ? 8.8 : 4.6);
  out.yaw = Math.atan2(
    -f.dx * PASS_SPEED + f.dz * lateral,
    -f.dz * PASS_SPEED - f.dx * lateral,
  );
  out.bank = -Math.min(0.79, bend * 0.9);
  return out;
}

export function podPoint(f, q, left, out) {
  const t = 1 - left / FALL;
  out.x = q.x - f.dx * PASS_SPEED * left;
  out.z = q.z - f.dz * PASS_SPEED * left;
  out.y = q.y + 0.42 + (HIGH - q.y - 0.42) * (1 - t * (0.36 + 0.64 * t));
  return out;
}

// A pressure front breaks cover and interrupts exposed weapons. No direct
// damage, no reward for firing blindly, no changes to mobile hull momentum
// or projectiles already fired. Resolve occlusion before removing cover.
export function shockFront(g, at) {
  const { bots, world: w, time } = g;
  const exposed = (u, h) =>
    distance(u, at) < RUN_RADIUS &&
    Math.abs(at.y - u.y) < 4.2 &&
    lineOfSight(at, { x: u.x, y: u.y + h, z: u.z }, w.colliders);
  for (const b of bots) {
    if (
      b.team !== -1 ||
      !b.alive ||
      b.insertion ||
      b.passenger ||
      !exposed(b, 1.28 - (b.duck || 0))
    )
      continue;
    applyPressure(g, b, 1, true);
    b.sightHold = b.arc = 0;
    b.underFire = Math.max(b.underFire, 2.5);
    b.burstPause = Math.max(b.burstPause, 2.5);
    b.tacticTime = 0;
  }
  for (const v of w.fleet) {
    if (
      !v.enabled ||
      v.destroyed ||
      !v.ai ||
      v.team !== -1 ||
      v.chassis.air ||
      !exposed(v, v.chassis.roof * 0.66)
    )
      continue;
    v.power.next = Math.max(v.power.next, time + 4);
  }
}

export function runStep(g, f, impact) {
  const t = g.time - f.arrival;
  if (!f.jet)
    f.jet = { ai: true, rpm: 1, chassis: { air: true, jet: true, pass: true } };
  passPoint(f, t, f.jet);
  while (f.sent < f.sites.length && t >= f.sites[f.sent].delay) {
    const q = f.sites[f.sent++];
    // A shutter can have closed or the sandbag can have gone since
    // confirmation. Don't drop through a roof or detonate in empty air.
    const ground = pad(g.world, q.x, q.z);
    if (!ground) continue;
    ground.y += 0.42;
    shockFront(g, ground);
    f.cleared = (f.cleared || 0) + (impact?.(ground) ?? 0);
  }
}

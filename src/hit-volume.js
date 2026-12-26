// A finite ray against the same stance used to draw a soldier. Work in
// local metres, not triangle data or the last rendered (possibly culled) pose.
import { isRange } from "./modes.js?rev=20261226-r1";
import {
  clamp,
  lerp,
  raySphere,
  castWorld,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import {
  atRest,
  posture,
  footTarget,
  kneeAngles,
  hipDrop,
  stepLength,
} from "./gait.js?rev=20261226-r1";
import { insertionPose } from "./body-motion.js?rev=20261226-r1";

const idle = atRest();
export const SILHOUETTE = 0.92;

// Player lean is already collision-limited in moveFoot. The head moves the
// full distance; weight stays over the planted feet. At prone height the
// bounds remain inside the checked footprint, never through a wall behind it.
export function playerHit(origin, dir, p, range) {
  const eye = p.eye,
    low = eye < 0.8;
  const at = (f) => ({
    x: p.x + p.offsetX * f,
    y: p.y + eye * f,
    z: p.z + p.offsetZ * f,
  });
  const head = raySphere(origin, dir, at(1), 0.199, range);
  const body = rayCapsule(
    origin,
    dir,
    at(low ? 0.46 : 0.48),
    at(low ? 0.65 : 0.765),
    low ? 0.244 : 0.314,
    head ?? range,
  );
  const best =
    body !== null
      ? { distance: body, head: false }
      : head !== null
        ? { distance: head, head: true }
        : null;
  const limit = best?.distance ?? range;
  if (low || Math.min(origin.y, origin.y + dir.y * limit) > p.y + eye * 0.48)
    return best;
  const u = Math.cos(p.yaw) * 0.146,
    v = -Math.sin(p.yaw) * 0.146;
  let hit = null;
  for (const sign of [-1, 1]) {
    const heel = { x: p.x + u * sign, y: p.y + 0.105, z: p.z + v * sign };
    const knee = at(0.4);
    knee.x += u * sign;
    knee.z += v * sign;
    hit = rayCapsule(origin, dir, heel, knee, 0.116, hit ?? limit) ?? hit;
  }
  return hit !== null ? { distance: hit, head: false, lower: true } : best;
}

// Keep the existing range and Time Trial scoring rings.
export function plateHit(origin, dir, unit, range) {
  let best = null;
  for (const [height, r, head] of [
    [1, 0.23, true],
    [0.715, 0.34, false],
    [0.42, 0.33, false],
  ]) {
    const d = raySphere(
      origin,
      dir,
      { x: unit.x, y: (unit.y || 0) + 1.72 * height, z: unit.z },
      r,
      best?.distance ?? range,
    );
    if (d !== null) best = { distance: d, head };
  }
  return best;
}

// Unit direction, rounded ends. Return zero if a new flight segment
// starts inside the capsule, not the point at which it exits.
export function rayCapsule(o, d, a, b, r, limit) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z;
  const n = x * x + y * y + z * z;
  if (n < 1e-10) return raySphere(o, d, a, r, limit);
  const u = o.x - a.x,
    v = o.y - a.y,
    w = o.z - a.z;
  const h = u * x + v * y + w * z;
  const dist = u * u + v * v + w * w - r * r;
  const f = clamp(h / n, 0, 1);
  if (dist + f * (f * n - 2 * h) <= 0) return 0;
  const k = d.x * x + d.y * y + d.z * z;
  const A = n - k * k;
  if (A > 1e-10) {
    const B = n * (u * d.x + v * d.y + w * d.z) - h * k;
    const C = dist * n - h * h;
    const det = B * B - A * C;
    if (det >= 0) {
      const t = (-B - Math.sqrt(det)) / A;
      const projected = h + t * k;
      if (t >= 0 && t <= limit && projected >= 0 && projected <= n) return t;
    }
  }
  const first = raySphere(o, d, a, r, limit);
  return raySphere(o, d, b, r, first ?? limit) ?? first;
}

function legHit(i, h, phase, hip, dip, planted, brace, o, d, limit) {
  const sign = i ? 1 : -1;
  const { stride, out, height } = footTarget(
    i,
    phase,
    hip,
    dip,
    h.amount,
    h.forward,
    h.side,
    brace,
    planted,
  );
  const { lean, a, b, knee, sole } = kneeAngles(stride, out, height);
  const sn = Math.sin(lean),
    cs = Math.cos(lean);
  const joint = {
    x: sign * 0.139 + sn * knee,
    y: hip - cs * knee,
    z: -0.415 * Math.sin(a),
  };
  const foot = {
    x: sign * 0.154 + sn * sole,
    y: hip - cs * sole + 0.09,
    z: joint.z - 0.492 * Math.sin(b),
  };
  const upper = rayCapsule(
    o,
    d,
    { x: sign * 0.133, y: hip, z: 0 },
    joint,
    0.141,
    limit,
  );
  const lower = rayCapsule(o, d, joint, foot, 0.109, upper ?? limit);
  return lower !== null
    ? { distance: lower, head: false, lower: true }
    : upper !== null
      ? { distance: upper, head: false }
      : null;
}

export function soldierHit(origin, dir, u, range, time = 0) {
  const c = Math.cos(u.yaw),
    s = Math.sin(u.yaw);
  const dx = origin.x - u.x,
    dz = origin.z - u.z;
  const o = { x: c * dx - s * dz, y: origin.y - u.y, z: c * dz + s * dx };
  const d = { x: c * dir.x - s * dir.z, y: dir.y, z: c * dir.z + s * dir.x };
  const h = u.stance || idle,
    phase = ((u.walk || 0) * Math.PI) / stepLength;
  const crouch = u.duck || 0;
  const base = posture(h, crouch);
  const flight = insertionPose(u, time);
  const dip = flight ? lerp(base.dip, flight.sink, flight.weight) : base.dip;
  const hip = 0.905 - hipDrop(dip, h.amount, phase);
  if (Math.min(o.y, o.y + d.y * range) > hip + 1.02) return null;

  // Shoulder and helmet follow torso pitch. Omit the cosmetic breathing,
  // tiny reaction and idle glance rather than making a shot RNG-dependent.
  const pitch = flight
    ? lerp(base.pitch, flight.pitch, flight.weight)
    : base.pitch;
  const sin = Math.sin(pitch),
    cos = Math.cos(pitch);
  const bank = h.side * h.amount;
  const helm = {
    x: 0.045 * h.engagement + 0.067 * bank + 0.05 * h.assisting,
    y: hip + 0.774 * cos + 0.128 * sin - 0.05 * h.assisting,
    z: 0.774 * sin - 0.128 * cos - 0.03 * h.assisting,
  };
  const head = raySphere(o, d, helm, 0.19, range);
  const shoulder = { x: 0.65 * helm.x, y: helm.y - 0.32, z: 0.67 * helm.z };
  const body = rayCapsule(
    o,
    d,
    { x: 0, y: hip - 0.033, z: 0 },
    shoulder,
    0.303,
    head ?? range,
  );
  let best =
    body !== null
      ? { distance: body, head: false }
      : head !== null
        ? { distance: head, head: true }
        : null;
  const limit = best?.distance ?? range;
  if (Math.min(o.y, o.y + d.y * limit) > hip + 0.15) return best;
  for (let i = 0; i < 2; i++) {
    const hit = legHit(
      i,
      h,
      phase,
      hip,
      dip,
      base.planted,
      base.brace,
      o,
      d,
      best?.distance ?? range,
    );
    if (hit) best = hit;
  }
  return best;
}

function rayUnit(g, origin, dir, unit, range) {
  if (unit === g.player) return playerHit(origin, dir, unit, range);
  if (unit.training) return plateHit(origin, dir, unit, range);
  return soldierHit(origin, dir, unit, range, g.time);
}
// Pure probe shared by the ranging optic, shots and the exterior camera.
export function sightProbe(
  g,
  origin,
  dir,
  range,
  source,
  omitHull,
  pierced = null,
) {
  const { player: p, world } = g,
    rangeMode = isRange(g.mode);
  let env = castWorld(
    origin,
    dir,
    omitHull?.obstacles ?? world.obstacles,
    range,
    0,
    surfaceHeight,
    pierced,
  );
  if (g.broadside) {
    for (const q of g.broadside.lanes) {
      if (!q.bodies) continue;
      const contact = castWorld(origin, dir, q.bodies, env?.distance ?? range);
      if (contact) env = contact;
    }
  }
  let length = env?.distance ?? range,
    target = null,
    lower = false,
    head = false;
  // Clip the candidate set to this step's segment. Most projectiles travel
  // just 3-6 metres per tick. Test the player's lean separately.
  const roster = rangeMode ? g.targets : g.bots,
    dx = dir.x * length,
    dz = dir.z * length;
  const left = origin.x + Math.min(0, dx) - SILHOUETTE;
  const right = origin.x + Math.max(0, dx) + SILHOUETTE;
  const far = origin.z + Math.min(0, dz) - SILHOUETTE;
  const near = origin.z + Math.max(0, dz) + SILHOUETTE;
  for (let i = 0; i <= roster.length; i++) {
    const unit = i === roster.length ? p : roster[i];
    if (
      unit === source ||
      (unit === p && (p.dead || p.ride || rangeMode)) ||
      (unit !== p && !unit.alive)
    )
      continue;
    if (
      unit !== p &&
      (unit.x < left || unit.x > right || unit.z < far || unit.z > near)
    )
      continue;
    const hit = rayUnit(g, origin, dir, unit, length);
    if (hit && hit.distance < length) {
      length = hit.distance;
      target = unit;
      head = hit.head;
      lower = !!hit.lower;
    }
  }
  return { env, length, target, head, lower };
}

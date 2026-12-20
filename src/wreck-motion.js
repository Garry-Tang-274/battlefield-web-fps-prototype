import {
  clamp,
  local,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261220-r1";
import { FIXED_DT } from "./config.js?rev=20261220-r1";
import { FULL_LIMIT, WATER } from "./theatre.js?rev=20261220-r1";
import { swellAt } from "./swell.js?rev=20261220-r1";

// A wreck is a set of light, independent assemblies, never a vehicle
// collider. World geometry can stop one, not the other way around.
export const STEP = FIXED_DT;
export function launch(q, j, part, rand) {
  const c = Math.cos(j.yaw),
    s = Math.sin(j.yaw);
  const x = part.x * c + part.z * s,
    z = part.z * c - part.x * s;
  const speed = j.speed,
    side = j.chassis.air ? j.airDrift : j.drift;
  const air = j.chassis.air && j.altitude > 1;
  const core = part.type === "keel",
    wheel = part.type === "wheel";
  const heavy = part.type === "track" || part.type === "sponson";
  const kick = part.kick * (0.78 + rand() * 0.44);
  const az = Math.atan2(x, z) + (rand() - 0.5) * 1.1;
  const carry = (air ? 0.83 : 0.47) * (core ? 1 : 0.78 + 0.31 * rand());
  const spin =
    (rand() < 0.5 ? -1 : 1) * (core ? (air ? 1.9 : 0.6) : 3.7 + rand() * 6);
  Object.assign(q, {
    part,
    core,
    wheel,
    heavy,
    x: j.x + x,
    z: j.z + z,
    y: j.y + (j.bump || 0) + part.lift,
    yaw: j.yaw,
    pitch: j.pitch || 0,
    roll: j.roll || 0,
    launchPitch: j.pitch || 0,
    launchRoll: j.roll || 0,
    vx: ((side || 0) * c - speed * s) * carry + Math.sin(az) * kick,
    vy:
      (j.vertical || 0) * 0.7 +
      (core ? (air ? -1.7 : 0.9) : 1.4 + rand() * 2.9 + 0.34 * kick),
    vz: (-speed * c - (side || 0) * s) * carry + Math.cos(az) * kick,
    spin,
    turn: (0.13 + 0.32 * rand()) * spin * (heavy ? 0.18 : 1),
    rebound: wheel ? 0.37 : core ? 0.09 : 0.24,
    buoyancy:
      core && j.chassis.amphibious ? 3.7 : core ? 2.4 : 1.05 + rand() * 0.72,
    rest: false,
    gone: false,
    support: null,
    waterAt: null,
    bounced: false,
    plunging: core && air && j.altitude > 3.5,
    crash: 0,
    grade: 0,
    bank: 0,
    impact: 0,
    age: 0,
    fade: 1,
  });
}

// One hard landing from the main fuselage. Bouncing wheels, a tail
// striking a wall, and a later collapse of the roof are not new crashes.
function land(q) {
  if (!q.plunging) return;
  q.plunging = false;
  q.crash = clamp((-q.vy - 7) / 25, 0, 1);
}

function float(q, t, dt, wet) {
  const u = (t - q.waterAt) / q.buoyancy;
  if (u >= 1) {
    q.gone = true;
    q.fade = 0;
    return;
  }
  const drag = Math.exp(-3.2 * dt);
  q.vx *= drag;
  q.vz *= drag;
  const x = q.x + (q.vx + 0.22) * dt,
    z = q.z + q.vz * dt;
  if (surfaceHeight(x, z) < WATER) {
    q.x = x;
    q.z = z;
  }
  const wave = swellAt(q.x, q.z, t, wet);
  q.y =
    WATER + wave - 0.055 + Math.sin(11 * u) * 0.083 * (1 - u) - 0.67 * u ** 3;
  q.pitch = 0.14 * Math.sin(7 * u) + u * 0.37;
  q.roll = wave + 0.28 * u * (q.spin > 0 ? 1 : -1);
  q.yaw += q.turn * dt * 0.21;
  q.fade = Math.min(1, (1 - u) * 3.4);
}

function grade(q) {
  if (q.support) {
    q.grade = q.bank = 0;
    return;
  }
  const dx = Math.cos(q.yaw) * 0.65,
    dz = -Math.sin(q.yaw) * 0.65;
  const h = surfaceHeight;
  q.grade = Math.atan2(h(q.x + dz, q.z - dx) - h(q.x - dz, q.z + dx), 1.3);
  q.bank = Math.atan2(h(q.x + dx, q.z + dz) - h(q.x - dx, q.z - dz), 1.3);
}

// The renderer supplies fixed substeps. Horizontal footprints sweep along
// walls; vertical crossings also test the top and underside of thin roofs.
export function fall(q, world, time, dt = STEP) {
  q.impact = 0;
  q.crash = 0;
  if (q.gone) return;
  q.age += dt;
  const wet = world.rain.value;
  if (q.waterAt !== null) return float(q, time, dt, wet);
  if (q.rest) {
    if (!q.support || (!q.support.disabled && q.support.maxY === q.y)) return;
    q.rest = false;
    q.support = null;
  }
  const r = q.part.radius,
    h = Math.min(0.39, 0.15 + r * 0.31);
  const drag = Math.exp(-(q.core ? 0.31 : 0.69) * dt);
  q.vx *= drag;
  q.vz *= drag;
  q.vy -= 13.8 * dt;
  const walls = world.colliders;
  const hit = moveCircle(
    q,
    q.vx * dt,
    q.vz * dt,
    r,
    walls,
    q.y,
    h,
    FULL_LIMIT + 36,
  );
  if (hit.hitX || hit.hitZ) {
    q.impact = Math.max(
      hit.hitX ? Math.abs(q.vx) : 0,
      hit.hitZ ? Math.abs(q.vz) : 0,
    );
    if (hit.hitX) q.vx *= -0.29;
    if (hit.hitZ) q.vz *= -0.29;
    q.turn *= -0.55;
  }
  q.yaw += q.turn * dt;
  let next = q.y + q.vy * dt;
  let floor = surfaceHeight(q.x, q.z),
    support = null;
  for (const b of local(walls, q.x - r, q.z - r, q.x + r, q.z + r)) {
    if (
      b.disabled ||
      (clamp(q.x, b.minX, b.maxX) - q.x) ** 2 +
        (clamp(q.z, b.minZ, b.maxZ) - q.z) ** 2 >=
        r * r
    )
      continue;
    if (b.maxY <= q.y + 0.021 && b.maxY > floor) {
      floor = b.maxY;
      support = b;
    } else if (q.y + h <= b.minY + 0.021 && next + h > b.minY && q.vy > 0) {
      next = b.minY - h;
      q.vy *= -0.28;
    }
  }
  const water =
    floor < WATER - 0.025 ? WATER + swellAt(q.x, q.z, time, wet) : -Infinity;
  if (next <= water) {
    land(q);
    q.waterAt = time;
    q.impact = Math.max(Math.abs(q.vy), 3);
    q.vx *= 0.26;
    q.vz *= 0.26;
    return float(q, time, dt, wet);
  }
  // Flatten just before contact rather than snapping a rolled fuselage
  // through the runway. A road wheel stays on edge through its first hop.
  const clearance = Math.max(0, next - Math.max(floor, water));
  const flight = clamp(clearance / (q.core || q.heavy ? 1.52 : 0.66), 0, 1);
  const spin = q.age * q.spin;
  if (next <= floor) {
    land(q);
    q.impact = Math.max(q.impact, -q.vy);
    q.y = floor;
    q.support = support;
    grade(q);
    q.bounced = true;
    q.vy = Math.max(0, -q.vy * q.rebound);
    const drag = q.wheel ? 0.73 : q.core ? 0.56 : 0.44;
    if (q.vy > 0.82) {
      q.vx *= drag;
      q.vz *= drag;
      q.turn *= 0.59;
    } else {
      q.vy = 0;
      const friction = Math.exp(-(q.wheel ? 5.7 : 8.2) * dt);
      q.vx *= friction;
      q.vz *= friction;
      q.turn *= friction;
      q.rest = Math.abs(q.vx) + Math.abs(q.vz) + Math.abs(q.turn) < 0.14;
    }
  } else q.y = next;
  const carry = Math.max(0, 1 - q.age * 2.5);
  q.pitch =
    q.grade +
    flight *
      (q.launchPitch * carry +
        0.72 * Math.sin(spin) +
        0.26 * Math.sin(spin * 0.47));
  q.roll =
    q.bank +
    flight *
      (q.launchRoll * carry +
        (q.wheel ? 1.53 : Math.sin(spin * 0.77) * (q.core ? 0.8 : 1.84)));
}

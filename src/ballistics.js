// Metres, seconds, unit directions. Every infantry weapon has its own
// muzzle velocity and zero. Once a round is in flight nothing steers it.
import { screened } from "./smoke.js?rev=20261226-r1";
import { WEAPONS } from "./config.js?rev=20261226-r1";
// The ranging optic is calibrated specifically for the S-82.
export const { velocity: SPEED, zero: ZERO } = WEAPONS.find(
  (w) => w.id === "dmr",
);
const G = 9.81;

export function lensFov(fov, power) {
  return (Math.atan(Math.tan((fov * Math.PI) / 360) / power) * 360) / Math.PI;
}

// Positive below the line of sight. Projection onto the screen's up vector
// shortens the vertical hold as a shot becomes steeper.
export function holdAngle(metres, pitch = 0, zero = ZERO) {
  return (G * (metres - zero) * Math.cos(pitch)) / (2 * SPEED * SPEED);
}

export function dialZero(current, direction) {
  return Math.min(300, Math.max(100, current + Math.sign(direction) * 100));
}

function point(p, d, s) {
  return { x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s };
}

export function rangeReading(g, eye, dir, hit) {
  if (!hit.env && !hit.target) return null;
  if (screened(g, eye, point(eye, dir, hit.length))) return null;
  return Math.round(hit.length);
}

export function launchRound(origin, dir, gun, group = null, zero = gun.zero) {
  const speed = gun.velocity;
  const tracer = !gun.hushed && !group?.launched;
  if (group) group.launched = true;
  return {
    origin,
    dir,
    gun,
    group,
    tracer,
    at: origin,
    distance: 0,
    velocity: {
      x: dir.x * speed,
      y: dir.y * speed + (G * zero) / (2 * speed),
      z: dir.z * speed,
    },
  };
}

// Pellet impacts can occur in different ticks, even on different targets.
// Every pellet deals damage, but one trigger pull is one accuracy sample.
export function tallyRound(round, hit) {
  if (!hit || round.group?.hit) return false;
  if (round.group) round.group.hit = true;
  return true;
}

// Integrate a ballistic arc over a fixed tick, sweeping its chord against
// *current* contacts and cover, not a target remembered at trigger time.
// A tick (1/120 s) deviates from its exact parabola by less than 0.09 mm.
export function flyRound(round, dt, probe) {
  const from = round.at;
  const v = round.velocity;
  const remaining = round.gun.range - round.distance;
  const cruise = round.cruise ?? round.gun.velocity;
  const step = Math.min(dt, remaining / cruise);
  const mid = v.y - 0.5 * G * step;
  const speed = Math.hypot(v.x, mid, v.z);
  const dir = { x: v.x / speed, y: mid / speed, z: v.z / speed };
  const hit = probe(from, dir, speed * step, round.pierced);
  round.at = point(from, dir, hit.length);
  const spent = Math.min(step, hit.length / speed);
  v.y -= G * spent;
  round.distance += cruise * spent;
  return {
    from,
    dir,
    hit,
    unused: step - spent,
    done: !!(hit.target || hit.env) || round.distance >= round.gun.range - 1e-6,
  };
}

// Hollow pallet cases offer less resistance than a solid timber post.
// Trace from the actual entry to the first exit face, including glancing
// and steep shots. The three budgets are game tuning in metres of timber.
const timber = { ar: 0.42, dmr: 0.64, smg: 0.17 };
function passage(round, { dir, hit }) {
  const wall = hit.env?.collider;
  const limit = timber[round.gun.id];
  if (
    !limit ||
    hit.target ||
    round.pierced ||
    round.mount ||
    wall?.surface !== "wood" ||
    wall.vehicle ||
    wall.barricade ||
    wall.airdrop ||
    wall.barrel ||
    wall.uplink
  )
    return null;
  const pos = round.at;
  const row =
    hit.env.row ??
    wall.crate?.rows.find(
      (r) => !r.disabled && r.minY <= pos.y + 1e-6 && r.maxY >= pos.y - 1e-6,
    );
  if (wall.crate && !row) return null;
  const b = row ?? wall;
  let depth = Infinity;
  for (const axis of ["x", "y", "z"]) {
    const d = dir[axis];
    if (Math.abs(d) < 1e-9) continue;
    const face = b[(d < 0 ? "min" : "max") + axis.toUpperCase()];
    depth = Math.min(depth, (face - pos[axis]) / d);
  }
  const resistance = row ? 0.065 + depth * 0.19 : depth;
  if (!(depth >= -1e-6 && resistance < limit)) return null;
  return {
    wall,
    row,
    retained: 0.87 - (0.55 * Math.max(0, resistance)) / limit,
  };
}

// Resolve the entry once, *before* reducing damage. Sweep the unspent
// portion at reduced speed, not a teleport to the far side: a second row,
// intervening plate or moving hull must remain solid, even inside this tick.
export function advanceRound(round, dt, probe, contact) {
  let segment = flyRound(round, dt, probe);
  const through = segment.hit.env && passage(round, segment);
  contact(round, segment, !!through);
  if (!through) return segment.done;
  round.pierced = through;
  const speed = Math.sqrt(through.retained);
  round.cruise = round.gun.velocity * speed;
  round.velocity.x *= speed;
  round.velocity.y *= speed;
  round.velocity.z *= speed;
  if (round.distance >= round.gun.range - 1e-6) return true;
  if (segment.unused <= 1e-9) return false;
  segment = flyRound(round, segment.unused, probe);
  contact(round, segment, false);
  return segment.done;
}

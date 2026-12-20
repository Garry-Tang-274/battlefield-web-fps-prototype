// Metres, seconds, unit directions. Every infantry weapon has its own
// muzzle velocity and zero. Once a round is in flight nothing steers it.
import { screened } from "./smoke.js?rev=20261220-r1";
import { WEAPONS } from "./config.js?rev=20261220-r1";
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
export function holdAngle(metres, pitch = 0) {
  return (G * (metres - ZERO) * Math.cos(pitch)) / (2 * SPEED * SPEED);
}

function point(p, d, s) {
  return { x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s };
}

export function rangeReading(g, eye, dir, hit) {
  if (!hit.env && !hit.target) return null;
  if (screened(g, eye, point(eye, dir, hit.length))) return null;
  return Math.round(hit.length);
}

export function launchRound(origin, dir, gun, group = null) {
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
      y: dir.y * speed + (G * gun.zero) / (2 * speed),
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
  const step = Math.min(dt, remaining / round.gun.velocity);
  const mid = v.y - 0.5 * G * step;
  const speed = Math.hypot(v.x, mid, v.z);
  const dir = { x: v.x / speed, y: mid / speed, z: v.z / speed };
  const hit = probe(from, dir, speed * step);
  round.at = point(from, dir, hit.length);
  v.y -= G * step;
  const moved = (round.gun.velocity * hit.length) / speed;
  round.distance += moved;
  return {
    from,
    dir,
    hit,
    done: !!(hit.target || hit.env) || round.distance >= round.gun.range - 1e-6,
  };
}

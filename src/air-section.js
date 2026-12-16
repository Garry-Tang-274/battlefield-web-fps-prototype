// Two of the existing squad members join the first insertion. They enter
// play on foot only when they reach the ground, like an inbound shuttle:
// no fire, capture weight, rescue or deploy-on-mate from the air.
import {
  circleFree,
  clamp,
  damp,
  distance,
  lerp,
  surfaceHeight,
} from "./core.js?rev=20261216-r8";
import { flooded } from "./theatre.js?rev=20261216-r8";

const progress = (t) => t * (1.24 - 0.24 * t);

function course(from, to, side) {
  const depth = from.y - to.y;
  return {
    side,
    from,
    to,
    time: 0,
    next: 0,
    duration: Math.max(0.5, depth / 4.32, distance(from, to) / 5.9),
    heading: Math.atan2(from.x - to.x, from.z - to.z),
  };
}

function room(at, g, b) {
  const p = g.player;
  if (!p.dead && Math.abs(p.y - at.y) < 2 && distance(p, at) < 1.3)
    return false;
  for (const u of g.bots) {
    if (u === b) continue;
    if (u.alive && distance(u, at) < 1.2) return false;
    if (u.insertion && distance(u.insertion.to, at) < 7) return false;
  }
  return circleFree(at.x, at.z, 0.92, g.world.obstacles, at.y, 6.9);
}

// Check the complete arc including the wing, not just the landing cell.
// Use the infantry graph so a favoured landing cannot strand a bot on
// top of a gantry or in a channel where a walking route cannot begin.
export function approach(
  g,
  nav,
  b,
  from,
  goal,
  side,
  walls = g.world.obstacles,
) {
  const to = nav.anchor(goal, 3.6);
  if (
    !to ||
    flooded(to.x, to.z) ||
    Math.max(Math.abs(to.x), Math.abs(to.z)) > nav.size - 2
  )
    return null;
  to.y = surfaceHeight(to.x, to.z);
  if (!room(to, g, b) || to.y > from.y + 0.14) return null;
  const steps = Math.max(
    1,
    Math.ceil(Math.max(distance(from, to), from.y - to.y) * 1.75),
  );
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      f = progress(t);
    const x = lerp(from.x, to.x, f),
      z = lerp(from.z, to.z, f),
      y = lerp(from.y, to.y, t);
    if (
      y < surfaceHeight(x, z) - 0.07 ||
      !circleFree(x, z, 0.76, walls, y, 4.9) ||
      !circleFree(x, z, 3.85, walls, y + 4.63, 2.32)
    )
      return null;
  }
  return course(from, to, side);
}

export const JUMP_SECONDS = 0.62;
// A short leap from the rear ramp precedes the shared glide. The same
// curve is swept for clearance and sampled for the visible motion.
export function rampArc(start, end, u) {
  return {
    x: lerp(start.x, end.x, u),
    y: lerp(start.y, end.y, u * u),
    z: lerp(start.z, end.z, u),
  };
}
export function startDescent(b, plan) {
  const exit = plan.exit;
  Object.assign(b, exit || plan.from, {
    insertion: plan,
    alive: false,
    yaw: exit
      ? Math.atan2(exit.x - plan.from.x, exit.z - plan.from.z)
      : plan.heading,
    canopyAge: exit ? -JUMP_SECONDS : 0.38,
    canopyBank: 0,
    canopyDive: 0,
    canopyHeight: (exit || plan.from).y - plan.to.y,
  });
}

export function deploySection(g, nav) {
  const p = g.player;
  if (!p.para || !g.columns || g.time !== 0) return;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  function spot(side, ahead) {
    return { x: p.x + side * c - ahead * s, z: p.z - side * s - ahead * c };
  }
  for (const b of g.bots.slice(0, 2)) {
    if (!b.alive || b.team !== 1 || b.squad !== 0) continue;
    const side = b.slot === 1 ? -1 : 1;
    let plan = null;
    // Tall silos and the rail gantry can cover an entire approach.
    // Try a staggered entry rather than clipping through their roof.
    const formation = side < 0 ? [10.5, 16] : [11.8, 18.5];
    for (const [across, ahead] of [formation, [7, 11], [15, 20], [12, 5]]) {
      const from = spot(side * across, ahead);
      from.y = p.y - (side < 0 ? 10.4 : 12.8);
      for (const depth of [42, 36, 46, 31, 26, 21, 15, 10]) {
        if (depth < ahead - 1) continue;
        for (const spread of [16, 11, 21, 7, 26, 32, 3]) {
          plan = approach(g, nav, b, from, spot(side * spread, depth), side);
          if (plan) break;
        }
        if (plan) break;
      }
      if (plan) break;
    }
    // Keep their ordinary ground deployment if no flight is safe.
    if (!plan) continue;
    startDescent(b, plan);
  }
}

function divert(g, nav, b) {
  const from = { x: b.x, y: b.y, z: b.z };
  const { to, side } = b.insertion;
  for (const r of [3.5, 6, 9])
    for (let i = 0; i < 8; i++) {
      const a = b.yaw + (i * Math.PI) / 4;
      const at = { x: to.x + r * Math.cos(a), z: to.z - r * Math.sin(a) };
      const plan = approach(g, nav, b, from, at, side);
      if (plan) return plan;
    }
  return null;
}

export function descendMate(g, nav, b, dt) {
  let path = b.insertion;
  b.canopyAge += dt;
  if (path.exit) {
    const u = Math.min(1, 1 + b.canopyAge / JUMP_SECONDS);
    const at = rampArc(path.exit, path.from, u);
    if (!circleFree(at.x, at.z, 0.45, g.world.obstacles, at.y, 1.84)) {
      // Pause the arc if a moving hull crosses the jump. Never skip
      // through an occupied space to catch up with the nominal clock.
      b.canopyAge -= dt;
      return false;
    }
    Object.assign(b, at);
    b.canopyHeight = at.y - path.to.y;
    if (u < 1) return false;
    path.exit = null;
    b.canopyAge = 0;
    return false;
  }
  if (b.canopyHeight < 8 && g.time >= path.next) {
    // A live patrol can park in a previously clear footprint. Start a
    // short new glide from here, never transfer to a distant spawn.
    if (!room(path.to, g, b)) {
      const candidate = divert(g, nav, b);
      if (candidate) b.insertion = path = candidate;
    }
    path.next = g.time + 0.22;
  }
  const { from, to, heading, side, duration } = path;
  const t = Math.min(1, (path.time + dt) / duration),
    f = progress(t);
  const x = lerp(from.x, to.x, f),
    z = lerp(from.z, to.z, f),
    y = lerp(from.y, to.y, t);
  const turn = heading - b.yaw;
  b.yaw += clamp(
    Math.atan2(Math.sin(turn), Math.cos(turn)),
    -1.6 * dt,
    1.6 * dt,
  );
  const roll =
    side * Math.sin(5.7 * t) * 0.32 +
    Math.sin(b.canopyAge * 3) * g.world.rain.value * 0.12;
  b.canopyBank = damp(b.canopyBank, clamp(roll - Math.sin(turn), -1, 1), 6, dt);
  b.canopyDive = damp(b.canopyDive, t > 0.78 ? -1 : 0.18, 6, dt);
  if (
    !circleFree(x, z, 0.45, g.world.obstacles, y, 1.84) ||
    (t === 1 && !room(to, g, b))
  ) {
    if (g.time >= path.replanAt || path.replanAt == null) {
      path.replanAt = g.time + 0.25;
      b.insertion = divert(g, nav, b) || path;
    }
    return false;
  }
  path.time += dt;
  b.x = x;
  b.y = y;
  b.z = z;
  b.canopyHeight = y - to.y;
  if (t < 1) return false;
  b.insertion = null;
  b.alive = true;
  b.touchdownAt = g.time;
  b.thinkTime = 0.22;
  b.navTime = 0;
  b.duck = 0.32;
  return true;
}

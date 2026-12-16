// The shutter is a vertical, continuous collider in the static X/Z grid.
// Only a change in walking clearance requires a local path graph update.
import { clamp } from "./core.js?rev=20261216-r7";

export const GATE_SECONDS = 1.65;
export const GATE_RISE = 5.2;
export const GATE_WIDTH = 8.4;
export const GATE_DEPTH = 0.68;
const CLEARANCE = 1.8;

function sync(gate, refresh) {
  const { wall, progress: t } = gate;
  const closed = wall.minY < CLEARANCE;
  gate.lift = GATE_RISE * t * t * (3 - 2 * t);
  wall.minY = gate.lift;
  wall.maxY = gate.lift + GATE_RISE;
  if (closed !== wall.minY < CLEARANCE) refresh?.(wall);
}
export function resetGate(gate, refresh) {
  gate.progress = Number(gate.initial);
  gate.open = gate.initial;
  gate.moving = false;
  gate.next = 0;
  sync(gate, refresh);
}
export function createGate(x, wall, initial) {
  wall.shutter = true;
  const gate = { x, y: 2.3, z: 0, wall, initial, code: x < 0 ? "W" : "E" };
  resetGate(gate);
  return gate;
}

function occupied(g, gate) {
  const { minX, maxX, minZ, maxZ } = gate.wall;
  const inside = (u) =>
    u.x > minX - 1 &&
    u.x < maxX + 1 &&
    u.z > minZ - 1 &&
    u.z < maxZ + 1 &&
    u.y < GATE_RISE;
  if (
    !g.player.vehicle &&
    (!g.player.dead || g.player.respawn > 0) &&
    inside(g.player)
  )
    return true;
  if (
    g.bots.some((b) => !b.passenger && (b.alive || b.respawn > 0) && inside(b))
  )
    return true;
  for (const v of g.world.fleet) {
    if (!v.enabled || v.destroyed || v.y >= GATE_RISE) continue;
    const c = v.collider;
    if (
      c.minX < maxX + 1 &&
      c.maxX > minX - 1 &&
      c.minZ < maxZ + 1 &&
      c.maxZ > minZ - 1
    )
      return true;
  }
  return false;
}

export function gateInReach(g) {
  const p = g.player;
  if (p.vehicle || p.dead || !p.grounded || p.para || p.y > 1) return null;
  for (const gate of g.world.gates) {
    if (gate.moving || gate.next > g.time) continue;
    // A control box on each jamb, on each approach. Centre of the
    // passage remains clear for driving, reloading and picking up a case.
    const x = Math.abs(p.x - gate.x);
    if (x > GATE_WIDTH / 2 + 0.96 || Math.abs(p.z) < 0.88) continue;
    if (Math.hypot(x - GATE_WIDTH / 2, Math.abs(p.z) - 1.64) < 2.2) return gate;
  }
  return null;
}

export function toggleGate(g, gate) {
  if (gate.moving || gate.next > g.time) return false;
  if (gate.open && occupied(g, gate)) return false;
  gate.open = !gate.open;
  gate.moving = true;
  return true;
}

export function gateStep(g, gate, dt, refresh) {
  if (!gate.moving) return;
  const reverse = !gate.open && occupied(g, gate);
  if (reverse) gate.open = true;
  gate.progress = clamp(
    gate.progress + (gate.open ? dt : -dt) / GATE_SECONDS,
    0,
    1,
  );
  if (Math.abs(gate.progress - Number(gate.open)) < 1e-8) {
    gate.progress = Number(gate.open);
    gate.moving = false;
    gate.next = g.time + 0.45;
  }
  sync(gate, refresh);
  return reverse;
}

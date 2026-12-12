import {
  clamp,
  distance,
  moveScout,
  yieldToPlayer,
} from "./core.js?rev=20261213-r5";
import { fieldLimit, STRIP } from "./theatre.js?rev=20261213-r5";

// Forward vehicles still occupy the old bays. The south airfield holds
// the rest, so a vehicle selected for insertion never displaces another
// one on the wide map. Coordinates are shared with the deployment screen.
export const AIRFIELD = { x: 0, z: 248 };
const apron = { swift: -18, bison: 18, atlas: 25.4, ray: 32.7, osprey: -35 };
export function positionFleet(fleet, size, mode, selected) {
  const large = size > 6,
    substitute = selected in apron && !large && mode !== "challenge";
  for (const v of fleet) {
    v.limit = fieldLimit(size);
    const { x, z } = v.chassis;
    v.enabled =
      large ||
      (v.id in apron
        ? substitute && selected === v.id
        : !substitute || v.id !== (selected === "osprey" ? "petrel" : "mako"));
    v.base =
      large && v.id in apron
        ? { x: apron[v.id], z: AIRFIELD.z, yaw: 0 }
        : { x, z, yaw: 0 };
    if (v.ai) {
      v.enabled = large && (mode === "conquest" || mode === "skirmish");
      v.lane = v.id === "atlas" ? 1 : -1;
      v.base = {
        x: v.lane * STRIP + 2.5 * v.team,
        z: v.team * 177,
        yaw: v.team > 0 ? 0 : Math.PI,
      };
      v.passengers = [];
      v.inbound = false;
      v.wait = 0.45;
      v.stalled = 0;
    }
    v.reset();
  }
}
export function mobilePost(g, preview = false) {
  const post = g.world.fleet.find(
    (v) => v.id === "bison" && !v.ai && v.enabled && !v.destroyed,
  );
  if (
    !post ||
    Math.abs(post.speed) > 0.5 ||
    distance(post, post.base) < 12 ||
    (!preview && post === g.player.ride) ||
    g.bots.some((b) => b.alive && b.team < 0 && distance(post, b) < 18)
  )
    return null;
  return post;
}

// Use the existing roster. An embarked unit cannot fight, be revived, or
// count towards a flag. At subsequent stops only new reinforcements embark.
export function embark(g, b) {
  if (!b.lane || g.teamSize <= 6) return false;
  const v = g.world.fleet.find(
    (v) =>
      v.ai &&
      v.enabled &&
      !v.destroyed &&
      v.team === b.team &&
      v.lane === b.lane &&
      !v.inbound &&
      v.wait > 0 &&
      v.passengers.length < (g.teamSize === 32 ? 3 : 1),
  );
  if (!v) return false;
  v.passengers.push(b);
  b.passenger = v;
  b.fallTime = 0;
  b.alive = false;
  b.respawn = 0;
  b.target = null;
  b.model.group.visible = false;
  return true;
}
function unload(v, deploy) {
  for (const b of v.passengers) {
    b.passenger = null;
    if (v.destroyed) {
      b.respawn = 3;
      b.revived = true;
    } else deploy(b, false, v);
  }
  v.passengers.length = 0;
}
export function convoyStep(g, v, dt, deploy) {
  if (v.destroyed) {
    unload(v, deploy);
    v.inbound = false;
    v.stalled = 0;
    v.wait = 3;
    return;
  }
  // Trucks stop short of the contested junction. Stagger the two armies
  // and keep separate lanes even on the return trip.
  const heading = v.inbound ? -v.team : v.team;
  const target = v.inbound
    ? v.base.z
    : v.team * (g.mode === "skirmish" ? 23 : 31);
  const delta = Math.abs(target - v.z);
  const turn = v.inbound ? Math.PI : 0;
  const angle = v.base.yaw + turn - v.yaw;
  const swivel = clamp(angle, -dt * 1.6, dt * 1.6);
  const p = g.player,
    approach = (v.z - p.z) * heading;
  const giveWay =
    !p.dead &&
    Math.abs(p.y - v.y) < 2 &&
    Math.abs(p.x - v.x) < 2.3 &&
    approach >= 0 &&
    approach < 5 + v.speed * 0.39;
  v.wait = Math.max(0, v.wait - dt);
  const halt = v.wait > 0 || Math.abs(angle) > 0.01 || giveWay;
  const ideal = halt
    ? 0
    : Math.min(v.chassis.top * 0.96, Math.sqrt(delta * 14));
  v.braking = ideal < v.speed - 0.12;
  v.speed += clamp(ideal - v.speed, -dt * 10, dt * 5.6);
  v.rpm = 0.14 + (0.76 * v.speed) / v.chassis.top;
  const was = v.z;
  const step = Math.min(delta, v.speed * dt);
  moveScout(v, 0, -step * heading, swivel, v.obstacles);
  v.sync();
  for (const b of g.bots) {
    if (!b.alive || Math.abs(b.x - v.x) > 3 || Math.abs(b.z - v.z) > 16)
      continue;
    yieldToPlayer(b, v, v, v.obstacles, dt);
  }
  v.stalled =
    (!halt && step > 0 && v.z === was) || (giveWay && Math.abs(angle) < 0.01)
      ? v.stalled + dt
      : 0;
  if (delta < 0.05 || v.stalled > 3) {
    v.speed = 0;
    v.stalled = 0;
    if (!v.inbound) unload(v, deploy);
    v.inbound = !v.inbound;
    v.wait = v.inbound ? 6 : 5;
  }
}

// Stopped supply trucks are mobile aid stations. Health is incremental;
// ammunition uses a cooldown so leaving the radius cannot reset the timer.
export function supportStep(g, dt, inventory) {
  const p = g.player;
  const nearby = g.world.fleet.filter(
    (v) =>
      v.id === "atlas" && v.enabled && !v.destroyed && Math.abs(v.speed) < 0.5,
  );
  if (!nearby.length) return false;
  for (const v of nearby) {
    const team = v.team || 1;
    for (const b of g.bots)
      if (
        b.alive &&
        b.team === team &&
        b.health < 100 &&
        g.time - b.lastDamage > 2 &&
        distance(v, b) < 9
      )
        b.health = Math.min(100, b.health + dt * 9);
  }
  if (
    p.dead ||
    p.vehicle ||
    !nearby.some(
      (v) => v.team !== -1 && Math.abs(v.y - p.y) < 3 && distance(v, p) < 9,
    )
  )
    return false;
  if (g.time - p.lastDamage > 2) p.health = Math.min(100, p.health + 12 * dt);
  if (
    g.time < p.resupplyAt ||
    (p.grenades >= 2 &&
      p.inventory.every((a, i) => a.reserve >= inventory[i].reserve))
  )
    return false;
  for (const [i, a] of p.inventory.entries())
    a.reserve = Math.max(a.reserve, inventory[i].reserve);
  p.grenades = Math.max(p.grenades, 2);
  p.resupplyAt = g.time + 12;
  return true;
}

import {
  clamp,
  distance,
  local,
  moveScout,
  yieldToPlayer,
  surfaceHeight,
} from "./core.js?rev=20261226-r2";
import {
  combatPost,
  formationStep,
  prepareRoad,
} from "./formation-drive.js?rev=20261226-r2";
import { landable } from "./aviation.js?rev=20261226-r2";
import { driveScale } from "./hull-fault.js?rev=20261226-r2";
import { fieldLimit, STRIP, WATER } from "./theatre.js?rev=20261226-r2";

// During a full assault the hangars and runway switch ends with the player.
// Other modes keep their forward bays and compact substitutes.
export const AIRFIELD = { x: 0, z: 248 };
const north = { x: AIRFIELD.x, z: -AIRFIELD.z };
const assault = (g) => g.mode === "breakthrough" && g.teamSize > 6;
export function playerBase(g) {
  return assault(g) && g.attack === -1 ? north : AIRFIELD;
}

const apron = { swift: -18, bison: 18, atlas: 25.4, ray: 32.7, osprey: -35 };
const hangars = {
  scout: -13,
  mako: -20,
  swift: -27,
  osprey: -40,
  bison: 13,
  atlas: 20,
  ray: 27,
  petrel: 40,
};
const track = 2.25; // Offset from the centre of each two-way road.
// Rear stops move up with the line. Surviving vehicles have to drive there.
const depot = (direction, band) =>
  direction > 0 ? [188, 4, -119][band] : [-16, -215, -265][band];

function resetRoute(v, wait) {
  v.wait = wait;
  v.inbound = false;
  v.stalled = 0;
  v.route.heading = v.route.direction;
  v.route.curve = null;
  v.route.reverse = null;
  v.route.noPass = false;
  v.route.stop = null;
}

export function positionFleet(
  fleet,
  size,
  mode,
  selected,
  attack = 1,
  firstPost,
) {
  const large = size > 6,
    push = large && mode === "breakthrough";
  const substitute =
    !large &&
    mode !== "challenge" &&
    (selected in apron ||
      ["orca", "kite", "bastion", "marlin", "squall"].includes(selected));
  const replace =
    selected === "osprey" || selected === "kite" ? "petrel" : "mako";
  for (const v of fleet) {
    v.limit = fieldLimit(size);
    const { x, z } = v.chassis;
    v.dummy =
      v.ai && v.id === "orca" && v.team === -1 && large && mode === "training";
    if (v.ai || v.chassis.tilt) {
      for (const b of v.passengers ?? []) b.passenger = null;
      v.passengers = [];
    }
    if (v.chassis.tilt) v.airlift = null;
    if (v.ai) {
      v.enabled =
        large &&
        (!v.chassis.artillery || size === 32) &&
        (push ||
          ["conquest", "skirmish", "salvage", "escort", "broadside"].includes(
            mode,
          ) ||
          v.dummy);
    }
    if (v.chassis.jet) {
      v.enabled = large && mode !== "challenge" && !v.ai;
      const side = push ? attack : 1;
      v.base = { x, z: z * side, yaw: side < 0 ? Math.PI : 0 };
    } else if (v.chassis.combat) {
      if (!v.ai) v.enabled = large || (substitute && selected === v.id);
      v.lane = 0;
      v.route = {
        direction: push ? attack * v.team : v.team,
        west: firstPost?.x < 0,
        goal: null,
        next: 0,
        blocked: 0,
      };
      v.base = large ? combatPost(v, mode, attack) : { x, z, yaw: 0 };
      if (
        v.ai &&
        v.enabled &&
        v.chassis.tracked &&
        !v.dummy &&
        !v.chassis.artillery
      )
        prepareRoad(fleet, v);
    } else if (v.ai) {
      v.lane = v.id === "atlas" ? 1 : -1;
      const direction = push ? attack * v.team : v.team;
      v.base = {
        x: v.lane * STRIP + track * direction,
        z: push ? depot(direction, 0) : direction * 177,
        yaw: direction > 0 ? 0 : Math.PI,
      };
      v.route = { direction, band: 0 };
      resetRoute(v, push ? (v.lane > 0 ? 1.85 : 0.75) : 0.45);
    } else {
      v.enabled =
        large ||
        (v.id in apron
          ? substitute && selected === v.id
          : !substitute || v.id !== replace);
      v.base = push
        ? {
            x: hangars[v.id] * attack,
            z: AIRFIELD.z * attack,
            yaw: attack > 0 ? 0 : Math.PI,
          }
        : large && v.id in apron
          ? { x: apron[v.id], z: AIRFIELD.z, yaw: 0 }
          : { x, z, yaw: 0 };
    }
    v.reset();
  }
}
// The destroyed model is disabled. Check the *new* location, including
// the full aircraft disc and overhead structures, before restoring it.
export function canRespawn(g, v) {
  if (v.chassis.combat && assault(g))
    v.base = combatPost(v, g.mode, g.attack, Math.min(2, g.stage));
  const { x, z, yaw } = v.base;
  const ground = surfaceHeight(x, z);
  const y = v.chassis.amphibious ? Math.max(WATER, ground) : ground;
  const { halfWidth: w, halfLength: l, roof, air } = v.chassis;
  const radius = Math.max(
    4,
    Math.hypot(w, l) + 0.55,
    v.chassis.jet ? Math.hypot(v.chassis.wing, 3.2) + 0.7 : 0,
  );
  const close = (b) =>
    Math.abs((b.y ?? 0) - y) < roof && Math.hypot(b.x - x, b.z - z) < radius;
  if (
    (!g.player.dead && close(g.player)) ||
    g.bots.some((b) => b.alive && close(b))
  )
    return false;
  if (air)
    return landable({
      x,
      z,
      y,
      yaw,
      chassis: v.chassis,
      cruise: 0,
      obstacles: v.obstacles,
    });
  // Oblique bays need clear corners too. Match the parked collider's
  // projected size so a respawn cannot pin a neighbouring vehicle.
  const c = Math.abs(Math.cos(yaw)),
    s = Math.abs(Math.sin(yaw));
  const width = c * w + s * l + 0.05,
    depth = s * w + c * l + 0.05;
  return !local(v.obstacles, x - width, z - depth, x + width, z + depth).some(
    (b) =>
      !b.disabled &&
      b.minY < y + roof &&
      b.maxY > y + 0.04 &&
      b.minX < x + width &&
      b.maxX > x - width &&
      b.minZ < z + depth &&
      b.maxZ > z - depth,
  );
}

// Reinforcements take over an existing vehicle. Never summon a replacement,
// displace an AI driver or change the health and charge of an unattended hull.
export function combatBay(g, id) {
  const v = g.world.fleet.find(
    (v) =>
      v.id === id &&
      !v.ai &&
      v.enabled &&
      v.team === 1 &&
      (v.chassis.combat || v.chassis.jet),
  );
  if (!v) return null;
  if (v.destroyed)
    return {
      status: v.respawn > 0 ? Math.ceil(v.respawn) + " s" : "受阻 / WAIT",
    };
  if (v.returning || v.altitude > 0.17) return { status: "返航 / RTB" };
  if (
    Math.abs(v.speed) > 0.5 ||
    (v.chassis.walker && Math.abs(v.drift) > 0.5) ||
    g.bots.some((b) => b.alive && b.team === -1 && distance(b, v) < 18) ||
    g.world.fleet.some(
      (r) =>
        r.enabled &&
        r.ai &&
        r.team === -1 &&
        !r.destroyed &&
        Math.abs(r.y - v.y) < 10 &&
        distance(r, v) < 18,
    )
  )
    return { status: "交战 / BUSY" };
  return {
    vehicle: v,
    status: Math.ceil((100 * v.health) / v.chassis.health) + "%",
  };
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

// Only called when the game is allocating a fresh spawn. No live soldier is
// fetched from the battlefield. The roster follows the actual moving truck.
function follow(b, v) {
  b.x = v.x;
  b.y = v.y;
  b.z = v.z;
}
export function embark(g, b) {
  if (b.passenger || !b.lane || g.teamSize <= 6) return false;
  const seats = (g.teamSize === 32 ? 3 : 1) + Number(assault(g));
  const v = g.world.fleet.find(
    (v) =>
      v.ai &&
      !v.chassis.combat &&
      v.enabled &&
      !v.destroyed &&
      v.team === b.team &&
      v.lane === b.lane &&
      !v.inbound &&
      v.wait > 0 &&
      !v.speed &&
      distance(v, v.base) < 0.1 &&
      v.passengers.length < seats,
  );
  if (!v) return false;
  v.passengers.push(b);
  b.passenger = v;
  follow(b, v);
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

function frontStop(g, v) {
  if (g.escort) {
    const q = g.escort.lanes[v.lane + 1];
    const target = q.locked ? v.team * 56 : clamp(q.z + v.team * 22, -131, 131);
    // Follow the floating objective until braking distance. Freeze the last
    // few metres so a reversal can't send a loaded truck into endless turns.
    if (v.inbound) return v.base.z;
    if (v.route.stop == null && (v.z - target) * v.team < 17) {
      const braking = Math.max(0, v.speed) ** 2 / 22;
      v.route.stop = v.team * Math.min(target * v.team, v.z * v.team - braking);
    }
    return v.route.stop ?? target;
  }
  if (!assault(g))
    return (
      v.team * (["skirmish", "salvage", "broadside"].includes(g.mode) ? 23 : 31)
    );
  const route = v.route,
    band = Math.min(2, g.stage);
  if (band !== route.band) {
    route.band = band;
    v.base.z = depot(route.direction, band);
    route.reverse = null;
    route.noPass = false;
    // Never reset a live vehicle on a breakthrough. A laden truck continues
    // to its new stop. Empty trucks drive to the new assembly area.
    v.inbound = !v.passengers.length;
    v.stalled = v.wait = 0;
  }
  const flag = g.world.points.find(
    (q) => q.band === band && q.x * v.lane > 100,
  );
  return flag.z + route.direction * (v.chassis.tracked ? 13 : 17);
}

// Look far enough ahead to brake, rather than discovering a blockage by
// driving into it. Vehicle obstacles are already in the shared spatial grid.
function gap(v, p, x, z, heading, range) {
  const margin = v.chassis.halfWidth + 0.24;
  const other = z - heading * range;
  const lo = Math.min(z, other),
    hi = Math.max(z, other);
  let room = Infinity;
  for (const b of local(v.obstacles, x - margin, lo, x + margin, hi)) {
    if (
      b.disabled ||
      b.minY >= v.chassis.roof ||
      b.maxY <= 0.04 ||
      b.minX > x + margin ||
      b.maxX < x - margin ||
      b.maxZ < lo ||
      b.minZ > hi
    )
      continue;
    room = Math.min(room, heading > 0 ? z - b.maxZ : b.minZ - z);
  }
  if (
    !p.dead &&
    !p.vehicle &&
    Math.abs(p.y - v.y) < 2.4 &&
    Math.abs(p.x - x) < margin + 0.51 &&
    p.z >= lo &&
    p.z <= hi
  )
    room = Math.min(room, (z - p.z) * heading - 0.51);
  return room - v.chassis.halfLength;
}

function move(v, p, x, z, yaw) {
  const beforeX = v.x,
    beforeZ = v.z,
    old = v.yaw;
  if (!p.dead && !p.vehicle && Math.abs(p.y - v.y) < 2.4) {
    const dx = p.x - x,
      dz = p.z - z,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    if (
      Math.abs(dx * c - dz * s) < v.chassis.halfWidth + 0.5 &&
      Math.abs(dx * s + dz * c) < v.chassis.halfLength + 0.5
    )
      return false;
  }
  moveScout(v, x - v.x, z - v.z, yaw - old, v.obstacles);
  if (Math.abs(v.x - x) + Math.abs(v.z - z) + Math.abs(v.yaw - yaw) < 0.0001)
    return true;
  // Reject a partial substep. The next tick must start on the same curve.
  v.x = beforeX;
  v.z = beforeZ;
  v.yaw = old;
  return false;
}

// Reserve enough room for both ends during the entire half circle. If a
// pedestrian is standing in the return lane, back into a clear stretch
// instead of oscillating between two partially completed turns.
function clearTurn(v, p, z) {
  const x = v.lane * STRIP;
  const { halfWidth, halfLength, roof } = v.chassis;
  const r = Math.hypot(track + halfWidth, halfLength) + 0.1;
  if (
    !p.dead &&
    !p.vehicle &&
    Math.abs(p.y - v.y) < 2.4 &&
    Math.abs(p.x - x) < r + 0.72 &&
    Math.abs(p.z - z) < r + 0.72
  )
    return false;
  return !local(v.obstacles, x - r, z - r, x + r, z + r).some(
    (b) =>
      !b.disabled &&
      b.minY < roof &&
      b.maxY > 0.04 &&
      b.minX < x + r &&
      b.maxX > x - r &&
      b.minZ < z + r &&
      b.maxZ > z - r,
  );
}

function backUp(v, p, dt) {
  const r = v.route;
  // A line change cancels the turn, not the reversing vehicle's momentum.
  if (r.reverse === null) {
    v.speed = Math.min(0, v.speed + dt * 7);
    if (!move(v, p, v.x, v.z - r.heading * v.speed * dt, v.yaw)) v.speed = 0;
    return;
  }
  const left = Math.abs(v.z - r.reverse);
  if (left < 0.01) {
    v.speed = 0;
    if (clearTurn(v, p, v.z)) {
      r.reverse = null;
      startCurve(v);
    }
    return;
  }
  const room = gap(v, p, v.x, v.z, -r.heading, left + 5);
  const stop = Math.max(0, Math.min(left, room - 1));
  const ideal = -Math.min(3, Math.sqrt(stop * 8));
  v.speed += clamp(ideal - v.speed, -dt * 4, dt * 7);
  v.braking = true;
  const step = Math.min(stop, -v.speed * dt);
  if (!step || !move(v, p, v.x, v.z + r.heading * step, v.yaw)) v.speed = 0;
}

function startCurve(v, length = 0) {
  v.route.curve = { x: v.x, z: v.z, yaw: v.yaw, t: 0, length, back: false };
  v.stalled = 0;
}

// A half circle puts a returning truck on the other side of the road.
// Passing uses two smooth lane changes, with a straight stretch between
// them. Each tick still sweeps the full rotated hull against live geometry.
function curveStep(v, p, dt) {
  const r = v.route,
    c = r.curve;
  const duration = c.length ? c.length / 5.8 : 2.65;
  const t = clamp(c.t + ((c.back ? -1 : 1) * dt) / duration, 0, 1);
  let x, z, yaw;
  if (c.length) {
    const d = t * c.length;
    const u = Math.min(d, c.length - d, 10) / 10;
    x = c.x - r.heading * 2 * track * u * u * (3 - 2 * u);
    z = c.z - r.heading * d;
    const slope = (2 * track * 6 * u * (1 - u)) / 10;
    yaw = c.yaw + Math.atan(t < 0.5 ? slope : -slope);
  } else {
    const a = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * t));
    x = c.x + r.heading * track * (Math.cos(a) - 1);
    z = c.z - r.heading * track * Math.sin(a);
    yaw = c.yaw + a;
  }
  const dist = Math.hypot(x - v.x, z - v.z),
    turn = yaw - v.yaw;
  if (!move(v, p, x, z, yaw)) {
    v.speed = 0;
    v.braking = true;
    v.stalled += dt;
    if (v.stalled > 1.8) c.back = true;
    return;
  }
  v.stalled = 0;
  v.steering = clamp(turn / dt, -1, 1);
  v.speed = ((c.back ? -1 : 1) * dist) / dt;
  v.braking = c.back;
  c.t = t;
  if (t === 1 || t === 0) {
    if (t === 1 && !c.length) r.heading *= -1;
    r.noPass = t === 0 && !!c.length;
    r.curve = null;
    v.speed = 0;
    v.steering = 0;
  }
}

function serviceStop(g, v, deploy) {
  v.route.noPass = false;
  v.route.stop = null;
  v.stalled = v.speed = 0;
  v.braking = true;
  if (v.inbound) {
    v.inbound = false;
    v.wait = 5;
  } else {
    v.inbound = true;
    v.wait = assault(g) ? (v.chassis.tracked ? 11 : 9) : 6;
    unload(v, deploy);
  }
}

function routeStep(g, v, dt, front, deploy) {
  const r = v.route,
    p = g.player;
  if (r.curve) {
    curveStep(v, p, dt);
    return;
  }
  v.steering = 0;
  if (r.reverse !== null || v.speed < 0) {
    backUp(v, p, dt);
    return;
  }
  if (v.wait > 0) {
    v.wait = Math.max(0, v.wait - dt);
    v.braking = true;
    return;
  }
  const target = v.inbound ? v.base.z : front;
  const remaining = Math.abs(v.z - target);
  const arrived = remaining < 0.04;
  const direction = arrived ? r.direction : Math.sign(v.z - target);
  const swivel = direction !== r.heading;
  if (!v.speed) {
    if (swivel) {
      if (clearTurn(v, p, v.z)) {
        startCurve(v);
        return;
      }
      v.braking = true;
      v.stalled += dt;
      const alternate = v.z + r.heading * 12;
      if (
        v.stalled > 1.35 &&
        (arrived || remaining > 13) &&
        clearTurn(v, p, alternate) &&
        gap(v, p, v.x, v.z, -r.heading, 18) > 13
      ) {
        r.reverse = alternate;
        // If the boarding bay is occupied, skip this pickup altogether.
        if (arrived && v.inbound) v.inbound = false;
      }
      return;
    }
    if (arrived) {
      serviceStop(g, v, deploy);
      return;
    }
  }
  const room = gap(v, p, v.x, v.z, r.heading, 39);
  const blocked = room < remaining + 1.4;
  const stop = swivel ? 0 : blocked ? Math.max(0, room - 11) : remaining;
  const thrust = driveScale(v);
  const ideal = Math.min(v.chassis.top * 0.96 * thrust, Math.sqrt(stop * 14));
  v.braking = ideal < v.speed - 0.12;
  v.speed += clamp(ideal - v.speed, -dt * 11, dt * 5.6 * thrust);
  let step = swivel ? v.speed * dt : Math.min(remaining, v.speed * dt);
  if (step > 0 && !move(v, p, v.x, v.z - r.heading * step, v.yaw)) {
    v.speed = step = 0;
    v.braking = true;
  }
  if (!swivel && step === remaining) v.speed = 0;
  if (step > 0) r.noPass = false;
  if (!blocked || swivel || v.speed > 0.15) {
    v.stalled = 0;
    return;
  }
  // Wait for pedestrians or a moving convoy to clear. Pass a persistent
  // obstacle only if there is enough clear road to merge back before the stop.
  v.stalled += dt;
  if (v.stalled < 1.35) return;
  const opposite = v.x - r.heading * 2 * track;
  const length = room + 29;
  if (
    !r.noPass &&
    room >= 9 &&
    length + 4 < remaining &&
    gap(v, p, opposite, v.z, r.heading, length + 12) > length + 5 &&
    gap(v, p, v.x, v.z - r.heading * (length - 10), r.heading, 18) > 13
  ) {
    startCurve(v, length);
  } else if (v.stalled > 3.6) {
    // A completely closed road is a real stop, not a new spawn point.
    // Let existing passengers out here; never collect replacements remotely.
    if (!v.inbound) serviceStop(g, v, deploy);
    else {
      v.inbound = false;
      v.stalled = 0;
    }
  }
}

export function convoyStep(g, v, dt, deploy) {
  if (!v.enabled || !v.ai || dt <= 0) return;
  if (v.chassis.artillery) return;
  if (v.chassis.combat) return formationStep(g, v, dt);
  const front = frontStop(g, v);
  if (v.destroyed) {
    unload(v, deploy);
    resetRoute(v, 3);
    return;
  }
  routeStep(g, v, dt, front, deploy);
  v.rpm = 0.14 + (0.76 * Math.abs(v.speed)) / v.chassis.top;
  v.sync();
  for (const b of v.passengers) follow(b, v);
  for (const b of g.bots) {
    if (!b.alive || Math.abs(b.x - v.x) > 5 || Math.abs(b.z - v.z) > 18)
      continue;
    yieldToPlayer(b, v, v, v.obstacles, dt);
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
      (p.smokes ?? 2) >= 2 &&
      p.inventory.every((a, i) => a.reserve >= inventory[i].reserve))
  )
    return false;
  for (const [i, a] of p.inventory.entries())
    a.reserve = Math.max(a.reserve, inventory[i].reserve);
  p.grenades = Math.max(p.grenades, 2);
  p.smokes = Math.max(p.smokes ?? 0, 2);
  p.resupplyAt = g.time + 12;
  return true;
}

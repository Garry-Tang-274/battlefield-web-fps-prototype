// The Osprey carries two existing members of Alpha. The only time they
// start seated is at mission start; after that they must reach the ramp.
import {
  circleFree,
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import {
  approach,
  rampArc,
  startDescent,
} from "./air-section.js?rev=20261226-r1";
import { flooded } from "./theatre.js?rev=20261226-r1";
import { carries } from "./modes.js?rev=20261226-r1";
import { safeExit } from "./vehicles.js?rev=20261226-r1";

export const LIFT_HEIGHT = 14;
export const PICKUP_RANGE = 64;
const BOARD_WALK = 0.46;
const EXIT_WALK = 0.39;
const stopped = (v) => v.altitude <= 0.17 && Math.abs(v.speed) < 0.6;
const wing = (b) => (b.slot === 1 ? -1 : 1);

function relative(v, across, aft) {
  const s = Math.sin(v.yaw),
    c = Math.cos(v.yaw);
  return { x: v.x + c * across + s * aft, z: v.z - s * across + c * aft };
}

// The visual hatch is at +4.2, its open ramp ends at +5.5. At oblique
// headings the axis-aligned hull may extend a little past that point.
function ramp(g, v, side, flight) {
  for (const aft of [5.58, 6.2, 6.9]) {
    const at = relative(v, side * (flight ? 0.34 : 0.56), aft);
    if (Math.max(Math.abs(at.x), Math.abs(at.z)) >= v.limit - 1) continue;
    at.y = flight
      ? v.y +
        0.265 -
        5.41 * Math.sin(v.pitch ?? 0) +
        0.34 * side * Math.sin(v.roll ?? 0)
      : surfaceHeight(at.x, at.z);
    if (!flight && (flooded(at.x, at.z) || Math.abs(at.y - v.y) > 0.55))
      continue;
    if (!circleFree(at.x, at.z, 0.52, g.world.obstacles, at.y, 1.9)) continue;
    if (
      !lineOfSight(
        { x: v.x, y: v.y + 1, z: v.z },
        { ...at, y: at.y + 0.9 },
        v.obstacles,
      )
    )
      continue;
    return at;
  }
  return null;
}
function groundPost(g, v, b) {
  const at = ramp(g, v, wing(b), false);
  if (
    at &&
    !g.bots.some((u) => u.alive && distance(u, at) < 0.98) &&
    (g.player.dead || distance(g.player, at) > 0.98)
  )
    return at;
  const exit = safeExit(v, g.world.obstacles, [g.player, ...g.bots]);
  return exit && { ...exit, y: surfaceHeight(exit.x, exit.z) };
}
function jump(g, nav, v, b) {
  if (v.altitude < LIFT_HEIGHT || v.speed < -1) return null;
  const side = wing(b),
    exit = ramp(g, v, side, true);
  if (!exit) return null;
  const from = { ...relative(v, side * 4.85, 7.55), y: v.y - 3.14 };
  for (let i = 1; i <= 12; i++) {
    const pt = rampArc(exit, from, i / 12);
    if (!circleFree(pt.x, pt.z, 0.48, g.world.obstacles, pt.y, 1.9))
      return null;
  }
  // Each passenger has an independent corridor and their own reserved
  // landing. Don't assume a high, fast pass clears the whole wing.
  const lead = clamp(0.36 * v.speed + 0.25 * v.altitude, 4, 29);
  for (const [x, z] of [
    [12, -lead],
    [17, -lead * 0.6],
    [13, 3],
    [9, 11],
    [21, 10],
    [7, -lead],
    [6, 16],
  ]) {
    const goal = relative(v, x * side, z);
    const plan = approach(
      g,
      nav,
      b,
      from,
      goal,
      side,
      v.speed > 8 ? v.obstacles : g.world.obstacles,
    );
    if (plan) return { ...plan, exit };
  }
  return null;
}

function follow(b, v) {
  b.x = v.x;
  b.y = v.y;
  b.z = v.z;
}
function clearGoal(b) {
  b.rampGoal = null;
  b.navTime = 0;
  b.dest = null;
  b.path = [];
}
function board(v, b, time) {
  clearGoal(b);
  if (time > 0) {
    const x = b.x - v.x,
      z = b.z - v.z,
      c = Math.cos(v.yaw),
      s = Math.sin(v.yaw);
    b.bayEntry = { at: time, x: x * c - z * s, z: x * s + z * c };
  }
  b.departure = { x: v.x, z: v.z };
  b.passenger = v;
  b.alive = false;
  b.respawn = b.fallTime = b.flash = b.arc = b.coverTime = 0;
  b.target = b.evade = b.recalled = b.coverDest = null;
  b.moving = false;
  b.model.group.visible = false;
  v.passengers.push(b);
  follow(b, v);
}
export function prepareAirlift(g, v) {
  if (!g.columns || !v.chassis.tilt || v.airlift) return;
  v.airlift = {
    get count() {
      return v.passengers.length;
    },
    boarding: false,
    ready: false,
    door: 0,
    unloading: null,
    next: 0,
    hold: 0,
    check: 0,
    inbound: [],
    preview: null,
    jumpTime: -99,
  };
  if (g.time === 0)
    for (const b of g.bots.slice(0, 2)) {
      if (b.alive && b.squad === 0 && b.team === 1) board(v, b);
    }
}
function eligible(g, v, b) {
  return (
    b.team === 1 &&
    b.squad === 0 &&
    b.alive &&
    !b.passenger &&
    !b.insertion &&
    !b.assisting &&
    b !== g.player.medic &&
    !carries(g, b) &&
    distance(v, b) <= PICKUP_RANGE
  );
}
function dismiss(a) {
  a.boarding = false;
  for (const b of a.inbound) clearGoal(b);
  a.inbound = [];
}
function nextExit(g, nav, v, kind) {
  for (const b of v.passengers) {
    const plan = kind === "air" ? jump(g, nav, v, b) : groundPost(g, v, b);
    if (plan) return { b, plan };
  }
  return null;
}
function release(g, v, kind, first) {
  const a = v.airlift;
  a.unloading = kind;
  a.lead = first;
  if (kind === "air") a.jumpTime = g.time;
  // If the pilot immediately reverses a pickup, finish the incoming
  // stride before the same narrow ramp is used in the other direction.
  a.next = Math.max(g.time + 0.56, a.hold + EXIT_WALK);
  a.hold = a.next + 0.38;
  a.preview = null;
  a.ready = false;
}

// Called on a discrete Z press. Re-check now rather than trusting the
// five-Hz dash preview. T remains a separate order for the ground squad.
export function liftOrder(g, nav, v) {
  const a = v.airlift;
  if (!a || a.unloading || v.destroyed) return null;
  if (a.boarding) {
    dismiss(a);
    return "cancel";
  }
  if (a.count) {
    const kind = stopped(v) ? "ground" : "air";
    if (kind === "air" && v.altitude < LIFT_HEIGHT) return "height";
    const bay = nextExit(g, nav, v, kind);
    if (!bay) return "blocked";
    release(g, v, kind, bay.b);
    return "release";
  }
  if (!stopped(v)) return "park";
  for (const b of g.bots.slice(0, 2)) {
    if (!eligible(g, v, b)) continue;
    const goal = ramp(g, v, wing(b), false);
    if (!goal) continue;
    clearGoal(b);
    b.rampGoal = { x: goal.x, z: goal.z, stop: 0.52, cache: true };
    a.inbound.push(b);
  }
  if (!a.inbound.length) return "empty";
  a.boarding = true;
  a.until = g.time + 22;
  return "boarding";
}

function receive(g, v, send) {
  const a = v.airlift;
  if (!stopped(v) || g.time >= a.until || g.player.ride !== v) {
    dismiss(a);
    send("cancel", v);
    return;
  }
  for (let i = a.inbound.length - 1; i >= 0; i--) {
    const b = a.inbound[i];
    if (!eligible(g, v, b) || !b.rampGoal) {
      clearGoal(b);
      a.inbound.splice(i, 1);
      continue;
    }
    if (
      a.door < 0.95 ||
      g.time < a.hold ||
      distance(b, b.rampGoal) > 1.44 ||
      Math.abs(v.y - b.y) > 1.1
    )
      continue;
    const at = ramp(g, v, wing(b), false);
    if (
      !at ||
      distance(b, at) > 1.44 ||
      !lineOfSight(
        { x: b.x, y: b.y + 0.84, z: b.z },
        { ...at, y: at.y + 0.82 },
        g.world.obstacles,
      )
    )
      continue;
    board(v, b, g.time);
    a.hold = g.time + BOARD_WALK + 0.03;
    a.inbound.splice(i, 1);
    send("boarded", v);
  }
  if (!a.inbound.length) {
    a.boarding = false;
    if (!a.count) send("cancel", v);
  }
}

// Award the first long transfer per member per round, only once they
// actually set foot on land. Boarding in place or losing a hull pays zero.
export function landed(g, b) {
  const departure = b.departure;
  b.departure = null;
  if (!departure || b.airliftCredited || distance(b, departure) < 40)
    return false;
  b.airliftCredited = true;
  g.stats.airlifts++;
  g.stats.support += 60;
  g.stats.score += 60;
  return true;
}
function letOut(g, nav, v, send) {
  const a = v.airlift,
    air = a.unloading === "air";
  // Revalidate the member walking down the ramp, not any available
  // passenger. If their corridor closes, keep that member aboard.
  const b = a.lead;
  const plan = air ? jump(g, nav, v, b) : stopped(v) && groundPost(g, v, b);
  if (!plan) {
    a.unloading = null;
    a.lead = null;
    a.check = g.time + 0.35;
    send("blocked", v);
    return;
  }
  v.passengers.splice(v.passengers.indexOf(b), 1);
  a.lead = v.passengers[0] ?? null;
  b.passenger = null;
  b.bayEntry = null;
  b.model.group.visible = true;
  b.model.reset();
  if (air) {
    startDescent(b, plan);
  } else {
    Object.assign(b, plan, {
      alive: true,
      yaw: v.yaw + Math.PI,
      thinkTime: 0.17,
      navTime: 0,
    });
    send("ashore", b);
    if (landed(g, b)) send("delivered", b);
  }
  b.model.group.position.set(b.x, b.y, b.z);
  b.model.group.rotation.set(0, b.yaw, 0);
  a.next = g.time + (air ? 0.56 : 0.48);
  a.hold = a.next;
}

export function stepAirlift(g, nav, v, dt, send) {
  const a = v.airlift;
  if (!a) return;
  if (v.destroyed) {
    // Use the same reinforcement queue as lost AI shuttles.
    dismiss(a);
    for (const b of v.passengers) {
      b.passenger = b.departure = b.bayEntry = null;
      b.model.group.visible = false;
      b.respawn = 3;
      b.revived = true;
    }
    v.passengers.length = 0;
    v.airlift = null;
    return;
  }
  for (const b of v.passengers) follow(b, v);
  if (a.boarding) receive(g, v, send);
  if (!a.unloading && !a.boarding && a.count && g.time >= a.check) {
    a.check = g.time + 0.2;
    const kind = stopped(v) ? "ground" : "air";
    const result = nextExit(g, nav, v, kind);
    a.ready = !!result;
    a.preview = kind === "air" && result ? result.plan.to : null;
    // If the pilot steps out, unload at the ramp. After a bail-out
    // the returning craft brings any remaining passengers to the apron.
    if (g.player.ride !== v && kind === "ground" && result)
      release(g, v, kind, result.b);
  }
  if (!a.count || a.unloading) {
    a.ready = false;
    a.preview = null;
  }
  a.door = clamp(
    a.door + (a.unloading || a.boarding || g.time < a.hold ? 3 : -2.7) * dt,
    0,
    1,
  );
  if (a.unloading && g.time >= a.next) {
    if (a.count) letOut(g, nav, v, send);
    else a.unloading = null;
  }
}

// Bridge the dark cabin and the physical exit with the same character rig.
// Only the pose moves on deck: the unit remains a non-scoring passenger
// until its actual release, and has no second representation on the map.
export function rampPose(b, time) {
  const v = b.passenger,
    a = v.airlift;
  const leaving = a.lead === b && !!a.unloading && a.next - time <= EXIT_WALK;
  const entry = b.bayEntry;
  const weight = leaving
    ? 1 - (a.next - time) / EXIT_WALK
    : entry
      ? 1 - (time - entry.at) / BOARD_WALK
      : -1;
  if (weight < 0 || weight > 1) return null;
  const flight = leaving && a.unloading === "air";
  const x = leaving ? wing(b) * (flight ? 0.34 : 0.56) : entry.x;
  const z = leaving ? 5.58 : entry.z;
  const aft = 3.23 + (z - 3.23) * weight;
  const rise = clamp((aft - 4.18) / 1.4, 0, 1);
  const yaw =
    v.yaw + (leaving ? Math.PI + wing(b) * (flight ? 0.92 : 0.24) * rise : 0);
  return {
    x: x * weight,
    z: aft,
    y: 0.81 - (flight ? 0.545 : 0.77) * rise,
    yaw,
    duck: 0.52 - (flight ? 0.3 : 0.43) * rise,
    walk: (leaving ? weight : 1 - weight) * 2.35,
    motionX: -Math.sin(yaw),
    motionZ: -Math.cos(yaw),
    moving: true,
    touchdownAt: -99,
  };
}

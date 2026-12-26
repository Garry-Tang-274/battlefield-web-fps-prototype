import {
  box,
  circleFree,
  clamp,
  createNav,
  damp,
  distance,
  indexWalls,
  moveScout,
  yieldToPlayer,
} from "./core.js?rev=20261226-r3";
import { stepAir, suspension } from "./vehicles.js?rev=20261226-r3";
import { driveScale } from "./hull-fault.js?rev=20261226-r3";
import { navalPatrol } from "./broadside-tactics.js?rev=20261226-r3";

// All posts are map-space parking locations, not shortcuts for moving units.
// Only a fresh spawn can move up to the next post. Empty seats stay empty.
const posts = {
  aiAir: [
    [
      [-40, 232],
      [12, 94],
      [40, -160],
    ],
    [
      [-10, 130],
      [-28, -114],
      [40, -235],
    ],
  ],
  pilotAir: [
    [
      [19, 234],
      [20, 130],
      [-32, -160],
    ],
    [
      [20, 130],
      [18, -129],
      [-19, -234],
    ],
  ],
  aiRoad: [
    [
      [0, 224],
      [0, 96],
      [0, -129],
    ],
    [
      [32, 148],
      [0, -96],
      [0, -232],
    ],
  ],
  pilotRoad: [
    [
      [-2.6, 234],
      [-14, 130],
      [0, -114],
    ],
    [
      [-2.6, 140],
      [0, -114],
      [11, -235],
    ],
  ],
};
export function combatPost(v, mode, attack, band = 0) {
  const d = (mode === "breakthrough" ? attack : 1) * (v.ai ? v.team : 1);
  const yaw = d < 0 ? Math.PI : 0;
  if (v.chassis.artillery) {
    // Clear the vehicle footprint, chase camera and initial rocket ascent
    // on every island layout. Only respawns use the next sector's bay.
    if (v.ai)
      return mode === "breakthrough"
        ? { x: 62 * d, z: 190 * d, yaw }
        : { x: 17 * d, z: 170 * d, yaw };
    if (mode === "training") return { x: -58, z: 55, yaw: 0 };
    if (mode !== "breakthrough") return { x: -41, z: 73, yaw: 0 };
    const [x, z] =
      d > 0
        ? [
            [-21, 223],
            [25, 130],
            [23, -124],
          ][band]
        : [
            [27, 137],
            [24, -130],
            [35, -235],
          ][band];
    return { x, z, yaw };
  }
  if (v.chassis.foil) {
    // A clear sailing line through all three western slipways.
    const z =
      mode !== "breakthrough"
        ? 134
        : d > 0
          ? [152, 24, -128][band]
          : [18, -126, -249][band];
    return { x: -134, z, yaw };
  }
  if (v.chassis.walker) {
    if (mode === "training") return { x: -69.7, z: 55, yaw };
    if (mode !== "breakthrough") return { x: -12, z: 77, yaw: -0.593 };
    const [x, z] =
      d > 0
        ? [
            [2.6, 240],
            [-8, 141],
            [-29, -117],
          ][band]
        : [
            [2.6, 140],
            [-27, -131],
            [-7, -244],
          ][band];
    return { x, z, yaw };
  }
  if (v.dummy) return { x: -69.7, z: -18.4, yaw: Math.PI };
  const air = v.chassis.air;
  if (mode === "training")
    return { x: air ? -45 : -65, z: air ? 70 : 55, yaw: 0 };
  if (mode !== "breakthrough") {
    if (!v.ai)
      return air ? { x: 38, z: 28, yaw: 1.4 } : { x: 17, z: 75, yaw: 0 };
    if (air) return d > 0 ? { x: 12, z: 94, yaw } : { x: -28, z: -114, yaw };
    return { x: 0, z: d > 0 ? 56 : -96, yaw };
  }
  const key = (v.ai ? "ai" : "pilot") + (air ? "Air" : "Road");
  const [x, z] = posts[key][d > 0 ? 0 : 1][band];
  // Both A terminals have a clear approach behind the barricade. Starting
  // on that flank also keeps the defending tank off the opposing runway.
  if (key === "aiRoad" && d < 0 && band === 0 && v.route?.west)
    return { x: -x, z, yaw };
  return { x, z, yaw };
}

// Build one conservative road graph for the formation on the middle
// island. Give the corners room to swing through a pivot. Existing A*
// includes a swept-edge test, so no narrow signpost can be skipped.
const roads = new WeakMap();
const margin = 3.4;
function padded(b) {
  return {
    minX: b.minX - margin,
    maxX: b.maxX + margin,
    minZ: b.minZ - margin,
    maxZ: b.maxZ + margin,
    minY: 0,
    maxY: 3,
  };
}
export function prepareRoad(fleet, v) {
  if (roads.has(fleet)) return;
  const walls = v.obstacles
    .filter(
      (b) =>
        !b.vehicle &&
        !b.disabled &&
        b.maxY > 0.04 &&
        // Both side gates can close after this graph is built. Keep the
        // full-width central corridor as the reliable through route.
        (b.shutter || b.minY < 3) &&
        b.minX < 105 &&
        b.maxX > -105,
    )
    .map(padded);
  for (const side of [-1, 1]) walls.push(box(190 * side, 0, 188, 4, 565));
  roads.set(fleet, createNav(indexWalls(walls), 272, 4));
}

const noKeys = new Set();
function line(g) {
  return g.mode === "breakthrough" ? Math.min(2, g.stage) : 1;
}
function centre(g, v) {
  const flags = g.world.points;
  if (g.mode === "breakthrough")
    return flags.find((q) => q.band === line(g) && Math.abs(q.x) < 100);
  const mid = flags.find((q) => q.id === "D");
  if (
    g.mode === "skirmish" ||
    g.escort ||
    g.salvage ||
    mid.contested ||
    mid.owner !== v.team
  )
    return mid;
  const far = flags.find((q) => q.id === (v.team > 0 ? "G" : "A"));
  return far.owner === v.team && !far.contested ? mid : far;
}

// Strike aircraft follow the active belt or a contested outpost. Give
// each flight a long dwell, rather than changing its mind every frame.
function patrol(g, v, r) {
  if (g.broadside) return navalPatrol(g, v, r.goal);
  const flags = g.world.points;
  if (g.escort) {
    const open = g.escort.lanes.filter((q) => !q.locked);
    // Follow the live tug of war instead of circling every lane in order.
    // Keep some momentum on long crossings; prefer unprotected reversals.
    const priority = (q) =>
      -v.team * (q.progress * 1.9 + q.owner * 0.8) +
      (q.contested ? 0.35 : 0) -
      distance(q, v) / 475 -
      (r.goal === q && !q.contested ? 0.52 : 0);
    return (
      open.sort((a, b) => priority(b) - priority(a))[0] ?? g.escort.lanes[1]
    );
  }
  if (g.mode === "skirmish" || g.salvage) {
    const lane = (Math.floor(g.time / 29) + (v.team > 0 ? 0 : 1)) % 3;
    return { x: [0, 210, -210][lane], z: 0 };
  }
  const belt =
    g.mode === "breakthrough"
      ? flags.filter(
          (q) =>
            q.band === line(g) && (!g.blackout || q.panel?.state !== "off"),
        )
      : flags;
  let best,
    cost = Infinity;
  for (const q of belt) {
    const east = (q.x > 100 && v.team > 0) || (q.x < -100 && v.team < 0);
    const score =
      distance(q, v) -
      (q.contested ? 235 : 0) +
      (g.blackout && q.panel?.state === "armed" ? -235 : 0) +
      (q.owner === v.team ? 62 : 0) +
      (q === r.goal && !q.contested ? 358 : 0) +
      (Math.abs(q.x) < 100 ? 54 : east ? -65 : 0);
    if (score < cost) {
      cost = score;
      best = q;
    }
  }
  return best;
}

// Project both rotor discs, not just the heading of the nose: on station
// the pilot is crabbing sideways almost the entire time.
function crossing(v, other) {
  const x = other.x - v.x,
    z = other.z - v.z;
  if (Math.abs(x) > 112 || Math.abs(z) > 112) return false;
  if (x * x + z * z < 30 * 30) return true;
  const a = Math.sin(v.yaw),
    b = Math.cos(v.yaw);
  const c = Math.sin(other.yaw),
    d = Math.cos(other.yaw);
  const dx =
    a * v.speed - b * v.airDrift - c * other.speed + d * other.airDrift;
  const dz =
    b * v.speed + a * v.airDrift - d * other.speed - c * other.airDrift;
  const t = clamp(
    -(x * dx + z * dz) / Math.max(0.01, dx * dx + dz * dz),
    0,
    1.65,
  );
  return (x + t * dx) ** 2 + (z + t * dz) ** 2 < 24 * 24;
}

// Neither team permanently owns the high slot. Break up and out of a
// lock, then descend to cover the infantry. Assign the upper slot once
// per crossing by altitude, breaking a tie by position, not faction.
function flightLane(g, v, r) {
  const elapsed = g.time - (v.power?.decoys?.at ?? -Infinity);
  r.breaking = elapsed < 3.8;
  const ride = g.player.ride;
  const reserved =
    ride?.id === "kite" && ride.crewSeat === 1 && distance(v, ride) < 64;
  const other = g.world.fleet.find(
    (u) => u !== v && u.ai && u.chassis.air && u.enabled && !u.destroyed,
  );
  if (other && crossing(v, other)) {
    if (r.passing == null) {
      // The first aircraft may already have advanced one tick. Ignore
      // those centimetres when deciding which pilot is above the other.
      const rank =
        Math.abs(v.y - other.y) > 0.3
          ? v.y - other.y
          : Math.abs(v.x - other.x) > 1
            ? v.x - other.x
            : v.z - other.z;
      r.passing = other.route.passing == null ? rank > 0 : !other.route.passing;
    }
    r.clearAt = g.time + 0.85;
  } else if (!other || g.time >= r.clearAt) r.passing = null;
  if (reserved) {
    // Leave the player's delegated orbit at 53 m clear. A pilot already
    // above it can split upward without flying down through that orbit.
    if (v.y > 53) return r.passing && other?.y > 53 ? 67 : 60;
    return r.passing === false && other?.y <= 53 ? 39 : 46;
  }
  return (r.passing ?? r.breaking) ? 60 : 46;
}

function fly(g, v, r, dt) {
  if (
    !r.goal ||
    r.goal.locked ||
    r.band !== line(g) ||
    (g.blackout && r.goal.panel?.state === "off") ||
    g.time >= r.next
  ) {
    r.band = line(g);
    r.goal = patrol(g, v, r);
    r.next = g.time + 23;
  }
  r.level = flightLane(g, v, r);
  stepAir(v, noKeys, dt, g.world.rain?.value ?? 0, g.time, g.bots, r.goal);
}

// Two alternates at each approach. The player may park in one bay or
// block a narrow section; the next search considers current traffic.
function approach(v, r, i) {
  const { goal: q, direction: d } = r;
  const alternate = (r.phase + i) % 2;
  if (Math.abs(q.z) < 70) {
    if (r.east) return { x: alternate ? 76 : 64, z: -12 };
    if (d < 0) return { x: 0, z: alternate ? -68 : -56 };
    if (i) return Math.abs(v.z - 82) < 2 ? { x: 32, z: 12 } : { x: 0, z: 82 };
    return { x: 0, z: 52 };
  }
  const s = Math.sign(q.z),
    flank = Math.sign(q.x);
  return d === s
    ? { x: flank * (alternate ? 12 : 20), z: s * 188 }
    : { x: flank * (alternate ? 40 : 28), z: q.id === "A" ? 166 : s * 180 };
}
// The gantry in Breakwater has a signed bypass narrower than a full
// pivot. Approach in line, steer around the base and straighten up.
// Railhead instead takes the eastern loop around the rail platforms.
function bypass(g, v, r, nav, mobile) {
  if (
    g.world.map?.id !== "breakwater" ||
    Math.abs(v.x) > 0.2 ||
    v.z < 15 ||
    v.z > 67 ||
    r.goal.id !== "G" ||
    r.blockedLane
  )
    return null;
  const bend = [
    [0, 8],
    [-4, 0],
    [-4, -17],
    [0, -25],
    [0, -86],
  ].map(([x, z]) => ({ x, z }));
  const tail = nav.route(bend.at(-1), approach(v, r, 0), mobile);
  return tail.length ? bend.concat(tail) : null;
}
const pedestrianGap = 4.65;
function sweep(v, x, z, dx, dz) {
  const probe = {
    x,
    z,
    yaw: Math.atan2(dx, dz),
    limit: v.limit,
    chassis: v.chassis,
  };
  const { hitX, hitZ } = moveScout(probe, dx, dz, 0, v.obstacles);
  return !hitX && !hitZ;
}
// On the short central patrol the driver may be too close to a pedestrian
// to enter the padded route grid. Pull back, pivot onto the free shoulder,
// pass and rejoin the lane. Probe every pivot before committing to the turn.
function shoulder(v, p, stop) {
  const gap = pedestrianGap + 0.1;
  const dir = Math.sign(stop.z - v.z);
  if (
    p.dead ||
    p.vehicle ||
    Math.abs(p.y - v.y) >= 3 ||
    Math.abs(p.x) >= gap ||
    (p.z - v.z) * dir <= 0
  )
    return null;
  function hold() {
    const z = p.z - dir * Math.sqrt(gap * gap - p.x * p.x);
    return (z - v.z) * dir > 1 ? [{ x: 0, z }] : [];
  }
  if (distance(p, stop) < gap) return hold();
  if ((stop.z - p.z) * dir <= 0) return null;
  const radius = Math.hypot(v.chassis.halfWidth, v.chassis.halfLength) + 0.08;
  const clear = (u, z) =>
    circleFree(u, z, radius, v.obstacles, v.y, v.chassis.roof);
  for (const side of p.x < 0 ? [1, -1] : [-1, 1]) {
    const x = p.x + side * gap;
    if (Math.abs(x) > 5.5) continue;
    // One side of the crossing may need a wider approach than the other.
    // Allow a slight overshoot if the end post is too narrow for a pivot.
    function turn(d) {
      for (let span = 5.25; span <= 11.25; span += 0.25) {
        const z = p.z + d * span;
        if ((z - stop.z) * dir > 2.5) break;
        if (!clear(0, z) || !clear(x, z)) continue;
        if (!sweep(v, x, p.z, 0, z - p.z)) break;
        return [
          { x, z },
          { x: 0, z },
        ];
      }
      // A crate can close the shoulder immediately beyond the pedestrian.
      // A 30° tangent can slip back across the lane without clipping them.
      const z = p.z + d * 1.35;
      const dx = -side * 2.1 - x,
        dz = d * Math.sqrt(3) * Math.abs(dx);
      if (
        (z + dz - stop.z) * dir <= 2.5 &&
        clear(x, z) &&
        clear(x + dx, z + dz) &&
        clear(0, z + dz) &&
        sweep(v, x, p.z, 0, z - p.z) &&
        sweep(v, x, z, dx, dz)
      )
        return [
          { x, z },
          { x: x + dx, z: z + dz },
          { x: 0, z: z + dz },
        ];
    }
    const enter = turn(-dir),
      leave = turn(dir);
    if (enter && leave) {
      const path = enter.reverse().concat(leave);
      if (Math.abs(path.at(-1).z - stop.z) > 0.05) path.push(stop);
      return path;
    }
  }
  // No room to turn. Hold short of the obstruction and keep the route
  // reversible instead of entering the player's padded navigation cell.
  return hold();
}

// Parked vehicles leave room to roll between the bays but not to pivot
// there. Back out on the centre line, turn in the loading square and
// make one straight crossing to the eastern loop. Use the full padded
// graph at each turn and sweep both legs against live obstacles.
function apronExit(v, p, stop, nav, mobile) {
  if (Math.abs(v.x) > 0.15 || v.z < 39 || v.z > 65) return [];
  const corner = { x: 0, z: 69.2, crossing: true };
  const exit = { x: 24, z: corner.z, crossing: true };
  if (
    !nav.clear(corner, corner, mobile) ||
    !nav.clear(exit, exit, mobile) ||
    !sweep(v, v.x, v.z, -v.x, corner.z - v.z) ||
    !sweep(v, 0, corner.z, exit.x, 0)
  )
    return [];
  if (
    !p.dead &&
    !p.vehicle &&
    Math.abs(p.y - v.y) < 3 &&
    (Math.hypot(p.x, p.z - clamp(p.z, v.z, corner.z)) < pedestrianGap ||
      Math.hypot(p.x - clamp(p.x, 0, exit.x), p.z - corner.z) < pedestrianGap)
  )
    return [];
  const path = nav.route(exit, stop, mobile);
  return path.length ? [corner, exit, ...path] : [];
}
function route(g, v, r) {
  const nav = roads.get(g.world.fleet);
  const mobile = [];
  for (const j of g.world.fleet) {
    if (
      j === v ||
      !j.enabled ||
      j.destroyed ||
      j.y > v.y + 3 ||
      Math.abs(j.x) > 100
    )
      continue;
    mobile.push(padded(j.collider));
  }
  const p = g.player;
  if (!p.dead && !p.vehicle && p.y < 3)
    mobile.push(padded(box(p.x, p.z, 1, 2, 1)));
  const shortcut = bypass(g, v, r, nav, mobile);
  if (shortcut) {
    r.path = shortcut;
    return;
  }
  const centreLane = r.goal.id === "D" && r.direction > 0 && !r.east;
  if (centreLane && Math.abs(v.x) < 0.1 && v.z >= 14 && v.z < 65) {
    const near = g.world.map?.id === "breakwater" ? 17 : 42;
    const stop = { x: 0, z: v.z > 45 ? near : 54 };
    const diversion = shoulder(v, p, stop);
    if (diversion || !r.blockedLane) {
      r.path = diversion || [stop];
      if (!r.path.length) {
        r.blockedLane = false;
        r.next = g.time + 0.85;
      }
      return;
    }
  }
  for (let i = 0; i < 2; i++) {
    const stop = approach(v, r, i);
    // Swing off the runway towards A before pivoting. The mesh planner's
    // shorter corner is in the middle of two through lanes. Reserve the
    // entire bend only if both swept edges are free of live traffic.
    if (r.goal.id === "A" && v.z > 210 && r.direction > 0) {
      const turn = { x: Math.sign(stop.x) * 9.75, z: 184 };
      if (nav.clear(v, turn, mobile) && nav.clear(turn, stop, mobile)) {
        r.path = [turn, stop];
        r.blocked = 0;
        return;
      }
    }
    const path = nav.route(v, stop, mobile);
    if (
      path.length &&
      (!centreLane || i || path.length <= 5 || Math.abs(v.z - 82) < 2)
    ) {
      if (centreLane && !i && path.at(-1).x === 0)
        path.push({ x: 0, z: g.world.map?.id === "breakwater" ? 17 : 42 });
      r.path = path;
      r.blocked = 0;
      return;
    }
  }
  if (g.mode === "conquest" && r.goal.id === "G")
    r.path = apronExit(v, p, approach(v, r, 0), nav, mobile);
  if (!r.path.length) r.next = g.time + 1.8;
}

function roll(g, v, r, dt) {
  const goal = centre(g, v);
  // Finish the straight crossing before turning for a changed objective.
  // A fresh hull must always discard its predecessor's route.
  if (!r.goal || (r.goal !== goal && !r.path?.[0]?.crossing)) {
    r.goal = goal;
    r.east =
      goal.id === "D" &&
      (r.direction < 0
        ? v.z > 30
        : v.z < -65 || (g.mode === "conquest" && v.x > 23 && v.z < 90));
    r.next =
      g.time +
      (r.direction > 0 && g.mode === "breakthrough" && g.stage === 1 ? 4.5 : 0);
    r.blockedLane = false;
    r.path = [];
    r.phase = 0;
  }
  if (!r.path.length && g.time >= r.next && Math.abs(v.speed) < 0.01)
    route(g, v, r);
  const dest = r.path[0];
  const range = dest ? distance(v, dest) : 0;
  const a = dest ? Math.atan2(v.x - dest.x, v.z - dest.z) - v.yaw : 0;
  const reverse = Math.cos(a) < -0.46 && range < 38;
  const error = reverse ? a + Math.PI : a;
  const heading = Math.atan2(Math.sin(error), Math.cos(error));
  const x = v.x,
    z = v.z,
    previous = v.speed;
  const steer = clamp(heading, -dt * v.chassis.turn, dt * v.chassis.turn);
  const thrust = driveScale(v);
  const ideal =
    Math.abs(heading) < 0.07
      ? (reverse ? -1 : 1) *
        Math.min(
          reverse ? v.chassis.reverse : v.chassis.top * 0.92 * thrust,
          Math.sqrt(range * 14),
        )
      : 0;
  v.speed += clamp(
    ideal - v.speed,
    -dt * 9,
    dt * 7 * (previous < 0 ? 1 : thrust),
  );
  v.braking = Math.abs(ideal) < Math.abs(previous);
  v.throttle = damp(v.throttle, ideal / v.chassis.top, 6, dt);
  v.steering = clamp(steer / dt, -1, 1);
  const step =
    Math.sign(v.speed) *
    Math.min(Math.abs(v.speed) * dt, dest ? range : Infinity);
  const yaw = v.yaw + steer;
  const dx = -Math.sin(yaw) * step,
    dz = -Math.cos(yaw) * step;
  const p = g.player;
  const occupied =
    !p.dead &&
    !p.vehicle &&
    Math.abs(p.y - v.y) < 3 &&
    Math.hypot(p.x - x - dx, p.z - z - dz) < pedestrianGap &&
    distance(p, v) > Math.hypot(p.x - x - dx, p.z - z - dz);
  const before = v.yaw;
  const queue = g.world.fleet.some(
    (j) =>
      j !== v &&
      j.ai &&
      j.chassis.tracked &&
      j.chassis.combat &&
      j.enabled &&
      !j.destroyed &&
      Math.abs(j.x - x) < 11 &&
      Math.abs(j.z - z) < 11 &&
      Math.hypot(j.x - x - dx, j.z - z - dz) < 8.5 &&
      distance(j, v) > Math.hypot(j.x - x - dx, j.z - z - dz),
  );
  if (!occupied && !queue) moveScout(v, dx, dz, steer, v.obstacles);
  const travel = Math.hypot(v.x - x, v.z - z);
  if (dest && distance(v, dest) < 0.035) {
    r.path.shift();
    if (!r.path.length) {
      r.phase++;
      r.next = g.time + 7;
      r.blockedLane = false;
    }
    v.speed = 0;
    r.blocked = 0;
  } else if (
    occupied ||
    queue ||
    travel < Math.abs(step) * 0.8 ||
    Math.abs(v.yaw - before - steer) > 0.0001
  ) {
    v.speed = 0;
    v.braking = true;
    r.blocked += dt;
    // The corridor has no room to replan a pivot. Wait for moving
    // traffic instead of dropping the only safe straight segment.
    if (r.blocked > 0.85 && !dest?.crossing) {
      r.blockedLane = true;
      r.path = [];
      r.blocked = 0;
      r.next = g.time;
    }
  } else r.blocked = 0;
  v.rpm = damp(
    v.rpm,
    0.25 +
      0.75 *
        Math.max(
          Math.abs(v.speed) / v.chassis.top,
          Math.abs(v.steering) * 0.58,
        ),
    5,
    dt,
  );
  suspension(v, x, z, previous, 1, dt, g.time);
  for (const b of g.bots)
    if (b.alive && distance(v, b) < 17) yieldToPlayer(b, v, v, v.obstacles, dt);
}

export function formationStep(g, v, dt) {
  if (v.dummy) return;
  if (v.destroyed) {
    v.route.goal = null;
    v.route.passing = null;
    v.route.next = 0;
    if (g.mode === "breakthrough")
      v.base = combatPost(v, g.mode, g.attack, line(g));
    return;
  }
  if (v.chassis.air) fly(g, v, v.route, dt);
  else roll(g, v, v.route, dt);
  v.sync();
}

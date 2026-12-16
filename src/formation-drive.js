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
} from "./core.js?rev=20261216-r7";
import { stepAir, suspension } from "./vehicles.js?rev=20261216-r7";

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
      [0, 148],
      [0, -96],
      [0, -232],
    ],
  ],
  pilotRoad: [
    [
      [-11, 234],
      [-14, 130],
      [0, -114],
    ],
    [
      [-10, 140],
      [0, -114],
      [11, -235],
    ],
  ],
};
export function combatPost(v, mode, attack, band = 0) {
  const d = (mode === "breakthrough" ? attack : 1) * (v.ai ? v.team : 1);
  const yaw = d < 0 ? Math.PI : 0;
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
            [7, 240],
            [-8, 141],
            [-29, -117],
          ][band]
        : [
            [6, 140],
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
    g.mode === "breakthrough" ? flags.filter((q) => q.band === line(g)) : flags;
  let best,
    cost = Infinity;
  for (const q of belt) {
    const east = (q.x > 100 && v.team > 0) || (q.x < -100 && v.team < 0);
    const score =
      distance(q, v) -
      (q.contested ? 235 : 0) +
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

function fly(g, v, r, dt) {
  if (!r.goal || r.goal.locked || r.band !== line(g) || g.time >= r.next) {
    r.band = line(g);
    r.goal = patrol(g, v, r);
    r.next = g.time + 23;
  }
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
    : { x: flank * (alternate ? 40 : 28), z: s * 180 };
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
  function sweep(x, z, dx, dz) {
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
        if (!sweep(x, p.z, 0, z - p.z)) break;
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
        sweep(x, p.z, 0, z - p.z) &&
        sweep(x, z, dx, dz)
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
  r.next = g.time + 1.8;
}

function roll(g, v, r, dt) {
  const goal = centre(g, v);
  if (r.goal !== goal) {
    r.goal = goal;
    r.east = goal.id === "D" && (r.direction < 0 ? v.z > 30 : v.z < -65);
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
  const ideal =
    Math.abs(heading) < 0.07
      ? (reverse ? -1 : 1) *
        Math.min(
          reverse ? v.chassis.reverse : v.chassis.top * 0.92,
          Math.sqrt(range * 14),
        )
      : 0;
  v.speed += clamp(ideal - v.speed, -dt * 9, dt * 7);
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
    if (r.blocked > 0.85) {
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
    v.route.next = 0;
    if (g.mode === "breakthrough")
      v.base = combatPost(v, g.mode, g.attack, line(g));
    return;
  }
  if (v.chassis.air) fly(g, v, v.route, dt);
  else roll(g, v, v.route, dt);
  v.sync();
}

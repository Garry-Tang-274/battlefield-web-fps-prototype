import {
  clamp,
  damp,
  distance,
  circleFree,
  surfaceHeight,
} from "./core.js?rev=20261213-r5";
import { WATER, flooded } from "./theatre.js?rev=20261213-r5";

// Reject overhangs separately at skid, cabin and blade heights. A low wall
// may sit under the tip of a rotor but must never cut through the cabin.
function clearAir(j, x, y, z, yaw, below = y) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    walls = j.obstacles;
  if (!circleFree(x, z, 1.65, walls, below - 0.09, y - below + 3.1))
    return false;
  if (!j.chassis.tilt) {
    return (
      circleFree(x, z, 2.48, walls, below + 0.96, y - below + 1.94) &&
      circleFree(
        x,
        z,
        j.chassis.rotor,
        walls,
        below + 2.76,
        y - below + 0.68,
      ) &&
      circleFree(
        x + s * 3.96,
        z + c * 3.96,
        1.31,
        walls,
        below + 1.11,
        y - below + 2.19,
      )
    );
  }
  // Osprey: two offset engine pods rotate from upward to forward thrust.
  // Sweep both vortices in height as the blade discs turn upright.
  const tilt = j.cruise * 1.396;
  const fwd = 0.21 + 1.28 * Math.sin(tilt);
  const rotorY = 3.05 + 1.28 * Math.cos(tilt);
  const half = 0.23 + 3.36 * Math.sin(tilt);
  for (const dir of [-1, 1]) {
    if (
      !circleFree(
        x + s * dir * 2.67,
        z + c * dir * 2.67,
        1.72,
        walls,
        below - 0.09,
        y - below + 3.54,
      )
    )
      return false;
    const u = x + dir * c * 4.45,
      v = z - dir * s * 4.45;
    if (
      !circleFree(
        u - s * fwd,
        v - c * fwd,
        3.39,
        walls,
        below + rotorY - half,
        y - below + 2 * half,
      ) ||
      !circleFree(
        u - s * 0.21,
        v - c * 0.21,
        1.38,
        walls,
        below + 2.26,
        y - below + 2.04,
      )
    )
      return false;
  }
  return true;
}

export function landable(j, crowd = []) {
  const { x, y, z, yaw, chassis } = j;
  const floor = surfaceHeight(x, z);
  if (flooded(x, z) || !clearAir(j, x, Math.max(floor, y), z, yaw, floor))
    return false;
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const u = chassis.halfWidth * 0.88,
    v = chassis.halfLength * 0.71;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const a = x + c * u * side + s * v * end,
        b = z - s * u * side + c * v * end;
      if (flooded(a, b) || Math.abs(surfaceHeight(a, b) - floor) > 0.47)
        return false;
    }
  }
  return !crowd.some((unit) => {
    if (!unit.alive && unit.dead !== false) return false;
    const dx = unit.x - x,
      dz = unit.z - z;
    return (
      Math.abs(dx * c - dz * s) < chassis.halfWidth + 0.98 &&
      Math.abs(dx * s + dz * c) < chassis.halfLength + 0.65
    );
  });
}

// A pilot can bail out beneath a crossbeam. Locate a clear vertical column
// along a short, unobstructed lateral path before attempting another climb.
function clearColumn(j, edge, top) {
  const lanes = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [0.707, 0.707],
    [0.707, -0.707],
    [-0.707, 0.707],
    [-0.707, -0.707],
  ];
  for (let d = 0.5; d <= 15; d += 0.5) {
    for (let i = lanes.length - 1; i >= 0; i--) {
      const [a, b] = lanes[i];
      const x = j.x + a * d,
        z = j.z + b * d;
      if (
        Math.max(Math.abs(x), Math.abs(z)) > edge ||
        surfaceHeight(x, z) > j.y ||
        !clearAir(j, x, j.y, z, j.yaw)
      ) {
        lanes.splice(i, 1);
      } else if (clearAir(j, x, top, z, j.yaw, j.y)) return { x, z };
    }
  }
  return null;
}

// The unmanned return uses a world-space cruise altitude, then brakes to
// a hover and faces the original parking heading before descending. Do not
// follow the terrain up and down or inherit the parachutist's movement.
function returnOrders(j, large) {
  const base = j.base || j.chassis,
    range = distance(j, base);
  const landing = range < 0.65;
  const bearing = landing
    ? (base.yaw ?? 0)
    : Math.atan2(j.x - base.x, j.z - base.z);
  const delta = bearing - j.yaw;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  const target = large ? 56 : 28;
  const throttle =
    !landing && j.y > target - 4 && Math.abs(error) < 0.39
      ? clamp((range * 1.05) / j.chassis.top, 0, 1)
      : 0;
  return {
    turn: clamp(error * 2, -1, 1),
    throttle,
    climb: landing ? 0 : clamp((target - j.y) * 2, -6, j.chassis.lift),
    landing,
    cruise: throttle === 1 && range > 82,
  };
}

export function stepAir(j, keys, dt, wet, time, crowd = []) {
  const { chassis } = j;
  const limit = j.limit ?? 83,
    large = limit > 83;
  const edge = limit - Math.max(7, chassis.rotor + 0.15),
    ceiling = large ? 86 : 46;
  if (j.escape && distance(j, j.escape) < 0.01) j.escape = null;
  const auto = j.escape
    ? { turn: 0, throttle: 0, climb: 0, landing: false, cruise: false }
    : j.returning
      ? returnOrders(j, large)
      : null;
  const landing = auto ? auto.landing : j.autoLand;
  const climb = keys.has("Space"),
    descend =
      keys.has("KeyC") || keys.has("ControlLeft") || keys.has("ControlRight");
  const turn = auto
    ? auto.turn
    : Number(keys.has("KeyA")) - Number(keys.has("KeyD"));
  const throttle = auto
    ? auto.throttle
    : landing
      ? 0
      : Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  const cruise = auto
    ? auto.cruise
    : (keys.has("ShiftLeft") || keys.has("ShiftRight")) && throttle > 0;
  j.cruise = damp(
    j.cruise,
    chassis.tilt && cruise && j.altitude > 7 ? 1 : 0,
    cruise ? 1.65 : 3.4,
    dt,
  );
  j.steering = damp(j.steering, turn, 6, dt);
  j.rpm = Math.min(1, j.rpm + dt * (chassis.tilt ? 0.48 : 0.59));
  j.throttle = damp(j.throttle, j.altitude > 0.48 ? throttle : 0, 5, dt);
  const fast = chassis.tilt ? (chassis.sprint - chassis.top) * j.cruise : 0;
  const targetSpeed =
    j.throttle * (j.throttle > 0 ? chassis.top + fast : chassis.reverse);
  j.speed = damp(j.speed, targetSpeed, landing || auto ? 4 : 2.27, dt);
  // Pause descent while converting back to hover or braking for touchdown.
  const desired = landing
    ? Math.abs(j.speed) < 3 && j.cruise < 0.2
      ? -5.2
      : 0
    : auto
      ? auto.climb
      : climb
        ? chassis.lift
        : descend
          ? -6
          : 0;
  j.vertical = damp(j.vertical, j.rpm < 0.64 ? 0 : desired, 4.5, dt);
  const crosswind = auto
    ? 0
    : wet * 0.54 * Math.sin(time * 0.71) * clamp(j.altitude * 0.15, 0, 1);
  const old = j.yaw,
    yaw = old + j.steering * chassis.turn * (1 - 0.42 * j.cruise) * dt;
  const x = j.escape
    ? j.x + clamp(j.escape.x - j.x, -4 * dt, 4 * dt)
    : clamp(j.x + (crosswind - j.speed * Math.sin(yaw)) * dt, -edge, edge);
  const z = j.escape
    ? j.z + clamp(j.escape.z - j.z, -4 * dt, 4 * dt)
    : clamp(j.z - j.speed * Math.cos(yaw) * dt, -edge, edge);
  j.blocked =
    Math.abs(j.speed) > 0 &&
    Math.max(Math.abs(x), Math.abs(z)) === edge &&
    Math.abs((x - j.x) * Math.sin(yaw) + (z - j.z) * Math.cos(yaw)) <
      Math.abs(j.speed) * dt * 0.1;
  if (j.blocked) j.speed = 0;
  const terrain = Math.max(WATER, surfaceHeight(x, z));
  if (terrain <= j.y + 0.001 && clearAir(j, x, j.y, z, yaw)) {
    j.x = x;
    j.z = z;
    j.yaw = yaw;
  } else {
    if (clearAir(j, j.x, j.y, j.z, yaw)) j.yaw = yaw;
    j.speed *= 0.19;
    j.escape = null;
    j.blocked = true;
  }
  const floor = Math.max(WATER, surfaceHeight(j.x, j.z));
  let next = clamp(j.y + j.vertical * dt, floor, ceiling);
  if (
    (j.vertical < 0 && next < floor + 2.5 && !landable(j, crowd)) ||
    (j.vertical !== 0 && !clearAir(j, j.x, next, j.z, j.yaw))
  ) {
    j.blocked = true;
    if (auto && j.vertical > 0 && !j.escape && time >= j.escapeAfter) {
      j.escapeAfter = time + 0.8;
      j.steering = j.speed = 0;
      j.escape = clearColumn(j, edge, large ? 56 : 28);
    }
    next = Math.max(floor, j.y);
    j.vertical = 0;
    if (!auto) j.autoLand = false;
  }
  j.y = next;
  j.altitude = next - floor;
  if (j.altitude <= 0.001) {
    if (auto) {
      j.yaw = j.base?.yaw ?? 0;
      j.steering = 0;
      j.speed = 0;
    }
    j.vertical = 0;
    j.autoLand = false;
    j.returning = false;
  }
  if (j.y >= ceiling) j.vertical = 0;
  j.roll = damp(
    j.roll,
    j.steering * (0.19 + 0.23 * j.cruise) * clamp(j.altitude, 0, 1) +
      crosswind * 0.041,
    4,
    dt,
  );
  j.pitch = damp(
    j.pitch,
    -j.throttle * (0.185 - 0.158 * j.cruise) + (0.041 * j.vertical) / 8,
    4,
    dt,
  );
  j.bump = j.altitude > 0.1 ? 0.023 * Math.sin(time * 2.13) : 0;
  j.warning = j.blocked ? 0.78 : Math.max(0, j.warning - dt);
  j.blocked = j.warning > 0;
  return j.yaw - old;
}

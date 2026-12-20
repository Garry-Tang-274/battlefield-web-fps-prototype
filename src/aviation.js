import {
  clamp,
  damp,
  distance,
  circleFree,
  surfaceHeight,
} from "./core.js?rev=20261220-r1";
import { clearJet, stepJet } from "./jet-flight.js?rev=20261220-r1";
import { WATER, flooded } from "./theatre.js?rev=20261220-r1";

// Reject overhangs separately at skid, cabin and blade heights. A low wall
// may sit under the tip of a rotor but must never cut through the cabin.
function clearAir(j, x, y, z, yaw, below = y) {
  if (j.chassis.jet) return clearJet(j, x, y, z, yaw, below);
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    walls = j.obstacles;
  if (!circleFree(x, z, 1.65, walls, below - 0.09, y - below + 3.1))
    return false;
  if (j.chassis.combat) {
    // The tandem cockpit extends ahead of the mast. Narrow tail booms
    // carry two fins; only the outer wing panels reach beyond the skids.
    const part = (u, v, radius, low, h) =>
      circleFree(
        x + c * u + s * v,
        z - s * u + c * v,
        radius,
        walls,
        below + low,
        y - below + h,
      );
    if (
      !part(0, 0, j.chassis.rotor, 2.88, 0.83) ||
      !part(0, -2.48, 1.5, 0.04, 2.6) ||
      !part(0, 2.63, 1.23, 0.9, 1.72) ||
      !part(0, 4.68, 1.41, 1.39, 1.73)
    )
      return false;
    for (const side of [-1, 1]) {
      if (!part(side * 2.22, 0.18, 1.35, 0.68, 1.1)) return false;
    }
    return true;
  }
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
      Math.abs(dx * c - dz * s) < (chassis.wing ?? chassis.halfWidth) + 0.98 &&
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

// The front seat delegates only flight. The pilot stays level without
// a marker; with a marker, approach it and circle while facing inward.
// AI formations reserve their own altitude only for a crossing or a break.
function crewOrders(j, focus, large) {
  const { chassis } = j;
  const cruise = large ? (j.ai ? (j.route?.level ?? 46) : 53) : 31;
  const breaking = j.ai && j.route?.breaking;
  if (!focus) {
    j.holdHeight ??= j.y + Math.max(0, 6 - j.altitude);
    return {
      turn: 0,
      throttle: 0,
      climb: clamp((j.holdHeight - j.y) * 2, -6, chassis.lift),
    };
  }
  j.holdHeight = null;
  // A marker on a map border gets a tighter circuit instead of repeated
  // contact with the invisible edge of the theatre.
  const edge = (j.limit ?? 83) - 10;
  const radius = clamp(
    edge - Math.max(Math.abs(focus.x), Math.abs(focus.z)),
    10,
    large ? 48 : 23,
  );
  const bound = edge - radius;
  const dx = j.x - clamp(focus.x, -bound, bound),
    dz = j.z - clamp(focus.z, -bound, bound);
  const range = Math.hypot(dx, dz);
  const error = range - radius;
  const angle = range > 1 ? Math.atan2(dx, dz) - j.yaw : 0;
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
  // Do not brake to a hover merely because the escape calls for a climb.
  const clearance = j.ai ? Math.min(46, cruise) : cruise;
  const clear = clamp((j.y - clearance + 7) / 5, 0, 1);
  const ready = clear * clamp(1.6 - Math.abs(delta) * 1.45, 0, 1);
  const drift =
    (j.ai && j.team < 0 ? -1 : 1) *
    Math.min(
      large ? (breaking ? 15 : 8.4) : 5.3,
      radius * (breaking ? 0.36 : 0.23),
    ) *
    clamp(1.5 - error / 34, 0, 1) *
    ready;
  const rate = delta * 2.6 + drift / Math.max(10, range);
  const speed = clamp(error * 0.73, -chassis.reverse * 0.74, chassis.top);
  return {
    turn: clamp(rate / chassis.turn, -1, 1),
    throttle: (ready * speed) / (speed < 0 ? chassis.reverse : chassis.top),
    drift,
    climb: clamp((cruise - j.y) * 1.85, -6, chassis.lift),
  };
}

export function stepAir(j, keys, dt, wet, time, crowd = [], focus = null) {
  if (j.chassis.jet) return stepJet(j, keys, dt, time, crowd, landable);
  const { chassis } = j;
  const limit = j.limit ?? 83,
    large = limit > 83;
  const edge = limit - Math.max(7, chassis.rotor + 0.15),
    ceiling = large ? 86 : 46;
  const crew = chassis.combat && (j.ai || j.crewSeat === 1) && !j.returning;
  if (!crew) {
    j.holdHeight = null;
    if (!j.returning) j.escape = null;
  } else j.autoLand = false;
  if (j.escape && distance(j, j.escape) < 0.01) j.escape = null;
  const auto = j.escape
    ? { turn: 0, throttle: 0, climb: 0, landing: false, cruise: false }
    : j.returning
      ? returnOrders(j, large)
      : crew
        ? crewOrders(j, focus, large)
        : null;
  const landing = auto ? auto.landing : j.autoLand;
  const climb = keys.has("Space"),
    descend =
      keys.has("KeyC") || keys.has("ControlLeft") || keys.has("ControlRight");
  const manual = !auto && !j.ai && !landing;
  // Descend over a clear pad to flare. Over water, a crowd or an obstacle
  // preserve horizontal control so the pilot can fly clear at low level.
  j.flare =
    manual &&
    descend &&
    !climb &&
    j.altitude > 0 &&
    j.altitude < 8 &&
    landable(j, crowd)
      ? clamp((8 - j.altitude) / 6, 0, 1)
      : 0;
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
  j.throttle = damp(
    j.throttle,
    j.altitude > 0.48 ? throttle * (1 - j.flare) : 0,
    5 + 6 * j.flare,
    dt,
  );
  const fast = chassis.tilt ? (chassis.sprint - chassis.top) * j.cruise : 0;
  const targetSpeed =
    j.throttle * (j.throttle > 0 ? chassis.top + fast : chassis.reverse);
  j.speed = damp(
    j.speed,
    targetSpeed,
    landing || auto ? 4 : 2.27 + 4 * j.flare,
    dt,
  );
  // Pause descent while converting back to hover or braking for touchdown.
  let desired = 0;
  if (landing) {
    if (Math.abs(j.speed) < 3 && j.cruise < 0.2) desired = -5.2;
  } else if (auto) desired = auto.climb;
  else if (climb) desired = chassis.lift;
  else if (descend)
    desired = j.flare ? -Math.min(6, 0.95 + j.altitude * 1.35) : -6;
  j.vertical = damp(j.vertical, j.rpm < 0.64 ? 0 : desired, 4.5, dt);
  const crosswind = auto
    ? 0
    : wet * 0.54 * Math.sin(time * 0.71) * clamp(j.altitude * 0.15, 0, 1);
  const old = j.yaw,
    yaw = old + j.steering * chassis.turn * (1 - 0.42 * j.cruise) * dt;
  if (manual) {
    // Heading changes sooner than the flight path. Rotate momentum into
    // the new body frame; a tilted wing resists sideslip more than a rotor.
    const s = Math.sin(yaw - old),
      c = Math.cos(yaw - old);
    const side = j.speed * s + j.airDrift * c;
    j.speed = j.speed * c - j.airDrift * s;
    j.airDrift = side * Math.exp(-dt * (4.1 + 3.2 * j.cruise + 3 * j.flare));
    const ratio = Math.max(
      1,
      Math.hypot(j.speed, j.airDrift) / (chassis.sprint ?? chassis.top),
    );
    j.speed /= ratio;
    j.airDrift /= ratio;
  } else {
    j.airDrift = damp(j.airDrift ?? 0, auto?.drift ?? 0, 3.2, dt);
    if (crew)
      j.speed = Math.min(
        j.speed,
        Math.sqrt(chassis.top ** 2 - j.airDrift ** 2),
      );
  }
  const x = j.escape
    ? j.x + clamp(j.escape.x - j.x, -4 * dt, 4 * dt)
    : clamp(
        j.x +
          (crosswind + j.airDrift * Math.cos(yaw) - j.speed * Math.sin(yaw)) *
            dt,
        -edge,
        edge,
      );
  const z = j.escape
    ? j.z + clamp(j.escape.z - j.z, -4 * dt, 4 * dt)
    : clamp(
        j.z - (j.speed * Math.cos(yaw) + j.airDrift * Math.sin(yaw)) * dt,
        -edge,
        edge,
      );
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
    if (manual) {
      // Test each escape path with the whole aircraft (tail, pods and
      // blades). Keep the longer legal motion rather than gluing the
      // aircraft to a wall on first contact.
      const free = (a, b) =>
        Math.max(WATER, surfaceHeight(a, b)) <= j.y + 0.001 &&
        clearAir(j, a, j.y, b, j.yaw);
      const alongX = x !== j.x && free(x, j.z);
      const alongZ = z !== j.z && free(j.x, z);
      const slideX =
        alongX && (!alongZ || Math.abs(x - j.x) > Math.abs(z - j.z));
      const dx = slideX ? (x - j.x) / dt - crosswind : 0,
        dz = !slideX && alongZ ? (z - j.z) / dt : 0;
      if (slideX) j.x = x;
      else if (alongZ) j.z = z;
      j.speed = -dx * Math.sin(j.yaw) - dz * Math.cos(j.yaw);
      j.airDrift = dx * Math.cos(j.yaw) - dz * Math.sin(j.yaw);
    } else {
      j.speed *= 0.19;
      j.airDrift *= 0.19;
    }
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
    if (!auto && !j.ai) {
      j.y = floor;
      j.altitude = j.speed = j.airDrift = j.throttle = j.flare = 0;
    }
    if (auto && j.returning) {
      j.yaw = j.base?.yaw ?? 0;
      j.steering = 0;
      j.speed = 0;
    }
    j.vertical = 0;
    j.autoLand = false;
    j.returning = false;
  }
  if (j.y >= ceiling) j.vertical = 0;
  const bank = manual
    ? j.steering *
        (0.036 +
          0.142 * clamp(j.speed / chassis.top, -1, 1) +
          0.21 * j.cruise) +
      0.009 * j.airDrift
    : j.steering * (0.19 + 0.23 * j.cruise) - j.airDrift * 0.009;
  const nose = manual
    ? (clamp(((j.speed - targetSpeed) / chassis.top) * 0.38, -0.105, 0.205) -
        j.throttle * (0.138 - 0.111 * j.cruise) +
        0.005 * j.vertical) *
      clamp(j.altitude * 0.65, 0, 1)
    : -j.throttle * (0.185 - 0.158 * j.cruise) + (0.041 * j.vertical) / 8;
  j.roll = damp(
    j.roll,
    bank * clamp(j.altitude, 0, 1) + crosswind * 0.041,
    4,
    dt,
  );
  j.pitch = damp(j.pitch, nose, 4, dt);
  j.bump = j.altitude > 0.1 ? 0.023 * Math.sin(time * 2.13) : 0;
  j.warning = j.blocked ? 0.78 : Math.max(0, j.warning - dt);
  j.blocked = j.warning > 0;
  return j.yaw - old;
}

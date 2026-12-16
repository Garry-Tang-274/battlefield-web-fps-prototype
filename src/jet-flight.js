import {
  clamp,
  circleFree,
  damp,
  distance,
  local,
  surfaceHeight,
} from "./core.js?rev=20261216-r7";

const delta = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Swept cabin, tapered nose, exhaust and outer wing sections. Offset the
// wing probes vertically in a bank without treating empty air above or
// behind the thin wing as solid.
export function clearJet(j, x, y, z, yaw, below = y) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const roll = Math.sin(j.roll || 0);
  const probe = (u, v, r, h, base) =>
    circleFree(
      x + c * u + s * v,
      z - s * u + c * v,
      r,
      j.obstacles,
      below + base,
      y - below + h,
    );
  for (const v of [-4.3, -1.43, 1.43, 4.3])
    if (!probe(0, v, 1.57, j.chassis.roof + 0.09, -0.08)) return false;
  for (const side of [-1, 1]) {
    const tip = side * (j.chassis.wing - 1);
    if (
      !probe(side * 2.72, 1.57, 1.65, 1.37, 0.64 + roll * side * 2.72) ||
      !probe(tip, 2.4, 1.38, 1.11, 0.72 + roll * tip)
    )
      return false;
  }
  return true;
}

// Peek along the arc, not the old heading. An arcade climb assist gives
// time to clear the next roof even when the pilot holds descend.
function skyline(j, turnRate) {
  let floor = 10;
  const bank = Math.abs(Math.sin(j.roll)) * j.chassis.wing;
  for (let i = 0; i < 9; i++) {
    const t = i * 0.24;
    const half = turnRate * t * 0.5;
    const yaw = j.yaw + half;
    const chord = j.speed * t * (half ? Math.sin(half) / half : 1);
    const x = j.x - Math.sin(yaw) * chord,
      z = j.z - Math.cos(yaw) * chord;
    const r = 12 + 6 * t;
    // In a steep bank the lower wingtip passes several metres below the
    // cabin. Anticipate that dip on narrow ridges as well as over buildings.
    const dx = Math.cos(yaw + half) * j.chassis.wing;
    const dz = Math.sin(yaw + half) * j.chassis.wing;
    let high = Math.max(
      surfaceHeight(x, z),
      surfaceHeight(x + dx, z - dz),
      surfaceHeight(x - dx, z + dz),
    );
    for (const b of local(j.obstacles, x - r, z - r, x + r, z + r)) {
      if (
        b.disabled ||
        b.maxY < high ||
        (b.minY > j.y + 13 && b.vehicle) ||
        b.minX > x + r ||
        b.maxX < x - r ||
        b.minZ > z + r ||
        b.maxZ < z - r
      )
        continue;
      high = b.maxY;
    }
    floor = Math.max(floor, high + 11 + bank - 7 * Math.max(0, t - 0.5));
  }
  return Math.min(84, floor);
}

// Pick a bank once and finish it. Recomputing the sign when the desired
// turn straddles +/-pi can otherwise make a fast aircraft oscillate.
function boundary(j) {
  const edge = (j.limit ?? 320) - 45 - j.speed * 0.94;
  const error = delta(Math.atan2(j.x, j.z) - j.yaw);
  if (j.jetTurn && Math.abs(error) < 0.33) j.jetTurn = false;
  if (
    !j.jetTurn &&
    ((Math.abs(j.x) > edge && j.x * Math.sin(j.yaw) < 0) ||
      (Math.abs(j.z) > edge && j.z * Math.cos(j.yaw) < 0))
  ) {
    j.jetTurn = true;
    j.jetSign =
      Math.abs(error) > 3.08 ? Math.sign(j.steering || 1) : Math.sign(error);
  }
}

function park(j) {
  j.jetPhase = "parked";
  j.jetTurn = j.autoLand = j.returning = j.sport = j.blocked = false;
  j.speed = j.vertical = j.steering = j.throttle = 0;
  j.roll = j.pitch = j.warning = 0;
  j.braking = true;
}

export function stepJet(j, keys, dt, time, crowd, landable) {
  const base = j.base ?? j.chassis;
  const home = j.autoLand || j.returning;
  const range = distance(j, base);
  if (j.jetPhase === "parked") {
    if (!keys.has("Space")) j.jetLatch = false;
    if (!keys.has("Space") || j.jetLatch) {
      park(j);
      j.rpm = damp(j.rpm, 0.22, 3, dt);
      return 0;
    }
    j.jetPhase = "launch";
    j.jetProbe = 0;
  }
  if (home) {
    if (j.jetPhase !== "landing")
      j.jetPhase = range < 2 && j.speed < 6 ? "landing" : "approach";
  } else if (j.jetPhase === "landing" || j.jetPhase === "approach") {
    j.jetPhase = j.speed < 25 || j.y < 24 ? "launch" : "cruise";
  }
  if (j.jetPhase === "launch" && j.y >= 29 && j.speed >= 30)
    j.jetPhase = "cruise";

  const launch = j.jetPhase === "launch",
    landing = j.jetPhase === "landing";
  const manual = j.jetPhase === "cruise";
  const throttle = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  const lift =
    Number(keys.has("Space")) -
    Number(
      keys.has("KeyC") || keys.has("ControlLeft") || keys.has("ControlRight"),
    );
  const heading = landing
    ? (base.yaw ?? 0)
    : Math.atan2(j.x - base.x, j.z - base.z);
  const error = delta(heading - j.yaw);
  if (landing || (home && range < 135 && j.speed < 32)) j.jetTurn = false;
  else boundary(j);
  let turn = manual ? Number(keys.has("KeyA")) - Number(keys.has("KeyD")) : 0;
  let speed = throttle > 0 ? j.chassis.top : throttle < 0 ? 30 : 46;
  let climb = lift * j.chassis.lift;
  let blocked = false;
  if (launch) {
    speed = j.altitude > 8 ? 46 : 0;
    climb = j.rpm > 0.4 ? j.chassis.lift : 0;
  } else if (landing) {
    speed = 0;
    turn = clamp(error * 2, -1, 1);
    const lined = range < 0.05 && Math.abs(error) < 0.035;
    blocked = lined && !landable(j, crowd);
    climb = !lined
      ? 0
      : blocked
        ? clamp((14 - j.altitude) * 1.4, 0, 10)
        : -clamp(j.altitude * 1.24, 1, 13);
  } else if (home) {
    turn = clamp(error * 2, -1, 1);
    speed =
      Math.min(54, range * 1.35, Math.sqrt(range * 29)) *
      clamp((1.1 - Math.abs(error)) * 1.4, 0, 1);
    climb = clamp((73 - j.y) * 1.3, -13, j.chassis.lift);
  }
  if (j.jetTurn) {
    turn = j.jetSign;
    speed = 46;
  }
  j.braking = speed < j.speed - 0.4;
  j.sport = manual && throttle > 0 && !j.jetTurn;
  j.speed += clamp(speed - j.speed, -26 * dt, 19 * dt);
  j.throttle = damp(j.throttle, speed / j.chassis.top, 4.2, dt);
  j.rpm = damp(j.rpm, 0.62 + 0.38 * j.throttle, 3.6, dt);
  j.steering = damp(j.steering, turn, j.jetTurn ? 7.3 : 5.6, dt);
  const rate =
    j.steering *
    j.chassis.turn *
    (j.jetTurn ? 1.19 : clamp(52 / Math.max(1, j.speed), 0.88, 1.21));
  const yaw = j.yaw + rate * dt;
  if (manual) {
    if (time >= j.jetProbe) {
      j.jetProbe = time + 0.08;
      j.jetFloor = skyline(j, rate);
    }
    climb = Math.max(
      climb,
      clamp((j.jetFloor - j.y) * 2, -j.chassis.lift, j.chassis.lift),
    );
  }
  j.vertical = damp(j.vertical, climb, 5.6, dt);
  if (landing && blocked) j.vertical = Math.max(0, j.vertical);
  const x = landing
    ? j.x + clamp(base.x - j.x, -4 * dt, 4 * dt)
    : j.x - Math.sin(yaw) * j.speed * dt;
  const z = landing
    ? j.z + clamp(base.z - j.z, -4 * dt, 4 * dt)
    : j.z - Math.cos(yaw) * j.speed * dt;
  const floor = surfaceHeight(x, z);
  const y = clamp(j.y + j.vertical * dt, landing ? floor : 0, 86);
  const before = j.yaw;
  if (y >= floor && clearJet(j, x, y, z, yaw)) {
    j.x = x;
    j.z = z;
    j.y = y;
    j.yaw = yaw;
  } else {
    blocked = true;
    const rise = Math.min(86, j.y + j.chassis.lift * dt);
    if (!landing && clearJet(j, j.x, rise, j.z, j.yaw)) j.y = rise;
    j.vertical = 0;
    j.jetFloor = Math.min(86, j.y + 8);
  }
  j.altitude = j.y - surfaceHeight(j.x, j.z);
  if (j.y >= 86) j.vertical = Math.min(j.vertical, 0);
  j.roll = damp(
    j.roll,
    j.steering * (landing ? 0.04 : 1.04) * clamp(j.speed / 29, 0, 1),
    5.2,
    dt,
  );
  j.pitch = damp(
    j.pitch,
    clamp(Math.atan2(j.vertical, Math.max(28, j.speed)), -0.38, 0.43) *
      clamp(j.altitude / 6, 0, 1),
    5,
    dt,
  );
  j.warning = blocked ? 0.6 : Math.max(0, j.warning - dt);
  j.blocked = j.warning > 0;
  if (landing && !blocked && j.altitude < 0.012) {
    j.y = surfaceHeight(j.x, j.z);
    j.altitude = 0;
    j.jetLatch = keys.has("Space");
    park(j);
  }
  return j.yaw - before;
}

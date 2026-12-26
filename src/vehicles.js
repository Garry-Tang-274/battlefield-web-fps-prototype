import {
  clamp,
  damp,
  surfaceHeight,
  moveScout,
  circleFree,
  distance,
} from "./core.js?rev=20261226-r1";
import { WATER, flooded } from "./theatre.js?rev=20261226-r1";
import { swellAt } from "./swell.js?rev=20261226-r1";
import { walkDrive, walkCycle } from "./walker.js?rev=20261226-r1";
import { driveScale } from "./hull-fault.js?rev=20261226-r1";
export { stepAir, landable } from "./aviation.js?rev=20261226-r1";

// Positions are the compact-operation bays. The all-island operation stores
// its own home position and heading on each instance, never on this catalogue.
// Chassis lengths are half-extents; eyeZ is measured aft from the hull centre.
const frame = {
  air: false,
  boost: false,
  amphibious: false,
  tracked: false,
  bike: false,
  radius: 1,
  eyeZ: 0,
};
export const FLEET = {
  scout: {
    ...frame,
    id: "scout",
    name: "侦察车 / SCOUT",
    code: "SC · 07",
    x: 10,
    z: 61,
    health: 250,
    halfWidth: 1.31,
    halfLength: 2.25,
    roof: 2.15,
    eye: 2.7,
    radius: 0.5,
    reach: 4.8,
    boom: 7.3,
    top: 19,
    reverse: 7,
    accel: 11.8,
    turn: 1.13,
    lock: 0.123,
    brake: 9,
  },
  mako: {
    ...frame,
    id: "mako",
    name: "越野车 / MAKO",
    code: "MK · 02",
    x: -4.6,
    z: 63.8,
    health: 150,
    halfWidth: 0.76,
    halfLength: 1.32,
    roof: 1.39,
    eye: 1.69,
    eyeZ: 0.193,
    radius: 0.333,
    reach: 3.35,
    boom: 5.35,
    top: 20.5,
    reverse: 9,
    accel: 14.8,
    turn: 1.74,
    lock: 0.21,
    brake: 9,
    boost: true,
    sprint: 25,
  },
  petrel: {
    ...frame,
    id: "petrel",
    name: "海燕直升机 / PETREL",
    code: "PT · 08",
    x: 21,
    z: 62,
    health: 210,
    halfWidth: 1.18,
    halfLength: 2.38,
    roof: 2.92,
    eye: 1.635,
    eyeZ: -0.94,
    reach: 4.3,
    boom: 10.7,
    air: true,
    top: 18,
    reverse: 8,
    turn: 1.235,
    lift: 8.5,
    rotor: 4.32,
  },
  swift: {
    ...frame,
    id: "swift",
    name: "雨燕越野摩托 / SWIFT",
    code: "SW · 12",
    x: -4.6,
    z: 63.8,
    health: 115,
    halfWidth: 0.48,
    halfLength: 1.19,
    roof: 1.37,
    eye: 1.57,
    eyeZ: 0.15,
    radius: 0.35,
    reach: 3,
    boom: 4.8,
    top: 25,
    reverse: 4,
    accel: 17.7,
    turn: 1.95,
    lock: 0.27,
    brake: 8.5,
    boost: true,
    sprint: 32,
    bike: true,
  },
  bison: {
    ...frame,
    id: "bison",
    name: "野牛履带车 / BISON",
    code: "BI · 15",
    x: -4.6,
    z: 63.8,
    health: 415,
    halfWidth: 1.45,
    halfLength: 2.92,
    roof: 2.35,
    eye: 1.85,
    eyeZ: -1.41,
    radius: 0.37,
    reach: 4.8,
    boom: 8.1,
    top: 14.2,
    reverse: 7,
    accel: 8.8,
    turn: 1.04,
    brake: 6.3,
    tracked: true,
    armored: true,
  },
  atlas: {
    ...frame,
    id: "atlas",
    name: "阿特拉斯补给车 / ATLAS",
    code: "AT · 06",
    x: -4.6,
    z: 63.8,
    health: 285,
    halfWidth: 1.32,
    halfLength: 3.56,
    roof: 3.28,
    eye: 2.36,
    eyeZ: -2.21,
    radius: 0.56,
    reach: 5,
    boom: 9.5,
    top: 16.8,
    reverse: 5.2,
    accel: 7.9,
    turn: 0.81,
    lock: 0.099,
    brake: 5.4,
  },
  ray: {
    ...frame,
    id: "ray",
    name: "飞鳐气垫船 / RAY",
    code: "RY · 04",
    x: -4.6,
    z: 63.8,
    health: 205,
    halfWidth: 1.62,
    halfLength: 2.83,
    roof: 2.39,
    eye: 1.74,
    eyeZ: -0.72,
    reach: 4.8,
    boom: 8,
    top: 16,
    reverse: 8,
    accel: 10.6,
    turn: 1.12,
    brake: 3.4,
    amphibious: true,
    waterSpeed: 24,
  },
  osprey: {
    ...frame,
    id: "osprey",
    name: "鱼鹰倾转机 / OSPREY",
    code: "OS · 09",
    x: 21,
    z: 62,
    health: 265,
    halfWidth: 1.48,
    halfLength: 4.35,
    roof: 3.45,
    eye: 2.13,
    eyeZ: -2.43,
    reach: 5,
    boom: 14.9,
    air: true,
    top: 20,
    reverse: 7,
    turn: 1.04,
    lift: 10.4,
    rotor: 7.85,
    tilt: true,
    sprint: 43,
  },
  squall: {
    ...frame,
    id: "squall",
    name: "暴雨火箭炮车 / SQUALL",
    code: "SQ · 36",
    x: 0,
    z: 61,
    health: 385,
    halfWidth: 1.54,
    halfLength: 3.38,
    roof: 3.05,
    eye: 2.08,
    eyeZ: -1.82,
    radius: 0.42,
    reach: 5.25,
    boom: 10.8,
    top: 14.55,
    reverse: 6.8,
    accel: 7.6,
    turn: 0.97,
    brake: 7.1,
    tracked: true,
    combat: true,
    armored: true,
    artillery: true,
  },
  orca: {
    ...frame,
    id: "orca",
    name: "岩鲸主战坦克 / ORCA",
    code: "OR · 33",
    x: 0,
    z: 61,
    health: 680,
    halfWidth: 1.75,
    halfLength: 3.35,
    roof: 2.69,
    eye: 2.52,
    radius: 0.42,
    reach: 5.4,
    boom: 10.7,
    top: 13.7,
    reverse: 6.6,
    accel: 7.2,
    turn: 0.91,
    brake: 5.6,
    tracked: true,
    combat: true,
    armored: true,
  },
  kite: {
    ...frame,
    id: "kite",
    name: "赤鸢武装直升机 / KITE",
    code: "KT · 28",
    x: 21,
    z: 62,
    health: 360,
    halfWidth: 1.4,
    halfLength: 3.75,
    roof: 3.55,
    eye: 2.33,
    eyeZ: -1.03,
    crewEye: 1.88,
    crewEyeZ: -2.36,
    reach: 5.3,
    boom: 13.5,
    top: 28,
    reverse: 10,
    turn: 1.33,
    lift: 11.8,
    rotor: 5.52,
    air: true,
    combat: true,
  },
  peregrine: {
    ...frame,
    id: "peregrine",
    name: "游隼喷气战机 / PEREGRINE",
    code: "PG · 12",
    x: 0,
    z: 265,
    health: 325,
    halfWidth: 1.48,
    halfLength: 5.7,
    wing: 5.9,
    roof: 3.28,
    eye: 2.32,
    eyeZ: -2.69,
    reach: 6.85,
    boom: 17,
    top: 66,
    turn: 1.18,
    lift: 19.5,
    air: true,
    jet: true,
    combat: false,
    armored: true,
    largeOnly: true,
  },
  bastion: {
    ...frame,
    id: "bastion",
    name: "磐蟹步行机甲 / BASTION",
    code: "BS · 44",
    x: 0,
    z: 61,
    health: 475,
    halfWidth: 1.88,
    halfLength: 2.28,
    roof: 3.25,
    eye: 2.68,
    reach: 5.25,
    boom: 8.9,
    top: 8.8,
    accel: 31,
    turn: 2.36,
    brake: 43,
    walker: true,
    combat: true,
    armored: true,
  },
  marlin: {
    ...frame,
    id: "marlin",
    name: "旗鱼双体艇 / MARLIN",
    code: "ML · 18",
    x: 0,
    z: 61,
    health: 355,
    halfWidth: 1.77,
    halfLength: 3.63,
    roof: 2.73,
    eye: 1.92,
    eyeZ: -0.34,
    radius: 0.36,
    reach: 5.63,
    boom: 10.7,
    top: 13.2,
    reverse: 7.2,
    accel: 10.6,
    turn: 1.24,
    brake: 5.8,
    amphibious: true,
    waterSpeed: 29,
    boost: true,
    sprint: 41,
    foil: true,
    combat: true,
    armored: true,
  },
};
export function drivetrain() {
  return {
    throttle: 0,
    battery: 1,
    sport: false,
    vertical: 0,
    altitude: 0,
    rpm: 0,
    cruise: 0,
    autoLand: false,
    returning: false,
    jetPhase: "parked",
    jetTurn: false,
    jetLatch: false,
    jetSign: 0,
    jetProbe: 0,
    jetFloor: 0,
    airDrift: 0,
    flare: 0,
    holdHeight: null,
    blocked: false,
    warning: 0,
    afloat: false,
    draft: 0,
    foil: 0,
    stride: 0,
    planted: false,
    stepX: 0,
    stepZ: 0,
    stepTurn: 0,
    brace: 0,
    barrage: null,
    nextReport: 14,
    escape: null,
    escapeAfter: 0,
    pitch: 0,
    roll: 0,
    grade: 0,
    bank: 0,
    bump: 0,
    spring: 0,
    jolt: null,
    yawRate: 0,
    horn: 0,
    impactLock: 0,
  };
}

// Camera, reticle and the vehicle's own sight ray must agree, even as a
// walking platform kneels or a foil starts carrying the hull out of the sea.
export function stationHeight(j) {
  if (j.crewSeat) return j.chassis.crewEye;
  if (j.chassis.walker) return j.chassis.eye - j.brace * 0.36;
  if (j.chassis.foil) return j.chassis.eye + j.foil * 0.53 - j.draft * 0.47;
  return j.chassis.eye;
}

// Sweep the access path as well as checking the endpoint: a player cannot
// board a truck through a wall or use a dismount to get past a fence.
function passage(j, x, z, radius, airborne = false) {
  const dx = x - j.x,
    dz = z - j.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.38);
  for (let i = 1; i < steps; i++) {
    const u = j.x + (dx * i) / steps,
      v = j.z + (dz * i) / steps;
    if (
      !circleFree(
        u,
        v,
        radius,
        j.obstacles,
        airborne ? j.y : surfaceHeight(u, v),
        1.8,
      )
    )
      return false;
  }
  return true;
}
export function availableRide(g) {
  const p = g.player;
  if (
    p.vehicle ||
    p.dead ||
    p.para ||
    g.mode === "challenge" ||
    g.signal?.carrier === p ||
    g.broadside?.lanes.some((q) => q.carrier === p) ||
    (g.salvage && p.haul > 0)
  )
    return null;
  let best = null,
    d = Infinity;
  for (const car of g.world.fleet) {
    if (
      car.enabled === false ||
      car.ai ||
      car.destroyed ||
      car.altitude > 0.17 ||
      car.returning ||
      Math.abs(car.y - p.y) > 1.35
    )
      continue;
    const gap = distance(p, car);
    if (gap < car.chassis.reach && gap < d && passage(car, p.x, p.z, 0.2)) {
      d = gap;
      best = car;
    }
  }
  return best;
}

export function safeExit(j, walls, crowd = []) {
  const c = Math.cos(j.yaw),
    s = Math.sin(j.yaw);
  const edge = (j.limit ?? 83) - 1;
  const { halfWidth, halfLength, amphibious, reach } = j.chassis;
  if (j.chassis.air && j.altitude > 0.17) {
    if (j.altitude < 9) return null;
    // Clear the rotated hull bounds before opening the canopy. The tilt
    // rotor favours its aft ramp rather than either engine nacelle.
    const span = Math.max(
      halfLength + halfWidth + 0.82,
      j.chassis.combat ? j.chassis.rotor + 0.8 : 0,
    );
    const ports = j.chassis.tilt
      ? [
          [s, c],
          [c, -s],
          [-c, s],
        ]
      : [
          [c, -s],
          [-c, s],
          [s, c],
        ];
    for (const [u, v] of ports) {
      const x = j.x + span * u,
        z = j.z + span * v;
      if (
        Math.max(Math.abs(x), Math.abs(z)) <= edge &&
        surfaceHeight(x, z) < j.y - 2 &&
        circleFree(x, z, 0.46, walls, j.y, 1.88) &&
        passage(j, x, z, 0.41, true)
      )
        return { x, z };
    }
    return null;
  }
  // At an oblique angle the axis-aligned collider can be wider than the
  // hull itself. Also check the world axes to keep a door within reach.
  const side = halfWidth + 1.8,
    long = halfLength + 1.95;
  const wide = Math.abs(c) * halfWidth + Math.abs(s) * halfLength + 0.66;
  const deep = Math.abs(s) * halfWidth + Math.abs(c) * halfLength + 0.66;
  const door = j.chassis.jet ? j.chassis.eyeZ : 0;
  for (const [dx, dz] of [
    [c * side + s * door, -s * side + c * door],
    [-c * side + s * door, s * side + c * door],
    [s * long, c * long],
    [-s * long, -c * long],
    [wide, 0],
    [-wide, 0],
    [0, deep],
    [0, -deep],
  ]) {
    const x = j.x + dx,
      z = j.z + dz,
      feet = surfaceHeight(x, z);
    if (
      Math.max(Math.abs(x), Math.abs(z)) > edge ||
      Math.abs(feet - j.y) > 1.35 ||
      (!amphibious && flooded(x, z)) ||
      Math.hypot(dx, dz) >= reach ||
      !circleFree(x, z, 0.45, walls, feet) ||
      !passage(j, x, z, 0.41)
    )
      continue;
    if (
      !crowd.some(
        (b) =>
          (b.alive || b.dead === false) && Math.hypot(b.x - x, b.z - z) < 0.93,
      )
    )
      return { x, z };
  }
  return null;
}

// Probe the footprint instead of the centre alone. A long bonnet may hang
// over the bank, but the wheels stop on land. The bridge decks are dry.
function dryFootprint(x, z, yaw, frame) {
  if (Math.abs(x) < 98 && Math.abs(z) < 287) return true;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const u = frame.halfWidth * 0.83,
    v = frame.halfLength * 0.78;
  return (
    !flooded(x + s * v + c * u, z + c * v - s * u) &&
    !flooded(x + s * v - c * u, z + c * v + s * u) &&
    !flooded(x - s * v + c * u, z - c * v - s * u) &&
    !flooded(x - s * v - c * u, z - c * v + s * u)
  );
}
function marineHeight(x, z) {
  return Math.max(surfaceHeight(x, z), WATER);
}

// Pitch and bank follow the contact plane. Keep inertia and steering roll
// separate so wheel suspension can compensate without cancelling the slope.
export function suspension(j, x, z, previous, ground, dt, time, wet = 0) {
  const { halfLength, halfWidth, bike, amphibious, tracked } = j.chassis;
  const s = Math.sin(j.yaw),
    c = Math.cos(j.yaw);
  const sample = amphibious ? marineHeight : surfaceHeight;
  const h = sample(j.x, j.z),
    speed = Math.abs(j.speed);
  j.afloat = amphibious && h === WATER;
  if (amphibious) j.draft = clamp(WATER - surfaceHeight(j.x, j.z), 0, 1);
  if (j.chassis.foil) {
    if (!j.afloat) j.sport = false;
    j.foil = damp(
      j.foil,
      j.afloat ? clamp((speed - 12) / 21, 0, 1) : 0,
      j.afloat ? 4.1 : 10.5,
      dt,
    );
  }
  const u = halfWidth * 0.89,
    v = halfLength * 0.76;
  const front = sample(j.x - s * v, j.z - c * v),
    rear = sample(j.x + s * v, j.z + c * v);
  const left = sample(j.x - c * u, j.z + s * u),
    right = sample(j.x + c * u, j.z - s * u);
  const slope = (front - rear) / (2 * v),
    cross = (right - left) / (2 * u);
  const dx = j.x - x,
    dz = j.z - z;
  const expected = -(dx * s + dz * c) * slope + (dx * c - dz * s) * cross;
  j.grade = Math.atan(slope);
  j.bank = Math.atan(cross);
  // Only the unpredicted part of the height step excites the spring.
  j.bump += clamp(j.y + expected - h, -0.14, 0.14);
  const rough = (0.00125 + (1 - ground) * 0.042) * Math.min(1, speed / 6);
  // Read the waves under the bow, stern and both beams. Leave the road
  // grade alone: we should not kick the suspension twice at the shoreline.
  let lift = 0,
    pitch = 0,
    bank = 0;
  if (j.afloat) {
    const weight = j.draft * (1 - 0.63 * j.foil);
    const at = (dx, dz) => swellAt(j.x + dx, j.z + dz, time, wet) * weight;
    const bow = at(-s * v, -c * v),
      stern = at(s * v, c * v),
      port = at(-c * u, s * u),
      starboard = at(c * u, -s * u);
    lift = at(0, 0);
    if (!j.ai) lift = (4 * lift + bow + stern + port + starboard) / 8;
    pitch = (bow - stern) / (2 * v);
    bank = (starboard - port) / (2 * u);
  }
  const target = j.afloat
    ? lift + 0.022 * j.draft
    : rough *
        (Math.sin(j.x * 4 + j.z * 2.76) +
          0.48 * Math.cos(j.z * 7.11 - j.x * 4.4)) +
      0.0012 * Math.sin(time * 26);
  j.spring += ((target - j.bump) * 198 - j.spring * 18) * dt;
  j.bump = clamp(
    j.bump + j.spring * dt,
    j.afloat ? -0.118 : -0.082,
    j.afloat ? 0.15 : 0.118,
  );
  j.y = h;
  const transfer = clamp((previous - j.speed) / dt, -21, 31);
  // The fins bank into a turn under lateral load. A sliding hull keeps
  // banking after the rudder centres, unlike a wheeled chassis.
  const roll = bike
    ? Math.atan(0.054 * j.steering * Math.min(speed, 13))
    : amphibious && !j.ai
      ? clamp(
          j.drift * (j.chassis.foil ? 0.022 : 0.013) * j.draft,
          -0.208,
          0.208,
        )
      : j.steering *
        speed *
        (tracked ? -0.0017 : amphibious ? 0.0062 : -0.0039);
  // Absolute simulation time lets the rebound expire while dismounted.
  if (j.jolt) {
    const age = time - j.jolt.time;
    if (age >= 0.4 || age < 0) j.jolt = null;
    else {
      const pulse = Math.exp(-age * 9) * Math.sin(age * 23);
      pitch -= j.jolt.forward * pulse;
      bank -= j.jolt.side * pulse;
    }
  }
  const response = amphibious && !j.ai ? 6.5 : 12;
  j.pitch = damp(
    j.pitch,
    j.grade - transfer * 0.0025 + rough * Math.cos(j.z * 2.6) + pitch,
    response,
    dt,
  );
  j.roll = damp(
    j.roll,
    j.bank + roll + rough * Math.sin(j.x * 3.5) + bank,
    bike ? 7.8 : response,
    dt,
  );
}

function wheelDrive(j, keys, dt, ground, wet) {
  const frame = j.chassis;
  if (j.barrage) {
    j.braking = true;
    j.throttle = j.steering = j.yawRate = j.speed = j.drift = 0;
    return 0;
  }
  const { tracked, amphibious, boost, foil } = frame;
  const forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS"));
  const steer = Number(keys.has("KeyA")) - Number(keys.has("KeyD"));
  const brake = keys.has("Space");
  const previous = j.speed;
  const opposing =
    forward && Math.sign(previous) !== forward && Math.abs(previous) > 0.4;
  j.sport =
    boost &&
    (!foil || j.afloat) &&
    (keys.has("ShiftLeft") || keys.has("ShiftRight")) &&
    forward > 0 &&
    !brake &&
    j.battery > 0;
  if (j.sport) j.battery = Math.max(0, j.battery - dt * 0.256);
  else if (boost && (!forward || brake || (foil && !j.afloat)))
    j.battery = Math.min(1, j.battery + dt * (brake ? 0.31 : 0.126));
  j.braking = !!(brake || opposing);
  // Dismounting stops the chassis. Reboarding must not replay its last
  // pedal position and roll a parked vehicle away without input.
  if (brake || forward * j.throttle < 0 || (!forward && !j.speed))
    j.throttle = 0;
  j.throttle = damp(
    j.throttle,
    brake ? 0 : forward,
    opposing ? 24 : tracked || amphibious ? 7 : 15,
    dt,
  );
  // Damage leaves steering, braking torque and reverse available for a
  // fighting withdrawal. The speed cap below sheds momentum progressively.
  const thrust = driveScale(j);
  const accel =
    frame.accel *
    (j.sport ? 1.36 : 1) *
    (foil && j.afloat ? 1.48 : 1) *
    (j.throttle > 0 ? thrust : 1);
  j.speed += j.throttle * (opposing ? 21 : accel) * ground * dt;
  // Static friction holds a parked vehicle and lets it back up a bank
  // while reverse torque is still building.
  if (!brake && Math.abs(j.speed) > 0.43)
    j.speed -= 5.9 * Math.sin(j.grade) * dt;
  const resistance = forward ? 0.395 : amphibious ? 0.65 : 1.39;
  j.speed *= Math.exp(
    -dt * (brake ? frame.brake * (1 - 0.23 * wet) : resistance),
  );
  if (Math.abs(j.speed) < 0.04 && (!forward || brake)) j.speed = 0;
  const limit =
    ground * (j.sport ? frame.sprint : j.afloat ? frame.waterSpeed : frame.top);
  // Landing a fast foil sheds its excess water speed quickly. Do not
  // apply that shoreline drag to a power loss on an otherwise dry road.
  const cap =
    foil && !j.afloat && previous > limit
      ? Math.max(limit, previous - dt * 23)
      : Math.max(limit * thrust, previous - dt * 7.5);
  j.speed = clamp(j.speed, -frame.reverse, cap);
  j.steering = damp(j.steering, steer, boost ? 12 : amphibious ? 4.6 : 9.5, dt);
  const speed = Math.abs(j.speed);
  // Differential tracks and independently vectored fans can pivot from rest.
  // Wheeled vehicles need a rolling tyre and steer oppositely in reverse.
  const steerTop = foil && j.afloat ? frame.sprint : frame.top;
  const yawRate =
    tracked || amphibious
      ? frame.turn * (1 - (0.22 * speed) / steerTop)
      : Math.sign(j.speed) * Math.min(frame.turn, speed * frame.lock);
  const turn = j.steering * yawRate * dt;
  const slip = 1 - ground + wet * 0.4;
  if (amphibious) {
    // Rotate the existing velocity into the new hull frame before drag;
    // forward thrust follows the fan while the skirt continues to skim.
    const lateral = j.drift * Math.cos(turn) + j.speed * Math.sin(turn);
    j.speed = j.speed * Math.cos(turn) - j.drift * Math.sin(turn);
    const grip = foil ? (j.afloat ? 3.8 : 8) : j.afloat ? 1.87 : 2.83;
    j.drift = lateral * Math.exp(-dt * (brake ? (foil ? 7 : 3) : grip));
  } else {
    const slide = tracked ? 0.018 : (boost ? 0.092 : 0.067) + slip * 0.18;
    j.drift = damp(
      j.drift,
      j.steering * speed * slide * (brake ? 1.84 : 1),
      5 - slip * 2,
      dt,
    );
  }
  return turn;
}

export function stepRoad(j, keys, dt, terrain, wet, time) {
  const frame = j.chassis;
  const { walker, tracked, amphibious, boost } = frame;
  const surface = terrain === "sand" ? 0.8 : terrain === "grass" ? 0.87 : 1;
  const ground = amphibious
    ? 1
    : tracked || walker
      ? 0.8 + 0.2 * surface
      : surface;
  const previous = j.speed;
  const turn = walker
    ? walkDrive(j, keys, dt, ground)
    : wheelDrive(j, keys, dt, ground, wet);
  const speed = walker ? Math.hypot(j.speed, j.drift) : Math.abs(j.speed);
  const x = j.x,
    z = j.z,
    heading = j.yaw;
  const s = Math.sin(j.yaw + turn),
    c = Math.cos(j.yaw + turn);
  const vx = -s * j.speed + c * j.drift,
    vz = -c * j.speed - s * j.drift;
  const { hitX, hitZ } = moveScout(j, vx * dt, vz * dt, turn, j.obstacles);
  const wall = hitX || hitZ;
  let impact = 0;
  if (wall?.crate && !walker && speed > 4.8) {
    impact = speed;
    j.speed *= boost ? 0.62 : 0.82;
    j.drift *= 0.25;
  } else if (wall) {
    // Lose only the normal velocity, including a sideways skid. Resolve
    // against the actual heading: a wall can also have rejected the yaw.
    const nx = hitX ? vx : 0,
      nz = hitZ ? vz : 0;
    const sin = Math.sin(j.yaw),
      cos = Math.cos(j.yaw);
    impact = wall.crate && !walker ? speed : Math.hypot(nx, nz);
    j.speed = -(vx - nx) * sin - (vz - nz) * cos;
    j.drift = (vx - nx) * cos - (vz - nz) * sin;
    if (impact > 2.5 && (!j.jolt || time - j.jolt.time > 0.22)) {
      const scale = Math.min(0.014, 0.21 / impact);
      j.jolt = {
        time,
        forward: -(nx * sin + nz * cos) * scale,
        side: (nx * cos - nz * sin) * scale,
      };
      j.spring -= Math.min(0.8, impact * 0.05);
    }
  }
  j.blocked = !amphibious && !dryFootprint(j.x, j.z, j.yaw, frame);
  if (j.blocked) {
    j.x = x;
    j.z = z;
    if (!dryFootprint(x, z, j.yaw, frame)) j.yaw = heading;
    j.speed = j.throttle = j.drift = 0;
  }
  const travel = Math.hypot(j.x - x, j.z - z);
  if (
    Math.max(Math.abs(j.x), Math.abs(j.z)) >= (j.limit ?? 83) - 4 &&
    travel < dt * speed * 0.1
  ) {
    j.speed = j.drift = 0;
  }
  j.yawRate = (j.yaw - heading) / dt;
  if (walker) walkCycle(j, j.x - x, j.z - z, j.yaw - heading, dt);
  const revs = Math.max(
    (walker ? Math.hypot(j.speed, j.drift) : Math.abs(j.speed)) /
      (frame.foil && j.afloat ? frame.sprint : frame.top),
    Math.abs(j.throttle) * 0.61,
    tracked || amphibious ? Math.abs(j.steering) * 0.48 : 0,
  );
  j.rpm = damp(j.rpm, 0.27 + 0.73 * Math.min(1, revs), j.sport ? 9 : 4.5, dt);
  suspension(j, x, z, previous, ground, dt, time, wet);
  return { wall, impact, travel, turn: j.yaw - heading };
}

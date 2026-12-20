import { clamp, damp } from "./core.js?rev=20261220-r1";
import { driveScale } from "./hull-fault.js?rev=20261220-r1";

// Each metre of translation (or of sweep around the hip ring) advances the
// gait. Steering the view while stationary leaves all four pads planted.
const step = 1.42;
const track = 1.88;
export function walkDrive(j, keys, dt, ground) {
  const forward = Number(keys.has("KeyW")) - Number(keys.has("KeyS")),
    side = Number(keys.has("KeyD")) - Number(keys.has("KeyA"));
  const amount = Math.hypot(forward, side);
  const brake = keys.has("Space");
  const bearing = (j.aimYaw ?? j.yaw) - j.yaw;
  const limit = j.chassis.turn * dt;
  const turn =
    !amount || brake
      ? 0
      : clamp(Math.atan2(Math.sin(bearing), Math.cos(bearing)), -limit, limit);
  // Feet follow WASD relative to the player's view, not the hull. Rotate
  // the existing velocity first so a fast mouse turn cannot reverse momentum.
  const f = j.speed * Math.cos(turn) - j.drift * Math.sin(turn);
  const h = j.drift * Math.cos(turn) + j.speed * Math.sin(turn);
  const c = Math.cos(bearing - turn),
    s = Math.sin(bearing - turn);
  const thrust = forward > 0 ? driveScale(j) : 1;
  const v =
    brake || !amount
      ? 0
      : (j.chassis.top * (1 - 0.75 * j.brace) * ground * thrust) / amount;
  const df = (c * forward + s * side) * v - f,
    dh = (c * side - s * forward) * v - h;
  const accel = j.chassis.accel * (df * f + dh * h < 0 ? 1 : thrust);
  const maxChange = (brake ? j.chassis.brake : accel) * dt;
  const mix = Math.min(1, maxChange / Math.max(0.001, Math.hypot(df, dh)));
  j.speed = f + df * mix;
  j.drift = h + dh * mix;
  j.braking = brake;
  j.throttle = v ? 1 : 0;
  j.steering = turn / limit;
  const planting = brake && Math.hypot(j.speed, j.drift) < 0.01;
  j.brace = clamp(j.brace + dt * (planting ? 1.72 : -4), 0, 1);
  return turn;
}

// Drive the animation from actual travel, not desired speed: legs must not
// run, stamp decals or make noise while the chassis is wedged against a wall.
export function walkCycle(j, dx, dz, turn, dt) {
  const length = Math.hypot(dx, dz) + Math.abs(turn) * track;
  const beat = Math.floor(j.stride);
  j.stride += length / step;
  j.planted = Math.floor(j.stride) !== beat;
  const s = Math.sin(j.yaw),
    c = Math.cos(j.yaw);
  const scale = Math.max(dt * 1.8, length);
  j.stepX = damp(j.stepX, (dx * c - dz * s) / scale, 18, dt);
  j.stepZ = damp(j.stepZ, (dz * c + dx * s) / scale, 18, dt);
  j.stepTurn = damp(j.stepTurn, turn / scale, 18, dt);
}

// The decal and dust must meet the same pair of feet on the same tick.
export function footprint(j, side) {
  const end = Math.floor(j.stride) % 2 ? -side : side;
  const pad = padPose(j, side, end);
  const c = Math.cos(j.yaw),
    s = Math.sin(j.yaw);
  return {
    x: j.x + pad.x * c + pad.z * s,
    z: j.z - pad.x * s + pad.z * c,
  };
}

// Opposite corners share a beat. In stance the pad travels backwards at the
// speed of the ground; on the return stroke it sweeps up and over the sand.
export function padPose(j, side, end) {
  const phase = (j.stride + (side === end ? 0 : 1)) % 2;
  const u = phase - 1;
  const cycle = phase < 1 ? 0.5 - phase : u * u * (3 - 2 * u) - 0.5;
  const x = side * (1.224 + j.brace * 0.121),
    z = end * (1.52 + j.brace * 0.139);
  const vx = j.stepX + z * j.stepTurn,
    vz = j.stepZ - x * j.stepTurn;
  return {
    x: x + step * vx * cycle,
    z: z + step * vz * cycle,
    lift:
      phase < 1
        ? 0
        : Math.min(1, Math.hypot(vx, vz)) * 0.409 * Math.sin(Math.PI * u) ** 2,
  };
}

// Two rigid bars in the vertical plane through the hip and the footprint.
// Terrain can pitch the ankle beyond normal reach. Extend the telescopic
// shank in that case instead of stretching the entire limb or detaching a pad.
export function kneeAngles(run, drop) {
  const upper = 0.88,
    lower = 1.45;
  const d = Math.max(0.04, Math.hypot(run, drop));
  const b = clamp(lower, Math.abs(d - upper) + 0.024, d + upper - 0.024);
  const angle = Math.atan2(run, drop);
  return {
    thigh:
      angle +
      Math.acos(clamp((upper ** 2 + d ** 2 - b ** 2) / (2 * upper * d), -1, 1)),
    shin:
      angle -
      Math.acos(clamp((b ** 2 + d ** 2 - upper ** 2) / (2 * b * d), -1, 1)),
    extension: b / lower,
  };
}

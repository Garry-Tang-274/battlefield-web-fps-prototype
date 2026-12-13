// Player locomotion. No rendering or pointer state: all arcs and friction use
// simulation time, and temporary camera offsets never feed back into yaw.
import {
  damp,
  clamp,
  lerp,
  circleFree,
  moveCircle,
  castWorld,
  local,
  surfaceHeight,
} from "./core.js?rev=20261213-r6";

export function motionState() {
  return {
    swimming: false,
    para: false,
    prone: false,
    slide: 0,
    slideWeight: 0,
    slideLock: 0,
    exhausted: false,
    vault: null,
    climb: 0,
    lean: 0,
    offsetX: 0,
    offsetZ: 0,
    focus: 0,
    stanceTime: 0,
  };
}
export function stance(p) {
  if (p.para) return "canopy";
  if (p.swimming) return "swim";
  if (p.vault) return "vault";
  if (p.slide > 0) return "slide";
  if (p.prone) return "prone";
  if (!p.grounded) return "air";
  if (p.crouched) return "crouch";
  if (Math.abs(p.lean) > 0.32) return "lean";
  if (p.sprint > 0.45) return "sprint";
  return "standing";
}

function smooth(t) {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
}
function along(p, dx, dz, d) {
  return { x: p.x + dx * d, z: p.z + dz * d };
}

// Project the intended travel across the actual box, not a fixed distance.
// Reject wide stacks, steep drops, blocked landing zones and low ceilings.
export function vaultPath(p, obstacles) {
  const dx = -Math.sin(p.yaw),
    dz = -Math.cos(p.yaw);
  const hit = castWorld(
    { x: p.x, y: p.y + 0.36, z: p.z },
    { x: dx, y: 0, z: dz },
    obstacles,
    1.42,
  );
  const wall = hit?.collider;
  if (
    !wall ||
    wall.barrel ||
    wall.airdrop ||
    wall.noVault ||
    wall.maxY - p.y > 1.56 ||
    wall.maxY - p.y < 0.42 ||
    Math.abs(dx * hit.normal.x + dz * hit.normal.z) < 0.56
  )
    return null;
  const edgeX =
    Math.abs(dx) < 1e-6
      ? Infinity
      : ((dx > 0 ? wall.maxX : wall.minX) - p.x) / dx;
  const edgeZ =
    Math.abs(dz) < 1e-6
      ? Infinity
      : ((dz > 0 ? wall.maxZ : wall.minZ) - p.z) / dz;
  const exit = Math.min(edgeX, edgeZ);
  if (exit - hit.distance > 1.84) return null;
  const length = exit + 0.86;
  const end = along(p, dx, dz, length);
  const floor = surfaceHeight(end.x, end.z);
  if (
    Math.max(Math.abs(end.x), Math.abs(end.z)) > (p.limit ?? 83) - 0.5 ||
    Math.abs(floor - p.y) > 0.54 ||
    !circleFree(end.x, end.z, 0.45, obstacles, floor, 1.86)
  )
    return null;
  // Lifting the body folds the legs and lowers the upper torso. The tests
  // below cover the lift, entire sweep, then the descent separately.
  const apex = wall.maxY + 0.06;
  if (
    !circleFree(p.x, p.z, 0.395, obstacles, p.y, apex - p.y + 1.24) ||
    !circleFree(end.x, end.z, 0.42, obstacles, floor, apex - floor + 1.24)
  )
    return null;
  for (let t = 0; t <= length; t += 0.15) {
    const q = along(p, dx, dz, t);
    if (!circleFree(q.x, q.z, 0.415, obstacles, apex, 1.24)) return null;
  }
  return {
    start: { x: p.x, y: p.y, z: p.z },
    end: { ...end, y: floor },
    apex,
    dx,
    dz,
    age: 0,
    duration: 0.43 + length * 0.086,
  };
}

function vaultStep(p, dt, obstacles, notify) {
  const arc = p.vault;
  arc.age += dt;
  const f = clamp(arc.age / arc.duration, 0, 1),
    a = arc.start,
    b = arc.end;
  const step = smooth((f - 0.26) / 0.485),
    left = smooth(f / 0.26),
    right = smooth((f - 0.745) / 0.255);
  const x = lerp(a.x, b.x, step),
    z = lerp(a.z, b.z, step);
  const y = lerp(lerp(a.y, arc.apex, left), b.y, right);
  // A physical drop can land in a previously free space during this arc.
  if (!circleFree(x, z, 0.393, obstacles, y, 1.24)) {
    p.vault = null;
    p.climb = 0;
    p.vx = p.vy = p.vz = 0;
    p.grounded = false;
    return;
  }
  p.grounded = false;
  p.vy = 0;
  p.x = x;
  p.z = z;
  p.y = y;
  p.climb = Math.sin(f * Math.PI);
  p.eye = 1.7 - 0.57 * (left - right);
  p.sprint = damp(p.sprint, 0, 18, dt);
  p.ads = damp(p.ads, 0, 24, dt);
  if (f === 1) {
    p.vault = null;
    p.grounded = true;
    p.land = 0.85;
    p.climb = 0;
    p.vx = arc.dx * 3.6;
    p.vz = arc.dz * 3.6;
    notify("land");
  }
}

function leanStep(p, amount, obstacles, dt) {
  const target = damp(p.lean, amount, 14, dt);
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const shift = target * (p.crouched ? 0.34 : 0.46);
  const dir = Math.sign(shift);
  const t =
    Math.abs(shift) > 0.001 &&
    castWorld(
      { x: p.x, y: p.y + p.eye, z: p.z },
      { x: c * dir, y: 0, z: -s * dir },
      obstacles,
      Math.abs(shift),
      0.18,
    );
  const d = t ? dir * Math.max(0, t.distance - 0.01) : shift;
  p.lean = target * (shift ? d / shift : 1);
  p.offsetX = c * d;
  p.offsetZ = -s * d;
}

function glide(p, input, dt, obstacles, notify) {
  const k = input.keys;
  const forward =
    3.8 + Number(k.has("KeyW")) * 4.3 - Number(k.has("KeyS")) * 5.3;
  const side = (Number(k.has("KeyD")) - Number(k.has("KeyA"))) * 5.4;
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  p.vx = damp(p.vx, -s * forward + c * side, 3, dt);
  p.vz = damp(p.vz, -c * forward - s * side, 3, dt);
  p.vy = damp(p.vy, -4.16 - (k.has("KeyW") ? 0.8 : 0), 4, dt);
  const before = p.y;
  moveCircle(p, p.vx * dt, p.vz * dt, 0.4, obstacles, p.y, 1.85);
  p.y += p.vy * dt;
  let floor = surfaceHeight(p.x, p.z);
  for (const b of obstacles)
    if (
      !b.disabled &&
      b.maxY <= before + 0.02 &&
      p.x + 0.37 > b.minX &&
      p.x - 0.37 < b.maxX &&
      p.z + 0.37 > b.minZ &&
      p.z - 0.37 < b.maxZ
    )
      floor = Math.max(floor, b.maxY);
  if (p.y <= floor) {
    p.y = floor;
    p.vy = 0;
    p.land = 0.75;
    p.grounded = true;
    p.para = false;
    notify("land");
  }
  input.jumpBuffer = 0;
  input.slideRequest = input.toggleProne = false;
}

export function moveFoot(
  p,
  input,
  dt,
  mobility,
  obstacles,
  surface,
  wet,
  notify,
) {
  const k = input.keys;
  if (p.para) {
    glide(p, input, dt, obstacles, notify);
    return;
  }
  const forward = Number(k.has("KeyW")) - Number(k.has("KeyS"));
  let strafe = Number(k.has("KeyD")) - Number(k.has("KeyA"));
  const holdShift = k.has("ShiftLeft") || k.has("ShiftRight");
  p.swimming = surface === "water" && p.y < -1.61;
  if (p.swimming) {
    p.prone = false;
    p.slide = 0;
    input.jumpBuffer = 0;
    input.toggleProne = input.slideRequest = false;
  }
  const crouch =
    !p.swimming &&
    (k.has("KeyC") || k.has("ControlLeft") || k.has("ControlRight"));
  if (p.vault) {
    input.jumpBuffer = 0;
    input.toggleProne = input.slideRequest = false;
    vaultStep(p, dt, obstacles, notify);
    return;
  }
  p.stanceTime = Math.max(0, p.stanceTime - dt);
  p.slideLock = Math.max(0, p.slideLock - dt);
  if (input.toggleProne && p.grounded && !p.slide && !p.stanceTime) {
    if (!p.prone || circleFree(p.x, p.z, 0.4, obstacles, p.y, 1.26)) {
      p.prone = !p.prone;
      p.stanceTime = 0.35;
      p.sprint = 0;
      notify("cloth");
    }
  }
  input.toggleProne = false;
  if (
    p.prone &&
    (input.jumpBuffer > 0 || (holdShift && forward > 0 && !input.aim)) &&
    circleFree(p.x, p.z, 0.4, obstacles, p.y, 1.26)
  ) {
    p.prone = false;
    input.jumpBuffer = 0;
    p.stanceTime = 0.21;
  }
  if (
    input.slideRequest &&
    p.grounded &&
    p.slideLock === 0 &&
    !p.prone &&
    p.sprint > 0.53 &&
    Math.hypot(p.vx, p.vz) > 5.7 &&
    p.stamina >= 14
  ) {
    p.slide = 0.72;
    p.slideLock = 1.33;
    p.stamina -= 14;
    p.staminaDelay = 0.95;
    p.vx *= 1.13;
    p.vz *= 1.13;
    notify("slide");
  }
  input.slideRequest = false;
  p.slide = Math.max(0, p.slide - dt);
  if (!p.grounded || forward < 0) p.slide = 0;
  p.slideWeight = damp(p.slideWeight, p.slide > 0 ? 1 : 0, 14, dt);
  p.crouched =
    p.prone ||
    p.slide > 0 ||
    crouch ||
    !circleFree(p.x, p.z, 0.4, obstacles, p.y, 1.85);
  const targetEye = p.prone ? 0.46 : p.slide ? 0.81 : p.crouched ? 1.08 : 1.7;
  p.eye = damp(p.eye, targetEye, p.prone || p.stanceTime > 0 ? 8.3 : 14, dt);
  const lean =
    !p.swimming &&
    k.has("KeyF") &&
    p.grounded &&
    !p.prone &&
    !p.slide &&
    !p.rescuing;
  leanStep(p, lean ? strafe : 0, obstacles, dt);
  if (lean) strafe = 0;
  const aim =
    input.aim &&
    !p.reloadTime &&
    !p.switchTime &&
    !p.grenadeTime &&
    !p.meleeTime &&
    !p.slide &&
    !p.rescuing &&
    !p.stanceTime;
  p.ads = damp(p.ads, aim ? 1 : 0, 14, dt);
  if (p.stamina < 0.1) p.exhausted = true;
  if (p.stamina >= 21) p.exhausted = false;
  const canPush = holdShift && !p.exhausted && !p.rescuing;
  const sprint =
    canPush &&
    forward > 0 &&
    !input.aim &&
    !p.crouched &&
    !input.fire &&
    !p.reloadTime &&
    !lean &&
    !p.stanceTime;
  const steady = canPush && aim && p.grounded && !forward && !strafe;
  p.focus = damp(p.focus, steady ? 1 : 0, 9, dt);
  p.sprint = damp(p.sprint, sprint ? 1 : 0, 9, dt);
  if (sprint || steady) {
    p.stamina = Math.max(0, p.stamina - dt * (sprint ? 19 : 14));
    p.staminaDelay = 0.8;
  } else {
    p.staminaDelay = Math.max(0, p.staminaDelay - dt);
    if (!p.staminaDelay)
      p.stamina = Math.min(100, p.stamina + dt * (p.prone ? 21 : 14));
  }
  const speed =
    (p.swimming
      ? 2.6 + p.sprint * 1.25
      : p.rescuing
        ? 0.72
        : p.prone
          ? 1.29
          : p.crouched
            ? 2.45
            : aim
              ? 3.25
              : 4.9 + p.sprint * 3.8) * mobility;
  const norm = Math.hypot(forward, strafe) || 1,
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  const hard = surface === "slab" || surface === "pavement";
  if (p.slide > 0) {
    const drag = hard ? 1.77 - 0.48 * wet : surface === "grass" ? 2.08 : 2.46;
    p.vx *= Math.exp(-dt * drag);
    p.vz *= Math.exp(-dt * drag);
    if (Math.hypot(p.vx, p.vz) < 2.55) p.slide = 0;
  } else {
    const response = p.grounded ? (hard ? 16 - 2 * wet : 14) : 3.4;
    p.vx = damp(
      p.vx,
      ((-s * forward + c * strafe) * speed) / norm,
      response,
      dt,
    );
    p.vz = damp(
      p.vz,
      ((-c * forward - s * strafe) * speed) / norm,
      response,
      dt,
    );
  }
  if (
    input.jumpBuffer > 0 &&
    p.grounded &&
    forward > 0 &&
    !p.crouched &&
    !p.rescuing &&
    p.stamina > 8 &&
    !p.grenadeTime &&
    !p.meleeTime &&
    (p.vault = vaultPath(p, obstacles))
  ) {
    p.stamina -= 8;
    p.staminaDelay = 0.75;
    input.jumpBuffer = 0;
    p.coyote = 0;
    p.lean = p.offsetX = p.offsetZ = 0;
    p.reloadTime = 0;
    notify("vault");
    vaultStep(p, dt, obstacles, notify);
    return;
  }
  const height = p.prone ? 0.67 : p.crouched ? 1.25 : 1.85;
  const oldX = p.x,
    oldZ = p.z,
    oldY = p.y;
  const collision = moveCircle(
    p,
    p.vx * dt,
    p.vz * dt,
    0.4,
    obstacles,
    p.y,
    height,
  );
  if (collision.hitX) p.vx = 0;
  if (collision.hitZ) p.vz = 0;
  p.vy -= 21 * dt;
  p.coyote = p.grounded ? 0.1 : Math.max(0, p.coyote - dt);
  if (
    input.jumpBuffer > 0 &&
    p.coyote > 0 &&
    !p.prone &&
    !p.slide &&
    !p.rescuing
  ) {
    p.vy = 7;
    p.grounded = false;
    p.coyote = 0;
    input.jumpBuffer = 0;
    notify("jump");
  }
  p.y += p.vy * dt;
  let floor = surfaceHeight(p.x, p.z);
  for (const b of local(
    obstacles,
    p.x - 0.4,
    p.z - 0.4,
    p.x + 0.4,
    p.z + 0.4,
  )) {
    if (
      b.disabled ||
      p.x + 0.3 <= b.minX ||
      p.x - 0.3 >= b.maxX ||
      p.z + 0.3 <= b.minZ ||
      p.z - 0.3 >= b.maxZ
    )
      continue;
    if (b.maxY <= oldY + 0.08) floor = Math.max(floor, b.maxY);
    if (p.vy > 0 && oldY + height <= b.minY + 0.03 && p.y + height > b.minY) {
      p.y = b.minY - height;
      p.vy = 0;
    }
  }
  if (p.y <= floor) {
    if (surface !== "water" && !p.grounded && p.vy < -3) {
      p.land = Math.min(2, (-p.vy - 3) * 0.25);
      notify("land", Math.max(0, (-p.vy - 13) * 6));
    }
    p.y = floor;
    p.vy = 0;
    p.grounded = true;
  } else p.grounded = false;
  p.strideLength =
    (1.79 + 0.51 * p.sprint) *
    (0.39 + 0.61 * clamp((p.eye - 1.08) / 0.62, 0, 1));
  if (p.grounded && !p.slide) {
    const step = Math.floor(p.gait / Math.PI);
    p.gait += (Math.hypot(p.x - oldX, p.z - oldZ) * Math.PI) / p.strideLength;
    if (Math.floor(p.gait / Math.PI) !== step) {
      if (!p.crouched) notify(sprint ? "run" : "step");
      else if (p.prone) notify("crawl");
    }
    if (
      !p.swimming &&
      wet < 0.2 &&
      Math.hypot(p.vx, p.vz) > 6 &&
      Math.random() < dt * 8
    )
      notify("dust");
  }
}

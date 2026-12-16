// A single flight model drives insertion, aircraft exits and the landing
// preview. A preview is a short forecast with the current controls held;
// it never moves the player, samples enemies or triggers a landing.
import {
  clamp,
  damp,
  local,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261216-r8";

export const DROP_HEIGHT = 42;
export function canopyState() {
  return {
    para: false,
    openingCue: false,
    canopyAge: 0,
    canopyBank: 0,
    canopyDive: 0,
    canopyHeight: 0,
    canopyLanding: null,
  };
}

export function openCanopy(p) {
  Object.assign(p, canopyState(), {
    para: true,
    openingCue: true,
    grounded: false,
    coyote: 0,
    eye: 1.7,
    crouched: false,
    sprint: 0,
    ads: 0,
    canopyHeight: Math.max(0, p.y - surfaceHeight(p.x, p.z)),
  });
}

function below(p, obstacles, level) {
  let floor = surfaceHeight(p.x, p.z);
  for (const b of local(
    obstacles,
    p.x - 0.4,
    p.z - 0.4,
    p.x + 0.4,
    p.z + 0.4,
  )) {
    if (b.disabled || b.maxY <= floor || b.maxY > level + 0.02) continue;
    const dx = clamp(p.x, b.minX, b.maxX) - p.x,
      dz = clamp(p.z, b.minZ, b.maxZ) - p.z;
    if (dx * dx + dz * dz < 0.4 * 0.4) floor = b.maxY;
  }
  return floor;
}
function step(p, k, dt, obstacles, wet) {
  const brake = k.has("KeyS"),
    fast = !brake && (k.has("ShiftLeft") || k.has("ShiftRight"));
  const bank = Number(k.has("KeyD")) - Number(k.has("KeyA"));
  const push = k.has("KeyW");
  p.canopyAge += dt;
  p.canopyBank = damp(p.canopyBank, bank, 6.2, dt);
  p.canopyDive = damp(p.canopyDive, brake ? -1 : fast ? 1 : 0, 6, dt);
  const dive = Math.max(p.canopyDive, 0);
  const flare = Math.max(-p.canopyDive, 0);
  const drive = 3.8 + Number(push) * 4.3;
  const forward = drive + (12.1 - drive) * dive - (drive - 0.62) * flare;
  const side = p.canopyBank * (5.4 - 2.6 * flare);
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  // A squall drifts east across the islands. The player can counter it.
  const gust = wet * (0.76 + 0.32 * Math.sin(p.canopyAge * 2.1));
  p.vx = damp(p.vx, -s * forward + c * side + gust, 3.9, dt);
  p.vz = damp(p.vz, -c * forward - s * side, 3.9, dt);
  const sink = 4.16 + Number(push) * 0.8;
  const descent = sink + (9.4 - sink) * dive - (sink - 3.04) * flare;
  p.vy = damp(p.vy, -descent, 4.6, dt);
  const collision = moveCircle(
    p,
    p.vx * dt,
    p.vz * dt,
    0.4,
    obstacles,
    p.y,
    1.85,
  );
  if (collision.hitX || Math.abs(p.x) >= (p.limit ?? 83)) p.vx = 0;
  if (collision.hitZ || Math.abs(p.z) >= (p.limit ?? 83)) p.vz = 0;
  const floor = below(p, obstacles, p.y);
  p.y = Math.max(floor, p.y + p.vy * dt);
  p.canopyHeight = p.y - floor;
  return !p.canopyHeight;
}

export function landingPreview(p, keys, obstacles, wet) {
  const copy = {
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    vx: p.vx,
    vy: p.vy,
    vz: p.vz,
    limit: p.limit,
    canopyAge: p.canopyAge,
    canopyBank: p.canopyBank,
    canopyDive: p.canopyDive,
    canopyHeight: p.canopyHeight,
  };
  // Shorter samples over rooftops limit error near the edge of a ledge.
  let eta = 0;
  while (eta < 32) {
    const dt = copy.canopyHeight < 12 ? 0.05 : 0.13;
    eta += dt;
    if (step(copy, keys, dt, obstacles, wet))
      return { x: copy.x, y: copy.y, z: copy.z, eta, at: p.canopyAge };
  }
  return null;
}

export function glide(p, input, dt, obstacles, wet, notify) {
  if (step(p, input.keys, dt, obstacles, wet)) {
    p.land = clamp(-p.vy * 0.16, 0.45, 1.55);
    p.vy = 0;
    p.grounded = true;
    p.para = false;
    p.canopyLanding = null;
    p.canopyBank = p.canopyDive = 0;
    notify("touchdown");
  } else if (!p.canopyLanding || p.canopyAge - p.canopyLanding.at > 0.125) {
    p.canopyLanding = landingPreview(p, input.keys, obstacles, wet);
  }
  input.jumpBuffer = 0;
  input.slideRequest = input.toggleProne = false;
}

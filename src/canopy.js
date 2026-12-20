// A single flight model drives insertion, aircraft exits and the landing
// preview. A preview is a short forecast with the current controls held;
// it never moves the player, samples enemies or triggers a landing.
import { STRIP } from "./theatre.js?rev=20261220-r1";
import {
  circleFree,
  clamp,
  damp,
  distance,
  local,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261220-r1";

export const DROP_HEIGHT = 42;

// A walking deployment is only ~53 m behind the first line. The same
// position at 42 m AGL puts a pilot holding W almost 16 m *past* it, still
// unarmed and facing away from the fight. Plan the opening run before
// spawning, never steer the chute. Stay in the same lane, on our own side.
export function approachRun(spawn, flag, walls, wet, limit, convoyLane = null) {
  const s = Math.sin(spawn.yaw),
    c = Math.cos(spawn.yaw);
  const back = Math.max(0, 86 - distance(spawn, flag));
  // Allow for the mean eastward drift on a regular glide without
  // making corrections in flight. The shorter dive will still fall west.
  const x = spawn.x + back * s - 6.6 * wet,
    z = spawn.z + back * c;
  if (Math.max(Math.abs(x), Math.abs(z)) > limit - 5) return spawn;
  const y = surfaceHeight(x, z);
  if (y < -1 || !circleFree(x, z, 3.8, walls, y + DROP_HEIGHT, 6)) return spawn;
  const from = { ...spawn, x, y, z };

  // Probe the idle and full-glide endpoints, the strip in between (for
  // late W), and the faster dive. Don't assume a wall is a safe rooftop.
  const probe = {
    x,
    y: y + DROP_HEIGHT,
    z,
    yaw: spawn.yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    limit,
  };
  openCanopy(probe);
  const coast = new Set(),
    glide = new Set(["KeyW"]),
    dive = new Set(["ShiftLeft"]);
  const blocked = (x, z) => {
    const floor = surfaceHeight(x, z);
    return floor < -1 || !circleFree(x, z, 0.88, walls, floor, 3.2);
  };
  // Sweep an entire landing strip, not three isolated endpoints: switching
  // to W partway down can otherwise put a pilot right behind a low barrier.
  // Move the release point laterally before accepting an obstructed run.
  let best = Infinity;
  const shifts = [0, -3, 3, -6, 6, -9, 9, -12, 12];
  // Subdivide only when every ordinary run meets a hard obstruction.
  const passes = [
    [0, -0.045, 0.045, -0.09, 0.09, -0.135, 0.135, -0.18, 0.18],
    [-0.0225, 0.0225, -0.0675, 0.0675, -0.1125, 0.1125, -0.1575, 0.1575],
  ];
  for (const offsets of passes) {
    if (best < 120) break;
    for (const offset of offsets) {
      probe.yaw = spawn.yaw + offset;
      const a = landingPreview(probe, coast, [], wet),
        b = landingPreview(probe, glide, [], wet),
        d = landingPreview(probe, dive, [], wet);
      if (!a || !b || !d) continue;
      const steps = Math.max(1, Math.ceil(distance(a, b) / 0.6));
      const dx = -0.6 * Math.sin(probe.yaw),
        dz = -0.6 * Math.cos(probe.yaw);
      for (const shift of shifts) {
        const release = x + shift;
        if (Math.abs(release) > limit - 5) continue;
        const ground = surfaceHeight(release, z);
        if (
          ground < -1 ||
          !circleFree(release, z, 3.8, walls, ground + DROP_HEIGHT, 6)
        )
          continue;
        const across =
          Math.abs((flag.x - b.x - shift) * dz - (flag.z - b.z) * dx) / 0.6;
        // Prefer a straight run in the chosen lane with a short walk left.
        let cost =
          Math.abs(shift) * 0.049 +
          Math.abs(offset) * 2.6 +
          Math.max(0, across - 12);
        if (cost >= best) continue;
        for (let i = -3; i <= steps + 10 && cost < best; i++) {
          const u = i / steps;
          const px = a.x + (b.x - a.x) * u + shift,
            pz = a.z + (b.z - a.z) * u;
          if (blocked(px, pz)) cost += 4;
          // Opening patrols move after takeoff. Prefer the shoulder over the
          // traffic lane, without trading away clearance from real walls.
          if (convoyLane !== null && Math.abs(px - STRIP * convoyLane) < 4.7)
            cost += 0.061;
        }
        for (let i = -2; i <= 9 && cost < best; i++)
          if (blocked(d.x + shift + dx * i, d.z + dz * i)) cost += 4;
        if (cost >= best) continue;
        // A mast can snag the descent several metres *before* an otherwise
        // clear landing. Fly the short-listed runs against the actual map.
        for (const delay of [0, 1, 3, Infinity, -1]) {
          const touch = { ...probe, x: release, y: ground + DROP_HEIGHT };
          for (let j = 0; j < 240; j++) {
            const keys = delay < 0 ? dive : j < delay * 20 ? coast : glide;
            if (step(touch, keys, 0.05, walls, wet)) break;
          }
          if (
            touch.canopyHeight ||
            touch.y > surfaceHeight(touch.x, touch.z) + 0.2
          ) {
            cost += 120;
            continue;
          }
          for (let i = 0; i <= 8; i++)
            if (
              !circleFree(
                touch.x + i * dx,
                touch.z + i * dz,
                0.65,
                walls,
                touch.y,
                1.85,
              )
            ) {
              cost += 120;
              break;
            }
          if (cost >= best) break;
        }
        if (cost >= best) continue;
        from.x = release;
        from.y = ground;
        from.yaw = probe.yaw;
        best = cost;
        if (!cost) return from;
      }
    }
  }
  return from;
}

export function canopyState() {
  return {
    para: false,
    dropView: false,
    openingCue: false,
    canopyAge: 0,
    canopyBank: 0,
    canopyDive: 0,
    reefing: false,
    canopyFold: 0,
    flareCue: false,
    canopyHeight: 0,
    canopyLanding: null,
  };
}

export function openCanopy(p, dropView = false) {
  Object.assign(p, canopyState(), {
    para: true,
    dropView,
    openingCue: true,
    grounded: false,
    coyote: 0,
    eye: 1.7,
    crouched: false,
    sprint: 0,
    ads: 0,
    canopyHeight: Math.max(0, p.y - surfaceHeight(p.x, p.z)),
  });
  if (dropView) p.pitch = -0.48;
}

// Hold to pull both outer risers in. This trades horizontal reach for
// vertical speed. A fresh press is required after leaving an aircraft.
export function setReef(p, held) {
  if (!p.para || p.dead || p.reefing === held || (held && p.canopyHeight < 8))
    return false;
  if (!held && p.canopyFold > 0.48) p.flareCue = true;
  p.reefing = held;
  p.canopyLanding = null;
  return true;
}

export function landingTime(p) {
  const landing = p.canopyLanding;
  return landing ? Math.max(0, landing.eta - (p.canopyAge - landing.at)) : null;
}

export function flareWarning(p) {
  // Include roofs and leave room for both the player's reaction and
  // the risers to unwind. Time to impact also drives the HUD countdown.
  return !!p.reefing && p.canopyLanding?.speed > 12 && landingTime(p) < 1.18;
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
  const fold = (p.canopyFold = damp(
    p.canopyFold ?? 0,
    p.reefing ? 1 : 0,
    p.reefing ? 5.4 : 8,
    dt,
  ));
  p.canopyBank = damp(p.canopyBank, bank, 6.2, dt);
  p.canopyDive = damp(p.canopyDive, brake ? -1 : fast ? 1 : 0, 6, dt);
  const dive = Math.max(p.canopyDive, 0);
  const flare = Math.max(-p.canopyDive, 0);
  const drive = 3.8 + Number(push) * 4.3;
  const forward =
    (drive + (12.1 - drive) * dive - (drive - 0.62) * flare) *
    (1 - 0.74 * fold);
  const side = p.canopyBank * (5.4 - 2.6 * flare) * (1 - 0.62 * fold);
  const s = Math.sin(p.yaw),
    c = Math.cos(p.yaw);
  // A squall drifts east across the islands. The player can counter it.
  const gust = wet * (0.76 + 0.32 * Math.sin(p.canopyAge * 2.1));
  p.vx = damp(p.vx, -s * forward + c * side + gust, 3.9, dt);
  p.vz = damp(p.vz, -c * forward - s * side, 3.9, dt);
  const sink = 4.16 + Number(push) * 0.8;
  const descent = sink + (9.4 - sink) * dive - (sink - 3.04) * flare;
  const sinkGoal = descent + (23 - descent) * fold;
  const sinkStep = damp(p.vy, -sinkGoal, 4.6, dt);
  p.vy = fold > 0.01 ? Math.max(p.vy - 18 * dt, sinkStep) : sinkStep;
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
    canopyFold: p.canopyFold,
    reefing: p.reefing,
    canopyHeight: p.canopyHeight,
  };
  // Shorter samples over rooftops limit error near the edge of a ledge.
  let eta = 0;
  while (eta < 32) {
    const dt =
      copy.reefing || copy.canopyFold > 0.01
        ? 0.025
        : copy.canopyHeight < 12
          ? 0.05
          : 0.13;
    eta += dt;
    if (step(copy, keys, dt, obstacles, wet))
      return {
        x: copy.x,
        y: copy.y,
        z: copy.z,
        eta,
        at: p.canopyAge,
        speed: -copy.vy,
      };
  }
  return null;
}

export function glide(p, input, dt, obstacles, wet, notify) {
  const landed = step(p, input.keys, dt, obstacles, wet);
  // Only the untouched deployment view tilts from surveying the ground
  // to looking ahead. A roof can change the floor in one tick; cap the
  // pitch rate and never reverse if we pass over its other edge.
  if (p.dropView) {
    const t = clamp((21 - p.canopyHeight) / 18, 0, 1);
    const goal = -0.48 + 0.445 * t * t * (3 - 2 * t);
    p.pitch += clamp(goal - p.pitch, 0, 0.38 * dt);
  }
  if (landed) {
    p.dropView = false;
    const hard = clamp((-p.vy - 12) / 11, 0, 1);
    p.land = clamp(-p.vy * 0.16, 0.45, 1.55);
    p.vy = 0;
    p.grounded = true;
    p.para = false;
    p.canopyLanding = null;
    p.canopyBank = p.canopyDive = p.canopyFold = 0;
    p.reefing = p.flareCue = false;
    if (hard) {
      p.stamina = Math.max(0, p.stamina - 32 * hard);
      p.staminaDelay = 1;
    }
    notify("touchdown", Math.ceil(45 * hard));
  } else if (!p.canopyLanding || p.canopyAge - p.canopyLanding.at > 0.125) {
    p.canopyLanding = landingPreview(p, input.keys, obstacles, wet);
  }
  input.jumpBuffer = 0;
  input.slideRequest = input.toggleProne = false;
}

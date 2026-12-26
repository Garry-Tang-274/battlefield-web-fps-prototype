import { castWorld, circleFree, clamp, lerp } from "./core.js?rev=20261226-r2";

// Mantling finishes ON a broad surface. Low, narrow cover retains its
// original up-and-over arc. Only solid freight and stacked crates can
// carry weight: scenery trims, moving gates and hulls have no handhold.
const span = 2.19;
function curve(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}
export function ledge(p, walls, preview = false) {
  const dx = -Math.sin(p.yaw),
    dz = -Math.cos(p.yaw);
  const hit = castWorld(
    { x: p.x, y: p.y + 0.34, z: p.z },
    { x: dx, y: 0, z: dz },
    walls,
    preview ? 1.4 : 0.96,
  );
  const b = hit?.collider;
  if (
    !b ||
    !(b.freight || b.crate) ||
    b.noVault ||
    b.vehicle ||
    b.airdrop ||
    b.disabled
  )
    return null;
  const { normal: n, distance: d } = hit;
  if (-n.x * dx - n.z * dz < 0.71 || d < 0.35) return null;
  const rise = b.maxY - p.y;
  if (rise < (preview ? 1.57 : 0.47) || rise > (preview ? span + 1.1 : span))
    return null;
  const lip = { x: p.x + d * dx, z: p.z + d * dz };
  const end = { x: lip.x - 0.61 * n.x, y: b.maxY, z: lip.z - 0.61 * n.z };
  if (
    end.x < b.minX + 0.43 ||
    end.x > b.maxX - 0.43 ||
    end.z < b.minZ + 0.43 ||
    end.z > b.maxZ - 0.43 ||
    Math.max(Math.abs(end.x), Math.abs(end.z)) > (p.limit ?? 83) - 0.45 ||
    !circleFree(end.x, end.z, 0.43, walls, end.y, 1.86) ||
    !circleFree(p.x, p.z, 0.392, walls, p.y, rise + 1.25)
  )
    return null;
  const start = { x: p.x, y: p.y, z: p.z, eye: p.eye };
  const grip = { x: lip.x + 0.424 * n.x, z: lip.z + 0.424 * n.z };
  if (!circleFree(grip.x, grip.z, 0.397, walls, p.y, rise + 1.25)) return null;
  for (let i = 0; i <= 8; i++) {
    const x = lerp(grip.x, end.x, i / 8),
      z = lerp(grip.z, end.z, i / 8);
    if (!circleFree(x, z, 0.413, walls, end.y, 1.35)) return null;
  }
  const hand = {
    x: lip.x + 0.254 * dz,
    y: end.y + 0.025,
    z: lip.z - 0.254 * dx,
  };
  return {
    wall: b,
    start,
    grip,
    end,
    hand,
    mantle: true,
    age: 0,
    duration: 0.53 + rise * 0.208,
  };
}

export function climbStep(p, dt, walls, notify) {
  const arc = p.vault;
  const { wall, start: a, grip: b, end } = arc;
  const old = arc.age;
  arc.age += dt;
  const t = clamp(arc.age / arc.duration, 0, 1);
  // Plant the hand, draw the torso up, get a knee over the lip, stand.
  // The centre never travels across the wall before the feet clear it.
  const reach = curve(t / 0.21),
    pull = curve((t - 0.055) / 0.525),
    cross = curve((t - 0.59) / 0.34),
    stand = curve((t - 0.76) / 0.24);
  const x = lerp(lerp(a.x, b.x, reach), end.x, cross);
  const z = lerp(lerp(a.z, b.z, reach), end.z, cross);
  const y = lerp(a.y, end.y, pull) + 0.043 * (pull - cross);
  const eye = lerp(lerp(a.eye, 1.066, pull), 1.7, stand);
  p.vx = p.vy = p.vz = 0;
  p.grounded = false;
  if (
    wall.disabled ||
    wall.maxY !== end.y ||
    !circleFree(x, z, 0.393, walls, y, eye + 0.15)
  ) {
    p.vault = null;
    p.climb = 0;
    return;
  }
  p.x = x;
  p.z = z;
  p.y = y;
  p.eye = eye;
  p.climb = Math.sin(Math.PI * t);
  if (old < arc.duration * 0.64 && t >= 0.64) notify("plant");
  if (t >= 1) {
    p.climb = 0;
    p.vault = null;
    p.grounded = true;
    p.land = 0.43;
    notify("settle");
  }
}

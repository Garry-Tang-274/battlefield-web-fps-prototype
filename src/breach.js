import {
  box,
  clamp,
  local,
  moveCircle,
  rayBox,
  surfaceHeight,
} from "./core.js?rev=20261226-r3";
import { FULL_LIMIT } from "./theatre.js?rev=20261226-r3";

// Each physical seam can become a passage. Adjacent segments share the exact
// same edge (not the few cm of daylight between the scanned meshes).
export function sections(x, z, width, along = false, sand = false) {
  const n = Math.round(width / 2.25);
  const row = { along };
  const start = (along ? z : x) - width / 2;
  const span = width / n;
  return Array.from({ length: n }, (_, i) => {
    const lo = start + i * span,
      hi = start + (i + 1) * span;
    const a = along ? x : (lo + hi) / 2,
      b = along ? (lo + hi) / 2 : z;
    const y = surfaceHeight(a, b);
    const depth = sand ? 0.66 : 0.86,
      max = sand ? 68 : 102;
    const collider = box(a, b, depth, sand ? 0.92 : 1.15, depth, y, {
      surface: sand ? "sand" : "concrete",
    });
    if (along) {
      collider.minZ = lo;
      collider.maxZ = hi;
    } else {
      collider.minX = lo;
      collider.maxX = hi;
    }
    const item = {
      x: a,
      y,
      z: b,
      span,
      row,
      kind: sand ? "revetment" : "barrier",
      collider,
      max,
      health: max,
    };
    collider.barricade = item;
    return item;
  });
}

// Resolve against the pre-impact geometry, then remove cover. A hit can
// propagate along the same wall, never through it into a second line.
export function breachCover(walls, at, strength, radius, refresh, scatter) {
  if (!(strength > 0 && radius > 0)) return 0;
  const reach = Math.min(8, radius * 0.5);
  const near = new Set(
    local(walls, at.x - reach, at.z - reach, at.x + reach, at.z + reach),
  );
  const hits = [];
  for (const b of near) {
    const item = b.barricade;
    if (!item || b.disabled) continue;
    const hit = {
      x: clamp(at.x, b.minX, b.maxX),
      y: clamp(at.y, b.minY, b.maxY),
      z: clamp(at.z, b.minZ, b.maxZ),
    };
    const ray = { x: hit.x - at.x, y: hit.y - at.y, z: hit.z - at.z };
    const d = Math.hypot(ray.x, ray.y, ray.z);
    const power = strength * (1 - Math.max(0, d - 0.15) / reach);
    if (!(power >= 14)) continue;
    let blocked = false;
    if (d > 0.001)
      for (const other of near) {
        if (other.disabled || other.barricade?.row === item.row) continue;
        // The unnormalised segment ends at t=1. A mere tangent at the
        // detonation point should not shield a wall on the exposed side.
        if (rayBox(at, ray, other, 0.999, -0.001)) {
          blocked = true;
          break;
        }
      }
    if (!blocked) hits.push({ item, hit, power });
  }
  let count = 0;
  for (const { item, hit, power } of hits) {
    item.health = Math.max(0, item.health - power);
    if (!item.health) {
      item.collider.disabled = true;
      count++;
    }
    item.hit = hit;
  }
  for (const { item, power } of hits) {
    if (!item.health) refresh(item.collider);
    scatter(item, at, power);
  }
  return count;
}

// Short-lived cosmetic fragments only. They collide with the world but are
// never added to the collision grid. Settled rubble has no per-frame physics.
export function tumble(piece, dt, walls) {
  if (piece.rest) return;
  const { size, soft } = piece;
  piece.vy -= 16 * dt;
  piece.y += piece.vy * dt;
  const hit = moveCircle(
    piece,
    piece.vx * dt,
    piece.vz * dt,
    Math.min(0.12, size * 0.32),
    walls,
    piece.y,
    0.09,
    FULL_LIMIT,
  );
  if (hit.hitX) piece.vx *= -0.32;
  if (hit.hitZ) piece.vz *= -0.32;
  piece.angle += dt * piece.spin;
  const floor = surfaceHeight(piece.x, piece.z) + piece.height * 0.44;
  if (piece.y > floor || piece.vy > 0) return;
  piece.y = floor;
  piece.vy *= soft ? -0.18 : -0.32;
  piece.vx *= 0.56;
  piece.vz *= 0.56;
  piece.spin *= 0.45;
  if (piece.vy < 0.64) piece.rest = true;
}

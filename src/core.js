import { relief, WATER } from "./theatre.js?rev=20261226-r3";
// Engine-independent simulation primitives. Used by the live game and Node tests.
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function rng(seed = 74219) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const terrainHeight = relief;
// Rendered apron, range slab and interior floors sit above the sand. Keep
// terrainHeight independent: it describes the continuous ground underneath.
export function surfaceHeight(x, z) {
  if ((x - 38) ** 2 + (z - 28) ** 2 <= 11.5 ** 2) return 0.124;
  if (Math.abs(x + 65) < 8 && Math.abs(z - 13) < 36.5) return 0.046;
  if (
    (Math.abs(x + 46) < 5.5 && Math.abs(z - 8) < 7.5) ||
    (Math.abs(x - 47) < 11 && Math.abs(z + 43) < 11.5)
  )
    return 0.028;
  return Math.max(WATER - 1.14, terrainHeight(x, z));
}
export function box(x, z, w, h, d, y = 0, extra = {}) {
  return {
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
    minY: y,
    maxY: y + h,
    ...extra,
  };
}
// Broad phase for the full theatre. The static grid retains references to
// destructibles; live vehicles are checked separately without rebaking it.
const partitions = new WeakMap();
const bin = (x) => Math.floor(x / 16);
export function indexWalls(list, stationary = list, moving = []) {
  let grid = partitions.get(stationary)?.grid;
  if (!grid) {
    grid = new Map();
    for (const wall of stationary) {
      for (let x = bin(wall.minX); x <= bin(wall.maxX); x++)
        for (let z = bin(wall.minZ); z <= bin(wall.maxZ); z++) {
          const id = x * 1024 + z;
          let a = grid.get(id);
          if (!a) grid.set(id, (a = []));
          a.push(wall);
        }
    }
  }
  partitions.set(list, { grid, moving, scratch: [] });
  return list;
}
// The view is valid for one direct query, not across nested calls.
export function local(list, x0, z0, x1, z1) {
  const group = partitions.get(list);
  if (!group) return list;
  const a = bin(x0),
    b = bin(x1),
    c = bin(z0),
    d = bin(z1);
  if ((b - a + 1) * (d - c + 1) > 44) return list;
  const { grid, moving, scratch } = group;
  if (a === b && c === d && !moving.length)
    return grid.get(a * 1024 + c) || moving;
  scratch.length = 0;
  for (let i = a; i <= b; i++)
    for (let j = c; j <= d; j++) {
      const chunk = grid.get(i * 1024 + j);
      if (chunk) scratch.push(...chunk);
    }
  scratch.push(...moving);
  return scratch;
}
export function circleFree(x, z, radius, colliders, feet = 0, height = 1.8) {
  for (const b of local(
    colliders,
    x - radius,
    z - radius,
    x + radius,
    z + radius,
  )) {
    if (b.disabled || feet >= b.maxY - 0.02 || feet + height <= b.minY + 0.02)
      continue;
    const cx = clamp(x, b.minX, b.maxX),
      cz = clamp(z, b.minZ, b.maxZ);
    if ((x - cx) ** 2 + (z - cz) ** 2 < radius * radius) return false;
  }
  return true;
}
// Substeps prevent tunnelling; separate axes retain sliding along cover.
export function moveCircle(
  p,
  dx,
  dz,
  radius,
  colliders,
  feet = 0,
  height = 1.8,
  limit = p.limit ?? 83,
) {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(dx, dz) / Math.max(0.15, radius * 0.65)),
  );
  let hitX = false,
    hitZ = false;
  for (let i = 0; i < steps; i++) {
    const x = clamp(p.x + dx / steps, -limit, limit);
    if (circleFree(x, p.z, radius, colliders, feet, height)) p.x = x;
    else hitX = true;
    const z = clamp(p.z + dz / steps, -limit, limit);
    if (circleFree(p.x, z, radius, colliders, feet, height)) p.z = z;
    else hitZ = true;
  }
  return { hitX, hitZ };
}
// The scout is longer than it is wide. Project its footprint onto the
// four separating axes, including when a corner sweeps into a post on a turn.
const defaultChassis = { halfWidth: 1.31, halfLength: 2.25, roof: 2.15 };
function chassisContact(
  x,
  z,
  yaw,
  colliders,
  { halfWidth, halfLength, roof, amphibious } = defaultChassis,
) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    ac = Math.abs(c),
    as = Math.abs(s);
  const w = ac * halfWidth + as * halfLength,
    d = ac * halfLength + as * halfWidth;
  const height = amphibious
    ? Math.max(WATER, surfaceHeight(x, z))
    : surfaceHeight(x, z);
  for (const b of local(colliders, x - w, z - d, x + w, z + d)) {
    if (
      b.disabled ||
      b.minY >= height + roof ||
      b.maxY <= height + 0.04 ||
      x + w <= b.minX ||
      x - w >= b.maxX ||
      z + d <= b.minZ ||
      z - d >= b.maxZ
    )
      continue;
    const dx = x - (b.minX + b.maxX) / 2,
      dz = z - (b.minZ + b.maxZ) / 2;
    const u = (b.maxX - b.minX) / 2,
      v = (b.maxZ - b.minZ) / 2;
    if (
      Math.abs(dx * c - dz * s) < halfWidth + ac * u + as * v &&
      Math.abs(dx * s + dz * c) < halfLength + as * u + ac * v
    )
      return b;
  }
  return null;
}
export function moveScout(
  p,
  dx,
  dz,
  turn,
  colliders,
  limit = (p.limit ?? 83) - 4,
) {
  const steps = Math.max(
    1,
    Math.ceil((Math.hypot(dx, dz) + 2.62 * Math.abs(turn)) / 0.32),
  );
  let hitX = null,
    hitZ = null;
  for (let i = 0; i < steps; i++) {
    const yaw = p.yaw + turn / steps;
    if (turn && !chassisContact(p.x, p.z, yaw, colliders, p.chassis))
      p.yaw = yaw;
    if (dx) {
      const x = clamp(p.x + dx / steps, -limit, limit);
      const wall = chassisContact(x, p.z, p.yaw, colliders, p.chassis);
      if (wall) hitX = wall;
      else p.x = x;
    }
    if (dz) {
      const z = clamp(p.z + dz / steps, -limit, limit);
      const wall = chassisContact(p.x, z, p.yaw, colliders, p.chassis);
      if (wall) hitZ = wall;
      else p.z = z;
    }
  }
  return { hitX, hitZ };
}
// Navigation avoids the last sampled position of the scout. At road speed
// it can travel farther than a whole body length between route updates.
// Move laterally before contact, including when holding an objective.
export function yieldToPlayer(bot, player, scout, walls, dt) {
  if (player.dead) return;
  const dx = bot.x - player.x,
    dz = bot.z - player.z;
  const radius = 0.43;
  if (!player.vehicle && !player.ai) {
    const separation = Math.hypot(dx, dz);
    if (separation >= 0.83 || player.y > bot.y + 1.7) return;
    const push = 0.831 - separation;
    moveCircle(
      bot,
      separation ? (dx * push) / separation : push,
      separation ? (dz * push) / separation : 0,
      radius,
      walls,
      bot.y,
      1.8,
      (bot.limit ?? 83) - 3,
    );
    return;
  }
  const c = Math.cos(scout.yaw),
    s = Math.sin(scout.yaw);
  const across = dx * c - dz * s,
    along = dx * s + dz * c;
  const { halfWidth, halfLength } = scout.chassis || defaultChassis;
  const gap = Math.abs(across) - halfWidth - radius;
  const endGap = Math.abs(along) - halfLength - radius;
  if (gap >= 0.5 || endGap > Math.abs(scout.speed) * 0.82) return;
  const approaching = along * scout.speed <= 0;
  const dodge =
    approaching && Math.abs(scout.speed) > 0.75
      ? Math.min(0.5 - gap, dt * 4.3)
      : 0;
  // At a tight turn, separate on the shallower face. The normal movement
  // sweep still checks walls, so yielding never teleports a bot through cover.
  const overlap = Math.max(0, -Math.max(gap, endGap));
  const side = Math.sign(across || (bot.id % 2 ? 1 : -1));
  const x = side * Math.max(dodge, gap >= endGap ? overlap : 0);
  const z = Math.sign(along) * (gap < endGap ? overlap : 0);
  if (x || z)
    moveCircle(
      bot,
      c * x + s * z,
      -s * x + c * z,
      radius,
      walls,
      bot.y,
      1.8,
      (bot.limit ?? 83) - 3,
    );
}
// Ray / AABB slab test with the entry face normal, including an inside origin.
export function rayBox(
  origin,
  dir,
  b,
  maxDistance = Infinity,
  padding = 0,
  skipRow = null,
) {
  let near = 0,
    far = maxDistance,
    normal = { x: 0, y: 0, z: 0 };
  for (const axis of ["x", "y", "z"]) {
    const min = b["min" + axis.toUpperCase()] - padding,
      max = b["max" + axis.toUpperCase()] + padding;
    if (Math.abs(dir[axis]) < 1e-9) {
      if (origin[axis] < min || origin[axis] > max) return null;
      continue;
    }
    let a = (min - origin[axis]) / dir[axis],
      c = (max - origin[axis]) / dir[axis];
    let sign = -Math.sign(dir[axis]);
    if (a > c) [a, c] = [c, a];
    if (a > near) {
      near = a;
      normal = { x: 0, y: 0, z: 0 };
      normal[axis] = sign;
    }
    far = Math.min(far, c);
    if (near > far) return null;
  }
  if (far < 0 || near > maxDistance) return null;
  // A broad vehicle box grows at a diagonal. It remains the safe extent
  // for camera sweeps and movement, but a ray through its empty corners
  // must not light the rangefinder or absorb a shell. Refine in yaw space.
  const hull = b.vehicle;
  if (hull?.chassis?.halfLength && !padding && Number.isFinite(hull.yaw)) {
    const c = Math.cos(hull.yaw),
      s = Math.sin(hull.yaw);
    const x = origin.x - (b.minX + b.maxX) * 0.5,
      z = origin.z - (b.minZ + b.maxZ) * 0.5;
    const { halfWidth: w, halfLength: l } = hull.chassis;
    const hit = rayBox(
      { x: c * x - s * z, y: origin.y, z: s * x + c * z },
      { x: c * dir.x - s * dir.z, y: dir.y, z: s * dir.x + c * dir.z },
      { minX: -w, maxX: w, minZ: -l, maxZ: l, minY: b.minY, maxY: b.maxY },
      maxDistance,
    );
    if (!hit) return null;
    const n = hit.normal;
    const nx = n.x;
    n.x = c * nx + s * n.z;
    n.z = c * n.z - s * nx;
    hit.collider = b;
    return hit;
  }
  // A collapsing stack keeps one broad-phase entry. A round can still
  // pass through the momentary gap below a falling row.
  if (b.pieces || skipRow) {
    let first = null;
    for (const part of b.pieces ?? b.crate.rows) {
      if (part.disabled || part === skipRow) continue;
      const hit = rayBox(
        origin,
        dir,
        part,
        first?.distance ?? maxDistance,
        padding,
      );
      if (hit && (!first || hit.distance < first.distance)) first = hit;
    }
    if (first) {
      first.row = first.collider;
      first.collider = b;
    }
    return first;
  }
  return { distance: near, normal, collider: b };
}
export function raySphere(origin, dir, center, radius, maxDistance = Infinity) {
  const x = origin.x - center.x,
    y = origin.y - center.y,
    z = origin.z - center.z;
  const b = x * dir.x + y * dir.y + z * dir.z;
  const c = x * x + y * y + z * z - radius * radius,
    discriminant = b * b - c;
  if (discriminant < 0) return null;
  const t = -b - Math.sqrt(discriminant);
  return t >= 0 && t <= maxDistance ? t : c <= 0 ? 0 : null;
}
// Optional padding sweeps a finite visual prop without copying the whole map.
export function castWorld(
  origin,
  dir,
  colliders,
  maxDistance = Infinity,
  padding = 0,
  floor = null,
  pierced = null,
) {
  let closest = null,
    range = maxDistance;
  const ex = origin.x + dir.x * maxDistance,
    ez = origin.z + dir.z * maxDistance;
  const walls = Number.isFinite(maxDistance)
    ? local(
        colliders,
        Math.min(origin.x, ex) - padding,
        Math.min(origin.z, ez) - padding,
        Math.max(origin.x, ex) + padding,
        Math.max(origin.z, ez) + padding,
      )
    : colliders;
  for (const b of walls) {
    if (b.disabled) continue;
    const thru = pierced?.wall === b;
    if (thru && !pierced.row) continue;
    const hit = rayBox(
      origin,
      dir,
      b,
      range,
      padding,
      thru ? pierced.row : null,
    );
    if (hit && (!closest || hit.distance < range)) {
      closest = hit;
      range = hit.distance;
    }
  }
  // The original apron is flat. Outside it a horizontal ray can also
  // meet a ridge, or pass over a channel below the road datum.
  const reliefField =
    floor &&
    (Math.max(Math.abs(origin.x), Math.abs(origin.z)) > 94 ||
      (Math.max(Math.abs(ex), Math.abs(ez)) > 94 && Math.abs(dir.y) < 0.63));
  if (reliefField) {
    const gap = (t) =>
      origin.y +
      t * dir.y -
      padding -
      floor(origin.x + t * dir.x, origin.z + t * dir.z);
    const reach = Math.min(range, 980);
    let prev = 0;
    for (let t = Math.min(2.2, reach); t > 0; t = Math.min(t + 2.2, reach)) {
      if (gap(t) <= 0) {
        let hi = t;
        for (let i = 0; i < 12; i++) {
          const mid = (prev + hi) * 0.5;
          if (gap(mid) > 0) prev = mid;
          else hi = mid;
        }
        if (hi < range)
          closest = {
            distance: hi,
            normal: { x: 0, y: 1, z: 0 },
            collider: { surface: "sand", ground: true },
          };
        break;
      }
      if (t >= reach || (dir.y >= 0 && origin.y + dir.y * t > 25)) break;
      prev = t;
    }
  } else if (dir.y < -0.00001) {
    let t = (padding - origin.y) / dir.y;
    if (floor) {
      const h = floor(origin.x + dir.x * t, origin.z + dir.z * t);
      t = (padding + h - origin.y) / dir.y;
    }
    if (t >= 0 && t < range)
      closest = {
        distance: t,
        normal: { x: 0, y: 1, z: 0 },
        collider: { surface: "sand", ground: true },
      };
  }
  return closest;
}
export function lineOfSight(a, b, colliders) {
  const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  if (d < 0.001) return true;
  return !castWorld(
    a,
    { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d },
    colliders,
    d - 0.1,
    0,
    surfaceHeight,
  );
}
export function transferAmmo(mag, reserve, capacity) {
  const moved = Math.min(Math.max(0, capacity - mag), reserve);
  return { mag: mag + moved, reserve: reserve - moved };
}
export function damageAtRange(weapon, metres, headshot = false) {
  const falloff = clamp(
    1 -
      (Math.max(0, metres - weapon.falloff) / (weapon.range - weapon.falloff)) *
        0.6,
    0.4,
    1,
  );
  return weapon.damage * falloff * (headshot ? weapon.head : 1);
}
// Capture is -1 (red) ... 0 (neutral) ... 1 (blue). A contested point freezes.
export function updateCapture(point, blue, red, dt) {
  if (blue && red) {
    point.contested = true;
    return null;
  }
  point.contested = false;
  const old = point.owner;
  if (blue || red) {
    const side = blue ? 1 : -1;
    point.progress = clamp(
      point.progress +
        ((side * dt) / 9) * Math.min(1.6, 1 + ((blue || red) - 1) * 0.2),
      -1,
      1,
    );
    if (side === 1 && point.progress >= 1) point.owner = 1;
    else if (side === -1 && point.progress <= -1) point.owner = -1;
    else if (point.owner === -side && point.progress * side >= 0)
      point.owner = 0;
  }
  return point.owner !== old ? point.owner : null;
}
export function ticketDrain(bluePoints, redPoints) {
  return {
    blue: redPoints > bluePoints ? redPoints - bluePoints : 0,
    red: bluePoints > redPoints ? bluePoints - redPoints : 0,
  };
}
// A clear node on each side of a narrow post does not mean a character
// can walk between them. Check the whole horizontal sweep. A segment and
// an AABB separate on X, Z or the perpendicular of the segment. When only
// their rounded margins meet, check the four corners against the segment.
function cutsLane(a, b, wall, r) {
  if (Array.isArray(wall)) {
    for (const item of wall) if (cutsLane(a, b, item, r)) return true;
    return false;
  }
  if (!wall || wall.disabled || wall.minY >= 1.8 || wall.maxY < 0.02)
    return false;
  const u = wall.minX,
    v = wall.maxX,
    m = wall.minZ,
    n = wall.maxZ;
  const x = a.x,
    z = a.z,
    dx = b.x - x,
    dz = b.z - z;
  const gapX = Math.max(0, u - Math.max(x, b.x), Math.min(x, b.x) - v);
  const gapZ = Math.max(0, m - Math.max(z, b.z), Math.min(z, b.z) - n);
  if (gapX * gapX + gapZ * gapZ >= r * r) return false;
  if (dx === 0 || dz === 0) return true;
  const det = dx * (m + n - 2 * z) - dz * (u + v - 2 * x);
  if (
    !gapX &&
    !gapZ &&
    Math.abs(det) <= Math.abs(dx) * (n - m) + Math.abs(dz) * (v - u)
  )
    return true;
  const d2 = dx * dx + dz * dz;
  for (let i = 0; i < 4; i++) {
    const px = (i & 1 ? u : v) - x,
      pz = (i & 2 ? m : n) - z;
    const t = clamp((px * dx + pz * dz) / d2, 0, 1);
    if ((px - t * dx) ** 2 + (pz - t * dz) ** 2 < r * r) return true;
  }
  for (const p of [a, b]) {
    if ((clamp(p.x, u, v) - p.x) ** 2 + (clamp(p.z, m, n) - p.z) ** 2 < r * r)
      return true;
  }
  return false;
}
export function createNav(colliders, size = 83, cell = 2) {
  const n = Math.floor((size * 2) / cell) + 1;
  const cells = new Uint8Array(n * n);
  const index = (p) => ({
    x: clamp(Math.round((p.x + size) / cell), 0, n - 1),
    z: clamp(Math.round((p.z + size) / cell), 0, n - 1),
  });
  const nodes = Array.from(cells, (_, i) => ({
    x: (i % n) * cell - size,
    z: Math.floor(i / n) * cell - size,
  }));
  // Keep the original up, left, right, down order for equal-cost routes.
  const edges = new Uint8Array(cells.length);
  const offsets = [-n, -1, 1, n];
  function clear(a, b, mobile, r = 0.56) {
    if (cutsLane(a, b, mobile, r)) return false;
    const nearby = local(
      colliders,
      Math.min(a.x, b.x) - r,
      Math.min(a.z, b.z) - r,
      Math.max(a.x, b.x) + r,
      Math.max(a.z, b.z) + r,
    );
    for (const wall of nearby) if (cutsLane(a, b, wall, r)) return false;
    return true;
  }
  // Changing a single crate affects only nearby cells and the four lanes
  // incident to each. Update both directions without rebuilding the map.
  function refresh(wall) {
    const lo = wall
      ? index({ x: wall.minX - cell - 0.65, z: wall.minZ - cell - 0.65 })
      : { x: 0, z: 0 };
    const hi = wall
      ? index({ x: wall.maxX + cell + 0.65, z: wall.maxZ + cell + 0.65 })
      : { x: n - 1, z: n - 1 };
    for (let z = lo.z; z <= hi.z; z++)
      for (let x = lo.x; x <= hi.x; x++) {
        const i = z * n + x,
          p = nodes[i];
        cells[i] = circleFree(p.x, p.z, 0.65, colliders) ? 1 : 0;
      }
    for (let z = lo.z; z <= hi.z; z++)
      for (let x = lo.x; x <= hi.x; x++) {
        const i = z * n + x;
        edges[i] = 0;
        if (!cells[i]) continue;
        for (let k = 0; k < 4; k++) {
          const j = i + offsets[k];
          if (
            !cells[j] ||
            (j === i - 1 && x === 0) ||
            (j === i + 1 && x === n - 1)
          )
            continue;
          if (clear(nodes[i], nodes[j])) edges[i] |= 1 << k;
        }
      }
  }
  refresh();
  function nearest(p, mobile, entering, radius) {
    const q = index(p);
    for (let r = 0; r < 7; r++) {
      let best = -1,
        bestD = Infinity;
      for (let z = -r; z <= r; z++)
        for (let x = -r; x <= r; x++) {
          if (Math.max(Math.abs(x), Math.abs(z)) !== r) continue;
          const xx = q.x + x,
            zz = q.z + z;
          if (xx < 0 || zz < 0 || xx >= n || zz >= n) continue;
          const i = zz * n + xx;
          if (!cells[i] || !edges[i]) continue;
          const at = nodes[i],
            d = (at.x - p.x) ** 2 + (at.z - p.z) ** 2;
          if (d >= bestD || cutsLane(at, at, mobile, 0.56)) continue;
          // The first step may start right beside the object which forced this replan.
          if (entering && !clear(p, at, mobile, radius)) continue;
          best = i;
          bestD = d;
        }
      if (best >= 0) return best;
    }
    return -1;
  }
  function smooth(from, points, mobile) {
    const result = [];
    let at = from;
    for (let i = 0; i < points.length; i++) {
      let last = points.length - 1;
      if (last > i && !clear(at, points[last], mobile)) {
        let hi = last;
        last = i;
        while (last + 1 < hi) {
          const mid = (last + hi) >> 1;
          if (clear(at, points[mid], mobile)) last = mid;
          else hi = mid;
        }
      }
      at = points[last];
      result.push(at);
      i = last;
    }
    return result;
  }
  // Searches are synchronous and budgeted by the caller. Reuse their scratch space.
  const parent = new Int32Array(n * n),
    g = new Float32Array(n * n),
    closed = new Uint8Array(n * n),
    nearMobile = new Uint8Array(n * n);
  // Every edge is at most one cell long. Only a node inside these expanded
  // bounds can start a step that touches a vehicle. Rebuild on every search:
  // vehicles can move or disappear without a static map refresh.
  const stepRadius = 0.5;
  function markMobile(wall) {
    if (Array.isArray(wall)) {
      for (const item of wall) markMobile(item);
      return;
    }
    if (!wall || wall.disabled || wall.minY >= 1.8 || wall.maxY < 0.02) return;
    const pad = cell + stepRadius;
    const lo = index({ x: wall.minX - pad, z: wall.minZ - pad });
    const hi = index({ x: wall.maxX + pad, z: wall.maxZ + pad });
    for (let row = lo.z * n; row <= hi.z * n; row += n)
      nearMobile.fill(1, row + lo.x, row + hi.x + 1);
  }
  return {
    cells,
    n,
    cell,
    size,
    refresh,
    // A map click on a roof or the edge of a wall can still select a
    // nearby walkable spot. Never snap to the far bank of a channel.
    anchor(point, reach) {
      const i = nearest(point, null, false);
      return i >= 0 && distance(point, nodes[i]) <= reach
        ? { ...nodes[i] }
        : null;
    },
    clear,
    route(from, to, mobile, radius = 0.429) {
      if (
        Math.abs(to.x) <= size &&
        Math.abs(to.z) <= size &&
        clear(from, to, mobile)
      )
        return [{ x: to.x, z: to.z }];
      return smooth(from, this.path(from, to, mobile, radius), mobile);
    },
    path(from, to, mobile = null, radius = 0.429) {
      const start = nearest(from, mobile, true, radius),
        end = nearest(to, mobile, false);
      if (start < 0 || end < 0) return [];
      const open = [];
      parent.fill(-1);
      g.fill(Infinity);
      closed.fill(0);
      nearMobile.fill(0);
      markMobile(mobile);
      const heuristic = (i) =>
        Math.abs((i % n) - (end % n)) +
        Math.abs(Math.floor(i / n) - Math.floor(end / n));
      function push(index, priority) {
        const item = { index, priority };
        let i = open.length;
        open.push(item);
        while (i > 0) {
          const parent = (i - 1) >> 1;
          if (open[parent].priority <= priority) break;
          open[i] = open[parent];
          i = parent;
        }
        open[i] = item;
      }
      function pop() {
        const first = open[0],
          last = open.pop();
        if (!open.length) return first.index;
        let i = 0;
        while (i * 2 + 1 < open.length) {
          let child = i * 2 + 1;
          if (
            child + 1 < open.length &&
            open[child + 1].priority < open[child].priority
          )
            child++;
          if (open[child].priority >= last.priority) break;
          open[i] = open[child];
          i = child;
        }
        open[i] = last;
        return first.index;
      }
      g[start] = 0;
      push(start, heuristic(start));
      while (open.length) {
        const cur = pop();
        if (closed[cur]) continue;
        if (cur === end) {
          const path = [];
          let c = end;
          while (c !== start && c !== -1) {
            path.push({
              x: (c % n) * cell - size,
              z: Math.floor(c / n) * cell - size,
            });
            c = parent[c];
          }
          path.reverse();
          if (path.length && !clear(from, path[0], mobile, radius))
            path.unshift({ ...nodes[start] });
          return path;
        }
        closed[cur] = 1;
        const cost = g[cur] + 1;
        for (let k = 0; k < 4; k++) {
          if (!(edges[cur] & (1 << k))) continue;
          const next = cur + offsets[k];
          if (closed[next] || cost >= g[next]) continue;
          if (
            nearMobile[cur] &&
            cutsLane(nodes[cur], nodes[next], mobile, stepRadius)
          )
            continue;
          parent[next] = cur;
          g[next] = cost;
          push(next, cost + heuristic(next) * (size > 100 ? 1.18 : 1));
        }
      }
      return [];
    },
  };
}

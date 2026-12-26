import { box } from "./core.js?rev=20261226-r1";

// A row is the two cases lashed across one pallet. Keeping the original
// footprint in the spatial grid lets every query (including AI vision,
// bracing and mantling) see the moving top without re-indexing the yard.
export const ROW = 0.526;
const WOOD = 48;
export function stackAt(x, z, width, count) {
  const collider = box(x, z, width, ROW * count, width, 0, { surface: "wood" });
  const rows = Array.from({ length: count }, (_, i) => ({
    ...collider,
    base: i * ROW,
  }));
  const item = { x, z, collider, rows, max: count * WOOD };
  collider.crate = item;
  restoreStack(item);
  return item;
}

export function restoreStack(item) {
  for (const row of item.rows) {
    row.disabled = false;
    row.shift = row.speed = 0;
    row.minY = row.base;
    row.maxY = row.base + ROW;
    row.health = WOOD;
  }
  item.health = item.max;
  item.collider.pieces = null;
  item.collider.disabled = false;
  item.collider.maxY = item.restHeight = item.rows.length * ROW;
}

// Ball rounds break just the struck row, not another case behind empty
// air. A blast washes down the stack. A ram can take the whole thing.
export function hitStack(item, amount, height) {
  if (item.collider.disabled || !(amount > 0)) return null;
  let count = 0,
    top = 0,
    bottom = Infinity;
  const rows = item.rows;
  for (let i = rows.length - 1; i >= 0 && amount > 0; i--) {
    const row = rows[i];
    if (row.disabled) continue;
    const at = row.minY;
    if (height != null && (at > height + 1e-6 || row.maxY < height - 1e-6))
      continue;
    const damage = Math.min(row.health, amount);
    amount -= damage;
    item.health -= damage;
    row.health -= damage;
    if (!row.health) {
      row.disabled = true;
      count++;
      top = Math.max(at + ROW, top);
      bottom = at;
    }
    if (height != null) break;
  }
  if (!count) return null;
  let alive = 0,
    roof = 0;
  for (const row of rows)
    if (!row.disabled) {
      alive++;
      roof = row.maxY;
    }
  item.collider.maxY = roof;
  item.restHeight = alive * ROW;
  item.collider.pieces = roof > item.restHeight + 1e-6 ? rows : null;
  if (!alive) {
    item.collider.disabled = true;
    item.health = 0;
  }
  return {
    x: item.x,
    y: (top + bottom) * 0.5,
    z: item.z,
    bottom,
    top,
    count,
    stack: item,
  };
}

export function settleStack(item, dt) {
  let roof = 0,
    falling = false;
  for (const row of item.rows) {
    if (row.disabled) continue;
    // Row offsets also drive all three visual LODs. Land on the row
    // below, including a second row that's still moving from another hit.
    row.speed += 16 * dt;
    const next = row.minY - row.speed * dt;
    if (next <= roof) {
      row.speed = 0;
    } else {
      roof = next;
      falling = true;
    }
    row.minY = roof;
    row.shift = roof - row.base;
    roof += ROW;
    row.maxY = roof;
  }
  item.collider.maxY = roof;
  if (!falling) item.collider.pieces = null;
  return falling;
}

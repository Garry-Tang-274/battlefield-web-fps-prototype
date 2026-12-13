// The same metre grid drives relief, roads, vehicle boundaries, AI routes
// and the survey chart. The close operation keeps the old 166 m footprint.
export const FULL_LIMIT = 320;
export const WATER = -1.8;
export const CROSSINGS = [-184, -12, 184];
export const STRIP = 220;
export const SIZES = [6, 16, 32];
export const chartSpan = (large) => (large ? 349 : 224 / 1.15 / 2);
export const fieldLimit = (size) => (size > 6 ? FULL_LIMIT : 83);

const smooth = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
const crossing = (z) => Math.min(Math.abs(z + 12), Math.abs(Math.abs(z) - 184));
export function relief(x, z) {
  const a = Math.abs(x),
    b = Math.abs(z);
  if (a < 97 && b < 96) return 0;
  // Two north-south shipping lanes. Causeways stay at datum, with
  // sloping riprap on either side so a swimmer can always climb out.
  const edge = Math.max(
    a + 4.2 * Math.sin(z * 0.063),
    b + 3.6 * Math.sin(x * 0.081),
  );
  let depth = smooth((edge - 293) / 34);
  if (a > 98 && a < 170) {
    const axis =
      134 + 2.4 * Math.sin(0.073 * z) + 1.3 * Math.sin(0.131 * z + x * 0.03);
    const inlet = smooth((32 - Math.abs(a - axis)) / 14);
    depth = Math.max(depth, inlet * smooth((crossing(z) - 10) / 9));
  }
  if (depth > 0) return -3.75 * depth;
  // Climbable headlands with flat roads and building pads. Avoid expensive
  // fractal terrain work over the main infantry lanes.
  const u = Math.max(0, 1 - ((a - 267) / 32) ** 2);
  const v = Math.max(0, 1 - ((b - 108) / 54) ** 2);
  const w = Math.max(0, 1 - ((b - 258) / 44) ** 2);
  const h =
    Math.max(0, 1 - ((a - 66) / 29) ** 2) *
    Math.max(0, 1 - ((b - 130) / 31) ** 2);
  if (u * (v + w) + h === 0) return 0;
  const ridge =
    1 +
    0.102 * Math.sin(x * 0.186 + z * 0.092) +
    0.083 * Math.cos(z * 0.237 - x * 0.12);
  return (u * u * (v * v * 14 + w * w * 19) + h * h * 7) * ridge;
}
export const flooded = (x, z) => relief(x, z) < WATER + 0.16;
export function highway(x, z) {
  const a = Math.abs(x),
    b = Math.abs(z);
  return (
    (a < 5.95 && b < 288) ||
    (Math.abs(a - STRIP) < 5.9 && b < 274) ||
    (a < 264 && crossing(z) < 5.1)
  );
}
export function largePoints(map) {
  const yard = map.id === "railhead";
  const order = [
    [yard ? -36 : 36, 194, "南航站", "SOUTH TERMINAL"],
    [yard ? 203 : -201, 111, "潮汐电站", "TIDAL POWER"],
    [yard ? -201 : 203, 67, "风场", "WIND FARM"],
    [map.points[1].x, map.points[1].z, map.points[1].name, map.points[1].en],
    [yard ? 201 : -204, -79, "采石场", "QUARRY"],
    [yard ? -202 : 201, -145, "干船坞", "DRY DOCK"],
    [yard ? 34 : -34, -197, "北航站", "NORTH TERMINAL"],
  ];
  return order.map(([x, z, name, en], i) => ({
    x,
    z,
    name,
    en,
    radius: [18, 16, 18, 19, 17, 16, 18][i],
    id: "ABCDEFG"[i],
  }));
}

// Three simultaneous objectives per belt, one on each island. Conquest
// retains its seven independent points and its original ownership layout.
export function assaultPoints(map) {
  const flags = largePoints(map);
  flags.push(
    {
      id: "H",
      x: -201,
      z: -222,
      name: "海缆站",
      en: "CABLE STATION",
      radius: 16,
    },
    { id: "I", x: 201, z: -222, name: "净水厂", en: "WATERWORKS", radius: 16 },
  );
  return flags.map((q, i) => ({ ...q, band: Math.floor(i / 3) }));
}
// Water is traversable by players, but infantry formations use the three
// marked causeways. Reserve the banks before building the connectivity graph.
export function channelBlocks() {
  const boxes = [];
  for (const sign of [-1, 1]) {
    for (const [lo, hi] of [
      [-329, -193],
      [-175, -21],
      [-3, 175],
      [193, 329],
    ]) {
      boxes.push({
        minX: sign * 134 - 28,
        maxX: sign * 134 + 28,
        minZ: lo,
        maxZ: hi,
        minY: 0,
        maxY: 1,
      });
    }
    boxes.push(
      {
        minX: sign * 317 - 16,
        maxX: sign * 317 + 16,
        minZ: -333,
        maxZ: 333,
        minY: 0,
        maxY: 1,
      },
      {
        minX: -333,
        maxX: 333,
        minZ: sign * 317 - 16,
        maxZ: sign * 317 + 16,
        minY: 0,
        maxY: 1,
      },
    );
  }
  return boxes;
}

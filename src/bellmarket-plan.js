// The streets, the physical openings and their trim share a single plan.
// North is -Z. Both through roads stay clear even before the first breach.
import { box } from "./core.js?rev=20261229-r1";

export const CLOCK = { x: 12, z: -1.5 };
export const rangeSide = [
  [-26, -17.6],
  [-6.4, 50],
];
export const LEAF = 3.4;
export const CLEAR = 2.95;
export const STOREY = 4.2;
export const MASONRY = 0.44;

// Open door(s), knock-out panel and low window respectively. Blocks without
// a door are closed shops. The first shop also serves as the entry drill.
export const shops = [
  // Fish market and the western colonnade.
  [-18, 41, 16, 12, 1, 0, "NW", "S", "E"],
  [-42, 41, 16, 12, 2, 2, "ES", "", "N"],
  [-46, 21, 14, 14, 1, 3, "NS", "E", "W"],
  [-16, 18, 14, 16, 2, 5, "EN", "W", "S"],
  [-48, 2, 14, 12, 3, 0],
  [-18, 0, 16, 12, 1, 7, "WN", "S", "E"],
  // The old customs road on the far side of the crossing.
  [-16, -27, 16, 14, 2, 2, "SW", "E", "N"],
  [-36, -26, 16, 12, 1, 6, "NS", "", "E"],
  [-50, -44, 14, 14, 2, 8],
  [-30, -50, 16, 12, 3, 4, "NS", "E", "W"],
  [-12, -54, 10, 14, 1, 1],
  // Ferry offices, clock square and the north courtyard.
  [16, 42, 14, 12, 2, 3, "WN", "", "S"],
  [46, 50, 18, 12, 1, 9],
  [16, 19, 14, 16, 1, 4, "WE", "N", "S"],
  [50, 8, 18, 14, 2, 1, "NS", "", "W"],
  [30, 2, 14, 14, 3, 5, "SN", "W", "E"],
  [16, -27, 14, 14, 1, 0, "WN", "E", "S"],
  [46, -27, 16, 14, 2, 7, "NS", "W", "E"],
  [16, -48, 16, 12, 2, 9, "WE", "N", "S"],
  [40, -50, 16, 14, 3, 3, "NE", "S", "W"],
  [62, -42, 14, 14, 1, 2],
].map(([x, z, w, d, floors, variant, doors = "", seal = "", window = ""]) => ({
  x,
  z,
  w,
  d,
  floors,
  variant,
  doors,
  seal,
  window,
}));

// Translate local (across, outwards) to world metres. The shop floor is
// continuous with the street; a high lintel is not a full-height wall.
export function faces(shop) {
  const { x, z, w, d, doors, seal, window } = shop;
  return [..."SENW"].map((side, i) => {
    const along = !!(i % 2);
    const direction = i < 2 ? 1 : -1;
    const off = ((along ? w : d) - MASONRY) * 0.5 * direction;
    const span = along ? d : w;
    const cx = x + (along ? off : 0),
      cz = z + (along ? 0 : off);
    const kind = doors.includes(side)
      ? "door"
      : side === seal
        ? "seal"
        : side === window
          ? "window"
          : "wall";
    return {
      x: cx,
      z: cz,
      along,
      direction,
      side,
      span,
      kind,
      angle: (i * Math.PI) / 2,
      at(u, v, width, depth) {
        return along
          ? [cx + v * direction, cz - u * direction, depth, width]
          : [cx + u * direction, cz + v * direction, width, depth];
      },
    };
  });
}

export function sealAt(face) {
  const { x, z, along } = face;
  const max = 118;
  const collider = box(
    x,
    z,
    along ? 0.28 : LEAF,
    CLEAR,
    along ? LEAF : 0.28,
    0,
    { surface: "concrete" },
  );
  const item = {
    x,
    y: 0,
    z,
    span: LEAF,
    kind: "seal",
    row: { along },
    max,
    health: max,
    collider,
  };
  collider.barricade = item;
  return item;
}

export function streetPlan({ solid, wall, panel, counter, stall }, towerParts) {
  const interiors = [];
  for (const [w, base, height, dx = 0, dz = 0] of towerParts)
    solid(CLOCK.x + dx, CLOCK.z + dz, w, height, w, "concrete", base);
  for (const shop of shops) {
    const { x, z, w, d, floors, doors, variant } = shop;
    // The roof and upper rooms remain load-bearing after all infills go.
    const top = STOREY + floors * 3.6 + 0.43;
    const floor = doors ? STOREY - 0.26 : 0;
    solid(x, z, w, top - floor, d, "concrete", floor);
    if (doors) interiors.push(box(x, z, w, floor, d));
    for (const face of faces(shop)) {
      const { span, kind, along } = face;
      const section = (offset, width, y, h) => {
        const [px, pz, sw, sd] = face.at(offset, 0, width, MASONRY);
        if (doors) solid(px, pz, sw, h, sd, "concrete", y);
        wall(face, shop, offset, width, y, h);
      };
      // Butt the ends tightly instead of laying two plaster faces on top of one another.
      const length = span - (along ? 2 * MASONRY : 0);
      if (kind === "wall") section(0, length, 0, STOREY);
      else {
        const jamb = (length - LEAF) * 0.5;
        for (const s of [-1, 1])
          section(s * (jamb + LEAF) * 0.5, jamb, 0, STOREY);
        section(0, LEAF, CLEAR, STOREY - CLEAR);
        if (kind === "window") section(0, LEAF, 0, 1.06);
        if (kind === "seal") panel(sealAt(face));
      }
    }
    if (!doors) continue;
    // Off-centre worktops give cover without closing the cross aisles.
    const sx = variant % 2 === 0 ? 1 : -1,
      sz = variant % 3 === 1 ? 1 : -1;
    const bx = x + sx * (w * 0.5 - 2.7),
      bz = z + sz * (d * 0.5 - 1.64);
    solid(bx, bz, 3.42, 1.04, 1.08, "wood");
    counter(bx, bz, sz, variant);
  }
  // Waist-high produce stands are cover. The torn canvas above is not.
  for (const [x, z, turn, color] of [
    [-35, 19, 1, 0],
    [-30, 28, 0, 1],
    [-27, 14, 1, 2],
    [-33.5, 10.6, 0, 3],
    [-12, 32, 0, 2],
    [-8, -1, 1, 1],
    [-34, -39, 0, 1],
    [28, -23, 0, 3],
    [34, -32, 1, 1],
    [22, -39, 0, 0],
    [20, 7.1, 0, 0],
    [37, 16, 0, 1],
    [53, 28, 1, 2],
    [12, -61, 0, 3],
  ]) {
    solid(x, z, turn ? 1.34 : 4.1, 1.16, turn ? 4.1 : 1.34, "wood");
    stall(x, z, turn, color);
  }
  return interiors;
}

// Leave the central runway, the east-west bridge and the two helicopter
// discs unobstructed. Props belong to the same streets in all ten modes.
export function streetCover({ barrier, revetment, crate, barrel, supply }) {
  for (const p of [
    [-11, 54, 5.4],
    [-29, 50, 5.4, true],
    [-42, 31, 6.2],
    [-28, 6, 5, true],
    [-35, -6.25, 5.2],
    [-40, -6, 4.6],
    [-48, -32, 5.6, true],
    [-23, -38, 5.4],
    [-36, -61, 6.4],
    [-13, -68, 4.8],
    [11, 52, 4.8],
    [32.2, 45, 5.4, true],
    [36, 11, 5.2],
    [25, 14, 4.9, true],
    [54, 37, 5.2],
    [61, -6, 6.5],
    [39, -4, 4.5, true],
    [14, -38, 5.7],
    [37, -20, 4.8, true],
    [56, -24, 5.6, true],
    [34, -62, 5.2],
    [12, -66, 5.6],
  ])
    barrier(...p);
  for (const p of [
    [-27, 36, true],
    [-36, 24],
    [-34, 14],
    [-10, -41, true],
    [-13, 7.2],
    [8.1, 15, true],
    [14, 30],
    [20, -5.2],
    [24.5, -37],
    [33, -27, true],
    [20, -57],
  ])
    revetment(...p);
  for (const [x, z, rows = 2] of [
    [-10, 49, 3],
    [-32, 38],
    [-41, 55],
    [-8, 24, 3],
    [-40, 12, 2],
    [-38, 7.3],
    [-54, -5, 3],
    [-49, -21],
    [-26, -23],
    [-33, -36, 3],
    [-19, -43, 3],
    [-24, -67],
    [26, 51, 3],
    [10, 34],
    [51, 19, 3],
    [27, 10.4],
    [17, 6],
    [35, -6, 3],
    [57, -19],
    [22, -18.6],
    [39.5, -38.5],
    [30.4, -54, 3],
    [24, -64],
  ])
    crate(x, z, 1.52, rows);
  for (const p of [
    [-32, 46],
    [-38, 16],
    [-40, -3],
    [-22, -42],
    [21, 32],
    [39, 6],
    [34, -24],
    [25.7, -57.5],
  ])
    barrel(...p);
  for (const p of [
    [-8, 39],
    [-44, 33],
    [-50, -19],
    [-40, -39],
    [25, 23],
    [10, -36],
    [45, 18],
    [47, -60],
  ])
    supply(...p);
}

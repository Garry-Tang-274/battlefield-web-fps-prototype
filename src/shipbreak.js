// Shipbreak: two stripped cargo holds, winding drums and plate beds.
import { box } from "./core.js?rev=20261226-r1";
import { hull } from "./shipbreak-hull.js?rev=20261226-r1";
import { keelZ, rangeSide } from "./shipbreak-frames.js?rev=20261226-r1";
import {
  group,
  cube,
  tube,
  beam,
  lamp,
  sign,
  half,
  sides,
  finish,
  watchGlass,
  batchScenery,
} from "./scenery.js?rev=20261226-r1";

const steel = 0x364143,
  black = 0x1d2829,
  yellow = 0xf7b435,
  zinc = 0xb2b8a6;
const ink = "#162d30",
  warning = "#ffc150";
const orange = () => finish("oxide", 0xffae3f, 3);
const iron = () => finish("patina", 0x435651, 3.5);

// The line drums rotate inside their bearings, never outside the cover
// volume. Even staticised distant drums keep the winding ribs and cable.
function windlass({ root, solid }, x, z, along = false, live = false) {
  const winch = group(root, x, 0, z, along ? half : 0);
  const motor = finish("patina", 0x548884, 2.3);
  cube(winch, 0, 0.19, 0, 6.84, 0.39, 2.78, finish("bunker", 0xb4ac91));
  cube(winch, 0, 0.49, 0, 6.56, 0.24, 2.6, iron());
  const wheel = group(winch, 0, 1.72, 0);
  const drum = group(wheel);
  function shaft(parent, u, r, d, c) {
    tube(parent, u, 0, 0, r, d, c, 24).rotation.z = half;
  }
  shaft(drum, 0, 1.016, 3.38, steel);
  for (let i = -9; i <= 9; i++)
    shaft(drum, i * 0.168, 1.059, 0.13, i % 5 === 0 ? 0x525c5a : 0x6f7570);
  for (const s of sides) {
    shaft(drum, s * 1.7, 1.371, 0.17, black);
    shaft(drum, s * 1.802, 1.308, 0.117, yellow);
    shaft(drum, s * 1.886, 0.74, 0.143, steel);
    for (let i = 0; i < 8; i++) {
      const spoke = group(drum, s * 1.878);
      spoke.rotation.x = (i * Math.PI) / 4;
      cube(
        spoke,
        0,
        0.94,
        0,
        0.11,
        0.52,
        0.138,
        s > 0 ? steel : 0x934229,
        false,
      );
    }
    shaft(wheel, s * 2.33, 0.426, 1.66, black);
    for (const t of sides)
      beam(
        winch,
        [2.12 * s, 0.52, t * 0.99],
        [s * 2.12, 1.91, 0],
        0.32,
        orange(),
        true,
      );
    cube(winch, s * 2.12, 1.85, 0, 0.61, 0.51, 0.72, orange());
    cube(winch, s * 2.91, 1.24, 0, 0.868, 1.329, 1.62, motor);
    for (let i = 0; i < 4; i++)
      cube(
        winch,
        s * 2.91,
        1.07 + i * 0.17,
        0.82,
        0.64,
        0.09,
        0.09,
        black,
        false,
      );
    sign(
      winch,
      "///",
      0,
      0.479,
      1.315 * s,
      5.98,
      0.226,
      s > 0 ? 0 : Math.PI,
      ink,
      warning,
    );
  }
  const footprint = (w, h, d, y = 0) =>
    solid(x, z, along ? d : w, h, along ? w : d, "metal", y);
  footprint(6.84, 0.61, 2.78);
  footprint(6.61, 1.35, 2.02, 0.61);
  footprint(3.78, 1.01, 1.89, 1.94);
  if (!live) return;
  batchScenery(drum);
  wheel.userData.dynamic = true;
  wheel.userData.sweep = 2.6;
  return wheel;
}

// Loose half-frames left in the cradles. Long narrow cover at the feet,
// with open space above for shots through the ribs.
function plateBed({ root, solid }, x, z, along = false) {
  const bed = group(root, x, 0, z, along ? half : 0);
  cube(bed, 0, 0.42, 0, 6.52, 0.85, 2.23, iron());
  for (let i = 0; i < 4; i++) {
    cube(
      bed,
      i * 0.04,
      0.85 + i * 0.083,
      0,
      6.32,
      0.068,
      2.17,
      i % 2 ? 0xa35b33 : steel,
    );
  }
  for (const s of sides) {
    sign(
      bed,
      "///",
      0,
      0.534,
      s * 1.133,
      2.4,
      0.38,
      s > 0 ? 0 : Math.PI,
      ink,
      warning,
    );
    for (let i = 0; i < 3; i++) {
      const p = group(bed, 0, 1.17, (i - 1) * 0.88);
      const color = i === 1 ? steel : 0x8e4829;
      const a = [1.24 * s, 0, 0],
        b = [2.7 * s, 0.83, 0],
        c = [3.29 * s, 2.24, 0];
      beam(p, a, b, 0.24, color, true);
      beam(p, b, c, 0.24, color, true);
      beam(p, [s * 3, 0, 0], b, 0.185, steel, true);
      cube(p, 1.36 * s, 0, 0, 2.78, 0.211, 0.21, color);
    }
    for (const u of [1.44, 2.89])
      cube(bed, s * u, 0.66, 0, 0.28, 1.28, 2.29, 0x684831);
    const dx = along ? 0 : 2.91 * s,
      dz = along ? -2.91 * s : 0;
    solid(
      x + dx,
      z + dz,
      along ? 2.13 : 0.84,
      2.16,
      along ? 0.84 : 2.13,
      "metal",
      1.22,
    );
  }
  solid(x, z, along ? 2.23 : 6.56, 1.25, along ? 6.56 : 2.23, "metal");
}

// Travelling shear over the northern break-up lane. The fixed
// hoist leaves enough clearance for traffic beneath the jaws.
function shear({ root, solid }, x, z) {
  const crane = group(root, x, 0, z);
  const safety = orange();
  for (const s of sides) {
    const u = s * 15;
    cube(crane, u, 0.49, 0, 2.38, 0.987, 5.36, finish("bunker", 0xbcafa0));
    cube(crane, u, 1.28, 0, 1.92, 0.691, 4.99, iron());
    solid(x + u, z, 2.38, 1.61, 5.36, "concrete");
    solid(x + u, z, 1.54, 15.41, 3.67, "metal", 1.61);
    for (const t of sides) {
      beam(
        crane,
        [u, 1.35, t * 1.95],
        [u, 17.26, t * 0.86],
        1.11,
        safety,
        true,
      );
      beam(
        crane,
        [u, 12.59, t * 1.28],
        [u - s * 3.71, 17.55, t * 1.1],
        0.58,
        safety,
        true,
      );
      sign(
        crane,
        "///",
        u,
        1.32,
        t * 2.509,
        1.87,
        0.53,
        t > 0 ? 0 : Math.PI,
        ink,
        warning,
      );
    }
    for (let i = 0; i < 5; i++) {
      const a = i % 2 ? 1 : -1,
        y = 1.62 + i * 3.14;
      beam(
        crane,
        [u, y, a * (1.9 - i * 0.196)],
        [u, y + 3.14, -a * (1.704 - i * 0.196)],
        0.34,
        steel,
        true,
      );
    }
    cube(crane, 0, 18.54, s * 1.12, 36.72, 2.72, 0.69, safety);
    for (const y of [17.21, 19.93])
      cube(crane, 0, y, s * 1.12, 36.92, 0.22, 1.16, steel);
    for (let i = -10; i <= 10; i++)
      cube(crane, i * 1.73, 18.56, s * 1.46, 0.13, 2.51, 0.18, 0xd3852d);
    sign(
      crane,
      "CUTTING     04",
      0,
      18.52,
      1.62 * s,
      9.13,
      1.73,
      s > 0 ? 0 : Math.PI,
      ink,
    );
    for (const t of sides) {
      sign(
        crane,
        "///",
        s * 16.43,
        18.54,
        t * 1.59,
        3.29,
        2.46,
        t > 0 ? 0 : Math.PI,
        ink,
        warning,
      );
      lamp(crane, s * 18.2, 20.17, t * 1.14, 0xff3626, 1.56);
    }
    cube(crane, 0, 20.75, s * 1.69, 36.83, 0.09, 0.09, zinc);
    for (let i = -9; i <= 9; i++)
      cube(crane, i * 2, 20.33, s * 1.69, 0.068, 0.87, 0.069, zinc, false);
  }
  const cab = group(crane, 12.52, 15.42, 1.41);
  cube(cab, 0, 0, 0, 3.22, 3.23, 3, finish("patina", 0xe7dcc7));
  cube(cab, 0, 0.31, 0, 3.29, 1.57, 3.07, watchGlass(0x212c35, 4));
  cube(cab, 0, 1.3, 0, 3.54, 0.16, 3.81, steel);
  for (let j = -1; j <= 1; j++)
    cube(cab, j, 0.31, 1.54, 0.082, 1.59, 0.07, zinc, false);
  solid(x + 12.52, z + 1.41, 3.27, 3.4, 3.07, "metal", 13.79);
  solid(x, z, 36.73, 2.96, 3.4, "metal", 17.07);
  const tackle = group(crane, -6.2);
  cube(tackle, 0, 17.12, 0, 3.4, 0.85, 3.85, iron());
  for (const s of sides) {
    for (const t of sides)
      tube(tackle, s * 1.21, 14.17, t * 0.77, 0.075, 5.28, black);
    tube(tackle, s * 1.2, 11.71, 0, 0.56, 1.68, yellow, 22).rotation.x = half;
    beam(tackle, [s * 0.87, 10.78, 0], [s * 1.74, 9.03, 0], 0.69, steel, true);
    beam(tackle, [s * 1.74, 9.03, 0], [s * 0.53, 8.32, 0], 0.54, steel, true);
  }
  cube(tackle, 0, 11.06, 0, 3.63, 1.19, 1.94, safety);
  for (const s of sides)
    sign(
      tackle,
      "///",
      0,
      11.08,
      s * 0.986,
      3.42,
      0.83,
      s > 0 ? 0 : Math.PI,
      ink,
      warning,
    );
  solid(x - 6.2, z, 3.54, 8.82, 1.89, "metal", 8.18);
}

// Shipyard relief yards along both outer causeway approaches. The portals
// stand well beyond the highway, the village and the two shipping channels.
function slipway(kit, side) {
  const { root, solid, pads } = kit;
  const x = side * 265,
    z = side > 0 ? 9 : -32;
  const rack = group(root, x, 0, z);
  cube(rack, 0, -0.049, 0, 18.4, 0.17, 15.71, finish("bunker", 0xbab6a3));
  pads.push(box(x, z, 18.4, 0.04, 15.71));
  for (const s of sides) {
    cube(rack, 0, 0.6, s * 6.21, 17.58, 1.26, 2.16, finish("bunker", 0x9a8874));
    solid(x, z + s * 6.21, 17.61, 1.26, 2.16);
    cube(rack, 0, 0.05, s * 4.04, 18.4, 0.021, 0.19, yellow, false);
    cube(rack, 0, 1.27, s * 6.21, 17.63, 0.12, 1.95, iron());
    cube(rack, 0, 0.84, s * 7.31, 17.37, 0.15, 0.05, 0x7e654a, false);
    for (const u of [-5.52, 5.52]) {
      sign(
        rack,
        "///",
        u,
        0.58,
        s * 7.35,
        3.38,
        0.56,
        s > 0 ? 0 : Math.PI,
        ink,
        warning,
      );
      beam(
        rack,
        [u - 1.87, 1.46, s * 6.04],
        [u + 1.87, 5.31, 7.23 * s],
        0.25,
        steel,
        true,
      );
    }
    for (let j = -2; j <= 2; j++) {
      const u = j * 3.74;
      const p = [u, 1.23, s * 5.91],
        q = [u, 5.31, 7.23 * s],
        r = [u, 9.88, 7.53 * s];
      beam(rack, p, q, 0.81, orange(), true);
      beam(rack, q, r, 0.54, 0x914429, true);
      cube(rack, u, 5.36, 7.28 * s, 1.16, 0.79, 0.92, iron());
      cube(rack, u, 1.46, 5.91 * s, 1.39, 0.37, 1.38, 0x7a4931);
      solid(x + u, z + 6.77 * s, 0.85, 8.7, 1.92, "metal", 1.22);
      beam(rack, q, [u, 8.79, s * 3.6], 0.43, steel, true);
      if (s === 1) {
        cube(rack, u, 8.79, 0, 0.57, 0.48, 7.73, steel);
        solid(x + u, z, 0.58, 0.48, 7.71, "metal", 8.56);
      }
    }
    cube(rack, 0, 9.91, 7.53 * s, 15.42, 0.44, 0.55, steel);
    sign(
      rack,
      side > 0 ? "E  /  14" : "W  /  21",
      0,
      9.09,
      7.86 * s,
      4.71,
      1.39,
      s > 0 ? 0 : Math.PI,
      ink,
    );
    lamp(rack, 7.5 * s, 10.25, 7.5 * s, 0xff5425, 1.31);
  }
  windlass(kit, x + 10.63 * side, z, true);
  plateBed(kit, x - 11 * side, z, true);
}

export function shipbreak(kit) {
  const {
    building,
    container,
    barrier,
    crate,
    barrel,
    supply,
    workshop,
    revetment,
  } = kit;
  const interiors = hull(kit);
  building(-46, 8, 11, 15, "SALVAGE");
  building(47, -43, 22, 23, "PLATE SHOP", true);
  shear(kit, 32, -25.53);
  const wheel = windlass(kit, -36.12, 25, true, true);
  for (const p of [
    [-21.5, 19],
    [-25.4, -26.1],
    [14.81, 8.67, true],
    [45, 1.56],
    [12.51, -42, true],
  ])
    windlass(kit, ...p);
  for (const p of [
    [-15.59, -2.47],
    [-13, 26.31],
    [-33.79, 45.34],
    [14.77, 40.42],
    [-43, -23.2],
    [32, -25.26],
    [30, -41],
    [18, -58],
    [52, 43.2, true],
    [27.52, 2.41],
  ])
    plateBed(kit, ...p);
  for (const side of sides) slipway(kit, side);
  for (const p of [
    [-48, 32, 13, 0x4b7e83],
    [-17, 43, 10, 0x995637],
    [-22, 7, 10, 0xd79044],
    [21, 24, 9, 0x4d717b],
    [53, 13, 10, 0x9c4934],
    [-45, -43, 14, 0x497c77],
    [-18, -41, 11, 0xb06240],
    [22, -47, 11, 0x547772],
    [62, -32, 13, 0xae573a],
    [-34, -56, 10, 0x9c492d],
    [38, 60, 12, 0xb76a37],
    [59, 60, 15, 0x6a8887],
    [-32, 66, 13, 0x538082],
    [48, -68, 12, 0xc28939],
    [-16, -69, 11, 0x4e7274],
  ])
    container(...p);
  for (const p of [
    [-11.1, 51.3, 6],
    [12.4, 51.3, 6],
    [-25, 39, 6],
    [-27.3, 28.7, 6.7],
    [-39, 18, 5],
    [-13, 15, 6],
    [31.6, 11.8, 6.2],
    [54, 29, 8, true],
    [21.1, 4.8, 6],
    [-24, -1.76, 5, true],
    [9.53, -3.6, 3.3, true],
    [-10.24, -22.45, 3.3, true],
    [12.16, -25.9, 6],
    [-29.63, -44, 7],
    [-54, -22, 6, true],
    [-31.64, -25.9, 5],
    [26, -36.9, 5.21, true],
    [-12.61, -53, 6],
    [-30, -67, 7],
    [31, -58, 6],
    [41, -23.4, 5, true],
    [63, -55, 7, true],
    [34, 48.91, 7],
    [23, -67, 6],
  ])
    barrier(...p);
  for (const p of [
    [-10.31, 5],
    [-34, 14.3],
    [12.16, 20.1],
    [12.2, -21.37],
    [34.4, 5.27],
    [-20.81, -21.21],
    [-39.16, -42, true],
    [-26.14, 53],
    [25.61, 40.72],
    [32.51, -29.03],
  ])
    revetment(...p);
  for (const [x, z, h = 2] of [
    [-39, 39, 3],
    [-26.7, 15],
    [-13.5, 37],
    [-9.14, 10, 3],
    [-32.41, -22.13],
    [-22.59, -4.72],
    [11.15, -4.76],
    [22.1, -4.62, 3],
    [36.34, -4.63],
    [25.7, 14.5],
    [47.2, 6.3, 3],
    [16.2, 28.2, 3],
    [8.52, -27.61],
    [23.63, -21.98, 3],
    [30.44, -45],
    [52.8, -26.2, 3],
    [-25.2, -49.59],
    [-45.5, 49, 3],
    [-28.5, 59.5],
    [21, 50.5, 3],
    [-11, -44.73],
  ]) {
    crate(x, z, 1.41, h);
    crate(x + 1.51, z + 0.2, 1.46, 2);
  }
  for (const p of [
    [-23.56, 14.17],
    [18.73, 6.8],
    [-14.99, -23.54],
    [44.91, 5.68],
    [24.69, -28.32],
    [-25.63, 43.58],
    [32, 44.72],
  ])
    barrel(...p);
  for (const p of [
    [-10.03, 41.64],
    [-39.43, 25],
    [11.6, 12.84],
    [29.26, -28.43],
    [-27.13, -39.24],
    [46, 49.4],
    [16.7, -48.63],
  ])
    supply(...p);
  for (const p of [
    [-18.3, 22.54, half],
    [-43.6, 21.37, 0],
    [25.51, -41.4, half],
    [41.7, -26.32, 0],
  ])
    workshop(...p);
  const exclusions = [
    // Keep the staging aprons, transverse approaches and slipways clear
    // of the seeded tree and rock scatter, including overhanging rotors.
    box(0, keelZ, 116, 10, 17.3),
    box(0, -12, 196, 5, 9.6),
    ...sides.map((s) => box(0, 32 * s, 52, 5, 4.8)),
    box(21, 62, 16, 5, 16),
    box(12, 94, 14, 5, 14),
    box(32, -25.53, 36, 10, 8),
    box(-28, -114, 13, 5, 15),
    box(-34, 2.94, 12, 4, 17.6),
    ...sides.map((s) => box(265 * s, s > 0 ? 9 : -32, 27, 11, 18.91)),
  ];
  return {
    interiors,
    exclusions,
    rangeSide,
    update(time) {
      wheel.rotation.x = -0.38 * time;
    },
  };
}

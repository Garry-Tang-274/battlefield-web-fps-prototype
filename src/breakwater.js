import { relay, utilities, wires } from "./outpost.js?rev=20261220-r1";
import { place, half } from "./scenery.js?rev=20261220-r1";

export function breakwater(kit) {
  const {
    root,
    solid,
    building,
    container,
    barrier,
    crate,
    barrel,
    supply,
    workshop,
    revetment,
  } = kit;
  building(-46, 8, 11, 15, "TIDAL STATION");
  building(47, -43, 22, 23, "AIR STATION", true);
  for (const [x, z, d, c] of [
    [-23, -16, 13, 0x70a4ad],
    [-25, -2, 10, 0xd28150],
    [20, -17, 12, 0xbd6840],
    [23, -2, 10, 0x789cad],
    [52, -16, 9, 0xe4ac5b],
    [-26, 74, 10, 0x557e79],
    [26, 74, 10, 0x699292],
    [-26, -73, 10, 0xaa5136],
    [26, -73, 10, 0xb2734a],
    [-34, 53, 12, 0xb95c3a],
    [32, 65, 11, 0xc99e64],
    [-49, -35, 11, 0x4d777b],
    [59, 32, 10, 0x50737b],
  ])
    container(x, z, d, c);

  for (const [x, z, w, along = false] of [
    [-29, 27, 7],
    [-25, 9, 6, true],
    [-7, 10, 5],
    [8, -31, 6],
    [-11, -24, 5, true],
    [12, 8, 4, true],
    [-14, 38, 5],
    [15, 41, 6],
    [-31, -43, 8],
    [42, 2, 8],
    [47.5, -14, 6, true],
    [-9, 49, 5, true],
    // Leave a turning apron between the parked scout and the main road.
    [8, 42.6, 5, true],
    [-31, 62, 7],
    [33, 56, 6],
    [12, -61, 7],
    [-12, -54, 5],
    [-47, 36, 6],
    [-51, -23, 5],
    [65, -4, 7],
    [-8, 59, 4, true],
    [14, 63, 6, true],
  ])
    barrier(x, z, w, along);
  crate(-43, 22);
  crate(-41, 25);
  // Service lane pallets, leaving the centreline open to the scout.
  for (const [x, z] of [
    [3.47, 42],
    [-3.49, -37],
    [-60, 33],
  ]) {
    crate(x, z, 1.44, 4);
    crate(x + Math.sign(x) * 1.52, z + 0.36);
  }
  for (const [x, z] of [
    [38, -50],
    [42, -51],
    [48, -50],
  ])
    crate(x, z, 2);
  for (const [x, z] of [
    [-13, 27],
    [17, 20],
    [-36, -28],
    [29, -47],
    [48, -25],
    [-14, 53],
    [15, 51],
  ]) {
    crate(x, z);
    crate(x + 1.7, z + 0.4);
    crate(x + 0.7, z + 1.62, 1.1);
  }
  for (const [x, z] of [
    [-18, 17],
    [16, -8],
    [-32, -36],
    [30, -23],
    [55, 8],
  ])
    barrel(x, z);
  for (const [x, z] of [
    [-8, 62],
    [-38, 29],
    [11, -2],
    [43, -27],
  ])
    supply(x, z);
  for (const [x, z] of [
    [-12, 63],
    [-42, 4],
    [50, -47],
    [28.1, 60],
  ]) {
    place(root, "compressor", x, 0, z, 0.96, 1.61, 2.32);
    solid(x, z, 0.96, 1.61, 2.32, "metal");
  }

  for (const [x, z, a] of [
    [-18, 46],
    [-38, 16, true],
    [-5, -29, true],
    [18, -29],
    [34, -28],
    [11, 21],
    [30, 39],
    [-27, 47, true],
  ]) {
    revetment(x, z, a);
  }
  for (const [x, z, a] of [
    [-15.2, 63, 0],
    [19, 53, Math.PI],
    [62, 14, half],
    [-49.6, 18, 0],
    [31, -22, half],
    [30, -48, 0],
    [-25, -39, 0],
    [9.1, -6, Math.PI],
  ])
    workshop(x, z, a);

  solid(0, -8, 2.8, 0.65, 2.8);
  for (const x of [-0.8, 0.8])
    for (const z of [-8.8, -7.2]) solid(x, z, 0.16, 16, 0.16, "metal");
  const dish = relay(root);
  const lines = [
    [
      [-6.6, 63, 8.2],
      [-6.73, 43, 8.4],
      [-6.62, 21, 8.14],
      [-7.1, -1, 8.65],
      [-7.4, -21, 8.32],
      [-7.4, -42, 8.5],
      [-7.5, -64, 8],
    ],
    [
      [7.4, 46.3, 8.9],
      [7.4, 29, 8.12],
      [7.4, 6, 8.41],
      [7.4, -22, 8.3],
      [7.4, -44, 8.45],
      [7.4, -71, 8.1],
    ],
    [
      [-55, 43, 8.3],
      [-55.5, 21, 8.14],
      [-55.3, -1, 8.33],
      [-55.4, -22, 8.16],
    ],
  ];
  for (const line of lines)
    line.forEach(([x, z, h], i) => {
      utilities(root, x, z, h);
      solid(x, z, 0.4, h, 0.4, "metal");
      if (i) wires(root, line[i - 1], line[i]);
    });
  wires(root, lines[0][1], lines[1][0]);
  wires(root, lines[0][3], lines[1][2]);

  return {
    update(time, dt) {
      dish.rotation.y += dt * 0.18;
    },
  };
}

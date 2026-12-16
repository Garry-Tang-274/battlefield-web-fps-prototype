// The outer theatre is made of three islands joined by six causeways.
// Its industrial yards are authored at infantry scale, not enlarged port art.
import { CROSSINGS } from "./theatre.js?rev=20261216-r8";
import { headworks } from "./headworks.js?rev=20261216-r8";
import { rng, box, terrainHeight, circleFree } from "./core.js?rev=20261216-r8";
import {
  group,
  cube,
  tube,
  beam,
  cable,
  lamp,
  sign,
  place,
  finish,
  sides,
  half,
  batchScenery,
} from "./scenery.js?rev=20261216-r8";
const steel = 0x414d4c,
  chrome = 0x959e9a,
  blue = 0x335969,
  glass = 0x1a3942,
  ochre = 0xdb9d45,
  rust = 0xa34729;
const red = 0xff6027,
  amber = 0xffdda3;
const slate = "#182e31";
const T = window.THREE;

function causeway({ root, solid, exclusions }, x, z) {
  const bridge = group(root, x, 0, z);
  exclusions.push(box(x, z, 13.2, 4, 35));
  const main = z === -12;
  const deck = finish("slab", 0x908b82);
  for (const s of sides) {
    // The uninterrupted middle slipway lets both amphibious chassis traverse
    // the channel. The pale chevrons mark the same opening on the dry deck.
    for (let i = -2; i <= 2; i++) {
      if (i === 0) {
        for (const d of sides) {
          for (let k = 0; k < 2; k++)
            cube(
              bridge,
              d * 0.994,
              0.026,
              s * (6.43 - k * 0.863),
              2.29,
              0.025,
              0.237,
              ochre,
              false,
            ).rotation.y = s * d * 0.495;
          for (let k = 0; k < 6; k++)
            cube(
              bridge,
              d * (3.08 + 0.546 * k),
              0.031,
              s * 6.391,
              0.258,
              0.031,
              1.501,
              ochre,
              false,
            ).rotation.y = -s * d * 0.31;
          lamp(bridge, d * 6.924, 0.994, s * 7.18, 0x87ffef, 0.851);
        }
        continue;
      }
      const u = i * 12.4;
      cube(bridge, u, 0.407, s * 7.18, 11.56, 0.814, 0.54, deck);
      cube(bridge, u, 0.84, s * 7.18, 11.79, 0.076, 0.62, chrome);
      solid(u + x, z + s * 7.18, 11.65, 0.88, 0.64);
      for (const d of sides) {
        cube(
          bridge,
          u + d * 5.07,
          0.497,
          s * 6.905,
          0.43,
          0.52,
          0.036,
          ochre,
          false,
        ).rotation.z = 0.217;
        cube(
          bridge,
          u + d * 5.07,
          0.499,
          s * 6.876,
          0.15,
          0.52,
          0.024,
          steel,
          false,
        ).rotation.z = 0.217;
      }
    }
    const h = main ? 23 : 10.2;
    for (const d of sides) {
      const leg = group(bridge, 18 * s, 0, 8 * d);
      cube(leg, 0, h * 0.5, 0, 1.2, h, 1.37, finish("bunker"));
      cube(leg, 0, 1.25, 0, 1.74, 2.5, 1.77, deck);
      for (let j = 0; j < 3; j++)
        cube(leg, 0, h - 3 + j, 0, 1.26, 0.43, 1.46, rust);
      solid(x + 18 * s, z + 8 * d, 1.71, h, 1.73);
      lamp(leg, 0, h + 0.09, 0, red, 1.44);
      // Anchor the stays on the remaining parapets, not across the opening.
      for (let i = 0; i < 5; i++)
        for (const f of sides)
          beam(
            leg,
            [0, h - 1.3 - i * 0.51, 0],
            [f * (2 + i * 2), 0.82, -d * 0.82],
            0.046,
            steel,
          );
    }
    cube(
      bridge,
      18 * s,
      h - 1.1,
      0,
      1.24,
      1.23,
      14.76,
      finish("oxide", 0xaf573e),
    );
    solid(x + 18 * s, z, 1.24, 1.23, 14.8, "metal", h - 1.715);
    if (main) {
      const tag = group(bridge, s * 18, 0, 0, s * half);
      sign(
        tag,
        "N A R R O W S     /     02",
        0,
        h - 1.13,
        0.65,
        9,
        0.912,
        0,
        slate,
      );
    }
    for (const d of [-2, 0, 2]) {
      cube(
        bridge,
        12 * d + 0.22 * s,
        0.014,
        0,
        0.12,
        0.022,
        13.76,
        0x323534,
        false,
      );
    }
  }
}
function cargoHall(
  { root, solid, rooms },
  x,
  z,
  title,
  width = 13,
  length = 14,
  paint = 0x557179,
) {
  const house = group(root, x, 0, z);
  const skin = finish("oxide", paint, 3.6),
    w = width * 0.5,
    d = length * 0.5;
  const slab = finish("bunker", 0xdad6c9);
  for (const s of sides) {
    cube(house, w * s, 2.51, 0, 0.231, 5.12, length, skin);
    cube(house, w * s, 0.704, 0, 0.47, 1.46, length, slab);
    solid(x + w * s, z, 0.464, 5.12, length);
    for (let j = -2; j <= 2; j++) {
      cube(house, w * s, 2.492, j * length * 0.246, 0.323, 5.728, 0.236, steel);
      cube(
        house,
        (w + 0.139) * s,
        3.671,
        j * length * 0.188,
        0.051,
        1.041,
        length * 0.155,
        glass,
      );
      cube(
        house,
        (w + 0.158) * s,
        3.693,
        j * length * 0.188,
        0.065,
        0.072,
        length * 0.161,
        chrome,
        false,
      );
    }
    const door = Math.min(5, w * 0.81);
    for (const k of sides) {
      const u = (k * (width + door)) / 4,
        b = (width - door) / 2;
      cube(house, u, 2.51, d * s, b, 5.12, 0.327, skin);
      solid(x + u, z + d * s, b, 5.12, 0.33, "metal");
      cube(
        house,
        k * (door * 0.5 + 0.15),
        2.112,
        d * s,
        0.277,
        4.228,
        0.487,
        ochre,
      );
      for (let i = 0; i < 5; i++)
        cube(
          house,
          k * (door * 0.5 + 0.15),
          0.265 + 0.327 * i,
          d * s,
          0.281,
          0.16,
          0.503,
          steel,
          false,
        );
    }
    cube(house, 0, 4.815, d * s, width, 0.931, 0.439, skin);
    solid(x, z + d * s, door, 0.931, 0.45, "metal", 4.35);
    const roof = cube(
      house,
      w * s * 0.5,
      5.623,
      0,
      w + 0.89,
      0.187,
      length + 1.36,
      finish("patina", 0x626b65),
    );
    roof.rotation.z = -s * 0.154;
    cube(house, w * s, 5.103, 0, 0.21, 0.35, length + 1.41, steel);
    sign(
      house,
      title,
      0,
      4.739,
      s * (d + 0.244),
      5.887,
      0.729,
      s === 1 ? 0 : Math.PI,
      slate,
    );
    for (const k of sides) {
      const at = group(house, 0, 0, k * d * 0.625);
      beam(at, [w * s, 5, 0], [0, 6.143, 0], 0.154, steel, true);
      cube(at, 0, 4.97, 0, width, 0.167, 0.122, steel);
      beam(at, [w * s, 3.127, 0], [w * s * 0.703, 5, 0], 0.185, chrome, true);
      if (s === 1) {
        cube(at, 0, 4.83, 0, 2.63, 0.17, 0.51, 0xa9b5ad, false);
        lamp(at, 0, 4.704, 0, amber, 1.481);
      }
    }
  }
  cube(
    house,
    0,
    0.003,
    0,
    width,
    0.026,
    length,
    finish("slab", 0xadaba1),
    false,
  );
  for (const d of sides) {
    cube(house, d * 2.678, 0.022, 0, 0.104, 0.005, length, ochre, false);
    place(house, "case", d * (w - 1.685), 0.027, 0, 2.23, 1.21, 1.53);
    solid(x + d * (w - 1.685), z, 2.23, 1.21, 1.53, "metal");
  }
  solid(x, z, width + 0.39, 1.416, length + 0.5, "metal", 4.965);
  rooms.push(box(x, z, width, 4.9, length));
}

function airfield(kit, point, s) {
  const { root, solid, crate, supply, container, barrier } = kit;
  const dir = Math.sign(point.x);
  const name = s === 1 ? "SOUTH" : "NORTH";
  const tower = group(root, 53 * dir, 0, 212 * s);
  tube(tower, 6 * dir, 6.92, 0, 3, 13.84, finish("bunker"), 16);
  solid(59 * dir, 212 * s, 5.77, 13.86, 5.77);
  for (const [h, r, d, c] of [
    [13.64, 5.5, 0.66, steel],
    [14.16, 4.44, 0.427, ochre],
    [15.5, 4.31, 2.36, glass],
    [16.81, 5.38, 0.53, chrome],
    [17.38, 2.7, 0.71, steel],
  ])
    tube(tower, 6 * dir, h, 0, r, d, c, 10);
  solid(59 * dir, 212 * s, 9.56, 4.24, 9.56, "metal", 13.39);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2;
    tube(
      tower,
      6 * dir + 4.33 * Math.cos(a),
      15.55,
      4.33 * Math.sin(a),
      0.107,
      2.63,
      steel,
    );
    if (i % 2 === 0)
      lamp(
        tower,
        6 * dir + 5.37 * Math.cos(a),
        14,
        5.37 * Math.sin(a),
        amber,
        0.975,
      );
  }
  tube(tower, 6 * dir, 20, 0, 0.102, 6.3, steel);
  lamp(tower, 6 * dir, 23.24, 0, red, 1.073);
  cargoHall(
    kit,
    point.x - dir * 15.68,
    point.z + s * 15.73,
    "A F     /     " + name + "   01",
    18,
    16,
  );
  cargoHall(
    kit,
    -dir * 37,
    206 * s,
    "C A R G O     /     " + name,
    22,
    23,
    0xa66b41,
  );
  const runway = group(root, 0, 0, s * 248);
  for (const d of sides) {
    cube(
      runway,
      7.62 * d,
      0.009,
      0,
      4.158,
      0.021,
      76,
      finish("slab", 0x898984),
      false,
    );
    for (let i = -5; i <= 5; i++)
      cube(
        runway,
        7.52 * d,
        0.024,
        i * 6.7,
        0.37,
        0.012,
        4.24,
        0xd5d7b7,
        false,
      );
    for (let i = -3; i <= 3; i++) {
      cube(runway, 9.79 * d, 0.125, i * 10.6, 0.244, 0.28, 0.244, blue, false);
      lamp(runway, 9.79 * d, 0.351, i * 10.6, 0x7ecaef, 0.749);
    }
  }
  for (let i = -4; i <= 4; i++)
    cube(runway, i * 1.22, 0.025, 24 * s, 0.64, 0.022, 5.343, 0xd1d1b5, false);
  for (const d of sides) {
    container(63 * d, s * 171, 10, d > 0 ? 0x947151 : 0x496b71);
    container(49 * d, s * 159, 9, 0x8a4832);
    crate(point.x + 7 * d, point.z + 3 * s, 1.52, 3);
    crate(point.x + 7 * d + 1.55 * d, point.z + 3 * s, 1.5, 2);
    barrier(point.x + 8 * d, point.z + 9 * s, 5);
    barrier(19 * d, s * 157, 7);
  }
  supply(point.x + dir * 13, point.z + 1.7 * s);
  // Approach lane for ground and air deployments.
  for (const d of sides) {
    cube(
      runway,
      29 * d,
      0.004,
      0,
      37,
      0.024,
      25,
      finish("slab", 0xabb3ab, 6.07),
      false,
    );
    for (let j = -2; j < 3; j++)
      cube(
        runway,
        (29 + j * 7.31) * d,
        0.02,
        0,
        0.132,
        0.009,
        20,
        0xb78536,
        false,
      );
    barrier(23 * d, s * 273, 12);
  }
}

function turbine(kit, x, z, phase) {
  const { solid, root } = kit;
  const white = 0xbfc5bd;
  const unit = group(root, x, 0, z, 0.67);
  const foot = terrainHeight(x, z);
  unit.position.y = foot;
  tube(unit, 0, 0.75, 0, 2.24, 1.5, finish("bunker"), 24);
  const tower = new T.Mesh(
    new T.CylinderGeometry(0.624, 1.482, 32, 18),
    new T.MeshStandardMaterial({ color: 0xb8bcb9, roughness: 0.71 }),
  );
  tower.position.y = 16;
  tower.castShadow = tower.receiveShadow = true;
  unit.add(tower);
  solid(x, z, 3.88, 1.51, 3.88, "concrete", foot);
  solid(x, z, 2.48, 32, 2.48, "metal", foot);
  cube(unit, 0, 32, 0.31, 2.14, 2.1, 5.88, white);
  tube(unit, 0, 32, -2.85, 0.985, 1.87, chrome, 16).rotation.x = half;
  lamp(unit, 0.771, 33.16, 1.688, red, 1.262);
  const head = group(unit, 0, 32, -3.69);
  tube(head, 0, 0, 0, 1.277, 1.83, white, 18).rotation.x = half;
  for (let i = 0; i < 3; i++) {
    const arm = group(head);
    arm.rotation.z = (i * Math.PI * 2) / 3;
    beam(arm, [0, 0, 0], [0, 3.74, 0], 0.42, chrome);
    const blade = new T.Mesh(
      new T.CylinderGeometry(0.198, 0.971, 14.62, 9),
      tower.material,
    );
    blade.castShadow = true;
    blade.scale.z = 0.271;
    blade.position.y = 9.61;
    blade.rotation.z = -0.031;
    arm.add(blade);
    cube(arm, 0.249, 15.22, 0.014, 0.613, 1.34, 0.195, rust);
    cube(arm, 0.34, 16.931, 0, 0.352, 1.39, 0.186, white);
  }
  batchScenery(head);
  head.userData.dynamic = true;
  head.matrixAutoUpdate = true;
  return (t) => {
    head.rotation.z = phase + t * 0.778;
  };
}

function power(kit, point) {
  const { root, solid } = kit;
  const { x, z } = point,
    side = Math.sign(x);
  const yard = group(root, x, 0, z);
  for (const d of sides) {
    for (const k of sides) {
      const u = 7.1 * d,
        v = 11.48 * k;
      const aux = group(yard, u, 0, v);
      cube(aux, 0, 1.79, 0, 4.728, 3.56, 3.785, finish("patina", 0x566560));
      for (let i = -6; i <= 6; i++)
        cube(aux, i * 0.343, 1.911, 0, 0.169, 3.16, 4.081, steel);
      solid(x + u, z + v, 4.766, 3.61, 4.073, "metal");
      for (let i = -1; i < 2; i++) {
        const tower = group(aux, i * 1.346, 0, 0);
        tube(tower, 0, 4.79, 0, 0.178, 2.58, chrome);
        for (let j = 0; j < 6; j++)
          tube(tower, 0, 4.057 + j * 0.31, 0, 0.454, 0.133, 0x664939);
        cable(
          tower,
          [
            [0, 5.991, 0],
            [0, 6.52, -v * 0.45],
            [0, 5.991, -v],
          ],
          0.044,
        );
      }
    }
    const post = group(yard, -side * 17, 0, d * 29);
    for (const a of sides)
      for (const b of sides) {
        beam(
          post,
          [a * 3.846, 0, b * 3.846],
          [a * 0.53, 25, b * 0.53],
          0.257,
          steel,
          true,
        );
        for (let j = 0; j < 7; j++) {
          const y = j * 3.42,
            v = 3.846 - y * 0.132;
          beam(
            post,
            [a * v, y, b * v],
            [-a * (v - 0.43), y + 3.42, b * (v - 0.43)],
            0.123,
            steel,
            true,
          );
          beam(
            post,
            [a * v, y, b * v],
            [a * (v - 0.43), y + 3.42, -b * (v - 0.43)],
            0.115,
            steel,
            true,
          );
        }
        solid(
          x - side * 17 + a * 3.7,
          z + d * 29 + b * 3.7,
          0.73,
          5.5,
          0.73,
          "metal",
        );
      }
    for (let i = 0; i < 3; i++) {
      cube(post, 0, 16 + 3.85 * i, 0, 15 - 2 * i, 0.422, 0.733, chrome);
      for (const a of sides)
        tube(post, (6.7 - i) * a, 15 + 3.85 * i, 0, 0.209, 2.22, 0x734934);
    }
    lamp(post, 0, 25, 0, red, 1.35);
    solid(x - side * 17, z + d * 29, 8, 19.65, 8, "metal", 5.22);
  }
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const u = (6.7 - i) * s,
        y = 14 + 3.85 * i;
      cable(
        yard,
        [
          [u - side * 17, y, -29],
          [u - side * 17, y - 3.44, 0],
          [u - side * 17, y, 29],
        ],
        0.062,
      );
    }
  cargoHall(
    kit,
    side * 233,
    z - 10,
    "NORTH GRID     /     60 Hz",
    11.5,
    17,
    0x779286,
  );
}

function windFarm(kit, point, turns) {
  const { x, z } = point,
    s = Math.sign(x);
  const { root, solid } = kit;
  for (const [u, v] of [
    [-17, 19],
    [32, 17],
    [35, -37],
    [-16, -28],
    [31, 75],
  ]) {
    turns.push(turbine(kit, x + u * s, z + v, 0.267 * v));
  }
  for (const d of sides)
    for (let j = 0; j < 4; j++) {
      // Service gates in opposite rows are offset by a panel. The two
      // entries lead to different parts of the capture area.
      const gap = j >= (d === 1 ? 1 : 2) ? 4.4 : 0;
      const u = x + (6 - j * 6.46 - gap) * s,
        v = z + d * 9;
      const panel = group(root, u, 0, v);
      const array = group(panel, 0, 1.57, 0);
      array.rotation.x = 0.329;
      cube(array, 0, 0, 0, 6.152, 0.21, 3.43, 0x294654);
      for (let i = -2; i <= 2; i++)
        cube(array, 0, 0.111, i * 0.824, 6.15, 0.017, 0.036, chrome, false);
      for (let i = -3; i <= 3; i++)
        cube(array, i * 0.978, 0.031, 0, 0.069, 0.274, 3.47, chrome, false);
      for (const q of sides) tube(panel, 1.93 * q, 0.713, 0, 0.094, 1.6, steel);
      solid(u, v, 6.14, 2.3, 3.36, "metal");
    }
  cargoHall(kit, x + 34 * s, z - 5, "C A P E     /     WIND", 12, 13);
}

function quarry(kit, point) {
  const { root, solid } = kit;
  const { x, z } = point,
    s = Math.sign(x),
    r = rng(9186);
  const quarry = group(root, x, 0, z);
  const paint = finish("oxide", 0xc1853c);
  for (const [u, v] of [
    [5.8, 15],
    [-11, 9],
    [4, -8],
    [-23, 28],
    [34, 24],
    [-12, -20],
    [-25, -33],
    [38, -9],
  ]) {
    const a = x + u * s,
      b = z + v;
    const w = 4 + r() * 4.5,
      d = 5.3 + r() * 5,
      h = 3.8 + r() * 3;
    place(root, "basalt", a, -0.67, b, w, h, d, r() * 0.27);
    solid(a, b, w * 0.79, h * 0.741, d * 0.787, "rock");
  }
  const hopper = group(quarry, 33 * s, 0, 12);
  for (const i of sides)
    for (const j of sides) {
      cube(hopper, i * 3.41, 4.27, j * 2.6, 0.647, 8.54, 0.74, steel);
      solid(x + 33 * s + i * 3.41, z + 12 + j * 2.6, 0.68, 8.54, 0.74, "metal");
      beam(
        hopper,
        [i * 3.42, 2.45, j * 2.68],
        [-i * 3.42, 7.81, j * 2.68],
        0.21,
        steel,
        true,
      );
    }
  cube(hopper, 0, 9.74, 0, 8.57, 3.24, 6.61, paint);
  solid(x + 33 * s, z + 12, 8.53, 3.24, 6.67, "metal", 8.1);
  sign(hopper, "GRAVEL     /     15", 0, 9.58, 3.355, 5.418, 1.28, 0, slate);
  for (const j of sides) {
    beam(
      quarry,
      [33 * s, 8.9, 12 + j * 1.73],
      [-12 * s, 1.42, 12 + j * 1.73],
      0.482,
      paint,
      true,
    );
    beam(
      quarry,
      [33 * s, 9.97, 12 + j * 1.73],
      [-12 * s, 2.49, 12 + j * 1.73],
      0.127,
      ochre,
      true,
    );
  }
  for (let i = 0; i <= 15; i++) {
    const u = s * (3 * i - 12),
      h = 1.42 + 0.499 * i;
    const belt = group(quarry, u, h, 12);
    cube(belt, 0, 0, 0, 3.06, 0.175, 3.411, steel).rotation.z = s * 0.165;
    solid(x + u, z + 12, 3.08, 0.65, 3.8, "metal", h - 0.38);
    for (const j of sides) {
      cube(belt, 0, 0.644, j * 1.71, 0.137, 1.148, 0.14, ochre);
      // The belt spans the full ring road. Keep both trestles on the verge.
      if (i === 0 || i === 7 || i === 13) {
        cube(belt, 0, -h * 0.5, j * 1.71, 0.394, h, 0.51, steel);
        solid(x + u, z + 12 + j * 1.71, 0.396, h, 0.51, "metal");
      }
    }
  }
  cargoHall(kit, 233 * s, z - 33, "S T O N E    /    05", 11.5, 14, 0xb18846);
}

function shipyard(kit, point) {
  const { root, solid } = kit;
  const { x, z } = point,
    s = Math.sign(x);
  const dock = group(root, x, 0, z);
  const oxide = finish("oxide", 0xa55a35);
  for (const d of sides) {
    const gantry = group(dock, 0, 0, d * 14);
    for (const i of sides) {
      const u = i * 10.25;
      cube(gantry, u, 7.54, 0, 1.26, 15, 1.44, oxide);
      cube(gantry, u, 0.71, 0, 2.234, 1.45, 6.91, steel);
      solid(x + u, z + d * 14, 1.4, 15.12, 1.63, "metal");
      solid(x + u, z + d * 14, 2.24, 1.48, 6.932, "metal");
      beam(gantry, [u, 9.21, 0], [i * 6, 15.62, 0], 0.575, ochre, true);
      lamp(gantry, u, 16.66, 0, red, 1.23);
    }
    cube(gantry, 0, 15.58, 0, 34.41, 2.174, 2.262, oxide);
    solid(x, z + d * 14, 34.39, 2.17, 2.26, "metal", 14.42);
    sign(
      gantry,
      "ISLAND DOCKS  /  03",
      0,
      15.62,
      d * 1.15,
      10.01,
      1.28,
      d > 0 ? 0 : Math.PI,
      slate,
    );
    // Two unfinished bays in the hull give the dock a route in from each
    // side. The gaps in the ribs and collision volumes must agree.
    const opening = 6.175 * d;
    for (let j = -6; j <= 6; j++) {
      const u = 5.08 * d,
        v = j * 2.47;
      if (Math.abs(v - opening) < 2.72) continue;
      beam(dock, [u, 0, v], [u * 1.35, 1.23, v], 0.26, steel, true);
      beam(dock, [u * 1.35, 1.23, v], [u * 1.68, 5.44, v], 0.26, rust, true);
    }
    for (const [a, b] of [
      [-15.11, opening - 2.72],
      [opening + 2.72, 15.11],
    ]) {
      const v = (a + b) * 0.5;
      for (let j = 0; j < 3; j++)
        cube(
          dock,
          (5.77 + j * 0.742) * d,
          1.18 + j * 1.427,
          v,
          0.29,
          1.11,
          b - a,
          oxide,
        );
      solid(x + d * 6.994, z + v, 2.997, 4.69, b - a, "metal");
    }
    cube(
      dock,
      7 * d,
      0.003,
      opening,
      5.9,
      0.024,
      5.41,
      finish("patina", 0x696854),
      false,
    );
    const deck = box(x + 7 * d, z + opening, 5.9, 0.1, 5.41, 0, {
      surface: "metal",
    });
    kit.pads.push(deck);
    kit.exclusions.push(deck);
    for (const edge of sides) {
      const v = opening + edge * 2.79;
      beam(dock, [5.53 * d, 0.4, v], [7.67 * d, 4.71, v], 0.222, ochre, true);
      cube(
        dock,
        7 * d,
        0.021,
        opening + edge * 2.34,
        5.88,
        0.01,
        0.127,
        ochre,
        false,
      );
    }
  }
  kit.supply(x + s * 10.25, z);
  kit.barrier(x - s * 4.4, z + s * 6.2, 4.5, true);
  kit.crate(x + s * 3.93, z - s * 6.2, 1.61, 3);
  kit.crate(x + s * 3.93, z - s * 7.91, 1.64, 2);
  kit.container(x - s * 22, z - 1.72, 8.36, 0x846336);
  cargoHall(kit, x + s * 34, z + 5, "R E F I T     /     03", 15, 21, 0x6c7676);
}
function hamlets(kit) {
  const { root, solid, barrier, crate, barrel, supply } = kit;
  const colors = [0xb4ab86, 0x689194, 0xc37d51, 0x979a8f];
  const r = rng(4171);
  for (const s of sides)
    for (const [z, dir] of [
      [-245, 1],
      [-39, -1],
      [31, 1],
      [221, -1],
    ]) {
      for (let i = 0; i < 3; i++) {
        const x = (i === 2 ? 193 : 237) * s,
          v = z + (i === 1 ? 20 * dir : 0);
        const h = i === 2 ? 3.61 : 6.68,
          house = group(root, x, terrainHeight(x, v), v);
        const facade = finish("bunker", colors[Math.floor(r() * 4)]);
        cube(house, 0, h * 0.5, 0, 11.41, h, 12.68, facade);
        cube(house, 0, h, 0, 11.97, 0.37, 13.33, steel);
        cube(house, 2.51, h + 0.719, 3.542, 2.375, 1.14, 2.11, chrome);
        solid(x, v, 11.52, h + 0.18, 12.78, "concrete", house.position.y);
        solid(
          x + 2.51,
          v + 3.542,
          2.35,
          1.18,
          2.12,
          "metal",
          h + house.position.y,
        );
        for (const d of sides) {
          for (let j = 0; j < 3; j++)
            for (let k = 0; k < (i === 2 ? 1 : 2); k++) {
              cube(
                house,
                -4 + j * 4,
                1.991 + k * 2.938,
                6.392 * d,
                2.025,
                1.31,
                0.119,
                glass,
                false,
              );
              cube(
                house,
                5.751 * d,
                1.991 + k * 2.938,
                j * 4 - 4,
                0.141,
                1.31,
                2.025,
                glass,
                false,
              );
              cube(
                house,
                5.816 * d,
                2.676 + k * 2.938,
                j * 4 - 4,
                0.366,
                0.136,
                2.317,
                chrome,
                false,
              );
            }
          cube(house, 2, 1.33, d * 6.379, 1.47, 2.66, 0.22, blue, false);
        }
        if (i !== 2) {
          for (const d of sides)
            cube(house, d * 5.83, h + 0.59, 0, 0.18, 0.865, 13.25, facade);
        }
      }
      crate(211 * s, z, 1.66, 3);
      crate(209.24 * s, z, 1.36, 2);
      if (z === 31 || z === -245) supply(228 * s, z - 5);
      else barrel(228 * s, z + 4);
      barrier(210 * s, z + 9, 7, true);
    }
}

// Scatter rests and inspection huts between the hand-authored compounds.
// Leave the ring road, landing strip and both ends of every bridge clear.
function verge(kit) {
  const { root, solid, barrier, crate, container, colliders } = kit,
    r = rng(3741);
  const paint = [0x486875, 0x844936, 0x637a67, 0xad7634];
  for (const d of sides)
    for (const x of [-220, 0, 220]) {
      for (let i = 0; i < 8; i++) {
        const z = d * (33 + i * 33),
          u = x + (i % 2 ? 7.8 : -7.8);
        if (
          (!x && Math.abs(z) < 102) ||
          Math.abs(z - 184 * d) < 15 ||
          (Math.abs(z) > 227 && x === 0)
        )
          continue;
        if (!circleFree(u, z, 2.11, colliders)) continue;
        const post = group(root, u, 0, z);
        tube(post, 0, 3.51, 0, 0.088, 7.08, chrome);
        cube(post, 0, 0.31, 0, 0.462, 0.62, 0.42, steel);
        const a = i % 2 ? -1 : 1;
        beam(post, [0, 6.42, 0], [a * 1.72, 7.87, 0], 0.061, chrome);
        cube(post, a * 1.729, 7.914, 0, 1.01, 0.146, 0.35, steel);
        cube(post, a * 1.74, 7.831, 0, 0.854, 0.049, 0.252, 0xb4baaa, false);
        solid(u, z, 0.335, 7.85, 0.33, "metal");
      }
      for (let i = 0; i < 14; i++) {
        const z = d * (x === 0 ? 105 + r() * 109 : 14 + r() * 250),
          u = x + (i % 2 ? 1 : -1) * (11 + r() * 21);
        if (
          terrainHeight(u, z) !== 0 ||
          Math.abs(Math.abs(z) - 184) < 14 ||
          !circleFree(u, z, 3, kit.exclusions) ||
          !circleFree(u, z, 6, colliders)
        )
          continue;
        if (i % 3 === 0) container(u, z, 8 + r() * 3, paint[i % 4]);
        else if (i % 3 === 1) barrier(u, z, 5.2, i % 2 === 0);
        else {
          crate(u, z, 1.63, 3);
          crate(u + 1.68, z + 0.25, 1.5, 2);
        }
      }
    }
}

export function districts(kit, points) {
  const { solid, supply, barrier, crate, container } = kit;
  const turns = [];
  // The grounded ship and lighthouse were previously just distant silhouettes.
  solid(-155, 66, 7.88, 29, 7.44, "rock", -2);
  solid(-155, 66, 19, 5.42, 15.4, "rock", -3.38);
  for (let i = -3; i <= 3; i++) {
    solid(
      140 - i * 0.913,
      51 + i * 8.95,
      i === -3 ? 7.6 : 13.22,
      7.39,
      9.3,
      "metal",
      -3,
    );
  }
  solid(138, 69, 13.2, 11.34, 13, "metal");
  for (const x of [-134, 134]) for (const z of CROSSINGS) causeway(kit, x, z);
  airfield(kit, points[0], 1);
  airfield(kit, points[6], -1);
  power(kit, points[1]);
  windFarm(kit, points[2], turns);
  quarry(kit, points[4]);
  shipyard(kit, points[5]);
  headworks(kit, points[7], points[8], turns);
  for (const i of [1, 2, 4]) {
    const { x, z } = points[i];
    const s = Math.sign(x);
    supply(x + s * 8, z + 4);
    barrier(x - s * 5, z - 4, 5.1);
    crate(x + s * 5, z - 3, 1.61, 3);
    crate(x + s * 6.69, z - 3, 1.64, 2);
    container(x - s * 22, z - 1.72, 8.36, i % 2 ? 0x846336 : 0x41747a);
  }
  for (const d of sides) {
    for (const z of [-114, 117]) {
      barrier(13 * d, z, 6.6);
      supply(19 * d, z - 3);
      crate(32 * d, z + 9, 1.54, 3);
      container(40 * d, z, 10, 0x94714b);
    }
    for (const z of [-184, 184]) {
      for (const x of [72, 188]) barrier(d * x, z + 11, 6.89);
    }
  }
  hamlets(kit);
  verge(kit);
  return (t) => {
    for (const turn of turns) turn(t);
  };
}

// The northern shore has two working industrial sites. Keep machines and
// their solids in the same local metre grid, with clear entrances off the
// ring road and a through route to the houses behind each compound.
import { box } from "./core.js?rev=20261226-r3";
import { span } from "./line-span.js?rev=20261226-r3";
import {
  batchScenery,
  beam,
  cable,
  cube,
  finish,
  group,
  half,
  lamp,
  material,
  place,
  sides,
  sign,
  tube,
} from "./scenery.js?rev=20261226-r3";

const T = window.THREE;
const steel = 0x414d4c,
  zinc = 0x959e9a,
  white = 0xdcded1,
  signal = 0xa34729,
  yellow = 0xdb9d45,
  blue = 0x255870,
  rubber = 0x222827;
const tau = Math.PI * 2;

function yard(kit, q) {
  const { x, z } = q;
  const base = group(kit.root, x, 0, z);
  function block(u, v, w, h, d, y = 0, kind = "metal") {
    return kit.solid(x + u, z + v, w, h, d, kind, y);
  }
  function paving(u, v, w, d, roof = 0) {
    cube(
      base,
      u,
      0.004,
      v,
      w,
      0.024,
      d,
      finish("bunker", 0xb4b7b8, 4.5),
      false,
    );
    kit.pads.push(box(x + u, z + v, w, 0.1, d));
    if (roof) kit.rooms.push(box(x + u, z + v, w, roof, d));
    for (const s of sides) {
      cube(
        base,
        u + s * (w / 2 - 0.35),
        0.019,
        v,
        0.115,
        0.005,
        d - 0.55,
        yellow,
        false,
      );
      for (let i = -1; i <= 1; i++)
        cube(
          base,
          u + s * (w / 2 - 0.8),
          0.019,
          v + i * 0.61,
          0.8,
          0.005,
          0.19,
          yellow,
          false,
        ).rotation.y = 0.43 * s;
    }
  }
  return { base, block, paving };
}

// A closed, lathed profile gives rounded lips and tapered shoulders without
// seams. Map circumference and profile by metres, as with the scenery kit.
function shell(parent, profile, paint, n = 36) {
  const g = new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    n,
  );
  const metres = paint.userData?.metres;
  if (metres) {
    const uv = g.attributes.uv;
    const circumference = tau * Math.max(...profile.map((p) => p[0]));
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (uv.getX(i) * circumference) / metres,
        profile[i % profile.length][1] / metres,
      );
  }
  const mesh = new T.Mesh(g, material(paint));
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function collar(parent, r, y, d, paint) {
  const ring = new T.Mesh(new T.TorusGeometry(r, d, 6, 40), material(paint));
  ring.rotation.x = half;
  ring.position.y = y;
  ring.castShadow = ring.receiveShadow = true;
  parent.add(ring);
}

function reflector(parent, x, y, z, scale, bearing) {
  const pivot = group(parent, x, y, z, bearing);
  tube(pivot, 0, -0.9, 0, 0.77, 1.8, steel);
  tube(pivot, 0, -0.8, 0, 1.08, 0.39, signal);
  const dish = group(pivot, 0, 0, 1.61 * scale);
  dish.scale.setScalar(scale);
  dish.rotation.x = 1.07;
  tube(dish, 0, -1.12, 0, 0.526, 2.16, steel);
  const bowl = [];
  for (let i = 8; i >= 0; i--) {
    const r = i * 0.62;
    bowl.push([r, r * r * 0.072]);
  }
  // The inner face runs rim to centre, the back centre to rim.
  shell(
    dish,
    [
      ...bowl,
      ...bowl
        .slice()
        .reverse()
        .map(([r, h]) => [r, h - 0.12]),
      bowl[0],
    ],
    white,
    48,
  );
  collar(dish, 4.96, 1.733, 0.11, zinc);
  for (let i = 0; i < 16; i++) {
    const spoke = group(dish, 0, 0, 0, (i * tau) / 16);
    beam(spoke, [0, -0.72, 0], [2.9, 0.18, 0], 0.116, zinc, true);
    beam(spoke, [2.9, 0.18, 0], [4.9, 1.58, 0], 0.116, zinc, true);
    if (i % 4 === 0) beam(spoke, [4.42, 1.42, 0], [0, 4.86, 0], 0.065, steel);
  }
  tube(dish, 0, 4.61, 0, 0.329, 1.02, signal);
  tube(dish, 0, 4.9, 0, 0.52, 0.38, zinc);
  tube(dish, 0, 0.16, 0, 0.62, 0.41, steel);
}

function relay({ base, block, paving }) {
  const x = 6,
    z = -10.3;
  const tower = group(base, x, 0, z);
  paving(x, z, 7.7, 7.4);
  const paint = finish("oxide", 0xba542d);
  cube(tower, 0, 1.53, 0, 5.31, 3.06, 4.87, paint);
  cube(tower, 0, 3.07, 0, 5.74, 0.21, 5.35, zinc);
  block(x, z, 5.35, 3.19, 4.9);
  for (const s of sides) {
    cube(tower, 0, 1.34, s * 2.47, 1.89, 2.64, 0.13, steel);
    for (let j = 0; j < 9; j++)
      cube(
        tower,
        0,
        0.54 + j * 0.177,
        s * 2.546,
        1.36,
        0.057,
        0.088,
        zinc,
        false,
      );
    for (const k of sides) {
      const leg = group(tower, 0, 0, 0);
      beam(
        leg,
        [2.34 * s, 3.17, 2.34 * k],
        [0.94 * s, 11.38, 0.94 * k],
        0.286,
        paint,
        true,
      );
      for (let i = 0; i < 3; i++) {
        const a = 2.34 - i * 0.467,
          b = a - 0.467,
          h = 3.16 + i * 2.74;
        beam(
          leg,
          [s * a, h, k * a],
          [-s * b, h + 2.74, k * b],
          0.131,
          steel,
          true,
        );
        beam(
          leg,
          [s * a, h, k * a],
          [s * b, h + 2.74, -k * b],
          0.131,
          steel,
          true,
        );
      }
    }
  }
  cube(tower, 0, 11.47, 0, 3.21, 0.34, 3.21, steel);
  tube(tower, 0, 11.98, 0, 1.47, 0.77, paint);
  block(x, z, 3.73, 9.1, 3.73, 3.17);
  reflector(tower, 0, 13, 0, 1, -0.72);
  block(x - 2.36, z + 2.47, 7.6, 8.6, 7.6, 9.81);
  // A service mast has a different silhouette from the large dishes.
  const mast = group(base, 21, 0, -8);
  cube(mast, 0, 0.68, 0, 1.94, 1.36, 1.94, finish("bunker"));
  block(21, -8, 1.94, 1.36, 1.94);
  block(21, -8, 0.61, 23, 0.61, 1.36);
  tube(mast, 0, 12, 0, 0.294, 24, zinc);
  for (let h = 10; h < 24; h += 4) tube(mast, 0, h, 0, 0.341, 1.73, signal);
  for (const h of [16.5, 21.5]) {
    cube(mast, 0, h, 0, 3, 0.18, 0.22, steel);
    for (const s of sides) cube(mast, 1.42 * s, h, 0, 0.37, 2.46, 0.62, white);
  }
  lamp(mast, 0, 24.12, 0, 0xff4226, 2.21);
  for (const s of sides)
    span(
      base,
      [
        [x + s, 11.68, z],
        [14, 8.86, -9],
        [21, 13.2 + s * 0.63, -8],
      ],
      0.048,
    );
}

function reel({ base, block }, x, z, across = false) {
  const sled = group(base, x, 0, z, across ? -half : 0);
  cube(sled, 0, 0.164, 0, 3.72, 0.328, 2.68, finish("patina", 0x4a5953));
  block(x, z, across ? 2.59 : 3.62, 3.41, across ? 3.62 : 2.59);
  const spool = group(sled, 0, 1.89, 0);
  spool.rotation.x = half;
  tube(spool, 0, 0, 0, 1.31, 2.2, rubber, 28);
  for (let i = -6; i <= 6; i++)
    collar(spool, 1.285, i * 0.151, 0.079, i === -5 ? yellow : 0x394141);
  for (const s of sides) {
    tube(spool, 0, 1.061 * s, 0, 1.574, 0.138, finish("oxide", 0xcb7837), 32);
    collar(spool, 1.525, 1.148 * s, 0.074, steel);
    tube(spool, 0, 1.16 * s, 0, 0.47, 0.194, steel, 18);
    tube(spool, 0, 1.27 * s, 0, 0.25, 0.15, zinc);
    for (let i = 0; i < 10; i++) {
      const spoke = group(spool, 0, 1.153 * s, 0, (i * tau) / 10);
      cube(spoke, 0.926, 0, 0, 1.15, 0.118, 0.099, yellow, false);
    }
    for (const side of sides)
      beam(
        sled,
        [side * 1.39, 0.26, 1.269 * s],
        [0, 1.89, 1.269 * s],
        0.145,
        steel,
        true,
      );
    sign(
      sled,
      "///",
      0,
      0.173,
      s * 1.345,
      1.62,
      0.16,
      s > 0 ? 0 : Math.PI,
      "#333636",
      "#e5ab52",
    );
  }
}

function cableStation(kit, q) {
  const site = yard(kit, q);
  const { base, block, paving } = site;
  relay(site);
  // Open dispatch bay. Both the north and south doors stay clear; the long
  // open side gives access to the yard between the two cable drums.
  const x = 12,
    z = 1.2;
  const bay = group(base, x, 0, z);
  paving(x, z, 10.6, 11.68, 4.51);
  cube(bay, 0, 4.96, 0, 11.24, 0.32, 12.49, finish("patina", 0x758384));
  block(x, z, 11.24, 0.85, 12.49, 4.32);
  cube(bay, 5, 2.45, 0, 0.28, 4.9, 11.37, finish("oxide", 0x9d6038));
  block(x + 5, z, 0.28, 4.91, 11.37);
  for (const s of sides) {
    cube(bay, 0, 4.58, s * 5.75, 10.84, 0.84, 0.19, signal);
    sign(
      bay,
      "海缆站   /   CABLE STATION",
      0,
      4.58,
      s * 5.864,
      6.7,
      0.78,
      s > 0 ? 0 : Math.PI,
    );
    cube(bay, 4.965 * s, 4.69, 0, 0.33, 0.67, 11.36, steel);
    for (const k of sides) {
      cube(bay, s * 4.96, 2.36, 5.52 * k, 0.37, 4.72, 0.39, steel);
      cube(bay, s * 4.96, 0.56, 5.52 * k, 0.58, 1.12, 0.57, yellow);
      block(x + s * 4.96, z + k * 5.52, 0.58, 4.63, 0.58);
    }
    cube(bay, 0, 4.54, s * 2.7, 10.18, 0.22, 0.27, steel);
    cube(bay, 0, 4.37, s * 2.7, 2.42, 0.139, 0.32, white, false);
    lamp(bay, 0, 4.27, s * 2.7, 0xffdb96, 1.64);
    for (let i = 0; i < 3; i++) {
      const v = s * (1.04 + i * 1.54);
      place(bay, "utility", 4.37, 0.017, v, 1.4, 2.28, 0.89, -half);
      block(x + 4.37, z + v, 0.89, 2.28, 1.4);
    }
  }
  sign(bay, "FIBRE    /    08", -5.14, 4.58, 0, 4.24, 0.404, -half, "#97431e");
  cube(bay, 1.74, 5.48, 1.68, 3.41, 0.78, 3.38, zinc);
  reflector(bay, 1.74, 7.13, 1.68, 0.54, -0.56);
  block(x + 0.71, z + 2.81, 4.78, 4.65, 4.78, 5.14);
  span(
    base,
    [
      [13.74, 6.13, 2.88],
      [18, 5.7, -2],
      [21, 11.54, -8],
    ],
    0.074,
  );
  reel(site, -7.5, 7.6);
  reel(site, -7.5, -6.1, true);
  // Flush covers take the fibre across the service lane. Short uncovered
  // loops at the far end follow the drums rather than crossing the path.
  cube(base, 0.3, 0.003, 0.37, 13.44, 0.031, 0.93, steel, false);
  for (let i = 0; i < 17; i++)
    cube(
      base,
      -6.04 + i * 0.791,
      0.02,
      0.37,
      0.755,
      0.013,
      0.88,
      finish("patina", 0x778386),
      false,
    );
  for (const s of sides) {
    cable(
      base,
      [
        [-6.4, 0.013, 0.37 + s * 0.18],
        [-7.62, 0.066, 0.57 + s * 0.27],
        [-8.56, 0.062, 1.16 + s * 0.59],
        [-8.46, 0.049, 0.72 + s * 3.44],
        [-7.58, 0.23, 0.73 + s * 6],
      ],
      0.063,
      rubber,
    );
    cube(base, 12, 0.028, 0.37 + s * 0.27, 10.37, 0.016, 0.085, rubber, false);
  }
  kit.barrier(q.x + 6.1, q.z + 10.95, 5.2);
  kit.crate(q.x + 10.2, q.z + 10.2, 1.58, 3);
  kit.crate(q.x + 11.83, q.z + 10.2, 1.53, 2);
  kit.supply(q.x - 6.8, q.z - 10.13);
}

function reservoir({ base, block, paving }) {
  const x = -7.8,
    z = -7.2;
  const tank = group(base, x, 0, z);
  paving(x, z, 9.6, 9.5);
  const enamel = finish("patina", 0x5e91ab, 5.71);
  tube(tank, 0, 6.14, 0, 0.73, 12.28, enamel, 24);
  block(x, z, 1.48, 12.48, 1.48);
  for (let i = 0; i < 5; i++)
    tube(tank, 0, 0.7 + 2.23 * i, 0, 0.83, 0.15, steel, 24);
  // Raised trusses leave a cross passage below the tank.
  const a = 2.87;
  for (const s of sides)
    for (const d of sides) {
      const u = a * s,
        v = a * d;
      cube(tank, u, 0.68, v, 1.22, 1.36, 1.22, finish("bunker"));
      cube(tank, u, 7, v, 0.49, 13.98, 0.49, white);
      block(x + u, z + v, 1.23, 1.36, 1.23, 0, "concrete");
      block(x + u, z + v, 0.49, 12.6, 0.49, 1.36);
      for (const h of [3.9, 8.54]) {
        beam(tank, [u, h, v], [-u, h + 4.64, v], 0.156, steel, true);
        beam(tank, [u, h, v], [u, h + 4.64, -v], 0.156, steel, true);
        beam(tank, [u, h, v], [u, h, -v], 0.22, steel, true);
      }
    }
  block(x, z, 6.15, 8.72, 6.15, 3.76);
  shell(
    tank,
    [
      [0, 11.68],
      [1.18, 11.77],
      [4.59, 13.56],
      [4.93, 14.02],
      [5, 14.62],
      [5, 18.84],
      [4.92, 19.19],
      [4.64, 19.42],
      [1.59, 20.38],
      [0, 20.38],
    ],
    finish("patina", 0xe7e5ce, 5.16),
    48,
  );
  block(x, z, 9.51, 7.14, 9.51, 13.19);
  shell(
    tank,
    [
      [5.04, 15.51],
      [5.04, 18.16],
    ],
    enamel,
    48,
  );
  for (const h of [14.15, 15.53, 18.14, 19.13]) collar(tank, 5, h, 0.083, blue);
  tube(tank, 0, 20.56, 0, 1.19, 0.46, steel, 24);
  tube(tank, 0, 20.96, 0, 0.59, 0.44, zinc);
  lamp(tank, 0, 21.32, 0, 0xff491f, 1.93);
  for (const h of [19.14, 19.84, 20.29])
    collar(tank, 5.16, h, h < 19.2 ? 0.138 : 0.044, h < 19.2 ? steel : yellow);
  for (let i = 0; i < 20; i++) {
    const post = group(tank, 0, 0, 0, (tau * i) / 20);
    tube(post, 5.16, 19.72, 0, 0.047, 1.24, yellow);
  }
  for (const s of sides) {
    sign(
      tank,
      "W - 07",
      0,
      16.88,
      s * 5.053,
      3.28,
      1.47,
      s === 1 ? 0 : Math.PI,
      "#174057",
    );
    tube(tank, -5.21, 10.7, s * 0.34, 0.056, 18.97, zinc);
  }
  for (let i = 0; i < 53; i++)
    cube(tank, -5.21, 1.48 + i * 0.347, 0, 0.071, 0.049, 0.69, zinc, false);
  // The inspection ladder is tide-side of the feed line.
  for (const h of [2, 5, 8, 11, 14]) {
    cube(tank, -4.08, h, 0, 2.28, 0.18, 0.31, steel);
    if (h < 13) cube(tank, -2.87, h, 0, 0.19, 0.19, 5.76, steel);
  }
  block(x - 5.21, z, 0.15, 18.96, 0.74, 1.21);
}

function settlingBasin({ base, block }, x, z, turns) {
  const pool = group(base, x, 0, z);
  const r = 4.81;
  shell(
    pool,
    [
      [r, 0],
      [r, 1.26],
      [r - 0.35, 1.26],
      [r - 0.35, 0.67],
      [0, 0.67],
    ],
    finish("bunker", 0xb2b3a2),
    48,
  );
  collar(pool, r, 1.22, 0.096, zinc);
  // Overlapping strips follow the round rim without blocking its corners.
  for (const [w, d] of [
    [9.57, 3.31],
    [8.31, 5.69],
    [5.69, 8.31],
    [3.31, 9.57],
  ])
    block(x, z, w, 1.31, d, 0, "concrete").noVault = true;
  const g = new T.RingGeometry(0, r - 0.32, 52, 15);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i);
    p.setZ(
      i,
      0.021 * Math.sin(4 * a - 3 * b) + 0.013 * Math.cos(7 * b + 2 * a),
    );
  }
  g.computeVertexNormals();
  const water = new T.Mesh(g, material(0x2c706d, 0.12, 0.19));
  pool.add(water);
  water.rotation.x = -half;
  water.position.y = 1.04;
  water.receiveShadow = true;
  cable(
    pool,
    [
      [0, 0.88, -4.54],
      [0, 1.56, -4.54],
      [0, 1.86, -4.36],
      [0, 1.91, -3.89],
      [0, 1.91, -3.34],
    ],
    0.168,
    blue,
    14,
  );
  tube(pool, 0, 1.91, -3.41, 0.222, 0.12, zinc).rotation.x = half;
  cable(
    pool,
    [
      [0, 1.91, -3.39],
      [0, 1.876, -3.18],
      [0, 1.61, -2.81],
      [0, 1.03, -2.46],
    ],
    0.105,
    0x94bdb2,
  );
  const splash = group(pool, 0, 1.05, -2.46);
  for (const d of [0, 1]) collar(splash, 0.22 + d * 0.22, 0, 0.031, 0x94bdb2);
  tube(pool, 0, 1.32, 0, 0.72, 1.13, blue, 24);
  tube(pool, 0, 1.88, 0, 0.88, 0.15, zinc, 24);
  block(x, z, 1.44, 0.69, 1.44, 1.3);
  // A low scraper moves inside the fixed tank, never into the walkway.
  const arm = group(pool);
  for (const s of sides) {
    cube(arm, s * 2.4, 1.19, 0, 3.61, 0.149, 0.34, steel);
    for (let i = 0; i < 6; i++)
      cube(arm, s * (1 + i * 0.603), 1.142, 0, 0.134, 0.301, 0.41, yellow);
  }
  batchScenery(arm);
  arm.matrixAutoUpdate = true;
  arm.userData.dynamic = true;
  turns.push((t) => {
    arm.rotation.y = t * 0.17 + x;
  });
}

function waterworks(kit, q, turns) {
  const site = yard(kit, q);
  const { base, block, paving } = site;
  reservoir(site);
  settlingBasin(site, -9.4, 7.8, turns);
  settlingBasin(site, -21.6, 4.3, turns);
  const paint = finish("patina", 0x447497, 3.9);
  const z = -7.2;
  // A high pipe rack frames the walk from the hamlet. The supports and
  // pump housings shelter both sides without closing the centre lane.
  for (const x of [-3.93, 6.34]) {
    cube(base, x, 0.52, z, 0.85, 1.04, 1.32, finish("bunker"));
    cube(base, x, 3, z, 0.349, 6, 0.59, steel);
    block(x, z, 0.85, 1.04, 1.32, 0, "concrete");
    block(x, z, 0.349, 5, 0.59, 1.04);
    beam(
      base,
      [x, 3.58, z],
      [x - Math.sign(x) * 1.91, 5.54, z],
      0.27,
      zinc,
      true,
    );
  }
  cube(base, 1.2, 5.44, z, 10.57, 0.99, 0.56, blue);
  sign(
    base,
    "净水厂    /    WATERWORKS",
    1.2,
    5.44,
    z + 0.291,
    7.12,
    0.98,
    0,
    "#154459",
  );
  sign(
    base,
    "净水厂    /    WATERWORKS",
    1.2,
    5.44,
    z - 0.291,
    7.12,
    0.98,
    Math.PI,
    "#154459",
  );
  block(1.2, z, 10.57, 1.8, 1.41, 4.91);
  for (const s of sides) {
    const v = z + 0.43 * s;
    tube(base, 0.61, 6.22, v, 0.315, 15.86, paint, 18).rotation.z = half;
    for (let i = -3; i < 5; i++)
      tube(base, i * 1.87, 6.22, v, 0.38, 0.134, zinc, 18).rotation.z = half;
    cable(
      base,
      [
        [8.54, 6.22, v],
        [9.19, 6.15, v],
        [9.54, 5.77, v],
        [9.61, 5.12, v],
      ],
      0.318,
      blue,
      10,
    );
    tube(base, 9.61, 3.13, v, 0.321, 4.02, blue, 20);
  }
  block(0.13, z, 18.19, 0.8, 1.53, 5.85);
  paving(9.14, z, 5.89, 7.63);
  for (const d of [-1, 0, 1]) {
    const unit = group(base, 9.41, 0, z + d * 2.3);
    tube(unit, 0, 1.98, 0, 1.028, 3.96, paint, 24);
    for (const h of [0.23, 2.93, 3.96])
      tube(unit, 0, h, 0, 1.091, 0.16, zinc, 24);
    tube(unit, 0, 4.19, 0, 0.48, 0.37, steel);
    block(9.41, z + d * 2.3, 2.04, 4.27, 2.05);
  }
  block(9.61, z, 0.66, 1.86, 1.51, 4.23);
  paving(7.03, 7.01, 8.9, 6.35);
  for (const s of sides) {
    const x = 7 + s * 1.89;
    cube(base, x, 0.237, 7, 3.17, 0.47, 3.27, finish("bunker"));
    if (s < 0) {
      place(base, "compressor", x, 0.47, 7, 2.31, 1.46, 1.67, Math.PI);
      block(x, 7, 3.17, 0.47, 3.27, 0, "concrete");
      block(x, 7, 2.31, 1.46, 1.67, 0.47);
    } else {
      const pump = group(base, x, 0, 7);
      cube(pump, 0, 1.21, 0, 2.81, 1.58, 2.38, finish("patina", 0x899490));
      cube(pump, 0, 2.04, 0, 2.96, 0.115, 2.49, steel);
      for (const k of sides) {
        sign(
          pump,
          "P  /  05",
          -0.51,
          1.5,
          k * 1.208,
          1.09,
          0.46,
          k > 0 ? 0 : Math.PI,
        );
        for (let i = 0; i < 7; i++)
          cube(
            pump,
            0.8,
            1.02 + i * 0.12,
            k * 1.21,
            0.84,
            0.061,
            0.096,
            steel,
            false,
          );
        tube(pump, k * 0.68, 2.36, 0.25, 0.147, 0.57, zinc);
        tube(pump, k * 0.68, 2.25, 0.25, 0.285, 0.098, blue);
      }
      tube(pump, 0, 2.61, 0.25, 0.146, 1.66, zinc).rotation.z = half;
      block(x, 7, 3.17, 0.47, 3.27, 0, "concrete");
      block(x, 7, 2.81, 1.68, 2.38, 0.47);
    }
  }
  cable(
    base,
    [
      [5.71, 0.99, 7.2],
      [6.2, 0.51, 7.19],
      [6.75, 0.089, 7.21],
      [7.15, 0.19, 7.28],
      [7.49, 1.06, 7.26],
    ],
    0.074,
    rubber,
  );
  kit.barrier(q.x + 6, q.z + 11.62, 6.3);
  kit.crate(q.x - 2.69, q.z + 10.59, 1.42, 3);
  kit.supply(q.x + 8.22, q.z + 2.22);
}

export function headworks(kit, cableSite, waterSite, turns) {
  cableStation(kit, cableSite);
  waterworks(kit, waterSite, turns);
}

// Tide control plant. The two service roads are short, reversible shortcuts.
// The causeway and the route under the bridge are always open.
import { box } from "./core.js?rev=20261226-r3";
import { span } from "./line-span.js?rev=20261226-r3";
import {
  createGate,
  GATE_WIDTH,
  GATE_DEPTH,
  GATE_RISE,
} from "./gates.js?rev=20261226-r3";
import {
  group,
  cube,
  tube,
  material,
  watchGlass,
  sign,
  finish,
  lamp,
  beam,
  place,
  sides,
  half,
  batchScenery,
} from "./scenery.js?rev=20261226-r3";
const T = window.THREE;
const steel = 0x31464d,
  rust = 0xc4532b,
  zinc = 0x9aa8a3,
  ochre = 0xf6ac35,
  voidColor = 0x101e21;
const navy = "#102934",
  ivory = "#f6e7c4";

function disc(root, x, y, z, r, d, color, n = 48) {
  const m = tube(root, x, y, z, r, d, color, n);
  m.rotation.x = half;
  return m;
}
function hoop(root, x, y, z, r, thick, color) {
  const m = new T.Mesh(new T.TorusGeometry(r, thick, 6, 64), material(color));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  root.add(m);
}
function rails(root, x, y, z, w) {
  const count = Math.ceil(w / 2);
  for (let i = 0; i <= count; i++)
    cube(
      root,
      x + w * (i / count - 0.5),
      y + 0.58,
      z,
      0.064,
      1.16,
      0.064,
      ochre,
      false,
    );
  for (const h of [0.48, 1.14])
    cube(root, x, y + h, z, w + 0.05, 0.068, 0.064, ochre, false);
}

// A swept, twisted impeller. Instances share one blade; both shafts share
// the mould but rotate at different speeds to keep their silhouettes apart.
function impeller() {
  const positions = [],
    indices = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10,
      r = 0.77 + 3.79 * t;
    const chord = 0.37 + 0.54 * Math.sin(t * 2.3) - 0.24 * t ** 7;
    for (const side of sides) {
      const a = 0.26 * t * t + (side * chord) / r;
      positions.push(
        Math.sin(a) * r,
        Math.cos(a) * r,
        side * (0.16 - 0.07 * t),
      );
    }
    if (i) {
      const j = i * 2;
      indices.push(j - 2, j - 1, j, j - 1, j + 1, j);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function fan(root, y, vane, side) {
  const frame = group(root, 0, y, side * 4.91, side < 0 ? Math.PI : 0);
  disc(frame, 0, 0, 0.03, 5.18, 0.18, steel, 64);
  disc(frame, 0, 0, 0.14, 4.76, 0.08, voidColor, 64);
  hoop(frame, 0, 0, 0.27, 4.88, 0.22, rust);
  hoop(frame, 0, 0, 0.42, 4.68, 0.062, zinc);
  const wheel = group(frame, 0, 0, 0.45);
  const rotor = group(wheel);
  for (let i = 0; i < 9; i++) {
    const blade = new T.Mesh(
      vane,
      material(i % 3 ? 0x96a7a0 : 0x718888, 0.38, 0.5),
    );
    blade.rotation.z = (i * 2 * Math.PI) / 9;
    blade.receiveShadow = true;
    rotor.add(blade);
  }
  batchScenery(rotor);
  wheel.userData.dynamic = true;
  wheel.userData.sweep = 5.35;
  for (const r of [2.5, 3.72]) hoop(frame, 0, 0, 0.65, r, 0.029, steel);
  for (let i = 0; i < 8; i++) {
    const rib = group(frame);
    rib.rotation.z = (i * Math.PI) / 4;
    cube(rib, 0, 2.8, 0.69, 0.116, 3.98, 0.12, steel);
    cube(rib, 0, 4.94, 0.48, 0.34, 0.43, 0.27, steel);
    disc(rib, 0, 4.94, 0.65, 0.072, 0.094, zinc, 8);
  }
  disc(frame, 0, 0, 0.5, 1.13, 0.71, steel, 32);
  disc(frame, 0, 0, 0.88, 0.88, 0.19, ochre, 32);
  disc(frame, 0, 0, 1, 0.54, 0.18, steel, 16);
  return wheel;
}

function tower({ root, solid }, dir, vane, rotors) {
  const x = dir * 14.25,
    y = 10.05;
  const wall = group(root, x);
  const block = finish("bunker", 0xe0dcc8, 5.8);
  const seam = finish("patina", 0x549197, 4.3);
  solid(x, 0, 13.05, 18.25, 11.26);
  cube(wall, 0, 9, 0, 12.84, 18, 9.85, block);
  cube(wall, 0, 17.13, 0, 13.04, 1.35, 10.1, seam);
  cube(wall, 0, 18.08, 0, 13.48, 0.34, 11.35, steel);
  cube(wall, 0, 2.2, 0, 13.05, 4.4, 11.26, block);
  cube(wall, 0, 3.78, 0, 13.09, 0.74, 11.3, seam);
  for (const s of sides) {
    const face = group(wall, 0, 0, 0, s < 0 ? Math.PI : 0);
    rotors.push({
      mesh: fan(wall, y, vane, s),
      speed: s * (dir < 0 ? 1.42 : -1.28),
    });
    for (const a of sides) {
      cube(face, a * 5.94, 10.12, 5.17, 0.84, 11.99, 0.84, block);
      tube(face, a * 5.89, 10.74, 5.67, 0.185, 13.05, rust);
      for (const h of [5.42, 11.36, 16.6])
        tube(face, a * 5.89, h, 5.67, 0.217, 0.18, steel);
      cube(face, 4.65 * a, 1.8, 5.69, 0.81, 3.61, 0.24, steel);
      cube(face, 4.65 * a, 1.93, 5.82, 0.62, 2.74, 0.05, rust);
      lamp(face, a * 6.05, 19.56, 5.36, 0xff5420, 1.5);
      lamp(face, a * 4.65, 3.92, 5.97, 0x85e2f1, 1.23);
      lamp(face, a * 3.65, 15.89, 5.95, 0x95efff, 1.62);
    }
    rails(face, 0, 18.25, 5.38, 12.9);
    cube(face, 0, 16.12, 5.28, 12.99, 0.26, 1.43, steel);
    rails(face, 0, 16.25, 5.95, 12.85);
    sign(
      face,
      dir < 0 ? "PUMP    01" : "PUMP    02",
      0,
      2,
      5.66,
      5.66,
      1.48,
      0,
      navy,
      ivory,
    );
    for (let i = 0; i < 6; i++)
      cube(face, 0, 0.3 + i * 0.124, 5.672, 5.61, 0.082, 0.085, steel, false);
    for (const a of sides) {
      cube(face, a * 5.82, 18.28, 2.65, 0.125, 1.58, 5.3, steel);
      tube(face, a * 4.36, 19.15, 2.18, 0.85, 2.2, steel);
      tube(face, a * 4.36, 20.17, 2.18, 0.88, 0.21, rust);
      tube(face, a * 4.36, 20.34, 2.18, 0.72, 0.22, voidColor);
    }
    // Steel intake ribs on the workshop side of the central drive.
    const side = group(wall, s * 6.47, 0, 0, s * half);
    for (let i = -3; i <= 3; i++) {
      cube(side, i * 1.34, 2.01, 0.075, 0.98, 3.7, 0.09, steel);
      for (let j = 0; j < 7; j++)
        cube(
          side,
          i * 1.34,
          0.62 + 0.41 * j,
          0.154,
          0.89,
          0.108,
          0.093,
          zinc,
          false,
        );
    }
  }
  return { x, y, z: 0 };
}

function bridge({ root, solid }) {
  solid(0, 0, 15.52, 0.62, 6.6, "metal", 7.2);
  solid(0, 0, 15.5, 2.85, 4.52, "metal", 7.82);
  cube(root, 0, 7.5, 0, 15.56, 0.6, 6.64, steel);
  for (const s of sides) {
    const b = group(root, 0, 0, 0, s > 0 ? 0 : Math.PI);
    cube(b, 0, 7.6, 3.37, 15.6, 0.43, 0.24, rust);
    cube(b, 0, 10.62, 2.24, 15.61, 0.31, 0.25, rust);
    rails(b, 0, 7.88, 3.42, 15.35);
    for (let i = 0; i < 6; i++)
      beam(
        b,
        [-7.8 + 2.6 * i, 7.82 + (i % 2) * 2.8, 2.21],
        [-5.2 + 2.6 * i, 10.62 - (i % 2) * 2.8, 2.21],
        0.221,
        rust,
        true,
      );
    beam(b, [-7.84, 8.87, 0.91], [7.84, 8.87, 0.91], 0.74, 0x529398);
    for (let i = -3; i <= 3; i++) {
      disc(b, i * 2.3, 7.46, 3.49, 0.082, 0.125, zinc, 8);
      tube(b, i * 2.36, 8.87, 0.91, 0.794, 0.19, steel).rotation.z = half;
    }
    cube(b, 0, 9.35, 3.58, 7.74, 1.66, 0.28, steel);
    sign(b, "FLOODGATE", 0, 9.36, 3.73, 7.51, 1.52, 0, navy);
    for (const d of sides) {
      cube(b, d * 4.7, 7.17, 2.63, 1.6, 0.13, 0.37, 0xffefc9);
      lamp(b, d * 4.7, 7.115, 2.63, 0xffecbb, 1.42);
    }
    span(
      b,
      [
        [-8, 13.8, 1.82],
        [0, 11.8, 2.58],
        [8, 14.1, 1.84],
      ],
      0.041,
    );
    span(
      b,
      [
        [-8, 13.8, 1.86],
        [-0.6, 11.2, 2.63],
        [8, 14.1, 2.18],
      ],
      0.028,
    );
  }
}

function shutter({ root, solid, pads }, dir, draws) {
  const x = dir * 26;
  const gate = createGate(
    x,
    solid(x, 0, GATE_WIDTH, GATE_RISE, GATE_DEPTH, "metal"),
    dir > 0,
  );
  const frame = group(root, x),
    moving = group(frame),
    door = group(moving);
  const face = finish("oxide", 0x629da1, 3.95);
  const hazard = "#ffb83f";
  const light = new T.MeshBasicMaterial({ toneMapped: false });
  const lintel = finish("bunker", 0xd9d6c6, 4.7);
  solid(x, 0, GATE_WIDTH, 5.43, 3.06, "concrete", GATE_RISE);
  cube(frame, 0, 7.93, 0, 9.46, 5.43, 3.06, lintel);
  cube(frame, 0, 10.64, 0, 10.04, 0.29, 3.88, steel);
  cube(door, 0, 2.6, 0, 8.37, 5.18, 0.5, face);
  for (const s of sides) {
    solid(x + 4.73 * s, 0, 1.06, 10.58, 3.11, "concrete");
    cube(frame, 4.73 * s, 5.29, 0, 1.06, 10.58, 3.11, lintel);
    const f = group(frame, 0, 0, 0, s < 0 ? Math.PI : 0);
    const panel = group(door, 0, 0, 0, s < 0 ? Math.PI : 0);
    for (let i = 0; i < 9; i++)
      cube(panel, 0, 0.27 + 0.571 * i, 0.281, 8.38, 0.09, 0.064, steel);
    cube(panel, 0, 0.125, 0.283, 8.42, 0.25, 0.114, voidColor);
    for (const a of sides) {
      const xx = 4.74 * a;
      cube(panel, a * 2.92, 2.6, 0.306, 0.159, 5.16, 0.073, steel);
      sign(panel, "///", a * 2.061, 0.532, 0.355, 4.12, 0.54, 0, navy, hazard);
      cube(f, xx, 3.9, 1.62, 0.93, 7.8, 0.22, rust);
      cube(f, xx, 1.54, 1.84, 0.835, 1.22, 0.29, steel);
      cube(f, xx, 1.48, 2.012, 0.73, 0.78, 0.092, ochre);
      sign(f, "E", xx, 1.488, 2.07, 0.42, 0.48, 0, "#efb635", navy);
      cube(f, xx, 2, 2.023, 0.65, 0.142, 0.092, light, false);
      sign(f, "CONTROL", xx, 2.41, 1.75, 0.92, 0.28, 0, navy);
      cube(f, xx, 4.76, 1.797, 0.45, 1.79, 0.148, light, false);
      lamp(f, xx, 10.95, 1.58, 0xff5b1a, 1.21);
    }
    sign(panel, gate.code, 0, 2.75, 0.36, 1.92, 2.18, 0, navy);
    sign(f, "GATE   /   " + gate.code, 0, 6.88, 1.558, 5.12, 1.26, 0, navy);
    cube(f, 0, 5.52, 1.563, 8.4, 0.42, 0.21, steel);
    for (let i = -2; i <= 2; i++)
      cube(f, i * 1.4, 5.54, 1.704, 0.99, 0.19, 0.12, light, false);
    rails(f, 0, 10.78, 1.69, 10.4);
    cube(f, 0, 9.15, 1.55, 7.7, 1.25, 0.24, steel);
    for (let i = 0; i < 5; i++)
      cube(f, 0, 8.66 + i * 0.239, 1.73, 7.57, 0.084, 0.12, zinc, false);
    for (const lane of sides) {
      cube(f, lane * 3.65, 0.04, 5.51, 0.095, 0.01, 11.02, ochre, false);
      for (let j = 0; j < 3; j++)
        cube(
          f,
          lane * 0.68,
          0.039,
          3.25 + 1.42 * j,
          1.66,
          0.01,
          0.23,
          ochre,
          false,
        ).rotation.y = -lane * 0.6;
    }
  }
  pads.push(box(x, 0, 8.6, 0.032, 22, 0, { surface: "metal" }));
  cube(
    frame,
    0,
    0.01,
    0,
    8.6,
    0.044,
    22,
    finish("patina", 0x7c8b84, 5.9),
    false,
  );
  batchScenery(door);
  moving.userData.dynamic = true;
  moving.userData.sweep = Math.hypot(GATE_WIDTH / 2, GATE_RISE * 2) + 0.5;
  const update = (time) => {
    moving.position.y = gate.lift;
    light.color.setHex(
      gate.moving
        ? Math.sin(18 * time) > 0
          ? 0xffbd3b
          : 0x6c2b04
        : gate.open
          ? 0x43ffd1
          : 0xff3814,
    );
  };
  update(0);
  draws.push(update);
  return gate;
}

// The eastern abutment has a wide apron, the west abutment a footpath
// between the control room and the pump house. Both lead round a shut gate.
function abutment({ root, solid }, dir) {
  const w = dir < 0 ? 5.83 : 12.15,
    x = dir * (31.25 + w / 2);
  const p = group(root, x);
  solid(x, 0, w, 8.07, 7.65);
  cube(p, 0, 3.99, 0, w, 7.98, 7.65, finish("bunker", 0xd7d6c6, 4.52));
  cube(p, 0, 7.96, 0, w + 0.53, 0.26, 8.12, steel);
  cube(p, 0, 3.24, 0, w + 0.08, 0.91, 7.7, finish("patina", 0x4d868c, 5));
  for (const s of sides) {
    const f = group(p, 0, 0, 0, s < 0 ? Math.PI : 0);
    rails(f, 0, 8.09, 3.83, w);
    for (let i = 0; i < w - 1; i += 1.2) {
      const x = i - w / 2 + 0.91;
      cube(f, x, 5.77, 3.87, 1.14, 1.86, 0.18, watchGlass(0x283c46));
      cube(f, x, 5.43, 3.974, 1.14, 0.052, 0.092, zinc, false);
    }
    for (const a of sides) {
      tube(f, a * (w / 2 - 0.563), 2.19, 4.12, 0.21, 4.4, steel);
      for (const h of [0.31, 1.25, 4.04])
        tube(f, a * (w / 2 - 0.563), h, 4.12, 0.236, 0.18, ochre);
    }
    sign(f, "POWER    /   AF", 0, 3.24, 3.88, 3.36, 0.73, 0, navy);
    lamp(f, -w / 2 + 0.1, 8.24, 3.74, 0xffb452, 0.95);
    // Land on the existing two handrails, including the wider east apron.
    const reach = (dir * 26 - x) * s;
    span(
      f,
      [
        [0, 9.23, 3.83],
        [reach * 0.5, 9.38, 2.95],
        [reach, 11.92, 1.69],
      ],
      0.035,
    );
  }
}

function pressureLine({ root, solid }, x, z, angle) {
  const p = group(root, x, 0, z, angle);
  const along = angle === half;
  const red = finish("oxide", 0xf2864c, 3.6);
  solid(x, z, along ? 2.38 : 9.62, 1.54, along ? 9.62 : 2.38, "metal");
  for (const s of sides) {
    const at = s * 0.62;
    beam(p, [-4.28, 0.96, at], [4.28, 0.96, at], 0.551, red);
    for (let i = -2; i <= 2; i++)
      tube(p, i * 2.1, 0.96, at, 0.601, 0.162, steel, 18).rotation.z = half;
    tube(p, 4.21 * s, 0.52, at, 0.56, 1.09, steel);
    tube(p, 4.21 * s, 0.96, at, 0.55, 1.19, steel).rotation.z = half;
    cube(p, s * 2.72, 0.246, 0, 0.96, 0.49, 2.37, finish("slab", 0xddd2bd));
    tube(p, s * 1.08, 1.51, at, 0.21, 0.4, steel);
    tube(p, s * 1.08, 1.72, at, 0.28, 0.12, ochre);
  }
}

export function floodgate(kit) {
  const {
    root,
    building,
    solid,
    container,
    barrier,
    crate,
    barrel,
    supply,
    workshop,
    revetment,
  } = kit;
  const rotors = [],
    draws = [],
    vane = impeller();
  bridge(kit);
  const vents = sides.map((dir) => tower(kit, dir, vane, rotors));
  const gates = sides.map((dir) => shutter(kit, dir, draws));
  for (const dir of sides) abutment(kit, dir);
  building(-46, 8, 11, 15, "GRID CONTROL");
  building(47, -43, 22, 23, "PUMP SERVICE", true);
  for (const [x, z, d, color] of [
    [-35, 45, 13, 0xc0794b],
    [16, 37, 10, 0x52818a],
    [-45, -38, 14, 0x478687],
    [20, -51, 12, 0xb15636],
    [55, 11, 10, 0xb97945],
    [-23, -72, 11, 0xa45934],
    [-16, -33, 9, 0xa74d34],
    [31, 65, 10, 0x497875],
    [61, -23, 13, 0x62877b],
    [-30, 68, 12, 0x3f6e7b],
    [29, -72, 11, 0x4c8889],
  ])
    container(x, z, d, color);
  for (const [x, z, a] of [
    [-15.5, 22.6, 0],
    [-38.5, 26, half],
    [17.2, 15, half],
    [19.4, -23, 0],
    [32.7, -18.3, half],
    [-32, -26, 0],
    [-9, 40, half],
    [55, 46, 0],
    [-13, -56, 0],
    [13.5, -36, half],
    [-47, 42, 0],
    [52, -18, 0],
  ])
    pressureLine(kit, x, z, a);
  for (const [x, z, w, along] of [
    [-8.6, 14, 4],
    [-11.5, -19, 5, true],
    [12, 26, 7],
    [8.2, -28, 5, true],
    [-29, 32, 7],
    [-34, 14, 5],
    [-9.5, 51, 5],
    [12, 49, 7],
    [-14.5, 62, 4],
    [-29, -46, 8],
    [37, -23, 6, true],
    [27, -33, 5],
    [31, 11, 5],
    [13, -58, 6],
    [-54, 23, 6, true],
    [-52, -18, 5],
    [52, 2, 5, true],
    [-24, 55, 5, true],
    [58, 27, 5],
    [-9, -43, 5],
    [7.7, 7.6, 3.4],
    [57, -64, 8],
  ])
    barrier(x, z, w, along);
  for (const [x, z, along] of [
    [-20, 33, true],
    [20, -30, true],
    [17, -7.8],
    [12, -18],
    [-14, 12],
    [-29, -19],
    [-27, 17, true],
    [27, -43],
    [42, 53],
    [38, -7.2],
    [-41, -21, true],
  ])
    revetment(x, z, along);
  for (const [x, z, h = 2] of [
    [-21, 13, 3],
    [10.4, 19],
    [20, 7.7, 4],
    [-40, 19],
    [38, -48],
    [41, -48, 4],
    [-11, -24],
    [24, -21, 3],
    [-30, -33, 4],
    [13.2, -44],
    [22, 44, 3],
    [-17, 52],
    [36, 8],
    [52, -26],
    [-31, 57],
    [12, 33],
    [-21, -18],
    [-12, 30, 3],
    [-39, -20],
  ]) {
    crate(x, z, 1.46, h);
    crate(x + 1.53, z + 0.3, 1.48, 2);
  }
  for (const [x, z] of [
    [-17, 18],
    [20, -18],
    [-32, 34],
    [-41, -30],
    [14, -9],
    [34, -28],
    [47, 5],
  ])
    barrel(x, z);
  for (const [x, z] of [
    [-9, 59],
    [-34, 27],
    [10, 6.95],
    [41, -25],
    [-10, -50],
  ])
    supply(x, z);
  for (const [x, z, a] of [
    [-49, 17, 0],
    [54, -21, 0],
    [21, 23, half],
    [-41, 34, 0],
    [-21.55, -43, half],
    [19, -62, Math.PI],
  ])
    workshop(x, z, a);
  for (const [x, z] of [
    [-36, -5.6],
    [18.9, 47],
    [-32.5, 17],
    [39, -47],
    [21.9, -29],
  ]) {
    solid(x, z, 0.96, 1.61, 2.32, "metal");
    place(root, "compressor", x, 0, z, 0.96, 1.61, 2.32);
  }
  return {
    vents,
    gates,
    covered: box(0, 0, 15.56, 7.2, 6.64),
    update(time) {
      for (const { mesh, speed } of rotors) mesh.rotation.z = time * speed;
      for (const draw of draws) draw(time);
    },
  };
}

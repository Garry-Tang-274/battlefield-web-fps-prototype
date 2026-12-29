import {
  beam,
  cable,
  cube,
  finish,
  group,
  half,
  lamp,
  material,
  sides,
  tube,
  watchGlass,
} from "./scenery.js?rev=20261229-r4";
import {
  dialMaterial,
  shutter,
  planterLeaves,
} from "./bellmarket-glaze.js?rev=20261229-r4";
import { pierOffset } from "./bellmarket-tower.js?rev=20261229-r4";
export { towerParts } from "./bellmarket-tower.js?rev=20261229-r4";

const T = window.THREE;
const chalk = 0xe6d4aa,
  stone = 0xb7aa8d,
  iron = 0x273b39,
  brass = 0xd89b43;
const plaster = (color) => finish("patina", color, 5.4);
const tileRed = 0xba5941;
export const facadeColors = [
  0xffd481, 0x54ada6, 0xe58461, 0xe3b57e, 0x9ecbc2, 0xeda24e, 0xf3caac,
  0x6a9097, 0xca7962, 0xf6e7bd,
];
const lacquer = [0x176359, 0x236275, 0x336564, 0x844133, 0x415768];
let leafCard, arch;

// Each elevation faces local +Z. The narrow ledge is too shallow to stand
// on; keeping the rails and sun screens outside the pillars leaves the
// ground-floor routes entirely to the arcade below.
function balcony(front, x, y, span) {
  const rail = group(front, x, y, 0);
  cube(rail, 0, 0, 0.285, span, 0.16, 0.61, stone);
  cube(rail, 0, 0.1, 0.563, span, 0.068, 0.09, chalk);
  const bays = Math.round(span / 1.22),
    gap = (span - 0.1) / bays;
  for (const h of [0.3, 0.98, 1.095])
    cube(rail, 0, h, 0.532, span, 0.044, 0.056, iron, false);
  for (let n = 0; n <= bays; n++) {
    const a = (n - bays / 2) * gap;
    cube(rail, a, 0.592, 0.532, 0.05, 1.04, 0.052, iron, false);
    if (n) {
      beam(rail, [a - gap, 0.31, 0.53], [a, 0.98, 0.53], 0.035, iron, true);
      beam(rail, [a - gap, 0.98, 0.53], [a, 0.31, 0.53], 0.035, iron, true);
    }
  }
  for (const s of sides) {
    const end = s * (span / 2 - 0.05);
    cube(rail, end, 1.095, 0.265, 0.052, 0.045, 0.53, iron, false);
    beam(rail, [end, 0.31, 0.52], [end, 0.98, 0.01], 0.04, iron, true);
    beam(rail, [end, -0.262, 0], [end, -0.045, 0.51], 0.1, iron, true);
  }
}

function fanlight(face, x, y, z, r, h, color) {
  arch ??= new T.CircleGeometry(1, 12, 0, Math.PI);
  const fan = new T.Mesh(arch, material(color));
  face.add(fan);
  fan.position.set(x, y, z);
  fan.scale.set(r, h, 1);
  fan.receiveShadow = true;
}

function casement(elevation, x, y, tint, style, onDeck, arched, garden) {
  const h = (onDeck ? 2.36 : 1.96) - (arched ? 0.26 : 0);
  const top = y + (arched ? 2.51 : 2.77),
    mid = top - h / 2;
  const dark = style % 7 === 0;
  const tilt = dark ? 0 : 0.08 + (style % 5) * 0.103;
  cube(elevation, x, mid, 0.067, 1.51, h + 0.21, 0.168, chalk);
  if (arched) {
    for (const [r, c, z] of [
      [0.766, chalk, 0.135],
      [0.623, iron, 0.149],
    ])
      fanlight(elevation, x, top + 0.1, z, r, r * 0.838, c);
    cube(elevation, x, top + 0.122, 0.083, 1.71, 0.112, 0.233, stone);
  }
  if (!dark) {
    cube(elevation, x, mid, 0.156, 1.25, h, 0.063, watchGlass(0x233738), false);
    cube(elevation, x, mid, 0.193, 0.055, h, 0.057, iron, false);
    cube(elevation, x, top - 0.48, 0.199, 1.28, 0.055, 0.045, iron, false);
  }
  for (const side of sides) {
    const dx = dark ? 0.312 : 0.65 + 0.31 * Math.cos(tilt);
    const dz = 0.194 + 0.31 * Math.sin(tilt);
    cube(
      elevation,
      x + side * dx,
      mid,
      dz,
      0.62,
      h,
      0.079,
      shutter(tint),
    ).rotation.y = -side * tilt;
  }
  cube(elevation, x, top - h - 0.085, 0.152, 1.82, 0.134, 0.342, stone);
  if (!arched && style % 3 === 1) {
    cube(elevation, x, top + 0.18, 0.144, 1.94, 0.137, 0.37, chalk);
    cube(elevation, x, top + 0.27, 0.144, 2.1, 0.052, 0.4, tint);
  }
  if (!onDeck && garden) {
    cube(elevation, x, y + 0.849, 0.296, 1.51, 0.265, 0.298, tileRed);
    cube(elevation, x, y + 0.932, 0.319, 1.547, 0.061, 0.312, stone);
    leafCard ??= new T.PlaneGeometry();
    for (const [dz, angle] of [
      [0.538, 0.151],
      [0.372, -0.675],
    ]) {
      const vine = new T.Mesh(leafCard, planterLeaves());
      vine.scale.set(1.85, angle < 0 ? 0.461 : 0.832, 1);
      vine.position.set(x, angle < 0 ? y + 1.074 : y + 0.893, dz);
      vine.rotation.x = angle;
      vine.receiveShadow = true;
      elevation.add(vine);
    }
  }
}

// A few personal details break up long facades. Use the existing static
// batches for the hanging linen and cables so no per-house work runs live.
function washLine(front, y, seed, run) {
  const t = group(front, 0, y, 0.535);
  for (const side of sides)
    cube(t, side * run, 0, -0.244, 0.046, 0.066, 0.61, iron);
  cable(
    t,
    [
      [-run, 0, 0],
      [0, -0.19, 0],
      [run, 0, 0],
    ],
    0.014,
    iron,
    8,
  );
  const colors = [0xefdabb, 0x306173, 0xb74332, 0xf9e7bb];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * Math.min(1.39, run * 0.371),
      h = 0.74 + ((i + seed) % 3) * 0.242,
      shade = colors[(i + seed) % 4];
    const sheet = group(t, x, -0.182 + 0.19 * (x / run) ** 2, 0);
    sheet.rotation.z = (0.38 * x) / (run * run);
    sheet.rotation.x = -0.052;
    cube(sheet, 0, -h / 2, 0, i % 2 ? 0.63 : 0.96, h, 0.032, shade);
    cube(
      sheet,
      0,
      -0.103,
      0.037,
      i % 2 ? 0.63 : 0.96,
      0.208,
      0.03,
      shade,
      false,
    );
    for (const s of sides)
      cube(
        sheet,
        s * (i % 2 ? 0.206 : 0.374),
        0,
        0.028,
        0.04,
        0.115,
        0.055,
        stone,
        false,
      );
  }
}

function parapet(root, w, d, h, variant) {
  cube(root, 0, h - 0.144, 0, w + 0.44, 0.17, d + 0.44, chalk);
  cube(root, 0, h, 0, w + 0.78, 0.135, d + 0.78, plaster(stone));
  for (const side of sides) {
    for (const [y, size, c] of [
      [0.287, 0.45, plaster(chalk)],
      [0.557, 0.1, variant % 2 ? tileRed : stone],
    ]) {
      cube(root, side * (w / 2 - 0.11), h + y, 0, 0.25, size, d - 0.4, c);
      cube(root, 0, h + y, side * (d / 2 - 0.11), w + 0.06, size, 0.25, c);
    }
  }
  // Low plant plinths and vented roof lanterns are visible from a gunship.
  if (variant % 4 === 1) {
    for (const s of variant === 1 ? [0] : sides) {
      const skylight = group(root, s * w * 0.216, h + 0.08, 0);
      cube(skylight, 0, 0.16, 0, 2.48, 0.35, d * 0.568, stone);
      for (const t of sides)
        cube(
          skylight,
          t * 0.61,
          0.51,
          0,
          1.34,
          0.09,
          d * 0.58,
          watchGlass(0x233738),
        ).rotation.z = -0.32 * t;
      for (let i = -2; i <= 2; i++)
        for (const t of sides)
          cube(
            skylight,
            t * 0.61,
            0.57,
            d * 0.142 * i,
            1.345,
            0.063,
            0.096,
            iron,
          ).rotation.z = -0.32 * t;
    }
  } else if (variant % 4 === 3) {
    // Shallow double-pitched roofs visible behind the outer coping.
    for (const s of sides) {
      cube(
        root,
        (s * (w - 0.72)) / 4,
        h + 0.628,
        0,
        (w - 0.72) / 2 + 0.058,
        0.196,
        d - 0.72,
        finish("oxide", variant === 7 ? 0x83968b : 0xd17c53, 3.4),
      ).rotation.z = -s * Math.atan2(1.023, (w - 0.72) / 2);
      for (let i = -2; i <= 2; i++)
        beam(
          root,
          [0, h + 1.248, d * 0.159 * i],
          [s * (w / 2 - 0.388), h + 0.232, d * 0.159 * i],
          0.063,
          iron,
          true,
        );
    }
    cube(root, 0, h + 1.187, 0, 0.226, 0.147, d - 0.62, plaster(iron));
  } else {
    const offset = variant % 4 === 2 ? -1 : 1;
    const unit = group(root, offset * w * 0.29, h, d * 0.214);
    cube(unit, 0, 0.343, 0, 2.3, 0.637, 1.9, plaster(stone));
    tube(unit, 0, 0.96, 0, 0.861, 0.56, 0x526865);
    tube(unit, 0, 1.225, 0, 0.764, 0.034, iron);
    for (let i = -3; i < 4; i++)
      cube(
        unit,
        0,
        1.247,
        i * 0.18,
        2 * Math.sqrt(0.674 - (i * 0.18) ** 2),
        0.035,
        0.047,
        stone,
        false,
      );
    cube(
      root,
      -offset * w * 0.176,
      h + 0.182,
      -d * 0.193,
      2.26,
      0.274,
      2.38,
      stone,
    );
    cube(
      root,
      -offset * w * 0.176,
      h + 0.366,
      -d * 0.193,
      2.46,
      0.165,
      2.54,
      plaster(0x537069),
    );
  }
}

export function upperStoreys(parent, w, d, floors, variant) {
  const root = group(parent, 0, 4.2);
  const h = 3.6 * floors;
  const color = facadeColors[variant % facadeColors.length];
  const tint = lacquer[variant % lacquer.length];
  cube(root, 0, h / 2, 0, w, h, d, plaster(color));
  cube(root, 0, 0.113, 0, w + 0.61, 0.219, d + 0.61, plaster(chalk));
  for (let j = 1; j < floors; j++)
    cube(root, 0, 3.6 * j, 0, w + 0.29, 0.17, d + 0.29, stone);
  for (let i = 0; i < 4; i++) {
    const span = i % 2 ? d : w;
    const face = group(root, 0, 0, 0, i * half);
    const front = group(face, 0, 0, (i % 2 ? w : d) / 2);
    const bays = Math.max(2, Math.floor((span - 0.46) / 3.1));
    const pitch = (span - 0.72) / bays;
    const seed = 13 * variant + 5 * i;
    const laundry = seed % 9 === 0;
    for (let f = 0; f < floors; f++) {
      const deck = (seed + f) % 4 === 1;
      const balconyCount = (bays % 2) + 2;
      for (let j = 0; j < bays; j++) {
        const a = j - (bays - 1) / 2;
        casement(
          front,
          a * pitch,
          f * 3.6,
          tint,
          seed + 11 * f + 3 * j,
          deck && Math.abs(a) < balconyCount / 2,
          f === floors - 1 && variant % 3 === 0,
          !laundry && (seed + 3 * f + j) % 6 === 2,
        );
      }
      if (deck)
        balcony(front, 0, f * 3.6 + 0.312, (balconyCount - 1) * pitch + 1.87);
    }
    if (laundry) washLine(front, h - 0.903, seed, pitch * (bays % 2 ? 1.5 : 1));
    if (variant % 3 === 1) {
      cube(
        front,
        0,
        h + 0.745,
        -0.1,
        span * 0.44,
        0.402,
        0.273,
        plaster(chalk),
      );
      cube(
        front,
        0,
        h + 0.988,
        -0.1,
        span * 0.212,
        0.455,
        0.29,
        plaster(color),
      );
      cube(front, 0, h + 1.229, -0.1, span * 0.241, 0.115, 0.353, stone);
    }
    for (const side of sides)
      cube(
        front,
        side * (span / 2 - 0.164),
        h / 2,
        0.037,
        0.312,
        h,
        0.135,
        plaster(chalk),
      );
    if ((variant + i) % 2 === 0) {
      const x = span / 2 - 0.387;
      cube(front, x, h / 2, 0.114, 0.141, h, 0.129, 0x4b655e);
      for (let f = 0; f < floors; f++)
        cube(front, x, 3.6 * f + 0.96, 0.114, 0.174, 0.093, 0.163, iron);
    }
  }
  parapet(root, w, d, h, variant);
}

function disk(face, h, z, r, thick, color) {
  const circle = tube(
    face,
    0,
    h,
    z,
    r,
    thick,
    color,
    r > 2 ? 48 : r > 1 ? 32 : 14,
  );
  circle.rotation.x = half;
  return circle;
}

function gate(face) {
  disk(face, 3.27, 3.288, 1.734, 0.384, chalk);
  disk(face, 3.27, 3.419, 1.421, 0.188, iron);
  fanlight(face, 0, 3.27, 3.523, 1.294, 1.294, watchGlass(0x233738));
  for (let i = 1; i < 8; i++) {
    const a = (Math.PI * i) / 8;
    beam(
      face,
      [0, 3.27, 3.54],
      [1.32 * Math.cos(a), 3.27 + 1.32 * Math.sin(a), 3.54],
      0.052,
      brass,
      true,
    );
  }
  cube(face, 0, 1.64, 3.399, 2.87, 3.28, 0.259, iron);
  cube(face, 0, 3.27, 3.446, 3.47, 0.162, 0.242, chalk);
  cube(face, 0, 4.824, 3.42, 0.392, 0.568, 0.259, stone);
  for (const s of sides) {
    cube(face, s * 1.586, 1.621, 3.35, 0.35, 3.242, 0.322, plaster(chalk));
    const door = group(face, s * 0.705, 0, 3.53);
    cube(door, 0, 1.631, 0, 1.348, 3.201, 0.046, plaster(0x22473f));
    for (const [y, h] of [
      [0.729, 0.888],
      [2.156, 1.544],
    ]) {
      cube(door, 0, y, 0.023, 1.048, h, 0.047, stone);
      cube(door, 0, y, 0.04, 0.97, h - 0.097, 0.046, plaster(0x305749));
    }
    tube(door, -s * 0.562, 1.267, 0.03, 0.029, 0.536, brass);
    const lantern = group(face, s * 2.154, 3.42, 3.47);
    cube(lantern, 0, 0, -0.075, 0.265, 0.632, 0.256, iron);
    lamp(lantern, 0, 0, 0.064, 0xffcf7c, 0.86);
  }
}

function belfry(parent) {
  for (const x of sides)
    for (const z of sides) {
      const pier = group(parent, x * pierOffset, 21.32, z * pierOffset);
      cube(pier, 0, 2.095, 0, 0.728, 4.19, 0.728, plaster(chalk));
      for (const h of [0.237, 3.963])
        cube(pier, 0, h, 0, 1.001, 0.486, 1.001, plaster(stone));
    }
  const profile = [
    [0.016, 2.23],
    [0.34, 2.13],
    [0.654, 0.77],
    [0.957, 0],
    [1.181, 0],
    [1.185, 0.128],
    [1.041, 0.239],
    [0.853, 0.55],
    [0.679, 2.117],
    [0.598, 2.31],
    [0.426, 2.451],
    [0.016, 2.462],
  ];
  const bell = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([x, y]) => new T.Vector2(x, y)),
      24,
    ),
    material(0x9e6936, 0.61, 0.29),
  );
  bell.castShadow = bell.receiveShadow = true;
  bell.position.y = 22.15;
  parent.add(bell);
  tube(parent, 0, 24.89, 0, 0.16, 1.463, iron);
  tube(parent, 0, 22.382, 0, 0.106, 1.093, iron);
  tube(parent, 0, 21.887, 0, 0.224, 0.352, brass, 16);
  for (const [r, y] of [
    [1.176, 22.24],
    [0.872, 22.734],
    [0.683, 24.258],
  ]) {
    const moulding = new T.Mesh(
      new T.CylinderGeometry(r, r, 0.078, 24, 1, true),
      material(brass),
    );
    moulding.position.y = y;
    moulding.receiveShadow = true;
    parent.add(moulding);
  }
}

function crown(parent) {
  const cap = (y, bottom, top, h, c) => {
    const shape = new T.CylinderGeometry(
      top / Math.SQRT2,
      bottom / Math.SQRT2,
      h,
      4,
    );
    const mesh = new T.Mesh(shape, material(c));
    mesh.position.y = y + h / 2;
    mesh.rotation.y = Math.PI / 4;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  };
  const copper = 0x376b60;
  cube(parent, 0, 25.697, 0, 6.19, 0.38, 6.19, plaster(chalk));
  cap(25.88, 6.54, 4.093, 0.685, copper);
  cap(26.55, 4.132, 1.404, 2.063, 0x51857a);
  for (const s of sides)
    for (const t of sides) {
      beam(
        parent,
        [s * 3.199, 25.917, t * 3.199],
        [s * 2.064, 26.564, t * 2.064],
        0.109,
        brass,
        true,
      );
      beam(
        parent,
        [s * 2.064, 26.564, t * 2.064],
        [s * 0.67, 28.649, t * 0.67],
        0.093,
        brass,
        true,
      );
    }
  cube(parent, 0, 28.697, 0, 1.496, 0.184, 1.496, iron);
  tube(parent, 0, 28.876, 0, 0.48, 0.18, brass);
  tube(parent, 0, 29.839, 0, 0.068, 1.974, iron);
  cap(28.92, 0.733, 0.14, 0.916, brass);
  lamp(parent, 0, 30.838, 0, 0xff4225, 0.907);
}

export function bellTower(parent) {
  const wall = plaster(0xffc473),
    trim = plaster(chalk);
  cube(parent, 0, 3.24, 0, 6.57, 6.48, 6.57, wall);
  cube(parent, 0, 10.667, 0, 5.081, 8.047, 5.081, wall);
  cube(parent, 0, 17.48, 0, 5.592, 5.89, 5.592, plaster(0xcf5d43));
  for (const [y, w, h, c] of [
    [0.241, 6.985, 0.482, plaster(stone)],
    [0.53, 6.954, 0.106, trim],
    [5.67, 6.813, 0.228, trim],
    [6.15, 6.963, 0.375, trim],
    [6.527, 7.2, 0.429, plaster(stone)],
    [6.808, 6.418, 0.175, trim],
    [7.46, 5.769, 0.178, trim],
    [13.854, 5.628, 0.176, trim],
    [14.281, 5.739, 0.508, plaster(stone)],
    [14.81, 6.18, 0.566, trim],
    [20.125, 5.856, 0.176, trim],
    [20.506, 6.293, 0.303, plaster(stone)],
    [20.804, 6.75, 0.331, trim],
    [21.139, 6.437, 0.381, plaster(stone)],
  ])
    cube(parent, 0, y, 0, w, h, w, c);
  for (const s of sides)
    for (const t of sides) {
      for (let j = 0; j < 11; j++)
        cube(
          parent,
          s * 3.061,
          0.26 + j * 0.54,
          t * 3.061,
          j % 2 ? 0.697 : 0.936,
          0.502,
          j % 2 ? 0.936 : 0.697,
          trim,
        );
      cube(parent, s * 2.448, 10.502, t * 2.448, 0.645, 7.922, 0.645, trim);
      cube(parent, s * 2.664, 17.64, t * 2.664, 0.602, 5.578, 0.602, trim);
    }
  const clock = dialMaterial(),
    dial = new T.CircleGeometry(2.052, 64);
  for (let i = 0; i < 4; i++) {
    const face = group(parent, 0, 0, 0, i * half);
    gate(face);
    for (const x of [-1.246, 0, 1.246]) {
      const bay = group(face, x, 0, 0);
      disk(bay, 12.465, 2.57, 0.592, 0.24, chalk);
      disk(bay, 12.465, 2.646, 0.453, 0.104, iron);
      cube(bay, 0, 10.524, 2.577, 1.17, 3.933, 0.225, trim);
      cube(bay, 0, 10.524, 2.659, 0.916, 3.933, 0.111, shutter(0x27564c));
      cube(bay, 0, 8.587, 2.612, 1.21, 0.176, 0.416, stone);
    }
    disk(face, 17.556, 2.781, 2.37, 0.274, iron);
    disk(face, 17.556, 2.92, 2.239, 0.142, brass);
    disk(face, 17.556, 2.989, 2.126, 0.102, iron);
    const dialFace = new T.Mesh(dial, clock);
    dialFace.position.set(0, 17.556, 3.056);
    dialFace.receiveShadow = true;
    face.add(dialFace);
    for (const s of sides)
      beam(
        face,
        [s * 2.21, 24.146, 2.29],
        [s * 1.133, 25.525, 2.29],
        0.279,
        iron,
        true,
      );
  }
  belfry(parent);
  crown(parent);
}

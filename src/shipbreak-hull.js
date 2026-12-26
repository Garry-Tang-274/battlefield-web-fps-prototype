// MV Talus — the branch road passes between the two severed sections,
// the old east-west causeway through the stripped machinery deck.
import { rng, box } from "./core.js?rev=20261226-r2";
import { stencilMap } from "./art.js?rev=20261226-r2";
import {
  group,
  cube,
  tube,
  sign,
  lamp,
  beam,
  cable,
  half,
  sides,
  finish,
  watchGlass,
} from "./scenery.js?rev=20261226-r2";
import {
  deckFloor,
  halves,
  hullStructure,
  keelZ,
  sideOffset,
} from "./shipbreak-frames.js?rev=20261226-r2";

const T = window.THREE;
const tar = 0x233034,
  zinc = 0xaeb5a1,
  red = 0xb14729,
  brass = 0xf5b44a,
  bone = 0xe8debc;
const signal = "#143138",
  caution = "#ffb33a";
const steel = () => finish("patina", 0x445657, 2.9);

// All plating uses the same packed normal/roughness maps as the harbour.
// UVs are in metres, including the narrow plates towards the cutwater.
function plate(root, mat, p, reverse) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p.flat(), 3));
  const span = (a, b) =>
    Math.hypot(...p[a].map((v, i) => v - p[b][i])) / mat.userData.metres;
  const w = span(0, 1),
    u = p[0][0] / mat.userData.metres;
  g.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      [u, 0, u + w, 0, u + w, span(1, 2), u, span(0, 3)],
      2,
    ),
  );
  g.setIndex(reverse ? [0, 2, 1, 2, 0, 3] : [0, 1, 2, 2, 3, 0]);
  g.computeVertexNormals();
  const m = new T.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  root.add(m);
}

function side([x, w, h, rise], end, s) {
  const y = deckFloor + rise,
    z = s * w;
  const flare = Math.min(1, w / 7);
  return [
    [end * x, y, z - s * 0.84 * flare],
    [end * x, y + 0.93, z - s * 0.24 * flare],
    [end * x, y + 1.13, z - s * 0.16 * flare],
    [end * x, h - 0.36, z],
    [end * x, h, z],
  ];
}

function loft(root, { end, stations }) {
  const finishes = [
    finish("oxide", 0xbf4931),
    finish("patina", bone),
    finish("patina", 0x2b5662, 4.8),
    finish("oxide", 0x4e4338),
  ];
  for (let i = 1; i < stations.length; i++) {
    const from = stations[i - 1],
      to = stations[i];
    for (const s of sides) {
      const a = side(from, end, s),
        b = side(to, end, s);
      for (let j = 0; j < finishes.length; j++)
        plate(root, finishes[j], [a[j], b[j], b[j + 1], a[j + 1]], s !== end);
      beam(root, a[4], b[4], 0.12, tar, true);
      // Guard rail cut away over the open frames nearest the centre road.
      if (i === 1) continue;
      const poles = Math.ceil((to[0] - from[0]) / 2);
      for (let k = 0; k <= poles; k++) {
        const mix = (j) => a[4][j] + ((b[4][j] - a[4][j]) * k) / poles;
        cube(root, mix(0), mix(1) + 0.49, mix(2), 0.055, 1, 0.055, zinc, false);
      }
      for (const y of [0.46, 0.98]) {
        const lift = ([x, h, z]) => [x, h + y, z];
        beam(root, lift(a[4]), lift(b[4]), 0.05, zinc, true);
      }
    }
    for (const j of [0, 4]) {
      const a = side(from, end, -1)[j],
        b = side(to, end, -1)[j];
      const other = ([x, y, z]) => [x, y, -z];
      plate(
        root,
        j ? steel() : finish("oxide", 0x48382e),
        [a, b, other(b), other(a)],
        j ? end > 0 : end < 0,
      );
    }
  }
  // Close both bulkheads and fit a protective stem bar on the cutwater.
  for (const outer of [false, true]) {
    const frame = outer ? stations.at(-1) : stations[0];
    const a = side(frame, end, -1),
      b = side(frame, end, 1);
    for (let i = 0; i < 4; i++)
      plate(
        root,
        outer ? finishes[i] : steel(),
        [a[i], b[i], b[i + 1], a[i + 1]],
        outer ? end > 0 : end < 0,
      );
    if (outer && end > 0) beam(root, a[0], a[4], 0.24, tar, true);
  }
}

// Paint rather than a rectangular sign. Cut the steel lettering at a few
// weld lines, then punch out pitting in a deterministic, shared stencil.
function nameplate(root, s) {
  const map = stencilMap("shipbreak-name", 1024, 160, (c, w, h) => {
    const random = rng(960);
    c.fillStyle = "#f7ebc8";
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = "900 143px Arial";
    c.fillText("T A L U S", 509, 86);
    for (const x of [66, 955]) {
      c.fillRect(x - 36, 68, 76, 13);
      c.fillRect(x - 24, 93, 52, 8);
    }
    for (let i = 0; i < 2000; i++)
      c.clearRect(random() * w, random() * h, 3 * random() + 1, random() * 7);
    for (let i = 0; i < 4; i++) c.clearRect(222 + i * 189, 0, 2, h);
  });
  map.encoding = T.sRGBEncoding;
  const m = new T.Mesh(
    new T.PlaneGeometry(10.45, 1.65),
    new T.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 0.86 }),
  );
  m.position.set(32.8, 7.82, s * 7.22);
  m.rotation.set(-0.056, s === 1 ? 0 : Math.PI, 0, "YXZ");
  m.rotation.y += 0.025 * s;
  m.receiveShadow = true;
  root.add(m);
}

function disc(parent, x, y, z, r, d, color, n = 14) {
  const item = tube(parent, x, y, z, r, d, color, n);
  item.rotation.x = half;
  return item;
}

function hawse(root, s) {
  const cap = group(
    root,
    45.68,
    8.56,
    s * 5.99,
    s > 0 ? 0.216 : Math.PI - 0.216,
  );
  disc(cap, 0, 0, 0, 1.03, 0.49, zinc, 28);
  disc(cap, 0, 0, 0.138, 0.82, 0.38, tar, 28);
  // Stockless anchor seated in its hawsepipe.
  const iron = group(cap, 0, 0, 0.54);
  iron.rotation.z = -0.22 * s;
  tube(iron, 0, -0.7, 0, 0.242, 1.87, 0x55372a);
  cube(iron, 0, -1.61, 0, 1.97, 0.46, 0.51, tar);
  for (const t of sides) {
    beam(iron, [t * 0.68, -1.64, 0], [t * 1.34, -0.84, 0.2], 0.42, tar, true);
    cube(iron, t * 1.25, -0.82, 0.19, 0.42, 0.7, 0.54, tar).rotation.z =
      0.41 * t;
  }
}

// A stripped foremast, cable stays, fairleads and a pair of half-lifted
// hatch covers break up the profile from the ground and from the air.
function foredeck(root, solid) {
  const weathered = finish("oxide", 0xc57943, 2.5);
  const mast = group(root, 38, 9.54, 0);
  tube(mast, 0, 0.66, 0, 0.81, 1.56, tar);
  tube(mast, 0, 3.57, 0, 0.33, 6.27, brass);
  tube(mast, 0, 7.9, 0, 0.18, 3.32, bone);
  for (const [y, w] of [
    [6.15, 7.47],
    [8.04, 4.73],
  ]) {
    cube(mast, 0, y, 0, 0.23, 0.17, w, zinc);
    for (const s of sides) {
      beam(mast, [0, y - 1.13, 0], [0, y, s * (w / 2 - 0.47)], 0.1, zinc, true);
      tube(mast, 0, y + 0.37, s * (w / 2 - 0.24), 0.09, 0.81, tar);
    }
  }
  lamp(mast, 0, 9.64, 0, 0xff4831, 1.36);
  for (const s of sides) {
    cable(
      mast,
      [
        [0, 8.03, 0],
        [-6.59, 3.65, s * 2.8],
        [-13.4, -0.08, s * 6.51],
      ],
      0.046,
    );
    cable(
      mast,
      [
        [0, 8.03, 0],
        [5.5, 4.15, s * 1.61],
        [12.76, 1.96, s * 3.59],
      ],
      0.046,
    );
    const bitt = group(root, 43.32, 10.39, 3.98 * s);
    cube(bitt, 0, 0.085, 0, 2.8, 0.24, 1.16, tar);
    for (const u of sides) {
      tube(bitt, u * 0.64, 0.67, 0, 0.35, 1.08, zinc);
      tube(bitt, u * 0.64, 1.24, 0, 0.45, 0.18, tar);
    }
    const hatch = group(root, 27.25, 9.49, s * 4.53);
    hatch.rotation.x = s * 0.48;
    cube(hatch, 0, 0, -2.22 * s, 12.7, 0.23, 4.44, weathered);
    for (let i = -4; i <= 4; i++)
      cube(hatch, 1.44 * i, 0.16, -2.22 * s, 0.23, 0.23, 4.51, 0x703824);
    cube(hatch, 0, 0.09, -4.46 * s, 12.73, 0.36, 0.22, tar);
    beam(
      root,
      [25.05, 9.33, -2.75 * s],
      [25.05, 11.32, 0.67 * s],
      0.19,
      steel(),
      true,
    );
    const cleat = group(root, 51.13, 11.44, 2.21 * s);
    tube(cleat, 0, 0.64, 0, 0.63, 1.31, tar);
    for (const h of [0.42, 0.96, 1.26])
      tube(cleat, 0, h, 0, 0.75, 0.17, weathered);
  }
  solid(38, keelZ, 0.64, 9.62, 0.64, "metal", 9.44);
  solid(27.25, keelZ, 12.75, 1.14, 7.22, "metal", 9.39);
  solid(27.25, keelZ, 12.75, 1.23, 3.65, "metal", 10.53);
}

function draftMarks(root, s) {
  const hull = group(root, -40.14, 0, s * sideOffset);
  const trim = group(hull, 0.14, 0, s * 0.378, s > 0 ? 0 : Math.PI);
  for (let i = 0; i < 13; i++)
    cube(
      trim,
      0,
      1.6 + i * 0.254,
      0,
      i % 4 ? 0.217 : 0.49,
      0.054,
      0.042,
      bone,
      false,
    );
  // Service ladder on the far quarter and a loose run of shore power.
  for (const d of sides)
    tube(hull, -2.75 + d * 0.34, 3.33, s * 0.55, 0.047, 4.56, zinc);
  for (let i = 0; i < 12; i++)
    cube(
      hull,
      -2.75,
      1.35 + i * 0.36,
      0.55 * s,
      0.73,
      0.048,
      0.057,
      zinc,
      false,
    );
  cable(
    hull,
    [
      [-2.47, 5.4, s * 0.48],
      [0, 4.03, s * 0.65],
      [2.7, 3.59, s * 0.54],
      [4.82, 5.58, s * 0.46],
    ],
    0.059,
    tar,
  );
}

function bulkhead(root, { end, walls }) {
  const face = group(root, end * 7.96, deckFloor, 0, -end * half);
  cube(face, 0, 1.98, 0, 14.19, 0.16, 0.21, red);
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.56;
    cube(face, x, 2.01, 0.098, 0.16, 4.03, 0.32, tar);
    cube(face, x, 2.01, 0.28, 0.22, 4.03, 0.06, red);
    if (Math.abs(i) < 4) {
      beam(face, [x, 0.12, 0.18], [x + 1.56, 1.9, 0.18], 0.119, 0x975438, true);
      if (i % 2 === 0) {
        disc(face, x + 0.78, 2.9, 0.28, 0.46, 0.64, zinc, 24);
        disc(face, x + 0.78, 2.9, 0.61, 0.348, 0.045, tar, 24);
      }
    }
  }
  sign(
    face,
    end > 0 ? "FWD   01" : "AFT   02",
    0,
    1.93,
    0.446,
    3.06,
    0.78,
    0,
    signal,
  );
  lamp(face, 0, 1.38, 0.52, 0xffcf78, 1.31);

  for (const [index, spans] of walls.entries()) {
    const s = index * 2 - 1;
    for (const [lo, hi] of spans) {
      const x = (end * (lo + hi)) / 2,
        z = s * sideOffset,
        w = hi - lo;
      cube(root, x, 2.58, z, w, 5.24, 0.51, finish("oxide", 0xbf492c, 3.18));
      cube(root, x, 0.27, z, w, 0.54, 0.63, steel());
      cube(root, x, 3.07, z, w, 0.06, 0.52, 0x6f3222);
      const frames = Math.ceil(w / 1.62);
      for (let i = 0; i <= frames; i++) {
        const u = x + (w - 0.22) * (i / frames - 0.5);
        cube(root, u, 2.71, z, 0.156, 4.98, 0.68, 0x6a402e);
        for (const t of sides)
          cube(
            root,
            u,
            2.71,
            z + t * 0.339,
            0.21,
            4.98,
            0.043,
            i === 0 || i === frames ? brass : red,
            false,
          );
      }
      for (const t of sides) {
        // Clear portal edges from both inside and outside.
        for (const dir of sides)
          sign(
            root,
            "///",
            x + dir * (w / 2 - 0.28),
            1.28,
            z + t * 0.38,
            0.462,
            0.97,
            t < 0 ? Math.PI : 0,
            signal,
            caution,
          );
      }
    }
    for (let i = 1; i < spans.length; i++) {
      const a = spans[i - 1][1],
        b = spans[i][0],
        u = (end * (a + b)) / 2;
      cube(
        root,
        u,
        4.99,
        s * sideOffset,
        b - a,
        0.48,
        0.55,
        finish("oxide", 0x793924),
      );
      sign(
        root,
        "///",
        u,
        4.97,
        s * (sideOffset + 0.29),
        b - a - 0.05,
        0.39,
        s < 0 ? Math.PI : 0,
        signal,
        caution,
      );
      lamp(root, u, 4.73, s * sideOffset, 0xffb76a, 1.6);
    }
    for (let i = 0; i < 6; i++) {
      const x = end * (10.4 + i * 2.42);
      disc(root, x, 7.72, s * 7.23, 0.34, 0.22, zinc);
      disc(root, x, 7.72, s * 7.36, 0.257, 0.042, tar);
    }
    if (end > 0) {
      nameplate(root, s);
      hawse(root, s);
    } else {
      draftMarks(root, s);
      sign(
        root,
        "YARD   04",
        -29.2,
        7.79,
        s * 7.41,
        6.16,
        1.47,
        s < 0 ? Math.PI : 0,
        "#903229",
      );
    }
  }
}

function engineDeck(root, { end, walls }) {
  const length = walls[0].at(-1)[1] - 8;
  const section = group(root, end * (8 + length / 2), 0, 0);
  cube(section, 0, -0.094, 0, length, 0.246, 12.68, steel());
  for (const s of sides) {
    cube(section, 0, 0.032, s * 4.65, length, 0.012, 0.117, brass, false);
    cube(section, 0, 0.032, s * 4.97, length, 0.011, 0.055, bone, false);
    cube(section, 0, 4.47, s * 4.93, length, 0.31, 0.36, 0x5c3225);
    cube(section, 0, 4.31, s * 4.93, length, 0.029, 0.46, red);
    for (const [z, c] of [
      [4, brass],
      [4.39, zinc],
    ])
      tube(section, 0, 4.43, s * z, 0.097, length, c).rotation.z = half;
  }
  const count = Math.floor(length / 3.5);
  for (let i = 0; i <= count; i++) {
    const x = (length - 0.32) * (i / count - 0.5);
    cube(section, x, 5.02, 0, 0.22, 0.454, 12.57, tar);
    cube(section, x, 4.76, 0, 0.334, 0.099, 12.61, zinc);
    cube(section, x, 0.031, 0, 0.073, 0.01, 12.54, tar, false);
    if (i % 2 === 0) {
      cube(section, x, 4.624, 0, 0.38, 0.182, 1.83, tar);
      cube(section, x, 4.52, 0, 0.234, 0.052, 1.69, bone, false);
      lamp(section, x, 4.45, 0, 0x9dd9ff, 1.35);
    }
  }
}

// Exposed top frames are the clearest silhouette from the centre line.
// Missing stanchions and snapped diagonal gussets leave a visible saw cut.
function ribs(root, end) {
  for (let i = 0; i < 5; i++) {
    const x = end * (8.28 + i * 2.24);
    for (const s of sides) {
      const y = 2.24 + 1.52 * Math.sin(i * 1.59 + s * 0.7) + i * 0.32;
      const knee = [x, 9.36 + Math.min(y, 1.77), s * 5.15];
      const rim = [x, 9.36 + y, s * (4.14 - 0.23 * i)];
      const color = i % 2 ? 0x914434 : 0x694031;
      beam(root, [x, 9.25, s * 6.88], knee, 0.35, color, true);
      beam(root, knee, rim, 0.34, color, true);
      beam(root, [x, 9.27, s * 4.82], knee, 0.19, tar, true);
      if (i > 1) {
        const top = [x, rim[1] + 0.57, s * (i === 3 ? -0.12 : 1.8)];
        beam(root, rim, top, 0.28, color, true);
      }
    }
  }
  cable(
    root,
    [
      [end * 10.52, 10.56, 4.6],
      [end * 13, 10.16, 1],
      [end * 14.98, 11.04, -4.24],
    ],
    0.062,
    tar,
  );
}

function wheelhouse(root, solid) {
  const stack = group(root, -31.4, 9.43, 0);
  const cream = finish("patina", 0xf2e9cb, 2.92);
  cube(stack, 0, 1.82, 0, 11.21, 3.85, 9.07, cream);
  cube(stack, 0, 3.84, 0, 12.27, 0.38, 10.26, steel());
  cube(stack, 1.1, 5.42, 0, 7.1, 3.2, 8.94, cream);
  cube(stack, 1.08, 6.01, 0, 7.38, 1.34, 9.24, watchGlass(0x243739, 8));
  cube(stack, 1.1, 6.92, 0, 8.01, 0.35, 9.76, cream);
  cube(stack, 1.1, 7.15, 0, 8.08, 0.102, 9.86, red);
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      const x = -4.3 + 1.71 * i;
      cube(stack, x, 2.36, s * 4.58, 1.12, 0.82, 0.13, tar);
      cube(stack, x, 2.38, s * 4.68, 0.86, 0.62, 0.083, 0x455355, false);
      cube(stack, x, 2.95, s * 4.72, 1.24, 0.084, 0.58, zinc, false);
      cube(stack, x, 0.41, s * 4.62, 1.02, 0.32, 0.087, 0x74756d, false);
    }
    for (let i = 0; i < 10; i++)
      cube(
        stack,
        -2.55 + i * 0.806,
        6.03,
        s * 4.64,
        0.089,
        1.6,
        0.104,
        bone,
        false,
      ).rotation.x = 0.12 * s;
    cube(stack, -1, 4.53, s * 5.09, 9, 0.061, 0.061, brass);
    for (let j = 0; j < 7; j++)
      cube(stack, -5.5 + 1.5 * j, 4.23, s * 5.09, 0.06, 0.58, 0.06, brass);
    lamp(stack, 4.94, 7.29, s * 4.24, s === 1 ? 0xff4826 : 0x6affb8, 1.48);
  }
  // Exhaust trunk and louvres on the aft machinery room.
  const funnel = group(stack, -10.11, 0.28, 0);
  cube(funnel, 0, 1.65, 0, 6.08, 3.65, 6.14, cream);
  const trunk = group(funnel, 0, 3.37, 0);
  trunk.rotation.z = 0.134;
  cube(trunk, 0, 1.54, 0, 4.08, 3.28, 3.8, finish("oxide", red));
  cube(trunk, 0, 2.14, 0, 4.15, 0.44, 3.9, bone);
  cube(trunk, 0, 3.76, 0, 4.23, 1.27, 4.01, tar);
  for (const s of sides) {
    tube(trunk, 0, 4.57, s * 0.91, 0.753, 0.91, tar, 24);
    for (let j = 0; j < 6; j++)
      cube(funnel, 0, 1.15 + j * 0.26, s * 3.06, 4.7, 0.137, 0.32, tar, false);
  }
  tube(stack, 1.1, 9.49, 0, 0.16, 4.82, bone);
  for (let i = 0; i < 3; i++) {
    cube(stack, 1.1, 8.03 + i * 1.47, 0, 0.18, 0.19, 5.13 - i * 1.44, zinc);
    for (const s of sides)
      tube(stack, 1.1, 8.31 + i * 1.47, s * (2.47 - i * 0.72), 0.13, 0.47, tar);
  }
  for (const s of sides)
    cable(
      stack,
      [
        [1.1, 10.9, 0],
        [1, 8.02, s * 2.83],
        [0, 7.13, s * 4.44],
      ],
      0.032,
    );
  lamp(stack, 1.1, 12.03, 0, 0xff391c, 1.77);
  solid(-31.4, keelZ, 11.37, 3.98, 9.21, "metal", 9.39);
  solid(-30.3, keelZ, 7.34, 3.28, 9.3, "metal", 13.34);
  solid(-41.51, keelZ, 6.11, 3.66, 6.14, "metal", 9.64);
  solid(-41.79, keelZ, 4.18, 4.74, 4.04, "metal", 13.28);
  solid(-30.3, keelZ, 0.35, 4.76, 0.38, "metal", 16.59);
}

export function hull({ root, solid }) {
  hullStructure(solid);
  const ship = group(root, 0, 0, keelZ);
  const interiors = [];
  for (const segment of halves) {
    const { end, walls } = segment;
    loft(ship, segment);
    bulkhead(ship, segment);
    engineDeck(ship, segment);
    ribs(ship, end);
    const length = walls[0].at(-1)[1] - 8;
    interiors.push(
      box(end * (8 + length / 2), keelZ, length, deckFloor, sideOffset * 2, 0, {
        surface: "metal",
      }),
    );
  }
  wheelhouse(ship, solid);
  foredeck(ship, solid);
  return interiors;
}

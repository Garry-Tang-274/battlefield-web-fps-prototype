import {
  box,
  indexWalls,
  rng,
  terrainHeight,
  circleFree,
} from "./core.js?rev=20261229-r3";
import {
  palm,
  frond,
  palmMaterials,
  palmDetail,
} from "./palms.js?rev=20261229-r3";
import { model, srgb, tile } from "./art.js?rev=20261229-r3";
import {
  grassCover,
  paved,
  noise,
  groundMeshHeight,
  trackCover,
} from "./ground.js?rev=20261229-r3";
import { saltgrass } from "./saltgrass.js?rev=20261229-r3";
import { twilight } from "./daylight.js?rev=20261229-r3";
import { place, batchScenery } from "./scenery.js?rev=20261229-r3";
import { drawRanges } from "./draw-ranges.js?rev=20261229-r3";

const T = window.THREE,
  turn = Math.PI * 2;
const { sin, cos } = Math;
function buffer() {
  return { p: [], uv: [], idx: [], rgb: [] };
}
function makeMesh(root, { p, uv, idx, rgb }, mat, shadow = false) {
  const g = new T.BufferGeometry();
  g.setIndex(idx);
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, mat);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}
// The squall strands leaf litter in the gutters and breaks a few of the
// large fronds. Slight folds catch the raking light without an alpha card.
function windfall(root, map, trees, rooms) {
  const r = rng(7101),
    scraps = buffer(),
    fans = buffer();
  const colours = [
    0xad783d, 0x604328, 0x735829, 0x8d873f, 0xb49d5a, 0x575324,
  ].map(srgb);
  function strip(target, x, z, yaw, length, breadth, arch, fan = false) {
    const c = cos(yaw),
      s = sin(yaw);
    if (!circleFree(x, z, length * 0.55, rooms)) return;
    const tint = colours[Math.floor(r() * colours.length)];
    const row = Math.floor(r() * 4),
      n = fan ? 8 : 3;
    const offset = target.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const width =
        breadth * (fan ? 1 : Math.pow(Math.max(0.01, sin(Math.PI * t)), 0.67));
      const u = (t - 0.5) * length;
      const fold = sin(Math.PI * t);
      for (let k = -1; k <= 1; k++) {
        const v = k * width + fold * breadth * 0.25;
        target.p.push(
          x + u * c - v * s,
          0.006 + arch * fold * (k === 0 ? 1 : k === 1 ? 0.28 : 0.15),
          z + u * s + v * c,
        );
        target.uv.push((row + 0.5 + 0.5 * k) * 0.25, t);
        const m = (fan ? 1.8 : 1) * (k === 0 ? 1.12 : 0.61) * (0.57 + 0.43 * t);
        target.rgb.push(tint.r * m, tint.g * m, tint.b * m * 0.76);
        if (i === n || k === 1) continue;
        const at = offset + i * 3 + k + 1;
        target.idx.push(at, at + 1, at + 3, at + 1, at + 4, at + 3);
      }
    }
  }
  for (let i = 0; i < 106; i++) {
    const cross = i > 70;
    const along = (r() - 0.5) * (cross ? 92 : 136);
    const side = r() < 0.5 ? -1 : 1;
    const edge = side * ((cross ? 3.48 : 4.49) + r() * 1.18);
    const x = cross ? along : edge,
      z = cross ? edge - 12 : along;
    const count = 4 + Math.floor(r() * 22);
    for (let j = 0; j < count; j++) {
      const a = r() * turn,
        d = r() ** 2 * 2.83;
      const wide = r() < 0.23;
      const l = 0.073 + r() * (wide ? 0.37 : 0.195);
      strip(
        scraps,
        x + d * cos(a),
        z + d * sin(a),
        r() * turn,
        l,
        l * (wide ? 0.049 : 0.147),
        l * (0.026 + 0.129 * r()),
      );
    }
  }
  const fallen = [
    [-4.44, 62.31],
    [4.78, 52.93],
    [-4.48, 27.3],
    [4.51, -37.76],
    [-22.6, -15.43],
  ];
  for (const [x, z] of trees) {
    if (r() < 0.61) fallen.push([x + 1.3 + r() * 1.96, z + r() * 2]);
  }
  for (const [x, z] of fallen) {
    const length = 1.03 + 1.03 * r();
    strip(
      fans,
      x,
      z,
      r() * turn,
      length,
      0.25 * length,
      0.06 + 0.098 * r(),
      true,
    );
  }
  const fallenLeaf = (map = null) =>
    new T.MeshLambertMaterial({
      map,
      vertexColors: true,
      side: T.DoubleSide,
      alphaTest: map ? 0.21 : 0,
      emissive: srgb(0x1e1308),
    });
  makeMesh(root, scraps, fallenLeaf());
  makeMesh(root, fans, fallenLeaf(map));
}

// Whole clumps use the same transforms in the shadow and colour passes. Each
// plant in a scan sheet has its own pivot, not the sheet's authoring location.
function variants(key, selection) {
  const sheet = model(key);
  return (selection ?? sheet.children.map((_, i) => i)).map((i) => {
    const stem = sheet.children[i].clone(),
      bounds = new T.Box3();
    stem.updateMatrixWorld(true);
    stem.traverse((m) => {
      if (m.isMesh)
        bounds.union(
          m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld),
        );
    });
    const center = bounds.getCenter(new T.Vector3());
    stem.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
    const pivot = new T.Group();
    pivot.add(stem);
    return pivot;
  });
}

function scatter(root, colliders, groves, rooms) {
  const r = rng(21378);
  const broadleaf = model("mangrove");
  // Denser leeward coast; open sight lines on the runway and around the flags.
  for (const [x, z, s] of [
    [-37, 46, 1.74],
    [-49, 57, 2.21],
    [-53, 12, 1.66],
    [-20, 62, 1.49],
    [-27, 35, 1.48],
    [25, 51, 1.51],
    [46, 54, 1.92],
    [56, 20, 1.55],
    [68, 32, 1.78],
    [71, -31, 1.71],
    [-40, -23, 1.72],
    [-35, -54, 2.11],
    [-14, -58, 1.54],
    [24, -38, 1.43],
    [12, 23, 1.31],
    [17, 46, 1.63],
    [-16, 34, 1.48],
    [56, -5, 1.45],
    ...Array.from({ length: 25 }, (_, i) => {
      const a = i * 2.399;
      const x = cos(a) * (94 + r() * 15),
        z = sin(a) * (96 + r() * 14);
      // Low, leaning branches must stay clear of the square playable corners.
      const off = Math.max(1, 89 / Math.max(Math.abs(x), Math.abs(z)));
      return [x * off, z * off, 1.44 + r() * 1.42];
    }),
  ]) {
    if (
      paved(x, z) ||
      !circleFree(x, z, 1.3, colliders) ||
      !circleFree(x, z, 1.3, rooms)
    )
      continue;
    const plant = broadleaf.clone();
    plant.scale.set(s, s * (0.92 + r() * 0.29), s);
    plant.rotation.y = r() * turn;
    plant.position.set(x, terrainHeight(x, z) - 0.035, z);
    root.add(plant);
    {
      colliders.push(
        box(x, z, 0.32 * s, 2.16 * s, 0.32 * s, 0, { surface: "wood" }),
      );
      groves.push([x, z]);
    }
  }
  const planting = indexWalls([...colliders, ...rooms]);
  const ferns = variants("ferns"),
    weeds = variants("weeds"),
    grasses = variants("tufts", [3, 5, 6, 7, 9, 11, 15, 17, 18, 20]);
  function sprout(set, x, z, s, angle) {
    const stem = set[Math.floor(r() * set.length)];
    // Draw from the original stream before trimming a service lane, so
    // the positions of other plants and all collision volumes stay fixed.
    const cover = trackCover(x, z);
    if (cover < 0.18) return;
    const plant = stem.clone();
    plant.position.set(x, groundMeshHeight(x, z) - 0.013, z);
    plant.rotation.y = angle;
    plant.scale.setScalar(s * cover);
    root.add(plant);
  }
  for (let i = 0; i < 400; i++) {
    const p = groves[i % groves.length],
      angle = r() * turn,
      rad = 0.46 + r() * 3.45;
    const x = p[0] + rad * cos(angle),
      z = p[1] + rad * sin(angle);
    if (paved(x, z) || !circleFree(x, z, 0.95, planting)) continue;
    if (i % 3) {
      sprout(ferns, x, z, 0.92 + r() * 1.36, angle);
    } else {
      const s = 0.37 + r() * 0.82;
      place(root, "brush", x, -0.028, z, s, s * 0.76, s, angle);
    }
  }
  // Sand, weeds and individual windblown tufts break up road shoulders.
  for (let i = 0; i < 3400; i++) {
    const side = r() > 0.5 ? 1 : -1;
    const x = i < 500 ? (6.27 + r() * 3.77) * side : (r() - 0.5) * 164,
      z = (r() - 0.5) * 163;
    if (paved(x, z) || !circleFree(x, z, 0.62, planting)) continue;
    const c = grassCover(x, z);
    if (i % 6 === 1 && (i < 500 || c < 0.39)) {
      const s = 0.66 + r() * 1.71;
      place(
        root,
        "shingle",
        x,
        -0.046,
        z,
        s,
        0.094 + r() * 0.104,
        s * 0.82,
        r() * turn,
      );
    }
    if (c < 0.24 || r() > 0.4 + c * 0.76) continue;
    if (i % 5 === 0) sprout(weeds, x, z, 1.15 + r() * 2.31, r() * turn);
    for (let n = 0; n < 5; n++) {
      const a = r() * turn,
        d = r() * 0.84;
      sprout(
        grasses,
        x + cos(a) * d,
        z + sin(a) * d,
        (1.17 + r() * 2.51) * (1 - 0.48 * d),
        a,
      );
    }
  }
  for (let i = 0; i < 6400; i++) {
    const x = (r() - 0.5) * 589,
      z = (r() - 0.5) * 586;
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 87 ||
      paved(x, z) ||
      grassCover(x, z) < 0.34 ||
      !circleFree(x, z, 1.22, planting)
    )
      continue;
    const set = i % 11 ? grasses : ferns;
    for (let j = 0; j < 3; j++)
      sprout(
        set,
        x + r() * 1.8,
        z + r() * 1.8,
        (set === grasses ? 1.62 : 1.05) * (1 + r() * 2.23),
        r() * turn,
      );
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * turn + 0.3;
    const w = 16 + r() * 14,
      h = 2.91 + r() * 1.39,
      d = 8.1 + r() * 4.63;
    if (i === 0 || i === 4) continue; // clear channels facing the wreck and beacon
    const island = place(
      root,
      "reef",
      cos(a) * 474,
      -3.15,
      sin(a) * 472,
      w,
      h,
      d,
      -a - Math.PI / 2,
    );
    // Keep the entire outcrop, not just its pivot, outside playable corners.
    if (
      Math.abs(island.position.x) < 88 + w * 0.5 &&
      Math.abs(island.position.z) < 88 + w * 0.5
    )
      island.position.multiply(new T.Vector3(1.12, 1, 1.12));
  }
}

// Worn shingle at the tide line. These are low surface details, not new
// obstacles. Give them their own seed so trees and cover never move.
function strand(root) {
  const random = rng(9143);
  for (const side of [-1, 1])
    for (const shore of [-1, 1]) {
      for (let i = 0; i < 128; i++) {
        const z = (random() - 0.5) * 573;
        const x =
          side *
          (134 + 2.4 * Math.sin(0.073 * z) + shore * (24.3 + random() * 5.47));
        const h = groundMeshHeight(x, z);
        if (h > -0.14 || h < -1.82) continue;
        const run = 0.78 + random() * 2.32;
        const bed = place(
          root,
          "shingle",
          x,
          h - 0.068,
          z,
          0.55 + random() * 0.54,
          0.12 + random() * 0.13,
          run,
        );
        // Follow both the slope and the winding inlet, not a flat sea plane.
        bed.rotation.z = Math.atan(
          groundMeshHeight(x + 0.5, z) - groundMeshHeight(x - 0.5, z),
        );
        bed.rotation.x = -Math.atan(
          groundMeshHeight(x, z + 0.5) - groundMeshHeight(x, z - 0.5),
        );
      }
    }
}

export function vegetation(scene, colliders, rooms, aprons = []) {
  const root = new T.Group();
  scene.add(root);
  const r = rng(9603),
    clock = { value: 0 };
  const trunks = buffer(),
    leaves = buffer();
  const edge = [
    [-78, 57],
    [-81, 30],
    [-83, -10],
    [-63, -49],
    [-55, -65],
    [-38, -77],
    [-9, -80],
    [16, -80],
    [62, -66],
    [76, -48],
    [81, -10],
    [79, 15],
    [71, 43],
    [60, 65],
    [43, 75],
    [14, 83],
    [-16, 83],
    [-48, 77],
    [-69, 69],
  ];
  const at = [
    [-13, 56, 11],
    [-18, 60, 7],
    [-22, 45, 12],
    [-39, 51, 8],
    [-24, 34, 9],
    [-32, 32, 12],
    [20, 55, 10],
    [28, 50, 14],
    [48, 52, 10],
    [24, 18, 8],
    [59, 21, 13],
    [11, 31, 10.7],
    [-47, 28, 12],
    [-53, 26, 8],
    [-54, 6, 11],
    [-39, -8, 8],
    [-44, -16, 12],
    [-16, -31, 10],
    [-20, -38, 14],
    [21, -41, 13],
    [25, -35, 8],
    [64, -21, 15],
    [-33, -58, 11],
    [45, -62, 12],
    [10, -53, 13],
    [-15, 14, 9],
    [34, 3, 11],
    [60, 1, 7],
    [-56, 40, 11],
    [-79, 16, 11],
    [-11, 25, 6.5],
    [18, 43, 7.6],
    [-12, 1, 8],
  ];
  for (const [x, z, h = 7 + r() * 6] of [...edge, ...at]) {
    if (!circleFree(x, z, 0.64, colliders) || !circleFree(x, z, 0.64, rooms))
      continue;
    palm(trunks, leaves, x, z, h, r);
    colliders.push(box(x, z, 0.53, h, 0.53, 0, { surface: "wood" }));
  }
  // Distant groves follow the coast, clear of every reachable corner of the map.
  for (let i = 0; i < 88; i++) {
    const a = r() * turn,
      x = (92 + r() * 20) * cos(a),
      z = (96 + r() * 21) * sin(a);
    if (Math.abs(x) < 85 && Math.abs(z) < 85) continue;
    if (
      paved(x, z) ||
      !circleFree(x, z, 0.94, colliders) ||
      !circleFree(x, z, 1.4, rooms)
    )
      continue;
    const h = 5.3 + r() * 10;
    palm(trunks, leaves, x, z, h, r);
    colliders.push(box(x, z, 0.51, h, 0.51, 0, { surface: "wood" }));
  }
  const bark = tile("bark", 0xb1a697, 0.98, 0, 0.76);
  bark.vertexColors = true;
  const map = frond();
  windfall(root, map, at, rooms);
  const { surface, depth } = palmMaterials(map, clock);
  const groves = [];
  function addGrove(stem, blades) {
    const trunks = makeMesh(root, stem, bark, true);
    const stems = drawRanges(trunks.geometry, stem.trees, true);
    const tips = makeMesh(root, blades, surface, true);
    tips.geometry.boundingSphere.radius += 1.18;
    tips.customDepthMaterial = depth;
    const crowns = palmDetail(tips, blades.trees);
    groves.push((camera, high, view) => {
      trunks.visible = stems(view);
      crowns(camera, high, view);
    });
  }
  addGrove(trunks, leaves);

  // Sector meshes keep the far groves out of both the colour and shadow passes.
  const distant = rng(15861);
  const blocks = new Map();
  for (let i = 0; i < 1180; i++) {
    const x = (distant() - 0.5) * 609,
      z = (distant() - 0.5) * 608;
    const h = 5.4 + distant() * 11;
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 98 ||
      paved(x, z) ||
      terrainHeight(x, z) < -0.4 ||
      (noise(x * 0.037, z * 0.032) < 0.53 && distant() > 0.12) ||
      !circleFree(x, z, 2.44, colliders) ||
      !circleFree(x, z, 2, rooms)
    )
      continue;
    const tile = Math.floor(x / 154) * 100 + Math.floor(z / 154);
    if (!blocks.has(tile)) blocks.set(tile, [buffer(), buffer()]);
    palm(...blocks.get(tile), x, z, h, distant, true);
    colliders.push(
      box(x, z, 0.582, h + Math.max(0, terrainHeight(x, z)), 0.582, 0, {
        surface: "wood",
      }),
    );
  }
  for (const [stem, blades] of blocks.values()) addGrove(stem, blades);
  const props = new T.Group();
  root.add(props);
  for (let i = 0; i < 100; i++) {
    const a = i * 0.384,
      x = cos(a) * (88 + r() * 22),
      z = sin(a) * (93 + r() * 27),
      s = 1.3 + r() * 5.5;
    if (Math.abs(x) < 86 + s * 0.55 && Math.abs(z) < 86 + s * 0.55) continue;
    const height = s * (0.45 + 0.38 * r()),
      angle = r() * turn;
    if (
      paved(x, z) ||
      !circleFree(x, z, s * 0.57, colliders) ||
      !circleFree(x, z, s * 0.55, rooms)
    )
      continue;
    const channel =
      (x > 0 && Math.abs(z - 46) < 19) || (x < 0 && Math.abs(z - 63) < 16);
    colliders.push(
      box(x, z, s * 0.62, height * (channel ? 0.19 : 0.52), s * 0.71, 0, {
        surface: "rock",
      }),
    );
    place(
      props,
      "basalt",
      x,
      terrainHeight(x, z) - height * (channel ? 0.78 : 0.41),
      z,
      s * 0.72,
      height,
      s,
      angle,
    );
  }
  scatter(props, colliders, at, rooms);
  strand(props);
  // Mow the relay pads without disturbing seeded trees or their collisions.
  // Cells are planted on first approach. Snapshot the original reservations
  // so a breached gate or a broken crate cannot seed grass in its footprint.
  const reservations = [...colliders, ...rooms, ...aprons].map(
    ({ minX, minY, minZ, maxX, maxY, maxZ }) => ({
      minX,
      minY,
      minZ,
      maxX,
      maxY,
      maxZ,
    }),
  );
  const foliage = saltgrass(root, indexWalls(reservations), clock);
  const selectDetail = batchScenery(props, null, true);
  // The leaf scans use a small baked-through fill in daylight; leaving
  // this at full power makes the foliage glow green in blue hour.
  const leavesPaint = new Set();
  root.traverse((m) => {
    if (m.material?.isMeshLambertMaterial) leavesPaint.add(m.material);
  });
  let lastLight;
  return {
    update(time, camera, high, view, fleet) {
      if (lastLight !== twilight.value) {
        lastLight = twilight.value;
        for (const mat of leavesPaint) {
          mat.emissiveIntensity = lastLight ? 0.32 : 1;
          mat.color.setHex(lastLight ? 0x817bb4 : 0xffffff);
        }
      }
      clock.value = time;
      for (const select of groves) select(camera, high, view);
      selectDetail(camera, high, 0, view);
      foliage(camera, high, fleet, view);
    },
  };
}

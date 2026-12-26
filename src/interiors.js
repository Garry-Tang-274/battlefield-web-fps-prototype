import { canvasMap, maps } from "./art.js?rev=20261226-r2";
import { sealedFloor, traffic } from "./bay-floor.js?rev=20261226-r2";
import { rng } from "./core.js?rev=20261226-r2";
import { labelFace } from "./workshop-art.js?rev=20261226-r2";
import {
  group,
  cube,
  tube,
  beam,
  cable,
  finish,
  place,
  lamp,
  sign,
  sides,
  half,
  batchScenery,
} from "./scenery.js?rev=20261226-r2";
const T = window.THREE;
const black = 0x222a2c,
  zinc = 0x88887d,
  ochre = 0xd6983b,
  frame = 0x515853;

// Bottle-green instrument glass. The plotted shore is a fictional weather
// chart, deliberately different from the live overhead tactical map.
function weatherGlass() {
  const tex = canvasMap(768, 416, (c, w, h) => {
    const r = rng(199);
    c.fillStyle = "#11292d";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#416458";
    c.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, h);
      c.stroke();
    }
    for (let y = 0; y < h; y += 38) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(w, y);
      c.stroke();
    }
    c.save();
    c.translate(232, 208);
    c.strokeStyle = "#7aa091";
    for (const rad of [45, 90, 135, 180]) {
      c.beginPath();
      c.arc(0, 0, rad, 0, 2 * Math.PI);
      c.stroke();
    }
    for (let j = 0; j < 7; j++) {
      c.save();
      c.translate(r() * 267 - 134, r() * 218 - 109);
      c.rotate(r() * 6.28);
      c.fillStyle = j % 2 ? "#94a879" : "#699077";
      c.beginPath();
      for (let i = 0; i < 50; i++) {
        const a = (Math.PI * i) / 25,
          d = 0.71 + r() * 0.41;
        c.lineTo(Math.cos(a) * 48 * d, Math.sin(a) * 17 * d);
      }
      c.fill();
      c.restore();
    }
    c.strokeStyle = "#d7ebc2";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(104, -145);
    c.stroke();
    c.fillStyle = "#f6bf74";
    for (let k = 0; k < 12; k++)
      c.fillRect(r() * 245 - 110, r() * 265 - 125, 5, 5);
    c.restore();
    c.fillStyle = "#9fc6b3";
    c.fillRect(457, 0, 2, h);
    c.font = "bold 26px monospace";
    c.fillText("NORTH  /  01", 490, 47);
    c.fillStyle = "#f1c489";
    c.font = "bold 65px monospace";
    c.fillText("2.46", 490, 124);
    c.font = "bold 18px monospace";
    c.fillText("M    HIGH TIDE", 493, 153);
    for (let j = 0; j < 3; j++) {
      c.fillStyle = "#9fc6b3";
      c.fillText(
        ["WIND  18 KT", "VIS   8.2 KM", "P     1007 HPA"][j],
        493,
        201 + j * 27,
      );
    }
    c.strokeStyle = "#f1c489";
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i < 235; i++)
      c.lineTo(
        490 + i,
        327 + Math.cos(i * 0.046) * 34 + Math.sin(i * 0.27) * 4 + r() * 7,
      );
    c.stroke();
    for (let i = 0; i < h; i += 3) {
      c.fillStyle = "rgba(0,17,19,.176)";
      c.fillRect(0, i, w, 1);
    }
  });
  tex.encoding = T.sRGBEncoding;
  return new T.MeshBasicMaterial({ map: tex, toneMapped: false });
}

function workbench(root, x, z, obstacle) {
  const bench = group(root, x, 0, z);
  obstacle(x, z, 3.72, 1.85, 0.94);
  const finishMat = finish("patina", 0x8e9a91, 1.9);
  for (const s of sides) {
    cube(bench, s * 1.33, 0.486, 0, 0.89, 0.866, 0.78, finishMat);
    for (let j = 0; j < 4; j++) {
      cube(
        bench,
        s * 1.33,
        0.169 + j * 0.205,
        0.389,
        0.822,
        0.187,
        0.043,
        frame,
      );
      cube(bench, s * 1.33, 0.206 + j * 0.205, 0.429, 0.41, 0.031, 0.053, zinc);
    }
    cube(bench, s * 1.28, 1.31, -0.164, 0.746, 0.61, 0.483, black);
    labelFace(bench, "radio", s * 1.28, 1.309, 0.09, 0.723, 0.512);
    for (const k of sides) {
      cube(
        bench,
        s * 1.28 + k * 0.362,
        1.31,
        0.089,
        0.038,
        0.59,
        0.076,
        frame,
        false,
      );
      cube(
        bench,
        s * 1.28,
        1.31 + k * 0.275,
        0.089,
        0.732,
        0.035,
        0.079,
        frame,
        false,
      );
    }
    cube(bench, s * 1.28, 1.02, 0.259, 0.704, 0.053, 0.282, black, false);
    const strip = labelFace(
      bench,
      "caution",
      s * 1.28,
      1.052,
      0.259,
      0.447,
      0.141,
    );
    strip.rotation.x = -half;
  }
  cube(bench, 0, 0.948, 0, 3.76, 0.095, 0.943, finishMat);
  cube(bench, 0, 1.449, -0.172, 1.56, 0.886, 0.18, black);
  cube(bench, 0, 1.45, -0.071, 1.45, 0.782, 0.011, weatherGlass(), false);
  const keys = group(bench, 0, 1.044, 0.243);
  keys.rotation.x = 0.147;
  cube(keys, 0, 0, 0, 0.926, 0.068, 0.338, black, false);
  labelFace(keys, "keys", 0, 0.038, 0, 0.898, 0.317).rotation.x = -half;
  const notes = labelFace(bench, "log", -0.701, 1.004, 0.218, 0.251, 0.354);
  notes.rotation.set(-half, 0, 0.173);
  cube(
    bench,
    -0.665,
    1.017,
    0.209,
    0.014,
    0.022,
    0.198,
    ochre,
    false,
  ).rotation.y = -0.231;
  const receiver = group(bench, 0.678, 1.042, 0.234, 0.24);
  cube(receiver, 0, 0, 0, 0.128, 0.063, 0.318, black, false);
  for (const s of sides)
    cube(receiver, 0, 0.016, 0.128 * s, 0.142, 0.124, 0.096, frame, false);
  cable(
    bench,
    [
      [0.718, 1.056, 0.394],
      [0.828, 1.017, 0.357],
      [0.9, 1.04, -0.054],
      [1.023, 1.083, -0.195],
    ],
    0.011,
    black,
    9,
  );
  for (const s of sides)
    cable(
      bench,
      [
        [0.48 * s, 1.35, -0.25],
        [0.82 * s, 0.7, -0.34],
        [0.7 * s, 0.344, -0.21],
        [0.87 * s, 0.61, 0.037],
      ],
      0.021,
      black,
    );
}

function rack(root, x, z, side, obstacle, hangar) {
  const bay = group(root, x, 0, z, -side * half);
  obstacle(x, z, 1.15, 3.09, 3.9);
  const steel = finish("patina", 0x586468, 2.1);
  for (const s of sides)
    for (const t of sides) {
      cube(bay, 1.903 * s, 1.63, 0.509 * t, 0.085, 3.21, 0.092, steel);
      cube(bay, 1.903 * s, 0.108, 0.509 * t, 0.133, 0.184, 0.148, black);
    }
  for (let j = 0; j < 4; j++) {
    const y = 0.149 + j * 0.94;
    cube(bay, 0, y, 0, 3.818, 0.084, 0.944, frame);
    cube(bay, 0, y, 0.53, 3.845, 0.119, 0.088, ochre);
    labelFace(bay, "stripe", -1.308, y, 0.58, 0.669, 0.109);
    labelFace(bay, j % 2 ? "service" : "freight", 1.302, y, 0.58, 0.49, 0.114);
    if (j === 3) continue;
    for (const s of sides) {
      const id =
        hangar && s === 1 && j === 1
          ? "utility"
          : j === 0 || (j === 2 && s < 0)
            ? "cargo"
            : "case";
      place(
        bay,
        id,
        s * 0.931,
        y + 0.048,
        0,
        1.543,
        0.645,
        0.86,
        s > 0 ? 0 : Math.PI,
      );
      cube(bay, s * 0.936, y + 0.326, 0, 0.057, 0.66, 0.892, frame, false);
    }
  }
  for (const s of sides)
    beam(
      bay,
      [s * 1.917, 0.17, -0.493],
      [-s * 1.917, 2.98, -0.493],
      0.035,
      zinc,
      true,
    );
}

function lockers(root, x, z, angle, obstacle) {
  const bank = group(root, x, 0, z, angle);
  const paint = finish("patina", 0x6a807e, 1.8);
  obstacle(x, z, angle ? 0.67 : 2.67, 2.06, angle ? 2.67 : 0.67);
  cube(bank, 0, 0.108, 0, 2.68, 0.165, 0.63, black);
  cube(bank, 0, 1.109, 0, 2.679, 1.874, 0.643, paint);
  for (let j = 0; j < 5; j++) {
    const a = (j - 2) * 0.53;
    cube(bank, a, 1.092, 0.334, 0.509, 1.816, 0.042, j === 3 ? frame : paint);
    labelFace(
      bank,
      j === 3 ? "tagged" : "locker",
      a,
      1.092,
      0.36,
      0.487,
      1.795,
    );
    cube(bank, a - 0.173, 1.18, 0.388, 0.042, 0.209, 0.051, black, false);
    cube(bank, a - 0.173, 1.155, 0.412, 0.028, 0.106, 0.028, zinc, false);
  }
  cube(bank, 0, 2.075, 0, 2.692, 0.106, 0.668, zinc);
}

function hoist(root, w, d) {
  const red = finish("patina", 0xc58136, 2.7);
  for (const s of sides) {
    cube(root, s * w * 0.414, 4.035, 0, 0.22, 0.268, d - 0.46, frame);
    for (let j = 0; j < 8; j++) {
      const z = (j - 3.5) * 2.78;
      beam(
        root,
        [s * w * 0.417, 3.919, z],
        [s * (w * 0.5 - 0.35), 2.987, z],
        0.171,
        zinc,
        true,
      );
    }
    cube(root, 0, 3.799, 2 + s * 0.573, w * 0.86, 0.447, 0.363, red);
    cube(root, 0, 3.55, 2 + s * 0.573, w * 0.86, 0.073, 0.524, zinc);
    for (let i = 0; i < 10; i++) {
      cube(
        root,
        (i - 4.5) * 1.77,
        3.764,
        2 + s * 0.573,
        0.18,
        0.444,
        0.396,
        black,
        false,
      ).rotation.z = 0.48;
    }
  }
  sign(root, "FREIGHT    /    03", 0, 3.786, 2.78, 3.62, 0.416);
  cube(root, 4.86, 3.44, 2, 1.29, 0.394, 1.49, red);
  for (const s of sides) {
    const carriage = group(
      root,
      4.86,
      3.514,
      2 + s * 0.765,
      s > 0 ? 0 : Math.PI,
    );
    cube(carriage, 0, 0, 0, 1.557, 0.592, 0.102, frame, false);
    labelFace(carriage, "stripe", 0, -0.173, 0.06, 1.486, 0.183);
    labelFace(carriage, "service", 0, 0.104, 0.062, 0.703, 0.164);
    for (const k of sides) {
      tube(carriage, 0.594 * k, 0.092, 0.063, 0.131, 0.104, black).rotation.x =
        half;
      tube(carriage, 0.594 * k, 0.092, 0.121, 0.074, 0.055, zinc).rotation.x =
        half;
    }
    cable(
      root,
      [
        [4.62, 3.286, 2 + s * 0.42],
        [4.62, 2.813, 2 + s * 0.116],
        [5.18, 3.28, 2 + s * 0.414],
      ],
      0.024,
      black,
    );
  }
  cube(root, 4.637, 2.775, 2, 0.243, 0.228, 0.381, ochre);
  cable(
    root,
    [
      [4.62, 2.722, 2],
      [4.59, 2.51, 2],
      [4.786, 2.52, 2],
      [4.81, 2.61, 2],
    ],
    0.043,
    zinc,
  );
}

function roomFloor(shell, w, d, hangar, x, z, colliders) {
  const n = 1024;
  const diffuse = canvasMap(n, n, (c) => {
    c.scale(n / w, n / d);
    c.translate(w / 2, d / 2);
    const texture = maps.get("slab").image;
    for (let i = 0; i < w; i += 5.4)
      for (let j = 0; j < d; j += 5.4)
        c.drawImage(texture, i - w / 2, j - d / 2, 5.406, 5.406);
    const span = w * 0.14;
    c.fillStyle = "#dba73ebd";
    for (const s of sides) {
      c.fillRect(s * span, -d / 2, 0.096, d);
      c.fillRect(s * (w * 0.5 - 1.95), -d * 0.44, 0.066, d * 0.88);
      for (let j = 0; j < d - 2; j++)
        c.fillRect(s * (span + 0.185), -d / 2 + 1 + j, 0.094, 0.51);
      c.fillRect(s * (w * 0.285) - w * 0.105, -d * 0.234, w * 0.21, 0.084);
    }
    c.save();
    c.font = "900 1.45px Arial";
    c.textAlign = "center";
    c.fillStyle = "#e6debbc3";
    c.fillText(hangar ? "H   03" : "01", 0, d * 0.149);
    c.restore();
    traffic(c, w, d);
    c.fillStyle = "rgba(4,14,20,.23)";
    c.fillRect(-w / 2, -d / 2, w, d);
    c.globalCompositeOperation = "screen";
    for (const s of sides)
      for (let j = 0; j < 4; j++) {
        const u = s * w * 0.27,
          v = -d * 0.38 + j * d * 0.25;
        const g = c.createRadialGradient(u, v, 0.1, u, v, w * 0.275);
        g.addColorStop(0, "#e5fbf06f");
        g.addColorStop(0.34, "#cdebe43a");
        g.addColorStop(1, "#aecbb900");
        c.fillStyle = g;
        c.fillRect(-w / 2, -d / 2, w, d);
      }
    // Bands of warm light filtered through the west clerestory.
    c.save();
    c.translate(-w / 2, 5.35);
    c.transform(1, 1.28, 0, 1, 0, 0);
    const bays = hangar ? 8 : 5;
    for (let i = 0; i < bays; i++) {
      if (i === 1 || i === bays - 1) continue;
      const v = -d / 2 + (i * d) / bays;
      for (let k = 0; k < 4; k++) {
        c.fillStyle = "#ffdfa359";
        c.fillRect(
          3.83,
          v + 0.088 + (k * d) / bays / 4,
          1.14,
          d / bays / 4 - 0.142,
        );
        c.fillRect(
          5.059,
          v + 0.088 + (k * d) / bays / 4,
          0.72,
          d / bays / 4 - 0.142,
        );
      }
    }
    c.restore();
    c.globalCompositeOperation = "source-over";
    for (const b of colliders) {
      if (
        b.minY > 0.1 ||
        b.minX > x + w / 2 ||
        b.minZ > z + d / 2 ||
        b.maxX < x - w / 2 ||
        b.maxZ < z - d / 2
      )
        continue;
      for (let j = 1; j <= 7; j++) {
        const pad = j * 0.108;
        c.fillStyle = "rgba(5,11,11," + (0.214 - 0.026 * j) + ")";
        c.fillRect(
          b.minX - x - pad,
          b.minZ - z - pad,
          b.maxX - b.minX + 2 * pad,
          b.maxZ - b.minZ + 2 * pad,
        );
      }
    }
  });
  const m = sealedFloor(diffuse, w, d);
  const floor = new T.Mesh(new T.PlaneGeometry(w, d), m);
  floor.rotation.x = -half;
  floor.position.y = 0.028;
  floor.receiveShadow = true;
  shell.add(floor);
}

export function fitOut(scene, room, colliders, solid) {
  const { minX, maxX, minZ, maxZ } = room;
  const w = maxX - minX,
    d = maxZ - minZ,
    x = (maxX + minX) / 2,
    z = (maxZ + minZ) / 2,
    hangar = w > 15;
  const interior = group(scene, x, 0, z);
  function obstacle(u, v, width, height, depth) {
    solid(x + u, z + v, width, height, depth, "metal");
  }
  const base = finish("patina", 0x506069, 2.6);
  cube(interior, 0, 4.43, 0, w - 0.38, 0.064, d - 0.36, base, false);
  cube(interior, 0, 0.52, -d / 2 + 0.302, w - 0.35, 1, 0.057, base);
  cube(interior, 0, 1.061, -d / 2 + 0.313, w - 0.43, 0.099, 0.071, ochre);
  for (const s of sides) {
    const a = s * (w * 0.5 - 0.322),
      panels = hangar ? 8 : 5;
    const wall = group(interior, a, 0, 0, -s * half);
    cube(wall, 0, 0.525, 0, d - 0.4, 1, 0.066, base);
    cube(wall, 0, 1.077, 0, d - 0.46, 0.099, 0.094, ochre);
    for (let j = 0; j < panels; j++) {
      const offset = ((j + 0.5) / panels - 0.5) * d;
      cube(
        wall,
        offset - (d / panels) * 0.5,
        2.26,
        0.044,
        0.16,
        4.38,
        0.127,
        frame,
      );
      if (j === 1 || j === panels - 1) continue;
      labelFace(wall, "glass", offset, 2.94, 0.061, d / panels - 0.22, 1.15);
      for (let k = -1; k <= 1; k++)
        cube(
          wall,
          offset + ((k * d) / panels) * 0.245,
          2.94,
          0.077,
          0.054,
          1.19,
          0.049,
          zinc,
          false,
        );
      for (const h of [2.37, 3.04, 3.51])
        cube(
          wall,
          offset,
          h,
          0.1,
          d / panels - 0.17,
          0.069,
          0.12,
          frame,
          false,
        );
      for (let k = 0; k < 8; k++)
        cube(
          wall,
          offset,
          2.437 + k * 0.143,
          0.066,
          d / panels - 0.19,
          0.026,
          0.128,
          zinc,
          false,
        ).rotation.x = -0.33;
    }
    for (let i = 0; i < panels; i++) {
      const t = (i / panels - 0.5) * d;
      cube(wall, t, 4.109, 0.29, 0.072, 0.085, 0.574, zinc, false);
      cable(
        wall,
        [
          [t, 4.11, 0.54],
          [t + (d / panels) * 0.5, 3.83, 0.64],
          [t + d / panels, 4.11, 0.54],
        ],
        0.026,
        black,
        8,
      );
    }
    const over = group(interior, s * w * 0.377, 0, d * 0.5 - 0.371, Math.PI);
    cube(over, 0, 1.61, 0, 0.626, 1.182, 0.159, frame);
    sign(over, "!", 0, 1.78, 0.088, 0.236, 0.252, 0, "#eeb955", "#252622");
    tube(over, 0.13, 3.136, 0.037, 0.032, 2.106, zinc);
    lamp(over, 0.187, 1.992, 0.092, 0x82ffd9, 0.35);
  }
  if (hangar) {
    hoist(interior, w, d);
    for (const s of sides)
      for (const j of [-1, 1])
        rack(interior, s * 9.854, 4.87 + j * 2.28, s, obstacle, true);
    lockers(interior, 7.88, -10.81, 0, obstacle);
    workbench(interior, 0.09, -10.616, obstacle);
    for (const s of sides) {
      sign(
        interior,
        s === 1 ? "SERVICE   /   03" : "FREIGHT   /   02",
        s * 6.96,
        3.18,
        -11.151,
        5.54,
        0.851,
      );
      cube(interior, s * 6.96, 3.773, -11.01, 5.574, 0.051, 0.48, frame);
    }
  } else {
    workbench(interior, 0, -6.51, obstacle);
    lockers(interior, -3.53, -6.71, 0, obstacle);
    rack(interior, -4.545, -3.38, -1, obstacle, false);
    sign(interior, "WATCH   /   01", 0, 2.723, -7.196, 2.637, 0.496);
  }
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const v = -d / 2 + 0.397;
      const t = s * (w * 0.136 + i * 0.161);
      cable(
        interior,
        [
          [t, hangar ? 1.917 : 2.156, v],
          [t, 3.425, v],
          [t + s * 0.24, 3.732, v],
          [s * (w / 2 - 0.49), 3.732, v],
        ],
        0.043,
        i === 2 ? ochre : zinc,
      );
    }
  const detail = batchScenery(interior, null, true);
  // Calculate contact shadows after all solid objects in this room exist.
  roomFloor(interior, w, d, hangar, x, z, colliders);
  return (camera, high) => {
    const p = camera.position;
    interior.visible = (p.x - x) ** 2 + (p.z - z) ** 2 < (high ? 68 : 48) ** 2;
    if (interior.visible) detail(camera, high);
  };
}

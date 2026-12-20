import { noise } from "./ground.js?rev=20261220-r1";
import { span } from "./line-span.js?rev=20261220-r1";
import {
  group,
  watchGlass,
  finish,
  sign,
  cube,
  tube,
  beam,
  cable,
  lamp,
  sides,
  half,
} from "./scenery.js?rev=20261220-r1";
import { tile, stencilMap } from "./art.js?rev=20261220-r1";
import { rng } from "./core.js?rev=20261220-r1";
import { stationDetails } from "./service-bay.js?rev=20261220-r1";
import { labelFace } from "./workshop-art.js?rev=20261220-r1";
import { plate } from "./yard-finish.js?rev=20261220-r1";

const T = window.THREE;
const steel = 0x555952,
  zinc = 0x898d83,
  shadow = 0x202526,
  yellow = 0xe19c46,
  red = 0xa44932;
const navy = "#213439";
const fluorescent = new T.MeshBasicMaterial({ color: 0xe9f4e0 });
function fence(parent, a, b, y, h) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.ceil(length / 1.9);
  for (let i = 0; i <= n; i++)
    tube(
      parent,
      a[0] + ((b[0] - a[0]) * i) / n,
      y + h * 0.5,
      a[1] + ((b[1] - a[1]) * i) / n,
      0.028,
      h,
      zinc,
    );
  for (const offset of [0.49, 1])
    beam(
      parent,
      [a[0], y + h * offset, a[1]],
      [b[0], y + h * offset, b[1]],
      0.031,
      zinc,
    );
}
function outsideUnit(p, x, y, z, s = 1) {
  const unit = group(p, x, y, z);
  unit.scale.setScalar(s);
  cube(unit, 0, 0.44, 0, 1.42, 0.89, 0.8, finish("patina", 0xb3aa94, 1.7));
  cube(unit, 0, 0.9, 0, 1.51, 0.054, 0.84, steel);
  cube(unit, -0.19, 0.45, 0.407, 0.81, 0.73, 0.03, shadow);
  for (let i = 0; i < 11; i++)
    cube(
      unit,
      -0.19,
      0.12 + i * 0.067,
      0.446,
      0.83,
      0.023,
      0.08,
      zinc,
      false,
    ).rotation.x = 0.32;
  cube(unit, 0.475, 0.46, 0.416, 0.39, 0.74, 0.047, steel);
  sign(unit, "!", 0.475, 0.58, 0.447, 0.135, 0.135, 0, "#ffb945", "#252623");
  for (const a of sides) {
    cube(unit, a * 0.42, 0.04, 0, 0.14, 0.1, 0.9, shadow);
    tube(unit, a * 0.48, -0.26, 0, 0.057, 0.62, zinc);
  }
}
function antenna(p, x, y, z, h = 4) {
  tube(p, x, y + h * 0.5, z, 0.071, h, steel);
  for (let j = 0; j < 5; j++)
    tube(p, x, y + h * (0.5 + j * 0.108), z, 0.077, h * 0.051, red);
  for (const s of sides) {
    beam(p, [x, y + h * 0.85, z], [x + s * 0.84, y + h * 0.85, z], 0.025, zinc);
    cube(p, x + s * 0.81, y + h * 0.79, z, 0.22, h * 0.3, 0.13, 0xaaa99d);
  }
  lamp(p, x, y + h + 0.05, z, 0xff3b12, 1.4);
}

export function freight(parent, x, z, w, d, color, id) {
  const stack = group(parent, x, 0, z);
  const sideColor = finish("oxide", color, 3.65);
  const rim = finish("patina", color, 2.8);
  for (const s of sides) {
    const pod = group(stack, s * w * 0.25, 0, 0);
    const width = w * 0.5 - 0.026;
    cube(pod, 0, 1.555, 0, width - 0.09, 2.92, d - 0.12, sideColor);
    for (const dir of sides) {
      for (const t of sides) {
        cube(
          pod,
          dir * (width * 0.5 - 0.065),
          1.55,
          t * (d * 0.5 - 0.063),
          0.133,
          3.1,
          0.144,
          rim,
        );
        for (const h of [0.09, 3.015]) {
          cube(
            pod,
            dir * (width * 0.5 - 0.065),
            h,
            t * (d * 0.5 - 0.06),
            0.156,
            0.18,
            0.169,
            steel,
          );
          cube(
            pod,
            dir * (width * 0.5 - 0.062),
            h,
            t * (d * 0.5 + 0.026),
            0.071,
            0.064,
            0.004,
            shadow,
            false,
          );
        }
      }
      for (const y of [0.077, 3.035])
        cube(pod, dir * (width * 0.5 - 0.053), y, 0, 0.117, 0.148, d, rim);
      const doors = group(pod, 0, 0, dir * d * 0.5, dir === 1 ? 0 : Math.PI);
      cube(doors, 0, 1.55, -0.047, width - 0.21, 2.95, 0.057, shadow);
      for (const t of sides) {
        const door = group(doors, t * width * 0.235, 0, 0);
        cube(door, 0, 1.54, 0, width * 0.433, 2.88, 0.043, rim);
        for (let j = 0; j < 7; j++)
          cube(
            door,
            0,
            0.245 + j * 0.426,
            0.029,
            width * 0.39,
            0.092,
            0.044,
            rim,
            false,
          );
        for (const u of sides) {
          const px = u * width * 0.119;
          tube(door, px, 1.534, 0.087, 0.0245, 2.89, zinc);
          for (const h of [0.16, 0.6, 1.52, 2.48, 2.9])
            cube(door, px, h, 0.087, 0.107, 0.083, 0.079, steel, false);
          cube(
            door,
            px - t * 0.13,
            0.97,
            0.118,
            0.31,
            0.047,
            0.038,
            zinc,
            false,
          ).rotation.z = 0.096 * t;
        }
        for (const h of [0.42, 1.53, 2.67])
          cube(door, t * width * 0.2, h, 0.041, 0.192, 0.151, 0.065, steel);
        if (t === 1) {
          sign(
            door,
            "AFBU  30" + id + "  2",
            0,
            2.14,
            0.06,
            0.53,
            0.121,
            0,
            "#263434",
          );
          sign(door, "45 G1", 0, 1.951, 0.06, 0.27, 0.11, 0, "#263434");
          sign(
            door,
            "///",
            0,
            0.54,
            0.066,
            0.41,
            0.22,
            0,
            "#211f1b",
            "#f4bb62",
          );
        } else sign(door, "AF", 0, 2.18, 0.066, 0.42, 0.45, 0, "#283635");
      }
      for (const h of [0.06, 3.038])
        cube(doors, 0, h, 0, width, 0.125, 0.114, rim);
    }
    sign(
      pod,
      "A F   /   I N T E R M O D A L",
      s * (width * 0.5 - 0.04),
      2.4,
      -s * d * 0.16,
      3.2,
      0.44,
      s * half,
      navy,
    );
    sign(
      pod,
      "0" + id,
      s * (width * 0.5 - 0.039),
      1.91,
      s * d * 0.33,
      0.67,
      0.58,
      s * half,
      navy,
    );
    sign(
      pod,
      "///",
      s * (width * 0.5 - 0.038),
      0.37,
      s * d * 0.33,
      1.43,
      0.19,
      s * half,
      "#242523",
      "#df9a45",
    );
  }
}

// The central port uses letters in close operations and building numbers
// on the full chain. The relay remains an objective, but changes from B to D.
function siteSign(parent, close, wide, ...shape) {
  if (close === wide) return sign(parent, close, ...shape);
  for (const large of [false, true]) {
    const plate = sign(parent, large ? wide : close, ...shape);
    plate.userData.dynamic = true;
    plate.userData.largeField = large;
    plate.visible = !large;
  }
}

export function station(
  parent,
  x,
  z,
  w,
  d,
  hangar,
  title,
  marker = hangar ? "C" : "A",
) {
  const shell = group(parent, x, 0, z);
  const heading = stationDetails(shell, w, d, hangar, title);
  const wall = finish("bunker", hangar ? 0xe2ebe3 : 0xfff1d0, 5.6);
  const roof = finish("oxide", hangar ? 0x849796 : 0x9d9c8d);
  const skirt = finish("patina", hangar ? 0x45585c : 0x43616a, 2.3);
  const glass = watchGlass();
  const lip = d / 2 + 0.3,
    front = group(shell, 0, 0, lip);
  cube(shell, 0, 4.63, 0, w + 1, 0.34, d + 1, roof);
  cube(shell, 0, 2.25, -d / 2, w, 4.5, 0.55, wall);
  for (const s of sides) {
    cube(shell, (s * w) / 2, 2.25, 0, 0.55, 4.5, d, wall);
    cube(shell, s * w * 0.32, 2.25, d * 0.5, w * 0.36, 4.5, 0.55, wall);
    const side = group(shell, s * (w * 0.5 + 0.278), 0, 0, s * half);
    cube(side, 0, 0.474, 0, d + 0.4, 0.92, 0.052, skirt);
    cube(side, 0, 1.015, 0.01, d + 0.4, 0.146, 0.052, hangar ? yellow : red);
    const n = hangar ? 8 : 5;
    for (let j = 0; j <= n; j++) {
      const p = -d / 2 + (d * j) / n;
      cube(side, p, 2.24, 0.052, 0.19, 4.5, 0.168, steel);
      if (j < n) {
        const col = p + (d / n) * 0.5;
        if (j === 1 || j === n - 1) {
          cube(side, col, 2.78, 0, d / n - 0.14, 2.914, 0.053, roof);
          sign(
            side,
            hangar ? "03" : "01",
            col,
            2.85,
            0.041,
            1.39,
            1.46,
            0,
            navy,
          );
          continue;
        }
        cube(side, col, 2.94, 0.03, d / n - 0.22, 1.15, 0.066, glass);
        for (let k = -1; k <= 1; k++)
          cube(
            side,
            col + ((k * d) / n) * 0.245,
            2.94,
            0.079,
            0.052,
            1.19,
            0.049,
            zinc,
            false,
          );
        for (const h of [2.37, 3.04, 3.51])
          cube(side, col, h, 0.1, d / n - 0.17, 0.06, 0.12, zinc, false);
        cube(side, col, 3.67, 0.21, d / n, 0.075, 0.6, skirt).rotation.x = 0.14;
      }
    }
    for (const a of sides) {
      tube(side, a * (d / 2 - 0.22), 2.25, 0.18, 0.066, 4.5, zinc);
      for (const y of [0.45, 2.23, 3.96])
        tube(side, a * (d / 2 - 0.22), y, 0.18, 0.085, 0.103, shadow);
    }
    // Inset ducts and strip lights do not narrow the old doorway.
    for (const y of [3.6, 3.86])
      beam(
        shell,
        [s * (w * 0.5 - 0.5), y, -d * 0.47],
        [s * (w * 0.5 - 0.5), y, d * 0.47],
        0.08,
        steel,
      );
    for (let j = 0; j < 4; j++) {
      const z = -d * 0.38 + j * d * 0.25;
      cube(shell, s * w * 0.27, 4.23, z, 0.31, 0.19, 2.1, steel);
      cube(
        shell,
        s * w * 0.27,
        4.125,
        z,
        0.21,
        0.032,
        1.92,
        fluorescent,
        false,
      );
      cube(shell, s * w * 0.25, 4.395, z, w * 0.48, 0.17, 0.12, shadow, false);
    }
    const offset = s * w * 0.32;
    cube(front, offset, 1.06, 0, w * 0.36, 2.1, 0.058, skirt);
    cube(front, offset, 2.15, 0, w * 0.36, 0.11, 0.076, hangar ? yellow : red);
    cube(front, offset, 3.285, 0, w * 0.36, 2, 0.064, roof);
    const ventWidth = Math.min(w * 0.21, 2.27);
    cube(
      front,
      offset,
      0.918,
      0.067,
      ventWidth + 0.127,
      1.172,
      0.131,
      shadow,
      false,
    );
    plate(front, "vent", offset, 0.887, 0.141, ventWidth, 1.013);
    cube(
      front,
      offset,
      1.516,
      0.125,
      ventWidth + 0.25,
      0.088,
      0.269,
      zinc,
      false,
    );
    for (const k of sides) {
      const side = offset + k * (w * 0.18 - 0.359);
      cube(front, side, 2.205, 0.039, 0.129, 4.363, 0.137, steel, false);
      for (const h of [0.346, 2.092, 3.9])
        cube(front, side, h, 0.093, 0.194, 0.082, 0.101, zinc, false);
    }
    if (hangar)
      plate(front, "fan", offset + s * 2.223, 1.137, 0.067, 1.446, 1.446);
    labelFace(front, "caution", offset, 1.806, 0.051, 0.855, 0.216);
    cube(front, s * w * 0.14, 1.69, 0.055, 0.137, 3.38, 0.21, zinc);
    labelFace(
      front,
      "stripe",
      s * w * 0.14,
      1.28,
      0.169,
      1.51,
      0.134,
    ).rotation.z = s * half;
    siteSign(
      front,
      s === -1 ? marker : "AF",
      s === -1 ? (hangar ? "03" : "01") : "AF",
      offset,
      3.207,
      0.046,
      1.12,
      1.11,
      0,
      navy,
    );
    cube(front, s * w * 0.17, 3.665, 0.16, 0.31, 0.32, 0.36, shadow);
    lamp(front, s * w * 0.17, 3.65, 0.374, 0xffa442, 1.55);
    cube(shell, 0, 4.47, s * (d * 0.5 + 0.438), w + 0.93, 0.36, 0.16, skirt);
    cube(shell, s * (w * 0.5 + 0.4), 4.55, 0, 0.24, 0.34, d + 0.56, skirt);
  }
  cube(shell, 0, 3.95, d * 0.5, w * 0.28, 1.1, 0.55, wall);
  sign(front, title, 0, 3.91, 0.064, w * 0.291, 0.54, 0, "#23383b");
  cube(front, 0, 4.33, 0.47, w * 0.404, 0.17, 1.4, steel);
  cube(front, 0, 4.23, 0.946, w * 0.39, 0.094, 0.23, yellow);
  if (hangar) {
    // Long barrel vault with real roof ribs; same ground-level playable envelope.
    const r = w * 0.512;
    const g = new T.CylinderGeometry(r, r, d + 1, 36, 1, false, -half, Math.PI);
    const cap = new T.Mesh(g, roof);
    cap.rotation.x = -half;
    cap.scale.z = 0.37;
    cap.position.y = 4.79;
    cap.castShadow = cap.receiveShadow = true;
    shell.add(cap);
    for (let j = 0; j <= 10; j++) {
      const z = -d * 0.5 + j * d * 0.1,
        pts = [];
      for (let a = 0; a <= 24; a++)
        pts.push([
          Math.cos((a * Math.PI) / 24) * r,
          4.8 + Math.sin((a * Math.PI) / 24) * r * 0.37,
          z,
        ]);
      cable(shell, pts, 0.085, zinc, 32);
    }
    for (const s of sides) {
      const rear = group(
        shell,
        0,
        0,
        s * (d * 0.5 + 0.52),
        s === 1 ? 0 : Math.PI,
      );
      sign(rear, "03   /   " + heading, 0, 6.52, 0, 7.77, 1.48, 0, navy);
      sign(rear, "///", 0, 5.54, 0, 7.77, 0.19, 0, "#222327", "#e89931");
      lamp(rear, 0, 9.04, 0, 0xff4522, 1.65);
    }
  } else {
    cube(shell, 0, 6.06, -0.8, w * 0.68, 2.69, d * 0.49, wall);
    cube(
      shell,
      0,
      6.73,
      -0.8,
      w * 0.714,
      1.076,
      d * 0.514,
      watchGlass(0x21333c, 5),
    );
    for (const s of sides)
      for (let k = -3; k <= 3; k++) {
        cube(
          shell,
          k * 1.196,
          6.7,
          -0.8 + s * d * 0.26,
          0.095,
          1.19,
          0.12,
          zinc,
        );
        cube(
          shell,
          s * w * 0.36,
          6.7,
          -0.8 + k * 1.185,
          0.12,
          1.19,
          0.095,
          zinc,
        );
      }
    cube(shell, 0, 7.43, -0.8, w * 0.8, 0.33, d * 0.6, skirt);
    cube(shell, 0, 7.54, -0.8, w * 0.81, 0.082, d * 0.608, wall);
    antenna(shell, -2.3, 7.5, 0.5, 4.94);
    outsideUnit(shell, 2.43, 4.875, 4.23);
    outsideUnit(shell, 0.8, 4.875, 4.23);
    fence(shell, [-w * 0.46, d * 0.478], [w * 0.46, d * 0.478], 4.83, 1.1);
    sign(front, heading, 0, 5.61, -4.413, 4.2, 0.54);
  }
}

export function relay(parent) {
  const p = group(parent, 0, 0, -8),
    redWhite = [0xe2ddcb, 0xae4530];
  cube(p, 0, 0.32, 0, 2.8, 0.66, 2.8, finish("bunker"));
  for (const s of sides)
    for (const t of sides) {
      tube(p, s * 0.8, 0.87, t * 0.8, 0.18, 0.55, steel);
      for (let j = 0; j < 8; j++)
        tube(
          p,
          s * 0.8,
          1.69 + 2 * j,
          t * 0.8,
          0.083,
          2.02,
          redWhite[Math.floor(j / 2) % 2],
        );
    }
  for (let k = 0; k < 4; k++) {
    const side = group(p, 0, 0, 0, k * half);
    for (let j = 0; j < 8; j++) {
      const y = 0.81 + j * 2,
        c = redWhite[Math.floor(j / 2) % 2];
      for (const s of sides)
        beam(side, [s * 0.8, y, 0.8], [-s * 0.8, y + 2, 0.8], 0.036, c, true);
      cube(side, 0, y, 0.8, 1.6, 0.061, 0.08, c);
    }
  }
  for (let j = 0; j < 36; j++)
    cube(p, 0.5, 0.82 + 0.404 * j, 0.947, 0.54, 0.036, 0.047, steel, false);
  for (const x of [0.23, 0.77]) tube(p, x, 7.868, 0.958, 0.027, 14.35, zinc);
  for (const y of [7.22, 15.42]) {
    cube(p, 0, y, 0, 3.28, 0.23, 3.24, steel);
    for (let a = 0; a < 4; a++) {
      const q = group(p, 0, y, 0, a * half);
      fence(q, [-1.56, 1.56], [1.56, 1.56], 0, 0.97);
      if (y === 7.22)
        siteSign(
          q,
          "B   /   RELAY",
          "D   /   RELAY",
          0,
          -0.33,
          1.68,
          2.35,
          0.66,
          0,
          "#943f26",
        );
    }
  }
  for (const s of sides) {
    cube(p, s * 1.14, 12.93, 0, 0.17, 2.41, 0.53, 0xc7c8b9);
    antenna(p, s * 1.46, 15.47, -1.39, 3.28);
  }
  tube(p, 0, 16.7, 0, 0.36, 2.42, zinc);
  const rotator = group(p, 0, 18.06, 0);
  rotator.userData.dynamic = true;
  const dish = group(rotator);
  dish.rotation.x = -0.41;
  const shell = new T.SphereGeometry(2.86, 40, 14, 0, Math.PI * 2, 0, half);
  shell.rotateX(-half);
  shell.scale(1, 1, 0.34);
  const paint = tile("patina", 0xc4c6bc);
  const bowl = new T.Mesh(shell, paint);
  bowl.material.side = T.DoubleSide;
  bowl.castShadow = bowl.receiveShadow = true;
  dish.add(bowl);
  for (let i = 0; i < 12; i++) {
    const x = 2.85 * Math.sin((i * Math.PI) / 6),
      y = 2.85 * Math.cos((i * Math.PI) / 6);
    cable(
      dish,
      [
        [0, 0, -1.04],
        [0.56 * x, 0.56 * y, -0.84],
        [x, y, 0.004],
      ],
      0.035,
      steel,
      9,
    );
    if (i % 3 === 0)
      beam(dish, [x * 0.94, y * 0.94, -0.32], [0, 0, 1.69], 0.023, zinc);
  }
  tube(dish, 0, 0, 1.88, 0.165, 0.53, red).rotation.x = half;
  lamp(dish, 0, 2.86, 0, 0xff661d, 1.35);
  return rotator;
}

export function checkpoint(parent, x, z, flip = false) {
  const p = group(parent, x, 0, z, flip ? Math.PI : 0);
  for (const s of sides) {
    const col = group(p, s * 5.75, 0, 0);
    tube(col, 0, 2.49, 0, 0.11, 4.98, steel);
    cube(col, 0, 0.42, 0, 0.55, 0.84, 0.55, finish("bunker"));
    tube(col, 0, 1.09, 0, 0.136, 0.48, yellow);
    for (const h of [1.39, 1.82, 2.25])
      tube(col, 0, h, 0, 0.125, 0.16, 0xdbc89f);
    for (const y of [3.9, 4.8])
      beam(col, [0, y, 0], [-s * 1.54, 4.8, 0], 0.082, steel, true);
    cube(col, 0, 5.36, 0.02, 0.23, 1.3, 0.23, steel);
    lamp(col, 0, 6.07, 0.01, 0xff481f, 1.18);
    sign(col, "///", 0, 0.55, 0.281, 0.41, 0.31, 0, "#211e1a", "#f7b44c");
  }
  for (const z of [-0.18, 0.18]) cube(p, 0, 5.01, z, 11.8, 0.157, 0.108, zinc);
  for (let j = 0; j <= 12; j++)
    cube(p, -5.7 + j * 0.949, 5.487, 0, 0.084, 1, 0.079, zinc);
  cube(p, 0, 5.94, 0, 11.57, 0.086, 0.16, steel);
  const panel = group(p);
  for (const s of sides) {
    const front = group(panel, 0, 0, 0.262 * s, s === 1 ? 0 : Math.PI);
    sign(
      front,
      flip ? "GARRISON   /   02" : "ALLIED   /   01",
      0,
      5.503,
      0,
      5.84,
      1.17,
      0,
      flip ? "#74372a" : "#243d42",
    );
    for (const k of sides)
      sign(
        front,
        "///",
        k * 4.29,
        5.472,
        0,
        1.99,
        0.59,
        0,
        "#232621",
        "#d1994c",
      );
  }
}

export function utilities(root, x, z, h = 8.2) {
  const p = group(root, x, 0, z),
    s = x > 0 ? 1 : -1;
  tube(p, 0, h / 2, 0, 0.122, h, steel);
  tube(p, 0, 0.58, 0, 0.21, 1.16, 0x2f3535);
  for (let i = 0; i < 3; i++)
    tube(p, 0, 0.27 + 0.32 * i, 0, 0.22, 0.132, yellow);
  for (const y of [h - 0.12, h - 1.01]) {
    cube(p, 0, y, 0, 2.44, 0.108, 0.115, zinc);
    for (const k of [-1, 0, 1]) {
      tube(p, k, y + 0.17, 0, 0.062, 0.31, inkColor);
      for (let j = 0; j < 3; j++)
        tube(p, k, y + 0.12 + 0.059 * j, 0, 0.093, 0.032, shadow);
    }
  }
  beam(p, [0, h - 2, 0], [-s * 2.2, h - 1.62, 0], 0.041, zinc);
  beam(p, [0, h - 2.67, 0], [-s * 1.6, h - 1.72, 0], 0.023, steel);
  cube(p, -s * 2.34, h - 1.63, 0, 0.72, 0.176, 0.36, shadow);
  cube(p, -s * 2.34, h - 1.734, 0, 0.658, 0.062, 0.31, 0xecd099, false);
  lamp(p, -s * 2.34, h - 1.799, 0, 0xffbe72, 1.4);
  cube(p, s * 0.222, 2.73, 0, 0.35, 0.69, 0.45, zinc);
  sign(p, "!", s * 0.222, 2.79, 0.235, 0.18, 0.285, 0, "#ffc459", "#171814");
  cable(
    p,
    [
      [s * 0.28, 2.43, 0],
      [s * 0.15, 2.21, 0],
      [0, 2.29, 0],
      [-s * 0.12, 2.59, 0],
      [-s * 0.12, h - 1, 0],
    ],
    0.035,
    shadow,
    16,
  );
}
const inkColor = 0x8e8f80;
export function wires(root, a, b) {
  for (let j = 0; j < 4; j++) {
    const offset = [-1, 0, 1, -1][j],
      y = j === 3 ? -0.88 : 0;
    span(
      root,
      [
        [a[0] + offset, a[2] + 0.19 + y, a[1]],
        [
          (a[0] + b[0]) * 0.5 + offset + 0.26,
          (a[2] + b[2]) * 0.5 - 1.29 + y + (j % 2) * 0.19,
          (a[1] + b[1]) * 0.5,
        ],
        [b[0] + offset, b[2] + 0.19 + y, b[1]],
      ],
      0.023,
    );
  }
}

export function pad(root, x, z) {
  const floor = tile("slab", 0xeeeeee);
  floor.map = floor.map.clone();
  floor.map.repeat.setScalar(5);
  floor.map.needsUpdate = true;
  const slab = new T.Mesh(new T.CylinderGeometry(11.5, 11.5, 0.125, 80), floor);
  slab.position.set(x, 0.055, z);
  slab.receiveShadow = true;
  root.add(slab);
  const map = stencilMap("pad-stencil", 1024, 1024, (c) => {
    c.translate(512, 512);
    c.strokeStyle = "#ead2a1";
    c.lineWidth = 15;
    c.beginPath();
    c.arc(0, 0, 443, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "#e0a343";
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillRect(-4, -493, 8, 28);
    }
    c.fillStyle = "#e6e1ce";
    c.font = "900 473px Arial";
    c.textAlign = "center";
    c.fillText("H", 0, 162);
    c.font = "bold 56px Arial";
    c.fillText("AF    07", 0, 328);
    // Erode the painted stencil at two scales instead of stamping a
    // repeating grid of scratches onto the landing slab.
    const r = rng(117);
    const pix = c.getImageData(0, 0, 1024, 1024);
    for (let i = 0; i < 1024 * 1024; i++) {
      if (!pix.data[i * 4 + 3]) continue;
      const x = i % 1024,
        y = i >> 10;
      const wear =
        0.48 * noise(x * 0.039, y * 0.046) +
        0.29 * noise(x * 0.181, y * 0.185) +
        0.23 * r();
      const tone = 0.74 + 0.38 * noise(x * 0.012 + 6, y * 0.026);
      for (let k = 0; k < 3; k++) pix.data[i * 4 + k] *= tone;
      pix.data[i * 4 + 3] *= T.MathUtils.smoothstep(wear, 0.243, 0.509);
    }
    c.putImageData(pix, 0, 0);
    c.globalCompositeOperation = "destination-out";
    c.strokeStyle = "#0008";
    c.lineWidth = 1.25;
    for (let i = 0; i < 790; i++) {
      const x = r() * 1024 - 512,
        y = r() * 1024 - 512;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + r() * 7 - 2.4, y + r() * 21);
      c.stroke();
    }
  });
  map.encoding = T.sRGBEncoding;
  const marking = new T.Mesh(
    new T.PlaneGeometry(23, 23),
    new T.MeshStandardMaterial({
      map,
      transparent: true,
      opacity: 0.67,
      roughness: 0.61,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  marking.position.set(x, 0.124, z);
  marking.rotation.x = -half;
  marking.receiveShadow = true;
  root.add(marking);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      dx = x + 11.29 * Math.sin(a),
      dz = z + 11.29 * Math.cos(a);
    tube(root, dx, 0.18, dz, 0.148, 0.12, shadow);
    lamp(root, dx, 0.291, dz, 0xffa332, 0.96);
  }
}

// Beyond the playable shoreline: a deep-water port and fuel yard. No invisible
// interior blockers; these silhouettes sit outside the navigation limits.
export function harbour(root, solid) {
  for (const [x, z, a, h] of [
    [-91, -58, 0.64, 27],
    [91, 11, -1.1, 28],
    [70, -92, -0.5, 32],
    [-68, 92, 2.3, 23],
  ]) {
    solid(x, z, 9.1, 0.44, 8.2, "concrete");
    solid(x, z, 7.12, h * 0.725, 5.99, "metal", 0.36);
    solid(x, z, 12.33, 3.6, 6.48, "metal", h * 0.69);
    const p = group(root, x, 0, z, a);
    const paint = finish("patina", 0xb45d31, 3);
    cube(p, 0, -0.75, 0, 11.2, 2.26, 8.39, finish("bunker"));
    for (const side of sides) {
      const q = group(p, 0, 0, side * 2.4);
      for (const t of sides)
        beam(q, [t * 4, 0, 0], [t * 1.71, h * 0.72, 0], 0.62, paint, true);
      for (let i = 0; i < 6; i++) {
        const scale = h * 0.114,
          k = 4 - i * 0.38;
        for (const s of sides)
          beam(
            q,
            [s * k, scale * i, 0],
            [-s * (k - 0.38), scale * (i + 1), 0],
            0.195,
            red,
            true,
          );
      }
    }
    cube(p, 0, h * 0.716, 0, 7, 0.83, 6.2, steel);
    cube(p, 0, h * 0.72 + 1.636, -1.13, 3.3, 2.45, 2.45, 0xbab69f);
    cube(p, 0, h * 0.72 + 2.04, -1.13, 3.4, 1.2, 2.52, watchGlass(0x283c46, 4));
    cube(p, -6, h * 0.695, 0, 5.6, 2.6, 3.1, paint);
    const jib = group(p, 0, h * 0.77, 0);
    jib.rotation.z = 0.071;
    for (const s of sides) {
      for (const y of [0, 1.25])
        cube(jib, 5.5, y, s * 0.85, 34, 0.19, 0.17, red);
      for (let i = 0; i < 25; i++)
        beam(
          jib,
          [-11 + i * 1.33, (i % 2) * 1.25, s * 0.85],
          [-11 + (i + 1) * 1.33, (1 - (i % 2)) * 1.25, s * 0.85],
          0.106,
          red,
          true,
        );
      beam(p, [0, h * 0.73, s * 2], [1, h, s * 0.97], 0.251, red, true);
      span(
        p,
        [
          [1, h, s * 0.97],
          [21, h * 0.854, s * 0.85],
        ],
        0.049,
        true,
      );
      span(
        p,
        [
          [1, h, s * 0.97],
          [-9, h * 0.771, s * 0.85],
        ],
        0.049,
        true,
      );
    }
    for (const x of [13, 14])
      span(
        p,
        [
          [x, h * 0.779 + 1, 0],
          [x, h * 0.47, 0],
        ],
        0.031,
      );
    cube(p, 13.5, h * 0.48, 0, 1.54, 0.62, 0.53, red);
    lamp(p, 1, h + 0.18, 1, 0xff5d18, 2.34);
  }
  const tank = finish("patina", 0xe2dac8, 5);
  for (const [x, z] of [
    [-41, -91],
    [-26, -95],
    [92, -37],
    [91, -52],
    [-92, 15],
    [-91, 32],
    [29, 93],
  ]) {
    // Step the circular footprint so the corners remain walkable.
    for (const [w, d] of [
      [12.81, 5.48],
      [10.72, 9.3],
      [8.1, 11.32],
      [5.36, 12.86],
    ])
      solid(x, z, w, 9.43, d, "metal");
    tube(root, x, 4.65, z, 6.45, 9.3, tank, 42);
    for (const h of [0.53, 8.75, 9.2])
      tube(root, x, h, z, 6.48, 0.216, steel, 42);
    tube(root, x, 6.3, z, 6.48, 0.88, red, 42);
    tube(root, x, 9.7, z, 1, 0.82, steel);
    for (const a of sides)
      tube(root, x + a * 0.29, 5.07, z + 6.5, 0.048, 10.14, zinc);
    for (let j = 0; j < 23; j++)
      cube(root, x, j * 0.429, z + 6.5, 0.59, 0.05, 0.072, zinc, false);
    sign(root, "AF   /   FUEL", x, 4.15, z - 6.49, 3.7, 0.96, Math.PI, navy);
  }
}

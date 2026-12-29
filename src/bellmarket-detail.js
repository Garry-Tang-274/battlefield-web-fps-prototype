// Reuse one mosaic, two screen prints and the scenery palette across the
// district. The back-wall fittings leave both sides of every opening clear.
import { rng } from "./core.js?rev=20261229-r1";
import { canvasMap } from "./art.js?rev=20261229-r1";
import { cube, group, material, sides } from "./scenery.js?rev=20261229-r1";
import { MASONRY } from "./bellmarket-plan.js?rev=20261229-r1";

const T = window.THREE;
const rattan = 0xbd8b52,
  dark = 0x453f31,
  red = 0xb04427;
const print = [];
let floor, fruit;

function mosaic() {
  const map = canvasMap(
    512,
    512,
    (c, w, h) => {
      const r = rng(640);
      c.fillStyle = "#5e564d";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          c.save();
          c.translate(i * 64, j * 64);
          c.fillStyle = ["#d6c7ae", "#cec0a5", "#bdaf97", "#d1c8ae", "#c9bfa5"][
            Math.floor(5 * r())
          ];
          c.fillRect(1, 1, 62, 62);
          c.fillStyle = "#fff3cf88";
          c.fillRect(2, 2, 60, 1);
          c.fillRect(2, 2, 1, 60);
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.moveTo(2, 2);
            c.lineTo(14, 2);
            c.lineTo(2, 14);
            c.fillStyle = "#446262";
            c.fill();
            c.translate(64, 0);
            c.rotate(Math.PI / 2);
          }
          c.restore();
        }
      for (let i = 0; i < 22000; i++) {
        const light = i % 3 === 0;
        c.fillStyle = light ? "#fff3d928" : "#432b1c1a";
        c.fillRect(r() * w, r() * h, r() * 3, r() * 3);
      }
    },
    true,
  );
  map.encoding = T.sRGBEncoding;
  const mat = new T.MeshStandardMaterial({
    map,
    roughness: 0.69,
    envMapIntensity: 0.29,
  });
  mat.userData.metres = 4;
  return mat;
}

// Original screen-printed ferry adverts with faded ink and a ragged edge.
// They share one shape facing into the room, never the playable doorway.
function poster(even) {
  const map = canvasMap(384, 544, (c, w, h) => {
    const r = rng(941);
    const navy = "#183e47",
      ivory = "#f3e1b8",
      coral = "#de5e3c",
      sea = even ? "#46a09c" : "#48849d";
    c.fillStyle = ivory;
    c.fillRect(0, 0, w, h);
    c.fillStyle = navy;
    c.fillRect(13, 13, 358, 510);
    c.textAlign = "center";
    c.fillStyle = ivory;
    c.font = "900 37px Arial";
    c.fillText(even ? "SOUTH  PIER" : "BELL  LINE", w / 2, 74);
    c.font = "bold 18px Arial";
    c.fillText(
      even ? "南  码  头     /     01" : "钟  楼  专  线     /     05",
      w / 2,
      107,
    );
    const poly = (color, ...v) => {
      c.fillStyle = color;
      c.beginPath();
      for (let k = 0; k < v.length; k += 2) c.lineTo(v[k], v[k + 1]);
      c.fill();
    };
    c.fillStyle = sea;
    c.fillRect(30, 134, 324, 295);
    c.fillStyle = even ? ivory : "#ffae53";
    c.beginPath();
    c.arc(even ? 246 : 132, 221, 60, 0, Math.PI * 2);
    c.fill();
    poly(
      navy,
      30,
      272,
      108,
      217,
      192,
      299,
      245,
      273,
      307,
      230,
      354,
      258,
      354,
      324,
      30,
      324,
    );
    poly(ivory, 30, 323, 354, 305, 354, 328, 30, 336);
    if (even) {
      poly(coral, 112, 360, 176, 199, 176, 353);
      poly(ivory, 183, 354, 183, 193, 279, 350);
      poly(navy, 98, 366, 285, 356, 253, 386, 121, 386);
    } else {
      c.fillStyle = ivory;
      c.fillRect(208, 223, 49, 104);
      poly(coral, 197, 227, 231, 163, 270, 227);
      c.fillStyle = navy;
      c.beginPath();
      c.arc(232, 251, 17, 0, Math.PI * 2);
      c.fill();
      poly(ivory, 89, 358, 259, 345, 236, 370, 125, 378);
      poly(coral, 89, 365, 259, 351, 236, 379, 125, 387);
    }
    for (let j = 0; j < 18; j++) {
      c.fillStyle = j % 3 ? navy : ivory;
      c.fillRect(35 + r() * 233, 390 + r() * 32, r() * 75, 1 + r() * 3);
    }
    c.fillStyle = coral;
    c.fillRect(30, 444, 324, 60);
    c.fillStyle = ivory;
    c.font = "bold 26px Arial";
    c.fillText("07:20    →    18:40", 192, 484);
    for (let i = 0; i < 17000; i++) {
      c.fillStyle = i % 2 ? "#fff1c825" : "#51372023";
      c.fillRect(r() * w, r() * h, r() * 2.78, r() * 4);
    }
  });
  map.encoding = T.sRGBEncoding;
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.91,
    envMapIntensity: 0.4,
  });
}

export function fitRoom(g, shop, faces) {
  const { w, d, variant: n } = shop;
  cube(g, 0, -0.038, 0, w - 0.78, 0.1, d - 0.78, (floor ??= mosaic()), false);
  const edge = 0x346266;
  for (const s of sides) {
    cube(
      g,
      s * (w * 0.5 - 1.01),
      0.016,
      0,
      0.126,
      0.004,
      d - 2.02,
      edge,
      false,
    );
    cube(
      g,
      0,
      0.016,
      s * (d * 0.5 - 1.01),
      w - 1.88,
      0.004,
      0.126,
      edge,
      false,
    );
  }
  const shelf =
    faces.find((f) => f.kind === "wall") ??
    faces.find((f) => f.kind === "window");
  if (!shelf) return;
  const local = (f) =>
    group(g, f.x - shop.x, 0, f.z - shop.z, f.angle + Math.PI);
  const back = local(shelf);
  const offset = MASONRY * 0.5;
  const r = rng(321 + n);
  for (const side of sides) {
    const x = side * (shelf.span * 0.5 - 2.48);
    cube(back, x, 1.58, offset + 0.028, 2.7, 2.23, 0.07, dark, false);
    for (let s = 0; s < 4; s++) {
      const y = 0.57 + 0.508 * s;
      cube(back, x, y, offset + 0.105, 2.74, 0.072, 0.224, rattan, false);
      for (let j = -4; j <= 4; j++) {
        if (r() < 0.16) continue;
        const h = 0.192 + r() * 0.234;
        const tone = [0xd0a474, 0xe0c6a0, 0x678a76, red, 0x2b666e][
          Math.floor(5 * r())
        ];
        cube(
          back,
          x + j * 0.281,
          y + 0.036 + h * 0.5,
          offset + 0.13,
          0.231,
          h,
          0.144,
          tone,
          false,
        );
        if (r() < 0.72)
          cube(
            back,
            x + j * 0.281,
            y + 0.064 + h * 0.5,
            offset + 0.206,
            0.168,
            0.047,
            0.012,
            0xe3d1ab,
            false,
          );
      }
    }
    for (const s of sides)
      cube(
        back,
        x + s * 1.343,
        1.59,
        offset + 0.12,
        0.055,
        2.18,
        0.211,
        dark,
        false,
      );
  }
  // A pair of posters on the wall opposite the entry and a conduit above.
  for (const f of faces.filter((f) => f.kind === "door" || f.kind === "seal")) {
    const side = local(f);
    const x = (f.span / 2 - 2.08) * (f.side === "N" || f.side === "E" ? 1 : -1);
    const k = (n + (x > 0 ? 1 : 0)) % 2;
    cube(side, x, 1.98, offset + 0.034, 1.345, 1.87, 0.072, dark, false);
    cube(
      side,
      x,
      1.98,
      offset + 0.079,
      1.25,
      1.776,
      0.024,
      (print[k] ??= poster(k)),
      false,
    );
    cube(
      side,
      0,
      3.37,
      offset + 0.076,
      f.span - 0.99,
      0.039,
      0.037,
      0x82694b,
      false,
    );
  }
}

export function produce(g, x, z, n) {
  const r = rng(5716 + x * 83 + z * 47);
  const colours = [0xd4521a, 0xe6a62e, 0x82a345, 0xf2d05c, 0xb63525];
  fruit ??= new T.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 0.796;
    cube(g, u, 1.114, 0, 0.746, 0.086, 1.221, dark, false);
    for (const s of sides) {
      cube(g, u + s * 0.353, 1.176, 0, 0.034, 0.146, 1.222, rattan, false);
      cube(g, u, 1.178, s * 0.594, 0.695, 0.138, 0.035, rattan, false);
      cube(g, u, 1.187, s * 0.618, 0.224, 0.055, 0.022, dark, false);
    }
    const kind = (i + n) % colours.length;
    for (let a = -1; a <= 1; a++)
      for (let b = -2; b <= 2; b++) {
        const radius = 0.087 + 0.027 * r();
        const piece = new T.Mesh(fruit, material(colours[kind], 0.03, 0.8));
        piece.scale.set(radius, radius * (kind === 3 ? 1.26 : 0.98), radius);
        piece.position.set(
          u + a * 0.214 + (r() - 0.5) * 0.033,
          1.218 + radius * 0.3 + (a ? 0 : 0.022),
          b * 0.22 + (r() - 0.5) * 0.044,
        );
        piece.rotation.set(r() * 3, r() * 6, r() * 2);
        piece.receiveShadow = true;
        g.add(piece);
      }
  }
}

import { rng } from "./core.js?rev=20261229-r2";
import { fitRoom, produce } from "./bellmarket-detail.js?rev=20261229-r2";
import { canvasMap } from "./art.js?rev=20261229-r2";
import {
  group,
  cube,
  tube,
  lamp,
  sign,
  sides,
  half,
  finish,
  watchGlass,
} from "./scenery.js?rev=20261229-r2";
import {
  LEAF,
  CLEAR,
  MASONRY,
  STOREY,
  faces,
} from "./bellmarket-plan.js?rev=20261229-r2";
import {
  upperStoreys,
  facadeColors,
} from "./bellmarket-skyline.js?rev=20261229-r2";

const T = window.THREE;
const shadow = 0x242d2d,
  bronze = 0x604e39,
  cream = 0xf3e3bd;
const names = [
  "海 風   /   SALT",
  "花 房   FLEUR",
  "書 局   BOOKS",
  "果 子   CITRUS",
  "南 島   /   BAY",
  "五 金   IRON",
  "深 藍   /   INK",
  "旅 社   HOTEL",
  "茶 室   /   TEA",
  "魚 市   PESCA",
];
const ink = ["#165356", "#983d2b", "#234455", "#5a6932", "#873522"];
const stripes = [0xca4427, 0x19746c, 0xd59638, 0x245a76];

// A temporary infill, not a load-bearing wall. Paint the same broken yellow
// cross on either side. The boards, both straps and the shoe disappear as
// one instance group, leaving the lintel, frame and storefront in place.
let sealMat;
function paintSeal() {
  const map = canvasMap(768, 672, (c, w, h) => {
    const r = rng(312);
    c.fillStyle = "#253c3c";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const x = i * 192;
      c.fillStyle = ["#4f736f", "#607e78", "#506e69", "#5b7873"][i];
      c.fillRect(x + 2, 0, 188, h);
      c.fillStyle = "#aec8ac88";
      c.fillRect(x + 2, 0, 3, h);
      c.fillStyle = "#19232477";
      c.fillRect(x + 183, 0, 7, h);
      for (let j = 0; j < 250; j++) {
        c.fillStyle = j % 2 ? "#101c160d" : "#faefd811";
        c.fillRect(x + 3 + r() * 178, r() * h, 2 + r() * 6, 20 + r() * 110);
      }
    }
    for (const s of sides) {
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(s * 0.714);
      c.fillStyle = "#372f26";
      c.fillRect(-391, -37, 782, 74);
      c.fillStyle = "#ffc44b";
      c.fillRect(-385, -30, 770, 60);
      for (const x of [-347, 347]) {
        c.fillStyle = "#292927";
        c.fillRect(x - 7, -30, 14, 60);
      }
      c.restore();
    }
    for (let j = 0; j < 17000; j++) {
      const x = r() * w,
        y = r() * h;
      c.fillStyle =
        j % 6 === 0 ? "#2026279a" : j % 3 === 0 ? "#dbeac742" : "#09141042";
      c.fillRect(x, y, 0.3 + r() * 3, 0.6 + Math.pow(r(), 4) * 6);
    }
    for (const x of [22, 166, 214, 358, 406, 550, 598, 742])
      for (const y of [66, 332, 604]) {
        c.fillStyle = "#331e16a8";
        c.fillRect(x - 4, y, 9, 12 + r() * 30);
        c.fillStyle = "#bec6b1";
        c.beginPath();
        c.arc(x, y, 6, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#384341";
        c.fillRect(x - 4, y - 2, 8, 4);
      }
    const foot = c.createLinearGradient(0, 0, 0, h);
    foot.addColorStop(0, "#0b1415af");
    foot.addColorStop(0.16, "#0b101000");
    foot.addColorStop(0.64, "#2f231900");
    foot.addColorStop(1, "#2f2319bc");
    c.fillStyle = foot;
    c.fillRect(0, 0, w, h);
  });
  map.encoding = T.sRGBEncoding;
  return new T.MeshStandardMaterial({ map, roughness: 0.87, metalness: 0.12 });
}

export function infill(root) {
  cube(root, 0, CLEAR * 0.5, 0, LEAF, CLEAR, 0.28, (sealMat ??= paintSeal()));
  for (const s of sides) {
    for (const y of [0.14, CLEAR - 0.09]) {
      cube(root, 0, y, s * 0.149, LEAF, 0.086, 0.024, bronze, false);
      cube(root, 0, y + 0.034, s * 0.161, LEAF, 0.019, 0.012, 0xa49369, false);
    }
  }
}

export function wall(root, face, shop, u, width, y, h) {
  const [x, z, w, d] = face.at(u, 0, width, MASONRY);
  const coat = finish("bunker", facadeColors[shop.variant], 4.6);
  cube(root, x, y + h / 2, z, w, h, d, coat);
  if (y) return;
  const [a, b, sw, sd] = face.at(u, 0, width, MASONRY + 0.054);
  cube(root, a, 0.25, b, sw, 0.5, sd, finish("patina", 0x80745f));
  cube(root, a, 0.509, b, sw + 0.015, 0.067, sd + 0.015, cream, false);
}

// Slightly pitched, with a deep valance and alternating weathered canvas.
function shade(g, w, h, z, deep, color) {
  const count = Math.ceil(w / 0.43) | 1;
  for (let i = 0; i < count; i++) {
    const x = ((i - (count - 1) * 0.5) * w) / count;
    const c = i % 2 ? cream : color;
    cube(
      g,
      x,
      h + 0.145,
      z + deep * 0.5,
      w / count,
      0.041,
      Math.hypot(deep, 0.29),
      c,
    ).rotation.x = Math.atan2(0.29, deep);
    cube(g, x, h - 0.091, z + deep, w / count, 0.215, 0.047, c, false);
    cube(
      g,
      x,
      h - 0.182,
      z + deep + 0.03,
      w / count,
      0.016,
      0.008,
      cream,
      false,
    );
  }
  cube(g, 0, h - 0.02, z + deep - 0.044, w + 0.08, 0.065, 0.064, shadow);
}

function storefront(root, shop, face) {
  const { x, z, angle, kind, span } = face;
  const g = group(root, x, 0, z, angle);
  const n = shop.variant;
  const outer = MASONRY * 0.5;
  const h = kind === "window" ? 1.06 : 0;
  const width = LEAF + 0.13;
  if (kind === "wall") {
    // Recessed display windows on the closed shops, solid stone at the back.
    if (shop.doors && face.side !== "S") return;
    const count = span > 12 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) * 0.5) * 3.32;
      cube(g, u, 1.91, outer + 0.03, 2.62, 2.16, 0.065, shadow);
      cube(
        g,
        u,
        1.92,
        outer + 0.072,
        2.41,
        1.95,
        0.038,
        watchGlass(0x2a3f47, 3),
        false,
      );
      for (const s of sides)
        cube(
          g,
          u + s * 0.407,
          1.9,
          outer + 0.115,
          0.042,
          2.04,
          0.05,
          bronze,
          false,
        );
      cube(g, u, 0.814, outer + 0.078, 2.92, 0.105, 0.246, cream);
    }
    if (!shop.doors) shade(g, 3.26 * count, 3.05, outer, 0.96, stripes[n % 4]);
    return;
  }
  for (const s of sides) {
    cube(
      g,
      s * width * 0.5,
      h + (CLEAR - h) * 0.5,
      0,
      0.146,
      CLEAR - h,
      0.57,
      finish("patina", 0xf5ddb7),
    );
    cube(
      g,
      s * width * 0.5,
      h + (CLEAR - h) * 0.5,
      0.303,
      0.098,
      CLEAR - h,
      0.064,
      shadow,
    );
    cube(g, s * (width * 0.5 + 0.225), 2.96, 0.29, 0.28, 0.26, 0.23, cream);
  }
  cube(g, 0, CLEAR + 0.054, 0, width + 0.72, 0.159, 0.72, cream);
  if (kind === "window") {
    cube(g, 0, h - 0.021, 0, width + 0.3, 0.113, 0.832, cream);
    for (const s of sides) {
      const pane = group(g, s * 2.23, 1.97, 0.298);
      cube(pane, 0, 0, 0, 0.849, 1.72, 0.094, stripes[(n + 1) % 4]);
      for (let j = 0; j < 11; j++)
        cube(
          pane,
          0,
          0.68 - 0.132 * j,
          0.058,
          0.705,
          0.055,
          0.036,
          shadow,
          false,
        );
    }
    shade(g, 5.74, 3.128, 0.28, 1.12, stripes[n % 4]);
  } else {
    const label = kind === "seal" ? "×    ×    ×" : names[n];
    const plate = kind === "seal" ? 2.31 : 4.15;
    cube(g, 0, 3.509, 0.32, plate + 0.15, 0.725, 0.18, shadow);
    sign(
      g,
      label,
      0,
      3.509,
      0.415,
      plate,
      0.615,
      0,
      kind === "seal" ? "#343830" : ink[n % 5],
      kind === "seal" ? "#ffc256" : "#fff2cb",
    );
    if (kind === "door" && (face.side === "S" || face.side === "N"))
      shade(g, 4.88, 3.02, 0.29, 1.17, stripes[n % 4]);
    // The shop number hangs above the lintel, not over a playable sightline.
    sign(
      g,
      String(100 + Math.abs(shop.x * 4 + shop.z)),
      width * 0.5 + 0.47,
      2.24,
      0.237,
      0.602,
      0.269,
      0,
      "#223936",
    );
  }
}

export function block(root, shop) {
  const { x, z, w, d, floors, variant, doors } = shop;
  const g = group(root, x, 0, z);
  upperStoreys(g, w, d, floors, variant);
  cube(
    g,
    0,
    STOREY - 0.13,
    0,
    w + 0.37,
    0.26,
    d + 0.37,
    finish("patina", 0xe2d4b7, 4),
  );
  const fronts = faces(shop);
  for (const face of fronts) storefront(root, shop, face);
  for (const u of sides)
    for (const v of sides) {
      const a = u * (w - 0.44) * 0.5,
        b = v * (d - 0.44) * 0.5;
      cube(g, a, 2, b, 0.585, 4, 0.585, finish("patina", 0xead8b3, 2.3));
      for (const h of [0.41, 3.67])
        cube(g, a, h, b, 0.658, 0.145, 0.658, cream);
      cube(g, a, 3.83, b, 0.765, 0.2, 0.765, cream);
    }
  if (!doors) return;
  // A hard terrazzo floor, interior angled beams and pendant lights.
  fitRoom(g, shop, fronts);
  for (const u of [-1, 0, 1])
    cube(
      g,
      u * w * 0.27,
      3.783,
      0,
      0.252,
      0.36,
      d - 0.7,
      finish("oxide", 0xa26441, 1.8),
    );
  for (const s of sides) {
    cube(g, s * (w * 0.5 - 0.53), 3.66, 0, 0.19, 0.17, d - 0.75, bronze);
    const z = s * d * 0.187;
    tube(g, 0, 3.44, z, 0.027, 0.48, shadow);
    tube(g, 0, 3.229, z, 0.268, 0.121, shadow);
    tube(g, 0, 3.168, z, 0.216, 0.044, cream);
    lamp(g, 0, 3.117, z, 0xffdb9b, 0.64);
  }
}

export function counter(root, x, z, side, n) {
  const g = group(root, x, 0, z, side > 0 ? Math.PI : 0);
  cube(g, 0, 0.1, 0, 3.26, 0.2, 0.98, shadow);
  cube(g, 0, 0.542, 0, 3.3, 0.891, 1, finish("patina", stripes[n % 4], 1.51));
  cube(g, 0, 0.978, 0, 3.42, 0.125, 1.08, finish("patina", 0xf3d7a9, 2.71));
  for (let j = -2; j <= 2; j++) {
    cube(g, j * 0.643, 0.577, 0.507, 0.579, 0.621, 0.052, bronze, false);
    cube(g, j * 0.643, 0.57, 0.535, 0.492, 0.517, 0.027, 0x94663f, false);
    cube(g, j * 0.643, 0.74, 0.56, 0.19, 0.036, 0.059, cream, false);
  }
  sign(g, names[n], 0, 0.579, -0.506, 2.44, 0.475, Math.PI, ink[n % 5]);
}

export function stand(root, x, z, turn, n) {
  const g = group(root, x, 0, z, turn ? half : 0);
  cube(g, 0, 0.529, 0, 4.06, 0.977, 1.29, finish("oxide", 0xb57e57, 2.4));
  cube(g, 0, 1.044, 0, 4.1, 0.11, 1.34, shadow);
  produce(g, x, z, n);
  for (const s of sides) {
    cube(g, 1.959 * s, 1.767, 0, 0.088, 2.76, 0.085, shadow);
    for (let j = 0; j < 4; j++)
      cube(
        g,
        0,
        0.23 + 0.199 * j,
        0.65 * s,
        4.076,
        0.048,
        0.036,
        bronze,
        false,
      );
    sign(
      g,
      ["南 市   MKT", "鲜 果   FRESH", "北 庭   FRUIT", "产 地   LOCAL"][n],
      0,
      0.64,
      0.675 * s,
      1.735,
      0.416,
      s > 0 ? 0 : Math.PI,
      ink[n],
    );
    const side = group(g, 0, 0, 0, s > 0 ? 0 : Math.PI);
    shade(side, 4.38, 2.762, 0, 1.214, stripes[n]);
  }
  cube(g, 0, 3.02, 0, 4.38, 0.149, 0.13, bronze);
}

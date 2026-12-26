// Service equipment around the outer islands. Keep the cell fingers, fan
// guards and louvres out of the shadow pass and in one opaque scenery draw.
import { canvasMap } from "./art.js?rev=20261226-r1";
import { rng } from "./core.js?rev=20261226-r1";

const T = window.THREE;
const tiles = {
  cells: [0, 0, 512, 1024],
  fan: [512, 0, 512, 512],
  vent: [512, 512, 512, 256],
  panel: [512, 768, 512, 256],
};
let enamel;

function silicon(c, r) {
  c.fillStyle = "#777e7c";
  c.fillRect(0, 0, 512, 1024);
  c.fillStyle = "#141d25";
  c.fillRect(7, 8, 498, 1008);
  for (let j = 0; j < 12; j++)
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(10 + 82 * i, 11 + 83.5 * j);
      const face = c.createLinearGradient(4, 0, 18, 82);
      face.addColorStop(0, r() > 0.5 ? "#354d63" : "#314359");
      face.addColorStop(1, r() > 0.5 ? "#1b304a" : "#132d45");
      c.fillStyle = face;
      c.beginPath();
      c.moveTo(6, 0);
      for (const [x, y] of [
        [74, 0],
        [80, 6],
        [80, 75],
        [74, 81],
        [6, 81],
        [0, 75],
        [0, 6],
      ])
        c.lineTo(x, y);
      c.closePath();
      c.fill();
      c.fillStyle = "#acbdc044";
      for (let v = 5; v < 80; v += 4) c.fillRect(2, v, 76, 0.8);
      c.restore();
    }
  c.fillStyle = "#9aaeb699";
  for (let i = 0; i < 6; i++)
    for (const u of [29, 50, 71]) c.fillRect(u + 82 * i, 9, 1.23, 1006);
}

function grille(c) {
  c.save();
  c.translate(768, 256);
  function ring(radius, color, width) {
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    if (width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  c.fillStyle = "#797e76";
  c.fillRect(-256, -256, 512, 512);
  ring(245, "#505951");
  ring(237, "#151c19");
  for (let i = 0; i < 7; i++) {
    c.fillStyle = "#394642";
    c.beginPath();
    c.moveTo(-27, 8);
    c.bezierCurveTo(-18, -60, -124, -109, -93, -194);
    c.bezierCurveTo(-77, -211, -4, -224, 21, -211);
    c.quadraticCurveTo(6, -91, 55, -10);
    c.fill();
    c.rotate((2 * Math.PI) / 7);
  }
  for (let i = 61; i < 232; i += 17) ring(i, "#757d74", 4);
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.fillStyle = "#949b8d";
    c.fillRect(-3, 0, 6, 242);
  }
  ring(52, "#656e68");
  ring(38, "#222c2c");
  ring(23, "#c08b47");
  c.restore();
}
function fixtures(c, r) {
  c.fillStyle = "#171c19";
  c.fillRect(512, 512, 512, 256);
  for (let j = 0; j < 10; j++) {
    const y = 520 + 24 * j;
    const gradient = c.createLinearGradient(0, y, 0, y + 17);
    gradient.addColorStop(0, "#141b1b");
    gradient.addColorStop(1, r() > 0.3 ? "#69736e" : "#626b62");
    c.fillStyle = gradient;
    c.fillRect(522, y, 492, 17);
    c.fillStyle = "#9b9c8c";
    c.fillRect(522, y + 16, 492, 2);
  }
  c.fillStyle = "#505956";
  for (const x of [519, 765, 1011]) c.fillRect(x, 518, 5, 243);

  c.save();
  c.translate(512, 768);
  c.fillStyle = "#373d37";
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = "#d8bd7a";
  c.fillRect(13, 13, 486, 230);
  c.fillStyle = "#262924";
  c.beginPath();
  c.moveTo(35, 206);
  c.lineTo(121, 40);
  c.lineTo(208, 206);
  c.fill();
  c.fillStyle = "#d8bd7a";
  c.beginPath();
  c.moveTo(128, 76);
  for (const [x, y] of [
    [91, 141],
    [120, 140],
    [111, 187],
    [152, 119],
    [125, 119],
  ])
    c.lineTo(x, y);
  c.fill();
  c.fillStyle = "#262924";
  c.font = "900 54px Arial";
  c.fillText("DANGER", 230, 95);
  c.font = "bold 31px Arial";
  c.fillText("HIGH VOLTAGE", 230, 143);
  for (let i = 0; i < 3; i++) c.fillRect(230, 170 + i * 13, 175 + r() * 68, 6);
  c.restore();
}

function atlas() {
  const r = rng(401);
  const map = canvasMap(1024, 1024, (c) => {
    silicon(c, r);
    grille(c);
    fixtures(c, r);
    // Salt on the frame and streaking below the lip of each housing.
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? "#d7d4ae2b" : "#1a15113d";
      c.fillRect(1024 * r(), 1024 * r(), 1 + r() * 3, 1 + r() * 2);
    }
    for (const [x, y, w, h] of Object.values(tiles))
      for (let i = 0; i < 62; i++) {
        c.fillStyle = i % 3 ? "#39261916" : "#b88f5714";
        c.fillRect(x + w * r(), y, 2 + 11 * r(), h * r() * 0.4);
      }
  });
  map.encoding = T.sRGBEncoding;
  return new T.MeshStandardMaterial({
    map,
    metalness: 0.4,
    roughness: 0.36,
    envMapIntensity: 0.63,
  });
}

// Faces +Z, like signage. A slightly inset UV keeps the mip gutter local.
export function plate(parent, type, x, y, z, w, h, angle = 0) {
  const [u, v, width, height] = tiles[type];
  const g = new T.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (u + 4 + uv.getX(i) * (width - 8)) / 1024,
      1 - (v + 4 + (1 - uv.getY(i)) * (height - 8)) / 1024,
    );
  enamel ??= atlas();
  const face = new T.Mesh(g, enamel);
  face.position.set(x, y, z);
  face.rotation.y = angle;
  face.receiveShadow = true;
  parent.add(face);
  return face;
}

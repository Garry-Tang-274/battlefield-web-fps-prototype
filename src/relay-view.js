// Three low contact banks sit outside a flush induction pad. Nothing solid
// occupies the capture area, even while a truck is straddling the centre.
import { canvasMap, glowMap, srgb } from "./art.js?rev=20261226-r1";
import { clamp, rng } from "./core.js?rev=20261226-r1";
import { RELAY_SECONDS } from "./escort.js?rev=20261226-r1";
import {
  group,
  cube,
  tube,
  finish,
  sides,
  half,
  batchScenery,
} from "./scenery.js?rev=20261226-r1";

const T = window.THREE;
const tau = 2 * Math.PI;
// Offset the terminals by 30° so the north/south road and gate stay clear.
const banks = [half + Math.PI / 3, half - Math.PI / 3, -half];
const idle = srgb(0xffb444),
  blue = srgb(0x42f2e1),
  red = srgb(0xff5534);
const radius = 5.5;
let plate;

function inductionPlate() {
  if (plate) return plate;
  const map = canvasMap(1024, 1024, (c, w) => {
    const seed = rng(724);
    c.translate(w / 2, w / 2);
    c.scale(w / 12, w / 12);
    function band(r, width, color, from = 0, to = tau) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.beginPath();
      c.arc(0, 0, r, from, to);
      c.stroke();
    }
    // Route the three bus bars back to the central disc. Alternating bands,
    // fasteners and protective strips are painted once for all three sites.
    band(5.36, 0.28, "#26343a");
    band(5.49, 0.035, "#fff2c5");
    band(5.205, 0.036, "#e8e6ce");
    for (let i = 0; i < 120; i++) {
      const a = (i * tau) / 120;
      band(5.37, 0.134, "#718286", a, a + 0.043);
      band(
        i % 5 ? 5.13 : 5.075,
        i % 5 ? 0.065 : 0.175,
        i % 5 ? "#e9deab" : "#fc9e28",
        a,
        a + 0.016,
      );
    }
    for (const yaw of banks) {
      c.save();
      c.rotate(-yaw);
      for (const [w, color] of [
        [0.38, "#232b2f"],
        [0.32, "#a9b6ad"],
        [0.25, "#384447"],
        [0.068, "#cf7932"],
      ]) {
        c.fillStyle = color;
        c.fillRect(-w / 2, 1, w, 4.65);
      }
      for (let i = 0; i < 7; i++) {
        c.fillStyle = "#151e24";
        c.fillRect(-0.21, 1.57 + i * 0.52, 0.42, 0.106);
        c.fillStyle = "#deaf68";
        c.fillRect(-0.21, 1.59 + i * 0.52, 0.42, 0.048);
      }
      c.fillStyle = "#1e2627";
      c.fillRect(-0.87, 5.5, 1.74, 0.5);
      c.restore();
    }
    band(0.73, 1.46, "#142227");
    band(1.424, 0.053, "#d6dbce");
    band(1.285, 0.21, "#384448");
    band(1.08, 0.067, "#d8c29b");
    band(0.98, 0.032, "#ba6c32");
    band(0.9, 0.03, "#ba6c32");
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36;
      band(1.28, 0.163, i % 3 ? "#bdc1ae" : "#f59d2b", a, a + 0.139);
      band(1.28, 0.059, "#233138", a + 0.04, a + 0.094);
    }
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 7200; i++) {
      c.fillStyle = i % 2 ? "#141a2161" : "#fcf4de38";
      c.fillRect(
        (seed() - 0.5) * 12,
        (seed() - 0.5) * 12,
        0.027 + seed() * 0.057,
        0.022,
      );
    }
  });
  map.encoding = T.sRGBEncoding;
  plate = new T.MeshStandardMaterial({
    map,
    alphaTest: 0.28,
    metalness: 0.16,
    roughness: 0.8,
  });
  return plate;
}

function readout(parent, led) {
  const ink = finish("patina", 0x32434f, 0.67);
  const chalk = finish("patina", 0xfff1d9, 0.72);
  const ochre = finish("patina", 0xffac41, 0.53);
  const map = canvasMap(256, 80, () => {});
  map.encoding = T.sRGBEncoding;
  const panel = new T.MeshBasicMaterial({ map, toneMapped: false });
  const display = new T.PlaneGeometry(0.79, 0.249);
  const rack = group(parent);
  const points = [];
  for (const angle of banks) {
    const bay = group(rack, 0, 0, 0, angle);
    const unit = group(bay, 0, 0, 5.785);
    cube(unit, 0, 0.058, 0, 1.68, 0.11, 0.54, ink, false);
    cube(unit, 0, 0.2, 0, 1.49, 0.29, 0.42, chalk, false);
    cube(unit, 0, 0.216, 0, 0.96, 0.315, 0.48, ink, false);
    cube(unit, 0, 0.384, 0, 1.13, 0.047, 0.49, ochre, false);
    for (const s of sides) {
      const face = new T.Mesh(display, panel);
      face.position.set(0, 0.217, s * 0.242);
      face.rotation.y = s === 1 ? 0 : Math.PI;
      unit.add(face);
      // A pair of insulated ceramic stacks straddles each bus terminal.
      const x = 0.66 * s;
      tube(unit, x, 0.435, 0, 0.111, 0.23, ink).castShadow = false;
      for (const h of [0.377, 0.438, 0.499])
        tube(unit, x, h, 0, 0.15, 0.027, chalk).castShadow = false;
      cube(unit, x, 0.581, 0, 0.164, 0.085, 0.16, led, false);
      cube(unit, x, 0.635, 0, 0.18, 0.024, 0.181, ink, false);
      points.push(
        new T.Vector3(x, 0.585, unit.position.z).applyAxisAngle(
          T.Object3D.DefaultUp,
          angle,
        ),
      );
      cube(unit, s * 0.773, 0.18, 0, 0.058, 0.192, 0.44, ochre, false);
      cube(unit, s * 0.475, 0.218, 0, 0.027, 0.23, 0.496, led, false);
      for (const d of sides) {
        for (let k = -2; k <= 2; k++)
          cube(
            unit,
            x + 0.032 * k,
            0.21,
            d * 0.216,
            0.018,
            0.126,
            0.021,
            ink,
            false,
          ).rotation.z = 0.31;
        cube(
          unit,
          s * 0.425,
          0.215,
          d * 0.245,
          0.012,
          0.19,
          0.019,
          chalk,
          false,
        );
        cube(
          unit,
          s * 0.745,
          0.085,
          d * 0.257,
          0.084,
          0.076,
          0.051,
          ochre,
          false,
        );
      }
      for (let i = -2; i <= 2; i++)
        cube(
          unit,
          i * 0.115,
          0.412,
          s * 0.106,
          0.066,
          0.018,
          0.139,
          ink,
          false,
        ).rotation.y = 0.28;
    }
    // Shallow radial pickups share one batch with the outside fittings.
    for (let i = 0; i < 7; i++)
      cube(bay, 0, 0.073, 1.88 + i * 0.52, 0.058, 0.012, 0.29, led, false);
  }
  batchScenery(rack);
  // All six small lens blooms share one draw, even at full power.
  const halo = new T.PointsMaterial({
    map: glowMap(),
    size: 1.46,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  halo.color = led.color;
  parent.add(new T.Points(new T.BufferGeometry().setFromPoints(points), halo));
  const c = map.image.getContext("2d");
  let last;
  return (id, team, value, blocked, assist) => {
    const key = id + ":" + team + ":" + value + ":" + blocked + ":" + assist;
    if (key === last) return;
    last = key;
    const tint =
      blocked || !team ? "#ffb641" : team > 0 ? "#56ffe4" : "#ff724b";
    c.fillStyle = "#0b191f";
    c.fillRect(0, 0, 256, 80);
    c.fillStyle = tint;
    c.fillRect(6, 7, 60, 66);
    c.fillStyle = "#142325";
    c.font = "900 51px Arial";
    c.textAlign = "center";
    c.fillText(id, 36, 59);
    c.fillStyle = tint;
    c.font = "900 60px monospace";
    c.fillText(blocked ? "Ⅱ" : value, 147, 60);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = assist || i === 2 ? tint : "#395151";
      c.fillRect(221, 10 + i * 22, 25, 15);
    }
    map.needsUpdate = true;
  };
}

function flow(parent) {
  const arrow = new T.Shape();
  arrow.moveTo(-0.43, 0.2);
  arrow.lineTo(0, -0.1);
  arrow.lineTo(0.43, 0.2);
  arrow.lineTo(0.43, 0.032);
  arrow.lineTo(0, -0.27);
  arrow.lineTo(-0.43, 0.032);
  const m = new T.InstancedMesh(
    new T.ShapeGeometry(arrow),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    4,
  );
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const glyph = new T.Object3D();
  glyph.rotation.x = -half;
  parent.add(m);
  return (q, r, time, assist, tint) => {
    m.visible = !!r.team;
    if (!m.visible) return;
    m.rotation.y = Math.atan2(q.x - r.x, q.z - r.z);
    // Standby points to the assigned drone; current moves only while the
    // linked team controls it. Ease each chevron out at the edge of the pad.
    const phase = assist ? (time * 2.8) % 1 : 0.5;
    for (let i = 0; i < m.count; i++) {
      const u = (i + phase) / m.count;
      glyph.position.set(0, 0.086, 1.56 + 3.54 * u);
      glyph.scale.setScalar(Math.min(1, 7 * u, 7 * (1 - u)));
      glyph.updateMatrix();
      m.setMatrixAt(i, glyph.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    m.material.opacity = assist ? 0.94 : 0.32;
    m.material.color.copy(tint);
  };
}

export function relayView(parent) {
  const root = group(parent);
  root.visible = false;
  const base = group(root);
  const face = new T.Mesh(new T.PlaneGeometry(12, 12), inductionPlate());
  face.rotation.x = -half;
  face.position.y = 0.061;
  face.receiveShadow = true;
  base.add(face);
  const led = new T.MeshBasicMaterial({ toneMapped: false });
  const panel = readout(base, led);
  const send = flow(root);
  const bolt = new T.Shape();
  bolt.moveTo(0.32, 0.72);
  for (const [x, y] of [
    [-0.49, -0.077],
    [-0.1, -0.077],
    [-0.3, -0.72],
    [0.49, 0.103],
    [0.11, 0.103],
  ])
    bolt.lineTo(x, y);
  const mark = new T.Mesh(new T.ShapeGeometry(bolt), led);
  mark.rotation.x = -half;
  mark.position.y = 0.071;
  root.add(mark);
  const track = new T.Mesh(
    new T.RingGeometry(5.306, 5.454, 180, 1, half),
    new T.MeshBasicMaterial({
      toneMapped: false,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  track.rotation.x = -half;
  track.position.y = 0.082;
  root.add(track);
  return (g, q) => {
    const r = q?.relay;
    root.visible = !!r && !q.locked;
    if (!root.visible) return;
    root.position.set(r.x, 0, r.z);
    root.scale.setScalar(r.radius / radius);
    base.rotation.y = q.x < r.x ? Math.PI : 0;
    const team = r.team || Math.sign(r.progress);
    const active = r.team !== 0;
    const assist = active && r.team === q.owner;
    const left = Math.max(0, r.until - g.time);
    const charge = active ? left / RELAY_SECONDS : Math.abs(r.progress);
    const blocked = r.contested;
    const tint = team > 0 ? blue : team < 0 ? red : idle;
    const pulse = Math.sin(g.time * (blocked ? 8 : assist ? 6 : 2));
    const signal = blocked ? idle : tint;
    led.color
      .copy(signal)
      .multiplyScalar(
        (r.present || active ? 0.9 : 0.7) + pulse * (blocked ? 0.33 : 0.14),
      );
    track.material.color.copy(tint);
    track.material.opacity = team ? 0.89 : blocked ? 0.81 : 0.46;
    track.scale.x = team < 0 ? 1 : -1;
    track.geometry.setDrawRange(
      0,
      6 * (team ? Math.ceil(180 * clamp(charge, 0, 1)) : 180),
    );
    const digits = active
      ? Math.ceil(left) + "s"
      : team
        ? Math.floor(charge * 100) + "%"
        : "—";
    panel(q.id, team, digits, blocked, assist);
    send(q, r, g.time, assist, tint);
  };
}

import { AUX, mountHeight } from "./coaxial.js?rev=20261226-r2";
import { mountAngles } from "./vehicle-pose.js?rev=20261226-r2";
import { glowMap, srgb } from "./art.js?rev=20261226-r2";
import {
  GUNS,
  turretAngles,
  recoilTravel,
} from "./ordnance.js?rev=20261226-r2";
import { flash } from "./command-view.js?rev=20261226-r2";

const T = window.THREE;

// Low-profile remote station. Each material family costs one draw call
// regardless of the number of pieces; the muzzle is separate from the
// vehicle's main weapon, including the AI-controlled nose turret on Kite.
function assembly() {
  const boxes = [],
    round = [];
  const steel = 0x333937,
    paint = 0x646955,
    edge = 0x8b8b71,
    dark = 0x151d1b;
  const block = (x, y, z, w, h, d, color, roll = 0) =>
    boxes.push([x, y, z, w, h, d, color, 0, roll]);
  const ring = (z, d, r, color) =>
    round.push([0, 0, z, r, d, r, color, Math.PI / 2, 0]);
  block(0, 0, -0.024, 0.26, 0.26, 0.68, paint);
  block(-0.071, 0.171, -0.005, 0.108, 0.095, 0.39, steel);
  block(-0.071, 0.171, -0.21, 0.083, 0.056, 0.025, 0x659aad);
  block(0, 0.14, -0.05, 0.202, 0.034, 0.53, dark);
  for (let i = 0; i < 6; i++)
    block(0, 0.165, 0.176 - 0.054 * i, 0.21, 0.025, 0.027, steel);
  block(0.205, -0.053, 0.092, 0.2, 0.265, 0.38, steel);
  block(0.206, 0.078, 0.092, 0.202, 0.038, 0.402, edge);
  for (const s of [-1, 1]) {
    block(0.208, -0.055, 0.096 + s * 0.115, 0.206, 0.283, 0.034, paint);
    block(s * 0.145, -0.047, -0.014, 0.039, 0.33, 0.206, steel);
    block(s * 0.169, 0.008, -0.054, 0.012, 0.07, 0.08, edge);
  }
  block(0.314, -0.036, 0.126, 0.008, 0.057, 0.14, 0xcb943e);
  ring(-0.448, 0.21, 0.112, dark);
  ring(-0.77, 0.65, 0.053, steel);
  for (let i = 0; i < 7; i++)
    ring(-0.556 - 0.043 * i, 0.022, 0.076, i % 2 ? paint : edge);
  ring(-1.085, 0.13, 0.069, dark);
  ring(-1.172, 0.052, 0.078, steel);
  ring(-1.235, 0.08, 0.06, dark);
  ring(-1.287, 0.04, 0.075, edge);
  ring(-1.31, 0.009, 0.049, 0x0b100d);
  return forge(boxes, round);
}
function forge(boxes, round = []) {
  const base = new T.Group();
  const material = new T.MeshStandardMaterial({
    roughness: 0.49,
    metalness: 0.54,
  });
  for (const parts of [boxes, round]) {
    if (!parts.length) continue;
    const geo =
      parts === boxes
        ? new T.BoxGeometry()
        : new T.CylinderGeometry(1, 1, 1, 12);
    const mesh = new T.InstancedMesh(geo, material, parts.length);
    const item = new T.Object3D();
    parts.forEach(([x, y, z, w, h, d, tint, rx, rz], i) => {
      item.position.set(x, y, z);
      item.scale.set(w, h, d);
      item.rotation.set(rx, 0, rz);
      item.updateMatrix();
      mesh.setMatrixAt(i, item.matrix);
      mesh.setColorAt(i, srgb(tint));
    });
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    base.add(mesh);
  }
  return base;
}
// Bison's original roof had only a beacon. A shallow, faceted cupola,
// paired sights, stepped sleeve and slotted brake now move on the actual
// turret axes. Its high remote station has a separate trigger and pitch.
export function bisonTurret(g, team, distant) {
  const spec = GUNS.bison;
  const paint = team === 1 ? 0x315c59 : team === -1 ? 0x704839 : 0x586143,
    plate = 0x78795c,
    seal = 0x1b211f,
    steel = 0x343a39,
    lip = 0xb6a780;
  const box = [],
    rings = [];
  const panel = (x, y, z, w, h, d, c, a = 0) =>
    box.push([x, y, z, w, h, d, c, 0, a]);
  const base = (y, r, h, c) => rings.push([0, y, 0, r, h, r, c, 0, 0]);
  base(-0.235, 0.81, 0.16, steel);
  base(-0.16, 0.747, 0.082, lip);
  base(-0.131, 0.76, 0.079, seal);
  base(0.044, 0.709, 0.34, paint);
  base(0.214, 0.598, 0.067, steel);
  panel(0, 0.03, 0.524, 1.01, 0.385, 0.61, paint);
  panel(0, 0.191, 0.55, 1.042, 0.095, 0.621, plate);
  for (const s of [-1, 1]) {
    panel(0.561 * s, 0.012, 0.06, 0.325, 0.417, 1.17, paint, -s * 0.182);
    panel(0.663 * s, 0.088, 0.102, 0.22, 0.332, 1.097, plate, -s * 0.182);
    panel(0.654 * s, 0.156, -0.472, 0.191, 0.134, 0.051, seal);
    panel(
      0.654 * s,
      0.162,
      -0.506,
      0.163,
      0.072,
      0.03,
      s === 1 ? 0x54a3b7 : 0xcd8741,
    );
    for (let i = 0; i < 5; i++)
      panel(
        s * 0.779,
        0.055,
        -0.24 + i * 0.184,
        0.048,
        0.29,
        0.135,
        paint,
        -s * 0.182,
      );
    panel(0.374 * s, 0.027, -0.467, 0.184, 0.419, 0.499, steel);
    for (let i = 0; i < 3; i++)
      panel(s * (0.158 + i * 0.133), 0.048, 0.845, 0.079, 0.188, 0.041, seal);
  }
  panel(-0.39, 0.406, 0.469, 0.026, 0.614, 0.026, steel);
  panel(-0.39, 0.793, 0.469, 0.017, 0.274, 0.017, lip);
  panel(0.335, 0.31, 0.43, 0.304, 0.229, 0.339, steel);
  panel(0.335, 0.327, 0.248, 0.235, 0.13, 0.03, 0x5e92ab);
  const collar = [],
    plates = [];
  const sleeve = (z, d, r, c) =>
    collar.push([0, 0, -z, r, d, r, c, Math.PI * 0.5, 0]);
  sleeve(0.247, 0.54, 0.241, steel);
  sleeve(0.32, 0.27, 0.253, paint);
  sleeve(0.85, 0.92, 0.143, seal);
  sleeve(0.883, 0.67, 0.163, paint);
  sleeve(1.029, 0.08, 0.171, lip);
  sleeve(1.62, 0.854, 0.094, steel);
  for (let i = 0; i < 7; i++) sleeve(1.26 + 0.047 * i, 0.027, 0.132, seal);
  sleeve(1.915, 0.34, 0.148, steel);
  sleeve(2.07, 0.042, 0.16, plate);
  sleeve(2.094, 0.014, 0.108, 0x121513);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      plates.push([
        0.143 * s,
        0,
        -1.805 - 0.086 * i,
        0.018,
        0.073,
        0.041,
        seal,
        0,
        0,
      ]);
  function station(root, head, gun) {
    head.name = "BI15_cupola";
    head.position.y = spec.ring;
    gun.position.z = -spec.pivot;
    head.add(gun);
    root.add(head);
    const muzzle = flash(gun, 0, 0, -spec.barrel, 0xffc475);
    const sight =
      team === -1 ? flash(head, -0.654, 0.162, -0.56, 0xffb05f, 2.85) : null;
    return { head, gun, muzzle, sight };
  }
  const near = station(g, forge(box, rings), forge(plates, collar));
  // Two small batches preserve the roofline, the optics and the traversing
  // bore. A far Bison used to look unarmed, even while a crew was firing.
  const far = station(
    distant,
    forge([
      [0, -0.065, 0.052, 1.44, 0.54, 1.19, paint, 0, 0],
      [0, 0.086, 0.701, 1.04, 0.3, 0.32, plate, 0, 0],
      [0.335, 0.31, 0.43, 0.304, 0.229, 0.339, steel, 0, 0],
      [-0.654, 0.162, -0.506, 0.163, 0.072, 0.061, lip, 0, 0],
    ]),
    forge([
      [0, 0, -0.32, 0.446, 0.432, 0.71, steel, 0, 0],
      [0, 0, -1.088, 0.235, 0.235, 1.68, paint, 0, 0],
      [0, 0, -1.92, 0.29, 0.29, 0.34, steel, 0, 0],
    ]),
  );
  return (v, visible, time, remote) => {
    const { head, gun, muzzle, sight } = remote ? far : near;
    head.visible = visible;
    if (!visible) return;
    const a = turretAngles(v);
    head.rotation.y = a.yaw;
    gun.rotation.x = Math.max(spec.low, Math.min(spec.high, a.pitch));
    gun.position.z =
      -spec.pivot + 0.201 * recoilTravel(time - (v.power?.firedAt ?? -1));
    muzzle(v.power?.flash ?? 0);
    sight?.(v.watch?.glint ?? 0);
  };
}
export function mountView(g, key) {
  const [x, y, z] = AUX[key].at;
  const head = new T.Group(),
    frame = new T.Group();
  head.name = "auxMount";
  head.position.set(x, y, z);
  g.add(head);
  const inverted = key === "kite";
  const foot = new T.Mesh(
    new T.CylinderGeometry(0.156, 0.21, 0.57, 12),
    new T.MeshStandardMaterial({
      color: srgb(0x414736),
      metalness: 0.35,
      roughness: 0.54,
    }),
  );
  foot.position.y = inverted ? 0.39 : -0.39;
  head.add(foot, frame);
  const gun = assembly();
  if (inverted) gun.rotation.z = Math.PI;
  frame.add(gun);
  const light = new T.Sprite(
    new T.SpriteMaterial({
      color: srgb(0xffc565),
      map: glowMap(),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  light.position.z = -1.38;
  light.visible = false;
  gun.add(light);
  return (v, visible) => {
    head.visible = visible;
    if (!visible) return;
    head.position.y = mountHeight(v);
    const a = mountAngles(v);
    frame.rotation.set(a.pitch, a.yaw, 0, "YXZ");
    const f = v.power?.aux.flash ?? 0;
    gun.position.z = 0.059 * f;
    light.visible = f > 0.01;
    if (light.visible) {
      light.scale.setScalar(0.69 * f + 0.42);
      light.material.opacity = f;
    }
  };
}

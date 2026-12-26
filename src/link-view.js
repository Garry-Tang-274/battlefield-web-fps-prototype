import { group } from "./scenery.js?rev=20261226-r2";
import { glowMap } from "./art.js?rev=20261226-r2";
import { Yard } from "./shipyard.js?rev=20261226-r2";
import { LINK_TIME } from "./broadside.js?rev=20261226-r2";
import { distance } from "./core.js?rev=20261226-r2";
const T = window.THREE;
const shell = 0x43555b,
  ink = 0x161f23,
  frame = 0x253035,
  tan = 0xdb9142,
  edge = 0x94a1a0,
  steel = 0x8a937c;

function equipment() {
  const a = new Yard();
  a.slab(0, 0.039, 0, 0.96, 0.41, 0.69, frame, 0.092);
  a.slab(0, 0.147, 0, 0.972, 0.24, 0.705, tan, 0.075);
  a.slab(0, 0.44, 0, 0.973, 0.087, 0.702, ink, 0.067);
  a.slab(0, 0.51, 0, 0.93, 0.095, 0.67, shell, 0.1, 0.027);
  a.slab(0, 0.598, 0, 0.53, 0.024, 0.46, ink, 0.047);
  for (const s of [-1, 1]) {
    a.slab(s * 0.298, 0.016, 0, 0.074, 0.61, 0.765, frame, 0.021);
    a.slab(0, 0.22, s * 0.401, 0.28, 0.09, 0.085, ink, 0.031);
    for (const f of [-1, 1]) {
      a.slab(0.298 * f, 0.29, s * 0.378, 0.092, 0.181, 0.046, edge, 0.016);
      a.slab(0.298 * f, 0.47, s * 0.389, 0.066, 0.052, 0.046, ink);
      a.slab(f * 0.19, 0.232, s * 0.368, 0.041, 0.063, 0.16, steel);
      a.slab(s * 0.399, 0.01, f * 0.287, 0.147, 0.116, 0.15, ink, 0.029);
    }
    for (let i = -2; i <= 2; i++)
      a.slab(s * 0.487, 0.18, i * 0.081, 0.027, 0.16, 0.038, frame);
  }
  return a.build("Fire director / case");
}

function receiver() {
  const m = new Yard();
  m.slab(0, 0, 0, 0.57, 0.34, 0.41, frame, 0.067, 0.073);
  m.pole(0, 0.31, 0, 0.125, 0.68, steel);
  m.pole(0, 0.91, 0, 0.16, 0.17, ink, 10, 0.12);
  m.pole(0, 1, 0, 0.086, 0.55, edge);
  m.pole(0, 1.41, 0, 0.22, 0.11, ink);
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      m.pipe([0.368 * s, 0.02, 0.266 * f], [0, 0.683, 0], 0.038, edge, 7);
    }
    m.pole(s * 0.197, 0.39, 0, 0.023, 0.77, ink, 6, 0.013);
    m.pole(s * 0.197, 1.09, 0, 0.034, 0.097, tan);
  }
  return m.build("Fire director / brace");
}
function dishes() {
  const d = new Yard();
  for (const s of [-1, 1]) {
    d.slab(0, 0, 0.096 * s, 0.99, 0.57, 0.196, ink, 0.063);
    d.slab(0, 0.048, 0.213 * s, 0.914, 0.472, 0.14, shell, 0.04);
    for (let i = 0; i < 6; i++)
      d.slab(-0.352 + 0.14 * i, 0.09, 0.292 * s, 0.082, 0.337, 0.036, edge);
    d.slab(0, 0.424, 0.299 * s, 0.81, 0.071, 0.029, tan);
  }
  return d.build("Fire director / transceiver");
}
function beacon(parent, caseMesh, jack, head) {
  const root = group(parent);
  root.add(caseMesh);
  const stand = group(root, 0, 0.61, 0);
  stand.add(jack);
  head.position.y = 1.27;
  stand.add(head);
  const lens = new T.MeshBasicMaterial({ toneMapped: false });
  const led = new T.Mesh(new T.BoxGeometry(0.38, 0.026, 0.126), lens);
  led.position.set(0, 0.633, 0);
  root.add(led);
  const cap = new T.Mesh(new T.CylinderGeometry(0.126, 0.168, 0.145, 10), lens);
  cap.position.y = 1.93;
  stand.add(cap);
  const flare = new T.Sprite(
    new T.SpriteMaterial({
      blending: T.AdditiveBlending,
      depthWrite: false,
      map: glowMap(),
      toneMapped: false,
    }),
  );
  root.add(flare);
  const material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.77,
    depthWrite: false,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const ring = new T.Mesh(new T.RingGeometry(1.21, 1.265, 48), material);
  ring.position.y = 0.043;
  ring.rotation.x = -Math.PI * 0.5;
  root.add(ring);
  const gap = new T.Mesh(
    new T.RingGeometry(1.34, 1.41, 48, 1, 0, Math.PI * 0.71),
    material,
  );
  gap.position.y = 0.047;
  gap.rotation.x = -Math.PI * 0.5;
  root.add(gap);
  const hologram = new T.Mesh(
    new T.CylinderGeometry(0.022, 0.026, 5, 6, 1, true),
    material,
  );
  hologram.position.y = 3.08;
  root.add(hologram);
  return (q, time, camera) => {
    const armed = q?.phase === "link";
    root.visible =
      (armed || q?.phase === "case") &&
      distance(q, camera.position) > (armed ? 0.72 : 0.45);
    if (!root.visible) return;
    root.position.set(q.x, q.y, q.z);
    const side = q.side;
    const tone = side > 0 ? 0x63ffed : side < 0 ? 0xff4020 : 0xffbf38;
    const pulse = Math.sin(time * (armed && q.left < 3 ? 19 : 5));
    stand.visible = armed;
    if (armed) {
      stand.scale.y = Math.min(1, 0.14 + (LINK_TIME - q.left) * 2.96);
      head.rotation.y = time * 2.9;
    }
    lens.color.setHex(tone);
    flare.material.color.copy(lens.color);
    material.color.copy(lens.color);
    flare.material.opacity = 0.76 + 0.22 * pulse;
    flare.position.y = armed ? 0.62 + 1.915 * stand.scale.y : 0.71;
    flare.scale.setScalar((armed ? 2.7 : 1.84) + 0.56 * pulse);
    gap.rotation.z = time * 1.93;
    hologram.visible = distance(camera.position, q) > 11;
    hologram.scale.y = armed ? 0.41 : 0.76;
    hologram.position.y = armed ? 3.52 : 2.57;
    material.opacity = 0.59 + 0.22 * pulse;
  };
}

export function linkView(scene) {
  const root = group(scene);
  const crate = equipment(),
    stand = receiver(),
    sat = dishes();
  const posts = Array.from({ length: 3 }, (_, i) =>
    beacon(
      root,
      i ? crate.clone() : crate,
      i ? stand.clone() : stand,
      i ? sat.clone() : sat,
    ),
  );
  root.visible = false;
  return (g, camera, active) => {
    root.visible = active;
    if (!active) return;
    for (let i = 0; i < 3; i++) posts[i](g.broadside.lanes[i], g.time, camera);
  };
}

import { model, canvasMap, glowMap } from "./art.js?rev=20261226-r3";
import { passPoint, podPoint, FALL } from "./breach-run.js?rev=20261226-r3";
import { skipHidden } from "./staging.js?rev=20261226-r3";

const T = window.THREE;
function light(parent, x, y, z, color, r) {
  const m = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color,
      blending: T.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  m.position.set(x, y, z);
  m.scale.setScalar(r);
  parent.add(m);
  return m;
}

// Short wake ribbons follow the actual path the aircraft just flew, not
// elongated lines stuck to the tail when the pilot banks out of the pass.
function wake(group) {
  const n = 20;
  const positions = new T.BufferAttribute(
    new Float32Array((n + 1) * 2 * 2 * 3),
    3,
  );
  const data = [],
    tris = [];
  for (let k = 0; k < 2; k++)
    for (let i = 0; i <= n; i++) {
      const a = (k * (n + 1) + i) * 2;
      data.push(0, i / n, 1, i / n);
      if (i < n) tris.push(a, a + 1, a + 2, a + 1, a + 2, a + 3);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", positions.setUsage(T.DynamicDrawUsage));
  geo.setAttribute("uv", new T.Float32BufferAttribute(data, 2));
  geo.setIndex(tris);
  const tex = canvasMap(64, 256, (c) => {
    for (let j = 0; j < 256; j++) {
      const t = 1 - j / 256;
      const ramp = c.createLinearGradient(0, 0, 64, 0);
      ramp.addColorStop(0, "rgba(255,255,255,0)");
      ramp.addColorStop(0.5, "rgba(255,255,255," + 0.67 * (1 - t) ** 1.8 + ")");
      ramp.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = ramp;
      c.fillRect(0, j, 64, 1);
    }
  });
  const trail = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map: tex,
      color: 0xf2ebd9,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  trail.frustumCulled = false;
  group.add(trail);
  const point = {};
  return (f, t) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      passPoint(f, t - u * 1.36 - 0.043, point);
      const c = Math.cos(point.yaw),
        s = Math.sin(point.yaw);
      for (let k = 0; k < 2; k++) {
        const tip = k ? 5.53 : -5.53;
        const x = point.x + tip * Math.cos(point.bank) * c;
        const y = point.y + 1.65 + tip * Math.sin(point.bank) - u * 0.73;
        const z = point.z - tip * Math.cos(point.bank) * s;
        const index = (k * (n + 1) + i) * 2;
        const r = 0.097 + u * 0.98;
        positions.setXYZ(index, x - c * r, y - r, z + s * r);
        positions.setXYZ(index + 1, x + c * r, y + r, z - s * r);
      }
    }
    positions.needsUpdate = true;
  };
}

export function runView(scene) {
  const root = new T.Group(),
    jet = new T.Group();
  root.add(jet);
  scene.add(root);
  skipHidden(root);
  root.visible = false;
  jet.add(model("peregrine").getObjectByName("distant_peregrine"));
  const drawWake = wake(root);
  const lamps = [
    light(jet, -5.76, 1.74, 2.18, 0xff3f19, 1.3),
    light(jet, 5.76, 1.74, 2.18, 0x74ffdc, 1.3),
  ];
  for (const side of [-1, 1])
    light(jet, 0.996 * side, 1.47, 4.36, 0xff9826, 2.12);
  const trail = new T.CylinderGeometry(0.045, 0.102, 4.4, 7);
  const color = new T.MeshBasicMaterial({
    color: 0xffbb73,
    toneMapped: false,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const pods = Array.from({ length: 5 }, () => {
    const body = new T.Group();
    root.add(body);
    const tail = new T.Mesh(trail, color);
    tail.position.y = 2.19;
    body.add(tail);
    light(body, 0, 0, 0, 0xffb54a, 2.51);
    return body;
  });
  const earlier = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  return (g) => {
    const f = g.radio?.flight;
    root.visible = g.phase === "active" && f?.kind === "breach" && !!f.jet;
    if (!root.visible) return;
    const t = g.time - f.arrival,
      at = f.jet;
    jet.position.copy(at);
    jet.rotation.set(Math.atan2(at.vertical, at.speed), at.yaw, at.bank, "YXZ");
    for (const l of lamps) l.scale.setScalar(g.time % 1 < 0.083 ? 3.8 : 1.3);
    drawWake(f, t);
    for (let i = 0; i < pods.length; i++) {
      const pod = pods[i],
        q = f.sites[i],
        left = q?.delay - t;
      pod.visible = left > 0 && left < FALL;
      if (!pod.visible) continue;
      podPoint(f, q, left, pod.position);
      podPoint(f, q, left + 0.012, earlier);
      pod.quaternion.setFromUnitVectors(
        up,
        earlier.sub(pod.position).normalize(),
      );
    }
  };
}

import { castWorld, surfaceHeight } from "./core.js?rev=20261226-r3";
import { FIXED_DT } from "./config.js?rev=20261226-r3";

// The guide and the live object use the same sweep, surfaces and time step.
// No fuse runs while holding a preview.
export function makeThrow(eye, dir, p, smoke, walls) {
  const at = { x: eye.x, y: eye.y - 0.1, z: eye.z };
  const hit = castWorld(at, dir, walls, 0.68, 0.11, surfaceHeight);
  const start = hit ? Math.max(0, hit.distance - 0.03) : 0.65;
  at.x += dir.x * start;
  at.y += dir.y * start;
  at.z += dir.z * start;
  const speed = smoke ? 16 : 18;
  return {
    at,
    v: {
      x: dir.x * speed + p.vx * 0.5,
      y: dir.y * speed + 4,
      z: dir.z * speed + p.vz * 0.5,
    },
    fuse: smoke ? 1.52 : 2.8,
    smoke,
    source: p,
    bounces: 0,
    atRest: false,
  };
}

export function stepThrow(g, walls, dt) {
  g.fuse -= dt;
  if (g.fuse <= 0) return;
  const { at, v } = g;
  if (g.atRest) {
    const b = g.support;
    if (!b || b.ground) return;
    // A crate can lose just one row, and a moving hull can drive out
    // from under a grenade. Neither case disables the whole collider.
    if (
      !b.disabled &&
      at.x >= b.minX - 0.11 &&
      at.x <= b.maxX + 0.11 &&
      at.z >= b.minZ - 0.11 &&
      at.z <= b.maxZ + 0.11 &&
      at.y <= b.maxY + 0.16
    ) {
      at.y = Math.max(at.y, b.maxY + 0.12);
      return;
    }
    g.atRest = false;
    g.support = null;
    v.x = v.y = v.z = 0;
  }
  v.y -= 17 * dt;
  const speed = Math.hypot(v.x, v.y, v.z);
  if (speed < 0.00001) return;
  const dir = { x: v.x / speed, y: v.y / speed, z: v.z / speed };
  const hit = castWorld(
    at,
    dir,
    walls,
    speed * dt + 0.005,
    0.11,
    surfaceHeight,
  );
  const travel = hit ? Math.max(0, hit.distance - 0.02) : speed * dt;
  at.x += dir.x * travel;
  at.y += dir.y * travel;
  at.z += dir.z * travel;
  if (hit) {
    const { normal: n, collider: c } = hit;
    const soft = c.surface === "sand" || c.surface === "grass";
    const loss = n.y > 0.5 ? (soft ? 0.56 : 0.72) : 0.82;
    const dot = (v.x * n.x + v.y * n.y + v.z * n.z) * (soft ? 1.28 : 1.48);
    for (const axis of ["x", "y", "z"]) {
      at[axis] += n[axis] * 0.025;
      v[axis] = (v[axis] - dot * n[axis]) * loss;
    }
    if (n.y > 0.5) {
      if (g.smoke) g.fuse = Math.min(g.fuse, 0.24);
      if (Math.hypot(v.x, v.y, v.z) < 0.76) {
        g.atRest = true;
        g.support = c;
      }
    }
    g.bounces++;
  }
  const floor = surfaceHeight(at.x, at.z) + 0.11;
  if (at.y < floor) {
    at.y = floor;
    v.y = Math.abs(v.y) * 0.4;
    v.x *= 0.95;
    v.z *= 0.95;
  }
  if (hit && g.bounces < 5) return hit.collider;
}

export function predictThrow(g, walls, sample) {
  sample(g.at);
  for (let n = 1; g.fuse > 0 && !g.atRest; n++) {
    const bounce = stepThrow(g, walls, FIXED_DT);
    if (n % 5 === 0 || bounce || g.atRest || g.fuse <= 0) sample(g.at);
  }
  return g.at;
}

// The hand-off from an AI soldier to a live object must not change its
// silhouette or band colour. Hard creases and paint share one material.
export function fieldCanister(smoke) {
  const T = globalThis.THREE;
  const trim = 0x374042,
    steel = 0x798884,
    paint = smoke ? 0x889895 : 0x54604a,
    band = smoke ? 0x42ccdd : 0xffae40;
  const r = smoke ? 0.073 : 0.081,
    h = smoke ? 0.108 : 0.084;
  const rows = [
    [0, -h, trim],
    [r, -h, trim],
    [r, -h + 0.012, trim],
    [r, -h + 0.014, paint],
    [r, 0.011, paint],
    [r, 0.012, band],
    [r, smoke ? 0.058 : 0.037, band],
    [r, smoke ? 0.059 : 0.038, paint],
    [r, h - 0.009, paint],
    [r + 0.002, h - 0.006, steel],
    [r + 0.002, h, steel],
    [0.051, h + 0.021, trim],
    [0.048, h + 0.03, trim],
    [0, h + 0.03, trim],
  ];
  const geo = new T.LatheGeometry(
    rows.map(([x, y]) => new T.Vector2(x, y)),
    18,
  );
  const colors = rows.map(([, , color]) =>
    new T.Color(color).convertSRGBToLinear(),
  );
  const data = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < data.length / 3; i++)
    colors[i % rows.length].toArray(data, i * 3);
  geo.setAttribute("color", new T.BufferAttribute(data, 3));
  const m = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.59,
      metalness: 0.36,
    }),
  );
  m.castShadow = true;
  return m;
}

export function throwGuide(scene) {
  const T = window.THREE;
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(3 * 192), 3);
  geometry.setAttribute("position", points.setUsage(T.DynamicDrawUsage));
  const ink = new T.LineBasicMaterial({
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
    toneMapped: false,
  });
  const line = new T.LineSegments(geometry, ink);
  line.frustumCulled = false;
  const end = new T.Mesh(
    new T.TorusGeometry(0.41, 0.027, 6, 36),
    new T.MeshBasicMaterial({
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  );
  end.rotation.x = Math.PI / 2;
  scene.add(line, end);
  let next = 0;
  const hide = () => {
    line.visible = end.visible = false;
    next = 0;
  };
  hide();
  function update(g, eye, dir) {
    if (g.time < next) return;
    next = g.time + 1 / 40;
    const walls = g.world.obstacles;
    const prop = makeThrow(eye, dir, g.player, g.player.prepare.smoke, walls);
    line.visible = end.visible = true;
    ink.color.setHex(prop.smoke ? 0x79e7ff : 0xffc270).convertSRGBToLinear();
    end.material.color.copy(ink.color);
    let count = 0;
    const previous = new T.Vector3();
    let first = true;
    const at = predictThrow(prop, walls, (v) => {
      if (!first) {
        points.setXYZ(count++, previous.x, previous.y, previous.z);
        points.setXYZ(
          count++,
          v.x + (previous.x - v.x) * 0.29,
          v.y + (previous.y - v.y) * 0.29,
          v.z + (previous.z - v.z) * 0.29,
        );
      }
      first = false;
      previous.copy(v);
    });
    geometry.setDrawRange(0, count);
    points.needsUpdate = true;
    end.position.copy(at);
  }
  return { update, hide };
}

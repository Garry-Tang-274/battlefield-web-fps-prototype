import { WATER } from "./theatre.js?rev=20261213-r5";
import { maps, canvasMap, glowMap, srgb } from "./art.js?rev=20261213-r5";
import { smokeTexture } from "./atmosphere.js?rev=20261213-r5";
import { noise } from "./ground.js?rev=20261213-r5";
import {
  clamp,
  rng,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261213-r5";

const T = window.THREE;
const rand = Math.random;
const front = new T.Vector3(0, 0, 1),
  up = new T.Vector3(0, 1, 0);
const normalised = new T.Vector3();
function ringPool(count, make) {
  let next = 0;
  const list = Array.from({ length: count }, () => {
    const p = { life: 0, v: new T.Vector3(), ...make() };
    if (p.mesh) p.mesh.visible = false;
    return p;
  });
  return { list, take: () => list[next++ % count] };
}

function scorch() {
  return canvasMap(256, 256, (c) => {
    const r = rng(801),
      pixels = c.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const x = (i % 256) - 128,
        y = Math.floor(i / 256) - 128;
      const radius = Math.hypot(x, y) / 122;
      const grain =
        noise(x * 0.052, y * 0.052) * 0.7 + noise(x * 0.161, y * 0.161) * 0.3;
      const d = radius + (grain - 0.5) * 0.34;
      const grey = d < 0.17 ? 18 : d < 0.32 ? 135 + r() * 104 : 55 + r() * 77;
      const k = i * 4;
      pixels.data[k] = grey;
      pixels.data[k + 1] = grey * 0.94;
      pixels.data[k + 2] = grey * 0.86;
      pixels.data[k + 3] =
        255 * clamp((0.96 - d) * (d > 0.32 ? 0.52 + r() * 0.43 : 1.9), 0, 1);
    }
    c.putImageData(pixels, 0, 0);
  });
}
function fragments(scene) {
  const pool = ringPool(108, () => ({ position: new T.Vector3(), spin: 0 }));
  const mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0xffffff }),
    pool.list.length,
  );
  const pose = new T.Object3D(),
    color = new T.Color();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.setColorAt(0, color);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  function spawn(p, v, shade, size, duration) {
    const chip = pool.take();
    chip.position.copy(p);
    chip.v.copy(v);
    chip.life = duration;
    chip.size = size;
    chip.spin = rand() * 33 - 16;
    chip.shade = shade;
  }
  function update(dt) {
    let n = 0;
    for (const c of pool.list) {
      if (c.life <= 0) continue;
      c.life -= dt;
      c.v.y -= 13 * dt;
      c.position.addScaledVector(c.v, dt);
      const floor = surfaceHeight(c.position.x, c.position.z) + c.size;
      if (c.position.y < floor) {
        c.position.y = floor;
        c.v.y = Math.abs(c.v.y) * 0.37;
        c.v.x *= 0.76;
        c.v.z *= 0.76;
      }
      const scale = c.size * clamp(c.life * 9, 0, 1);
      pose.position.copy(c.position);
      pose.rotation.set(c.spin * c.life, c.spin * 0.7, c.life * 7);
      pose.scale.set(scale, scale * 0.53, scale * 1.54);
      pose.updateMatrix();
      mesh.setMatrixAt(n, pose.matrix);
      mesh.setColorAt(n++, color.setHex(c.shade).convertSRGBToLinear());
    }
    mesh.count = n;
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  function reset() {
    for (const c of pool.list) c.life = 0;
    mesh.count = 0;
  }
  return { spawn, update, reset };
}

// A splintered end is visible even after the dust has settled. Sleeping
// planks share one instanced draw and no longer run collision checks.
function wreckage(scene) {
  const outline = new T.Shape();
  const points = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.46, -0.26],
    [0.49, -0.21],
    [0.37, -0.03],
    [0.497, 0.02],
    [0.41, 0.12],
    [0.48, 0.29],
    [0.45, 0.5],
    [-0.48, 0.5],
    [-0.435, 0.3],
    [-0.5, 0.22],
  ];
  for (const [i, [x, y]] of points.entries())
    if (i) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  outline.closePath();
  const plank = new T.ExtrudeGeometry(outline, {
    bevelEnabled: false,
    depth: 1,
  });
  plank.translate(0, 0, -0.5);
  const uv = plank.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getY(i) * 0.39, uv.getX(i) * 0.76);
  const pool = ringPool(116, () => ({
    position: new T.Vector3(),
    size: new T.Vector3(),
    angles: new T.Euler(0, 0, 0, "YXZ"),
    spin: new T.Vector3(),
  }));
  const mat = new T.MeshStandardMaterial({
    map: maps.get("bark"),
    roughness: 0.89,
    envMapIntensity: 0.44,
  });
  const mesh = new T.InstancedMesh(plank, mat, pool.list.length);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const pose = new T.Object3D(),
    tint = new T.Color();
  mesh.setColorAt(0, tint);
  mesh.count = 0;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  function scatter(crate, origin, walls) {
    const { x, z, collider: b } = crate;
    const nearby = walls.filter(
      (q) =>
        q.minX <= x + 8 &&
        q.maxX >= x - 8 &&
        q.minZ <= z + 8 &&
        q.maxZ >= z - 8,
    );
    const dx = x - origin.x,
      dz = z - origin.z,
      f = 2 / Math.max(1, Math.hypot(dx, dz));
    for (let i = 0; i < 8 + b.maxY * 4; i++) {
      const m = pool.take(),
        a = rand() * Math.PI * 2,
        speed = 1 + rand() * 4;
      m.position.set(
        x + Math.cos(a) * 0.45,
        0.24 + rand() * (b.maxY - 0.24),
        z + Math.sin(a) * 0.45,
      );
      m.v.set(
        Math.cos(a) * speed + dx * f,
        1.4 + rand() * 3.1,
        Math.sin(a) * speed + dz * f,
      );
      m.size.set(
        0.28 + rand() * 0.71,
        0.082 + rand() * 0.14,
        0.024 + rand() * 0.033,
      );
      m.angles.set(0, a, rand() * 2);
      m.spin.set(rand() * 16 - 8, rand() * 12 - 6, rand() * 15 - 7);
      m.tint = rand() > 0.6 ? 0x98755b : 0xe7c69a;
      m.life = 18 + rand() * 6;
      m.asleep = false;
      m.walls = nearby;
    }
  }
  function update(dt) {
    let n = 0;
    for (const m of pool.list) {
      if (m.life <= 0) continue;
      m.life -= dt;
      const p = m.position,
        v = m.v,
        r = m.angles;
      if (!m.asleep) {
        v.y -= 14.5 * dt;
        p.y += v.y * dt;
        const hit = moveCircle(
          p,
          v.x * dt,
          v.z * dt,
          0.113,
          m.walls,
          p.y,
          0.12,
        );
        if (hit.hitX) v.x *= -0.37;
        if (hit.hitZ) v.z *= -0.37;
        r.x += m.spin.x * dt;
        r.y += m.spin.y * dt;
        r.z += m.spin.z * dt;
        const floor = surfaceHeight(p.x, p.z);
        if (p.y <= floor + 0.048 && v.y < 0) {
          p.y = floor + 0.048;
          v.y *= -0.34;
          v.x *= 0.54;
          v.z *= 0.54;
          m.spin.multiplyScalar(0.43);
          if (v.y < 0.57) {
            m.asleep = true;
            r.x = Math.PI / 2;
            r.z = 0;
            p.y = floor + m.size.z * 0.5 + 0.009;
          }
        }
      }
      pose.position.copy(p);
      pose.rotation.copy(r);
      pose.scale.copy(m.size).multiplyScalar(clamp(m.life * 2, 0, 1));
      pose.updateMatrix();
      mesh.setMatrixAt(n, pose.matrix);
      mesh.setColorAt(n++, tint.setHex(m.tint).convertSRGBToLinear());
    }
    mesh.count = n;
    if (n)
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }
  function reset() {
    mesh.count = 0;
    for (const m of pool.list) m.life = 0;
  }
  return { scatter, update, reset };
}

// A single dynamic buffer for both short-lived tracer streaks and individual
// sparks. This is visual travel only; it never changes the hit simulation.
function streaks(scene) {
  const capacity = 272;
  const pool = ringPool(capacity, () => ({ position: new T.Vector3() }));
  const g = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(capacity * 6), 3);
  const colors = new T.BufferAttribute(new Float32Array(capacity * 6), 3);
  g.setAttribute("position", points.setUsage(T.DynamicDrawUsage));
  g.setAttribute("color", colors.setUsage(T.DynamicDrawUsage));
  g.setDrawRange(0, 0);
  const mat = new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  const mesh = new T.LineSegments(g, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  function fire(from, to, hostile) {
    const m = pool.take();
    m.position.copy(from);
    const length = m.v.subVectors(to, from).length();
    m.initial = m.life = clamp(length * 0.00164, 0.044, 0.158);
    m.v.divideScalar(m.life);
    m.spark = false;
    m.hostile = hostile;
  }
  function spark(p, v) {
    const m = pool.take();
    m.position.copy(p);
    m.v.copy(v);
    m.initial = m.life = 0.14 + rand() * 0.41;
    m.spark = true;
  }
  function update(dt) {
    let n = 0;
    for (const m of pool.list) {
      if (m.life <= 0) continue;
      const step = Math.min(dt, m.life);
      m.life -= step;
      const p = m.position,
        v = m.v;
      if (m.spark) {
        v.multiplyScalar(Math.exp(-dt * 2.2));
        v.y -= 9.5 * dt;
      }
      p.addScaledVector(v, step);
      if (p.y < 0.013 && m.spark) {
        p.y = 0.013;
        v.y = Math.abs(v.y) * 0.29;
      }
      const tail = Math.min(m.initial - m.life, m.spark ? 0.031 : 0.02);
      const f = m.life / m.initial;
      const alpha = m.spark ? f * f : Math.min(1, f * 3) * 0.68;
      const b = m.spark ? 0.12 : m.hostile ? 0.18 : 0.37;
      const green = m.spark ? 0.62 : m.hostile ? 0.28 : 0.73;
      points.setXYZ(n, p.x - tail * v.x, p.y - tail * v.y, p.z - tail * v.z);
      colors.setXYZ(n++, alpha * 0.071, alpha * 0.031, alpha * 0.008);
      points.setXYZ(n, p.x, p.y, p.z);
      colors.setXYZ(n++, alpha, green * alpha, b * alpha);
    }
    g.setDrawRange(0, n);
    if (n) points.needsUpdate = colors.needsUpdate = true;
  }
  function reset() {
    for (const m of pool.list) m.life = 0;
    g.setDrawRange(0, 0);
  }
  return { fire, spark, update, reset };
}

export class Effects {
  constructor(scene) {
    this.chips = fragments(scene);
    this.boards = wreckage(scene);
    this.lines = streaks(scene);
    this.v = new T.Vector3();
    function billboards(n, map, add = false) {
      return ringPool(n, () => {
        const mesh = new T.Sprite(
          new T.SpriteMaterial({
            map,
            transparent: true,
            blending: add ? T.AdditiveBlending : T.NormalBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        mesh.renderOrder = add ? 4 : 2;
        scene.add(mesh);
        return { mesh };
      });
    }
    this.clouds = billboards(96, smokeTexture());
    this.flames = billboards(28, smokeTexture(), true);
    this.flares = billboards(16, glowMap(), true);
    const plate = new T.PlaneGeometry(1, 1),
      mark = scorch();
    this.decals = ringPool(60, () => {
      const mesh = new T.Mesh(
        plate,
        new T.MeshBasicMaterial({
          map: mark,
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      scene.add(mesh);
      return { mesh };
    });
    const hull = new T.LatheGeometry(
      [
        new T.Vector2(0.004, -0.031),
        new T.Vector2(0.012, -0.031),
        new T.Vector2(0.012, -0.028),
        new T.Vector2(0.009, -0.027),
        new T.Vector2(0.011, -0.025),
        new T.Vector2(0.011, 0.027),
        new T.Vector2(0.009, 0.029),
        new T.Vector2(0.009, 0.021),
      ],
      12,
    );
    const bronze = new T.MeshStandardMaterial({
      color: srgb(0xdcb475),
      metalness: 0.74,
      roughness: 0.31,
      side: T.DoubleSide,
    });
    this.shells = ringPool(23, () => {
      const mesh = new T.Mesh(hull, bronze);
      scene.add(mesh);
      return { mesh, spin: new T.Vector3() };
    });
    // Shared geometry for the small, rotating striped game prop.
    const profile = [
      0.038, 0.071, 0.093, 0.101, 0.095, 0.084, 0.061, 0.054, 0.011,
    ].map((x, i) => new T.Vector2(x, (i - 4) * 0.026));
    this.throwable = new T.Mesh(
      new T.LatheGeometry(profile, 20),
      new T.MeshStandardMaterial({
        color: srgb(0x5c6551),
        metalness: 0.48,
        roughness: 0.58,
      }),
    );
    this.throwable.castShadow = true;
    const band = new T.Mesh(
      new T.CylinderGeometry(0.098, 0.102, 0.019, 20, 1, true),
      new T.MeshStandardMaterial({ color: srgb(0xeeb05b) }),
    );
    band.position.y = -0.012;
    this.throwable.add(band);
    this.light = new T.PointLight(0xff9849, 0, 16);
    // The sea mirror must see the same light counts as the main camera.
    // Otherwise r128 compiles new variants on the first turn toward each coast.
    this.light.layers.enable(1);
    scene.add(this.light);
    this.lightTime = 0;
    this.pools = [
      this.clouds,
      this.flames,
      this.flares,
      this.decals,
      this.shells,
    ];
    this.vehicleClock = this.trafficClock = 0;
  }
  puff(pool, pos, vel, shade, diameter, growth, life, opacity, lift = 0.14) {
    const p = pool.take();
    p.mesh.visible = true;
    p.mesh.position.copy(pos);
    p.mesh.material.color.setHex(shade).convertSRGBToLinear();
    p.mesh.material.rotation = rand() * 6.283;
    p.mesh.material.opacity = p.alpha = opacity;
    p.mesh.scale.setScalar(diameter);
    p.v.copy(vel);
    p.initial = p.life = life;
    p.size = diameter;
    p.growth = growth;
    p.spin = (rand() - 0.5) * 1.56;
    p.lift = lift;
    return p;
  }
  tracer(from, to, hostile = false) {
    this.lines.fire(from, to, hostile);
  }
  mark(pos, normal, size, duration) {
    const p = this.decals.take();
    p.mesh.position.copy(pos).addScaledVector(normal, 0.013);
    p.mesh.quaternion.setFromUnitVectors(
      front,
      normalised.copy(normal).normalize(),
    );
    p.mesh.rotateZ(rand() * 6.283);
    p.mesh.scale.setScalar(size);
    p.mesh.material.opacity = 0.85;
    p.mesh.visible = true;
    p.life = duration;
  }
  impact(pos, normal, surface = "concrete", fixed = true) {
    const metal = surface === "metal",
      wood = surface === "wood",
      sand = surface === "sand" || surface === "grass";
    const color = metal
      ? 0x605c52
      : wood
        ? 0xa88757
        : sand
          ? 0xcbad7e
          : 0x8c877a;
    for (let i = 0; i < (metal ? 10 : 5); i++) {
      const v = this.v.copy(normal).multiplyScalar(0.88 + rand() * 2.3);
      v.x += (rand() - 0.5) * 3.86;
      v.z += (rand() - 0.5) * 3.86;
      v.y += rand() * 3;
      if (metal) this.lines.spark(pos, v.multiplyScalar(1 + rand() * 2.35));
      else
        this.chips.spawn(
          pos,
          v,
          color,
          0.013 + rand() * 0.022,
          0.38 + rand() * 0.57,
        );
    }
    if (metal)
      this.puff(
        this.flares,
        pos,
        this.v.set(0, 0, 0),
        0xffbe68,
        0.46,
        0.32,
        0.088,
        0.83,
      );
    const v = this.v.copy(normal).multiplyScalar(0.93);
    v.y += 0.55;
    this.puff(
      this.clouds,
      pos,
      v,
      metal ? 0xabb7bb : wood ? 0xc5a678 : sand ? 0xd6ba95 : 0xc5c1b6,
      0.21,
      sand ? 1.71 : 1.01,
      metal ? 0.43 : 0.84,
      metal ? 0.48 : 0.73,
    );
    if (fixed && !sand && normal.lengthSq() > 0.8)
      this.mark(pos, normal, 0.21 + rand() * 0.112, 18);
  }
  hit(pos, head = false) {
    this.puff(
      this.clouds,
      pos,
      this.v.set(rand() - 0.5, 0.6, rand() - 0.5),
      head ? 0xdbbf90 : 0x948678,
      0.17,
      0.78,
      0.29,
      0.68,
    );
    for (let i = 0; i < 4; i++) {
      const v = this.v.set(rand() * 2 - 1, rand() * 2, rand() * 2 - 1);
      this.chips.spawn(pos, v, 0x7e704e, 0.024, 0.24);
    }
  }
  breakCrate(crate, origin, walls) {
    this.boards.scatter(crate, origin, walls);
    const pos = new T.Vector3(crate.x, crate.collider.maxY * 0.54, crate.z);
    for (let i = 0; i < 22; i++) {
      const v = this.v.set(
        rand() * 7 - 3.5,
        1.5 + rand() * 3.82,
        rand() * 7 - 3.5,
      );
      this.chips.spawn(
        pos,
        v,
        0xb68553,
        0.014 + rand() * 0.043,
        0.74 + rand() * 0.62,
      );
      if (i < 6)
        this.puff(
          this.clouds,
          pos,
          v.multiplyScalar(0.46),
          0xb69c7c,
          0.83,
          1.86,
          1.5,
          0.66,
        );
    }
  }
  explosion(pos) {
    this.light.position.copy(pos);
    this.light.position.y += 0.83;
    this.lightTime = 0.43;
    this.light.intensity = 13;
    const v = this.v;
    this.puff(
      this.flares,
      pos,
      v.set(0, 1.35, 0),
      0xffd78c,
      7.23,
      5.73,
      0.32,
      1.47,
    );
    if (pos.y < 1.7)
      this.mark(
        new T.Vector3(pos.x, surfaceHeight(pos.x, pos.z) + 0.021, pos.z),
        up,
        5.4,
        34,
      );
    for (let i = 0; i < 69; i++) {
      v.set(rand() - 0.5, rand() * 0.72, rand() - 0.5)
        .normalize()
        .multiplyScalar(4 + rand() * 14);
      this.lines.spark(pos, v);
      if (i % 2 === 0)
        this.chips.spawn(
          pos,
          v.multiplyScalar(0.76),
          i % 4 ? 0x554e42 : 0x332f28,
          0.04 + rand() * 0.071,
          1.1 + rand() * 0.69,
        );
    }
    for (let i = 0; i < 18; i++) {
      const t = i * 2.399,
        d = 2 + rand() * 7.2;
      v.set(Math.cos(t) * d, 1 + rand() * 9, Math.sin(t) * d);
      this.puff(
        this.flames,
        pos,
        v,
        i % 3 ? 0xff8d27 : 0xffd676,
        0.92,
        1.96 + rand() * 1.7,
        0.35 + rand() * 0.46,
        1.66,
        -1.5,
      );
      if (i % 2 === 0) {
        v.y = 0.65 + rand();
        this.puff(
          this.clouds,
          pos,
          v.multiplyScalar(1.36),
          0xb79d79,
          0.69,
          3.12,
          1.31 + rand(),
          0.62,
          0.21,
        );
      }
      v.multiplyScalar(0.41);
      v.y = 1.4 + rand() * 6.6;
      this.puff(
        this.clouds,
        pos,
        v,
        i % 3 ? 0x433e3a : 0x72695f,
        1.09,
        2.28 + rand() * 3.46,
        2.94 + rand() * 2,
        0.93,
        0.82,
      );
    }
  }
  dust(pos) {
    this.puff(
      this.clouds,
      pos,
      this.v.set(rand() - 0.5, 0.44, rand() - 0.5),
      0xe2c494,
      0.19,
      0.49,
      0.52,
      0.36,
    );
  }
  vehicle(j, dt, wet, fleet, player) {
    this.vehicleClock -= dt;
    if (this.vehicleClock <= 0) {
      this.vehicleClock = 0.091;
      if (!j.destroyed && j.enabled !== false) this.wash(j, wet);
    }
    // A distant convoy shouldn't evict close billboards from the shared pool.
    this.trafficClock -= dt;
    if (!fleet || !player || this.trafficClock > 0) return;
    this.trafficClock = 0.153;
    for (const car of fleet) {
      if (
        car === j ||
        (!car.ai && !car.returning) ||
        car.enabled === false ||
        car.destroyed
      )
        continue;
      if ((car.x - player.x) ** 2 + (car.z - player.z) ** 2 < 64 ** 2)
        this.wash(car, wet);
    }
  }
  wash(j, wet) {
    const { air, tilt, bike, amphibious, halfWidth, halfLength, health } =
      j.chassis;
    const c = Math.cos(j.yaw),
      s = Math.sin(j.yaw),
      speed = Math.abs(j.speed);
    if (air) {
      if (j.rpm < 0.5 || j.altitude > 6) return;
      for (let i = 0; i < (tilt ? 2 : 1); i++) {
        const a = rand() * Math.PI * 2,
          u = Math.sin(a),
          v = Math.cos(a);
        const rotor = tilt ? (i ? 4.45 : -4.45) : 0;
        const x = j.x + c * rotor + u * 1.7,
          z = j.z - s * rotor + v * 1.7;
        const floor = Math.max(WATER, surfaceHeight(x, z));
        const spray = wet || floor === WATER;
        this.puff(
          this.clouds,
          normalised.set(x, floor + 0.18, z),
          this.v.set(u * 5, 1.34, v * 5),
          spray ? 0xbcd1cc : 0xb89e78,
          0.62,
          3.4,
          0.71,
          (1 - j.altitude / 6) * 0.32,
        );
      }
      return;
    }
    if (speed > 4 || (amphibious && j.rpm > 0.32)) {
      const spray = wet || j.afloat;
      for (let i = 0; i < (bike ? 1 : 2); i++) {
        const d = bike ? 0 : i ? 1 : -1;
        const across = d * halfWidth * 0.89,
          along = halfLength * 0.73 * Math.sign(j.speed);
        const x = j.x + across * c + along * s,
          z = j.z - across * s + along * c;
        const y = Math.max(WATER, surfaceHeight(x, z)) + 0.18;
        const lateral = amphibious ? d * 2.95 : d * 0.49;
        const rear = amphibious ? 3.8 : 1.3;
        this.puff(
          this.clouds,
          normalised.set(x, y, z),
          this.v.set(
            s * rear + lateral * c,
            j.afloat ? 1.97 : 1.36,
            c * rear - lateral * s,
          ),
          spray ? 0xcde2e7 : 0xbbac93,
          bike ? 0.24 : 0.41,
          amphibious ? 2.73 : 1.89,
          spray ? 0.53 : 0.73,
          clamp(speed * 0.022, 0, 0.42),
          j.afloat ? -2.6 : 0.14,
        );
      }
    }
    if (j.health < health * 0.36) {
      const p = normalised.set(
        j.x - halfLength * 0.66 * s,
        j.y + 1.26,
        j.z - halfLength * 0.66 * c,
      );
      this.puff(
        this.clouds,
        p,
        this.v.set(0.66, 2.11, 0.3),
        0x4f4e47,
        0.52,
        1.8,
        2.1,
        0.59,
        0.7,
      );
    }
  }
  shell(pos, yaw) {
    const p = this.shells.take();
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    p.mesh.position.copy(pos);
    p.mesh.position.x += 0.23 * c - 0.46 * s;
    p.mesh.position.z -= 0.23 * s + 0.46 * c;
    p.v.set(c * 1.85 - s * 0.66, 1 + rand() * 0.78, -s * 1.85 - c * 0.66);
    p.spin.set(rand() * 20, rand() * 23, rand() * 21);
    p.mesh.rotation.set(Math.PI * 0.5, yaw, 0);
    p.mesh.visible = true;
    p.life = 2.37;
  }
  update(dt) {
    this.lines.update(dt);
    this.chips.update(dt);
    this.boards.update(dt);
    for (const pool of this.pools)
      for (const p of pool.list) {
        if (p.life <= 0) continue;
        p.life -= dt;
        const m = p.mesh;
        if (p.life <= 0) {
          m.visible = false;
          continue;
        }
        if (pool === this.decals) {
          m.material.opacity = Math.min(0.85, p.life * 0.5);
          continue;
        }
        if (pool === this.shells) {
          p.v.y -= 11.6 * dt;
          m.position.addScaledVector(p.v, dt);
          m.rotation.x += p.spin.x * dt;
          m.rotation.y += p.spin.y * dt;
          m.rotation.z += p.spin.z * dt;
          const floor = surfaceHeight(m.position.x, m.position.z);
          if (m.position.y < floor + 0.02) {
            m.position.y = floor + 0.02;
            p.v.y = Math.abs(p.v.y) * 0.32;
            p.v.x *= 0.76;
            p.v.z *= 0.76;
            p.spin.multiplyScalar(0.56);
            if (p.v.y < 0.28) m.rotation.z = Math.PI / 2;
          }
          continue;
        }
        const age = 1 - p.life / p.initial;
        p.v.multiplyScalar(Math.exp(-1.16 * dt));
        p.v.y += p.lift * dt;
        p.v.x += 0.26 * dt;
        m.position.addScaledVector(p.v, dt);
        m.material.rotation += p.spin * dt;
        m.material.opacity =
          p.alpha * (1 - age) * (pool === this.clouds ? 1 : 1 - age);
        const size = p.size + p.growth * Math.sqrt(age);
        m.scale.set(size, size * (pool === this.flames ? 1.22 : 1), 1);
      }
    if (this.lightTime > 0) {
      this.lightTime = Math.max(0, this.lightTime - dt);
      this.light.intensity = 13 * (this.lightTime / 0.43) ** 2;
    }
  }
  reset() {
    this.lines.reset();
    this.chips.reset();
    this.boards.reset();
    for (const pool of this.pools)
      for (const p of pool.list) {
        p.life = 0;
        p.mesh.visible = false;
      }
    this.vehicleClock =
      this.trafficClock =
      this.lightTime =
      this.light.intensity =
        0;
  }
}

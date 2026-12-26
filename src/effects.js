import { WATER, FULL_LIMIT } from "./theatre.js?rev=20261226-r1";
import { fieldCanister } from "./throw.js?rev=20261226-r1";
import { GUNS } from "./ordnance.js?rev=20261226-r1";
import { billboardPass, spriteState } from "./blast-view.js?rev=20261226-r1";
import { footprint } from "./walker.js?rev=20261226-r1";
import { maps, glowMap, srgb } from "./art.js?rev=20261226-r1";
import { smokeTexture } from "./atmosphere.js?rev=20261226-r1";
import { surfaceImpact, targetImpact } from "./impact-view.js?rev=20261226-r1";
import { strikeMarks } from "./strike-marks.js?rev=20261226-r1";
import {
  clamp,
  castWorld,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";

const T = window.THREE;
const rand = Math.random;
const up = new T.Vector3(0, 1, 0);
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
  function spawn(p, v, shade, size, duration, width = 1) {
    const chip = pool.take();
    chip.position.copy(p);
    chip.v.copy(v);
    chip.life = duration;
    chip.size = size;
    chip.width = width;
    chip.spin = rand() * 33 - 16;
    chip.shade = shade;
  }
  function update(dt) {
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
    }
  }
  // Pack once per view, after the lens and chase boom have settled. Keep
  // the simulated path but cap apparent diameter at ~3% of frame height.
  const forward = new T.Vector3();
  const delta = new T.Vector3();
  function project(camera) {
    forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const limit = 0.019 / camera.projectionMatrix.elements[5];
    let n = 0;
    for (const c of pool.list) {
      if (c.life <= 0) continue;
      const depth = delta.subVectors(c.position, camera.position).dot(forward);
      if (depth <= camera.near) continue;
      const scale = Math.min(
        c.size * clamp(c.life * 9, 0, 1),
        (depth - camera.near) * limit,
      );
      pose.position.copy(c.position);
      pose.rotation.set(c.spin * c.life, c.spin * 0.7, c.life * 7);
      pose.scale.set(scale * c.width, scale * 0.53, scale * 1.54);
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
  return { spawn, update, project, reset };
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
  function scatter(broken, origin, walls) {
    const { x, z, bottom, top, count, stack } = broken;
    const half = (stack.collider.maxX - stack.collider.minX) * 0.5;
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
    for (let i = 0; i < 3 + 4 * count; i++) {
      const m = pool.take(),
        a = rand() * Math.PI * 2,
        speed = 1 + rand() * 4;
      const c = Math.cos(a),
        s = Math.sin(a);
      // Break outward off the nearest face. A surviving lower row is
      // solid; do not trap new boards inside the intact footprint.
      const reach = stack.collider.disabled
        ? 0.45
        : (half + 0.13) / Math.max(Math.abs(c), Math.abs(s));
      m.position.set(
        x + c * reach,
        bottom + 0.075 + rand() * (top - bottom - 0.12),
        z + s * reach,
      );
      m.v.set(c * speed + dx * f, 1.04 + rand() * 2.7, s * speed + dz * f);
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
          FULL_LIMIT,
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

// One dynamic buffer for swept projectiles, turret streaks and sparks.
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
  function fire(from, to, hostile, flight = 0) {
    const m = pool.take();
    m.position.copy(from);
    const length = m.v.subVectors(to, from).length();
    m.initial = m.life = flight || clamp(length * 0.00164, 0.044, 0.158);
    m.v.divideScalar(m.life);
    m.spark = false;
    m.green = hostile ? 0.28 : 0.73;
    m.blue = hostile ? 0.18 : 0.37;
    m.tail = 0.02;
  }
  function spark(p, v, floor = 0.013, life, spray = false) {
    const m = pool.take();
    m.position.copy(p);
    m.v.copy(v);
    m.initial = m.life = life ?? 0.14 + rand() * 0.41;
    m.floor = floor;
    m.spark = true;
    m.tail = life == null ? 0.031 : spray ? 0.004 : 0.007 + 0.019 * rand();
    m.green = spray ? 0.96 : 0.62;
    m.blue = spray ? 1 : 0.12;
  }
  function update(dt, rounds) {
    let n = 0;
    // Never draw beyond the swept contact. Leave the first few metres
    // clear of the optic. Only the central pellet of a shell has a trace.
    for (const r of rounds) {
      if (n >= capacity * 2) break;
      if (r.distance < 5 || !r.tracer) continue;
      const p = r.at,
        v = r.velocity,
        t = Math.min(0.014, (r.distance - 3) / r.gun.velocity);
      const hostile = r.source?.team === -1;
      const floor = Math.max(0, 1 - r.distance / 35);
      points.setXYZ(
        n,
        p.x - t * v.x,
        p.y - t * v.y - 0.04 - 0.12 * floor,
        p.z - t * v.z,
      );
      colors.setXYZ(n++, 0.34, hostile ? 0.07 : 0.19, 0.03);
      points.setXYZ(n, p.x, p.y, p.z);
      colors.setXYZ(n++, 1, hostile ? 0.58 : 0.89, hostile ? 0.21 : 0.57);
    }
    for (const m of pool.list) {
      if (n >= capacity * 2) break;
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
      if (m.spark && p.y < m.floor) {
        p.y = m.floor;
        v.y = Math.abs(v.y) * 0.29;
      }
      const tail = Math.min(m.initial - m.life, m.tail);
      const f = m.life / m.initial;
      const alpha = m.spark ? f * f : Math.min(1, f * 3) * 0.68;
      points.setXYZ(n, p.x - tail * v.x, p.y - tail * v.y, p.z - tail * v.z);
      colors.setXYZ(n++, alpha * 0.071, alpha * 0.031, alpha * 0.008);
      points.setXYZ(n, p.x, p.y, p.z);
      colors.setXYZ(n++, alpha, m.green * alpha, m.blue * alpha);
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
  constructor(scene, coast, onCasing) {
    this.onCasing = onCasing;
    this.chips = fragments(scene);
    this.boards = wreckage(scene);
    this.lines = streaks(scene);
    this.v = new T.Vector3();
    const billboards = (n) => ringPool(n, () => ({ mesh: spriteState() }));
    this.clouds = billboards(168);
    this.flames = billboards(46);
    this.flares = billboards(22);
    this.orbs = billboards(30);
    this.passes = [
      billboardPass(scene, smokeTexture(), false, this.clouds),
      billboardPass(scene, smokeTexture(), true, this.flames),
      billboardPass(scene, glowMap(), true, this.flares, this.orbs),
    ];
    const ring = new T.RingGeometry(0.947, 1, 72);
    this.ripples = ringPool(20, () => {
      const mesh = new T.Mesh(
        ring,
        new T.MeshBasicMaterial({
          transparent: true,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      scene.add(mesh);
      return { mesh };
    });
    this.lowDetail = false;
    this.decals = strikeMarks(scene);
    this.mark = this.decals.mark;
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
      color: srgb(0xc08d47),
      metalness: 0.74,
      roughness: 0.42,
      side: T.DoubleSide,
    });
    this.brass = bronze;
    this.shotCase = bronze.clone();
    this.shotCase.color.copy(srgb(0x9d3b23));
    this.shotCase.metalness = 0.27;
    this.shells = ringPool(23, () => {
      const mesh = new T.Mesh(hull, bronze);
      scene.add(mesh);
      return { mesh, spin: new T.Vector3() };
    });
    // Shared geometry for the small, rotating striped game prop.
    this.throwable = fieldCanister(false);
    this.canister = fieldCanister(true);
    this.light = new T.PointLight(0xff9849, 0, 16);
    // The mirror renders only the nested coastal scene. The flash belongs
    // there, not just on layer 1: both renders must see the same point light
    // or the first pan past each shoreline compiles a new shader variant.
    this.light.layers.enable(1);
    coast.add(this.light);
    this.lightTime = 0;
    this.pools = [
      this.clouds,
      this.flames,
      this.flares,
      this.orbs,
      this.ripples,
      this.shells,
    ];
    this.vehicleClock = this.trafficClock = 0;
  }
  project(camera) {
    this.chips.project(camera);
    for (const pass of this.passes) pass(camera);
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
  arc(from, at, human) {
    const start = new T.Vector3().copy(from),
      end = new T.Vector3().copy(at);
    start.y -= 0.21;
    const color = human ? 0x65eaff : 0xff9d64;
    const offset = this.v.set(0, 0.3, 0);
    this.puff(this.flares, end, offset, color, 3.6, 5.4, 0.38, 1.15);
    for (let i = 0; i < 3; i++) {
      const p = this.orbs.take();
      p.mesh.position.copy(start);
      p.round = null;
      p.shed = false;
      p.initial = p.life = 0.09 + 0.035 * i;
      p.v.subVectors(end, start).divideScalar(p.life);
      p.mesh.scale.setScalar((p.size = 2.8 - i * 0.68));
      p.mesh.material.color.copy(srgb(color));
      p.mesh.material.opacity = 1;
      p.mesh.visible = true;
    }
    this.tracer(start, end, !human);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      this.lines.spark(
        end,
        offset.set(Math.sin(a) * 7, 2 + rand() * 8, Math.cos(a) * 7),
      );
    }
  }
  pulseTrail(cast, from, to, duration, round) {
    const { v, special, side } = cast;
    const gun = !special && GUNS[v.id],
      heated = !!gun || v.id === "kite" || v.id === "osprey";
    const pt = this.orbs.take(),
      m = pt.mesh;
    const tint =
      heated && !special
        ? side < 0
          ? 0xff803e
          : 0xffd281
        : side < 0
          ? 0xff955f
          : v.id === "atlas"
            ? 0x79ffe6
            : special
              ? 0xffcd71
              : 0xa6ecff;
    const eye = v.chassis;
    pt.round = round;
    const pos = m.position.copy(from);
    if (!cast.forwardSeat && from === cast.origin) {
      // The two visual conduits alternate. Both resolve to the indicated
      // point regardless of camera mode or driving direction.
      const wing =
        (eye.air ? 1.65 : 0.94) * eye.halfWidth * (cast.serial % 2 ? 1 : -1);
      pos.x += Math.cos(v.yaw) * wing;
      pos.z -= Math.sin(v.yaw) * wing;
      pos.y -= 0.27;
      if (v.pulseOrigin) {
        // Follow the independent gimbal. On a double pulse each arm lights
        // once, even when the hull turns between the two visual beats.
        const phase = cast.emitted ?? 0;
        v.pulseOrigin(pos, (cast.serial + phase) % 2 ? 1 : -1);
        cast.emitted = phase + 1;
      }
      if (gun) {
        // Never spawn the projectile on the far side of a wall. A blocked
        // barrel still kicks dust at the actual point of contact.
        const dir = normalised.subVectors(to, from);
        const room = dir.length();
        dir.normalize();
        pos.copy(from).addScaledVector(dir, Math.min(gun.barrel, room * 0.83));
        this.muzzleBlast(pos, dir, gun.weight, room - gun.barrel);
      }
      if (v.id === "kite") {
        pos.y = v.y + 1.02;
        pos.x = v.x + Math.cos(v.yaw) * wing - Math.sin(v.yaw) * 0.8;
        pos.z = v.z - Math.sin(v.yaw) * wing - Math.cos(v.yaw) * 0.8;
      }
    }
    pt.initial = pt.life = Math.max(0.01, duration);
    pt.v.subVectors(to, pos).divideScalar(pt.life);
    pt.shed =
      (!cast.ap && !!gun) ||
      (cast.special && (v.id === "kite" || v.id === "bison"));
    pt.steam = 0.012;
    pt.size = gun
      ? (cast.ap ? 0.88 : 1.61) * gun.weight
      : special || eye.tracked
        ? 1.97
        : eye.air
          ? 1.26
          : 1.3;
    m.material.color.copy(srgb(tint));
    m.material.opacity = 1;
    m.scale.setScalar(pt.size);
    m.visible = true;
    this.puff(
      this.flares,
      pos,
      this.v.set(0, 0, 0),
      tint,
      gun ? 4.25 * gun.weight : pt.size * 0.82,
      0.65,
      0.097,
      1.14,
    );
    if (!round) this.lines.fire(pos, to, side < 0, duration);
  }
  muzzleBlast(pos, dir, scale, room) {
    const v = this.v;
    const lateral = new T.Vector3().crossVectors(dir, up).normalize();
    const at = pos.clone();
    // Short core, two side vents, then a low expanding skirt of dust.
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      v.copy(dir).multiplyScalar(
        i < 2 ? Math.min(Math.max(0, room), 18) : 2 + rand() * 3,
      );
      v.addScaledVector(lateral, (i < 2 ? 2 : 8 + 7 * rand()) * scale * side);
      v.y += rand() * 2;
      this.puff(
        this.flames,
        pos,
        v,
        i < 2 ? 0xffeba8 : 0xff922e,
        0.48 * scale,
        (i < 2 ? 2.83 : 1.87) * scale,
        0.118 + rand() * 0.116,
        1.65,
      );
      if (i === 2 || i === 3) {
        v.multiplyScalar(0.62);
        v.y = 1.26;
        this.puff(
          this.clouds,
          pos,
          v,
          0xb4afa6,
          0.63 * scale,
          2.71 * scale,
          0.91,
          0.33,
        );
      }
      at.copy(pos).addScaledVector(lateral, side * 0.38);
      const h = surfaceHeight(at.x, at.z);
      if (pos.y - h < 3.5) {
        at.y = Math.max(WATER, h) + 0.22;
        v.copy(lateral)
          .multiplyScalar(side * (7 + rand() * 5) * scale)
          .addScaledVector(dir, (i - 2) * 1.53);
        v.y = rand() * 1.4;
        this.puff(
          this.clouds,
          at,
          v,
          h <= WATER ? 0xc0dddd : 0xc2ae8e,
          0.87,
          3.84 * scale,
          1 + rand() * 0.79,
          0.38,
        );
      }
    }
    this.lightBurst(pos, 0.295, 0.23);
  }
  lightBurst(pos, duration, rise) {
    if (this.lightTime > duration * 0.82) return;
    this.light.position.copy(pos);
    this.light.position.y += rise;
    this.lightTime = duration;
  }
  blastFront(pos, scale, water, ground) {
    const at = pos.clone(),
      v = this.v;
    if (!water && ground)
      this.mark(
        at.setY(surfaceHeight(pos.x, pos.z) + 0.026),
        up,
        scale * 3.03,
        27,
      );
    for (let i = 0; i < 12 * scale; i++) {
      const a = 2.4 * i + rand() * 0.25,
        c = Math.cos(a),
        s = Math.sin(a);
      const radial = scale * (2 + rand() * 6);
      v.set(c * radial, (1 + rand() * 6) * scale, s * radial);
      if (!water) {
        this.lines.spark(pos, v);
        this.chips.spawn(
          pos,
          v,
          i % 3 ? 0x64584e : 0x342d2a,
          0.021 + rand() * 0.067,
          1.35 + rand() * 0.73,
        );
      }
      if (i % 3 !== 0) continue;
      if (!water)
        this.puff(
          this.flames,
          pos,
          v,
          i % 2 ? 0xff8d28 : 0xffcc70,
          0.54 * scale,
          1.83 * scale,
          0.24 + rand() * 0.34,
          1.55,
          -2.3,
        );
      if (ground) {
        at.set(pos.x + c * 0.28 * scale, pos.y, pos.z + s * 0.28 * scale);
        at.y = Math.max(WATER, surfaceHeight(at.x, at.z)) + 0.27;
        v.set(c * 9, 0.61 + rand(), s * 9).multiplyScalar(scale);
        this.puff(
          this.clouds,
          at,
          v,
          water ? 0xc5dfe4 : 0xbda786,
          0.49,
          2.61 * scale,
          0.83 + rand() * 0.52,
          0.55,
        );
      }
      v.set(
        1.05 + c * 1.62,
        (water ? 9 : 3.51) + rand() * 3,
        s * 1.62,
      ).multiplyScalar(scale);
      this.puff(
        this.clouds,
        pos,
        v,
        water ? 0xdeeded : i % 2 ? 0x504841 : 0x3d3b37,
        0.57 * scale,
        2.36 * scale,
        water ? 0.74 : 1.47 + rand() * 0.98,
        water ? 0.53 : 0.84,
        water ? -13 : 0.72,
      );
    }
    if (!water) this.lightBurst(pos, 0.38, 0.77);
  }
  dartImpact(pos, normal, surface) {
    this.impact(pos, normal, surface, false);
    if (surface === "water") return;
    this.puff(
      this.flares,
      pos,
      this.v.copy(normal),
      0xffedc1,
      1.1,
      2.65,
      0.095,
      1.4,
    );
    for (let i = 0; i < 15; i++) {
      const v = this.v.copy(normal).multiplyScalar(3 + rand() * 14);
      v.x += (rand() - 0.5) * 16;
      v.y += rand() * 7;
      v.z += (rand() - 0.5) * 16;
      if (surface === "metal") this.lines.spark(pos, v);
      if (i % 4 === 0)
        this.puff(
          this.clouds,
          pos,
          v.multiplyScalar(0.22),
          0x8c8c80,
          0.31,
          1.55,
          0.48,
          0.56,
        );
    }
  }
  pulseImpact(cast, pos, beat) {
    const scale = clamp(beat.radius / 6, 0.49, 2.08);
    const water =
      surfaceHeight(pos.x, pos.z) < WATER + 0.15 && pos.y < WATER + 2;
    const service = cast.v?.id === "atlas";
    const tint = service
      ? 0x78ffcb
      : water
        ? 0xbfedff
        : cast.side < 0
          ? 0xff7352
          : 0xffc77b;
    const core = this.v.set(0, 0.78, 0);
    this.puff(
      this.flares,
      pos,
      core,
      tint,
      2.85 * scale,
      2.38 * scale,
      0.22,
      1.18,
    );
    const floor = Math.max(WATER, surfaceHeight(pos.x, pos.z));
    if (pos.y - floor < 4 && (water || beat.ride || cast.special))
      this.ripple(
        pos,
        beat.radius,
        beat.ride ? 0.83 : 0.55,
        tint,
        cast.special ? 0.64 : 0.31,
      );
    if (
      !service &&
      !beat.ride &&
      (beat.strength >= 90 || (!cast.special && GUNS[cast.v.id]))
    ) {
      this.blastFront(pos, scale, water, pos.y - floor < 2);
      return;
    }
    const v = this.v;
    for (let i = 0; i < 5 * scale; i++) {
      const a = i * 2.4 + rand() * 0.4;
      v.set(Math.cos(a), 0.34 + rand() * 0.78, Math.sin(a)).multiplyScalar(
        4.6 * scale,
      );
      this.lines.spark(pos, v);
      if (i % 2 === 0)
        this.puff(
          this.clouds,
          pos,
          v,
          water ? 0xe0f8fc : 0xa59887,
          0.48,
          2.7 * scale,
          water ? 0.57 : 0.98,
          beat.ride ? 0.22 : 0.49,
        );
    }
    if (!beat.ride && (cast.special || beat.strength >= 100)) {
      this.puff(
        this.flames,
        pos,
        v.set(0, 2.86, 0),
        tint,
        1.25 * scale,
        1.4,
        0.39,
        0.82,
      );
      this.lightBurst(pos, 0.32, 0.85);
    }
  }
  ripple(pos, radius, duration, tint = 0xc7f2f7, alpha = 0.6) {
    const wave = this.ripples.take();
    const floor = Math.max(WATER, surfaceHeight(pos.x, pos.z));
    wave.mesh.position.set(pos.x, floor + 0.15, pos.z);
    wave.mesh.material.color.copy(srgb(tint));
    wave.mesh.material.opacity = wave.alpha = alpha;
    wave.initial = wave.life = duration;
    wave.size = radius;
    wave.mesh.scale.setScalar(0.14);
    wave.mesh.visible = true;
  }
  impact(pos, normal, surface, fixed, dir, wall) {
    surfaceImpact(this, pos, normal, surface, fixed, dir, wall);
  }
  hit(pos, head = false, dir, training = false) {
    targetImpact(this, pos, head, dir, training);
  }
  breakCrate(broken, origin, walls) {
    this.boards.scatter(broken, origin, walls);
    const pos = new T.Vector3(broken.x, broken.y, broken.z);
    const scale = broken.count === 1 ? 0.58 : 1;
    for (let i = 0; i < 22 * scale; i++) {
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
      if (i < 6 * scale)
        this.puff(
          this.clouds,
          pos,
          v.multiplyScalar(0.46),
          0xb69c7c,
          0.83 * scale,
          1.86 * scale,
          1.5 * scale,
          0.66 * scale,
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
    if (j.chassis.walker && j.planted && !j.destroyed) {
      for (const side of [-1, 1]) {
        const { x, z } = footprint(j, side);
        this.puff(
          this.clouds,
          normalised.set(x, surfaceHeight(x, z) + 0.09, z),
          this.v.set((x - j.x) * 0.57, 0.78, (z - j.z) * 0.57),
          wet ? 0xcde2e7 : 0xc1a78b,
          0.57,
          1.35,
          0.39,
          0.3,
        );
      }
    }
    this.vehicleClock -= dt;
    if (this.vehicleClock <= 0) {
      this.vehicleClock = j.chassis.foil && j.afloat ? 0.053 : 0.091;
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
    if (!j.chassis.walker && (speed > 4 || (amphibious && j.rpm > 0.32))) {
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
            j.afloat ? 1.97 + j.foil * 1.06 : 1.36,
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
  shell(pos, yaw, type) {
    const p = this.shells.take();
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const short = type === "smg" || type === "pistol";
    const sg = type === "sg";
    p.type = type;
    p.settled = p.contact = false;
    p.mesh.material = sg ? this.shotCase : this.brass;
    p.mesh.scale.set(
      sg ? 0.65 : 0.42,
      sg ? 0.84 : short ? 0.36 : 0.62,
      sg ? 0.65 : 0.42,
    );
    p.mesh.position.copy(pos);
    p.mesh.position.x += 0.15 * c - 0.43 * s;
    p.mesh.position.z -= 0.15 * s + 0.43 * c;
    p.mesh.position.y -= 0.112;
    const side = (sg ? 1.3 : 1.6) + rand() * 0.63;
    const along = rand() * 0.36 - 0.51;
    p.v.set(c * side - s * along, 0.85 + rand() * 0.71, -s * side - c * along);
    p.spin.set(rand() * 20, rand() * 23, rand() * 21);
    p.mesh.rotation.set(Math.PI * 0.5, yaw, 0);
    p.mesh.visible = true;
    p.life = 4.3;
  }
  update(dt, obstacles, rounds = []) {
    this.lines.update(dt, rounds);
    this.chips.update(dt);
    this.boards.update(dt);
    this.decals.update(dt);
    for (const pool of this.pools)
      for (const p of pool.list) {
        if (p.life <= 0) continue;
        p.life -= dt;
        const m = p.mesh;
        if (p.life <= 0) {
          m.visible = false;
          continue;
        }
        if (pool === this.orbs) {
          if (p.round) {
            if (p.round.ended) {
              p.life = 0;
              p.round = null;
              m.visible = false;
              continue;
            }
            m.position.copy(p.round.at);
          } else m.position.addScaledVector(p.v, dt);
          const phase = 1 - p.life / p.initial;
          m.scale.setScalar(p.size * (0.74 + phase * 0.68));
          if (p.shed && (p.steam -= dt) <= 0) {
            p.steam = 0.021;
            this.puff(
              this.clouds,
              m.position,
              this.v.set(0.51, 0.31, 0),
              0xdddcce,
              0.27,
              0.91,
              0.49,
              0.26,
            );
          }
          continue;
        }
        if (pool === this.ripples) {
          const phase = 1 - p.life / p.initial;
          m.scale.setScalar(p.size * (1 - (1 - phase) ** 2));
          m.material.opacity = p.alpha * (1 - phase) ** 1.25;
          continue;
        }
        if (pool === this.shells) {
          if (p.settled) {
            if (p.life < 0.34) m.scale.multiplyScalar(p.life / (p.life + dt));
            continue;
          }
          p.v.y -= 11.6 * dt;
          const dir = this.v.copy(p.v);
          const length = dir.length() * dt;
          dir.normalize();
          const hit = castWorld(
            m.position,
            dir,
            obstacles,
            length,
            0.008,
            surfaceHeight,
          );
          if (hit) {
            const n = normalised.copy(hit.normal);
            m.position
              .addScaledVector(dir, hit.distance)
              .addScaledVector(n, 0.002);
            if (!p.contact) {
              this.onCasing(m.position, p.type, hit.collider);
              p.contact = true;
            }
            p.v.addScaledVector(n, -1.41 * p.v.dot(n)).multiplyScalar(0.69);
            p.spin.multiplyScalar(0.51);
            if (n.y > 0.5 && p.v.y < 0.34) {
              m.rotation.set(0, m.rotation.y, Math.PI / 2);
              p.settled = true;
              continue;
            }
          } else m.position.addScaledVector(p.v, dt);
          m.rotation.x += p.spin.x * dt;
          m.rotation.y += p.spin.y * dt;
          m.rotation.z += p.spin.z * dt;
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
    for (const pass of this.passes) pass(null);
    this.chips.reset();
    this.boards.reset();
    this.decals.reset();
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

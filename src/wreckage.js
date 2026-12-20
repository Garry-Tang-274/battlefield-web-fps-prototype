import { clamp, rng } from "./core.js?rev=20261220-r1";
import { canvasMap, glowMap } from "./art.js?rev=20261220-r1";
import { smokeTexture } from "./atmosphere.js?rev=20261220-r1";
import { billboardPass, spriteState } from "./blast-view.js?rev=20261220-r1";
import { FLEET } from "./vehicles.js?rev=20261220-r1";
import { STEP, launch, fall } from "./wreck-motion.js?rev=20261220-r1";
import { wreckKit } from "./wreck-kit.js?rev=20261220-r1";
import { wreckMetal } from "./wreck-metal.js?rev=20261220-r1";
const T = window.THREE;
const unit = (x) => clamp(x, 0, 1);

function tongues() {
  return canvasMap(128, 192, (c) => {
    const img = c.createImageData(128, 192);
    for (let i = 0; i < 128 * 192; i++) {
      const x = ((i % 128) - 64) / 64,
        y = 1 - (i >> 7) / 191;
      const t = x * 11 + y * 4 + 0.73 * Math.sin(y * 15 + x * 8);
      const curl =
        0.14 * Math.cos(t) +
        0.09 * Math.sin(t * 2 + y * 2) +
        0.076 * Math.sin(t * 5);
      const d = Math.abs(x + 0.23 * Math.sin(7 * y) * y + 0.19 * curl);
      const rim = (0.8 + curl - 0.21 * Math.cos(t * 2.1)) * (1 - y);
      const heat = unit((rim - d) * 2.82);
      const alpha = unit(y * 9) * unit((1 - y) * 7) * heat;
      img.data[i * 4] = 255;
      img.data[i * 4 + 1] = 99 + heat * 139;
      img.data[i * 4 + 2] = 28 + heat * 152;
      img.data[i * 4 + 3] = alpha * 255;
    }
    c.putImageData(img, 0, 0);
  });
}

// A single global budget for every simultaneous impact, not three new
// transparent meshes and a point light for each burning vehicle.
function particles(capacity) {
  const list = Array.from({ length: capacity }, () => ({
    mesh: spriteState(),
    life: 0,
  }));
  let head = 0;
  return {
    list,
    take() {
      const item = list[head];
      head = (head + 1) % capacity;
      item.life = 1;
      item.mesh.visible = true;
      return item;
    },
    clear() {
      head = 0;
      for (const p of list) p.life = 0;
    },
  };
}

function plume(scene, texture, add, name, ...pools) {
  const first = scene.children.length;
  const draw = billboardPass(scene, texture, add, ...pools);
  const node = scene.children[first];
  node.name = "Salvage / " + name;
  node.visible = false;
  return (camera) => {
    draw(camera);
    node.visible = node.geometry.instanceCount > 0;
  };
}

function place(p, x, y, z, w, h, angle, r, g, b, alpha) {
  const m = p.mesh;
  m.position.set(x, y, z);
  m.scale.set(w, h, 1);
  m.material.color.setRGB(r, g, b);
  m.material.opacity = alpha;
  m.material.rotation = angle;
}

export function createWreckage(scene, onCrash) {
  const kits = new Map(Object.values(FLEET).map((c) => [c.id, wreckKit(c)]));
  const slots = 24,
    capacity = Math.max(...Array.from(kits.values(), (p) => p.length));
  const metal = wreckMetal(scene, slots, kits);
  const clouds = particles(192),
    fire = particles(96),
    sparks = particles(256),
    lights = particles(120);
  const pool = Array.from({ length: slots }, () => ({
    unit: null,
    bodies: Array.from({ length: capacity }, () => ({})),
  }));
  const pose = new T.Object3D(),
    matrix = new T.Matrix4(),
    scorch = new T.Color(0);
  const right = new T.Vector3(),
    up = new T.Vector3(),
    front = new T.Vector3();
  const passes = [
    plume(scene, smokeTexture(), false, "Smoke", clouds),
    plume(scene, tongues(), true, "Flame", fire),
    plume(scene, glowMap(), true, "Sparks", sparks, lights),
  ];
  let serial = 0,
    live = false;

  function burst(j, time) {
    if (j.dummy || !j.destroyed || pool.some((w) => w.unit === j)) return;
    // There are 13 player and eight convoy slots. Even simultaneous
    // chain detonations can keep their own bodies until the bays reopen.
    const w = pool.find((w) => !w.unit);
    if (!w) return;
    const plan = kits.get(j.chassis.id);
    const rand = rng((++serial * 473427) ^ Math.round(j.x * 183 - j.z * 519));
    Object.assign(w, {
      unit: j,
      start: time,
      time,
      rand,
      number: plan.length,
      life: j.chassis.combat ? 24.4 : 21.4,
      nextPuff: time,
      nextSpark: time,
      salt: rand() * 8,
    });
    for (let i = 0; i < plan.length; i++) {
      const q = w.bodies[i];
      launch(q, j, plan[i], rand);
      if (plan[i].type === "turret") q.yaw = j.aimYaw ?? j.yaw;
    }
    live = true;
  }

  function spray(q, w, t, count, water, force) {
    const rand = w.rand;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2,
        speed = (0.8 + rand() * 5.72) * force;
      const p = sparks.take();
      Object.assign(p, {
        t,
        water,
        x: q.x,
        y: q.y + 0.16,
        z: q.z,
        vx: Math.sin(a) * speed,
        vz: Math.cos(a) * speed,
        vy: (1 + rand() * 4.45) * force,
        span: 0.21 + rand() * (water ? 0.68 : 0.46),
        width: (water ? 0.137 : 0.039) * (0.73 + rand() * 0.64),
      });
    }
  }

  function smoke(q, w, t, wet, water = false) {
    const p = clouds.take(),
      rand = w.rand;
    Object.assign(p, {
      t,
      water,
      jet: false,
      plume: q.plunging,
      x: q.x + (rand() - 0.5) * 0.44,
      y: q.y + 0.263,
      z: q.z + (rand() - 0.5) * 0.44,
      roll: rand() * Math.PI * 2,
      scale: 0.86 + rand() * 0.55,
      span: water ? 0.84 : 2.1 + rand() * 0.63,
      alpha: water
        ? 0.51
        : 0.437 * (1 - 0.42 * wet) * unit(1 - (t - w.start - 4.1) / 5.3),
      vx: water ? (rand() - 0.5) * 5 : 0.47 + wet * 0.55 + rand() * 0.33,
      vy: water ? 0.46 + rand() * 1.54 : 1.5 + rand() * 0.62,
      vz: water ? (rand() - 0.5) * 5 : (rand() - 0.46) * 0.76,
    });
    if (q.plunging) {
      // Cold smoke stays above the falling core. Hot gases initially
      // inherit some horizontal momentum, then peel off in the wind.
      p.vx += q.vx * 0.058;
      p.vz += q.vz * 0.058;
      p.span = 1.54 + rand() * 0.7;
      p.alpha = 0.93 - wet * 0.24;
      p.scale = 2.22 + rand() * 1.22;
    }
  }

  // The keel displaces water in a hollow crown. The fast sheet falls
  // back through a broader skirt of mist, leaving only the surface wake.
  function splash(q, w, t, force) {
    const rand = w.rand;
    const scale = 0.57 + 0.52 * force;
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4 + rand() * 0.18;
      const jet = i % 3 !== 0;
      const width = (jet ? 3.4 : 6.1) + rand() * 3.5;
      const rise = jet ? 8.1 + rand() * 6.9 : 2.1 + rand() * 3.1;
      const side = Math.sin(a),
        front = Math.cos(a);
      Object.assign(clouds.take(), {
        t,
        water: true,
        jet: true,
        plume: false,
        x: q.x + 0.79 * side,
        y: q.y + 0.08,
        z: q.z + 0.79 * front,
        roll: rand() * 0.3 - 0.15,
        scale: (jet ? 0.79 + rand() * 0.78 : 1.9 + rand()) * scale,
        span: (jet ? 0.83 : 1.07) + rand() * 0.38,
        alpha: jet ? 1.31 : 0.94,
        vx: width * scale * side,
        vy: rise * scale,
        vz: width * scale * front,
      });
    }
  }

  function projectParticles(time, camera) {
    let pending = false;
    for (const p of clouds.list) {
      if (!p.life) continue;
      const age = time - p.t,
        u = age / p.span;
      if (u >= 1) {
        p.life = 0;
        continue;
      }
      pending = true;
      if (p.jet) {
        const k = age * (1 - 0.47 * u);
        const x = p.x + p.vx * k,
          z = p.z + p.vz * k;
        const h = p.vy * age - 9.4 * age * age;
        if (h < -0.7) {
          p.life = 0;
          continue;
        }
        const dx = p.vx * right.x + p.vz * right.z;
        const lift = Math.max(0, p.vy - 13 * age);
        const width = p.scale * (0.78 + u * 0.83);
        const angle = p.roll - Math.atan2(dx, lift + 5) * 0.78;
        const alpha = p.alpha * unit(u * 22) * (1 - u) ** 1.25;
        place(
          p,
          x,
          p.y + h,
          z,
          width,
          width + lift * 0.24,
          angle,
          0.72,
          0.88,
          0.98,
          alpha,
        );
        continue;
      }
      const k = age * (p.water ? 1 : 0.59 + 0.71 * u);
      const x = p.x + p.vx * k,
        y = p.y + p.vy * age,
        z = p.z + p.vz * k;
      const r = p.scale * (0.7 + u * 1.24);
      const gap = camera.position.distanceTo(p.mesh.position.set(x, y, z));
      const alpha =
        p.alpha *
        unit(u * (p.plume ? 23 : 7)) *
        (1 - u) ** 1.41 *
        unit((gap - 0.37) * 0.52);
      const l = p.water ? 0.77 : (p.plume ? 0.012 : 0.031) + 0.126 * u;
      place(
        p,
        x,
        y,
        z,
        r,
        r * 1.14,
        p.roll + u * 0.677,
        l,
        l * 1.03,
        l * 1.08,
        alpha,
      );
      if (p.plume && age < 0.32 && gap > 1) {
        const heat = (1 - age / 0.32) ** 2;
        place(
          lights.take(),
          x,
          y,
          z,
          r * 1.3,
          r * 1.72,
          p.roll,
          2.5,
          0.53,
          0.038,
          heat,
        );
        place(
          fire.take(),
          x,
          y,
          z,
          r * 0.72,
          r * 1.32,
          p.roll * 0.5,
          2.37,
          0.42,
          0.09,
          heat * 1.52,
        );
      }
    }
    for (const p of sparks.list) {
      if (!p.life) continue;
      const age = time - p.t,
        u = age / p.span;
      const y = p.y + p.vy * age - 6.9 * age * age;
      if (u >= 1 || y < p.y - 0.17) {
        p.life = 0;
        continue;
      }
      pending = true;
      const k = age * (1 - u * 0.27);
      const vx = p.vx * (1 - u * 0.54),
        vy = p.vy - 13.8 * age,
        vz = p.vz * (1 - u * 0.54);
      const dx = vx * right.x + vy * right.y + vz * right.z,
        dy = vx * up.x + vy * up.y + vz * up.z;
      const span = p.width + Math.hypot(dx, dy) * 0.049;
      const d = 1 - u,
        a = Math.atan2(dy, dx) - Math.PI / 2;
      place(
        p,
        p.x + p.vx * k,
        y,
        p.z + p.vz * k,
        p.width,
        span,
        a,
        p.water ? 0.8 : 2.6,
        p.water ? 0.92 : 0.83 * d,
        p.water ? 1 : 0.17 * d,
        p.water ? 0.76 * d : 1.9 * d,
      );
    }
    return pending;
  }

  function burn(q, age, seed, wet, strength) {
    const u = age + seed,
      power = strength * (1 - 0.56 * wet);
    const glow = unit(1 - (age - 7) / 9.6) * power;
    if (q.gone || q.waterAt !== null || glow <= 0) return;
    const h = unit(1 - (age - 1.46) / 3.93) * power;
    const a = q.yaw;
    const x = q.x,
      y = q.y + 0.325,
      z = q.z;
    const flicker = 0.87 + 0.11 * Math.sin(u * 19) + 0.073 * Math.sin(u * 37);
    place(
      lights.take(),
      x,
      y + 0.058,
      z,
      2.36,
      1.12,
      0.1,
      1.71,
      0.277,
      0.015,
      glow * 0.63 * flicker,
    );
    for (let i = 0; i < 6; i++) {
      const size = 0.195 + 0.097 * Math.sin(u * 3 + i);
      const offset = 0.33 + 0.29 * Math.cos(i * 4.838);
      place(
        lights.take(),
        x + Math.sin(i * 2.4 + a) * offset,
        y - 0.07 + 0.043 * Math.sin(i * 13),
        z + Math.cos(i * 2.4 + a) * offset,
        size,
        size * 0.82,
        0.1,
        2.28,
        0.19 + 0.219 * size,
        0.01,
        glow * (0.72 + 0.38 * Math.sin(u * 6 + i * 31)),
      );
    }
    if (h <= 0) return;
    for (let i = 0; i < 6; i++) {
      const t = (u * (1.09 + 0.093 * i) + i * 0.611) % 1;
      const size =
        h *
        (0.77 + 0.31 * Math.cos(i * 5.17)) *
        (0.98 + 0.174 * Math.sin(u * 17 + i));
      const fx =
        x +
        Math.sin(i * 2.4 + a) * 0.37 +
        0.193 * t +
        0.051 * Math.sin(21 * t + i);
      const fz = z + Math.cos(i * 2.4 + a) * 0.422;
      place(
        fire.take(),
        fx,
        y + 0.38 * size + 0.142 * t,
        fz,
        (1.04 + 0.3 * Math.sin(5 * t + i)) * size,
        1.32 * size,
        -0.124 + 0.291 * Math.cos(6 * t + i),
        1.79,
        0.211 + 0.27 * (1 - t),
        0.041,
        1.2 * Math.sin(t * Math.PI) * unit(h * 5),
      );
    }
  }

  function publish(q, fade, camera) {
    const part = q.part,
      eye = camera.position;
    const distance = eye.distanceTo(q);
    const range =
      distance / Math.max(0.73, camera.projectionMatrix.elements[5]);
    const behind =
      (q.x - eye.x) * front.x +
      (q.y - eye.y) * front.y +
      (q.z - eye.z) * front.z;
    if (behind < -7 || range >= 221 || (range >= 97 && part.type === "skin"))
      return;
    const opacity =
      q.fade * unit((distance - 0.27) * 2.1) * unit((221 - range) / 29);
    const detail = range < 38 ? 2 : range < 104 ? 1 : 0;
    pose.rotation.set(q.pitch, q.yaw, q.roll, "YXZ");
    if (q.bounced && q.waterAt === null && q.vy === 0 && range < 105) {
      pose.position.set(q.x, q.y + 0.024, q.z);
      pose.scale.set(part.shadowX, 1, part.shadowZ);
      pose.updateMatrix();
      metal[3].put(
        pose.matrix,
        scorch,
        fade * opacity * (q.core ? 0.82 : 0.63),
      );
    }
    // Sink into bare ground. On a thin roof collapse in place instead
    // of sending a second silhouette down through the ceiling.
    pose.position.set(q.x, q.y - (q.support ? 0 : 0.115) * (1 - fade), q.z);
    // The fuselage keeps its depth until it strikes, then folds down
    // to a low, walkable shell. Disconnected panels retain their shape.
    pose.scale.set(1, q.plunging ? 4.54 : Math.max(0.014, fade), 1);
    pose.updateMatrix();
    const mask = opacity * unit(fade * (q.support ? 1 : 3.34));
    for (const item of part.items) {
      if (item.lod > detail) continue;
      matrix.multiplyMatrices(pose.matrix, item.matrix);
      metal[item.kind].put(matrix, item.tint, mask);
    }
  }

  function update(time, world, camera) {
    if (!live) return;
    live = false;
    fire.clear();
    lights.clear();
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    front.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const wet = world.rain.value;
    for (const w of pool) {
      if (!w.unit) continue;
      const age = time - w.start;
      if (!w.unit.destroyed || age > w.life || age < 0) {
        w.unit = null;
        continue;
      }
      const core = w.bodies[0];
      while (w.time + STEP <= time + 1e-7) {
        w.time += STEP;
        for (let i = 0; i < w.number; i++) {
          const q = w.bodies[i];
          if (q.gone) continue;
          fall(q, world, w.time);
          if (
            !q.impact ||
            time - w.time > 1.2 ||
            camera.position.distanceToSquared(q) > 135 ** 2
          )
            continue;
          const water = q.waterAt !== null;
          if (q.crash && time - w.time < 0.17) {
            if (water) splash(q, w, w.time, q.crash);
            onCrash(q, water, q.crash);
          }
          if (water) {
            const n = i ? 2 : 9;
            for (let k = 0; k < n; k++) smoke(q, w, w.time, wet, true);
          }
          if (q.impact > 4.45 || water)
            spray(
              q,
              w,
              w.time,
              i ? 4 : 22,
              water,
              clamp(q.impact * 0.095, 0.49, 1.41),
            );
        }
        if (
          core.waterAt === null &&
          w.time >= w.nextPuff &&
          w.time - w.start < 9.4
        ) {
          if (time - w.time < 2.5) smoke(core, w, w.time, wet);
          const speed = core.plunging
            ? Math.hypot(core.vx, core.vy, core.vz)
            : 0;
          w.nextPuff =
            w.time +
            (core.plunging
              ? clamp(0.78 / Math.max(1, speed), STEP * 2, 0.078)
              : 0.165 + 0.098 * w.rand());
        }
        if (
          core.waterAt === null &&
          w.time >= w.nextSpark &&
          w.time - w.start < 4.2
        ) {
          if (time - w.time < 0.68)
            spray(
              core,
              w,
              w.time,
              w.time - w.start < 0.05 ? 16 : 3,
              false,
              0.65,
            );
          w.nextSpark = w.time + 0.17 + 0.26 * w.rand();
        }
      }
      const fade = unit((w.life - age) / 2.8);
      for (let i = 0; i < w.number; i++) {
        const q = w.bodies[i];
        if (q.gone) continue;
        live = true;
        publish(q, fade, camera);
        if (i === 0 || q.part.type === "turret") {
          const gap = camera.position.distanceTo(q);
          burn(
            q,
            age,
            w.salt + i,
            wet,
            (i ? 0.63 : 1) * unit((gap - 0.53) * 1.1),
          );
        }
      }
      if (core.gone && w.bodies.every((q, i) => i >= w.number || q.gone))
        w.unit = null;
    }
    if (projectParticles(time, camera)) live = true;
    for (const b of metal) b.flush();
    for (const draw of passes) draw(camera);
  }

  function reset() {
    serial = 0;
    live = false;
    for (const w of pool) w.unit = null;
    for (const b of metal) b.flush();
    for (const p of [clouds, fire, sparks, lights]) p.clear();
    for (const draw of passes) draw(null);
  }
  return { burst, update, reset };
}

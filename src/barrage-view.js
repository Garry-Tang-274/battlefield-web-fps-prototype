// The launcher, trail, map overlay, warnings and collision query share
// one immutable record per tube. No separate visual targeting simulation.
import { arcAt, tubeAt } from "./barrage.js?rev=20261226-r1";
import { puffs, missile } from "./naval-effects.js?rev=20261226-r1";
import { WATER } from "./theatre.js?rev=20261226-r1";
import { clamp } from "./core.js?rev=20261226-r1";
const T = window.THREE;

export function barrageView(scene) {
  const root = new T.Group();
  scene.add(root);
  const up = new T.Vector3(0, 1, 0),
    axis = new T.Vector3(),
    at = new T.Vector3();
  const fog = puffs(root, 820, false),
    glow = puffs(root, 124, true, true);
  const fire = puffs(root, 132, true);
  // Local exhaust is not part of the low-frequency horizon reflection.
  root.children.forEach((m) => m.layers.disable(1));
  // Ground bursts from a nadir view need sideways expansion and residual
  // dust: a rising plume alone is almost invisible to the observer above.
  function burst(shot, age) {
    const { x, y, z } = shot.at;
    const wet = y < WATER + 0.24;
    const t = age,
      fade = clamp(1 - t / (wet ? 1.46 : 2.54), 0, 1);
    const energy = Math.max(0, 1 - t / 0.57);
    const seed = shot.beat.tube * 1.567;
    const bloom = (1 - Math.exp(-t * 8.5)) * 2.6;
    if (!wet)
      glow.put(
        x,
        y + 1.45,
        z,
        15,
        15,
        0,
        2.13,
        0.86,
        0.23,
        0.85 * Math.max(0, 1 - t * 3.3),
      );
    for (let i = 0; i < 8; i++) {
      const a = i * 2.39 + seed;
      const drift = ((i % 4) + 1) * 0.22 * bloom;
      const dx = x + Math.sin(a) * drift,
        dz = z + Math.cos(a) * drift;
      const h =
        y + 0.56 + Math.min(6, t * (wet ? 8 : 2.72)) * (0.6 + (i % 3) * 0.17);
      const size = (1.9 + t * 4.3) * (0.81 + 0.35 * Math.sin(a * 5));
      if (!wet && energy > 0) {
        const diam = bloom + 1.24 + 0.96 * Math.sin(a);
        fire.put(
          dx,
          h,
          dz,
          diam,
          diam * 1.17,
          a + t * 2,
          2.83,
          0.25 + 0.85 * energy * energy,
          0.09 * energy,
          0.82 * energy,
        );
      }
      const shade = wet ? 1.76 : 0.36 + 0.36 * (i % 2);
      fog.put(
        dx + t * 1.8,
        h + 0.48,
        dz - t * 0.45,
        size,
        size * 1.27,
        a + t * 0.37,
        shade * (wet ? 0.85 : 1.07),
        shade,
        shade * (wet ? 1.08 : 0.92),
        0.71 * fade * (1 - energy * 0.63),
      );
      if (t < 0.8) {
        const d = 5.15 * (1 - Math.exp(-t * 5.28));
        fog.put(
          x + d * Math.cos(a),
          y + 0.43 + t,
          z + d * Math.sin(a),
          1.6 + 3 * t,
          1.7 + 2 * t,
          a,
          1.29,
          1.23,
          1.17,
          (1 - t / 0.8) * 0.5,
        );
      }
    }
  }
  const rocket = missile();
  rocket.name = "Squall / motor";

  const bodies = [];
  let tails = [];
  root.visible = false;
  return function draw(g) {
    const t = g.time;
    if (g.phase === "menu" || (!g.rockets.length && !tails.length)) {
      root.visible = false;
      tails.length = 0;
      return;
    }
    root.visible = true;
    let n = 0;
    for (const shot of g.rockets) {
      if (!shot.airborne) continue;
      if (!shot.rendered) {
        shot.rendered = true;
        tails.push(shot);
      }
      if (!bodies[n]) {
        const item = rocket.clone();
        root.add(item);
        bodies.push(item);
      }
      const body = bodies[n++];
      const small = !!shot.exhaust;
      const motor = small ? 0.6 : 1;
      if (small) body.scale.set(0.19, 0.17, 0.19);
      else body.scale.set(0.53, 0.41, 0.53);
      body.visible = true;
      const phase = clamp((t - shot.start) / shot.duration, 0, 1);
      body.position.copy(shot.at);
      arcAt(shot, phase + 0.001, axis)
        .sub(body.position)
        .normalize();
      body.quaternion.setFromUnitVectors(up, axis);
      at.copy(body.position).addScaledVector(axis, small ? -0.39 : -0.95);
      glow.put(
        at.x,
        at.y,
        at.z,
        3.3 * motor,
        3.3 * motor,
        0,
        2.2,
        1.2,
        0.56,
        0.85,
      );
      for (let j = 1; j < 5; j++) {
        at.addScaledVector(axis, -0.164 * motor);
        const w = (0.86 - 0.113 * j) * motor;
        glow.put(at.x, at.y, at.z, w, w, 0, 3.7, 2.4, 0.75, 0.95);
      }
      const age = t - shot.start;
      // At game speed a rocket clears the sight in one frame. Leave
      // the short, hot column at its own tube, not at the moving motor.
      if (small && age < 0.134) {
        const heat = 1 - age / 0.134;
        at.copy(shot.origin);
        axis.subVectors(shot.origin, shot.exhaust).normalize();
        for (let j = 0; j < 5; j++) {
          at.addScaledVector(axis, 0.089);
          const d = (0.33 + j * 0.12) * (0.67 + 0.33 * heat);
          fire.put(
            at.x,
            at.y,
            at.z,
            d,
            d * 1.15,
            shot.beat.tube * 1.3 + j * 2.6 + age * 4,
            3.3,
            0.33 + 0.74 * heat,
            0.072 + 0.14 * heat,
            heat * (0.96 - j * 0.074),
          );
        }
      }
      if (age < 0.29) {
        const k = age / 0.29;
        const back = shot.exhaust ?? tubeAt(shot.plan, shot.beat.tube, -0.67);
        at.copy(back);
        for (let j = 0; j < 4; j++) {
          const w = (1 + j * 0.67) * (shot.exhaust ? 0.52 : 1);
          at.addScaledVector(axis, -0.5);
          glow.put(at.x, at.y, at.z, w, w, 0, 2.6, 1.1, 0.44, (1 - k) ** 2);
        }
      }
    }
    while (n < bodies.length) bodies[n++].visible = false;
    tails = tails.filter((r) => {
      const age = t - r.start;
      if (age < 0) return false;
      if (r.deadAt == null && !g.rockets.includes(r)) r.deadAt = t;
      if (r.impactAt != null) burst(r, t - r.impactAt);
      if (t - r.deadAt > 0.85)
        return r.impactAt != null && t - r.impactAt < 2.54;
      // Anchor each sprite to an emission time so the cloud stays behind
      // when the projectile stops early or a gate closes in its path.
      const last = Math.min(r.duration, (r.deadAt ?? t) - r.start);
      const step = 0.029;
      for (
        let i = Math.max(0, Math.floor((age - 0.85) / step));
        i * step <= last;
        i++
      ) {
        const dt = age - i * step,
          fade = clamp(1 - dt / 0.85, 0, 1);
        arcAt(r, (i * step) / r.duration, at);
        const w = 0.9 + dt * 2.56;
        fog.put(
          at.x + dt * 1.57,
          at.y + dt * 0.43,
          at.z + Math.sin(i * 2.4) * w * 0.16,
          w,
          1.35 * w,
          t * 0.41 + i * 2.35,
          1.32,
          1.34,
          1.32,
          0.51 * fade,
        );
      }
      if (age < 0.86) {
        const back = r.exhaust ?? tubeAt(r.plan, r.beat.tube, -0.76);
        const local = r.exhaust ? 0.39 : 1;
        for (let i = 0; i < 7; i++) {
          const k = i * 2.39,
            w = (1.21 + age * 4.6) * local;
          fog.put(
            back.x + Math.sin(k) * w * 0.47,
            back.y - (r.exhaust ? 0.47 : 1.25) + 0.32 * (i % 3) * local,
            back.z + Math.cos(k) * w * 0.44,
            w,
            w,
            k + age,
            1.19,
            1.12,
            0.99,
            (r.exhaust ? 0.44 : 0.65) * (1 - age / 0.86),
          );
        }
      }
      return true;
    });
    fog.flush();
    fire.flush();
    glow.flush();
  };
}

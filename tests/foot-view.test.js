import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT as dt } from "../src/config.js";
import { footView } from "../src/foot-view.js";
import { box } from "../src/core.js";
import { motionState, moveFoot } from "../src/movement.js";

const walker = () => ({
  ...motionState(),
  x: 0,
  y: 0,
  z: 0,
  eye: 1.7,
  ads: 0,
  gait: 0,
  yaw: 0,
  pitch: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  stamina: 100,
  staminaDelay: 0,
  grounded: true,
  sprint: 0,
});
test("display steps keep their speed above and below 120 Hz, even when the view turns", () => {
  const p = walker(),
    v = footView();
  const speed = 8.7;
  let left = 0,
    t = 0,
    n = 0;
  for (const hz of [60, 90, 100, 144, 165, 240, 170, 73]) {
    for (let f = 0; f < hz; f++) {
      left += 1 / hz;
      t += 1 / hz;
      while (left >= dt) {
        v.before(p);
        p.x += dt * speed;
        p.gait += dt * 3;
        left -= dt;
        n++;
      }
      p.yaw = Math.sin(t * 13) * 3;
      const saved = { ...p };
      const frame = v.sample(p, left / dt);
      assert.ok(Math.abs(frame.x - (t - dt) * speed) < 1e-9);
      assert.ok(Math.abs(frame.gait - (t - dt) * 3) < 1e-9);
      assert.equal(frame.yaw, undefined);
      assert.deepEqual(p, saved);
    }
  }
  assert.ok(Math.abs(n * dt - t) < 1.01 * dt);
});
test("use only travelled space at a wall; leaned and aimed views remain on the ray", () => {
  const p = walker(),
    v = footView(),
    keys = new Set(["KeyW", "ShiftLeft"]);
  const walls = [box(0, -1.7, 3, 2, 0.4)];
  for (let f = 0; f < 65; f++) {
    const previous = p.z;
    v.before(p);
    moveFoot(p, { keys, jumpBuffer: 0 }, dt, 1, walls, "pavement", 0, () => {});
    const frame = v.sample(p, 0.72);
    assert.ok(frame.z >= p.z && frame.z <= previous && frame.z >= -1.1001);
  }
  assert.equal(p.vz, 0);
  assert.ok(p.z < -1);
  p.z += 0.04;
  p.lean = -0.1;
  assert.equal(v.sample(p, 0.6), p);
  p.lean = 0.0001;
  assert.notEqual(v.sample(p, 0.6).z, p.z);
  for (p.ads of [0.5, 0.84, 1]) assert.equal(v.sample(p, 0.6), p);
});
test("never blend across seats, a down, a deploy or an interrupted tick", () => {
  const p = walker(),
    v = footView();
  for (let key of ["vehicle", "dead"]) {
    v.before(p);
    p[key] = true;
    assert.equal(v.sample(p, 0), p);
    v.before(p);
    p[key] = false;
    assert.equal(v.sample(p, 0), p);
  }
  v.before(p);
  p.x = 6;
  assert.equal(v.sample(p, 0), p);
  v.before(p);
  p.eye = 1.08;
  assert.equal(v.sample(p, 0), p);
  v.before(p);
  p.z = 0.01;
  v.reset();
  assert.equal(v.sample(p, 0), p);
});

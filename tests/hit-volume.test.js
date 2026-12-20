import test from "node:test";
import assert from "node:assert/strict";
import {
  rayCapsule,
  soldierHit,
  playerHit,
  plateHit,
} from "../src/hit-volume.js";
import { stepStance, stepLength } from "../src/gait.js";

const v = (x, y, z) => ({ x, y, z });
const fresh = () => ({ ...v(0, 0, 0), yaw: 0, walk: 0 });
const fromSide = (b, y, z, range = 7) =>
  soldierHit(v(-4, y, z), v(1, 0, 0), b, range, 9);
const fixed = (b, n = 120) => {
  for (let i = 0; i < n; i++) stepStance(b, 1 / 120);
  return b;
};

test("finite capsules stop at the nearest surface, including their ends and rays starting inside", () => {
  const a = v(0, 2, 0),
    b = v(0, 1, 0);
  assert.equal(rayCapsule(v(0, 5, 0), v(0, -1, 0), a, b, 0.25, 4), 2.75);
  assert.equal(rayCapsule(v(0, 0, 0), v(0, 1, 0), a, b, 0.25, 0.74), null);
  assert.equal(rayCapsule(v(0.1, 1.4, 0), v(0, 1, 0), a, b, 0.25, 1), 0);
  assert.equal(rayCapsule(v(3, 1.7, 0), v(-1, 0, 0), a, b, 0.25, 7), 2.75);
  assert.equal(rayCapsule(v(3, 1.7, 0), v(-1, 0, 0), a, b, 0.25, 2.74), null);
  assert.equal(rayCapsule(v(0.25, 2, 2), v(0, 0, -1), a, b, 0.25, 5), 2);
  assert.equal(rayCapsule(v(0.251, 2, 2), v(0, 0, -1), a, b, 0.25, 5), null);
  assert.equal(rayCapsule(v(4, 2, 0), v(-1, 0, 0), a, a, 0.25, 5), 3.75);
});

test("a crouching medic leans over the casualty; the old standing column is empty", () => {
  const b = fixed({ ...fresh(), duck: 0.49, assistTime: 0.46 });
  assert.equal(fromSide(b, 0.986, -0.539)?.head, true);
  assert.equal(fromSide(b, 1.29, -0.539), null);
  assert.equal(fromSide(b, 1.29, 0), null);
  assert.equal(fromSide(b, 0.245, -0.414)?.lower, true);
  assert.equal(fromSide(b, 0.986, -0.539, 2.5), null);
});

test("lean shifts the head and shoulders, but does not drag the feet or expose a prone stance", () => {
  const p = { ...fresh(), offsetX: 0.42, offsetZ: 0, eye: 1.7 };
  const shot = (x, y) => playerHit(v(x, y, 6), v(0, 0, -1), p, 8);
  assert.equal(shot(0.42, 1.71)?.head, true);
  assert.equal(shot(0, 1.71), null);
  assert.equal(shot(0.32, 1.23)?.head, false);
  assert.equal(shot(0.14, 0.18)?.lower, true);
  assert.equal(shot(0.46, 0.18), null);
  p.offsetX = 0;
  p.eye = 1.08;
  assert.equal(shot(0, 1.1)?.head, true);
  p.eye = 0.46;
  assert.equal(shot(0, 0.72), null);
  assert.equal(shot(0, 0.47)?.head, true);
});

test("moving range plates still use their scoring rings, not boot or posture volumes", () => {
  const plate = { ...fresh(), duck: 0.49, training: true };
  const shot = (y) => plateHit(v(0, y, 6), v(0, 0, -1), plate, 8);
  assert.equal(shot(1.72).head, true);
  assert.equal(shot(0.75).head, false);
  assert.equal(shot(0.2), null);
});

test("running, strafing, backpedalling and diving for cover shift the helmet independently of the camera", () => {
  for (const [x, z, engaged, shelter, y, depth] of [
    [0, -1, false, false, 1.58, -0.3],
    [-1, 0, true, false, 1.61, -0.2],
    [0, 1, true, false, 1.625, -0.13],
    [0, -1, false, true, 1.5, -0.44],
  ]) {
    const b = fixed({
      ...fresh(),
      moving: true,
      motionX: x,
      motionZ: z,
      target: engaged,
      sprint: 1,
      pressure: shelter ? 0.95 : 0,
      coverTime: shelter ? 2 : 0,
      coverDest: { kind: "shelter" },
    });
    for (let i = 0; i < 16; i++) {
      b.walk = (i * stepLength) / 8;
      assert.equal(fromSide(b, y, depth)?.head, true);
      assert.equal(fromSide(b, y + 0.3, depth), null);
      assert.equal(fromSide(b, 1.12, -0.076)?.head, false);
    }
  }
});

test("rounds can pass between the planted boots, not through a shin; feet rotate with the actor", () => {
  const b = fresh();
  const at = (x) => soldierHit(v(x, 0.22, 3), v(0, 0, -1), b, 6);
  assert.equal(at(0), null);
  assert.equal(at(-0.17)?.lower, true);
  assert.equal(at(0.17)?.lower, true);
  b.yaw = Math.PI / 2;
  assert.equal(fromSide(b, 0.22, 0), null);
  assert.equal(fromSide(b, 0.22, 0.17)?.lower, true);
  b.y = 1.2;
  assert.equal(fromSide(b, 1.42, 0.17)?.lower, true);
  assert.equal(fromSide(b, 0.22, 0.17), null);
});

test("the first slice after taking cover blends from the last pose, not a teleported silhouette", () => {
  const b = fresh();
  stepStance(b, 1 / 120);
  Object.assign(b, {
    moving: true,
    motionZ: -1,
    motionX: 0,
    pressure: 1,
    coverTime: 1,
    coverDest: { kind: "shelter" },
  });
  stepStance(b, 1 / 120);
  assert.equal(fromSide(b, 1.688, -0.139)?.head, true);
  assert.notEqual(fromSide(b, 1.5, -0.44)?.head, true);
  fixed(b);
  assert.equal(fromSide(b, 1.5, -0.44)?.head, true);
});

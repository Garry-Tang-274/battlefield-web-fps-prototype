import test from "node:test";
import assert from "node:assert/strict";
import { box, circleFree } from "../src/core.js";
import { moveFoot, vaultPath, motionState, stance } from "../src/movement.js";

function walk(walls = [], wet = 0) {
  const p = {
    x: 0,
    z: 1,
    y: 0,
    vx: 0,
    vz: 0,
    vy: 0,
    yaw: 0,
    eye: 1.7,
    stamina: 100,
    staminaDelay: 0,
    ads: 0,
    sprint: 0,
    grounded: true,
    gait: 0,
    ...motionState(),
  };
  const input = { keys: new Set(), jumpBuffer: 0 };
  const cues = [];
  const step = (frames) => {
    for (let i = 0; i < frames; i++) {
      moveFoot(p, input, 1 / 120, 1, walls, "pavement", wet, (cue) =>
        cues.push(cue),
      );
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.eye));
    }
  };
  return { p, input, step, cues };
}
test("vault lifts, clears, then sets down on the far side without clipping", () => {
  const walls = [box(0, 0, 4, 1.15, 0.86)];
  const { p, input, step, cues } = walk(walls);
  input.keys.add("KeyW");
  input.jumpBuffer = 0.1;
  step(1);
  assert.equal(stance(p), "vault");
  for (let t = 0; t < 96; t++) {
    step(1);
    assert.ok(circleFree(p.x, p.z, 0.39, walls, p.y, 1.24));
  }
  assert.equal(p.vault, null);
  assert.ok(p.z < -0.9);
  assert.equal(p.y, 0);
  assert.deepEqual(cues.slice(0, 2), ["vault", "land"]);
});
test("vault is denied at a tall stack, buried landing or low ceiling", () => {
  const { p } = walk(),
    wall = box(0, 0, 4, 1.15, 0.86);
  assert.equal(vaultPath(p, [box(0, 0, 4, 2, 0.86)]), null);
  assert.equal(vaultPath(p, [box(0, -0.98, 4, 1.04, 3)]), null);
  assert.equal(vaultPath(p, [wall, box(0, -1.4, 1, 0.46, 0.9)]), null);
  assert.equal(vaultPath(p, [wall, box(0, 0, 4, 0.3, 2, 2)]), null);
});
test("a running slide spends stamina, coasts farther when wet and locks out repeats", () => {
  function slide(wet) {
    const { p, input, step } = walk([], wet);
    input.keys = new Set(["KeyW", "ShiftLeft"]);
    step(120);
    const before = p.stamina,
      z = p.z;
    input.keys.add("KeyC");
    input.slideRequest = true;
    step(1);
    assert.equal(stance(p), "slide");
    assert.ok(p.stamina < before - 13);
    step(88);
    assert.equal(stance(p), "crouch");
    assert.ok(p.slideLock > 0);
    return z - p.z;
  }
  assert.ok(slide(1) > slide(0) + 0.3);
});
test("prone fits low passages, cannot stand inside one, space exits before jumping", () => {
  const walls = [box(0, -0.8, 8, 4, 1.5, 0.83)];
  const { p, input, step } = walk(walls);
  input.toggleProne = true;
  step(64);
  assert.equal(stance(p), "prone");
  assert.ok(p.eye < 0.5);
  input.keys.add("KeyW");
  step(150);
  assert.ok(p.z < -0.4);
  input.toggleProne = true;
  step(1);
  assert.equal(p.prone, true);
  step(170);
  input.jumpBuffer = 0.14;
  step(1);
  assert.equal(p.prone, false);
  assert.equal(p.grounded, true);
});
test("lean checks clearance and never changes the look angle or translates feet", () => {
  const { p, input, step } = walk([box(0.54, 0, 0.12, 4, 6)]);
  input.keys = new Set(["KeyF", "KeyD"]);
  step(96);
  assert.ok(p.offsetX > 0 && p.offsetX < 0.305);
  assert.equal(p.x, 0);
  input.keys = new Set(["KeyF", "KeyA"]);
  step(96);
  assert.ok(p.offsetX < -0.45);
  assert.equal(p.x, 0);
  assert.equal(p.yaw, 0);
});
test("steady focus drains stamina and releases when moving", () => {
  const { p, input, step } = walk();
  input.keys.add("ShiftLeft");
  input.aim = true;
  step(120);
  assert.ok(p.focus > 0.99 && p.stamina < 87);
  input.keys.add("KeyA");
  step(90);
  assert.ok(p.focus < 0.01);
});

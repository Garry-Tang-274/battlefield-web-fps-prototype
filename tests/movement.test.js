import test from "node:test";
import assert from "node:assert/strict";
import { box, circleFree, surfaceHeight } from "../src/core.js";
import {
  moveFoot,
  vaultPath,
  motionState,
  stance,
  postureKey,
} from "../src/movement.js";
import { sections } from "../src/breach.js";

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
  const step = (frames, surface = "pavement") => {
    for (let i = 0; i < frames; i++) {
      moveFoot(p, input, 1 / 120, 1, walls, surface, wet, (cue) =>
        cues.push(cue),
      );
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.eye));
    }
  };
  return { p, input, step, cues };
}
test("single-press infantry preferences keep a slide low and cancel on fire, walking away or aiming", () => {
  const { p, input, step } = walk();
  input.prefs = { toggleCrouch: true, toggleSprint: true };
  const press = (key) => {
    input.keys.add(key);
    postureKey(input, p, key);
    step(1);
    input.keys.delete(key);
  };
  input.keys.add("KeyW");
  press("ShiftLeft");
  step(76);
  assert.equal(stance(p), "sprint");
  press("KeyC");
  step(17);
  assert.equal(stance(p), "slide");
  step(100);
  assert.equal(stance(p), "crouch");
  press("ControlLeft");
  step(60);
  assert.equal(stance(p), "standing");
  press("ShiftRight");
  step(35);
  assert.equal(stance(p), "sprint");
  input.fire = true;
  step(2);
  input.fire = false;
  step(39);
  assert.equal(stance(p), "standing");
  press("ShiftLeft");
  step(35);
  input.keys.delete("KeyW");
  step(1);
  input.keys.add("KeyW");
  step(48);
  assert.equal(stance(p), "standing");
  input.keys.delete("KeyW");
  input.aim = true;
  press("ShiftLeft");
  step(55);
  assert.ok(p.focus < 0.1);
  input.keys.add("ShiftLeft");
  step(65);
  assert.ok(p.focus > 0.97);
  assert.equal(input.runLatch, false);
});
test("a tap-to-sprint dive still finishes prone and cannot latch into the next sprint", () => {
  const { p, input, step } = walk();
  input.prefs = { toggleSprint: true };
  input.keys.add("KeyW");
  postureKey(input, p, "ShiftLeft");
  step(64);
  input.toggleProne = true;
  step(159);
  assert.equal(stance(p), "prone");
  assert.equal(input.runLatch, false);
});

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
test("diagonal vaults respect the intact row and shorten at a breached seam", () => {
  for (const vertical of [false, true]) {
    const walls = sections(0, 0, 4.5, vertical).map((x) => x.collider);
    const { p } = walk(walls);
    p.x = vertical ? 1 : -0.45;
    p.z = vertical ? -0.45 : 1;
    p.yaw = vertical ? Math.PI / 2 + 0.565 : -0.565;
    const after = vaultPath(p, walls);
    assert.ok(after);
    assert.ok((vertical ? after.end.x : after.end.z) < -0.85);
    assert.ok(circleFree(after.end.x, after.end.z, 0.45, walls, 0, 1.86));
    walls[1].disabled = true;
    const gap = vaultPath(p, walls);
    assert.ok(gap);
    assert.ok(gap.duration < after.duration);
  }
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
function slideInto(walls = []) {
  const body = walk(walls);
  body.input.keys = new Set(["KeyW", "ShiftLeft"]);
  body.step(66);
  body.input.slideRequest = true;
  body.step(23);
  assert.equal(stance(body.p), "slide");
  return body;
}
test("S brakes even against a held W, stays low to aim and spends no second slide", () => {
  const { p, input, step, cues } = slideInto();
  const at = p.z,
    energy = p.stamina;
  input.keys.add("KeyS");
  input.aim = true;
  step(17);
  assert.equal(stance(p), "crouch");
  assert.ok(p.ads > 0.8 && p.eye < 1.12 && p.z < at && at - p.z < 0.5);
  assert.ok(p.slideLock > 0.8);
  input.keys.delete("KeyS");
  input.slideRequest = true;
  step(28);
  // Holding Shift with opposing keys also engages stationary focus.
  assert.ok(Math.abs(p.stamina - (energy - (14 * 17) / 120)) < 1e-6);
  assert.equal(stance(p), "standing");
  assert.equal(cues.filter((c) => c === "slideStop").length, 1);
  assert.equal(cues.filter((c) => c === "slide").length, 1);
});
test("Z chains a slide into prone without jumping, losing the lock or auto-standing", () => {
  const walls = [];
  const { p, input, step, cues } = slideInto(walls);
  const at = p.z;
  walls.push(box(0, at - 1.2, 4, 2, 0.08));
  input.toggleProne = true;
  input.jumpBuffer = 0.1;
  step(77);
  assert.equal(stance(p), "prone");
  assert.ok(p.eye < 0.49 && p.grounded && p.slideLock > 0 && p.z > at - 0.8);
  assert.ok(
    cues.includes("slideStop") &&
      !cues.some((c) => ["dive", "jump"].includes(c)),
  );
  input.keys.delete("ShiftLeft");
  step(3);
  input.keys.add("ShiftLeft");
  step(4);
  assert.ok(!p.prone);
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

function fullStride(walls = [], side = false) {
  const sim = walk(walls);
  sim.input.keys = new Set(["KeyW", "ShiftLeft"]);
  if (side) sim.input.keys.add("KeyD");
  sim.step(84);
  sim.cues.length = 0;
  sim.input.toggleProne = true;
  return sim;
}

test("a running dive follows velocity across a turn, then holds prone until a new sprint", () => {
  const { p, input, step, cues } = fullStride([], true);
  const { x, z, stamina } = p;
  step(1);
  assert.equal(stance(p), "dive");
  assert.equal(p.stamina, stamina - 20);
  assert.ok(!p.grounded && p.vy > 0);
  p.yaw = Math.PI;
  input.aim = true;
  step(22);
  assert.equal(p.ads, 0);
  assert.ok(p.y > 0.24 && p.y < 0.35);
  assert.equal(p.yaw, Math.PI);
  input.aim = false;
  input.toggleProne = input.slideRequest = true;
  input.jumpBuffer = 0.15;
  step(42);
  assert.equal(input.jumpBuffer, 0);
  assert.deepEqual(cues, ["dive", "diveLand"]);
  assert.ok(Math.abs(p.x - x - (z - p.z)) < 0.001);
  const distance = Math.hypot(p.x - x, p.z - z);
  assert.ok(distance > 3.6 && distance < 4.45);
  step(38);
  assert.equal(stance(p), "prone");
  assert.ok(p.grounded && p.slideLock > 0 && p.eye < 0.48);
  input.keys.delete("ShiftLeft");
  step(1);
  input.keys.add("ShiftLeft");
  step(1);
  assert.equal(p.prone, false);
});

test("dive cannot tunnel through a thin wall or cross either map boundary", () => {
  const walls = [];
  const { p, step, cues } = fullStride(walls);
  const edge = p.z - 1.8;
  walls.push(box(0, edge, 5, 2.2, 0.03));
  for (let i = 0; i < 72; i++) {
    step(1);
    assert.ok(p.z > edge);
    assert.ok(circleFree(p.x, p.z, 0.4, walls, p.y, p.eye + 0.15));
    if (i > 20 && p.dive > 0) assert.equal(p.vz, 0);
  }
  assert.equal(stance(p), "prone");
  assert.deepEqual(cues, ["dive", "diveLand"]);
  for (const limit of [83, 320]) {
    const sim = fullStride();
    sim.p.limit = limit;
    sim.p.x = limit - 1.5;
    sim.p.vx = -sim.p.vz;
    sim.p.vz = 0;
    sim.step(24);
    assert.equal(sim.p.x, limit);
    assert.equal(sim.p.vx, 0);
  }
});

test("going prone does not let the eyes pass through a low beam", () => {
  const walls = [];
  const { p, step } = fullStride(walls);
  walls.push(box(0, p.z - 1.7, 8, 2, 1.6, 0.85));
  for (let i = 0; i < 125; i++) {
    step(1);
    if (p.z < walls[0].maxZ) assert.ok(p.y + p.eye < 0.85);
  }
  assert.ok(p.z < walls[0].maxZ);
  assert.equal(stance(p), "prone");
});

test("a tired or occupied sprint cannot chain into a dive; Z still lowers to prone", () => {
  for (const block of [
    { stamina: 19 },
    { fieldTime: 0.3 },
    { slideLock: 0.1 },
    { reloadTime: 0.14 },
    { grenadeTime: 0.32 },
    { meleeTime: 0.1 },
  ]) {
    const { p, step, cues } = fullStride();
    Object.assign(p, block);
    step(1);
    assert.equal(stance(p), "prone");
    assert.ok(cues.includes("cloth") && !cues.includes("dive"));
  }
  const { p, input, step, cues } = walk();
  input.keys = new Set(["KeyW", "KeyC"]);
  step(130);
  assert.equal(stance(p), "crouch");
  assert.ok(cues.length > 0 && cues.every((c) => c === "crouch"));
});

test("a dive only braces once on uneven ground and gives way to swimming", () => {
  const { p, step, cues } = fullStride();
  step(45);
  assert.ok(p.grounded && p.dive);
  p.grounded = false;
  p.y += 0.015;
  step(8);
  assert.ok(p.grounded);
  assert.deepEqual(cues, ["dive", "diveLand"]);

  const bank = fullStride();
  bank.step(18);
  Object.assign(bank.p, {
    limit: 320,
    x: 134,
    z: 63,
    y: surfaceHeight(134, 63),
  });
  bank.input.jumpBuffer = 0.13;
  bank.step(1, "water");
  assert.equal(stance(bank.p), "swim");
  assert.equal(bank.input.jumpBuffer, 0);
  assert.equal(bank.p.dive, 0);
  assert.equal(bank.p.prone, false);
  assert.deepEqual(bank.cues, ["dive"]);
});

test("field deployment frees the sight only when the wrist gesture ends", () => {
  const { p, input, step } = walk();
  p.fieldTime = 0.18;
  input.aim = true;
  step(2);
  assert.equal(p.ads, 0);
  p.fieldTime = 0.16;
  step(2);
  assert.ok(p.ads > 0.1);
});

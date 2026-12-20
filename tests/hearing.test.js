import assert from "node:assert/strict";
import test from "node:test";
import { acquire, trackContact, watchPoint } from "../src/awareness.js";
import { box } from "../src/core.js";
import { releaseSmoke, smokeStep } from "../src/smoke.js";

function post() {
  const b = {
    id: 0,
    team: -1,
    alive: true,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    lastFired: -99,
    target: null,
    recalled: null,
    column: {},
  };
  const p = {
    x: 0,
    y: 0,
    z: 10,
    eye: 1.7,
    offsetX: 0,
    offsetZ: 0,
    lastShot: -99,
    invulnerable: 0,
  };
  const g = {
    time: 10,
    difficulty: "regular",
    player: p,
    bots: [b],
    smoke: [],
    world: { obstacles: [], fleet: [] },
  };
  function fire(hushed = false) {
    p.lastShot = g.time;
    p.report = { x: p.x, y: p.eye, z: p.z, hushed };
  }
  function foot(kind, surface = "pavement") {
    p.stepReport = { x: p.x, y: 0.18, z: p.z, time: g.time, kind, surface };
  }
  return { g, p, b, fire, foot };
}

test("a runner draws peripheral vision, not a rear lock; low silhouettes slip past the edge", () => {
  for (const [x, z, stance, seen] of [
    [0, 10, { sprint: 1 }, false],
    [0, 2, {}, false],
    [3, 0, {}, true],
    [12, 0, {}, false],
    [12, 0, { sprint: 1 }, true],
    [12, -2, {}, true],
    [12, -2, { crouched: true, eye: 1.08 }, false],
    [12, -5, { crouched: true, eye: 1.08 }, true],
    [12, -5, { prone: true, eye: 0.46 }, false],
  ]) {
    const { g, b, p } = post();
    Object.assign(p, { x, z }, stance);
    assert.equal(acquire(g, b), seen ? p : null);
  }
});

test("the shot, not a later weapon change, sets the audible reach", () => {
  for (const [range, hush, heard] of [
    [37, false, true],
    [39, false, false],
    [22, true, false],
    [12, true, true],
    [14, true, false],
  ]) {
    const { g, b, p, fire } = post();
    p.z = range;
    fire(hush);
    Object.assign(p, { z: 2, builds: [hush ? 0 : 3], crouched: true });
    g.time += 0.38;
    assert.equal(acquire(g, b), null);
    assert.equal(b.recalled?.cue === "shot", heard);
    assert.equal(b.column.contact, undefined);
  }
});

test("the gait, ground and listener's own movement change which footfalls carry", () => {
  for (const [range, kind, floor, heard, moving] of [
    [6.4, "step", "grass", false],
    [6.4, "step", "pavement", true],
    [6.4, "step", "pavement", false, true],
    [11, "step", "pavement", false],
    [11, "run", "pavement", true],
    [16, "run", "pavement", false],
    [16, "run", "metal", true],
    [16, "land", "pavement", true],
  ]) {
    const { g, p, b, foot } = post();
    p.z = range;
    b.moving = moving;
    foot(kind, floor);
    assert.equal(acquire(g, b), null);
    assert.equal(b.recalled?.cue === kind, heard);
  }
});

test("a single impact causes a brief search of the old bearing; only a new impact can refresh it", () => {
  const { g, p, b, foot } = post();
  foot("run");
  p.x = 16;
  g.time += 0.12;
  assert.equal(acquire(g, b), null);
  const memory = b.recalled;
  assert.equal(memory.x, 0);
  assert.equal(memory.time, 10);
  p.stepReport.x = 12;
  g.time += 0.2;
  acquire(g, b);
  assert.equal(b.recalled, memory);
  assert.equal(watchPoint(g, b, null).x, 0);
  g.time += 0.36;
  const left = watchPoint(g, b, null).x;
  g.time += 0.4;
  assert.ok(left * watchPoint(g, b, null).x < 0);
  assert.equal(memory.x, 0);
  g.time += 0.3;
  trackContact(g, b);
  assert.equal(watchPoint(g, b, null), null);
  assert.equal(acquire(g, b), null);
  assert.equal(b.recalled, null);
  Object.assign(p, { x: -3.7, z: 6.2 });
  foot("run");
  acquire(g, b);
  assert.equal(b.recalled.x, -4);
});

test("walls muffle sound, smoke only blocks vision; neither permits a shot or a squad sighting", () => {
  for (const [barrier, hush, heard] of [
    ["wall", false, true],
    ["wall", true, false],
    ["smoke", true, true],
  ]) {
    const { g, b, p, fire } = post();
    p.z = -10;
    if (barrier === "smoke") {
      releaseSmoke(g, { x: 0, y: 0, z: -5 });
      g.time += 1;
      smokeStep(g);
    } else g.world.obstacles.push(box(0, -5, 4, 3, 1));
    fire(hush);
    assert.equal(acquire(g, b), null);
    assert.equal(b.recalled?.kind === "sound", heard);
    assert.equal(b.column.contact, undefined);
    g.world.obstacles.length = g.smoke.length = 0;
    assert.equal(acquire(g, b), p);
    assert.equal(b.column.contact.kind, "sight");
    assert.ok(b.reaction > 0);
  }
});

test("a squadmate ignores friendly noise and follows successive hostile footfalls, not the moving body", () => {
  const { g, b, p, fire } = post();
  b.team = 1;
  p.z = 2;
  fire();
  assert.equal(acquire(g, b), null);
  assert.equal(b.recalled, null);
  const hostile = { ...b, id: 1, team: -1, z: 40 };
  g.bots.push(hostile);
  for (const x of [-3.9, -1.9, 0.1]) {
    g.time += 0.29;
    hostile.stepReport = {
      x,
      y: 0.18,
      z: 8,
      kind: "run",
      time: g.time,
      surface: "slab",
    };
    assert.equal(acquire(g, b), null);
    assert.equal(b.recalled.x, Math.round(x));
    assert.equal(b.recalled.z, 8);
    assert.equal(b.column.contact, undefined);
  }
});

test("a distant footstep does not steal attention, but a loud nearby shot does", () => {
  const { g, b, p, foot, fire } = post();
  Object.assign(p, { x: -4, z: 4 });
  foot("land");
  acquire(g, b);
  const impact = b.recalled;
  assert.equal(impact.cue, "land");
  g.time += 0.15;
  Object.assign(p, { x: 2, z: 6 });
  foot("step");
  assert.equal(acquire(g, b), null);
  assert.equal(b.recalled, impact);
  fire();
  p.dead = true;
  assert.equal(acquire(g, b), null);
  assert.equal(b.recalled.cue, "shot");
  assert.ok(b.recalled.x > impact.x);
  assert.equal(b.column.contact, undefined);
});

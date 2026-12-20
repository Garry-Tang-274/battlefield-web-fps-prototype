import test from "node:test";
import assert from "node:assert/strict";
import { box, surfaceHeight } from "../src/core.js";
import { motionState, stance, moveFoot } from "../src/movement.js";
import {
  DROP_HEIGHT,
  openCanopy,
  landingPreview,
  setReef,
  flareWarning,
  approachRun,
} from "../src/canopy.js";

function sortie(keys = [], at = {}, walls = [], rain = 0) {
  const p = {
    ...motionState(),
    x: 0,
    y: DROP_HEIGHT,
    z: 48,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    limit: 320,
    grounded: true,
    gait: 0,
    stamina: 100,
    staminaDelay: 0,
    ...at,
  };
  const input = {
    keys: new Set(keys),
    jumpBuffer: 0.1,
    toggleProne: true,
    slideRequest: true,
  };
  openCanopy(p);
  const events = [];
  const tick = (dt = 1 / 120) =>
    moveFoot(p, input, dt, 1, walls, "pavement", rain, (s) => events.push(s));
  const finish = () => {
    let i = 0;
    while (p.para && i++ < 4000) tick();
    assert.ok(p.grounded);
    assert.equal(p.para, false);
    assert.deepEqual(events, ["touchdown"]);
    assert.equal(p.canopyLanding, null);
    assert.equal(p.canopyHeight, 0);
  };
  return { p, input, tick, events, finish };
}

test("the opening assault glide ends short of the flag in either direction, even at full W", () => {
  for (const side of [-1, 1])
    for (const wet of [0, 1]) {
      const post = Object.freeze({
        x: 0,
        z: side * 53,
        yaw: side > 0 ? 0 : Math.PI,
      });
      const goal = { x: 0, z: 0 };
      const from = approachRun(post, goal, [], wet, 320);
      assert.equal(from.yaw, post.yaw);
      const a = sortie(["KeyW"], { ...from, y: DROP_HEIGHT }, [], wet);
      a.finish();
      assert.ok(a.p.z * side > 12 && a.p.z * side < 24);
      assert.ok(Math.abs(a.p.x) < 1);
      assert.equal(a.p.yaw, post.yaw);
    }
});

test("a late push clears a wall along the launch strip; release never exceeds the theatre", () => {
  const post = { x: 0, z: 53, yaw: 0 },
    goal = { x: 0, z: 0 };
  const walls = [box(0, 24, 7, 3, 1.5)];
  const from = approachRun(post, goal, walls, 0, 320);
  assert.ok(Math.abs(from.yaw) > 0.05 && Math.abs(from.yaw) < 0.21);
  const a = sortie([], { ...from, y: DROP_HEIGHT }, walls);
  for (let n = 0; n < 360; n++) a.tick();
  a.input.keys.add("KeyW");
  a.finish();
  assert.ok(Math.abs(a.p.x) > 4 && a.p.y === 0);
  assert.equal(approachRun(post, goal, walls, 0, 83), post);
});

test("a full glide in each convoy lane lands on our side, clear of the traffic and approach mast", () => {
  for (const lane of [-1, 0, 1])
    for (const wet of [0, 1]) {
      const x = lane * 220;
      const walls = [box(x - 7, 45, 1, 14, 1)];
      const spot = { x, z: 51, yaw: 0 };
      const run = approachRun(spot, { x, z: 0 }, walls, wet, 320, lane);
      const a = sortie(
        ["KeyW"],
        { ...run, y: run.y + DROP_HEIGHT },
        walls,
        wet,
      );
      a.finish();
      assert.ok(a.p.x - x > 4.7 && a.p.x - x < 12);
      assert.ok(a.p.z > 12 && a.p.z < 24);
      assert.equal(a.p.yaw, run.yaw);
      assert.equal(spot.z, 51);
    }
});

test("an idle air drop settles toward the horizon without moving an aircraft exit or a manual look", () => {
  const a = sortie(["ShiftLeft"], { yaw: 0.9 });
  openCanopy(a.p, true);
  assert.equal(a.p.pitch, -0.48);
  while (a.p.para) {
    const initial = a.p.pitch;
    a.tick();
    assert.ok(a.p.pitch >= initial && a.p.pitch - initial <= 0.38 / 120 + 1e-9);
  }
  assert.equal(a.p.yaw, 0.9);
  assert.ok(Math.abs(a.p.pitch) < 0.05);
  const b = sortie([], { pitch: -0.22 });
  b.finish();
  assert.equal(b.p.pitch, -0.22);
  const c = sortie([], { pitch: 0.08 });
  openCanopy(c.p, true);
  while (c.p.canopyHeight > 12) c.tick();
  c.p.dropView = false;
  c.p.pitch = -0.61;
  c.finish();
  assert.equal(c.p.pitch, -0.61);
});

test("descending, braking and gliding have different airtime and reach; touchdown does not buffer other moves", () => {
  const coast = sortie(),
    flight = sortie(["KeyW"]),
    fast = sortie(["ShiftRight", "KeyW"]),
    brake = sortie(["KeyS", "ShiftLeft"]);
  for (const a of [coast, flight, fast, brake]) {
    assert.equal(stance(a.p), "canopy");
    assert.ok(!a.p.grounded);
    a.finish();
    a.tick();
    assert.equal(a.input.jumpBuffer, 0);
    assert.equal(a.input.toggleProne, false);
    assert.equal(a.input.slideRequest, false);
    assert.ok(a.p.grounded && !a.p.dive && !a.p.prone && !a.p.slide);
  }
  assert.ok(fast.p.canopyAge < 6 && fast.p.canopyAge < flight.p.canopyAge);
  assert.ok(brake.p.canopyAge > 12 && brake.p.canopyAge > coast.p.canopyAge);
  assert.ok(
    flight.p.z < fast.p.z && fast.p.z < coast.p.z && coast.p.z < brake.p.z,
  );
  assert.ok(fast.p.land > coast.p.land && brake.p.land < coast.p.land);
});

test("the projected footprint is read-only and follows the same controls as live movement", () => {
  for (const keys of [
    [],
    ["KeyS"],
    ["KeyW"],
    ["KeyA"],
    ["KeyD", "ShiftLeft"],
  ]) {
    const { p, input, tick, finish } = sortie(keys, { yaw: 1.12 }, [], 1);
    const before = { ...p };
    const mark = landingPreview(p, input.keys, [], 1);
    assert.deepEqual(p, before);
    tick();
    assert.ok(p.canopyLanding);
    finish();
    assert.ok(Math.hypot(p.x - mark.x, p.z - mark.z) < 1.6);
    assert.ok(Math.abs(p.canopyAge - mark.eta) < 0.21);
    assert.equal(p.yaw, 1.12);
  }
});

test("the vertical chute control trades glide distance for speed, not an instant landing", () => {
  const drop = sortie(["KeyW"]),
    dive = sortie(["KeyW", "ShiftLeft"]);
  const { p, input, finish } = drop;
  assert.ok(setReef(p, true));
  const mark = landingPreview(p, input.keys, [], 0);
  assert.ok(mark.speed > 21 && mark.eta > 2);
  assert.equal(p.canopyFold, 0);
  finish();
  dive.finish();
  assert.ok(p.canopyAge < 3 && p.canopyAge > 2);
  assert.ok(p.z > dive.p.z + 24 && Math.abs(p.z - mark.z) < 0.5);
  assert.ok(p.stamina < 70);
  assert.equal(p.reefing, false);
  assert.equal(p.flareCue, false);
  assert.equal(setReef(p, true), false);
});

test("an on-time flare protects the player in the rain, at a roof, and in a steep running dive", () => {
  for (const [keys, walls, rain] of [
    [[], [], 0],
    [["KeyD"], [box(0, 35, 100, 7, 70)], 1],
    [["KeyW", "ShiftRight"], [], 1],
  ]) {
    const a = sortie(keys, {}, walls, rain);
    assert.ok(setReef(a.p, true));
    while (a.p.para && !flareWarning(a.p)) a.tick();
    assert.ok(a.p.para && a.p.canopyHeight > 14);
    for (let n = 0; n < 74; n++) a.tick(); // 617 ms to notice and release Space
    assert.ok(a.p.para);
    assert.ok(setReef(a.p, false));
    assert.ok(a.p.flareCue);
    assert.equal(a.p.canopyLanding, null);
    assert.ok(!flareWarning(a.p));
    a.finish();
    assert.equal(a.p.stamina, 100);
    assert.ok(a.p.y >= (walls[0]?.maxY ?? -0.05));
  }
});

test("aircraft thrust and a late Space press are not a request to collapse the canopy", () => {
  const a = sortie(["Space"], { y: 7.8 });
  assert.equal(setReef(a.p, true), false);
  a.tick();
  assert.equal(a.p.canopyFold, 0);
  a.finish();
  assert.equal(a.p.stamina, 100);
  a.p.y = 40;
  openCanopy(a.p);
  setReef(a.p, true);
  for (let n = 0; n < 120; n++) a.tick();
  openCanopy(a.p);
  assert.equal(a.p.canopyFold, 0);
  assert.equal(a.p.reefing, false);
});

test("bank release eases through neutral; water and a second exit reset the canopy", () => {
  const a = sortie(["KeyA"], { x: 130, z: 102 });
  for (let i = 0; i < 100; i++) a.tick();
  assert.ok(a.p.canopyBank < -0.8);
  a.input.keys.clear();
  a.tick();
  assert.ok(a.p.canopyBank < -0.6);
  a.finish();
  assert.ok(a.p.y < -1.6);
  a.p.y = 12;
  openCanopy(a.p);
  assert.ok(a.p.canopyBank === 0 && a.p.canopyAge === 0 && !a.p.canopyLanding);
  assert.equal(a.p.canopyHeight, 12 - surfaceHeight(a.p.x, a.p.z));
});

test("landing on roofs respects ledges and open obstacles; a solid wall still stops forward motion", () => {
  const roof = box(0, 12, 40, 8, 46);
  const onRoof = sortie([], {}, [roof]);
  assert.equal(landingPreview(onRoof.p, onRoof.input.keys, [roof], 0).y, 8);
  onRoof.finish();
  assert.equal(onRoof.p.y, 8);
  const below = sortie([], { y: 4, z: 13 }, [box(0, 12, 18, 0.5, 22, 8)]);
  below.finish();
  assert.equal(below.p.y, 0);
  roof.disabled = true;
  const clear = sortie([], {}, [roof]);
  clear.finish();
  assert.equal(clear.p.y, 0);
  const face = sortie(["KeyW"], {}, [box(0, 16, 38, 38, 1)]);
  face.finish();
  assert.ok(face.p.z >= 16.9 && face.p.z < 17.05);
  assert.equal(face.p.y, 0);
});

test("multiple exits keep the player within the selected theatre", () => {
  for (const limit of [83, 320]) {
    const s = sortie(["KeyW"], { z: 1 - limit, limit });
    s.finish();
    assert.equal(s.p.z, -limit);
    assert.equal(s.p.vz, 0);
  }
});

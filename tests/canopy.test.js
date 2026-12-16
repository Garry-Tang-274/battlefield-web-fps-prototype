import test from "node:test";
import assert from "node:assert/strict";
import { box, surfaceHeight } from "../src/core.js";
import { motionState, stance, moveFoot } from "../src/movement.js";
import { DROP_HEIGHT, openCanopy, landingPreview } from "../src/canopy.js";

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

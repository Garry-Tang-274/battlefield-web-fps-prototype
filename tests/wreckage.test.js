import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { box, indexWalls, rng } from "../src/core.js";
import { WATER } from "../src/theatre.js";
import { FLEET } from "../src/vehicles.js";
import { wreckKit } from "../src/wreck-kit.js";
import { launch, fall, STEP } from "../src/wreck-motion.js";

const yard = (...walls) => ({
  colliders: indexWalls(walls),
  rain: { value: 0.36 },
});
function fallFor(q, world, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++)
    fall(q, world, q.age + STEP);
}
function pose(chassis, offset = {}) {
  const j = {
    chassis,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    speed: 7,
    vertical: 0,
    ...offset,
  };
  return Object.freeze({ ...j, altitude: Math.max(0, j.y) });
}
function launchCore(j) {
  const q = {};
  launch(q, j, wreckKit(j.chassis)[0], rng(1944));
  return q;
}

test("the fleet settles into low debris, retaining the distinctive running gear and flight surfaces", () => {
  const random = rng(2319);
  const broken = {};
  for (const chassis of Object.values(FLEET)) {
    const kit = wreckKit(chassis);
    const j = pose(chassis, { y: chassis.air ? 24 : 0 });
    const world = yard();
    broken[chassis.id] = kit.map((p) => p.type);
    for (const part of kit) {
      const q = {};
      launch(q, j, part, random);
      fallFor(q, world, 7);
      assert.ok(q.rest && !q.gone, chassis.id + " / " + part.type);
      assert.equal(q.y, 0);
      assert.ok(Number.isFinite(q.x + q.z + q.pitch + q.yaw + q.roll));
      for (const item of part.items) {
        // Bound all corners of each stamped mesh rather than just its
        // pivot. The largest hub lip sits at 0.53 local units.
        const m = item.matrix.elements;
        const top =
          m[13] + 0.53 * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9]));
        assert.ok(top < 0.53, chassis.id + " / " + part.type + " top " + top);
      }
    }
    assert.equal(world.colliders.length, 0);
  }
  assert.ok(broken.orca.includes("turret"));
  assert.ok(broken.orca.includes("link"));
  assert.ok(broken.bison.includes("ramp"));
  assert.ok(broken.kite.includes("blade"));
  assert.ok(!broken.peregrine.includes("blade"));
  assert.ok(broken.bastion.includes("leg"));
  assert.ok(broken.marlin.includes("sponson"));
});

test("wrecks keep forward and lateral momentum; a detached wheel bounces before settling", () => {
  const j = pose(FLEET.orca, { speed: 12, drift: 4, yaw: Math.PI / 2 });
  const hull = launchCore(j);
  assert.ok(hull.vx < -5 && hull.vz < -1);
  const wheel = {};
  launch(
    wheel,
    j,
    wreckKit(j.chassis).find((p) => p.type === "wheel"),
    rng(82),
  );
  const world = yard();
  let hops = 0;
  for (let i = 1; i <= 3 / STEP; i++) {
    const down = wheel.vy < 0;
    fall(wheel, world, i * STEP);
    if (down && wheel.vy > 0) hops++;
    assert.ok(wheel.y >= 0);
  }
  assert.ok(hops >= 1);
  assert.ok(wheel.rest);
});

test("a fast jet assembly cannot tunnel through a thin warehouse wall", () => {
  const wall = box(0, -3, 36, 26, 0.025);
  const q = launchCore(pose(FLEET.peregrine, { z: 3, y: 9, speed: 66 }));
  const world = yard(wall);
  let deflected = false;
  for (let i = 1; i <= 3 / STEP; i++) {
    fall(q, world, i * STEP);
    assert.ok(q.z >= wall.maxZ + q.part.radius - 1e-6);
    if (q.vz > 0 && q.impact > 20) deflected = true;
  }
  assert.ok(deflected);
});

test("a falling airframe rests on the hangar and drops again when its support is destroyed", () => {
  const roof = box(0, 0, 25, 0.08, 17, 6);
  const world = yard(roof);
  const q = launchCore(pose(FLEET.kite, { y: 38, speed: 0, roll: 0.23 }));
  fallFor(q, world, 1);
  assert.ok(q.y < 34 && q.y > roof.maxY);
  fallFor(q, world, 5);
  assert.ok(q.rest && q.support === roof);
  assert.equal(q.y, roof.maxY);
  roof.disabled = true;
  fallFor(q, world, 3);
  assert.ok(q.rest && !q.support);
  assert.equal(q.y, 0);
});

test("one weight-dependent impact occurs at the airframe's actual first landing on pavement, roof or sea", () => {
  const roof = box(0, 0, 25, 0.08, 17, 6);
  function descent(height, x = 0, base = null, id = "kite") {
    const world = yard(...(base ? [base] : []));
    const j = pose(FLEET[id], { x, y: height, z: x ? 116 : 0, speed: 0 });
    const q = launchCore(j),
      parts = wreckKit(j.chassis);
    const p = {};
    launch(p, j, parts[1], rng(681));
    const contacts = [];
    for (let i = 0; i < 6 / STEP; i++) {
      if (i > 4 / STEP && base) base.disabled = true;
      fall(q, world, i * STEP);
      fall(p, world, i * STEP);
      assert.equal(p.crash, 0);
      if (q.crash) {
        assert.equal(q.plunging, false);
        assert.ok(q.bounced || q.waterAt !== null);
        contacts.push({
          weight: q.crash,
          t: i * STEP,
          y: q.y,
          wet: q.waterAt !== null,
        });
      }
    }
    return contacts;
  }
  const ground = descent(36),
    hangar = descent(36, 0, roof),
    water = descent(36, 134);
  for (const result of [ground, hangar, water]) assert.equal(result.length, 1);
  assert.equal(ground[0].y, 0);
  assert.equal(hangar[0].y, roof.maxY);
  assert.ok(hangar[0].t < ground[0].t);
  assert.ok(water[0].wet && !ground[0].wet);
  assert.ok(descent(10)[0].weight < ground[0].weight);
  assert.deepEqual(descent(2), []);
  assert.deepEqual(descent(0, 0, null, "orca"), []);
});

test("a cover plate launched under an awning rebounds off the underside", () => {
  const roof = box(0, 0, 11, 0.055, 9, 1.63);
  const world = yard(roof);
  const j = pose(FLEET.orca, { speed: 0 });
  const plate = wreckKit(j.chassis).find((p) => p.type === "skin");
  const q = {};
  launch(q, j, plate, rng(971));
  q.vy = 12;
  let peak = q.y;
  for (let i = 1; i <= 3 / STEP; i++) {
    fall(q, world, STEP * i);
    peak = Math.max(peak, q.y);
  }
  assert.ok(peak > 1.2 && peak < roof.minY);
  assert.ok(q.rest && q.y === 0);
});

test("both a floating hull and a helicopter hitting open water ride the swell, then sink", () => {
  const world = yard();
  for (const chassis of [FLEET.marlin, FLEET.kite]) {
    const j = pose(chassis, {
      x: 134,
      z: 116,
      y: chassis.air ? 17 : WATER,
      speed: 3,
    });
    const q = launchCore(j);
    const splash = [];
    for (let i = 1; i <= 6 / STEP; i++) {
      fall(q, world, i * STEP);
      if (q.waterAt !== null && !q.gone) splash.push(q.y);
    }
    assert.ok(splash.length > 60);
    assert.ok(Math.abs(splash[0] - WATER) < 0.2);
    assert.ok(splash.at(-1) < WATER - 0.45);
    assert.ok(q.gone && q.fade === 0);
  }
});

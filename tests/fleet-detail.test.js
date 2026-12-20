import test from "node:test";
import assert from "node:assert/strict";
import { lensFov } from "../src/ballistics.js";
import { FLEET } from "../src/vehicles.js";
import {
  referenceSpan,
  sightSpan,
  projectedSpan,
  proxyHull,
  contactGain,
} from "../src/fleet-detail.js";

const focal = (power, fov = 78) =>
  1 / Math.tan((lensFov(fov, power) * Math.PI) / 360);
const tank = referenceSpan(FLEET.orca);
const size = (depth, power, density = 0.00387) =>
  projectedSpan(tank, depth, focal(power), density);

test("the vehicle sight and the 7x scope promote different targets at actual focal length", () => {
  // Start on a proxy. A sight that has just opened must still promote it.
  for (const [depth, first, second] of [
    [137, 1, 2],
    [281, 2, 4],
    [387, 4, 7],
  ]) {
    assert.equal(proxyHull(size(depth, first), true), true);
    assert.equal(proxyHull(size(depth, second), true), false);
  }
  assert.ok(Math.abs(size(140, 2) - size(280, 4)) < 1e-10);
  assert.ok(projectedSpan(tank, 137, focal(2, 64)) > size(137, 2));
  assert.ok(Number.isFinite(size(0, 1)));
});

test("distance jitter and focal kick do not toggle hull detail or its contact shadow", () => {
  for (const power of [1, 2, 4]) {
    const at = (metres) => size(metres * power, power, 0);
    let remote = true;
    const states = [110, 95, 88, 90, 80, 87, 90, 95, 102].map(
      (m) => (remote = proxyHull(at(m), remote)),
    );
    assert.deepEqual(states, [
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      true,
    ]);
    assert.equal(contactGain(at(102)), 1);
    assert.ok(contactGain(at(142)) > 0 && contactGain(at(142)) < 1);
    assert.equal(contactGain(at(241)), 0);
  }
});

test("a clear sky and a squall do not spend the same detail behind opaque haze", () => {
  assert.equal(proxyHull(size(290, 7), true), false);
  assert.equal(proxyHull(size(290, 7, 0.0079), false), true);
  assert.equal(contactGain(size(290, 7, 0.0079)), 0);
  assert.equal(proxyHull(size(100, 2, 0.0079), true), false);
});

test("a narrow head-on truck, a turret, a broadside and a diving view keep distinct silhouettes", () => {
  const x = { x: 1, y: 0, z: 0 };
  const y = { x: 0, y: 1, z: 0 };
  const z = { x: 0, y: 0, z: 1 };
  function span(chassis, right, up, power) {
    const { halfWidth: w, halfLength: l, roof } = chassis;
    const box = { minX: -w, maxX: w, minY: 0, maxY: roof, minZ: -l, maxZ: l };
    return sightSpan(referenceSpan(chassis), chassis, box, {
      right,
      up,
      focal: focal(power),
    });
  }
  assert.equal(span(FLEET.atlas, x, y, 1), referenceSpan(FLEET.atlas));
  assert.ok(span(FLEET.atlas, x, y, 4) < span(FLEET.atlas, z, y, 4));
  assert.equal(span(FLEET.atlas, x, z, 4), span(FLEET.atlas, z, y, 4));
  assert.equal(span(FLEET.kite, x, y, 7), referenceSpan(FLEET.kite));
  assert.equal(
    proxyHull(projectedSpan(span(FLEET.orca, x, y, 2), 137, focal(2)), true),
    false,
  );
});

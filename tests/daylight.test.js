import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD } from "../src/config.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
// Match the app's revisioned imports: there is a single shared clock and
// a single texture cache across the three islands.
const { maps } = await import("../src/art.js?rev=" + BUILD);
const { twilight, throwOf, afternoon, sundown } = await import(
  "../src/daylight.js?rev=" + BUILD
);
const { lamp, drawRegion } = await import("../src/scenery.js");
const { portLights, practicalPass } = await import("../src/harbour-light.js");

test("a low sun retains the shadow of a caster behind the player without moving the camera", () => {
  const sun = new T.Vector3(...afternoon.sun).normalize();
  const camera = new T.PerspectiveCamera(74, 1.6, 0.07, 850);
  camera.position.y = 1.8;
  camera.lookAt(1, 1.8, 1);
  const where = drawRegion(sun);
  const block = { center: new T.Vector3(-33, 2, -24), radius: 0.5 };
  assert.equal(where(camera).visible(block, true), false);
  sun.set(...sundown.sun).normalize();
  assert.equal(where(camera).visible(block, true), true);
  assert.equal(where(camera).visible(block, false), false);
  sun.set(...afternoon.sun).normalize();
  assert.equal(where(camera).visible(block, true), false);
});

test("work lamps reach the pavement, recessed lamps stay local, warning beacons do not light the ground", () => {
  const amber = new T.Color(0xffbc75),
    red = new T.Color(0xff5023);
  const street = throwOf(7.76, 1.54, amber),
    inset = throwOf(0.08, 0.8, new T.Color(0x7ecaef));
  assert.ok(street.down && street.reach > 7.76 && street.reach < 20);
  assert.ok(!inset.down && inset.reach < 3 && inset.strength < street.strength);
  assert.equal(throwOf(25, 1.44, red), null);
});

test("dusk follows the selected island's fixtures and uses one spill pass or the low-cost ground wash, never both", () => {
  maps.set("glow", new T.Texture());
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  function island(offset) {
    const root = new T.Group(),
      layer = new T.Group();
    root.position.set(offset, 0, 5);
    root.rotation.y = Math.PI / 2;
    lamp(root, 2, 7, 3, 0xffbc75, 1.55);
    lamp(root, 0, 25, 0, 0xff5023, 1.48);
    const update = portLights(root, layer, scene);
    return { update, wash: layer.children[0] };
  }
  const east = island(5),
    west = island(-23);
  const draws = [];
  const renderer = {
    autoClear: true,
    render(stage) {
      assert.equal(this.autoClear, false);
      const field = stage.children[0].geometry;
      assert.equal(field.instanceCount, 1);
      const { source, radiance } = field.attributes;
      assert.ok(radiance.getX(0) > radiance.getY(0));
      assert.equal(radiance.getW(0), 1);
      draws.push([source.getX(0), source.getY(0), source.getZ(0)]);
    },
  };
  const draw = practicalPass(renderer, {}, { value: 0 }, new T.Texture());
  try {
    twilight.value = 0;
    east.update(true);
    draw(scene, camera);
    assert.equal(draws.length, 0);
    east.update(false);
    assert.equal(east.wash.visible, false);
    twilight.value = 1;
    east.update(false);
    assert.ok(east.wash.visible && east.wash.count === 1);
    draw(scene, camera);
    assert.equal(draws.length, 0);
    for (const map of [east, west, east]) {
      map.update(true);
      assert.equal(map.wash.visible, false);
      draw(scene, camera);
      assert.equal(renderer.autoClear, true);
    }
    assert.deepEqual(draws, [
      [8, 7, 3],
      [-20, 7, 3],
      [8, 7, 3],
    ]);
  } finally {
    twilight.value = 0;
    maps.delete("glow");
  }
});

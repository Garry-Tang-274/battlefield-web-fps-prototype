import test from "node:test";
import assert from "node:assert/strict";
import { box, surfaceHeight } from "../src/core.js";
import { FLEET } from "../src/vehicles.js";
import {
  newOrbit,
  orbitLook,
  orbitZoom,
  orbitFrame,
} from "../src/vehicle-camera.js";

const createRide = (chassis = FLEET.scout) => ({
  x: 0,
  y: 0,
  z: 0,
  pitch: 0,
  yaw: 0,
  aimYaw: 0.9,
  chassis,
  obstacles: [],
});
const dt = 1 / 60;

test("each exterior orbit frames its own hull, including the Osprey ramp, without rotating the seat", () => {
  for (const chassis of Object.values(FLEET)) {
    const ride = createRide(chassis);
    const camera = newOrbit(ride);
    const first = orbitFrame(camera, ride, dt);
    assert.ok(first && Object.values(first).every(Number.isFinite), chassis.id);
    if (chassis.tilt) assert.ok(first.z > 4.1 && first.y > 1.1);
    for (const dx of [3000, 120, -854, -72, 870]) {
      orbitLook(camera, dx, 770, 1, true);
      assert.ok(Math.abs(camera.angle) <= Math.PI);
      const eye = orbitFrame(camera, ride, dt);
      assert.ok(
        eye && eye.y >= surfaceHeight(eye.x, eye.z) + 0.339,
        chassis.id,
      );
      assert.equal(ride.yaw, 0);
      assert.equal(ride.aimYaw, 0.9);
      assert.equal(ride.pitch, 0);
    }
    const reset = newOrbit(ride);
    assert.deepEqual(orbitFrame(reset, ride, dt), first);
  }
});

test("zoom is bounded and eases in; elevation responds to both inversion and sensitivity", () => {
  const ride = createRide(),
    camera = newOrbit(ride);
  const elevation = camera.elevation;
  orbitLook(camera, 0, 48, 1);
  assert.ok(camera.elevation > elevation);
  orbitLook(camera, 0, 96, 0.5, true);
  assert.ok(Math.abs(camera.elevation - elevation) < 1e-6);
  for (let i = 0; i < 8; i++) orbitZoom(camera, 2000);
  assert.equal(camera.zoom, 2.7);
  orbitFrame(camera, ride, dt);
  assert.ok(camera.scale > 1 && camera.scale < camera.zoom);
  for (let i = 0; i < 8; i++) orbitZoom(camera, -2000);
  assert.equal(camera.zoom, 0.46);
});

test("the boom contracts in one frame at a wall, eases out, lifts when boxed in and recovers from a low ceiling", () => {
  const ride = createRide(),
    camera = newOrbit(ride);
  camera.angle = 0;
  camera.elevation = 0.01;
  const clear = orbitFrame(camera, ride, dt);
  const wall = box(0, 4.6, 12, 12, 1);
  ride.obstacles.push(wall);
  const tucked = orbitFrame(camera, ride, dt);
  assert.ok(tucked.z <= wall.minZ - 0.339 && tucked.z < clear.z);
  wall.disabled = true;
  const recovering = orbitFrame(camera, ride, dt);
  assert.ok(recovering.z > tucked.z && recovering.z < clear.z);
  ride.obstacles.push(box(0, 3, 14, 10, 0.45));
  const lifted = orbitFrame(camera, ride, dt);
  assert.ok(lifted.y > ride.chassis.roof && lifted.z < 2.5);
  assert.ok(camera.lift > 0 && camera.angle === 0 && camera.elevation === 0.01);
  ride.obstacles.push(box(0, 0, 16, 0.5, 16, 2.45));
  assert.equal(orbitFrame(camera, ride, dt), null);
  assert.equal(camera.reach, null);
  ride.obstacles.length = 0;
  assert.deepEqual(orbitFrame(camera, ride, dt), clear);
});

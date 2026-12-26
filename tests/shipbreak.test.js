import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  castWorld,
  circleFree,
  createNav,
  indexWalls,
  moveScout,
} from "../src/core.js";
import { DOCK_HEIGHT, flightX, relaySite } from "../src/escort.js";
import { MAPS } from "../src/maps.js";
import { hullStructure, keelZ, rangeSide } from "../src/shipbreak-frames.js";
import { largePoints } from "../src/theatre.js";
import { FLEET } from "../src/vehicles.js";

const map = MAPS.shipbreak;
const walls = [];
hullStructure((x, z, w, h, d, surface, y) =>
  walls.push(box(x, z, w, h, d, y, { surface })),
);
for (const [a, b] of rangeSide)
  walls.push(box(-74, (a + b) / 2, 0.7, 2.8, b - a));
walls.push(box(-65, -26, 18, 4, 0.7));
indexWalls(walls);

test("Both holds and the range notch form one armoured crossing", () => {
  for (const chassis of [FLEET.orca, FLEET.atlas]) {
    for (const sign of [-1, 1]) {
      const v = { x: sign * 94, z: -12, yaw: (sign * Math.PI) / 2, chassis };
      assert.equal(moveScout(v, -sign * 188, 0, 0, walls, 320).hitX, null);
      assert.ok(Math.abs(v.x + sign * 94) < 0.001);
      const through = { x: 0, z: sign * 67, yaw: 0, chassis };
      assert.equal(moveScout(through, 0, -sign * 134, 0, walls).hitZ, null);
    }
  }
  // The range still stops fire at its rear and either side of the cut.
  assert.ok(
    castWorld({ x: -65, y: 1.5, z: 44 }, { x: 0, y: 0, z: -1 }, walls, 74),
  );
  for (const z of [-16, -6])
    assert.ok(
      castWorld({ x: -65, y: 1.5, z }, { x: -1, y: 0, z: 0 }, walls, 12),
    );
});

test("Staggered cuts admit infantry and gunfire; plate and decks give cover", () => {
  const nav = createNav(walls);
  for (const x of [-31, -17, 17, 31]) {
    const start = { x, y: 1.58, z: 0 },
      end = { x, z: -24 };
    assert.ok(nav.clear(start, end));
    assert.equal(castWorld(start, { x: 0, y: 0, z: -1 }, walls, 24), null);
    const roof = castWorld(
      { x, y: 1.58, z: keelZ },
      { x: 0, y: 1, z: 0 },
      walls,
      12,
    );
    assert.equal(roof.collider.surface, "metal");
  }
  for (const x of [-38, -24, -9, 10, 23, 37]) {
    const shot = castWorld(
      { x, y: 1.6, z: 0 },
      { x: 0, y: 0, z: -1 },
      walls,
      20,
    );
    assert.equal(shot.collider.surface, "metal");
    assert.ok(shot.distance < 8);
  }
});

test("The centre remains open to the escort detour, the relay and drops", () => {
  const middle = largePoints(map)[3];
  assert.deepEqual([middle.x, middle.z], [map.points[1].x, map.points[1].z]);
  for (let z = -78; z <= 78; z += 0.25)
    assert.ok(
      circleFree(flightX(0, z), z, 1.5, walls, DOCK_HEIGHT - 0.55, 1.1),
    );
  const relay = relaySite(0, map.id);
  assert.ok(circleFree(relay.x, relay.z, 5.5, walls, 0, 8));
  assert.ok(circleFree(-34, 6, 3, walls, 0, 32));
  assert.ok(circleFree(38, 28, 5.52, walls, 0, 32));
});

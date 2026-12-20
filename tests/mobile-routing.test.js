import test from "node:test";
import assert from "node:assert/strict";
import { box, createNav } from "../src/core.js";

test("an obstacle between cells redirects both approach directions and moves without a grid rebuild", () => {
  for (const cell of [2, 4]) {
    const nav = createNav([], 8 * cell, cell);
    for (const across of [true, false]) {
      const pos = (u, v = 0) => (across ? { x: u, z: v } : { x: v, z: u });
      const start = pos(-6 * cell),
        end = pos(6 * cell);
      const obstacle = box(0, 0, 0.25, 1, 0.25);
      const fleet = [box(7 * cell, -7 * cell, 3, 2, 4), obstacle];
      for (const [a, b] of [
        [start, end],
        [end, start],
      ]) {
        const unblocked = nav.path(a, b);
        for (const offset of [-3.5, 1.5]) {
          const p = pos(offset * cell, 0.624);
          Object.assign(obstacle, box(p.x, p.z, 0.25, 1, 0.25));
          const path = nav.path(a, b, fleet);
          assert.ok(path.length > unblocked.length);
          assert.deepEqual(path, nav.path(a, b, obstacle));
          let prev = a;
          for (const next of path) {
            assert.ok(nav.clear(prev, next, fleet, 0.5));
            prev = next;
          }
          // A tangent is not a collision. Then lift the box clean off the lane.
          const tangent = pos(offset * cell, 0.625);
          Object.assign(obstacle, box(tangent.x, tangent.z, 0.25, 1, 0.25));
          assert.deepEqual(nav.path(a, b, fleet), unblocked);
          Object.assign(obstacle, box(p.x, p.z, 0.25, 1, 0.25, 1.8));
          assert.deepEqual(nav.path(a, b, fleet), unblocked);
          obstacle.minY = 0;
          obstacle.disabled = true;
          assert.deepEqual(nav.path(a, b, fleet), unblocked);
          obstacle.disabled = false;
        }
      }
    }
  }
});

test("changing a gate at the map edge cannot introduce links that wrap to the next row", () => {
  const gate = box(0, 0, 1, 3, 27);
  const nav = createNav([gate], 12, 2);
  const a = { x: -12, z: 2 },
    b = { x: 12, z: 0 };
  const fleet = [box(4, 0, 1, 2, 4)];
  for (const open of [false, true, false]) {
    gate.disabled = open;
    nav.refresh(gate);
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const path = nav.path(from, to, fleet);
      if (open) assert.ok(path.length >= 13);
      else assert.deepEqual(path, []);
    }
  }
});

test("a long infantry search does not retest distant vehicles at every step", () => {
  const nav = createNav([], 120, 2);
  const remote = box(100, 100, 4, 3, 6);
  let checks = 0;
  const vehicle = {
    ...remote,
    get minX() {
      checks++;
      return remote.minX;
    },
  };
  const path = nav.path({ x: -100, z: 0 }, { x: 100, z: 0 }, [vehicle]);
  assert.equal(path.length, 100);
  assert.ok(checks > 0 && checks < 20, `remote collider read ${checks} times`);
});

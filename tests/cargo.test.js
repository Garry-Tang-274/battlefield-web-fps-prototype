import test from "node:test";
import assert from "node:assert/strict";
import {
  ROW,
  stackAt,
  hitStack,
  restoreStack,
  settleStack,
} from "../src/cargo.js";
import { castWorld, circleFree, indexWalls, lineOfSight } from "../src/core.js";
import { FIXED_DT } from "../src/config.js";

function yard() {
  const stack = stackAt(1, 0, 1.5, 4);
  const wall = stack.collider;
  const obstacles = indexWalls([wall]);
  const beam = (y) =>
    castWorld({ x: 1, y, z: 3 }, { x: 0, y: 0, z: -1 }, obstacles, 6);
  const seen = (y) =>
    lineOfSight({ x: 1, y, z: 3 }, { x: 1, y, z: -3 }, obstacles);
  return { stack, wall, beam, seen, obstacles };
}
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + " != " + y);

test("shooting a high row opens a sightline without erasing the lower cases", () => {
  const { stack, wall, beam, seen, obstacles } = yard();
  assert.equal(beam(1.7).collider, wall);
  assert.equal(hitStack(stack, 28, 1.71), null);
  assert.equal(hitStack(stack, 28, 0.66), null);
  assert.equal(stack.health, 136);
  assert.equal(seen(1.7), false);
  const loss = hitStack(stack, 28, 1.71);
  assert.equal(loss.count, 1);
  near(loss.y, 3.5 * ROW);
  near(wall.maxY, ROW * 3);
  assert.equal(stack.health, 116);
  assert.ok(seen(1.7));
  assert.ok(!seen(1.5));
  assert.equal(circleFree(1, 0, 0.38, obstacles), false);
  assert.equal(wall.pieces, null);
});

test("rounds cross a falling stack's real gap, reach its moving face and retain the single indexed owner", () => {
  const { stack, wall, beam, seen } = yard();
  hitStack(stack, 68, 0.74);
  assert.ok(seen(0.74));
  assert.equal(beam(1.28).collider, wall);
  assert.equal(beam(0.74), null);
  assert.equal(hitStack(stack, 100, 0.74), null);
  const up = castWorld(
    { x: 1, y: 0.74, z: 0 },
    { x: 0, y: 1, z: 0 },
    [wall],
    1,
  );
  assert.equal(up.collider, wall);
  near(up.distance, ROW * 2 - 0.74);
  assert.equal(up.normal.y, -1);
  let roof = wall.maxY;
  for (let i = 0; i < 12; i++) {
    assert.ok(settleStack(stack, FIXED_DT));
    assert.ok(wall.maxY < roof);
    assert.ok(wall.maxY > ROW * 3);
    roof = wall.maxY;
  }
  hitStack(stack, 68, 0.24);
  assert.ok(seen(0.74));
  let ticks = 0;
  while (settleStack(stack, FIXED_DT)) assert.ok(++ticks < 60);
  near(wall.maxY, ROW * 2);
  assert.equal(wall.pieces, null);
  assert.equal(beam(0.74).collider, wall);
  assert.equal(beam(1.15), null);
  assert.ok(!seen(0.74));
  near(stack.rows[3].shift, -ROW * 2);
  near(stack.rows[2].maxY, stack.rows[3].minY);
});

test("blast damage passes down the stack, a ram clears the path, reset restores all rows", () => {
  const { stack, wall, obstacles, beam } = yard();
  const loss = hitStack(stack, 118);
  assert.equal(loss.count, 2);
  near(loss.top, ROW * 4);
  near(loss.bottom, ROW * 2);
  assert.equal(stack.health, 74);
  assert.equal(hitStack(stack, Infinity).count, 2);
  assert.equal(hitStack(stack, Infinity), null);
  assert.ok(wall.disabled);
  assert.ok(circleFree(1, 0, 0.38, obstacles));
  restoreStack(stack);
  near(wall.maxY, 4 * ROW);
  assert.equal(stack.health, stack.max);
  assert.equal(beam(1.93).collider, wall);
  hitStack(stack, 70, 0.3);
  settleStack(stack, FIXED_DT);
  restoreStack(stack);
  assert.equal(wall.pieces, null);
  assert.ok(
    stack.rows.every(
      (r) => !r.disabled && r.speed === 0 && r.shift === 0 && r.health === 48,
    ),
  );
});

test("a simultaneous collapse does not double debit or create invalid offsets", () => {
  for (let i = 1; i < 16; i++) {
    const { stack, wall } = yard();
    for (let j = 0; j < 4; j++)
      if (i & (1 << j)) hitStack(stack, 120, (j + 0.5) * ROW);
    for (let tick = 0; tick < 70 && wall.pieces; tick++)
      settleStack(stack, FIXED_DT);
    const n = stack.rows.filter((r) => !r.disabled).length;
    near(wall.maxY, n * ROW);
    near(stack.restHeight, n * ROW);
    assert.equal(stack.health, n * 48);
    assert.equal(wall.pieces, null);
    assert.equal(wall.disabled, n === 0);
  }
});

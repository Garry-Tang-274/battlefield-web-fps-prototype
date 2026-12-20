import test from "node:test";
import assert from "node:assert/strict";
import { box, indexWalls } from "../src/core.js";
import { stackAt, hitStack, settleStack, ROW } from "../src/cargo.js";
import { exposure, blastProps } from "../src/blast.js";
import { pulseField } from "../src/pulse-field.js";
import { freshPower } from "../src/drive-powers.js";
import { FLEET } from "../src/vehicles.js";
import { newRound } from "../src/modes.js";
import { stepThrow } from "../src/throw.js";
import { FIXED_DT } from "../src/config.js";

test("ducking, going prone or leaning around an edge changes how much is exposed", () => {
  const p = { x: 0, y: 0, z: 1.36, eye: 1.7 };
  const at = { x: 0, y: 0.249, z: -4 };
  const item = stackAt(0, 0, 1.4, 3);
  const walls = indexWalls([item.collider]);
  assert.equal(exposure(at, p, walls), 0);
  hitStack(item, 48);
  assert.equal(exposure(at, p, walls), 0.2);
  assert.equal(exposure(at, { ...p, eye: 1.08 }, walls), 0);
  assert.equal(exposure(at, { ...p, eye: undefined, duck: 0.49 }, walls), 0);
  hitStack(item, 48);
  assert.equal(exposure(at, p, walls), 0.75);
  assert.equal(exposure(at, { ...p, eye: 0.46 }, walls), 0);
  hitStack(item, 48);
  assert.equal(exposure(at, p, walls), 1);
  const jamb = box(-2.36, 0.7, 5, 3, 0.3);
  assert.equal(exposure(at, p, [jamb]), 0);
  assert.equal(exposure(at, { ...p, offsetX: 0.45 }, [jamb]), 0.75);
});

test("props in adjacent bins are hit once, and barrels cannot chain through the wall or from high above", () => {
  const near = stackAt(16, 16, 1.5, 3);
  const behind = box(16, 18, 1, 1.4, 1, 0, { barrel: {} });
  const other = box(12, 16, 1, 1.4, 1, 0, { barrel: {} });
  const set = indexWalls([near.collider, behind, other]);
  const blast = { x: 16, y: 0.42, z: 12 };
  const first = blastProps(set, blast, 125, 10, 2.38);
  assert.equal(first.length, 2);
  assert.ok(first.some((h) => h.collider === other));
  hitStack(near, first.find((h) => h.collider === near.collider).amount);
  assert.ok(near.collider.disabled);
  assert.ok(!first.some((h) => h.collider === behind));
  assert.ok(blastProps(set, blast, 125, 10).some((h) => h.collider === behind));
  assert.deepEqual(blastProps(set, { ...blast, y: 14 }, 125, 10), []);
});

test("the same HE blast cannot remove a stack and strike someone behind it", () => {
  const stack = stackAt(0, 0, 1.4, 4),
    walls = indexWalls([stack.collider]);
  const orca = {
    id: "orca",
    enabled: true,
    x: 0,
    y: 0,
    z: 19,
    team: 1,
    chassis: FLEET.orca,
    power: freshPower(),
    obstacles: walls,
  };
  const p = { ride: orca };
  const target = { x: 0, y: 0, z: -1.4, yaw: 0, team: -1, alive: true };
  const world = { colliders: walls, obstacles: walls, fleet: [orca] };
  const g = { ...newRound("breakthrough"), world, bots: [target], player: p };
  const hurt = [];
  const cannon = pulseField(g, {
    unit(u, n) {
      hurt.push([u, n]);
    },
    impact(cast, p, beat, wall) {
      if (wall?.collider.crate) hitStack(wall.collider.crate, beat.strength);
    },
    start() {},
    trail() {},
    confirm() {},
  });
  function fire() {
    orca.power = freshPower();
    assert.ok(
      cannon.launch(
        orca,
        { x: 0, y: 1.3, z: 19 },
        { x: 0, y: 1.3, z: -2 },
        { x: 0, y: 0, z: -1 },
      ),
    );
    for (let i = 0; i < 10; i++) {
      g.time += FIXED_DT;
      cannon.step(FIXED_DT);
    }
  }
  fire();
  assert.equal(stack.health, 0);
  assert.deepEqual(hurt, []);
  fire();
  assert.equal(hurt.length, 1);
  assert.equal(hurt[0][0], target);
  assert.ok(hurt[0][1] > 200);
  assert.deepEqual([g.stats.shots, g.stats.hits], [2, 1]);
});

test("a resting frag falls with its damaged support without restarting the fuse", () => {
  for (const height of [0.1, ROW * 3 + 0.15]) {
    const stack = stackAt(0, 0, 1.4, 4);
    const walls = [stack.collider];
    const prop = {
      at: { x: 0, y: 2.7, z: 0 },
      v: { x: 0, y: 0, z: 0 },
      bounces: 0,
      fuse: 3.5,
    };
    const step = () => {
      if (stack.collider.pieces) settleStack(stack, FIXED_DT);
      stepThrow(prop, walls, FIXED_DT);
    };
    for (let i = 0; i < 150 && !prop.atRest; i++) step();
    assert.equal(prop.support, stack.collider);
    assert.ok(prop.atRest);
    const fuse = prop.fuse;
    hitStack(stack, 50, height);
    for (let i = 0; i < 90; i++) step();
    assert.ok(prop.atRest && prop.at.y < 1.75 && prop.at.y > 1.68);
    assert.ok(Math.abs(prop.fuse - (fuse - 0.75)) < 1e-6);
    hitStack(stack, Infinity);
    for (let i = 0; i < 114; i++) step();
    assert.ok(prop.at.y < 0.2);
  }
});

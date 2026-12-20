import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  castWorld,
  circleFree,
  createNav,
  indexWalls,
  lineOfSight,
  moveScout,
  surfaceHeight,
} from "../src/core.js";
import { pattern } from "../src/drive-powers.js";
import { sections, breachCover, tumble } from "../src/breach.js";

const none = () => {};
const walls = (parts) => indexWalls(parts.map((p) => p.collider));
const at = { x: 0, y: 0.58, z: 0.54 };

test("seams remain watertight for both orientations; a direct hit opens the struck bay and updates infantry routes", () => {
  for (const along of [false, true]) {
    const pieces = sections(0, 0, 7, along);
    const world = walls(pieces),
      nav = createNav(world, 10);
    const a = along ? { x: 5, y: 0.59, z: 0 } : { x: 0, y: 0.59, z: 5 };
    const b = { x: -a.x, y: a.y, z: -a.z };
    const seam = pieces[0].collider;
    const from = along ? { ...a, z: seam.maxZ } : { ...a, x: seam.maxX };
    const dir = along ? { x: -1, y: 0, z: 0 } : { x: 0, y: 0, z: -1 };
    assert.ok(castWorld(from, dir, world, 9));
    assert.equal(nav.clear(a, b), false);
    assert.ok(nav.route(a, b).length > 1);
    assert.equal(lineOfSight(a, b, world), false);
    assert.equal(nav.cells[5 * nav.n + 5], 0);
    assert.equal(
      breachCover(
        world,
        along ? { x: 0.54, y: 0.58, z: 0 } : at,
        125,
        10,
        nav.refresh,
        none,
      ),
      1,
    );
    assert.ok(circleFree(0, 0, 0.44, world));
    assert.ok(lineOfSight(a, b, world));
    assert.deepEqual(nav.route(a, b), [{ x: b.x, z: b.z }]);
    assert.equal(nav.cells[5 * nav.n + 5], 1);
    assert.ok(pieces[0].health > 0 && pieces[2].health > 0);
  }
});

test("light pulses accumulate damage once per wall, sand yields first, smoke and high air bursts do nothing", () => {
  for (const sand of [false, true]) {
    const pieces = sections(0, 0, 4.5, false, sand);
    const world = walls(pieces);
    const { strength, radius } = pattern({ id: "kite" }, false)[0];
    let refreshes = 0,
      events = 0;
    const fire = (p, power = strength) =>
      breachCover(
        world,
        p,
        power,
        radius,
        () => refreshes++,
        () => events++,
      );
    const q = { ...at, z: sand ? 0.46 : 0.54 };
    assert.equal(fire(q, 0), 0);
    assert.equal(fire({ ...q, y: 6 }), 0);
    assert.equal(events, 0);
    assert.equal(fire(q), 0);
    assert.equal(events, 2);
    assert.ok(pieces.every((p) => p.health === p.max - strength));
    assert.equal(fire(q), sand ? 2 : 0);
    assert.equal(fire(q), sand ? 0 : 2);
    assert.equal(refreshes, 2);
    assert.equal(fire(q), 0);
    assert.equal(refreshes, 2);
  }
});

test("one impact cannot penetrate a second row; walls, barrels and crates are not mutated", () => {
  for (const reverse of [false, true]) {
    const [front] = sections(0, 0, 2.25);
    const [behind] = sections(0, -1.7, 2.25);
    const world = walls(reverse ? [behind, front] : [front, behind]);
    assert.equal(breachCover(world, at, 219, 11.5, none, none), 1);
    assert.equal(front.health, 0);
    assert.equal(behind.health, behind.max);
    assert.equal(breachCover(world, at, 219, 11.5, none, none), 1);
  }
  for (const extra of [
    { surface: "metal" },
    { crate: { health: 17 } },
    { barrel: { exploded: false } },
  ]) {
    const wall = box(0, 0, 4, 3, 0.5, 0, extra),
      kept = structuredClone(wall);
    const [behind] = sections(0, -1.7, 2.25);
    assert.equal(
      breachCover([behind.collider, wall], at, 219, 11.5, none, none),
      0,
    );
    assert.deepEqual(wall, kept);
    assert.equal(behind.health, behind.max);
  }
});

test("a heavy cannon opens a driveable route across the far airfield without altering the neighboring obstacles", () => {
  const world = walls(sections(23, 273, 12));
  function cross() {
    const scout = { x: 23, z: 280, yaw: 0, limit: 320 };
    moveScout(scout, 0, -14, 0, world);
    return scout.z;
  }
  assert.ok(cross() > 273);
  const { strength, radius } = pattern({ id: "orca" }, false)[0];
  assert.equal(
    breachCover(
      world,
      { x: 23, y: 0.58, z: 273.54 },
      strength,
      radius,
      none,
      none,
    ),
    3,
  );
  assert.ok(cross() < 267);
  assert.equal(circleFree(18, 273, 0.42, world), false);
});

test("outer-island fragments bounce off nearby walls, settle at local terrain and stay asleep", () => {
  const [block] = sections(267, 108, 2.25);
  const y = surfaceHeight(block.x, block.z);
  assert.ok(y > 5);
  assert.equal(block.collider.minY, y);
  const piece = {
    x: 267,
    y: y + 0.61,
    z: 108,
    vx: 4,
    vy: 2,
    vz: 0,
    spin: 4,
    angle: 0,
    height: 0.19,
    size: 0.4,
  };
  const world = [box(268, 108, 0.31, 22, 3)];
  for (let i = 0; i < 180; i++) {
    tumble(piece, 1 / 60, world);
    assert.ok(piece.x < 268 && piece.z === 108);
  }
  assert.ok(piece.rest);
  assert.ok(piece.x > 260);
  assert.equal(piece.y, surfaceHeight(piece.x, piece.z) + piece.height * 0.44);
  const asleep = { ...piece };
  tumble(piece, 0.05, world);
  assert.deepEqual(piece, asleep);
});

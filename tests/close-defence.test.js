import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  circleFree,
  createNav,
  distance,
  lineOfSight,
} from "../src/core.js";
import { MAPS } from "../src/maps.js";
import { newRound, setupPoints, tickRound } from "../src/modes.js";
import { squadSlot } from "../src/orders.js";
import { assignGoal, frontAnchor, patrolBearing } from "../src/tactics.js";

function sector(map, attack, stage) {
  const points = map.points.map((q) => ({ ...q }));
  const g = {
    ...newRound("breakthrough", attack),
    stage,
    time: 0,
    bots: [],
    player: { dead: true },
    world: { points, obstacles: [], mobile: [] },
  };
  setupPoints(g, points);
  return g;
}

const unit = (team, role) => ({
  id: team === 1 ? role : role + 5,
  role,
  team,
  alive: true,
  y: 0,
});

test("idle patrols watch the opposing approach on every bend, regardless of colours", () => {
  for (const map of Object.values(MAPS))
    for (const stage of [0, 1, 2])
      for (const team of [1, -1]) {
        const g = sector(map, team, stage);
        for (const side of [team, -team]) {
          const b = unit(side, 0);
          Object.assign(b, assignGoal(g, b));
          const approach = frontAnchor(g, -side);
          const yaw = patrolBearing(g, b);
          const forward =
            (b.x - approach.x) * Math.sin(yaw) +
            (b.z - approach.z) * Math.cos(yaw);
          assert.ok(forward / distance(b, approach) > 0.999);
          // Capturing C increments the stage before the final frame.
          if (stage === 2)
            assert.equal(patrolBearing({ ...g, stage: 3 }, b), yaw);
        }
      }
});

test("opposite wings close on a tie before the first capture tick, without crossing lanes", () => {
  for (const attack of [1, -1]) {
    const g = sector(MAPS.floodgate, attack, 1);
    const q = g.world.points[1],
      start = frontAnchor(g, attack);
    const side = (p) =>
      Math.sign((p.x - q.x) * (start.z - q.z) - (p.z - q.z) * (start.x - q.x));
    const posts = (team) =>
      Array.from({ length: 6 }, (_, role) => assignGoal(g, unit(team, role)));
    const wings = () =>
      [2, 4].map((role) => assignGoal(g, unit(-attack, role)));
    const before = wings();
    assert.ok(before.every((p) => distance(p, q) > 8));
    assert.equal(side(before[0]), -side(before[1]));
    g.bots = [attack, -attack].map((team) => ({
      ...unit(team, 0),
      x: q.x,
      z: q.z,
    }));
    tickRound(g, 0.1);
    assert.ok(q.contested);
    assert.equal(q.pressure, 0);
    assert.deepEqual(wings().map(side), before.map(side));
    const all = [...posts(attack), ...posts(-attack)];
    for (const [i, p] of all.entries()) {
      assert.ok(distance(p, q) + p.stop < 8);
      assert.ok(all.slice(i + 1).every((other) => distance(p, other) > 1.5));
    }
    g.bots.shift();
    tickRound(g, 0.1);
    assert.deepEqual(wings(), before);
  }
});

test("a guard can watch over a low sill but changes post when the opening is sealed", () => {
  const g = sector(MAPS.railhead, 1, 1);
  const b = unit(-1, 0),
    q = g.world.points[1],
    a = frontAnchor(g, 1);
  const p = assignGoal(g, b);
  const t = 8 / distance(q, a);
  const entry = { x: q.x + (a.x - q.x) * t, z: q.z + (a.z - q.z) * t, y: 1.5 };
  const eye = (at) => ({ ...at, y: 1.5 });
  const panel = box((p.x + entry.x) / 2, (p.z + entry.z) / 2, 0.45, 2.2, 0.45);
  const walls = g.world.obstacles;
  walls.push(panel);
  const nav = createNav(walls, 32);
  assert.ok(circleFree(p.x, p.z, 0.72, walls));
  assert.ok(!lineOfSight(eye(p), entry, walls));
  const next = assignGoal(g, b, nav);
  assert.ok(lineOfSight(eye(next), entry, walls));
  panel.maxY = 1.06;
  assert.deepEqual(assignGoal(g, b, nav), p);
});

test("a blocked attack slot reopens after a breach", () => {
  const g = sector(MAPS.shipbreak, 1, 1);
  const b = unit(1, 2),
    p = assignGoal(g, b);
  const wall = box(p.x, p.z, 2, 2, 2);
  const walls = g.world.obstacles;
  walls.push(wall);
  const nav = createNav(walls, 32);
  const next = assignGoal(g, b, nav);
  assert.ok(circleFree(next.x, next.z, 0.72, walls));
  assert.ok(distance(next, g.world.points[1]) + next.stop < 8);
  wall.disabled = true;
  nav.refresh(wall);
  assert.deepEqual(assignGoal(g, b, nav), p);
});

test("a clear but disconnected pocket behind the North Court stall is not a viable post", () => {
  const g = sector(MAPS.bellmarket, 1, 2);
  // Retain the original south-east approach that exposed this dead end.
  // Later changes to B and C also change the approach bearing.
  Object.assign(g.world.points[1], { x: 0, z: -8 });
  Object.assign(g.world.points[2], { x: 28, z: -32 });
  const b = unit(-1, 4);
  const walls = g.world.obstacles;
  walls.push(box(20.85, -42.22, 6.3, 4.2, 0.44), box(22, -39, 4.1, 1.16, 1.34));
  const nav = createNav(walls, 80);
  const pocket = assignGoal(g, b);
  assert.ok(circleFree(pocket.x, pocket.z, 0.72, walls));
  assert.equal(nav.anchor(pocket, 2.4), null);
  const next = assignGoal(g, b, nav);
  const cell = nav.anchor(next, 2.4);
  assert.ok(cell && nav.clear(cell, next, [], 0.43));
  assert.ok(distance(next, g.world.points[2]) > 8);
});

test("orders, Blackout and large fronts retain their own assignments or patrol headings", () => {
  const g = sector(MAPS.breakwater, -1, 0),
    b = unit(1, 0);
  g.order = { kind: "guard", x: 14, z: 2, heading: 0.58 };
  assert.deepEqual(assignGoal(g, b), squadSlot(g, b));
  g.blackout = {};
  assert.equal(patrolBearing(g, b), 0);
  assert.equal(patrolBearing(newRound("conquest", -1), b), 0);
  for (const size of [16, 32])
    assert.equal(patrolBearing(newRound("breakthrough", -1, size), b), Math.PI);
});

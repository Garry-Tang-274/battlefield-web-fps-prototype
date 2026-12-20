import test from "node:test";
import assert from "node:assert/strict";
import { box, distance } from "../src/core.js";
import { newRound } from "../src/modes.js";
import { placeStation, fieldStep } from "../src/field-kit.js";
import { exposedPost, usePost } from "../src/forward-post.js";
import { radioPost } from "../src/reinforcement.js";

function mission(mode = "conquest", size = 16) {
  const walls = [];
  const g = {
    ...newRound(mode, 1, size),
    time: 20,
    world: {
      limit: size === 6 ? 83 : 320,
      fleet: [],
      obstacles: walls,
      colliders: walls,
      points: [{ x: 0, z: 0, radius: 14 }],
    },
    bots: [],
    grenades: [],
    player: { x: 0, y: 0, z: 28, yaw: 0, grounded: true, dead: false },
  };
  g.field.kit = "post";
  return g;
}
function setup(...args) {
  const g = mission(...args);
  assert.equal(placeStation(g), "deployed");
  g.time += 3;
  return g;
}
const member = (id, team = 1) => ({
  team,
  id,
  lane: 0,
  alive: false,
  respawn: 0,
  x: 0,
  y: 0,
  z: 0,
});

test("a radio post is a respawn choice, never a teleport, and keeps its private charge through a kit change", () => {
  for (const size of [6, 16, 32]) {
    const g = setup("conquest", size);
    const at = g.field.station;
    assert.equal(radioPost(g), null);
    assert.equal(g.field.ready, 90);
    g.player.dead = true;
    g.time -= 0.01;
    assert.ok(!radioPost(g).spot);
    g.time += 0.01;
    assert.equal(distance(radioPost(g).spot, at), 4);
    g.field.kit = "tech";
    const a = member(1),
      b = member(0);
    assert.ok(radioPost(g, a).spot);
    usePost(g, a);
    assert.ok(!radioPost(g, b).spot);
    g.time += 1.5;
    assert.equal(radioPost(g, a), null);
    usePost(g, b);
    assert.equal(at.count, 1);
    assert.deepEqual([g.stats.score, g.stats.support], [50, 50]);
    g.time += 1.5;
    assert.equal(radioPost(g, member(2)), null);
    assert.ok(radioPost(g).spot);
    usePost(g);
    assert.equal(g.field.station, null);
    assert.equal(g.stats.support, 50);
    assert.equal(radioPost(g), null);
    assert.equal(g.field.ready, 90);
  }
});

test("pods don't drain on non-squad, boarded, live, other-lane or not-yet-ready members", () => {
  const g = setup();
  g.columns = {};
  for (const state of [
    { id: 3 },
    { team: -1 },
    { lane: 1 },
    { passenger: {} },
    { alive: true },
    { respawn: 0.1 },
  ])
    assert.equal(radioPost(g, { ...member(1), ...state }), null);
  assert.equal(g.field.station.count, 3);
  assert.ok(radioPost(g, member(2)).spot);
  g.player.dead = true;
  usePost(g);
  g.time += 2;
  assert.equal(radioPost(g), null);
  assert.ok(radioPost(g, member(0)).spot);
});

test("deny objective camping, expiry, line transitions and stale exits without spending a return", () => {
  for (const mode of [
    "conquest",
    "breakthrough",
    "escort",
    "signal",
    "salvage",
  ]) {
    const g = mission(mode);
    g.player.z = mode === "signal" ? 46 : mode === "salvage" ? 38 : 0;
    assert.equal(placeStation(g), "zone", mode);
    assert.equal(g.field.ready, 0);
  }
  const g = setup("breakthrough");
  const at = g.field.station;
  g.player.dead = true;
  assert.ok(radioPost(g).spot);
  g.world.obstacles.push(box(at.x, at.z, 15, 3, 15));
  assert.ok(!radioPost(g).spot);
  g.world.obstacles.length = 0;
  g.grenades.push({ at, smoke: false });
  assert.ok(!radioPost(g).spot);
  g.grenades[0].smoke = true;
  assert.ok(radioPost(g).spot);
  g.world.fleet.push({ x: 0, z: 16, team: -1, enabled: true, altitude: 0 });
  assert.ok(!radioPost(g).spot);
  g.world.fleet[0].destroyed = true;
  assert.ok(radioPost(g).spot);
  g.stage++;
  assert.equal(radioPost(g), null);
  assert.equal(fieldStep(g).lost, "line");
  assert.equal(g.field.station, null);
  assert.equal(at.count, 3);
  const other = setup();
  other.player.dead = true;
  other.time = other.field.station.end;
  assert.equal(radioPost(other), null);
  fieldStep(other);
  assert.equal(other.field.station, null);
});

test("adjacent blasts and a patrol holding an unguarded mast can end it; a wall or defender stops dismantling", () => {
  const g = setup(),
    at = g.field.station;
  const intruder = { ...member(7, -1), alive: true, x: at.x, z: at.z - 4 };
  const bomb = { ...intruder, y: 1 };
  assert.ok(exposedPost(g, bomb, 105, 9));
  assert.ok(!exposedPost(g, bomb, 47, 5.8));
  const wall = box(at.x, at.z - 2, 7, 3, 0.75);
  g.world.obstacles.push(wall);
  assert.ok(!exposedPost(g, bomb, 105, 9));
  g.bots.push(intruder);
  const advance = (seconds) => {
    g.time += seconds;
    return fieldStep(g);
  };
  g.player.dead = true;
  advance(0.25);
  advance(3);
  assert.equal(at.overrun, 0);
  assert.equal(at.jammed, true);
  assert.ok(!radioPost(g).spot);
  wall.disabled = true;
  advance(0.25);
  advance(2);
  assert.ok(at.overrun > 0.7);
  g.player.dead = false;
  advance(1);
  assert.equal(at.overrun, 0);
  g.player.z += 10;
  advance(0.25);
  assert.equal(advance(2.5).lost, "lost");
  assert.equal(g.field.station, null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { squadPost } from "../src/reinforcement.js";
import { box, distance } from "../src/core.js";
import { newRound } from "../src/modes.js";

function down() {
  const mate = {
    id: 0,
    team: 1,
    squad: 0,
    alive: true,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    lastDamage: 1,
    lastFired: 1,
  };
  const other = { ...mate, id: 1, team: -1, z: -40 };
  const g = {
    ...newRound("escort", 1, 16),
    time: 9,
    player: { dead: true },
    bots: [mate, other],
    world: { fleet: [], obstacles: [] },
  };
  return { g, mate, other };
}
test("only a downed player in a full team match can rejoin their own squad", () => {
  const { g, mate } = down();
  const spot = squadPost(g, 0).spot;
  assert.equal(distance(spot, mate), 4);
  assert.equal(squadPost(g, 1), null);
  assert.equal(squadPost(g, 7), null);
  mate.squad = 1;
  assert.equal(squadPost(g, 0), null);
  mate.squad = 0;
  g.player.dead = false;
  assert.equal(squadPost(g, 0), null);
  g.player.dead = true;
  g.teamSize = 6;
  assert.equal(squadPost(g, 0), null);
  g.teamSize = 16;
  g.mode = "training";
  assert.equal(squadPost(g, 0), null);
});
test("the final squad check refuses a stale preview under pressure, while aboard, helping or carrying", () => {
  const { g, mate, other } = down();
  for (const field of [
    { underFire: 1 },
    { lastDamage: 7 },
    { lastFired: 6.1 },
    { evade: {} },
    { assisting: {} },
    { alive: false },
    { passenger: {} },
  ]) {
    g.bots[0] = { ...mate, ...field };
    assert.ok(!squadPost(g, 0).spot);
  }
  g.bots[0] = mate;
  g.player.medic = mate;
  assert.ok(!squadPost(g, 0).spot);
  g.player.medic = null;
  g.signal = { carrier: mate };
  assert.ok(!squadPost(g, 0).spot);
  g.signal = null;
  g.salvage = {};
  mate.haul = 1;
  assert.ok(!squadPost(g, 0).spot);
  mate.haul = 0;
  assert.ok(squadPost(g, 0).spot);
  other.z = -12;
  assert.ok(!squadPost(g, 0).spot);
  other.alive = false;
  g.world.fleet.push({ enabled: true, team: -1, x: 12, z: 4, altitude: 0 });
  assert.ok(!squadPost(g, 0).spot);
  g.world.fleet[0].destroyed = true;
  assert.ok(squadPost(g, 0).spot);
});
test("the short walk stays on land and cannot clip walls, parked vehicles, other people or the edge", () => {
  const { g, mate } = down();
  const first = squadPost(g, 0).spot;
  g.world.obstacles = [box(0, 2, 8, 0.09, 3)];
  assert.ok(squadPost(g, 0).spot.z < 1.9);
  g.world.obstacles = [];
  g.bots.push({ ...mate, z: 4 });
  assert.ok(distance(first, squadPost(g, 0).spot) >= 2.6);
  g.world.fleet = [{ enabled: true, team: 1, altitude: 0, x: 0, z: 4 }];
  assert.ok(distance(first, squadPost(g, 0).spot) >= 4.5);
  g.world.obstacles = [box(0, 0, 14, 14, 4)];
  assert.equal(squadPost(g, 0).spot, undefined);
  g.world.obstacles = [];
  Object.assign(mate, { x: -134, z: 57 });
  assert.equal(squadPost(g, 0).spot, undefined);
  Object.assign(mate, { x: 295, z: 52 });
  const edge = squadPost(g, 0).spot;
  assert.ok(!edge || Math.abs(edge.x) <= 296);
});

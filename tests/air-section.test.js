import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  circleFree,
  createNav,
  distance,
  surfaceHeight,
} from "../src/core.js";
import { deploySection, descendMate } from "../src/air-section.js";
import { newRound } from "../src/modes.js";
import { squadPost } from "../src/reinforcement.js";
import { canRevive } from "../src/rescue.js";
import { escortStep } from "../src/escort.js";

function sortie(obstacles = [], patch = {}) {
  const nav = createNav(obstacles, 80);
  const g = {
    ...newRound("escort", 1, 16, "floodgate"),
    columns: {},
    time: 0,
    player: { para: true, x: 0, y: 42, z: 45, yaw: 0 },
    world: { rain: { value: 0.7 }, obstacles, fleet: [] },
    bots: [0, 1, 2].map((id) => ({
      id,
      slot: id + 1,
      x: id * 3,
      y: 0,
      z: 51,
      team: 1,
      alive: true,
      squad: 0,
      lives: 1,
      health: 100,
      deaths: 0,
    })),
    ...patch,
  };
  return { g, nav };
}
function land({ g, nav }, dt = 1 / 120) {
  while (g.bots.some((b) => b.insertion) && g.time < 15) {
    g.time += dt;
    for (const b of g.bots) {
      if (!b.insertion) continue;
      const prev = { x: b.x, y: b.y, z: b.z };
      const landed = descendMate(g, nav, b, dt);
      assert.equal(landed, b.alive);
      assert.ok(Math.hypot(distance(b, prev), b.y - prev.y) < dt * 10);
      assert.ok(circleFree(b.x, b.z, 0.4, g.world.obstacles, b.y, 1.84));
      if (landed) {
        assert.equal(b.touchdownAt, g.time);
        assert.equal(b.canopyHeight, 0);
        assert.equal(b.y, surfaceHeight(b.x, b.z));
      }
    }
  }
  assert.ok(g.time < 15);
  for (const b of g.bots) {
    assert.ok(!b.insertion && b.alive);
    assert.deepEqual([b.lives, b.deaths, b.health], [1, 0, 100]);
  }
}

test("the first pair descends with the player without adding troops or aerial capture weight", () => {
  const flight = sortie(),
    { g, nav } = flight;
  const third = { ...g.bots[2] };
  deploySection(g, nav);
  const [a, b] = g.bots;
  assert.ok(a.insertion && b.insertion && !a.alive && !b.alive);
  assert.ok(a.x < 0 && b.x > 0 && a.y > b.y);
  assert.ok(distance(a.insertion.to, b.insertion.to) > 9);
  assert.deepEqual(g.bots[2], third);
  assert.equal(g.bots.length, 3);
  assert.equal(canRevive(a), false);
  g.player.dead = true;
  assert.match(squadPost(g, 0).status, /DROP/);
  g.player.dead = false;
  g.escort.lanes[1].x = a.x;
  g.escort.lanes[1].z = a.z;
  escortStep(g, 0.1);
  assert.equal(g.escort.lanes[1].blue, 0);
  land(flight);
  assert.ok(a.touchdownAt > b.touchdownAt);
  assert.ok(b.touchdownAt > 6 && a.touchdownAt < 8);
});

test("an occupied landing triggers a continuous alternate glide, not a respawn", () => {
  const flight = sortie(),
    { g, nav } = flight;
  deploySection(g, nav);
  const a = g.bots[0],
    to = a.insertion.to;
  g.world.obstacles.push(box(to.x, to.z, 4, 2, 4));
  land(flight, 1 / 60);
  assert.ok(distance(a, to) > 2.4);
});

test("a gantry requires an open corridor for the whole canopy; no eligible arc means a ground start", () => {
  const flight = sortie([box(-14, 16, 19, 4, 23, 7)]);
  deploySection(flight.g, flight.nav);
  assert.ok(flight.g.bots[0].insertion);
  land(flight);
  const { g, nav } = sortie([box(0, 20, 140, 3, 120, 20)]);
  const before = structuredClone(g.bots);
  deploySection(g, nav);
  assert.deepEqual(g.bots, before);
});

test("training, a ground start and a later player redeploy leave the squad alone", () => {
  for (const patch of [
    { columns: null },
    { player: { para: false } },
    { time: 30 },
  ]) {
    const { g, nav } = sortie([], patch);
    const before = structuredClone(g.bots);
    deploySection(g, nav);
    assert.deepEqual(g.bots, before);
  }
});

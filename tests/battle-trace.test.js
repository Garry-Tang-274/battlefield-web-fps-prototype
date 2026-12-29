import test from "node:test";
import assert from "node:assert/strict";
import {
  beginTrace,
  beforeTime,
  readTrace,
  featuredMoments,
  continuous,
  exchangeView,
} from "../src/battle-trace.js";
import { recordLoss } from "../src/reentry.js";
import { newRound, scorePlate } from "../src/modes.js";

function round(mode) {
  return {
    ...newRound(mode, 1, 32),
    time: 0,
    player: { x: 0, z: 12, dead: false },
    bots: [{ x: 0, z: -20, team: -1, alive: true }],
    world: {
      map: { name: "潮门电站", en: "FLOODGATE" },
      fleet: [],
      gates: [],
      points: [],
    },
  };
}
test("only timed team matches record; retained snapshots do not change with actors", () => {
  assert.equal(beginTrace(round("training")), null);
  assert.equal(beginTrace(round("challenge")), null);
  const g = round("salvage"),
    tape = beginTrace(g);
  g.player.x = 42;
  g.salvage.items.length = 0;
  g.stats.score = 100;
  g.time = 0.25;
  tape.sample(g);
  assert.equal(tape.frames.length, 1);
  g.time = 0.5;
  tape.sample(g);
  assert.equal(tape.frames.length, 2);
  assert.equal(tape.frames[0].score, 0);
  assert.equal(tape.frames[0].cases.length, 3);
  assert.equal(tape.frames[1].cases.length, 0);
  assert.equal(readTrace(tape, 0).positions[0].x, 0);
});
test("seek interpolates ordinary travel but not death, respawn or passenger slots", () => {
  const g = round("escort");
  g.world.fleet.push({
    ai: true,
    enabled: true,
    x: 4,
    z: 30,
    chassis: { air: true },
    team: 1,
  });
  const tape = beginTrace(g);
  g.player.x = 4;
  g.bots[0].passenger = {};
  g.time = 0.5;
  tape.sample(g);
  assert.equal(readTrace(tape, 0.25).positions[0].x, 2);
  assert.deepEqual(
    readTrace(tape, 0.5).positions.map((o) => o.type),
    [1, 3],
  );
  g.player.dead = true;
  g.time = 1;
  tape.sample(g);
  g.time = 1.5;
  g.player.dead = false;
  g.player.x = 234;
  tape.sample(g);
  assert.deepEqual(readTrace(tape, 1.4).positions[0], { x: 4, z: 12, type: 0 });
  assert.equal(readTrace(tape, 1.5).positions[0].x, 234);
});
test("delivery markers, tied sprint and final rank use the actual event clock", () => {
  const g = round("escort"),
    tape = beginTrace(g);
  const q = g.escort.lanes;
  q[1].locked = 1;
  q[1].z = -84;
  g.tickets.blue = 1;
  g.time = 0.14;
  tape.objective(g, { type: "dock" });
  tape.sample(g);
  q[2].locked = -1;
  g.tickets.red = 1;
  g.escort.sprint = { blue: 0, red: 0 };
  g.time = 1;
  tape.sample(g);
  assert.equal(tape.events[1].detail, "M");
  assert.equal(tape.events[1].z, -84);
  assert.equal(tape.events[1].time, 0.14);
  assert.equal(tape.events[2].team, -1);
  assert.match(tape.events[3].label, /SPRINT/);
  assert.equal(beforeTime(tape.events, 1), 3);
  g.time = 40;
  g.escort.sprint.blue = 100;
  g.outcome = { winner: 1, reason: "SPRINT FINISH" };
  tape.finish(g);
  assert.equal(tape.frames[2].sprint.blue, 0);
  assert.equal(readTrace(tape, 40).frame.sprint.blue, 100);
  assert.equal(tape.events.at(-1).team, 1);
  assert.equal(tape.duration, 40);
});
test("the last score and end marker survive a final partial sample interval", () => {
  const g = round("skirmish"),
    tape = beginTrace(g);
  g.time = 0.145;
  g.stats.kills = 1;
  g.tickets.blue = g.goal;
  g.outcome = { winner: 1, reason: "SCORE LIMIT" };
  tape.mark(g.time, "DOUBLE", g.player);
  tape.finish(g);
  assert.equal(tape.frames.length, 2);
  assert.equal(readTrace(tape, 0.144).frame.kills, 0);
  assert.equal(readTrace(tape, 0.145).frame.kills, 1);
  assert.equal(readTrace(tape, 50).frame.blue, g.goal);
  assert.equal(tape.events.at(-1).label, g.outcome.reason);
});

test("reel chooses separate chapters and keeps the exact marker within a multi-kill", () => {
  const g = round("skirmish"),
    tape = beginTrace(g);
  assert.deepEqual(featuredMoments(tape.events), [0]);
  const mark = (time, cue, grade) =>
    tape.mark(time, cue, g.player, 1, "", null, cue, grade);
  mark(2, "down");
  mark(9, "rescue");
  mark(22, "fight", 1);
  mark(22, "fight", 2);
  mark(22, "fight", 3);
  mark(22, "fight", 1);
  mark(23, "armor");
  mark(55, "objective");
  mark(62, "post");
  assert.deepEqual(featuredMoments(tape.events), [2, 5, 8]);
});
test("a match-winning bank or uplink still leaves one personal bookmark", () => {
  for (const mode of ["salvage", "signal"]) {
    const g = round(mode),
      tape = beginTrace(g);
    g.time = 3.7;
    g.stats.deliveries = mode === "salvage" ? 3 : 1;
    g.tickets.blue = g.goal;
    g.outcome = { winner: 1, reason: "WIN" };
    tape.objective(g, g.outcome);
    tape.finish(g);
    const picks = featuredMoments(tape.events);
    assert.equal(picks.length, 1);
    const e = tape.events[picks[0]];
    assert.equal(e.cue, "objective");
    assert.equal(e.time, 3.7);
    assert.equal(readTrace(tape, e.time).frame.blue, g.goal);
  }
});
test("completed sectors stay on the final chart; routes break at death and seat changes", () => {
  const g = round("breakthrough");
  g.world.points = [0, 1, 2].map((band) => ({
    band,
    x: 12,
    z: band * 10,
    id: "ABC"[band],
  }));
  const tape = beginTrace(g);
  g.stage = 3;
  g.time = 2;
  g.outcome = { winner: 1, reason: "TAKEN" };
  tape.finish(g);
  assert.deepEqual(
    tape.frames.at(-1).flags.map((q) => q.id),
    ["C"],
  );
  const a = [25, 45, 1];
  assert.ok(continuous(a, [29, 45, 1], 0, 0.5));
  for (const b of [
    [26, 40, 0],
    [26, 40, 3],
    [1100, 820, 1],
  ])
    assert.equal(continuous(a, b, 0, 0.5), false);
});
test("trial splits account for end ticks and carry the combo across 10-second boundaries", () => {
  const { stats, splits } = newRound("challenge");
  for (const time of [9.95, 9.99999999999, 59.85, 60.001])
    scorePlate(stats, false, time, splits);
  assert.deepEqual(
    splits.map((b) => b.targets),
    [1, 1, 0, 0, 0, 2],
  );
  assert.deepEqual(
    splits.map((b) => b.score),
    [100, 110, 0, 0, 0, 250],
  );
  assert.equal(
    splits.reduce((n, b) => n + b.score, 0),
    stats.score,
  );
  assert.equal(newRound("challenge").splits[0].score, 0);
  assert.equal(newRound("training").splits, null);
});

test("replay captures smoke footprints, not live clouds or references to the thrower", () => {
  const g = round("skirmish");
  g.smoke = [
    { x: 9, y: 4, z: -6, radius: 4.2, density: 0.8, source: g.player },
  ];
  const tape = beginTrace(g);
  g.smoke[0].radius = 5.5;
  g.time = 0.5;
  tape.sample(g);
  g.smoke.length = 0;
  g.time = 1;
  tape.sample(g);
  assert.deepEqual(tape.frames[0].smoke, [
    { x: 9, z: -6, radius: 4.2, density: 0.8 },
  ]);
  assert.equal(tape.frames[1].smoke[0].radius, 5.5);
  assert.equal(tape.frames[2].smoke, null);
});

test("a down keeps six seconds of actual damage, impacts, and the end of this life only", () => {
  const g = round("skirmish");
  const tape = beginTrace(g),
    player = g.player;
  const enemy = { name: "RAVEN-01", x: -65, z: 17 };
  const blast = { x: 28, z: 12 };
  Object.assign(player, { lifeStart: 0, health: 100 });
  function hurt(time, damage, origin, weapon, through = false) {
    g.time = time;
    player.health -= damage;
    recordLoss(g, damage, enemy, weapon, origin, false);
    tape.impact(g, origin, through);
    if (player.health === 0) {
      tape.down(g);
      player.dead = true;
    }
    tape.sample(g);
  }
  hurt(0.8, 10, enemy, "AR-4");
  hurt(1.1, 25, enemy, "AR-4", true);
  player.x = 4;
  hurt(7.1, 65, blast, "blast");
  const a = tape.events.at(-1).exchange;
  blast.x = enemy.x = 100;
  assert.equal(a.start, 7.1 - 6);
  assert.equal(a.end, 7.1);
  assert.deepEqual(
    a.hits.map((h) => [h.x, h.from.x, h.health, h.through]),
    [
      [0, -65, 65, true],
      [4, 28, 0, false],
    ],
  );
  assert.equal(readTrace(tape, 1.1).frame.time, 1.1);
  const view = exchangeView(tape, a, 320);
  assert.ok(view.x - view.reach <= -65 && view.x + view.reach >= 28);
  assert.equal(a.hits[1].bearing, "E");
  assert.equal(a.hits[1].distance, 24);
  Object.assign(player, {
    dead: false,
    lifeStart: 9,
    incoming: [],
    health: 64,
    x: 315,
  });
  g.time = 9;
  tape.mark(g.time, "revive", player);
  tape.sample(g);
  hurt(10.6, 64, null, "fall");
  const b = tape.events.at(-1).exchange;
  assert.equal(b.start, 9);
  assert.equal(b.hits.length, 1);
  assert.equal(b.hits[0].from, null);
  assert.equal(a.hits.length, 2);
  const edge = exchangeView(tape, b, 320);
  assert.equal(edge.x + edge.reach, 320);
  assert.equal(edge.reach, 20);
});

test("a street replay keeps the original walls and the exact time each temporary obstacle opened", () => {
  const g = round("conquest");
  const box = { minX: -10, minZ: 13, maxX: -8, maxZ: 14, minY: 0, maxY: 4 };
  const seal = { kind: "seal", collider: { ...box } };
  const crate = { collider: { ...box } };
  seal.collider.barricade = seal;
  crate.collider.crate = crate;
  Object.assign(g.world, {
    staticMap: [box, { ...box, minY: 3 }],
    barricades: [seal],
    crates: [crate],
  });
  const tape = beginTrace(g);
  g.time = 2.35;
  tape.openCover(g, seal.collider);
  assert.equal(tape.cover[1].until, Infinity);
  g.time = 7.31;
  tape.openCover(g, crate.collider);
  box.minX = seal.collider.minX = 8;
  assert.deepEqual(tape.walls, [{ x: -10, z: 13, w: 2, d: 1, tall: true }]);
  assert.deepEqual(
    tape.cover.map((b) => [b.x, b.seal, b.until]),
    [
      [-10, true, 2.35],
      [-10, false, 7.31],
    ],
  );
});

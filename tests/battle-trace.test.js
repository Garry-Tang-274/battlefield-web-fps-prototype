import test from "node:test";
import assert from "node:assert/strict";
import {
  beginTrace,
  beforeTime,
  readTrace,
  featuredMoments,
  continuous,
} from "../src/battle-trace.js";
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

import test from "node:test";
import assert from "node:assert/strict";
import { beginTrace, beforeTime, readTrace } from "../src/battle-trace.js";
import { newRound } from "../src/modes.js";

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

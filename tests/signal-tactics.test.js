import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { distance } from "../src/core.js";
import { home, newRound } from "../src/modes.js";
import { formSquads, planColumns } from "../src/squads.js";
import { assignGoal } from "../src/tactics.js";
import { walkRoute } from "../src/steering.js";

function match(size = 16) {
  const g = {
    ...newRound("signal", 1, size),
    time: 0,
    world: { points: [], limit: 300 },
    player: { x: 0, z: 72 },
    bots: [],
  };
  for (const team of [1, -1]) {
    for (let role = 0; role < size - Number(team === 1); role++) {
      g.bots.push({
        team,
        role,
        id: g.bots.length,
        alive: true,
        x: 0,
        y: 0,
        z: team * (50 + role),
      });
    }
  }
  formSquads(g, () => 0.4);
  return g;
}

test("signal wings bracket the broadcast return path, not the courier's last position", () => {
  for (const size of [16, 32])
    for (const side of [1, -1]) {
      const g = match(size);
      const s = g.signal,
        end = home(side);
      const carrier = g.bots.find((b) => b.team === side);
      Object.assign(s, { x: 20, z: side * 10, side, carrier });
      planColumns(g, true);
      assert.ok(g.bots.every((b) => !b.runner));
      const foes = g.bots.filter((b) => b.team !== side);
      const wings = foes.filter(
        (b) => !b.column.rank && b.lane && (b.slot === 1 || b.slot === 2),
      );
      assert.equal(wings.length, 4);
      for (const b of wings) {
        const at = assignGoal(g, b);
        const t = (at.z - s.z) / (end.z - s.z);
        assert.ok(t > 0 && t < 1);
        const corridor = s.x + (end.x - s.x) * t;
        assert.ok((at.x - corridor) * b.lane > 3);
        assert.ok(distance(at, end) < distance(s, end));
      }
      const rear = foes.filter((b) => b.column.rank);
      assert.ok(
        rear.length && rear.every((b) => (assignGoal(g, b).z - s.z) * side < 0),
      );
      const escort = g.bots.filter(
        (b) => b.team === side && b !== carrier && !b.lane && !b.column.rank,
      );
      assert.ok(escort.some((b) => distance(assignGoal(g, b), s) < 12));
      Object.assign(s, end);
      for (const b of wings) {
        const at = assignGoal(g, b);
        assert.equal(at.z, end.z);
        assert.ok(Number.isFinite(at.x) && distance(at, end) > 3);
      }
    }
});

test("the loose case still gets one runner per team; orders and aid beat formation duty", () => {
  const g = match();
  g.order = { kind: "guard", x: 54, z: 37, heading: 0 };
  g.player.medic = g.bots[3];
  g.bots[4].assisting = {};
  planColumns(g, true);
  for (const team of [1, -1]) {
    const own = g.bots.filter((b) => b.team === team);
    const runners = own.filter((b) => b.runner);
    assert.equal(runners.length, 1);
    assert.equal(runners[0], team === 1 ? g.bots[5] : own[0]);
    assert.ok(distance(assignGoal(g, runners[0]), g.signal) < 1);
    assert.ok(
      own
        .filter((b) => b !== runners[0])
        .every((b) => distance(assignGoal(g, b), g.signal) > 2.3),
    );
  }
  const b = g.bots[0];
  assert.ok(distance(assignGoal(g, b), g.order) < 8);
  Object.assign(g.signal, { carrier: b, side: 1 });
  assert.equal(distance(assignGoal(g, b), home(1)), 0);
  assert.ok(distance(assignGoal(g, g.bots[1]), g.order) < 8);
});

function pace(change) {
  const g = match();
  const b = g.bots[0];
  g.bots = [b];
  Object.assign(g.signal, { carrier: g.player, side: 1 });
  Object.assign(b, { x: 0, z: 0, dest: { x: 20, z: 0, stop: 1 }, stalled: 0 });
  change?.(g, b);
  for (let i = 0; i < 60; i++) {
    walkRoute(g, b, b.dest, [], FIXED_DT);
    g.time += FIXED_DT;
  }
  return b.strideX;
}

test("an unengaged lead squad can keep pace without sprint-firing or overriding other jobs", () => {
  const jog = pace((g) => (g.signal = null));
  const courier = pace((g, b) => (g.signal.carrier = b));
  const sprint = pace((g, b) => (b.dest.x = 50));
  assert.ok(jog < courier && courier < sprint);
  assert.equal(pace(), sprint);
  assert.equal(
    pace((g, b) => (b.column = null)),
    pace((g, b) => {
      b.column = null;
      g.signal = null;
    }),
  );
  assert.ok(pace((g, b) => (b.target = {})) < jog);
  for (const change of [
    (g, b) => (b.assisting = {}),
    (g, b) => (g.player.medic = b),
    (g, b) => (b.rampGoal = {}),
    (g, b) => (g.order = { kind: "guard" }),
    (g) => (g.signal.side = 0),
    (g, b) => (b.column.rank = 1),
    (g, b) => {
      b.coverDest = { kind: "peek" };
      b.coverTime = 1;
    },
  ])
    assert.equal(pace(change), jog);
});

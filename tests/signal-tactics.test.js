import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { box, distance } from "../src/core.js";
import { acquire, watchPoint } from "../src/awareness.js";
import { home, newRound } from "../src/modes.js";
import { billet, formSquads, planColumns, relayTurns } from "../src/squads.js";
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

test("signal navigation feeds both sides into each path budget without changing bot IDs", () => {
  for (const size of [6, 16, 32]) {
    const { bots } = match(size);
    const turns = relayTurns(bots);
    assert.deepEqual(new Set(turns), new Set(bots));
    assert.equal(turns.length, bots.length);
    assert.ok(bots.every((b, id) => b.id === id && turns.includes(b)));
    let lead = 0;
    for (const b of turns) {
      lead += b.team;
      assert.ok(Math.abs(lead) <= 1);
    }
    for (const team of [1, -1])
      assert.deepEqual(
        turns.filter((b) => b.team === team),
        bots.filter((b) => b.team === team),
      );
  }
});

test("the sole 16v16 reserve opens inside either wing, with equal travel on opposite teams", () => {
  for (const draw of [0.1, 0.9]) {
    const g = match();
    formSquads(g, () => draw);
    const crew = g.bots.filter((b) => b.column.rank);
    const allies = crew.filter((b) => b.team === 1);
    assert.equal(allies.length, 4);
    for (const a of allies) {
      const r = crew.find((b) => b.team === -1 && b.slot === a.slot);
      assert.equal(a.lane, -r.lane);
      for (const initial of [true, false]) {
        const blue = billet(g, a, initial);
        const red = billet(g, r, initial);
        assert.ok(blue.x * a.lane > 20 && blue.x * a.lane < 36);
        assert.deepEqual(red, { x: -blue.x, z: -blue.z });
      }
      assert.equal(assignGoal(g, a).x, -assignGoal(g, r).x);
    }
    // The nearest runner goes directly to the case. Compare the two
    // covering slots on either side of the objective, not that runner.
    for (const slot of [2, 3]) {
      const leads = g.bots.filter((b) => !b.lane && b.slot === slot);
      assert.ok(leads.every((b) => !b.runner));
      const blue = assignGoal(g, leads[0]);
      const red = assignGoal(g, leads[1]);
      assert.deepEqual(red, { ...blue, x: -blue.x, z: -blue.z });
    }
  }
});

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

test("one pair takes the long flank per side and cuts inward only once per life", () => {
  for (const size of [16, 32])
    for (const team of [1, -1]) {
      const g = match(size);
      const wing = g.bots.filter(
        (b) => b.team === team && b.lane && !b.column.rank,
      );
      for (const b of wing) Object.assign(b, { x: b.lane * 40, lives: 1 });
      const flank = wing.filter((b) => Math.abs(assignGoal(g, b).x) > 50);
      assert.deepEqual(
        flank.map((b) => b.slot),
        [1, 2],
      );
      for (const b of flank) {
        assert.equal(b.lane, team);
        const start = assignGoal(g, b);
        assert.ok(start.z * team < -30);
        b.z = team * -31;
        const cutoff = assignGoal(g, b);
        assert.ok(Math.abs(cutoff.x) < 13 && cutoff.z * team < 0);
        b.z = team * -20;
        assert.deepEqual(assignGoal(g, b), cutoff);
        b.lives++;
        b.z = team * 60;
        assert.deepEqual(assignGoal(g, b), start);
        b.runner = true;
        assert.equal(distance(assignGoal(g, b), g.signal), 0);
      }
    }
});

test("the two centre reserves cover different streets through a pickup or turnover", () => {
  const g = match(32);
  for (const side of [0, 1, -1]) {
    Object.assign(g.signal, { x: 5, z: 3, side, carrier: side ? {} : null });
    planColumns(g, true);
    for (const team of [1, -1]) {
      const crew = g.bots.filter(
        (b) => b.team === team && !b.lane && b.column.rank,
      );
      assert.equal(crew.length, 8);
      const edges = crew.map((b) => assignGoal(g, b).x - g.signal.x);
      assert.equal(edges.filter((x) => x < -5).length, 4);
      assert.equal(edges.filter((x) => x > 5).length, 4);
    }
  }
});

test("with only one reserve, the inside pair escorts an allied pickup but rejoins the screen on loss", () => {
  for (const team of [-1, 1]) {
    const g = match(16);
    const spare = g.bots.filter((b) => b.team === team && b.column.rank);
    Object.assign(g.signal, { x: 7, z: 21 * team, side: team, carrier: {} });
    const nearby = () =>
      spare.filter((b) => distance(assignGoal(g, b), g.signal) < 12);
    const escorts = nearby();
    assert.deepEqual(
      escorts.map((b) => b.slot),
      [1, 2],
    );
    assert.ok(escorts.some((b) => assignGoal(g, b).z * team > 21));
    assert.ok(escorts.some((b) => assignGoal(g, b).z * team < 21));
    g.signal.side = -team;
    assert.equal(nearby().length, 0);
  }
});

test("an intercepted beacon turns a guard but cannot grant sight or override a fresh contact", () => {
  const g = match();
  const b = g.bots.find((u) => u.team === 1 && u.lane === 1 && u.slot === 2);
  const enemy = g.bots.find((u) => u.team === -1);
  g.bots = [b, enemy];
  Object.assign(b, { x: 0, z: 0, yaw: 0, target: null });
  Object.assign(enemy, { x: 0, z: -20, lastFired: -99 });
  Object.assign(g.signal, { x: 0, z: -20, side: -1, carrier: enemy });
  Object.assign(g.world, { obstacles: [box(0, -10, 8, 3, 1)], fleet: [] });
  const path = { x: 4, z: 5 };
  assert.equal(watchPoint(g, b, path), g.signal);
  assert.equal(acquire(g, b), null);
  g.world.obstacles.length = 0;
  assert.equal(acquire(g, b), enemy);
  assert.equal(watchPoint(g, b, path), b.recalled);
  assert.ok(b.reaction > 0);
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

test("aiming slows a signal courier like any rifleman, without changing salvage", () => {
  const aim = (g, b) =>
    Object.assign(b, { target: {}, gun: { mobility: 0.9 } });
  const carrying = pace((g, b) => (g.signal.carrier = b));
  const engaged = pace((g, b) => {
    g.signal.carrier = b;
    aim(g, b);
  });
  assert.ok(engaged < carrying);
  assert.equal(engaged, pace(aim));
  assert.equal(
    pace((g, b) => {
      g.signal = null;
      g.salvage = {};
      b.haul = 1;
      aim(g, b);
    }),
    carrying,
  );
});

function pursuit(side, player, change) {
  const g = match();
  const b = g.bots.find((u) => u.team === -side && !u.squad && u.slot === 2);
  const carrier = player ? g.player : g.bots.find((u) => u.team === side);
  Object.assign(carrier, { x: 0, z: 18 * side });
  Object.assign(g.signal, { carrier, side, x: 0, z: carrier.z });
  Object.assign(b, {
    z: 0,
    dest: { x: 0, z: 32 * side, stop: 1 },
    target: carrier,
    burstPause: 1.1,
    pressure: 0,
    underFire: 0,
  });
  g.bots = [b];
  change?.(g, b);
  const speeds = [];
  for (let i = 1; i <= 120; i++) {
    b.burstPause -= FIXED_DT;
    walkRoute(g, b, b.dest, [], FIXED_DT);
    g.time += FIXED_DT;
    if (i % 60 === 0) speeds.push(Math.abs(b.strideZ));
  }
  return speeds;
}

test("lead pursuers close on a known courier only between bursts, on either team", () => {
  for (const [side, player] of [
    [1, true],
    [1, false],
    [-1, false],
  ]) {
    const [running, planted] = pursuit(side, player);
    assert.ok(running > 5.8 && running < 6);
    assert.ok(planted > 2.9 && planted < 3.1);
  }
  for (const change of [
    (g, b) => (b.target = {}),
    (g, b) => (b.burstPause = 0),
    (g, b) => (b.underFire = 1),
    (g, b) => (b.pressure = 0.5),
    (g, b) => (b.z = -14),
    (g, b) => (b.z = -20),
    (g) => (g.order = { kind: "guard" }),
  ]) {
    const [speed] = pursuit(-1, false, change);
    assert.ok(speed > 2.9 && speed < 3.1);
  }
});

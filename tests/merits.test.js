import test from "node:test";
import assert from "node:assert/strict";
import {
  MERITS,
  bests,
  recordMerits,
  meritBoard,
  earned,
  meritHint,
} from "../src/merits.js";
import { newRound } from "../src/modes.js";

test("each merit has two ways to earn it and sends a single award even after reload", () => {
  for (const row of MERITS)
    for (const [k, target] of row.goals) {
      const book = bests({});
      const mode = k === "banked" ? "salvage" : "escort";
      const stat = k === "banked" ? "deliveries" : k;
      const { stats } = newRound(mode);
      for (let i = 0; i < 2; i++) {
        stats[stat] = target - 0.1;
        assert.deepEqual(recordMerits(book, mode, stats), []);
        assert.equal(earned(book, row), false);
        assert.ok(
          meritHint(book, row).every((s) =>
            s.includes(target - 1 + "/" + target),
          ),
        );
      }
      stats[stat] = target;
      assert.deepEqual(recordMerits(book, mode, stats), [row]);
      const reload = bests(JSON.parse(JSON.stringify(book)));
      assert.ok(earned(reload, row));
      assert.deepEqual(recordMerits(reload, mode, stats), []);
      assert.equal(MERITS.filter((r) => earned(reload, r)).length, 1);
    }
});

test("time trial, free range and signal deliveries cannot count as case recovery", () => {
  const book = bests({
    bestChain: -1,
    escorted: "20",
    vehicles: Infinity,
    other: 42,
  });
  assert.equal(book.bestChain, 0);
  assert.equal(book.escorted, 0);
  assert.equal(book.vehicles, 0);
  assert.equal("other" in book, false);
  for (const mode of ["challenge", "training"]) {
    const { stats } = newRound(mode);
    Object.assign(stats, {
      vehicles: 4,
      support: 99,
      revives: 4,
      escorted: 60,
      bestChain: 9,
      deliveries: 3,
    });
    assert.deepEqual(recordMerits(book, mode, stats), []);
  }
  recordMerits(book, "signal", { deliveries: 3 });
  assert.deepEqual(book, bests());
  const round = { deliveries: 5, support: 36, bestChain: 3 };
  assert.deepEqual(recordMerits(book, "salvage", round), MERITS.slice(0, 3));
  assert.deepEqual(
    recordMerits(book, "skirmish", newRound("skirmish").stats),
    [],
  );
  assert.equal(book.banked, 5);
  assert.equal(book.bestChain, 3);
});

test("an existing locker keeps its first three awards, and the new paths cannot pay for range play", () => {
  const book = bests({ vehicles: 2, revives: 1, banked: 3 });
  assert.deepEqual(
    MERITS.filter((row) => earned(book, row)).map((r) => r.name[1]),
    ["RIPTIDE", "DAWN", "EMBER"],
  );
  const score = { spotAssists: 2, disruptions: 2, cuts: 1 };
  assert.deepEqual(recordMerits(book, "training", score), []);
  assert.deepEqual(recordMerits(book, "challenge", score), []);
  assert.deepEqual(
    recordMerits(book, "breakthrough", score),
    MERITS.slice(3, 6),
  );
  assert.deepEqual(recordMerits(book, "breakthrough", score), []);
});

test("pause shows the best available path in this round without overwriting career results", () => {
  const g = newRound("breakthrough", -1, 32);
  g.world = {
    fleet: [
      { team: 1, enabled: true },
      { team: -1, enabled: true },
    ],
  };
  g.blackout = {};
  const saved = bests({ revives: 1, disruptions: 1 });
  Object.assign(g.stats, {
    armorHits: 3,
    disruptions: 1,
    clears: 1,
    spotAssists: 1,
    suppressions: 2,
  });
  const board = meritBoard(g, saved);
  assert.deepEqual(
    board.map((i) => i.key),
    [
      "clears",
      "armorHits",
      "suppressions",
      "bestChain",
      "salvoHits",
      "revives",
    ],
  );
  assert.equal(board[0].fraction, 1);
  assert.equal(board[0].owned, false);
  assert.equal(board[5].fraction, 0);
  assert.equal(board[5].owned, true);
  assert.equal(saved.clears, 0);
  assert.equal(saved.armorHits, 0);
  g.world.fleet[1].enabled = false;
  g.attack = 1;
  assert.deepEqual(
    meritBoard(g, saved).map((i) => i.key),
    ["suppressions", "bestChain", "cuts", "salvoHits", "revives"],
  );
  for (const mode of ["training", "challenge"])
    assert.deepEqual(meritBoard({ mode }, saved), []);
  for (const mode of ["escort", "salvage", "signal"]) {
    const next = { ...newRound(mode), world: g.world };
    const first = meritBoard(next, saved).find((i) => i.index === 0);
    assert.equal(
      first?.key,
      mode === "escort"
        ? "escorted"
        : mode === "salvage"
          ? "banked"
          : undefined,
    );
  }
});

test("the new signal patterns append to legacy lockers and show only reachable objectives", () => {
  const old = bests({ spotAssists: 2, clears: 1 });
  assert.equal(old.throughKills, 0);
  assert.equal(old.intercepts, 0);
  assert.deepEqual(
    MERITS.filter((m) => earned(old, m)).map((m) => m.name[1]),
    ["AURORA", "NIGHTJAR"],
  );
  const g = { ...newRound("broadside"), world: { fleet: [] } };
  g.stats.intercepts = 1;
  g.stats.throughKills = 1;
  const board = meritBoard(g, old);
  assert.deepEqual(
    board.slice(0, 2).map((m) => m.key),
    ["intercepts", "throughKills"],
  );
  assert.deepEqual(recordMerits(old, g.mode, g.stats), MERITS.slice(6));
  assert.deepEqual(recordMerits(old, g.mode, g.stats), []);
});

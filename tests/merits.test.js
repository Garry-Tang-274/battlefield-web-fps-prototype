import test from "node:test";
import assert from "node:assert/strict";
import {
  MERITS,
  bests,
  recordMerits,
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
  assert.deepEqual(recordMerits(book, "salvage", round), MERITS);
  assert.deepEqual(
    recordMerits(book, "skirmish", newRound("skirmish").stats),
    [],
  );
  assert.equal(book.banked, 5);
  assert.equal(book.bestChain, 3);
});

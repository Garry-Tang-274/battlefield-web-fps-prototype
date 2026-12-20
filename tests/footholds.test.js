import assert from "node:assert/strict";
import test from "node:test";
import { distance } from "../src/core.js";
import { MAPS } from "../src/maps.js";
import { newRound, setupPoints, tickRound } from "../src/modes.js";
import { largePoints } from "../src/theatre.js";
import {
  columnGoal,
  directRelief,
  formSquads,
  mainPost,
  planColumns,
  setAxis,
} from "../src/squads.js";

function field(size = 16, team = 1) {
  const points = largePoints(MAPS.railhead);
  const g = {
    ...newRound("conquest", 1, size),
    time: 0,
    player: { dead: false, x: 0, y: 0, z: 73 },
    world: { points },
    bots: [],
  };
  setupPoints(g, points);
  for (const t of [1, -1])
    for (let role = 0; role < size - (t === 1 ? 1 : 0); role++)
      g.bots.push({
        id: g.bots.length,
        role,
        team: t,
        alive: true,
        x: 0,
        y: 0,
        z: t * 74,
      });
  formSquads(g, () => 0.25);
  const at = (id) => points.find((q) => q.id === id);
  const q = at("D"),
    next = at(team === 1 ? "G" : "A");
  const force = g.bots.filter((b) => b.team === team && b.lane === 0);
  const step = (seconds) => {
    g.time += seconds;
    planColumns(g, true);
  };
  function capture(count = force.length) {
    const local = force.slice(0, count);
    for (const [i, b] of local.entries())
      Object.assign(b, { x: q.x + i - 2, z: q.z + 1 });
    if (!count) Object.assign(g.player, { x: q.x, z: q.z });
    tickRound(g, 10);
    assert.equal(q.owner, team);
    step(10);
  }
  return { g, q, next, force, step, capture };
}

test("capture leaves a small local guard while both teams can still push through D", () => {
  for (const size of [16, 32])
    for (const team of [1, -1]) {
      const { g, q, next, force, step, capture } = field(size, team);
      assert.ok(force.every((b) => b.post === q));
      capture();
      const guard = force.filter((b) => b.post === q);
      assert.equal(guard.length, size === 16 ? 1 : 2);
      const goals = guard.map((b) => columnGoal(g, b));
      assert.ok(goals.some((p) => distance(q, p) < q.radius));
      if (goals.length === 2) assert.ok(distance(...goals) > 10);
      assert.ok(force.every((b) => b.column.post === next));
      assert.ok(force.filter((b) => b.post === next).length >= 2);
      const positions = force.map((b) => [b.x, b.z]);
      step(15);
      assert.ok(guard.every((b) => b.post === q));
      step(24);
      assert.ok(force.every((b) => b.post === next));
      assert.deepEqual(
        force.map((b) => [b.x, b.z]),
        positions,
      );
    }
});

test("the last defender falling does not send approaching squads in the opposite direction", () => {
  for (const team of [1, -1]) {
    const { g, q, next, step, force, capture } = field(32, team);
    capture(1);
    const intruder = g.bots.find((b) => b.team !== team);
    Object.assign(intruder, { x: q.x + q.radius + 2, z: q.z });
    tickRound(g, 0.1);
    assert.equal(mainPost(g, team, 0), next);
    intruder.x = q.x;
    tickRound(g, 0.1);
    step(1);
    assert.equal(mainPost(g, team, 0), q);
    force[0].alive = false;
    tickRound(g, 0.25);
    assert.ok(!q.contested && q.owner === team);
    step(1.5);
    assert.equal(mainPost(g, team, 0), q);
    intruder.alive = false;
    tickRound(g, 0.1);
    step(1.5);
    assert.equal(mainPost(g, team, 0), q);
    step(6);
    assert.equal(mainPost(g, team, 0), next);
  }
});

test("the guard is local and temporary: no remote assignment or returning a replaced casualty", () => {
  for (const count of [0, 1, 3]) {
    const { q, next, force, step, capture } = field();
    capture(count);
    const local = force.filter((b) => b.post === q);
    assert.equal(local.length, Number(count > 0));
    if (count === 3) {
      local[0].alive = false;
      step(2);
      local[0].alive = true;
    }
    step(14);
    assert.ok(force.every((b) => b.post === next));
  }
});

test("manual orders, relief and a change of axis take priority over local security", () => {
  for (const action of ["follow", "relief", "axis"]) {
    const { g, q, next, force, step, capture } = field(
      action === "relief" ? 32 : 16,
    );
    capture();
    if (action === "axis") {
      setAxis(g, 1);
      assert.ok(force.every((b) => b.lane === 1 && b.post !== q));
    } else if (action === "relief") {
      const order = directRelief(g, 0);
      assert.equal(order.post, next);
      const units = g.bots.filter(
        (b) => b.team === 1 && b.squad === order.squad,
      );
      assert.equal(units.length, 4);
      assert.ok(units.every((b) => b.duty === "relief" && b.post === next));
    } else {
      g.order = { kind: "follow" };
      step(1.5);
      assert.ok(force.every((b) => b.post === next));
    }
  }
});

test("losing the point ends its watch immediately; rescuers do not get diverted", () => {
  const { g, q, force, capture, step } = field();
  force[1].assisting = {};
  g.player.medic = force[2];
  capture();
  assert.equal(force[0].post, q);
  assert.ok(force.slice(1).every((b) => b.post !== q));
  q.owner = q.progress = 0;
  step(1.5);
  assert.ok(force.every((b) => b.post === q && b.duty === "advance"));
});

test("the reserves keep their approach flanks all the way to the flag on either team", () => {
  for (const team of [1, -1]) {
    const { g, q, force } = field(32, team);
    const wings = force.filter((b) => b.column.rank > 0);
    assert.equal(wings.length, 8);
    for (const b of wings) {
      const side = b.column.rank === 1 ? -1 : 1;
      b.z = q.z + team * 86;
      const approach = columnGoal(g, b);
      assert.equal(Math.sign(approach.x - q.x), side);
      b.z = q.z + team * 34;
      for (const now of [0, 11, 22, 33]) {
        g.time = now;
        assert.equal(Math.sign(columnGoal(g, b).x - q.x), side);
      }
    }
  }
});

test("an isolated raider calls the local lead squad; an uncovered flag calls everyone", () => {
  for (const team of [1, -1]) {
    for (const lost of ["aid", "distance", "ambush", "control", "manual"]) {
      if (lost === "manual" && team < 0) continue;
      const { g, q, force, next, capture, step } = field(32, team);
      capture();
      const lead = force.filter((b) => !b.column.rank);
      const wings = force.filter((b) => b.column.rank);
      const [first, second] = g.bots.filter((b) => b.team !== team);
      for (const b of force) b.z = q.z - team * 65;
      for (const b of lead.slice(0, 2)) b.z = q.z + team * (q.radius + 4);
      first.z = q.z;
      tickRound(g, 0.2);
      step(0.2);
      assert.equal(q.contested, false);
      assert.equal(mainPost(g, team, 0), q);
      assert.ok(lead.every((b) => b.post === q));
      assert.ok(wings.every((b) => b.post === next));
      if (lost === "aid") lead[1].assisting = {};
      if (lost === "distance") lead[1].z = q.z + team * 60;
      if (lost === "ambush") second.z = q.z;
      if (lost === "control") q.progress = team * 0.4;
      if (lost === "manual") g.order = { kind: "follow" };
      tickRound(g, 0.2);
      step(0.2);
      assert.ok(
        force.every((b) => b.post === q),
        lost,
      );
      // Once called back, don't reverse again just because support returns.
      lead[1].assisting = g.order = null;
      lead[1].z = q.z;
      second.z = q.z + 80;
      q.progress = team;
      tickRound(g, 0.2);
      step(0.2);
      assert.ok(force.every((b) => b.post === q));
    }
  }
});

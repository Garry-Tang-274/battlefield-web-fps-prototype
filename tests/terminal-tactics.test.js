import { test } from "node:test";
import assert from "node:assert/strict";
import { distance } from "../src/core.js";
import { MAPS } from "../src/maps.js";
import { assaultPoints } from "../src/theatre.js";
import { assignGoal, frontAnchor, patrolBearing } from "../src/tactics.js";
import {
  directRelief,
  formSquads,
  laneObjective,
  planColumns,
} from "../src/squads.js";

function front(size, attack = 1) {
  const points = (
    size === 6 ? MAPS.breakwater.points : assaultPoints(MAPS.breakwater)
  ).map((q) => ({
    ...q,
    owner: -attack,
    panel: { x: q.x + 1, y: 0, z: q.z, state: "online" },
  }));
  const g = {
    mode: "breakthrough",
    teamSize: size,
    attack,
    stage: 0,
    axis: 0,
    time: 7,
    world: { points },
    player: { x: 0, y: 0, z: 62 },
    bots: [],
    blackout: {},
    front: size === 6 ? null : { held: 0, hold: 0 },
  };
  for (const team of [1, -1]) {
    for (let role = 0; role < size - Number(team === 1); role++) {
      g.bots.push({
        team,
        role,
        id: g.bots.length,
        x: role * 4,
        z: team * 25,
        y: 0,
        alive: true,
        pressure: 0,
        health: 100,
        lastDamage: -99,
        stalled: 0,
      });
    }
  }
  formSquads(g, () => 0.4);
  for (const b of g.bots)
    if (b.post) {
      b.x = b.post.x + b.slot * 2;
      b.z = b.post.z + 20 * b.team;
    }
  planColumns(g, true);
  return g;
}

function jobs(g, q, team, role) {
  return g.bots.filter(
    (b) =>
      b.team === team &&
      b.panelJob?.q === q &&
      (!role || b.panelJob.role === role),
  );
}

test("each active panel sends one operator, one replacement and a spaced cordon; arming reverses the interaction", () => {
  for (const size of [6, 16, 32])
    for (const attack of [1, -1]) {
      const g = front(size, attack);
      const panels = g.world.points.slice(0, size === 6 ? 1 : 3);
      assert.equal(
        g.bots.filter((b) => b.panelJob?.role === "operator").length,
        panels.length,
      );
      for (const q of panels) {
        const leader = jobs(g, q, attack, "operator");
        assert.equal(leader.length, 1);
        assert.equal(jobs(g, q, -attack, "operator").length, 0);
        assert.equal(distance(assignGoal(g, leader[0]), q.panel), 0);
        for (const team of [1, -1]) {
          assert.equal(jobs(g, q, team, "reserve").length, 1);
          const screens = jobs(g, q, team)
            .filter((b) => b !== leader[0])
            .map((b) => assignGoal(g, b));
          assert.ok(screens.every((a) => distance(a, q.panel) > 4.5));
          assert.equal(
            new Set(screens.map((p) => [p.x, p.z].join())).size,
            screens.length,
          );
        }
        q.panel.state = "armed";
      }
      g.time += 0.34;
      planColumns(g);
      for (const q of panels) {
        assert.equal(jobs(g, q, -attack, "operator").length, 1);
        assert.equal(jobs(g, q, attack, "operator").length, 0);
      }
    }
});

test("idle close Blackout guards face the opposing approach after swapping sides or advancing", () => {
  for (const attack of [1, -1]) {
    const g = front(6, attack);
    for (const stage of [0, 1, 2]) {
      g.stage = stage;
      planColumns(g, true);
      for (const team of [1, -1]) {
        const q = g.world.points[stage];
        const at = frontAnchor(g, -team);
        const guards = jobs(g, q, team, "guard");
        assert.ok(guards.length > 0);
        for (const b of guards) {
          Object.assign(b, assignGoal(g, b));
          assert.equal(patrolBearing(g, b), Math.atan2(b.x - at.x, b.z - at.z));
        }
      }
    }
  }
});

test("an interruption promotes a reserve, an active player gets cover, and a direct order keeps precedence", () => {
  const g = front(6);
  const q = g.world.points[0];
  const lead = jobs(g, q, 1, "operator")[0];
  const next = jobs(g, q, 1, "reserve")[0];
  lead.evade = { until: g.time + 2 };
  planColumns(g, true);
  assert.equal(lead.panelJob, null);
  assert.equal(next.panelJob.role, "operator");
  next.operating = true;
  Object.assign(g.bots[4], q.panel);
  planColumns(g, true);
  assert.equal(next.panelJob.role, "operator");
  next.operating = false;
  Object.assign(g.player, q.panel, { operating: true });
  planColumns(g, true);
  assert.equal(jobs(g, q, 1, "operator").length, 0);
  g.player.operating = false;
  g.order = { x: 20, z: 32, kind: "guard", heading: 0 };
  planColumns(g, true);
  assert.equal(g.bots[0].panelJob, null);
  assert.equal(g.bots[1].panelJob, null);
  assert.equal(jobs(g, q, 1, "operator").length, 1);
});

test("a disabled node redirects living squads, blocks relief and restores three lanes on the next belt", () => {
  for (const size of [16, 32]) {
    const g = front(size);
    const inactive = g.world.points[0];
    const old = g.bots.map((b) => [b.x, b.z]);
    const lanes = g.bots.map((b) => b.lane);
    inactive.panel.state = "off";
    planColumns(g, true);
    assert.equal(directRelief(g, 0), null);
    assert.notEqual(laneObjective(g), inactive);
    assert.ok(
      g.bots.every((b) => b.post !== inactive && b.panelJob.q !== inactive),
    );
    assert.equal(
      g.bots.filter((b) => b.panelJob.role === "operator").length,
      2,
    );
    const posts = g.bots.map((b) => b.post.id);
    g.time++;
    planColumns(g);
    assert.deepEqual(
      g.bots.map((b) => b.post.id),
      posts,
    );
    g.stage = 1;
    planColumns(g);
    assert.deepEqual(
      g.bots.map((b) => b.lane),
      lanes,
    );
    assert.ok(g.bots.every((b) => b.panelJob.q.band === 1));
    assert.deepEqual(
      g.bots.map((b) => [b.x, b.z]),
      old,
    );
  }
});

test("a close transition retires old terminal jobs and never schedules a fourth site", () => {
  const g = front(6);
  g.stage = 1;
  planColumns(g);
  assert.ok(g.bots.every((b) => b.panelJob.q === g.world.points[1]));
  g.stage = 3;
  planColumns(g);
  assert.ok(g.bots.every((b) => !b.panelJob));
});

test("a relief request cannot steal a diverted lane's last squad from the next line", () => {
  const g = front(16);
  const wing = g.columns.groups.find((s) => s.team === 1 && s.lane === 1);
  const center = g.world.points[0];
  wing.post.panel.state = "off";
  planColumns(g, true);
  assert.ok(wing.diversion && wing.rank > 0);
  for (const b of g.bots) {
    if (b.column === wing) Object.assign(b, { x: center.x, z: center.z });
  }
  const order = directRelief(g, 0);
  assert.ok(order);
  assert.notEqual(order.squad, wing.id);
  g.stage = 1;
  planColumns(g);
  assert.equal(wing.lane, 1);
  assert.deepEqual(
    new Set(g.bots.filter((b) => b.team === 1).map((b) => b.lane)),
    new Set([-1, 0, 1]),
  );
});

// Feed a single terminal from four directions, then send a marksman.
function reinforcements(attack = 1) {
  const g = front(32, attack);
  const q = g.world.points[0];
  if (attack < 0) q.panel.state = "armed";
  const offsets = [
    [0, 1],
    [0, 3],
    [24, 0],
    [-24, 0],
    [0, 24],
    [0, -24],
    [30, 5],
  ];
  g.bots = jobs(g, q, 1).slice(0, offsets.length);
  assert.equal(g.bots.length, offsets.length);
  g.bots.forEach((b, i) => {
    const [x, z] = offsets[i];
    b.x = q.panel.x + x;
    b.z = q.panel.z + z;
    b.gun = { id: i === 6 ? "dmr" : "ar" };
    b.panelJob = null;
  });
  planColumns(g, true);
  return { g, q, guards: g.bots.slice(2) };
}

test("reinforcing guards cover their incoming wing, with a marksman behind the cordon", () => {
  for (const attack of [1, -1]) {
    const { g, q, guards } = reinforcements(attack);
    const goals = guards.map((b) => assignGoal(g, b));
    for (const [i, b] of guards.entries()) {
      const goal = goals[i],
        at = q.panel;
      const dot =
        (b.x - at.x) * (goal.x - at.x) + (b.z - at.z) * (goal.z - at.z);
      assert.ok(dot > 0.7 * distance(b, at) * distance(goal, at));
    }
    assert.ok(distance(goals[4], q.panel) > distance(goals[0], q.panel) + 5);
    q.panel.state = attack === 1 ? "armed" : "online";
    planColumns(g, true);
    assert.deepEqual(
      guards.map((b) => assignGoal(g, b)),
      goals,
    );
  }
});

test("an unreachable guard post releases only that sector after a failed route", () => {
  const { g, guards } = reinforcements();
  const [b] = guards;
  const slots = guards.map((u) => u.panelJob.slot);
  b.dest = assignGoal(g, b);
  b.dest.x += 3.2; // openGoal may have nudged the requested point off a wall
  b.path = [];
  b.navTime = 0;
  g.time += 0.34;
  planColumns(g);
  assert.equal(b.panelJob.slot, slots[0]);
  b.navTime = 0.3;
  b.coverTime = 1;
  g.time += 0.34;
  planColumns(g);
  assert.equal(b.panelJob.slot, slots[0]);
  b.coverTime = 0;
  g.time += 0.34;
  planColumns(g);
  const next = guards.map((u) => u.panelJob.slot);
  assert.notEqual(next[0], slots[0]);
  assert.deepEqual(next.slice(1), slots.slice(1));
  assert.equal(new Set(next).size, next.length);
  assert.equal(b.navTime, 0);
  g.time += 0.34;
  planColumns(g);
  assert.equal(b.panelJob.slot, next[0]);
});

test("a lone marksman stays close enough to cover a lightly staffed district", () => {
  const g = front(16);
  const q = g.world.points[0];
  g.bots = jobs(g, q, 1).slice(0, 3);
  for (const [i, b] of g.bots.entries()) {
    b.x = q.panel.x;
    b.z = q.panel.z + [1, 4, 24][i];
    b.panelJob = null;
    b.gun = { id: i === 2 ? "dmr" : "ar" };
  }
  planColumns(g, true);
  const mark = g.bots[2];
  assert.equal(mark.panelJob.role, "guard");
  assert.ok(distance(q, assignGoal(g, mark)) < q.radius);
});

test("a fresh repair must beat the cut, but a technician already working may finish on the last tick", () => {
  for (const attack of [1, -1]) {
    const g = front(6, attack);
    const q = g.world.points[0];
    Object.assign(q.panel, { state: "armed", left: 3, work: 0 });
    planColumns(g, true);
    const [tech] = jobs(g, q, -attack, "operator");
    assert.ok(tech);
    q.panel.left = 2.4;
    planColumns(g, true);
    assert.equal(jobs(g, q, -attack, "operator").length, 0);
    Object.assign(q.panel, { worker: tech.id, work: 0.2 });
    tech.operating = true;
    planColumns(g, true);
    assert.equal(jobs(g, q, -attack, "operator")[0], tech);
  }
});

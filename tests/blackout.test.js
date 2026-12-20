import test from "node:test";
import assert from "node:assert/strict";
import {
  ARM_SECONDS,
  CLEAR_SECONDS,
  CUT_SECONDS,
  REACH,
  startBlackout,
  reachablePanel,
  reservePanel,
  setPanelWalls,
} from "../src/blackout.js";
import { newRound, setupPoints, tickRound, FRONT_BONUS } from "../src/modes.js";
import { assaultPoints } from "../src/theatre.js";
import { MAPS } from "../src/maps.js";
import { circleFree, indexWalls, box } from "../src/core.js";
import { beginTrace } from "../src/battle-trace.js";

function raid(size = 6, attack = 1) {
  const map = MAPS.breakwater;
  const points =
    size === 6 ? map.points.map((q) => ({ ...q })) : assaultPoints(map);
  const g = {
    ...newRound("breakthrough", attack, size),
    time: 0,
    world: { points, map, fleet: [], gates: [] },
    bots: [],
    player: { x: 0, z: 80, y: 0, grounded: true, lastDamage: -10 },
  };
  setupPoints(g, points);
  startBlackout(g);
  return g;
}
function advance(g, seconds, reachable) {
  let report;
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    g.time += 1 / 120;
    const event = tickRound(g, 1 / 120, reachable);
    if (event) report = event;
    if (event?.winner) break;
  }
  return report;
}
function playerAt(g, q) {
  Object.assign(g.player, { x: q.panel.x, z: q.panel.z - 1.1, using: q.id });
}
function botAt(g, q, team = g.attack) {
  const b = {
    x: q.panel.x,
    z: q.panel.z + 1.1,
    alive: true,
    lastDamage: -1,
    team,
    id: g.bots.length,
  };
  g.bots.push(b);
  return b;
}
test("a solid two-sided cabinet joins and leaves the existing broad phase, with no stale walls", () => {
  const q = { x: 0, z: 0 },
    walls = [box(-1.9, 0.9, 1, 2, 1)];
  reservePanel(q, walls);
  indexWalls(walls);
  const { x, z } = q.socket;
  let n = 0;
  assert.ok(circleFree(x, z, 0.4, walls));
  for (const flag of [true, true, false, false, true, false]) {
    setPanelWalls([q], flag, () => n++);
    assert.equal(circleFree(x, z, 0.4, walls), !flag);
  }
  assert.equal(n, 4);
});
test("no zone capture: a living dismounted player holds E, can cancel, lose range, take damage or lose sight", () => {
  const g = raid(),
    p = g.player,
    [q] = g.world.points,
    t = q.panel;
  playerAt(g, q);
  assert.equal(
    reachablePanel(g, () => false),
    null,
  );
  assert.equal(
    reachablePanel(g, () => true),
    t,
  );
  p.using = null;
  advance(g, 13);
  assert.equal(q.owner, -1);
  assert.equal(t.work, 0);
  p.using = q.id;
  advance(g, 1.3);
  assert.ok(t.work > 0.6 && p.operating);
  p.lastDamage = g.time;
  advance(g, 0.25);
  assert.equal(t.work, 0);
  advance(g, 0.65);
  assert.ok(t.work > 0);
  advance(g, 0.1, () => false);
  assert.equal(p.using, null);
  assert.equal(t.work, 0);
  for (const status of [
    "dead",
    "vehicle",
    "para",
    "swimming",
    "rescuing",
    "slide",
    "vault",
    "dive",
    "reloadTime",
    "switchTime",
    "prepare",
  ]) {
    p.using = q.id;
    p[status] = true;
    advance(g, 0.1);
    assert.equal(t.work, 0, status);
    p[status] = false;
  }
  playerAt(g, q);
  advance(g, 0.7);
  p.z = t.z - REACH - 0.02;
  advance(g, 0.1);
  assert.equal(p.using, null);
  assert.equal(t.work, 0);
  playerAt(g, q);
  advance(g, 0.3);
  p.using = null;
  advance(g, 0.1);
  assert.equal(t.work, 0);
});
test("one worker per circuit; suppression, taking cover and casualties hand a fresh task to a reserve", () => {
  const g = raid(32),
    q = g.world.points[0],
    t = q.panel;
  const a = botAt(g, q),
    b = botAt(g, q);
  a.panelJob = { role: "operator", q };
  advance(g, 1.1);
  assert.equal(t.worker, a.id);
  assert.equal(b.operating, undefined);
  a.pressure = 0.55;
  advance(g, 0.1);
  assert.equal(t.worker, b.id);
  assert.equal(a.operating, false);
  assert.ok(t.work < 0.1);
  a.pressure = 0;
  advance(g, 0.3);
  assert.equal(t.worker, b.id);
  b.alive = false;
  advance(g, 0.1);
  assert.equal(t.worker, a.id);
  assert.ok(t.work < 0.1);
  a.coverDest = { kind: "shelter" };
  a.coverTime = 0.4;
  advance(g, 0.1);
  assert.equal(t.work, 0);
  a.coverTime = 0;
  advance(g, ARM_SECONDS);
  assert.equal(t.state, "armed");
  assert.equal(a.operating, false);
  assert.equal(g.stats.hacks, 0);
  assert.equal(g.blackout.critical, null);
  assert.equal(g.blackout.armed, 1);
});
test("defenders can clear, but starting a repair cannot freeze a timer; ties favor a completed repair", () => {
  const g = raid(6, -1),
    [q] = g.world.points,
    t = q.panel;
  playerAt(g, q);
  assert.equal(reachablePanel(g), null);
  const a = botAt(g, q);
  advance(g, ARM_SECONDS);
  a.alive = false;
  assert.equal(t.state, "armed");
  assert.equal(g.blackout.critical, CUT_SECONDS);
  assert.equal(reachablePanel(g), t);
  assert.equal(g.player.using, null);
  t.left = CLEAR_SECONDS;
  playerAt(g, q);
  advance(g, CLEAR_SECONDS);
  assert.equal(t.state, "online");
  assert.equal(g.stats.clears, 1);
  assert.equal(g.blackout.critical, null);
  assert.equal(g.stats.score, 200);
  assert.equal(g.blackout.events[0].kind, "clear");
  Object.assign(t, { state: "armed", left: 1 });
  playerAt(g, q);
  const ev = advance(g, 1);
  assert.equal(ev.type, "advance");
  assert.equal(g.stage, 1);
  assert.equal(g.player.operating, false);
  assert.equal(t.state, "off");
  assert.equal(g.stats.clears, 1);
});
test("three close attacks stay continuous and only completed attacks pay; no teleport or stale panel on restart", () => {
  const g = raid();
  const trace = beginTrace(g);
  const start = g.remaining;
  for (let i = 0; i < 3; i++) {
    const q = g.world.points[i];
    playerAt(g, q);
    const { x, z } = g.player;
    advance(g, ARM_SECONDS);
    assert.equal(q.panel.state, "armed");
    const e = g.blackout.events[0];
    trace.mark(g.time, e.kind, e.at, e.team, e.id);
    trace.sample(g);
    assert.equal(trace.frames.at(-1).flags[0].state, "armed");
    const ev = advance(g, CUT_SECONDS);
    assert.equal(g.stage, i + 1);
    if (i < 2) assert.equal(ev.type, "advance");
    else assert.equal(ev.winner, 1);
    assert.equal(g.player.x, x);
    assert.equal(g.player.z, z);
  }
  assert.equal(g.stats.hacks, 3);
  assert.equal(g.stats.cuts, 3);
  assert.equal(g.stats.captures, 3);
  assert.equal(g.stats.score, 3 * 260);
  assert.ok(
    Math.abs(
      g.remaining - (start - 3 * (ARM_SECONDS + CUT_SECONDS) + FRONT_BONUS * 2),
    ) < 0.00001,
  );
  Object.assign(g, newRound("breakthrough"));
  setupPoints(g, g.world.points);
  assert.equal(g.blackout, null);
  assert.ok(g.world.points.every((q) => q.panel === null));
  advance(g, 14);
  assert.equal(g.stage, 0);
});
test("on either side the second of three circuits advances a line; a third timer is safely bypassed", () => {
  for (const n of [16, 32])
    for (const side of [1, -1]) {
      const g = raid(n, side);
      for (let i = 0; i < 3; i++) {
        const line = g.world.points.filter((q) => q.band === i);
        const a = botAt(g, line[0]),
          b = botAt(g, line[1]),
          c = botAt(g, line[2]);
        const before = [a, b, c].map(({ x, z }) => [x, z]);
        advance(g, ARM_SECONDS);
        assert.equal(g.blackout.events.length, 3);
        line[0].panel.left = 3;
        line[2].panel.left = 1;
        advance(g, 1.5);
        assert.equal(g.front.held, 1);
        assert.ok(Math.abs(g.blackout.critical - 1.5) < 1e-5);
        const ev = advance(g, 1.5);
        assert.equal(g.stage, i + 1);
        assert.equal(g.front.held, 0);
        assert.equal(g.blackout.armed, 0);
        assert.equal(line[1].panel.state, "online");
        assert.equal(line[1].panel.left, 0);
        assert.equal(line[2].owner, side);
        assert.deepEqual(
          [a, b, c].map(({ x, z }) => [x, z]),
          before,
        );
        if (i === 2) assert.equal(ev.winner, side);
        else assert.equal(ev.type, "advance");
      }
    }
});
test("overtime requires enough live attempts to finish; clear, cancellation or an empty point ends it", () => {
  for (const n of [6, 16, 32]) {
    const g = raid(n),
      [q, r] = g.world.points;
    g.remaining = 0.3;
    if (n === 6) playerAt(g, q);
    else {
      botAt(g, q);
      botAt(g, r);
    }
    const ev = advance(g, 0.4);
    assert.equal(ev.type, "overtime");
    assert.ok(g.grace > 19 && g.grace < 20);
    assert.equal(advance(g, ARM_SECONDS + CUT_SECONDS - 0.4).type, "advance");
    assert.equal(g.overtime, false);
    assert.equal(g.remaining, FRONT_BONUS);
  }
  const g = raid(16);
  botAt(g, g.world.points[0]);
  g.remaining = 0.2;
  assert.equal(advance(g, 0.3).winner, -1);
  const x = raid();
  x.remaining = 0.2;
  playerAt(x, x.world.points[0]);
  advance(x, 1);
  x.player.using = null;
  assert.equal(advance(x, 0.2).winner, -1);
  const h = raid(32, -1);
  h.remaining = 0.2;
  const [a, b] = h.world.points;
  for (const t of [a, b]) Object.assign(t.panel, { state: "armed", left: 5 });
  playerAt(h, a);
  assert.equal(advance(h, 4).winner, 1);
});

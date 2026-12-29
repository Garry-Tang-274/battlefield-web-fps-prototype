import test from "node:test";
import assert from "node:assert/strict";
import {
  ARM_SECONDS,
  CLEAR_SECONDS,
  CUT_SECONDS,
  REACH,
  startBlackout,
  repairTooLate,
  panelPrompt,
  reachablePanel,
  reservePanel,
  setPanelWalls,
} from "../src/blackout.js";
import { newRound, setupPoints, tickRound, FRONT_BONUS } from "../src/modes.js";
import { assaultPoints } from "../src/theatre.js";
import { MAPS } from "../src/maps.js";
import {
  box,
  circleFree,
  createNav,
  distance,
  indexWalls,
  lineOfSight,
} from "../src/core.js";
import { beginTrace } from "../src/battle-trace.js";
import { alarmAction, gridLabel, terminalReading } from "../src/match-ui.js";
import { nextMove } from "../src/pause-report.js";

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
test("the Headgate approach is local to the small circuit and never overrides walls or reach", () => {
  const map = MAPS.floodgate;
  const small = { ...map.points[1] },
    full = assaultPoints(map)[3];
  for (const q of [small, full]) reservePanel(q, []);
  assert.deepEqual([small.socket.x, small.socket.z], [0, 1]);
  assert.ok(distance(small.socket, small) + REACH < 8);
  assert.equal(full.id, "D");
  assert.deepEqual([full.socket.x, full.socket.z], [-1.9, -2.1]);
  const miss = { ...map.points[1], panelOffset: [0, 7] };
  reservePanel(miss, []);
  assert.ok(distance(miss.socket, miss) + REACH <= 8);
  const blocked = { ...map.points[1] };
  reservePanel(blocked, [box(0, 1, 1, 3, 1)]);
  assert.notEqual(blocked.socket.z, 1);
  const walls = [box(0, -3, 20, 5, 20)];
  assert.throws(
    () => reservePanel(map.points[1], walls),
    /No space for terminal B/,
  );
  assert.equal(walls.length, 1);
});

test("Breakwater's relay and hangar terminals leave the pedestal and wall racks clear", () => {
  const map = MAPS.breakwater;
  // Fixed obstructions at the relay and the hangar's south-west corner.
  for (const q of [
    { ...map.points[1] },
    { ...map.points[2] },
    assaultPoints(map)[3],
  ]) {
    const hangar = q.id === "C";
    const walls = hangar
      ? [
          box(36, -43, 0.55, 4.5, 23),
          box(39.96, -31.5, 7.92, 4.5, 0.55),
          box(37.146, -35.85, 1.15, 3.09, 3.9),
        ]
      : [box(0, -8, 2.8, 0.65, 2.8)];
    assert.ok(!circleFree(q.x, q.z, 0.43, walls));
    reservePanel(q, walls);
    const t = q.socket;
    assert.ok(circleFree(t.x, t.z, 1.82, walls, t.y));
    assert.ok(distance(q, t) + REACH <= (q.radius ?? 8));
    indexWalls(walls);
    const nav = createNav(walls, 80);
    setPanelWalls([q], true, nav.refresh);
    const foot = nav.route({ x: q.x - 13, z: q.z + 4 }, t).at(-1);
    assert.ok(foot && distance(foot, t) <= REACH);
    // Test the path to the controls, not over the top of the cabinet.
    setPanelWalls([q], false, nav.refresh);
    for (const y of [1.5, 1.01])
      assert.ok(lineOfSight({ ...foot, y }, { ...t, y: t.y + 1.1 }, walls));
  }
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
test("E backs up a working ally and only takes over after an interruption", () => {
  for (const size of [6, 16, 32])
    for (const attack of [1, -1]) {
      const g = raid(size, attack);
      const q = g.world.points[0];
      const t = q.panel;
      if (attack < 0) Object.assign(t, { state: "armed", left: CUT_SECONDS });
      const a = botAt(g, q, 1);
      const other = botAt(g, q, 1);
      advance(g, 0.8);
      assert.equal(t.worker, 0);
      assert.match(panelPrompt(t), /HOLD AS BACKUP/);
      const done = t.work;
      playerAt(g, q);
      advance(g, 0.45);
      assert.equal(t.worker, a.id);
      assert.ok(t.work > done && !g.player.operating);
      assert.match(panelPrompt(t, true), /STANDING BY/);
      a.lastDamage = g.time;
      advance(g, 0.05);
      assert.equal(t.worker, "player");
      assert.ok(g.player.operating && !other.operating);
      assert.ok(t.work > 0 && t.work < 0.03);
      assert.equal(terminalReading(g, t), null);
      advance(g, (attack === 1 ? ARM_SECONDS : CLEAR_SECONDS) - 0.05);
      assert.equal(g.stats[attack === 1 ? "hacks" : "clears"], 1);
      assert.equal(g.player.using, null);
    }
});

test("releasing the standby key neither resets the hack nor claims the ally's score", () => {
  const g = raid();
  const q = g.world.points[0];
  const a = botAt(g, q, 1);
  advance(g, 0.5);
  playerAt(g, q);
  advance(g, 0.8);
  g.player.using = null;
  advance(g, 0.45);
  a.alive = false;
  advance(g, 0.05);
  assert.equal(q.panel.worker, null);
  assert.equal(q.panel.work, 0);
  assert.equal(g.stats.hacks, 0);
  assert.equal(g.stats.score, 0);
});

test("last-second repairs keep the original worker and stop inviting a fresh three-second hold", () => {
  const g = raid(6, -1);
  const q = g.world.points[0];
  const t = q.panel;
  Object.assign(t, { state: "armed", left: CLEAR_SECONDS + 0.2 });
  const ally = botAt(g, q, 1);
  advance(g, 2.4);
  playerAt(g, q);
  assert.ok(Math.abs(t.work - 0.8) < 1e-8);
  assert.equal(reachablePanel(g), null);
  assert.equal(repairTooLate(t), false);
  assert.match(terminalReading(g, t).label, /REPAIR/);
  advance(g, 0.1);
  assert.equal(t.worker, ally.id);
  assert.ok(t.work > 0.8);
  assert.equal(g.player.using, null);
  advance(g, 0.6);
  assert.equal(t.state, "online");
  assert.equal(g.stats.clears, 0);
  assert.equal(g.stats.score, 0);
  ally.alive = false;
  Object.assign(t, { state: "armed", left: CLEAR_SECONDS });
  assert.equal(reachablePanel(g), t);
  assert.match(panelPrompt(t), /HOLD TO CLEAR/);
  t.left -= 1 / 120;
  assert.equal(reachablePanel(g), null);
  assert.ok(repairTooLate(t));
  assert.match(alarmAction(-1, t), /CUT IN/);
  assert.equal(terminalReading(g, t).tone, "danger");
  assert.match(terminalReading(g, t).label, /CUT IMMINENT/);
});

test("defenders see when to cover, stand by, or switch to another live terminal", () => {
  const g = raid(16, -1);
  const [a, b, c] = g.world.points.map((q) => q.panel);
  Object.assign(a, { state: "armed", left: 4, work: 0.8, worker: 0 });
  assert.match(gridLabel(g), /COVER/);
  assert.match(nextMove(g)[1], /backup/);
  a.left = 0.8;
  assert.match(nextMove(g)[1], /No time to switch/);
  Object.assign(b, { state: "armed", left: 2 });
  Object.assign(c, { state: "armed", left: CLEAR_SECONDS });
  assert.match(gridLabel(g), /TIMER.*A 1s.*B 2s.*C 3s/);
  assert.match(nextMove(g)[1], /Reach C.*Hold E/);
  assert.match(alarmAction(1, a), /GUARD/);
  assert.match(alarmAction(-1, b), /CUT IN/);
  c.left -= 1 / 120;
  assert.match(nextMove(g)[1], /at A/);
  a.worker = "player";
  assert.match(gridLabel(g), /TIMER/);
  // Pausing released E; the player cannot resume the old 80% clear.
  assert.match(nextMove(g)[1], /Too late/);
  a.work = 0;
  assert.match(gridLabel(g), /CUT IN/);
  const last = raid(6, -1);
  last.stage = 2;
  Object.assign(last.world.points[2].panel, { state: "armed", left: 0.8 });
  assert.match(nextMove(last)[1], /C .*Too late/);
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

import test from "node:test";
import assert from "node:assert/strict";
import {
  ARM_SECONDS,
  CLEAR_SECONDS,
  CUT_SECONDS,
  REACH,
  startBlackout,
  interruptPanel,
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
import { beginTrace, readTrace } from "../src/battle-trace.js";
import {
  alarmAction,
  gridLabel,
  lastLightReading,
  recordKey,
  scoreDetail,
  terminalReading,
} from "../src/match-ui.js";
import { nextMove } from "../src/pause-report.js";

function raid(size = 6, attack = 1, map = MAPS.breakwater, lastLight = false) {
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
  startBlackout(g, lastLight);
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

test("Last Light opens only the final circuit on either side of every compact map, with no inherited credit", () => {
  for (const map of Object.values(MAPS))
    for (const side of [1, -1]) {
      const g = raid(6, side, map, true);
      assert.equal(g.stage, 2);
      assert.equal(g.overtime, true);
      assert.equal(g.remaining, 0);
      assert.equal(g.grace, CUT_SECONDS);
      assert.equal(g.blackout.critical, CUT_SECONDS);
      assert.equal(g.blackout.armed, 1);
      assert.deepEqual(g.blackout.events, []);
      assert.deepEqual(g.stats, newRound("breakthrough").stats);
      assert.deepEqual(
        g.world.points.map((q) => [q.owner, q.panel.state]),
        [
          [side, "off"],
          [side, "off"],
          [-side, "armed"],
        ],
      );
      const t = g.world.points[2].panel;
      assert.equal(lastLightReading(g).time, "18.0 s");
      assert.match(nextMove(g)[1], side > 0 ? /Guard C/ : /Reach C/);
      assert.equal(advance(g, CUT_SECONDS - 1 / 120), undefined);
      assert.equal(lastLightReading(g).time, "0.1 s");
      assert.equal(advance(g, 1 / 120).winner, side);
      assert.equal(t.state, "off");
      assert.equal(g.stage, 3);
      assert.equal(g.stats.cuts + g.stats.hacks + g.stats.score, 0);
      assert.match(lastLightReading(g).label, /OFFLINE/);
    }
  for (const n of [16, 32]) {
    const g = raid(n, 1, MAPS.shipbreak, true);
    assert.ok(!g.blackout.lastLight && !g.overtime);
    assert.equal(g.stage, 0);
    assert.equal(g.remaining, 180);
    assert.ok(g.world.points.every((q) => q.panel.state === "online"));
  }
});

test("a clear on the final tick wins; losing the last viable hold does not transfer its time to a new worker", () => {
  for (const hit of [false, true]) {
    const g = raid(6, -1, MAPS.shipbreak, true);
    const q = g.world.points[2],
      t = q.panel;
    advance(g, CUT_SECONDS - CLEAR_SECONDS);
    playerAt(g, q);
    advance(g, CLEAR_SECONDS - 1 / 120);
    assert.equal(t.worker, "player");
    assert.ok(t.work > 0.99);
    assert.match(lastLightReading(g).label, /KEEP HOLDING/);
    if (hit) g.player.lastDamage = g.time;
    const reserve = botAt(g, q, 1);
    const result = advance(g, 1 / 120);
    assert.equal(result.winner, hit ? -1 : 1);
    assert.equal(g.stats.clears, hit ? 0 : 1);
    assert.equal(g.stats.score, hit ? 0 : 200);
    assert.equal(t.state, hit ? "off" : "online");
    assert.equal(t.worker, null);
    assert.ok(!reserve.operating);
    assert.equal(lastLightReading(g).blue, hit ? 0 : 1);
  }
});

test("a real timed hold can be interrupted once by the player's hit, never by a teammate or stale assignment", () => {
  const g = raid(6, 1, MAPS.shipbreak, true);
  const q = g.world.points.at(-1),
    t = q.panel;
  const b = botAt(g, q, -1);
  const tape = beginTrace(g);
  assert.ok(tape.lastLight);
  assert.equal(interruptPanel(g, b, g.player), null);
  advance(g, 0.1);
  tape.sample(g);
  advance(g, 0.1);
  tape.sample(g);
  assert.equal(tape.frames.length, 3);
  advance(g, 1.3);
  tape.sample(g);
  assert.ok(Math.abs(tape.frames.at(-1).flags[0].work - 0.5) < 1e-6);
  const reading = lastLightReading(g);
  assert.ok(
    Math.abs(reading.red - 0.5) < 1e-6 &&
      Math.abs(reading.blue - 1 / 12) < 1e-6,
  );
  assert.match(reading.label, /STOP REPAIR/);
  assert.equal(interruptPanel(g, b, {}), null);
  assert.equal(interruptPanel(g, { ...b, id: 22 }, g.player), null);
  assert.equal(interruptPanel(g, { ...b, team: 1 }, g.player), null);
  assert.deepEqual(interruptPanel(g, b, g.player), { panel: t, points: 50 });
  b.lastDamage = g.time;
  assert.equal(interruptPanel(g, b, g.player), null);
  assert.equal(g.stats.interrupts, 1);
  assert.equal(g.stats.score, 50);
  advance(g, 1 / 120);
  tape.sample(g);
  tape.sample(g);
  assert.equal(tape.events.length, 2);
  assert.match(tape.events[1].label, /REPAIR STOPPED/);
  assert.equal(tape.events[1].detail, "50%");
  assert.equal(readTrace(tape, g.time).frame.score, 50);
  assert.equal(tape.repairs.length, 1);
  assert.ok(Math.abs(tape.repairs[0].work - 0.5) < 1e-7);
  const before = readTrace(tape, 1.5 + 1 / 240).frame.flags[0];
  assert.ok(before.work > 0.5);
  assert.ok(Math.abs(before.left - (18 - 1.5 - 1 / 240)) < 1e-8);
  assert.equal(readTrace(tape, g.time).frame.flags[0].work, 0);
  assert.equal(tape.events[1].z, t.z);
  assert.equal(tape.frames.at(-1).flags[0].work, 0);
  assert.equal(scoreDetail(g)[0], 1);
  b.alive = false;
  const relief = botAt(g, q, -1);
  advance(g, 0.3);
  tape.sample(g);
  relief.lastDamage = g.time;
  advance(g, 1 / 120);
  tape.sample(g);
  assert.match(tape.events.at(-1).label, /RESET/);
  assert.equal(tape.events.at(-1).detail, "10%");
  relief.alive = false;
  g.outcome = advance(g, 18);
  tape.mark(g.time, "电源切断 / OFFLINE", t, g.attack, t.id);
  tape.finish(g);
  assert.equal(tape.events.filter((e) => e.time === g.time).length, 1);
  assert.equal(tape.frames.at(-1).flags[0].state, "off");
  assert.equal(tape.duration, g.time);
});

test("Blackout denies repeated points on one terminal but still counts every new stop on both sides", () => {
  for (const side of [-1, 1]) {
    const g = raid(32, side);
    const [a, b] = g.world.points;
    if (side === 1)
      for (const q of [a, b])
        Object.assign(q.panel, { state: "armed", left: CUT_SECONDS });
    for (const [q, value] of [
      [a, 50],
      [a, 0],
      [b, 50],
    ]) {
      const bot = botAt(g, q, -1);
      advance(g, 0.32);
      assert.equal(interruptPanel(g, bot, g.player).points, value);
      bot.lastDamage = g.time;
      bot.alive = false;
      advance(g, 1 / 120);
      assert.equal(q.panel.work, 0);
    }
    assert.equal(g.stats.interrupts, 3);
    assert.equal(g.stats.score, 100);
    assert.equal(g.stats.kills, 0);
    startBlackout(g);
    assert.equal(a.panel.stopCredited, false);
  }
});

test("an immediate change of technician records only the lost work and starts a fresh blue bar", () => {
  const g = raid(6, -1, MAPS.shipbreak, true);
  const tape = beginTrace(g),
    q = g.world.points[2];
  playerAt(g, q);
  advance(g, 1.5);
  tape.sample(g);
  g.player.using = null;
  const b = botAt(g, q, 1);
  advance(g, 1 / 120);
  tape.sample(g);
  assert.match(tape.events.at(-1).label, /HOLD LOST/);
  assert.equal(tape.events.at(-1).detail, "50%");
  assert.equal(q.panel.worker, b.id);
  assert.ok(lastLightReading(g).blue < 0.01);
  assert.match(lastLightReading(g).label, /COVER/);
  assert.equal(g.stats.interrupts, 0);
});

test("personal Last Light records split by map and role without migrating any earlier scores", () => {
  const keys = new Set();
  for (const map of Object.values(MAPS))
    for (const side of [1, -1]) {
      const key = recordKey(raid(6, side, map, true));
      assert.equal(key, "frontline.record.v2.lastlight." + side + "." + map.id);
      keys.add(key);
    }
  assert.equal(keys.size, Object.keys(MAPS).length * 2);
  assert.equal(recordKey(raid()), "frontline.record.v2.blackout.1");
  assert.equal(recordKey(raid(32, -1)), "frontline.record.v2.blackout.-1.v32");
  assert.equal(recordKey(newRound("conquest")), "frontline.record.v2");
  assert.equal(
    recordKey(newRound("breakthrough", 1, 16)),
    "frontline.record.v2.breakthrough.1.v16",
  );
});

test("seeking a second before restoration reads two seconds of work even between samples", () => {
  const g = raid(6, -1, MAPS.shipbreak, true);
  const tape = beginTrace(g);
  playerAt(g, g.world.points[2]);
  for (let i = 0; i < 360; i++) {
    g.time += 1 / 120;
    const result = tickRound(g, 1 / 120);
    if (result) {
      g.outcome = result;
      tape.finish(g);
    } else {
      if (i === 5) tape.mark(g.time, "smoke", g.player);
      tape.sample(g);
    }
  }
  assert.equal(tape.repairs.length, 1);
  assert.equal(tape.repairs[0].work, 1);
  const panel = readTrace(tape, tape.duration - 1).frame.flags[0];
  assert.ok(Math.abs(panel.work - 2 / 3) < 1e-8);
  assert.ok(Math.abs(panel.left - 16) < 1e-8);
  assert.equal(tape.frames.at(-1).flags[0].state, "online");
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  MODES,
  newRound,
  casualty,
  setupPoints,
  tickRound,
  scorePlate,
  home,
  FRONT_BONUS,
  activePoint,
  carries,
  dropSignal,
} from "../src/modes.js";
import {
  assignGoal,
  frontAnchor,
  chooseSpawn,
  rallyTarget,
} from "../src/tactics.js";
import { POINTS } from "../src/config.js";
import { box, createNav, circleFree, rng } from "../src/core.js";

function match(mode, attack = 1) {
  const world = {
    points: POINTS.map((q) => ({ ...q })),
    obstacles: [],
    fleet: [{ x: 10, z: 61, altitude: 0 }],
  };
  const g = {
    ...newRound(mode, attack),
    time: 0,
    world,
    bots: [],
    player: { x: 0, z: 64, dead: false, y: 0 },
  };
  setupPoints(g, world.points);
  return g;
}
const bot = (team, at, id = team === 1 ? 0 : 6) => ({
  x: at.x,
  z: at.z,
  y: 0,
  team,
  id,
  alive: true,
});
test("restarting creates a clean round for each operation", () => {
  for (const id of Object.keys(MODES)) {
    const a = match(id);
    a.stats.kills = 11;
    a.tickets.blue = 12;
    const b = match(id);
    assert.equal(b.stats.kills, 0);
    assert.equal(b.tickets.blue, id === "conquest" ? 180 : 0);
    assert.equal(
      b.world.points.filter((q) => activePoint(b, q)).length,
      id === "conquest" ? 3 : id === "breakthrough" ? 1 : 0,
    );
  }
});
test("legacy capture scoring, death costs and practice immunity", () => {
  const g = match("conquest");
  casualty(g, 1, true);
  casualty(g, -1);
  assert.deepEqual(g.tickets, { blue: 177, red: 179 });
  Object.assign(g.player, { x: -34, z: 17 });
  assert.equal(tickRound(g, 10).type, "capture");
  assert.equal(g.stats.captures, 1);
  assert.equal(g.stats.score, 250);
  const practice = match("training");
  assert.equal(tickRound(practice, 4000), null);
  assert.equal(practice.remaining, 0);
});
test("only the active sector can advance; completion moves both spawn areas", () => {
  for (const direction of [1, -1]) {
    const g = match("breakthrough", direction),
      [a, b, c] = g.world.points;
    const start = frontAnchor(g, direction);
    g.bots.push(bot(direction, c));
    tickRound(g, 12);
    assert.equal(c.owner, -direction);
    g.bots[0] = bot(direction, a);
    g.bots.push(bot(-direction, a));
    tickRound(g, 5);
    assert.equal(a.pressure, 0);
    g.bots.pop();
    const left = g.remaining;
    assert.equal(tickRound(g, 11).type, "advance");
    assert.equal(g.remaining, left - 11 + FRONT_BONUS);
    assert.notDeepEqual(frontAnchor(g, direction), start);
    assert.equal(a.owner, direction);
    g.bots[0] = bot(direction, b);
    tickRound(g, 12);
    g.bots[0] = bot(direction, c);
    assert.equal(tickRound(g, 12).winner, direction);
    assert.equal(g.stage, 3);
  }
});
test("breach overtime requires presence; permits recovery and expires after 4s", () => {
  const g = match("breakthrough");
  g.remaining = 1;
  g.bots = [bot(1, g.world.points[0])];
  assert.equal(tickRound(g, 1).type, "overtime");
  g.bots[0].alive = false;
  assert.equal(tickRound(g, 3), null);
  g.bots[0].alive = true;
  tickRound(g, 1);
  assert.equal(g.grace, 4);
  g.bots[0].alive = false;
  assert.equal(tickRound(g, 4).winner, -1);
  const idle = match("breakthrough", -1);
  assert.equal(tickRound(idle, 140).winner, 1);
});
test("skirmish scores one for a down, with a bounded golden point", () => {
  const g = match("skirmish");
  casualty(g, 1, true);
  casualty(g, -1);
  assert.deepEqual(g.tickets, { blue: 1, red: 1 });
  assert.equal(tickRound(g, 300).type, "overtime");
  casualty(g, -1);
  assert.equal(tickRound(g, 0.1).winner, 1);
  const draw = match("skirmish");
  tickRound(draw, 300);
  assert.equal(tickRound(draw, 45).winner, 0);
  const win = match("skirmish");
  win.tickets.red = 36;
  assert.equal(tickRound(win, 0.1).winner, -1);
});
test("beacon is picked up on foot, cannot pass through cover, drops and resets", () => {
  const g = match("signal"),
    p = g.player;
  p.z = 0;
  p.vehicle = true;
  tickRound(g, 1);
  assert.equal(g.signal.carrier, null);
  p.vehicle = false;
  tickRound(g, 1, () => false);
  assert.equal(g.signal.carrier, null);
  assert.equal(tickRound(g, 0.1).type, "pickup");
  assert.ok(carries(g, p));
  p.z = 20;
  p.dead = true;
  assert.equal(tickRound(g, 0.1).type, "drop");
  assert.equal(g.signal.z, 20);
  assert.equal(dropSignal(g, p), false);
  tickRound(g, 0.65);
  assert.equal(tickRound(g, 18).type, "return");
  assert.equal(g.signal.z, 0);
});
test("the courier completes continuous uploads and ends on three", () => {
  const g = match("signal"),
    p = g.player;
  for (let i = 1; i <= 3; i++) {
    p.z = 0;
    tickRound(g, 0.1);
    Object.assign(p, home(1));
    tickRound(g, 1);
    p.z = 30;
    tickRound(g, 1);
    assert.equal(g.signal.uplink, 0);
    Object.assign(p, home(1));
    const r = tickRound(g, 1.5);
    assert.equal(g.tickets.blue, i);
    if (i === 3) assert.equal(r.winner, 1);
    else {
      assert.equal(r.type, "delivery");
      tickRound(g, 5);
    }
  }
  assert.equal(g.stats.deliveries, 3);
  assert.equal(g.stats.score, 1350);
});
test("orders direct two allies, but never override a courier", () => {
  const g = match("signal");
  const unit = bot(1, g.signal);
  g.bots = [unit];
  g.order = { x: 40, z: 33, until: 22 };
  assert.equal(assignGoal(g, unit).z, 33);
  tickRound(g, 0.01);
  assert.equal(assignGoal(g, unit).z, 46);
  const marker = rallyTarget(g, g.player, { x: 0, y: 0, z: -1 }, 22);
  assert.equal(marker.z, 43);
});
test("late signal delivery can level the match, not steal an instant win", () => {
  const g = match("signal");
  g.tickets.red = 1;
  g.player.z = 0;
  tickRound(g, 0.1);
  assert.equal(tickRound(g, 361).type, "overtime");
  g.player.z = 46;
  assert.equal(tickRound(g, 1.5).type, "delivery");
  assert.equal(g.tickets.blue, 1);
  tickRound(g, 5);
  g.player.z = 0;
  tickRound(g, 0.1);
  g.player.z = 46;
  assert.equal(tickRound(g, 1.5).winner, 1);
});
test("range time trial scores chains, caps bonuses and finishes", () => {
  const g = match("challenge");
  assert.equal(scorePlate(g.stats, false), 100);
  assert.equal(scorePlate(g.stats, true), 160);
  for (let i = 0; i < 19; i++) scorePlate(g.stats, false);
  assert.equal(scorePlate(g.stats, true), 250);
  assert.equal(g.stats.bestStreak, 22);
  assert.equal(tickRound(g, 59.9), null);
  assert.ok(tickRound(g, 0.11).reason);
});
test("deployment checks physical clearance and declines an overrun point", () => {
  const g = match("conquest"),
    q = g.world.points[0];
  g.world.obstacles = [box(-34, 18, 8, 3, 8)];
  const nav = createNav(g.world.obstacles, 80);
  const pick = () => chooseSpawn(g, nav, 1, 0, false, q, rng(33));
  const at = pick();
  assert.ok(at);
  assert.ok(circleFree(at.x, at.z, 0.8, g.world.obstacles));
  g.bots = [bot(-1, q)];
  assert.equal(pick(), null);
});

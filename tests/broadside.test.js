import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  createNav,
  circleFree,
  indexWalls,
  surfaceHeight,
} from "../src/core.js";
import {
  BERTHS,
  berthShips,
  reserveShips,
  salvoPoint,
} from "../src/flotilla.js";
import { newRound, carries, tickRound } from "../src/modes.js";
import { sightProbe } from "../src/hit-volume.js";
import { AID_SECONDS, aided, callForAid, tendPlayer } from "../src/rescue.js";
import {
  dropLink,
  linkSite,
  blastLinks,
  damageLink,
  RIG_TIME,
  LINK_TIME,
  LINK_HP,
  FLIGHT_TIME,
  RECOVERY,
} from "../src/broadside.js";
import {
  prepareLinks,
  planRunners,
  broadsideGoal,
  linkThreat,
  lanePressure,
  navalPatrol,
} from "../src/broadside-tactics.js";

function round(n = 6) {
  const walls = [];
  const g = {
    ...newRound("broadside", 1, n),
    time: 0,
    smoke: [],
    bots: [],
    world: { obstacles: walls, colliders: walls, points: [] },
    player: { x: 0, z: 0, y: 0, grounded: true, dead: false },
  };
  function tick(dt = 1 / 120, can) {
    g.time += dt;
    return tickRound(g, dt, can);
  }
  function arm() {
    tick();
    g.player.z = -g.broadside.line;
    g.player.using = "M";
    for (let i = 0; i < 168; i++) tick();
    assert.equal(q.phase, "link");
  }
  const q = g.broadside.lanes.find((x) => x.lane === 0);
  return { g, q, p: g.player, tick, arm };
}

test("the medic can rescue a downed runner without picking up the dropped transmitter", () => {
  const { g, q, p, tick } = round();
  tick();
  assert.equal(q.carrier, p);
  p.dead = true;
  const ally = { x: 1, y: 0, z: 0, team: 1, alive: true };
  g.bots.push(ally);
  callForAid(g, true);
  assert.equal(p.medic, ally);
  tick();
  tick(0.6);
  assert.equal(q.phase, "case");
  assert.equal(q.carrier, null);
  tendPlayer(g, [], AID_SECONDS);
  assert.ok(aided(p));
  assert.equal(q.carrier, null);
});

test("each scale has a physical pickup; passengers, aircraft and blocked reaches cannot collect", () => {
  for (const [size, count, goal] of [
    [6, 1, 3],
    [16, 3, 5],
    [32, 3, 6],
  ]) {
    const { g, q, p, tick } = round(size);
    assert.equal(g.broadside.lanes.length, count);
    assert.equal(g.goal, goal);
    p.vehicle = true;
    tick();
    p.vehicle = false;
    p.para = true;
    tick();
    p.para = false;
    tick(0.1, () => false);
    assert.equal(q.carrier, null);
    tick();
    assert.ok(carries(g, p));
    p.x = 4;
    p.z = -6;
    tick();
    assert.equal(q.x, 4);
    assert.equal(q.z, -6);
    assert.equal(g.stats.pickups, 1);
  }
});

test("released hold, movement, overhead shelter and fresh damage cancel the transmitter, never the carrier", () => {
  const { g, q, p, tick } = round();
  tick();
  p.using = "M";
  p.z = -13;
  tick(2);
  assert.equal(q.work, 0);
  p.z = -16;
  g.world.obstacles.push(box(0, -16, 8, 0.25, 8, 5));
  assert.equal(linkSite(g, q, p), false);
  tick(2);
  assert.equal(q.work, 0);
  g.world.obstacles.length = 0;
  for (const action of [
    "reloadTime",
    "switchTime",
    "meleeTime",
    "grenadeTime",
    "fieldTime",
  ]) {
    p[action] = 0.3;
    tick(0.1);
    assert.equal(q.work, 0, action);
    p[action] = 0;
  }
  tick(0.7);
  assert.equal(q.work, 0.5);
  p.using = null;
  tick();
  assert.equal(q.work, 0);
  p.using = "M";
  tick(1);
  p.x = 1;
  tick();
  assert.equal(q.work, 0);
  tick(1);
  p.lastDamage = g.time;
  tick();
  assert.equal(p.operating, false);
  assert.equal(q.work, 0);
  tick(RIG_TIME);
  assert.equal(q.phase, "link");
  assert.equal(q.x, 1);
  assert.ok(q.z < -16 && q.z > -17.25);
  assert.equal(p.using, null);
  assert.ok(!carries(g, p));
});

test("a downed runner leaves an interceptible case, then an unclaimed case returns", () => {
  const { g, q, p, tick } = round();
  tick();
  p.z = -9;
  p.dead = true;
  tick();
  assert.equal(q.z, -9);
  const bot = { id: 2, team: -1, alive: true, x: 1, y: 0, z: -9 };
  g.bots.push(bot);
  tick(0.56);
  assert.equal(q.carrier, null);
  tick();
  assert.equal(q.side, -1);
  assert.equal(q.carrier, bot);
  bot.alive = false;
  tick();
  tick(RECOVERY);
  assert.equal(q.dropped, 0);
  assert.equal(q.z, 0);
  assert.equal(q.side, 0);
  assert.ok(!bot.operating);
});

test("the same finite ray as the weapon hits a link only before opaque cover; blast shelter and friendly immunity apply", () => {
  const { g, p, q, tick, arm } = round();
  arm();
  const origin = { x: 0, y: 2.2, z: 0 };
  const fire = () => sightProbe(g, origin, { x: 0, y: 0, z: -1 }, 25, p);
  assert.equal(fire().env.collider.uplink, "M");
  assert.equal(damageLink(g, q, LINK_HP, 1, p), 0);
  g.world.obstacles.push(box(0, -10, 8, 4, 1));
  assert.equal(fire().env.collider.uplink, undefined);
  assert.equal(blastLinks(g, origin, 25, 2000, -1, null), 0);
  g.world.obstacles.length = 0;
  assert.equal(damageLink(g, q, 65, -1, null), 65);
  assert.equal(blastLinks(g, origin, 25, 2000, -1, null), LINK_HP - 65);
  assert.equal(fire().env, null);
  tick(LINK_TIME + 1);
  assert.equal(q.phase, "case");
  assert.equal(g.tickets.blue, 0);
  assert.deepEqual(
    g.broadside.events.map((e) => e.kind),
    ["take", "arm", "cut"],
  );
});

test("a missile earns the point on impact; a soldier can survive an entire objective cycle in place", () => {
  const { g, q, p, tick, arm } = round();
  arm();
  tick(LINK_TIME);
  assert.equal(q.phase, "flight");
  assert.equal(g.stats.deliveries, 1);
  assert.equal(g.tickets.blue, 0);
  assert.equal(damageLink(g, q, 1000, -1, null), 0);
  tick(FLIGHT_TIME);
  assert.equal(g.tickets.blue, 1);
  assert.equal(g.stats.score, 500);
  assert.equal(g.broadside.hits.blue.length, 1);
  assert.equal(p.z, -g.broadside.line);
  tick(6.1);
  assert.equal(q.phase, "case");
  assert.equal(p.z, -g.broadside.line);
});

test("opposite final salvos both resolve, including the last round after a lethal hit", () => {
  const { g, tick } = round(32);
  const [a, , b] = g.broadside.lanes;
  g.tickets.blue = g.tickets.red = g.goal - 1;
  Object.assign(a, { side: 1, phase: "flight", left: 1 });
  Object.assign(b, { side: -1, phase: "flight", left: 2 });
  assert.equal(tick(1).type, "overtime");
  assert.equal(tick(1).winner, 0);
  assert.equal(g.tickets.blue, g.goal);
  assert.equal(g.tickets.red, g.goal);
});

test("the clock permits a live answer but no infinite overtime or new post-buzzer pickup", () => {
  const { g, tick, arm, q, p } = round();
  arm();
  g.tickets.red = 1;
  g.remaining = 0.5;
  assert.equal(tick(0.6).type, "overtime");
  assert.ok(g.broadside.closing);
  tick(LINK_TIME);
  assert.equal(tick(FLIGHT_TIME).winner, 0);
  assert.equal(q.carrier, null);
  assert.ok(!p.operating);
  const tied = round();
  tied.p.x = 10;
  tied.g.remaining = 0;
  assert.equal(tied.tick().type, "overtime");
  assert.equal(tied.tick(41).winner, 0);
});

test("one runner per side takes the direct route, another covers; hostile shooters need a clear view", () => {
  const { g, q, p, tick, arm } = round();
  const nav = createNav([], 80);
  prepareLinks(g, nav);
  const bots = [0, 1].map((id) => ({
    id,
    role: id,
    gun: { id: "ar" },
    team: -1,
    x: id + 3,
    y: 0,
    z: -18,
    alive: true,
  }));
  g.bots.push(...bots);
  planRunners(g);
  assert.equal(broadsideGoal(g, bots[0]).stop, 0.6);
  assert.notEqual(broadsideGoal(g, bots[1]).stop, 0.6);
  arm();
  p.x = 7;
  const from = { x: 0, y: 1.5, z: -21 };
  assert.equal(linkThreat(g, bots[0], from), null);
  tick(2);
  assert.equal(linkThreat(g, bots[0], from).z, q.z);
  g.world.obstacles.push(box(0, -17, 9, 5, 1));
  assert.equal(linkThreat(g, bots[0], from), null);
});

test("dormant berths leave water open; active hulls leave the Marlin track and airfields intact", () => {
  const walls = [];
  const world = { moorings: reserveShips(walls) };
  indexWalls(walls);
  for (const { team, x, z } of BERTHS) {
    assert.ok(surfaceHeight(x, z) < -1.8);
    assert.ok(circleFree(x, z, 1, walls));
    const a = salvoPoint(team, 0, 0),
      b = salvoPoint(team, 0, 1);
    assert.equal(a.x, x);
    assert.equal(b.x, -x);
    assert.ok(salvoPoint(team, 0, 0.5).y > 40);
  }
  berthShips(world, true);
  for (const { x, z } of BERTHS) {
    assert.ok(!circleFree(x, z, 1, walls));
    for (let i = -40; i <= 40; i++)
      assert.ok(circleFree(Math.sign(x) * 134, z + i, 2.8, walls));
  }
  berthShips(world, false);
  assert.ok(walls.every((w) => w.disabled));
});

test("reserve flights react to a breached flank, rotate and forget stale alerts", () => {
  const { g } = round(32);
  const [west, mid, east] = g.broadside.lanes;
  const air = { x: 0, z: 10, team: 1 };
  assert.equal(navalPatrol(g, air, null), mid);
  g.broadside.hits.red.push({ time: 0, lane: west.lane });
  assert.equal(navalPatrol(g, air, mid), west);
  assert.ok(lanePressure(g, west, 1) > 1 && lanePressure(g, west, -1) < 0);
  assert.equal(lanePressure(g, east, 1), 0);
  const early = lanePressure(g, west, 1);
  g.time = 39;
  assert.equal(lanePressure(g, west, 1), early * 0.5);
  assert.equal(navalPatrol(g, air, west), mid);
  Object.assign(east, { phase: "link", side: -1 });
  assert.equal(navalPatrol(g, air, west), east);
  g.time = 80;
  assert.equal(lanePressure(g, west, 1), 0);
  assert.equal(navalPatrol(g, { ...air, team: -1 }, null), mid);
});

test("a dropped case lands beside a fallen runner, never behind an intervening wall", () => {
  for (const count of [0, 1, 2]) {
    const { g, q } = round();
    g.world.limit = 83;
    for (const d of [1, -1].slice(0, count))
      g.world.obstacles.push(box(d * 0.42, 0, 0.1, 3, 2));
    q.side = -1;
    q.carrier = {
      alive: false,
      x: 0,
      y: 0,
      z: 0,
      team: -1,
      downAxis: 0,
      yaw: 0,
    };
    dropLink(g, q);
    assert.equal(q.phase, "case");
    assert.equal(q.x, [1.06, -1.06, 0][count]);
    assert.equal(q.x, g.broadside.events.at(-1).x);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { newRound } from "../src/modes.js";
import { GEAR, RIFT } from "../src/config.js";
import { box } from "../src/core.js";
import {
  dispatch,
  radioPlan,
  radioStep,
  DISPATCH_GAP,
  RADIO,
} from "../src/radio-support.js";
import { smokeStep, screened } from "../src/smoke.js";

const here = { x: 0, z: 0 },
  site = { x: 0, z: -7 };
function match(mode = "conquest") {
  const ally = {
    x: 2,
    z: -7,
    y: 0,
    team: 1,
    alive: true,
    health: 64,
    lastDamage: 0,
    mag: 8,
  };
  const vehicle = {
    x: -2,
    z: -6,
    y: 0,
    team: 1,
    enabled: true,
    health: 130,
    lastDamage: 0,
    chassis: { roof: 3, health: 180 },
  };
  const player = {
    ...here,
    y: 0,
    eye: 1.68,
    yaw: 0,
    health: 67,
    smokes: 0,
    grenades: 1,
    lastDamage: 0,
    inventory: GEAR.map(() => ({ reserve: 0 })),
  };
  return {
    ...newRound(mode),
    world: {
      limit: 320,
      colliders: [],
      fleet: [vehicle, { ...vehicle, team: -1 }],
    },
    time: 1,
    player,
    smoke: [],
    bots: [ally, { ...ally, team: -1 }],
  };
}
function tick(g, seconds, impact) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 120); i++) {
    g.time += 1 / 120;
    smokeStep(g);
    const e = radioStep(g, 1 / 120, impact);
    if (e) events.push(e);
  }
  return events;
}
test("range and trial have no radio; a failed or invalid request spends nothing", () => {
  for (const mode of ["training", "challenge"]) {
    const g = match(mode);
    assert.equal(g.radio, null);
    assert.equal(dispatch(g, "screen", here), null);
  }
  const g = match();
  assert.ok(dispatch(g, "supply", { x: 244, z: -44 }).reason);
  g.world.colliders = [box(0, 0, 56, 2, 36, 5)];
  for (const kind of Object.keys(RADIO))
    assert.ok(dispatch(g, kind, here).reason);
  assert.equal(g.radio.charge, 100);
  assert.equal(g.radio.ready, 0);
  assert.equal(g.stats.requests, 0);
});
test("only a live friendly relay can extend the coverage area; confirm rechecks it and the nearest open sky", () => {
  const g = match();
  const far = { x: 214, z: -111 };
  Object.assign(g.bots[1], far);
  assert.ok(radioPlan(g, "supply", far).reason);
  Object.assign(g.bots[0], far);
  assert.equal(radioPlan(g, "supply", far).reason, "");
  g.bots[0].alive = false;
  assert.ok(dispatch(g, "supply", far).reason);
  g.world.colliders = [box(0, -7, 1, 2, 1)];
  const plan = dispatch(g, "supply", site);
  assert.ok(plan.sites.length === 1 && !plan.reason);
  assert.ok(Math.hypot(plan.x - site.x, plan.z - site.z) >= 2);
});
test("supplies arrive on the match clock, restore only nearby allies and top off ordnance once per flight", () => {
  const g = match("breakthrough"),
    p = g.player;
  dispatch(g, "supply", site);
  assert.equal(g.radio.charge, 40);
  assert.ok(dispatch(g, "screen", site).reason);
  assert.deepEqual(tick(g, 4.9), []);
  assert.equal(p.grenades, 1);
  assert.deepEqual(tick(g, 0.2), ["arrive"]);
  assert.equal(p.inventory[0].reserve, GEAR[0].mag);
  assert.deepEqual([p.grenades, p.smokes, p.health], [2, 2, 80]);
  assert.equal(g.bots[0].health, 77);
  assert.equal(g.bots[1].health, 64);
  assert.equal(g.world.fleet[0].health, 154);
  assert.equal(g.world.fleet[1].health, 130);
  p.grenades = 0;
  p.smokes = 1;
  tick(g, 2.1);
  assert.deepEqual([p.grenades, p.smokes], [0, 1]);
  assert.equal(g.stats.score, 0);
  assert.equal(g.stats.serviced, 4);
  tick(g, DISPATCH_GAP);
  assert.equal(g.radio.flight, null);
  assert.equal(g.stats.requests, 1);
  assert.ok(dispatch(g, "screen", site).reason);
});
test("one supply flight carries a single full RIFT reserve even across reloads", () => {
  const g = match(),
    r = g.player.inventory[RIFT];
  dispatch(g, "supply", site);
  tick(g, 5.1);
  assert.equal(r.reserve, 1);
  for (let i = 1; i < 6; i++) {
    r.reserve = 0;
    tick(g, 2);
    assert.equal(r.reserve, i < GEAR[RIFT].reserve ? 1 : 0);
  }
  assert.equal(g.radio.flight.rifts, 3);
  assert.equal(g.player.inventory[0].reserve, GEAR[0].reserve);
});
test("a wall, altitude, recent damage or being dead prevents aid; servicing does not feed the next call", () => {
  const g = match();
  const { player: p, bots, world } = g;
  dispatch(g, "supply", site);
  world.colliders.push(box(0, -3, 12, 5, 0.6));
  world.fleet[0].altitude = 8;
  bots[0].lastDamage = 5;
  tick(g, 5.1);
  assert.equal(p.health, 67);
  assert.equal(p.grenades, 1);
  assert.equal(world.fleet[0].health, 130);
  assert.equal(bots[0].health, 64);
  p.dead = true;
  world.colliders = [];
  const charge = g.radio.charge;
  tick(g, 2.2);
  assert.equal(g.radio.charge, charge);
  assert.equal(p.health, 67);
  assert.equal(p.inventory[0].reserve, 0);
  assert.equal(bots[0].health, 77);
});
test("a transverse screen has a real approach, skips roofs and blocks both sides without touching personal smoke", () => {
  const g = match();
  const at = { x: 0, z: -36 };
  g.world.colliders = [box(-14, -36, 4, 2, 4, 3)];
  const plan = dispatch(g, "screen", at);
  assert.equal(plan.sites.length, 4);
  assert.ok(plan.sites.every((q) => q.z === at.z && q.x > -10));
  assert.deepEqual(tick(g, 2.9), []);
  assert.equal(g.smoke.length, 0);
  assert.deepEqual(tick(g, 0.2), ["arrive"]);
  assert.equal(g.smoke.length, 1);
  tick(g, 2);
  assert.equal(g.radio.flight, null);
  assert.equal(g.smoke.length, 4);
  assert.equal(g.player.smokes, 0);
  const a = { x: 1, z: 0, y: 1.56 },
    b = { x: 1, z: -64, y: 1.56 };
  assert.ok(screened(g, a, b) && screened(g, b, a));
  tick(g, 15);
  assert.equal(g.smoke.length, 0);
});
test("a rotated breach pass spends once and suppresses exposed enemies as pods arrive in sequence", () => {
  const g = match("breakthrough"),
    [ally, enemy] = g.bots,
    impacts = [];
  const record = (q) => {
    impacts.push(q.z);
    return q.z === site.z ? 1 : 0;
  };
  Object.assign(enemy, { underFire: 0, burstPause: 0 });
  const across = radioPlan(g, "breach", site);
  assert.equal(across.reason, "");
  assert.deepEqual(
    across.sites.map((q) => q.x),
    [-16, -8, 0, 8, 16],
  );
  g.radio.along = true;
  const pass = dispatch(g, "breach", site);
  assert.equal(pass.reason, "");
  assert.equal(g.radio.charge, 0);
  assert.equal(g.stats.requests, 1);
  assert.deepEqual(tick(g, 5.95, record), []);
  assert.deepEqual(impacts, []);
  assert.deepEqual(tick(g, 0.1, record), []);
  assert.deepEqual(impacts, [9]);
  assert.equal(enemy.underFire, 0);
  assert.deepEqual(tick(g, 0.6, record), ["breached"]);
  assert.deepEqual(impacts, [9, 1, -7, -15, -23]);
  assert.equal(g.radio.flight.cleared, 1);
  assert.equal(enemy.pressure, 1);
  assert.equal(enemy.burstPause, 2.5);
  assert.equal(ally.pressure, undefined);
  assert.deepEqual([ally.health, enemy.health, g.player.health], [64, 64, 67]);
  assert.deepEqual(tick(g, 5.4, record), []);
  assert.equal(g.radio.flight, null);
  assert.equal(impacts.length, 5);
});
test("score, assists and objective work are credited only once and carry between lives", () => {
  const g = match();
  dispatch(g, "screen", site);
  g.stats.score = 240;
  g.stats.assists = 1;
  g.stats.objectiveTime = 19;
  g.player.dead = true;
  tick(g, 0.5);
  const charged = g.radio.charge;
  assert.ok(charged > 64 && charged < 67);
  tick(g, 1);
  assert.equal(g.radio.charge, charged);
  g.player.dead = false;
  g.stats.revives = 4;
  tick(g, 1);
  assert.equal(g.radio.charge, 100);
  assert.ok(dispatch(g, "supply", site).reason);
  tick(g, DISPATCH_GAP);
  assert.equal(dispatch(g, "supply", site).reason, "");
  assert.equal(g.stats.requests, 2);
});

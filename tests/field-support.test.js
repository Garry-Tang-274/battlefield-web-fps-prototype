import test from "node:test";
import assert from "node:assert/strict";
import { casualty, newRound } from "../src/modes.js";
import {
  KITS,
  medicalBoost,
  placeStation,
  fieldStep,
} from "../src/field-kit.js";
import { aidState, tendAlly } from "../src/rescue.js";
import { GEAR, RIFT, WEAPONS } from "../src/config.js";
import { claimCrate, crateOffer } from "../src/resupply.js";
import { box } from "../src/core.js";
import {
  elimination,
  alliedCredit,
  endLife,
  CHAIN_SECONDS,
} from "../src/commendations.js";
import { highlights } from "../src/match-ui.js";

function mission(kit = "medic") {
  const g = {
    ...newRound("escort", 1, 16),
    time: 4,
    world: { limit: 320, fleet: [], points: [], obstacles: [] },
    bots: [],
    player: {
      ...aidState(),
      health: 75,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      grounded: true,
      lastDamage: 0,
      eye: 1.7,
      dead: false,
      inventory: GEAR.map((w) => ({ mag: w.mag, reserve: w.reserve })),
    },
  };
  g.field.kit = kit;
  return g;
}
const infantry = (team = 1, id = 1, x = -3) => ({
  id,
  team,
  alive: true,
  health: 35,
  x,
  y: 0,
  z: 0,
  mag: 10,
  lastDamage: -10,
  name: "ECHO-" + id,
});
const ride = (team = 1) => ({
  enabled: true,
  team,
  ai: team === -1,
  altitude: 0,
  health: 120,
  lastDamage: -5,
  x: 3,
  y: 0,
  z: 0,
  chassis: { health: 190, roof: 2.1 },
});
const pulse = (g) => {
  g.time = g.field.station.next;
  return fieldStep(g, GEAR);
};

test("deployment requires free dry ground; a role change or a new life cannot bypass its clock", () => {
  const g = mission("recon"),
    p = g.player;
  p.x = 134;
  p.z = 50;
  assert.equal(placeStation(g), "ground");
  p.x = p.z = 0;
  g.world.obstacles = [box(0, -0.5, 4, 1, 1)];
  assert.equal(placeStation(g), "ground");
  g.world.obstacles = [];
  for (const state of [
    "dive",
    "vault",
    "slide",
    "vehicle",
    "para",
    "dead",
    "rescuing",
    "reloadTime",
    "meleeTime",
  ]) {
    p[state] = 1;
    assert.equal(placeStation(g), "busy", state);
    p[state] = 0;
  }
  assert.equal(g.stats.deployments, 0);
  assert.equal(placeStation(g), "deployed");
  const expiry = g.field.station.end,
    ready = g.field.ready;
  assert.equal(ready - g.time, KITS.recon.cooldown);
  g.field.kit = "medic";
  p.fieldTime = 0;
  assert.equal(g.field.station.id, "recon");
  g.time = expiry;
  fieldStep(g, GEAR);
  assert.equal(g.field.station, null);
  assert.equal(placeStation(g), "charging");
  g.time = ready;
  assert.equal(placeStation(g), "deployed");
  assert.equal(g.field.station.id, "medic");
  assert.equal(g.stats.deployments, 2);
  const trial = mission();
  trial.mode = "challenge";
  assert.equal(placeStation(trial), "busy");
});

test("medical station only heals in sight after a damage grace period; own health never grants points", () => {
  const g = mission(),
    p = g.player;
  const ally = infantry(),
    enemy = infantry(-1),
    hidden = infantry(1, 2, 5),
    down = infantry(1, 3, -4);
  g.bots.push(ally, enemy, hidden, down);
  down.alive = false;
  g.world.obstacles.push(box(2, 0, 0.45, 3, 7));
  p.lastDamage = g.time;
  assert.equal(placeStation(g), "deployed");
  assert.equal(medicalBoost(g), true);
  assert.equal(pulse(g).count, 1);
  assert.equal(p.health, 75);
  assert.equal(ally.health, 47);
  assert.equal(enemy.health, 35);
  assert.equal(hidden.health, 35);
  assert.equal(down.health, 35);
  for (let i = 0; i < 6; i++) pulse(g);
  assert.equal(p.health, 100);
  assert.equal(ally.health, 100);
  assert.equal(g.stats.healed, 90);
  assert.equal(g.stats.score, 10);
  assert.equal(g.stats.support, 10);
  p.x = 4;
  assert.equal(medicalBoost(g), false);
});

test("the medic's faster rescue requires continuous help near the live station", () => {
  const g = mission(),
    p = g.player;
  Object.assign(g, newRound("conquest", 1, 16));
  casualty(g, 1);
  casualty(g, 1);
  placeStation(g);
  g.time += 1;
  p.fieldTime = 0;
  const down = {
    ...infantry(1, 1, -1.4),
    alive: false,
    respawn: 4,
    fallTime: 1.5,
  };
  g.bots.push(down);
  p.rescuing = down;
  assert.equal(tendAlly(g, [], true, 0.8), null);
  assert.equal(tendAlly(g, [], false, 0.1), null);
  assert.equal(p.aid, 0);
  assert.equal(g.tickets.blue, g.bank - 2);
  p.rescuing = down;
  assert.equal(tendAlly(g, [], true, 1.01), down);
  assert.equal(g.stats.revives, 1);
  assert.equal(g.stats.score, 120);
  assert.equal(down.health, 64);
  assert.equal(tendAlly(g, [], true, 2), null);
  assert.equal(g.tickets.blue, g.bank - 1);
});

test("tech repairs only friendly live hulls on the ground, and replenishes without overfilling or cancelling a reload", () => {
  const g = mission("tech"),
    p = g.player;
  const friend = ride(),
    enemy = ride(-1),
    flying = { ...ride(), altitude: 12 },
    wreck = { ...ride(), destroyed: true };
  g.world.fleet.push(friend, enemy, flying, wreck);
  const b = infantry();
  b.reloadTime = 1;
  g.bots.push(b);
  p.inventory[0].mag = 3;
  p.inventory[0].reserve -= 4;
  p.inventory.at(-1).reserve = 0;
  placeStation(g);
  assert.equal(pulse(g).count, 2);
  assert.equal(friend.health, 158);
  assert.deepEqual(
    [enemy.health, flying.health, wreck.health],
    [120, 120, 120],
  );
  assert.equal(b.mag, 10);
  assert.equal(p.inventory[0].mag, 3);
  assert.equal(p.inventory[0].reserve, GEAR[0].reserve);
  assert.equal(p.inventory.at(-1).reserve, 1);
  b.reloadTime = 0;
  pulse(g);
  assert.equal(b.mag, 24);
  assert.equal(friend.health, 190);
  assert.equal(g.stats.repaired, 70);
  assert.equal(g.stats.score, 10);
  assert.equal(p.health, 75);
});

test("green crates won't allow repeated full heals or waste a charge at full stock", () => {
  const g = mission(),
    p = g.player;
  Object.assign(p, {
    health: 100,
    grenades: 2,
    smokes: 2,
    crateReady: 0,
    resupplyAt: 45,
  });
  assert.equal(claimCrate(g), null);
  assert.equal(p.crateReady, 0);
  p.health = 30;
  p.lastDamage = g.time;
  assert.equal(crateOffer(g).key, "2 s");
  assert.equal(claimCrate(g), null);
  assert.equal(p.crateReady, 0);
  p.inventory[RIFT].reserve = 0;
  p.inventory[0].mag = 1;
  p.smokes = 0;
  assert.match(claimCrate(g), /AMMO ONLY/);
  assert.equal(p.health, 30);
  assert.equal(p.inventory[0].mag, 1);
  assert.equal(p.inventory[RIFT].reserve, GEAR[RIFT].reserve);
  assert.equal(p.smokes, 2);
  assert.equal(p.resupplyAt, 45);
  assert.equal(crateOffer(g).key, "12 s");
  g.time += 11.9;
  assert.equal(claimCrate(g), null);
  assert.equal(p.health, 30);
  g.time += 0.1;
  assert.equal(crateOffer(g).key, "E");
  assert.match(claimCrate(g), /HEAL/);
  assert.equal(p.health, 100);
  p.health = 12;
  assert.equal(claimCrate(g), null);
  p.lastDamage = g.time;
  p.stamina = 0;
  const next = p.crateReady;
  assert.ok(claimCrate(g, true));
  assert.deepEqual(
    [p.health, p.stamina, p.grenades, p.smokes],
    [100, 100, 3, 3],
  );
  assert.equal(p.crateReady, next);
  assert.equal(claimCrate(g, true), null);
  g.time = next;
  p.health = 50;
  assert.ok(claimCrate(g));
  assert.equal(p.grenades, 3);
});
test("healing is available at two seconds, range refills stay free and timed runs stay guns only", () => {
  const g = mission(),
    p = g.player;
  Object.assign(p, {
    grenades: 2,
    smokes: 2,
    lastDamage: g.time,
    crateReady: 0,
  });
  g.time += 2;
  assert.ok(claimCrate(g));
  assert.equal(p.health, 100);
  g.mode = "training";
  for (let i = 0; i < 3; i++) {
    p.grenades = 0;
    assert.ok(claimCrate(g));
    assert.equal(p.grenades, 2);
  }
  g.mode = "challenge";
  p.inventory = WEAPONS.map(() => ({ reserve: 0 }));
  p.grenades = p.smokes = 0;
  assert.ok(claimCrate(g));
  assert.deepEqual([p.grenades, p.smokes], [0, 0]);
});
test("a repair station issues two RIFT rounds, not one on every reload; normal ammo still flows", () => {
  const g = mission("tech"),
    p = g.player,
    r = p.inventory[RIFT];
  placeStation(g);
  pulse(g);
  assert.equal(g.field.station.rifts, undefined);
  r.reserve = 0;
  for (let i = 0; i < 2; i++) {
    pulse(g);
    assert.equal(r.reserve, 1);
    r.reserve = 0;
  }
  p.inventory[0].reserve = 0;
  for (let i = 0; i < 2; i++) pulse(g);
  assert.equal(r.reserve, 0);
  assert.equal(p.inventory[0].reserve, 2 * GEAR[0].mag);
  assert.equal(g.field.station.rifts, 2);
  g.time = g.field.ready;
  p.fieldTime = 0;
  assert.equal(placeStation(g), "deployed");
  pulse(g);
  assert.equal(r.reserve, 1);
});

test("recon publishes expiring snapshots rather than live positions or hidden contacts", () => {
  const g = mission("recon"),
    visible = infantry(-1),
    hidden = infantry(-1, 2, 8);
  g.world.obstacles = [box(2, 0, 0.5, 3, 8)];
  g.bots.push(visible, hidden, infantry(1, 3), infantry(-1, 4, -52));
  placeStation(g);
  assert.equal(pulse(g).count, 1);
  const mark = g.field.pings[0];
  assert.equal(mark.x, -3);
  visible.x = -7;
  assert.equal(mark.x, -3);
  assert.ok(mark.until < g.field.station.next);
  assert.equal(hidden.tagUntil, undefined);
  assert.deepEqual(alliedCredit(g, visible, { team: 1 }).points, 30);
  assert.equal(g.stats.support, 30);
  g.time = mark.until;
  assert.equal(alliedCredit(g, visible, { team: 1 }), null);
  g.time = g.field.station.end;
  fieldStep(g, GEAR);
  assert.equal(g.field.pings.length, 0);
});

test("action and precision awards preserve original scoring and separate the life streak from the timed combo", () => {
  const g = mission(),
    u = infantry(-1, 9, -64);
  g.combat.action = "飞扑 / DIVE";
  g.combat.actionUntil = g.time + 1;
  const a = elimination(g, u, "AR-4", true);
  assert.equal(a.distance, 64);
  assert.match(a.note, /DIVE/);
  assert.equal(a.total, 150);
  g.time += CHAIN_SECONDS;
  const b = elimination(g, u, "VX-9", false);
  assert.match(b.title, /DOUBLE/);
  assert.match(b.note, /SWAP/);
  assert.equal(b.total, 250);
  assert.deepEqual(b.stamps, ["precision", "unit"]);
  g.time += CHAIN_SECONDS + 0.01;
  const c = elimination(g, u, "AR-4", false);
  assert.equal(c.chain, 1);
  assert.equal(c.total, 100);
  assert.equal(g.stats.bestStreak, 3);
  assert.equal(g.stats.bestChain, 2);
  assert.equal(g.stats.headshots, 1);
  assert.equal(g.stats.longest, 64);
  endLife(g, u);
  assert.equal(g.stats.streak, 0);
  assert.match(elimination(g, u, "AR-4", false).note, /PAYBACK/);
  assert.doesNotMatch(elimination(g, u, "AR-4", false).note, /PAYBACK/);
  assert.equal(g.stats.score, 550);
  assert.ok(highlights(g).some(([, label]) => label.includes("CHAIN")));
});

test("assist categories exclude one another; crew kills and posthumous kills never extend the life record", () => {
  const g = mission(),
    tagged = infantry(-1);
  tagged.playerHit = g.time;
  tagged.tagUntil = g.time + 2;
  assert.equal(alliedCredit(g, tagged, { crew: true }).points, 60);
  assert.equal(g.stats.assists, 0);
  assert.equal(alliedCredit(g, tagged, { team: 1 }).points, 40);
  assert.equal(g.stats.assists, 1);
  assert.equal(g.stats.spotAssists, 0);
  assert.equal(g.stats.crewKills, 1);
  assert.equal(alliedCredit(g, infantry(), { team: 1 }), null);
  g.player.dead = true;
  for (let i = 0; i < 3; i++) elimination(g, tagged, "BLAST", false);
  assert.equal(g.stats.streak, 0);
  assert.equal(g.stats.bestChain, 1);
  assert.equal(g.stats.bestStreak, 0);
  assert.equal(g.stats.score, 400);
});

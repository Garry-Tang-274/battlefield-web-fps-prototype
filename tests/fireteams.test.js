import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT, GEAR } from "../src/config.js";
import { box, createNav, damageAtRange, distance } from "../src/core.js";
import { sightProbe } from "../src/hit-volume.js";
import {
  acquire,
  planManeuver,
  sidestep,
  trackContact,
  volley,
} from "../src/awareness.js";
import {
  creditRound,
  infantryKit,
  infantryWeapon,
  firingLane,
  lowCrossing,
  lowMagazine,
  infantryRound,
  predictedPoint,
  readySight,
} from "../src/fireteams.js";
import { releaseSmoke, smokeStep } from "../src/smoke.js";
import { formSquads } from "../src/squads.js";
import { routeTo, walkRoute } from "../src/steering.js";

function lane(range = 32) {
  const g = {
    time: 10,
    teamSize: 6,
    difficulty: "regular",
    mode: "skirmish",
    bots: [],
    smoke: [],
    world: {
      points: [],
      fleet: [],
      mobile: [],
      obstacles: [],
      colliders: [],
      navigable: [],
      limit: 100,
    },
    player: {
      x: 0,
      y: 0,
      z: -range,
      offsetX: 0,
      offsetZ: 0,
      eye: 1.6,
      invulnerable: 0,
      lastShot: -99,
    },
  };
  function add(role, x = 0, z = 0, team = -1) {
    const gun = infantryKit(team, role, 6);
    const b = {
      id: g.bots.length,
      team,
      role,
      gun,
      x,
      y: 0,
      z,
      yaw: 0,
      health: 100,
      alive: true,
      mag: gun.mag,
      pressure: 0,
      underFire: 0,
      reloadTime: 0,
      burst: 0,
      sightHold: 0,
      tacticTime: 0,
      coverTime: 0,
      lastFired: -99,
      path: [],
      lives: 1,
      kills: 0,
    };
    g.bots.push(b);
    return b;
  }
  return { g, add };
}

test("a friendly dips before crossing the leader's bore, never disabling real collisions", () => {
  const { g, add } = lane(0);
  const p = Object.assign(g.player, {
    ads: 1,
    pitch: 0,
    yaw: 0,
    sideKick: 0,
    recoil: 0,
  });
  const b = add(0, -1.2, -6, 1),
    enemy = add(1, 0, -10, -1);
  const aim = firingLane(g);
  b.strideX = -5;
  assert.equal(lowCrossing(g, b, aim), false);
  b.strideX = 5;
  assert.equal(lowCrossing(g, b, aim), true);
  assert.equal(lowCrossing(g, enemy, aim), false);
  g.time += 0.2;
  assert.equal(lowCrossing(g, b, null), true);
  b.x = 0;
  const shot = (y) =>
    sightProbe(g, { ...aim, y }, { x: 0, y: 0, z: -1 }, 20, p).target;
  assert.equal(shot(1.6), b);
  b.duck = 0.49;
  assert.equal(shot(1.6), enemy);
  assert.equal(shot(1), b);
  g.time += 0.21;
  assert.equal(lowCrossing(g, b, null), false);
});

test("a low, hidden or stowed muzzle never orders the entire lane down", () => {
  const { g, add } = lane(0);
  const p = Object.assign(g.player, {
    ads: 0,
    pitch: 0,
    yaw: 0,
    sideKick: 0,
    recoil: 0,
  });
  const b = add(0, 0, -7, 1);
  assert.equal(firingLane(g), null);
  p.lastShot = g.time;
  p.reloadTime = 1;
  assert.equal(firingLane(g), null);
  p.reloadTime = 0;
  p.pitch = -0.1;
  assert.equal(lowCrossing(g, b, firingLane(g)), false);
  p.pitch = 0;
  g.world.obstacles.push(box(0, -3, 4, 3, 0.4));
  assert.equal(lowCrossing(g, b, firingLane(g)), false);
  g.world.obstacles.length = 0;
  releaseSmoke(g, { x: 0, y: 0, z: -3.5 });
  g.time += 2;
  smokeStep(g);
  p.ads = 1;
  assert.equal(lowCrossing(g, b, firingLane(g)), false);
  g.smoke.length = 0;
  g.time += 0.1;
  const aim = firingLane(g);
  assert.equal(lowCrossing(g, add(1, 0, -20, 1), aim), false);
  assert.equal(lowCrossing(g, add(2, 0, 2, 1), aim), false);
  assert.equal(lowCrossing(g, b, aim), true);
});

test("both rosters include a close runner, limited overwatch and separate RIFT rifle slots", () => {
  for (const size of [6, 16, 32]) {
    const { g } = lane();
    g.teamSize = size;
    for (const team of [1, -1]) {
      for (let role = 0; role < size - (team === 1 ? 1 : 0); role++) {
        g.bots.push({
          team,
          role,
          gun: infantryKit(team, role, size),
          specialist: role % 4 === 2,
        });
      }
    }
    formSquads(g, () => 0.25);
    for (const team of [1, -1]) {
      const side = g.bots.filter((u) => u.team === team);
      const holders = side.filter((u) => u.specialist);
      assert.equal(holders.length, Math.floor(size / 4));
      assert.ok(holders.every((b) => b.gun.id === "ar"));
      assert.equal(
        side.filter((b) => b.gun.id === "smg").length,
        Math.floor(size / 4),
      );
      assert.equal(
        side.filter((b) => b.gun.id === "dmr").length,
        Math.max(1, size / 8),
      );
      if (size > 6)
        assert.ok(side.every((b) => (b.gun.id === "smg") === (b.slot === 1)));
    }
  }
});

test("magazines, voices, trigger timing and damage scaling follow the selected weapon", () => {
  const { g, add } = lane(9);
  const rifle = add(0),
    runner = add(1),
    optic = add(3);
  const kits = [rifle, runner, optic];
  for (const b of kits) {
    const gun = infantryWeapon(g, b);
    assert.deepEqual(infantryWeapon(g, { ...b, team: 1 }), gun);
    const player = GEAR.find((w) => w.id === gun.id);
    assert.ok(gun.damage < player.damage);
    for (const key of [
      "mag",
      "reload",
      "name",
      "interval",
      "range",
      "sound",
      "falloff",
    ])
      assert.equal(gun[key], player[key]);
    assert.equal(volley(g, b, g.player, false).interval, player.interval);
    assert.equal(lowMagazine(b), false);
    b.mag = Math.floor(gun.mag / 4);
    assert.equal(lowMagazine(b), true);
    b.mag++;
    assert.equal(lowMagazine(b), false);
  }
  assert.deepEqual(
    kits.map((b) => b.gun.sound),
    ["rifle", "smg", "sniper"],
  );
  assert.deepEqual(
    kits.map((b) => volley(g, b, g.player, true).count),
    [4, 6, 1],
  );
  g.player.z = -38;
  const remote = kits.map((b) => volley(g, b, g.player, false));
  assert.ok(
    remote[1].spread > remote[0].spread && remote[0].spread > remote[2].spread,
  );
  assert.ok(
    damageAtRange(infantryWeapon(g, runner), 38) <
      infantryWeapon(g, runner).damage,
  );
  assert.equal(damageAtRange(infantryWeapon(g, optic), 80), 30);
  g.difficulty = "veteran";
  for (const b of kits)
    assert.ok(damageAtRange(infantryWeapon(g, b, g.player), 1, true) < 50);
  assert.equal(infantryWeapon(g, { ...optic, team: 1 }).damage, 30);
});

test("difficulty changes enemy duels with the player, not the strength of either AI army", () => {
  const levels = ["recruit", "regular", "veteran"];
  function duel(level, human) {
    const { g, add } = lane(20);
    g.difficulty = level;
    g.player.dead = !human;
    const b = add(0);
    const enemy = human ? g.player : add(0, 0, -20, 1);
    assert.equal(acquire(g, b), enemy);
    b.track = { x: 4, z: 0, since: 9 };
    b.recalled = { kind: "sight", time: g.time };
    const { gun, spread } = volley(g, b, enemy, false);
    assert.deepEqual(infantryWeapon(g, b), gun);
    g.player.ride = { x: 0, z: -20 };
    assert.equal(
      infantryWeapon(g, b, g.player.ride).damage,
      15 * { recruit: 0.65, regular: 1, veteran: 1.2 }[level],
    );
    assert.equal(infantryWeapon(g, b, { x: 0, z: -20 }).damage, 15);
    return [b.reaction, spread, gun.damage, predictedPoint(g, b, b, enemy).x];
  }
  const bots = levels.map((l) => duel(l, false));
  assert.deepEqual(bots[0], bots[1]);
  assert.deepEqual(bots[1], bots[2]);
  const [low, normal, high] = levels.map((l) => duel(l, true));
  assert.deepEqual(normal, bots[1]);
  for (const i of [0, 1]) assert.ok(low[i] > normal[i] && normal[i] > high[i]);
  for (const i of [2, 3]) assert.ok(low[i] < normal[i] && normal[i] < high[i]);
});

test("identical roster slots see the same first-contact delay on both teams", () => {
  function firstContact(size, team, role, id) {
    const { g, add } = lane(18);
    g.teamSize = size;
    g.player.dead = true;
    const b = add(role, 0, 0, team);
    b.id = id;
    b.gun = infantryKit(team, role, size);
    const enemy = add(0, 0, -18, -team);
    assert.equal(acquire(g, b), enemy);
    return [b.gun.id, b.reaction];
  }
  for (const size of [6, 16, 32]) {
    for (let i = 0; i < size - 1; i++) {
      // Only full-map kits count the human as the lead slot.
      const red = size === 6 ? i : i + 1;
      assert.deepEqual(
        firstContact(size, 1, i, i),
        firstContact(size, -1, red, size - 1 + red),
      );
    }
  }
  // Filling the human slot with a bot must not shift the other team.
  for (let role = 0; role < 6; role++)
    assert.deepEqual(
      firstContact(6, 1, role, role),
      firstContact(6, -1, role, 6 + role),
    );
});

test("different sight ranges and handling change contact, not just labels", () => {
  const { g, add } = lane(74);
  const rifle = add(0),
    runner = add(1),
    optic = add(3);
  assert.equal(acquire(g, rifle), null);
  assert.equal(acquire(g, runner), null);
  assert.equal(acquire(g, optic), g.player);
  g.player.z = -50;
  assert.equal(acquire(g, rifle), g.player);
  assert.equal(acquire(g, runner), null);
  g.player.z = -16;
  assert.equal(acquire(g, runner), g.player);
  assert.ok(
    runner.reaction < rifle.reaction && rifle.reaction < optic.reaction,
  );
});

test("the S-82 needs uninterrupted warning time and loses it to movement, suppression, a new enemy or smoke", () => {
  const { g, add } = lane(64);
  const b = add(3);
  acquire(g, b);
  const charge = (n = 55) => {
    for (let i = 0; i < n; i++)
      assert.equal(readySight(b, b.target, false, FIXED_DT), false);
    assert.ok(b.sightHold > 0 && b.sightHold < 1);
  };
  charge();
  assert.equal(readySight(b, b.target, true, FIXED_DT), false);
  assert.equal(b.sightHold, 0);
  charge();
  b.pressure = 0.32;
  assert.equal(readySight(b, b.target, false, FIXED_DT), false);
  assert.equal(b.sightHold, 0);
  b.pressure = 0;
  charge();
  const nearer = add(0, 0, -38, 1);
  assert.equal(acquire(g, b), nearer);
  assert.equal(b.sightHold, 0);
  charge();
  releaseSmoke(g, { x: 0, y: 0, z: -20 });
  g.time += 1.8;
  smokeStep(g);
  trackContact(g, b);
  assert.equal(b.target, null);
  assert.equal(b.sightHold, 0);
  g.smoke.length = 0;
  acquire(g, b);
  charge();
  assert.equal(readySight(b, b.target, false, 0.2), true);
  nearer.z = -14;
  assert.equal(readySight(b, b.target, true, FIXED_DT), false);
  assert.equal(b.sightHold, 0);
  nearer.z = -12;
  assert.equal(readySight(b, b.target, true, FIXED_DT), true);
  assert.equal(b.sightHold, 0);
});

test("a VX-9 closes on foot, a marksman braces or makes space, and an operator stays on task", () => {
  const { g, add } = lane(36);
  const runner = add(1),
    optic = add(3, 4);
  const nav = createNav([], 84, 2);
  for (const b of g.bots) {
    acquire(g, b);
    planManeuver(g, b, nav);
  }
  assert.equal(runner.coverDest.kind, "bound");
  assert.equal(optic.coverDest.kind, "support");
  assert.ok(
    distance(runner.coverDest, g.player) < distance(runner, g.player) - 6,
  );
  assert.equal(runner.z, 0);
  routeTo(g, nav, runner, runner.coverDest);
  walkRoute(g, runner, runner.path[0], [], FIXED_DT);
  assert.ok(runner.z < 0 && runner.z > -0.05);
  runner.panelJob = { role: "operator" };
  planManeuver(g, runner, nav);
  assert.equal(runner.coverDest, null);
  sidestep(g, optic, g.player, nav);
  assert.equal(optic.coverDest.kind, "clear");
  optic.coverTime = optic.tacticTime = 0;
  g.player.z = -10;
  acquire(g, optic);
  planManeuver(g, optic, nav);
  assert.equal(optic.coverDest.kind, "space");
  assert.ok(distance(optic.coverDest, g.player) > distance(optic, g.player));
  optic.assisting = runner;
  planManeuver(g, optic, nav);
  assert.equal(optic.coverDest, null);
});

test("a VX-9 can request cover without an AI squad leader and bounds away from the rifle", () => {
  for (const side of [-1, 1]) {
    const { g, add } = lane();
    const runner = add(1, 2 * side, -3),
      rifle = add(2);
    g.teamSize = 16;
    const column = { rank: 0 };
    Object.assign(runner, { slot: 1, column, stalled: 0 });
    Object.assign(rifle, { slot: 2, column });
    const nav = createNav([], 50, 2);
    for (const b of g.bots) assert.equal(acquire(g, b), g.player);
    planManeuver(g, runner, nav);
    assert.equal(rifle.coverDest.kind, "support");
    assert.equal(runner.coverDest.kind, "bound");
    assert.equal(runner.coverTime, rifle.coverTime);
    assert.ok(
      distance(runner.coverDest, g.player) < distance(runner, g.player) - 6,
    );
    routeTo(g, nav, runner, runner.coverDest);
    for (let i = 0; i < 300; i++) {
      walkRoute(g, runner, runner.path[0], [], FIXED_DT);
      assert.ok(runner.x * side > 1.1);
      g.time += FIXED_DT;
    }
    assert.ok(distance(runner, runner.coverDest) < 0.28);
  }
});

test("a second contact, another squad or a committed rifle cannot be drafted into a bound", () => {
  for (const change of [
    (b) => {
      b.target = {};
    },
    (b) => {
      b.column = { rank: 1 };
    },
    (b) => {
      b.recalled.kind = "sound";
    },
    (b) => {
      b.passenger = {};
    },
    (b) => {
      b.insertion = {};
    },
    (b) => {
      b.reloadTime = 1;
    },
    (b) => {
      b.underFire = 0.5;
    },
    (b) => {
      b.assisting = {};
    },
    (b) => {
      b.panelJob = { role: "operator" };
    },
  ]) {
    const { g, add } = lane();
    const runner = add(1, 2, -3),
      rifle = add(2);
    g.teamSize = 16;
    runner.column = rifle.column = { rank: 0 };
    for (const b of g.bots) acquire(g, b);
    change(rifle);
    planManeuver(g, runner);
    assert.equal(rifle.coverTime, 0);
    assert.equal(runner.target, g.player);
  }
});

test("a blocked outside angle never sends the runner through the supporting rifle's lane", () => {
  const { g, add } = lane();
  const rifle = add(0),
    runner = add(1, 1.5, -3);
  const wall = box(5, -8, 5, 3, 13);
  g.world.navigable = g.world.obstacles = [wall];
  runner.column = rifle.column = { rank: 0 };
  Object.assign(rifle, { slot: 0 });
  Object.assign(runner, { slot: 1 });
  g.teamSize = 16;
  assert.equal(acquire(g, rifle), g.player);
  const nav = createNav([wall], 50, 2);
  planManeuver(g, rifle, nav);
  assert.equal(runner.coverTime, 0);
  assert.equal(rifle.coverTime, 0);
  assert.equal(runner.target, undefined);
  assert.equal(acquire(g, runner), g.player);
  planManeuver(g, runner, nav);
  assert.equal(runner.coverTime, 0);
});

test("an S-82 round keeps its real origin and posthumous credit without awarding a recycled life", () => {
  const { g, add } = lane(70);
  const b = add(3);
  b.name = "RAVEN-04";
  const fire = () =>
    infantryRound(
      { x: b.x, y: 1.5, z: b.z },
      { x: 0, y: 0, z: -1 },
      infantryWeapon(g, b),
      b,
    );
  const first = fire(),
    second = fire();
  b.alive = false;
  b.x = 7;
  first.source.kills = 1;
  creditRound(first);
  assert.equal(b.kills, 1);
  b.alive = true;
  b.lives++;
  b.x = 19;
  b.z = 50;
  second.source.kills = 1;
  creditRound(second);
  assert.equal(b.kills, 1);
  assert.equal(second.source.name, "RAVEN-04");
  assert.equal(second.source.team, -1);
  assert.equal(second.source.x, 0);
  assert.equal(second.source.z, 0);
  assert.equal(second.origin.z, 0);
});

test("lead follows observed drift only; pressure, a reversal and smoke can defeat it", () => {
  const { g, add } = lane(32);
  const b = add(1);
  const p = g.player;
  assert.equal(acquire(g, b), p);
  const point = () => predictedPoint(g, b, b, p);
  for (let i = 0; i < 4; i++) {
    p.x += 0.36;
    g.time += 0.08;
    trackContact(g, b);
    if (i < 2) assert.equal(point().x, p.x);
  }
  const normal = point().x;
  assert.ok(normal - p.x > 0.13 && normal - p.x < 0.19);
  p.vx = -15;
  assert.equal(point().x, normal);
  b.pressure = 0.5;
  assert.ok(point().x < normal);
  b.pressure = 0;
  g.difficulty = "veteran";
  assert.ok(point().x > normal);
  g.difficulty = "recruit";
  assert.equal(point().x, p.x);
  g.difficulty = "regular";
  g.time += 0.08;
  p.x -= 0.36;
  trackContact(g, b);
  assert.ok(point().x < p.x);
  releaseSmoke(g, { x: 0, y: 0, z: -16 });
  g.time++;
  smokeStep(g);
  trackContact(g, b);
  assert.equal(b.target, null);
  assert.equal(point().x, p.x);
});

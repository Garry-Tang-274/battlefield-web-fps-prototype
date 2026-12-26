import test from "node:test";
import assert from "node:assert/strict";
import { box, distance } from "../src/core.js";
import { FLEET, drivetrain, stepRoad } from "../src/vehicles.js";
import { newRound } from "../src/modes.js";
import { freshPower } from "../src/drive-powers.js";
import { pulseField } from "../src/pulse-field.js";
import {
  BATTERY,
  arcAt,
  cancelBattery,
  deployBattery,
  footprint,
  plotBarrage,
  salvoPattern,
  warning,
} from "../src/barrage.js";
import { hazardEscape } from "../src/awareness.js";
import { newRainline } from "../src/rainline.js";
import {
  commitSight,
  enterSight,
  focusOrder,
  lowerSight,
  patternKey,
  sightPlot,
  stepSight,
} from "../src/salvo-sight.js";

const target = { x: 0, y: 0, z: -85 };
const soldier = (x, z, team = -1) => ({
  id: 7,
  team,
  x,
  z,
  y: 0,
  alive: true,
  yaw: 0,
  duck: 0,
  health: 100,
});
function range(hostile = false) {
  const walls = [];
  const v = {
    ...drivetrain(),
    id: "squall",
    chassis: FLEET.squall,
    enabled: true,
    ai: hostile,
    team: hostile ? -1 : 1,
    x: 0,
    z: 0,
    y: 0,
    yaw: 0,
    power: freshPower(),
    speed: 0,
    limit: 320,
    steering: 0,
    obstacles: walls,
    health: FLEET.squall.health,
  };
  const p = {
    x: 0,
    y: 0,
    z: hostile ? target.z : 0,
    health: 100,
    eye: 1.7,
    offsetX: 0,
    offsetZ: 0,
    invulnerable: 0,
    vehicle: !hostile,
    ride: hostile ? null : v,
    dead: false,
    yaw: 0,
  };
  const g = {
    ...newRound("conquest", 1, 32),
    time: 0,
    bots: [],
    player: p,
    rainline: newRainline(),
    smoke: [],
    grenades: [],
    world: {
      fleet: [v],
      obstacles: walls,
      colliders: walls,
      mobile: [],
      navigable: walls,
      limit: 320,
    },
  };
  const log = {
    launch: [],
    fall: [],
    brace: [],
    impact: [],
    unit: [],
    incoming: [],
    abort: [],
  };
  const io = { ready() {}, start() {}, confirm() {}, trail() {} };
  for (const k of Object.keys(log))
    io[k] = (...a) => log[k].push({ time: g.time, args: a });
  const field = pulseField(g, io);
  function run(t, step = 1 / 120) {
    for (let i = 0; i < Math.round(t / step); i++) {
      g.time += step;
      stepSight(g, step, 16 / 9);
      field.step(step);
    }
  }
  return { g, v, p, field, run, log, walls };
}

test("Squall uses the live WASD footprint instead of any previous map pin, and tracks its four real impacts after packing", () => {
  const { g, v, run, log, field } = range();
  g.guide = { pin: { at: { x: 80, z: 2 } } };
  assert.equal(enterSight(g, 16 / 9), true);
  const s = g.rainline.sight;
  assert.equal(g.rainline.rack, null);
  assert.equal(s.battery, v);
  assert.deepEqual(s.aim, { x: 0, z: -96 });
  s.keys.add("KeyA");
  s.keys.add("KeyS");
  run(0.33);
  s.keys.clear();
  assert.ok(s.aim.x < -2 && s.aim.z > -94);
  const box = sightPlot(g);
  assert.equal(box.marks.length, 4);
  assert.equal(patternKey(g, "KeyR", 16 / 9), true);
  const chosen = sightPlot(g);
  assert.equal(chosen.line, true);
  assert.notDeepEqual(chosen.marks, box.marks);
  assert.equal(commitSight(g), true);
  assert.equal(commitSight(g), false);
  assert.equal(g.rockets.length, 0);
  assert.deepEqual(v.barrage.plot, chosen);
  s.keys.add("KeyW");
  run(0.7);
  assert.equal(patternKey(g, "KeyR", 16 / 9), false);
  assert.ok(s.z < chosen.centre.z - 10);
  assert.deepEqual(sightPlot(g), chosen);
  lowerSight(g);
  run(1.7);
  assert.equal(g.rockets.length, 4);
  assert.deepEqual(
    g.rockets.map((r) => r.end),
    chosen.marks,
  );
  assert.ok(g.rockets.every((r) => !r.cast.rack));
  run(1.4);
  assert.equal(v.barrage, null);
  assert.equal(enterSight(g, 16 / 9), true);
  const live = g.rainline.sight;
  assert.equal(live.order.fired, 4);
  assert.deepEqual(sightPlot(g), chosen);
  assert.equal(commitSight(g), false);
  run(2.1);
  assert.equal(log.impact.length, 4);
  assert.equal(log.fall.length, 4);
  assert.ok(live.order.shots.every((r) => r.impactAt && r.applied === 0));
  assert.equal(g.stats.shots, 1);
  lowerSight(g);
  run(3);
  assert.equal(enterSight(g, 16 / 9), true);
  assert.match(commitSight(g), /RELOAD/);
  assert.equal(focusOrder(g, 16 / 9), true);
  assert.deepEqual(g.rainline.sight.aim, chosen.centre);
  assert.equal(field.shells.length, 0);
});

test("Squall counts actual damage once per rocket, keeping armor and vehicle accuracy distinct from Rainline", () => {
  const { g } = range();
  const victims = [soldier(0, -96), soldier(0, -96)];
  g.bots.push(...victims);
  const log = [];
  const field = pulseField(g, {
    confirm: (...args) => log.push(args),
    impact() {},
    unit(u, n) {
      u.health = Math.max(0, u.health - n);
      u.alive = u.health > 0;
    },
  });
  enterSight(g, 1.6);
  const s = g.rainline.sight;
  assert.equal(commitSight(g), true);
  for (let i = 0; i < 720; i++) {
    g.time += 1 / 120;
    field.step(1 / 120);
  }
  assert.equal(s.order.hits, 1);
  assert.equal(s.order.damage, 200);
  assert.deepEqual(
    s.order.shots.map((r) => r.applied),
    [200, 0, 0, 0],
  );
  assert.deepEqual(
    [g.stats.hits, g.stats.salvoHits, g.stats.vehicleHits, log.length],
    [1, 1, 1, 1],
  );
});

test("braking, obstruction, cancellation, pause and map edges cannot consume a hidden or extra Squall order", () => {
  const { g, v, run, log, walls } = range();
  enterSight(g, 1.6);
  const s = g.rainline.sight;
  v.speed = 7;
  assert.match(commitSight(g), /STOP/);
  v.speed = 0;
  g.paused = true;
  assert.equal(commitSight(g), false);
  g.paused = false;
  walls.push(box(0, -0.5, 6, 0.25, 8, 4));
  assert.match(commitSight(g), /OVERHEAD/);
  walls.length = 0;
  s.aim = { x: v.x, z: v.z };
  assert.match(sightPlot(g).reason, /MIN/);
  assert.ok(sightPlot(g).marks.every((m) => Number.isFinite(m.x + m.z)));
  g.world.limit = 100;
  s.aim = { x: 0, z: -99 };
  assert.match(commitSight(g), /OUTSIDE/);
  s.aim = { x: 0, z: -90 };
  assert.equal(commitSight(g), true);
  run(0.6);
  assert.equal(cancelBattery(g, v), true);
  run(0.05);
  assert.equal(s.order, null);
  assert.deepEqual(s.aim, { x: 0, z: -90 });
  assert.match(commitSight(g), /PACKING/);
  run(2);
  assert.equal(log.launch.length, 0);
  assert.equal(g.stats.shots, 0);
  assert.equal(v.power.charge, 1);
  assert.equal(commitSight(g), true);
});

test("a stationary mark is sampled once, alternate patterns rotate about the bearing", () => {
  const { v, g, walls } = range();
  const mark = { ...target };
  assert.match(plotBarrage(v, { x: 0, z: 18 }).reason, /MIN/);
  assert.match(plotBarrage(v, { x: 0, z: 311 }).reason, /MAX/);
  v.speed = 2;
  assert.match(deployBattery(g, v, mark), /STOP/);
  v.speed = 0;
  walls.push(box(0, -0.5, 6, 0.25, 8, 4));
  assert.match(deployBattery(g, v, mark), /OVERHEAD/);
  walls.length = 0;
  assert.equal(deployBattery(g, v, mark), true);
  mark.z = -240;
  assert.equal(v.barrage.target.z, -85);
  for (const line of [false, true]) {
    const ends = salvoPattern(line).map((b) =>
      footprint(target, { x: 0, z: -1 }, b),
    );
    assert.equal(ends.length, 4);
    assert.equal(new Set(ends.map((o) => o.z)).size, line ? 1 : 3);
    assert.ok(ends.every((pt) => distance(pt, target) < 9));
  }
});

test("spades lock steering, aborts and dismounts do not spend a salvo or bypass recovery", () => {
  for (const reason of ["cancel", "leave", "roof"]) {
    const { v, g, p, run, log, walls } = range();
    assert.equal(deployBattery(g, v, target), true);
    run(0.85);
    stepRoad(v, new Set(["KeyW", "KeyD"]), 1 / 60, "sand", 0, g.time);
    assert.equal(v.speed, 0);
    assert.equal(v.yaw, 0);
    assert.ok(v.brace > 0.5 && v.brace < 1);
    if (reason === "cancel") assert.ok(cancelBattery(g, v));
    if (reason === "leave") p.ride = null;
    if (reason === "roof") walls.push(box(0, -0.5, 6, 0.25, 8, 4));
    run(2.8);
    assert.ok(!v.barrage && !v.brace);
    assert.equal(log.launch.length, 0);
    assert.equal(v.power.charge, 1);
    assert.equal(g.stats.shots, 0);
  }
});

test("four physical launches, high passage over cover, one accuracy credit and one charge", () => {
  for (const step of [1 / 60, 1 / 120]) {
    const { g, v, run, log, walls } = range();
    walls.push(box(0, -40, 15, 19, 1));
    const u = soldier(0, -85);
    g.bots.push(u);
    assert.equal(deployBattery(g, v, target), true);
    run(1.5, step);
    assert.equal(log.launch.length, 0);
    run(0.9, step);
    assert.equal(log.brace.length, 1);
    assert.equal(log.launch.length, 4);
    assert.equal(g.rockets.length, 4);
    assert.ok(!cancelBattery(g, v));
    assert.ok(arcAt(g.rockets[0], 0.5).y > 25);
    for (let i = 0; i < 4; i++) {
      assert.ok(
        Math.abs(log.launch[i].time - BATTERY.deploy - i * BATTERY.spacing) <
          step + 0.0001,
      );
      const r = log.launch[i].args[0];
      assert.ok(Math.abs(arcAt(r, 1).z - r.end.z) < 1e-7);
    }
    run(4, step);
    assert.equal(log.impact.length, 4);
    assert.ok(log.impact.every((e) => e.args[1].z < -74));
    assert.ok(log.unit.some((e) => e.args[0] === u));
    assert.deepEqual(
      [g.stats.shots, g.stats.hits, g.stats.vehicleHits],
      [1, 1, 1],
    );
    assert.equal(g.stats.salvoHits, 1);
    assert.ok(!v.brace && !v.barrage);
    assert.match(deployBattery(g, v, target), /RELOAD/);
    run(14, step);
    assert.equal(v.power.charge, 1);
  }
});

test("new overhead cover intercepts a swept trajectory; a wreck cancels only unfired tubes", () => {
  const { g, v, run, log, walls } = range();
  deployBattery(g, v, target);
  run(1.87);
  assert.equal(log.launch.length, 2);
  v.destroyed = true;
  walls.push(box(0, -80, 26, 1, 33, 6));
  run(5);
  assert.equal(log.impact.length, 2);
  assert.ok(
    log.impact.every(
      (e) => e.args[3].collider === walls[0] && e.args[1].y >= 7,
    ),
  );
  assert.equal(g.rockets.length, 0);
});

test("spotters need two live clear observations or an armored sighting; friendlies can veto at release", () => {
  const { g, v, p, run, log } = range(true);
  const a = soldier(5, -45),
    b = soldier(-4, -47);
  a.target = b.target = p;
  const recall = () => ({ kind: "sight", x: 0, z: -85, y: 1.4, time: g.time });
  g.bots.push(a);
  g.time = 15;
  a.recalled = recall();
  run(0.05);
  assert.equal(v.barrage, null);
  g.bots.push(b);
  g.time = 17;
  b.recalled = recall();
  run(0.05);
  assert.equal(v.barrage, null);
  g.time = 19;
  a.recalled = recall();
  b.recalled = recall();
  run(0.05);
  assert.ok(v.barrage);
  a.z = -84;
  run(3);
  assert.equal(log.launch.length, 0);
  assert.equal(v.power.charge, 1);
});

test("one directional warning per release; soldiers react to announced hazards, never a future mark", () => {
  const { g, v, p, run, field, log } = range(true);
  const ally = soldier(1, target.z, 1);
  g.bots.push(ally);
  deployBattery(g, v, target);
  run(2);
  assert.equal(warning(g, p, 1), null);
  assert.equal(hazardEscape(g, ally), null);
  run(1.5);
  assert.ok(warning(g, p, 1));
  assert.equal(warning(g, p, -1), null);
  assert.ok(hazardEscape(g, ally));
  run(3);
  assert.equal(log.incoming.length, 1);
  assert.ok(
    Math.abs(
      log.incoming[0].time - BATTERY.deploy - (2.02 + 0.0093 * 85) + 1.25,
    ) < 0.01,
  );
  assert.equal(g.stats.shots, 0);
  const own = range();
  deployBattery(own.g, own.v, target);
  own.run(2);
  own.field.reset();
  own.run(6);
  assert.equal(own.log.impact.length, 0);
  assert.equal(own.g.rockets.length, 0);
});

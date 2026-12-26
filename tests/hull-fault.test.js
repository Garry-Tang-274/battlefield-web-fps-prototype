import test from "node:test";
import assert from "node:assert/strict";
import { GEAR, RIFT } from "../src/config.js";
import { box } from "../src/core.js";
import { newRound } from "../src/modes.js";
import { FLEET, drivetrain, stepRoad } from "../src/vehicles.js";
import { convoyStep } from "../src/transport.js";
import { hullLoss } from "../src/armor.js";
import { strikeSystem, repairSystem, driveScale } from "../src/hull-fault.js";
import {
  freshPower,
  actionsOf,
  refillPower,
  spendPower,
} from "../src/drive-powers.js";
import { selectAux, fireAux, gunReadyIn } from "../src/coaxial.js";
import { pulseField } from "../src/pulse-field.js";
import { fieldStep, placeStation } from "../src/field-kit.js";
import { dispatch, radioStep } from "../src/radio-support.js";

function hull(id = "orca", team = -1) {
  return {
    ...drivetrain(),
    id,
    team,
    ai: team === -1,
    enabled: true,
    chassis: FLEET[id],
    health: FLEET[id].health,
    power: freshPower(),
    yaw: 0,
    x: 0,
    y: 0,
    z: 80,
    limit: 320,
    speed: 0,
    steering: 0,
    drift: 0,
    obstacles: [],
    lastDamage: -10,
    sync() {},
  };
}
function arena(...fleet) {
  return {
    ...newRound("skirmish", 1, 16),
    time: 1,
    bots: [],
    player: {
      x: 0,
      y: 0,
      z: 40,
      yaw: 0,
      eye: 1.62,
      grounded: true,
      invulnerable: 0,
      inventory: [],
    },
    world: {
      limit: 320,
      obstacles: [],
      colliders: [],
      fleet,
      points: [{ id: "D", x: 0, z: 0 }],
    },
  };
}
function pulses(g, onStart = () => {}) {
  return pulseField(g, {
    start: onStart,
    trail() {},
    impact() {},
    unit() {},
    ready() {},
    confirm() {},
    hull(v, amount, source, kind, cast) {
      const damage = hullLoss(g, v, amount, source, kind, cast);
      if (!damage) return false;
      v.health = Math.max(0, v.health - damage);
      if (v.health > 0) strikeSystem(g, v, source, kind, cast);
    },
  });
}
const close = (actual, expected, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < eps, actual + " vs " + expected);

test("RIFT uses hull heading rather than the turret and preserves the three-hit training route", () => {
  const g = arena(),
    p = g.player;
  for (const id of Object.keys(FLEET)) {
    const v = hull(id);
    v.aimYaw = Math.PI;
    const eligible = ["orca", "bison", "marlin", "bastion", "squall"].includes(
      id,
    );
    assert.equal(strikeSystem(g, v, p, "rift"), eligible ? "feed" : null, id);
    if (eligible) assert.equal(hullLoss(g, v, 100, p, "light"), 0);
  }
  for (const [yaw, kind] of [
    [0.77, "feed"],
    [Math.PI / 4, "feed"],
    [-Math.PI / 4, "feed"],
    [0.81, "drive"],
    [Math.PI, "drive"],
    [-Math.PI / 2, "drive"],
  ])
    assert.equal(strikeSystem(g, { ...hull(), yaw }, p, "rift"), kind);
  for (const mode of ["training", "challenge"]) {
    const v = hull();
    g.mode = mode;
    for (const hp of [434, 188, 0]) {
      v.health = Math.max(
        0,
        v.health - hullLoss(g, v, GEAR[RIFT].damage, p, "rift"),
      );
      assert.equal(v.health, hp);
      assert.equal(strikeSystem(g, v, p, "rift"), null);
    }
  }
});

test("no friendly, noncombat, lethal, malformed, disabled or indirect strike can start a fault", () => {
  const v = hull(),
    g = arena(v),
    p = g.player;
  for (const kind of ["collision", "light", "blast", "siege", "pulse"])
    assert.equal(strikeSystem(g, v, p, kind), null);
  for (const source of [
    null,
    {},
    v,
    { team: -1, x: 1, z: 60 },
    { team: 1 },
    { team: 1, x: 0, z: 80 },
  ])
    assert.equal(strikeSystem(g, v, source, "rift"), null);
  for (const flags of [
    { enabled: false },
    { destroyed: true },
    { health: 0 },
    { dummy: true },
    { team: 1 },
    { team: 0 },
  ])
    assert.equal(strikeSystem(g, { ...v, ...flags }, p, "rift"), null);
  const cast = { origin: p, v: hull("orca", 1), actor: p, side: 1 };
  for (const flags of [
    { actor: {} },
    { side: -1 },
    { special: true },
    { v: hull("scout") },
  ])
    assert.equal(strikeSystem(g, v, p, "siege", { ...cast, ...flags }), null);
  assert.equal(v.power.faultLock, 0);
});

test("real heavy casts use launch position and seat; splash, skills and pilot bursts deal damage only", () => {
  for (const [id, seat, special, miss, expected] of [
    ["orca", 0, false, 0, 219 * 1.24 * 0.75],
    ["bison", 0, false, 0, 132 * 1.24 * 0.43],
    ["marlin", 0, false, 0, 56 * 1.24 * 0.75],
    ["bastion", 0, false, 0, 86 * 1.24 * 0.75],
    ["kite", 1, false, 0, 91 * 1.24 * 0.75],
    ["kite", 0, false, 0],
    ["orca", 0, true, 0],
    ["orca", 0, false, 5],
    ["atlas", 0, false, 0],
  ]) {
    const v = hull(),
      gun = hull(id, 1),
      g = arena(v, gun);
    v.power.next = 100;
    gun.z = 40;
    gun.crewSeat = seat;
    gun.obstacles = [box(0, 80, 3.5, 2.69, 6.7, 0, { vehicle: v })];
    g.player.ride = gun;
    const f = pulses(g);
    assert.ok(
      f.launch(
        gun,
        { x: 0, y: 1.5, z: 40 },
        { x: miss, y: 1.5, z: 80 },
        { x: 0, y: 0, z: 1 },
        special,
      ),
    );
    g.time += 0.01;
    f.step(0.01);
    g.player.ride = null;
    g.player.z = gun.z = 120;
    gun.crewSeat = 1 - seat;
    g.time += 0.1;
    f.step(0.1);
    assert.ok(v.health < 680, id);
    if (expected) close(680 - v.health, expected);
    assert.equal(v.power.fault?.kind, expected ? "feed" : undefined, id);
  }
});

test("a KITE forward observer can disrupt armour but cannot credit the pilot for a second hit", () => {
  const gun = hull("kite", 1),
    v = hull(),
    g = arena(gun, v);
  v.power.next = 100;
  Object.assign(gun, { z: 40, y: 21, altitude: 21, crewSeat: 0 });
  g.player.ride = gun;
  const f = pulses(g);
  for (let i = 0; i < 65; i++) {
    g.time += 1 / 120;
    f.step(1 / 120);
  }
  assert.equal(v.power.fault.kind, "feed");
  close(680 - v.health, (62 + 41) * 1.24 * 0.75, 0.5);
  assert.equal(g.stats.crewHits, 1);
  assert.equal(g.stats.hits, 0);
});

test("opposite strikes cannot refresh or stack even after repair, dismount or long frames", () => {
  const v = hull(),
    g = arena(v),
    p = g.player;
  assert.equal(strikeSystem(g, v, p, "rift"), "feed");
  refillPower(v, 1);
  p.z = 120;
  assert.equal(strikeSystem(g, v, p, "rift"), null);
  close(v.power.fault.left, 2.6);
  assert.ok(repairSystem(v));
  assert.ok(!repairSystem(v));
  refillPower(v, 8.99);
  assert.equal(strikeSystem(g, v, p, "rift"), null);
  refillPower(v, 0.01);
  assert.equal(strikeSystem(g, v, p, "rift"), "drive");
  refillPower(v, 3.6);
  assert.equal(v.power.fault, null);
  assert.equal(strikeSystem(g, v, p, "rift"), null);
  v.power = freshPower();
  assert.equal(strikeSystem(g, v, p, "rift"), "drive");
});

test("feed slows the next main cycle, never a ready shot, aux or skill; HUD includes mid-cycle recovery", () => {
  const v = hull("orca", 1),
    g = arena(v),
    s = v.power,
    spec = actionsOf(v);
  const read = () => gunReadyIn(v, spec);
  assert.equal(strikeSystem(g, v, { team: -1, x: 0, z: 40 }, "rift"), "feed");
  assert.ok(spendPower(v, false));
  assert.ok(spendPower(v, true));
  close(read(), spec.interval / 0.69);
  assert.ok(selectAux(v));
  refillPower(v, 0.08);
  assert.ok(fireAux(v));
  refillPower(v, 0.1);
  assert.ok(fireAux(v));
  close(s.charge, 0.18 / spec.recharge);
  close(read(), spec.interval / 0.69 - 0.18);
  refillPower(v, read() - 0.01);
  assert.ok(!spendPower(v, false));
  refillPower(v, 0.011);
  assert.ok(spendPower(v, false));
  s.energy = 0.02;
  s.locked = true;
  const wait = read();
  close(wait, s.recovery + 0.54 / spec.restore + s.fault.left * 0.31);
  refillPower(v, wait - 0.01);
  assert.ok(!spendPower(v, false));
  refillPower(v, 0.011);
  assert.ok(spendPower(v, false));
  assert.equal(s.fault, null);
});

test("AI crews delay a fired gun by the same work loss but never slow a target search", () => {
  for (const id of ["orca", "bison"]) {
    const v = hull(id),
      g = arena(v),
      shots = [];
    const f = pulses(g, () => shots.push(g.time));
    g.player.dead = true;
    strikeSystem(g, v, g.player, "rift");
    f.step(0);
    g.player.dead = false;
    let contact;
    for (let i = 0; i < 960 && shots.length < 2; i++) {
      g.time += 1 / 120;
      f.step(1 / 120);
      if (v.watch?.target === g.player) contact ??= g.time;
    }
    assert.equal(shots.length, 2);
    close(contact, 1.46, 0.009);
    close(shots[0] - contact, 0.78 + (40 - 16) * 0.026, 0.01);
    const expected = (id === "orca" ? 3.85 : 2.9) + 0.31 * (4.6 - shots[0]);
    close(shots[1] - shots[0], expected, 0.009);
  }
});

test("drive loss blends in without a gear snap and still permits reverse, braking and repair", () => {
  for (const id of ["orca", "bison", "bastion", "marlin"])
    for (const hz of [30, 120]) {
      const v = hull(id, 1),
        g = arena(v),
        dt = 1 / hz;
      v.throttle = 1;
      v.speed = v.chassis.top;
      const run = (key, t, control) => {
        const keys = new Set([key]);
        for (let i = 0; i < Math.round(hz * t); i++) {
          const prev = v.speed;
          g.time += dt;
          stepRoad(v, keys, dt, "pavement", 0, g.time);
          refillPower(v, dt);
          if (control) {
            stepRoad(control, keys, dt, "pavement", 0, g.time);
            close(v.speed, control.speed);
          }
          if (key === "KeyW" && prev >= 0)
            assert.ok(
              Math.abs(v.speed - prev) <= dt * v.chassis.accel + dt * 0.4,
              id,
            );
        }
      };
      assert.equal(
        strikeSystem(g, v, { team: -1, x: -20, z: 80 }, "rift"),
        "drive",
      );
      close(driveScale(v), 1);
      run("KeyW", 1.2);
      close(driveScale(v), 0.61);
      close(v.speed, 0.61 * v.chassis.top, 0.04);
      const control = { ...v, power: freshPower() };
      run("KeyS", 1.75, control);
      close(v.speed, -(v.chassis.reverse ?? v.chassis.top), 0.04);
      run("Space", 0.4, control);
      assert.ok(Math.abs(v.speed) < 1);
      assert.ok(repairSystem(v));
      close(driveScale(v), 1);
      run("KeyW", 1);
      assert.ok(v.speed > 3.5);
    }
});

test("a foil caught at full boost keeps water momentum, steering and a smooth recovery", () => {
  const v = hull("marlin", 1),
    g = arena(v),
    dt = 1 / 120;
  Object.assign(v, {
    x: -134,
    z: 163,
    afloat: true,
    throttle: 1,
    speed: v.chassis.sprint,
  });
  const keys = new Set(["KeyW", "ShiftLeft"]);
  assert.equal(
    strikeSystem(g, v, { team: -1, x: -100, z: v.z }, "rift"),
    "drive",
  );
  for (let i = 0; i < 441; i++) {
    const prev = v.speed;
    if (i === 308) keys.add("KeyA");
    if (i === 330) keys.delete("KeyA");
    g.time += dt;
    stepRoad(v, keys, dt, "pavement", 0, g.time);
    refillPower(v, dt);
    assert.ok(v.afloat && v.sport);
    if (i < 308) assert.ok(prev - v.speed < 7.51 * dt);
    if (i > 350) assert.ok(v.speed - prev < 21.4 * dt);
    if (i === 300) close(v.speed, 0.61 * v.chassis.sprint, 0.04);
  }
  assert.ok(v.yaw > 0.04);
  assert.ok(v.speed > 28);
  assert.equal(v.power.fault, null);
  close(driveScale(v), 1);
});

test("AI assault tanks and shuttles slow down on the same drive clock without losing their route", () => {
  for (const id of ["orca", "bison"]) {
    const v = hull(id, 1),
      g = arena(v);
    v.ai = true;
    v.passengers = [];
    const goal = g.world.points[0];
    v.route = { direction: 1, heading: 1, reverse: null, goal, path: [goal] };
    g.player.dead = true;
    assert.equal(
      strikeSystem(g, v, { team: -1, x: 40, z: 80 }, "rift"),
      "drive",
    );
    for (let i = 0; i < 300; i++) {
      g.time += 1 / 120;
      convoyStep(g, v, 1 / 120, () => assert.fail());
      refillPower(v, 1 / 120);
    }
    close(v.speed, v.chassis.top * (id === "orca" ? 0.92 : 0.96) * 0.61);
    assert.ok(v.z < 70 && v.z > 56);
    assert.equal(v.route.goal, goal);
  }
});

test("only an actual friendly workshop or supply repair clears a fault and never resets protection", () => {
  for (const supply of [false, true]) {
    const v = hull("bison", 1),
      g = arena(v),
      p = g.player;
    v.z = 35;
    g.field.kit = "tech";
    if (supply) assert.equal(dispatch(g, "supply", { x: 0, z: 38 }).reason, "");
    else assert.equal(placeStation(g), "deployed");
    const time = supply ? g.radio.flight.arrival : g.field.station.next;
    v.lastDamage = time - 0.2;
    v.health -= 100;
    strikeSystem(g, v, { team: -1, x: 0, z: 10 }, "rift");
    const pulse = (t) => {
      g.time = t;
      if (supply) radioStep(g, 0.01);
      else fieldStep(g, GEAR);
    };
    p.dead = true;
    pulse(time);
    assert.ok(v.power.fault);
    assert.equal(v.health, 315);
    refillPower(v, 2);
    pulse(time + 2);
    assert.equal(v.power.fault, null);
    close(v.power.faultLock, 8);
    assert.equal(v.health, 315 + (supply ? 24 : 38));
    assert.equal(g.stats.repaired, supply ? 0 : 38);
  }
});

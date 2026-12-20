import test from "node:test";
import assert from "node:assert/strict";
import { box, createNav, distance, lineOfSight } from "../src/core.js";
import { FIXED_DT } from "../src/config.js";
import { hazardEscape, sightPoint, trackContact } from "../src/awareness.js";
import { blackoutStep, startBlackout } from "../src/blackout.js";
import { castPose } from "../src/body-motion.js";
import { screenOrders } from "../src/squad-screen.js";
import { routeTo, shareContact, walkRoute } from "../src/steering.js";
import { stepThrow } from "../src/throw.js";
import { nearbyFrag, returnFrag } from "../src/danger.js";
import { CONTACT_AT, STRIKE } from "../src/close-quarters.js";
import { motionState, moveFoot } from "../src/movement.js";

function soldier(id, team, z) {
  return {
    id,
    team,
    z,
    x: 0,
    y: 0,
    yaw: 0,
    duck: 0,
    lives: 1,
    alive: true,
    lastFired: -99,
    lastDamage: -99,
    path: [],
    stalled: 0,
  };
}

function scene(team = -1, human = team < 0) {
  const p = {
    x: 0,
    y: 0,
    z: -23,
    eye: 1.65,
    offsetX: 0,
    offsetZ: 0,
    dead: !human,
  };
  const b = soldier(0, team, 0);
  const target = human ? p : soldier(1, -team, -23);
  b.target = target;
  b.lastFired = 9.8;
  const g = {
    mode: "conquest",
    time: 10,
    teamSize: 16,
    player: p,
    bots: human ? [b] : [b, target],
    smoke: [],
    grenades: [],
    world: { obstacles: [], navigable: [], mobile: [], points: [], limit: 83 },
  };
  return { g, b, target, p };
}

function observe({ g, b, target }, dt = 0.33) {
  g.time += dt;
  shareContact(g, b, target, sightPoint(g, target));
  return screenOrders(g);
}

function prepare(f) {
  for (const dt of [0, 0.33, 0.33]) assert.equal(observe(f, dt), null);
  assert.equal(f.b.screenCast?.kind, "frag");
  assert.equal(f.b.screenCast.smoke, false);
  assert.equal(f.b.screenCast.sent, false);
  assert.ok(Math.abs(f.b.screenCast.at - f.g.time - 0.48) < 0.001);
}

function release(f) {
  prepare(f);
  assert.equal(observe(f, 0.36), null);
  assert.ok(castPose(f.b, f.g.time).held);
  const prop = observe(f, 0.13);
  assert.ok(prop && prop.source === f.b && !prop.smoke);
  assert.equal(prop.fuse, 2.8);
  assert.equal(prop.bounces, 0);
  assert.equal(castPose(f.b, f.g.time).held, false);
  assert.ok(f.b.screenCast.sent);
  assert.equal(observe(f, 0.35), null);
  assert.equal(f.b.screenCast, null);
  return prop;
}

test("both teams telegraph a full-fuse throw, offset from a stationary defender", () => {
  for (const f of [scene(), scene(1), scene(-1, false)]) {
    const { g, b, target } = f;
    const prop = release(f);
    let warning = 0;
    while (prop.fuse > 0) {
      stepThrow(prop, g.world.obstacles, FIXED_DT);
      if (!warning && distance(target, prop.at) < 8.5 && prop.at.y < 3.5)
        warning = prop.fuse;
    }
    assert.ok(warning > 1.5 && prop.bounces);
    assert.ok(distance(b, prop.at) >= 14);
    const gap = distance(target, prop.at);
    assert.ok(gap >= 3.2 && gap <= 6.2);
    assert.equal(b.fragLife, b.lives);
    assert.equal(b.screenLife, undefined);
  }
});

test("airborne, protected, mobile and armoured contacts are not fragmentation targets", () => {
  for (const change of [
    ({ target }) => (target.para = {}),
    ({ target }) => (target.insertion = {}),
    ({ target }) => (target.passenger = {}),
    ({ target }) => (target.invulnerable = 1),
    ({ target }) => (target.ride = {}),
    ({ target }) => (target.vehicle = true),
    ({ target }) => (target.chassis = {}),
    ({ target }) => (target.z = -13),
    ({ target }) => (target.z = -37),
    ({ target }) => (target.x += 2),
    ({ b }) => (b.operating = true),
    ({ b }) => (b.insertion = {}),
    ({ b }) => (b.assisting = { x: 45, y: 0, z: 45 }),
    ({ g }) => (g.mode = "training"),
    ({ g }) => (g.mode = "challenge"),
    ({ g }) => (g.time = 1),
  ]) {
    const f = scene();
    for (let i = 0; i < 7; i++) {
      change(f);
      assert.equal(observe(f), null);
      assert.ok(!f.b.screenCast);
    }
  }
});

test("reports do not grant a lock; even a fresh sighting is a frozen point, never a live coordinate", () => {
  const { g, b, target } = scene();
  const fixed = sightPoint(g, target);
  for (const key of ["x", "y", "z"])
    Object.defineProperty(target, key, {
      get() {
        throw Error("read target position");
      },
    });
  function sight(kind, age = 0, dt = 0.33) {
    g.time += dt;
    b.recalled = { ...fixed, kind, time: g.time - age, until: g.time + 1.6 };
    return screenOrders(g);
  }
  for (let i = 0; i < 8; i++) {
    sight(i < 4 ? "sound" : "sight", i < 4 ? 0 : 0.3);
    assert.ok(!b.screenCast);
  }
  for (let i = 0; i < 5; i++) sight("sight");
  assert.ok(b.screenCast);
  const aim = { ...b.screenCast };
  fixed.x += 0.8;
  const prop = sight("sight", 0, 0.49);
  assert.ok(prop);
  assert.ok(Math.abs(prop.v.x / prop.v.z - aim.x / aim.z) < 1e-6);
});

test("other work, an incoming hit, lost sight and dangerous landings cancel an armed throw", () => {
  for (const change of [
    ({ b }) => (b.alive = false),
    ({ b, g }) => (b.lastDamage = g.time + 0.02),
    ({ b }) => (b.target = null),
    ({ b }) => (b.evade = { until: 14 }),
    ({ b }) => (b.reloadTime = 1),
    ({ b }) => (b.panelJob = { role: "operator" }),
    ({ target }) => (target.invulnerable = 1),
    ({ target }) => (target.vehicle = true),
    ({ target }) => (target.x += 3),
    ({ b, g }) => g.bots.push(soldier(5, b.team, -16)),
    ({ g }) => g.smoke.push({ x: 0, y: 1, z: -8, radius: 4, density: 1 }),
    ({ g }) => g.world.obstacles.push(box(0, -10, 9, 5, 1)),
    // Sight is clear, but the throwing arc intersects the awning.
    ({ g }) => g.world.obstacles.push(box(0, -8, 10, 3, 0.5, 1.85)),
    ({ g }) => (g.world.destructibles = [{ x: 0, z: -19 }]),
  ]) {
    const f = scene();
    prepare(f);
    change(f);
    assert.equal(observe(f, 0.49), null);
    assert.equal(f.b.screenCast, null);
    assert.equal(f.b.fragLife, undefined);
    assert.equal(f.b.retryScreen, undefined);
  }
  const f = scene(1);
  prepare(f);
  Object.assign(f.p, { dead: false, z: -19 });
  assert.equal(observe(f, 0.49), null);
});

test("a rescue screen wins the shared casting arm and spends no frag supply", () => {
  const f = scene();
  const { g, b } = f;
  observe(f, 0);
  observe(f);
  const casualty = { ...soldier(1, -1, -3), alive: false };
  const medic = { ...soldier(2, -1, -2), assisting: casualty, assistTime: 0 };
  g.bots.push(casualty, medic);
  observe(f);
  assert.equal(b.screenCast.kind, "rescue");
  assert.ok(b.screenCast.smoke);
  const smoke = observe(f, 0.49);
  assert.ok(smoke.smoke && smoke.source === b);
  assert.equal(b.fragLife, undefined);
  assert.equal(g.screenPlan.frags.ready[b.team], 0);
});

test("one frag per life, with separate team clocks and a longer exclusion at the same position", () => {
  const f = scene(1);
  const { g, b, target } = f;
  release(f);
  assert.equal(g.screenPlan.frags.ready[-1], 0);
  assert.equal(g.screenPlan.ready[1], 0);
  const other = { ...soldier(2, 1, 0), target };
  g.bots.push(other);
  function request(unit, gap) {
    g.time += gap;
    unit.lastFired = g.time;
    for (let i = 0; i < 3; i++) observe({ g, b: unit, target });
    return !!unit.screenCast;
  }
  // A distant teammate cannot spend the squad stock immediately.
  other.x = target.x = 40;
  assert.ok(!request(other, 6));
  // After the clock clears, repeating the same attack is still blocked.
  other.x = target.x = 0;
  assert.ok(!request(other, 12));
  assert.ok(!request(b, 10));
  b.lives++;
  assert.ok(request(b, 0));
});

test("grenade evasion uses the visible prop and a walkable exit, not a predicted landing", () => {
  const f = scene(1);
  const { g, target, b } = f;
  const prop = release(f);
  g.grenades = [prop];
  const nav = createNav([], 40, 2);
  const start = { ...target };
  for (let tick = 0; prop.fuse > 0; tick++) {
    stepThrow(prop, g.world.obstacles, FIXED_DT);
    g.time += FIXED_DT;
    if (tick % 36 === 0 && !target.evade) {
      target.evade = hazardEscape(g, target);
      if (target.evade) {
        assert.ok(prop.fuse > 1);
        routeTo(g, nav, target, { ...target.evade, stop: 1 });
      }
    }
    if (target.evade) walkRoute(g, target, target.path[0], [], FIXED_DT);
  }
  assert.ok(distance(target, start) > 5);
  assert.ok(distance(target, prop.at) > 10 && distance(start, prop.at) < 6);
  const mate = soldier(4, b.team, prop.at.z);
  assert.equal(hazardEscape(g, mate), null);
  Object.assign(prop, { source: g.player, fuse: 1 });
  assert.equal(hazardEscape(g, mate), null);
  mate.team = -1;
  assert.ok(hazardEscape(g, mate));
  g.world.obstacles.push(box(prop.at.x / 2, prop.at.z, 0.25, 3, 5));
  assert.ok(!lineOfSight(sightPoint(g, mate), prop.at, g.world.obstacles));
  assert.equal(hazardEscape(g, mate), null);
});

test("a thrower advancing on their own live grenade turns away before crossing its blast radius", () => {
  const { g, b } = scene();
  Object.assign(b, { moving: true, motionX: 0, motionZ: -1 });
  const prop = { source: b, at: { x: 0, y: 0.18, z: -12 }, fuse: 1.3 };
  g.grenades = [prop];
  assert.ok(hazardEscape(g, b).z > b.z);
  b.motionZ = 1;
  assert.equal(hazardEscape(g, b), null);
});

test("a player can back out or walk into reach and return a real AI throw at melee contact", () => {
  for (const counter of [false, true]) {
    const f = scene();
    const { g, p, b } = f;
    Object.assign(p, motionState(), {
      yaw: Math.PI,
      pitch: 0,
      grounded: true,
      vx: 0,
      vy: 0,
      vz: 0,
      stamina: 100,
      staminaDelay: 0,
      ads: 0,
      sprint: 0,
      gait: 0,
      grenades: 0,
    });
    const input = { keys: new Set(), jumpBuffer: 0 };
    prepare(f);
    const prop = observe(f, 0.49);
    g.grenades.push(prop);
    let warned,
      swing,
      threatened = false;
    while (prop.fuse > 0) {
      const notice = nearbyFrag(g);
      if (notice && !warned) warned = g.time;
      if (warned && g.time > warned + 0.25 && !swing)
        input.keys.add(counter ? "KeyW" : "KeyS");
      if (counter && notice?.canReturn && !swing) {
        swing = g.time;
        input.keys.clear();
        p.meleeTime = STRIKE;
      }
      moveFoot(p, input, FIXED_DT, 1, [], "pavement", 0, () => {});
      if (swing && g.time >= swing + CONTACT_AT && prop.source !== p) {
        const before = prop.fuse;
        assert.ok(returnFrag(g));
        assert.equal(prop.fuse, before);
        assert.ok(prop.fuse > 0.75);
      }
      stepThrow(prop, [], FIXED_DT);
      if (prop.counter && hazardEscape(g, b)) threatened = true;
      g.time += FIXED_DT;
    }
    assert.ok(warned && distance(p, prop.at) > 10);
    assert.equal(prop.source, counter ? p : b);
    assert.equal(threatened, counter);
    assert.equal(p.grenades, 0);
  }
});

test("a visible grenade can buy time on an armed circuit without killing its technician", () => {
  function attempt(carryFrag) {
    const { g, b, target } = scene(1);
    const panel = { id: "A", x: 0, y: 0, z: -24 };
    g.world.points = [panel];
    Object.assign(g, {
      mode: "breakthrough",
      attack: 1,
      stage: 0,
      remaining: 120,
      stats: {},
    });
    startBlackout(g);
    Object.assign(panel.panel, { state: "armed", left: 18 });
    if (!carryFrag) b.fragLife = b.lives;
    const nav = createNav([], 40, 2);
    let progress = 0,
      escape,
      thrown;
    for (let i = 0; i < 4.1 / FIXED_DT; i++) {
      g.time += FIXED_DT;
      trackContact(g, b);
      const prop = screenOrders(g);
      if (prop) {
        thrown = prop;
        g.grenades.push(prop);
      }
      if (i % 36 === 0 && !target.evade) {
        target.evade = hazardEscape(g, target);
        if (target.evade) {
          escape = g.time;
          routeTo(g, nav, target, { ...target.evade, stop: 1 });
        }
      }
      if (target.evade) walkRoute(g, target, target.path[0], [], FIXED_DT);
      if (thrown && thrown.fuse > 0) stepThrow(thrown, [], FIXED_DT);
      blackoutStep(
        g,
        FIXED_DT,
        () => true,
        () => false,
        90,
        3,
      );
      progress = Math.max(progress, panel.panel.work);
    }
    return {
      state: panel.panel.state,
      progress,
      escape,
      thrown,
      range: thrown && distance(target, thrown.at),
    };
  }
  const control = attempt(false),
    challenged = attempt(true);
  assert.equal(control.state, "online");
  assert.equal(control.escape, undefined);
  assert.ok(challenged.escape && challenged.thrown.fuse <= 0);
  assert.ok(challenged.progress > 0.5 && challenged.progress < 1);
  assert.equal(challenged.state, "armed");
  assert.ok(challenged.range > 10);
});

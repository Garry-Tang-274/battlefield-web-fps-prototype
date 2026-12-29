import test from "node:test";
import assert from "node:assert/strict";
import { box, distance, lineOfSight } from "../src/core.js";
import { FIXED_DT } from "../src/config.js";
import { newBroadside } from "../src/broadside.js";
import { home, newSignal } from "../src/signal-run.js";
import { screenOrders } from "../src/squad-screen.js";
import { releaseSmoke, smokeStep, screened } from "../src/smoke.js";
import { stepThrow } from "../src/throw.js";

function fixture(team = 1, x = 0) {
  const man = (id, z) => ({
    id,
    team,
    x,
    y: 0,
    z,
    alive: true,
    lives: 1,
    duck: 0,
    lastFired: -99,
    lastDamage: -99,
  });
  const down = { ...man(0, 0), alive: false };
  const medic = { ...man(1, 4), assisting: down, assistTime: 0 };
  const b = man(2, 5);
  b.x -= 2;
  const threat = { kind: "sight", x, y: 1.45, z: -25, time: 12, until: 15.6 };
  b.recalled = threat;
  const p = {
    team: 1,
    x: 24,
    y: 0,
    z: 24,
    offsetX: 0,
    offsetZ: 0,
    eye: 1.7,
    yaw: 0,
    pitch: 0,
    lastShot: -99,
  };
  const g = {
    time: 12,
    mode: "conquest",
    teamSize: 32,
    bots: [down, medic, b],
    player: p,
    world: { obstacles: [], points: [] },
    grenades: [],
    smoke: [],
  };
  return { g, b, down, medic, p, threat };
}

function windup(g, b) {
  assert.equal(screenOrders(g), null);
  assert.ok(
    b.screenCast && !b.screenCast.sent && Number.isFinite(b.screenCast.pitch),
  );
  g.time += 0.46;
  assert.equal(screenOrders(g), null);
  g.time += 0.03;
}
function throwFor(g, b) {
  windup(g, b);
  const prop = screenOrders(g);
  assert.ok(
    prop.smoke && prop.source === b && prop.fuse > 1 && !g.smoke.length,
  );
  assert.ok(b.screenCast.sent);
  g.time += 0.36;
  assert.equal(screenOrders(g), null);
  assert.equal(b.screenCast, null);
  return prop;
}

test("both teams protect a real rescue with a visible, physical canister instead of instant cover", () => {
  for (const team of [1, -1]) {
    const { g, b, down, threat } = fixture(team);
    const prop = throwFor(g, b);
    while (prop.fuse > 0) stepThrow(prop, g.world.obstacles, FIXED_DT);
    assert.ok(prop.bounces > 0 && distance(prop.at, down) > 6);
    releaseSmoke(g, prop.at, true);
    g.time += 1;
    smokeStep(g);
    const eye = { ...down, y: 1.08 };
    assert.ok(screened(g, eye, threat));
    assert.ok(lineOfSight(eye, threat, g.world.obstacles));
    assert.ok(!screened(g, eye, { ...eye, z: -2 }));
  }
});

test("no assistance without a rescue or a recent observation; a fresh sound is frozen, not followed", () => {
  for (const tweak of [
    ({ medic }) => (medic.assisting = null),
    ({ medic }) => (medic.assistTime = 1.4),
    ({ b }) => (b.recalled = null),
    ({ threat }) => (threat.time -= 1.5),
    ({ threat }) => {
      threat.kind = "sound";
      threat.time -= 0.9;
    },
    ({ threat }) => (threat.z = -8),
    ({ g }) => g.world.obstacles.push(box(0, -17, 12, 4, 1)),
    ({ g }) => g.world.obstacles.push(box(0, 2, 12, 4, 1)),
    ({ g }) => {
      releaseSmoke(g, { x: 0, y: 0, z: -8 });
      g.time += 0.65;
      smokeStep(g);
    },
    ({ b }) => (b.reloadTime = 0.45),
    ({ b }) => (b.passenger = {}),
  ]) {
    const f = fixture();
    tweak(f);
    screenOrders(f.g);
    assert.ok(!f.b.screenCast);
  }
  const { g, b, threat } = fixture();
  threat.kind = "sound";
  windup(g, b);
  b.recalled = { ...threat, x: 28 };
  const prop = screenOrders(g);
  assert.ok(prop.v.x < 4 && prop.v.z < -14);
});

test("thrower yields to a new hazard, a casualty, a closing gate, a replacement worker or a completed rescue", () => {
  for (const change of [
    ({ g }) => g.world.obstacles.push(box(0, -4, 10, 4, 1)),
    ({ b }) => (b.evade = { until: 44 }),
    ({ b }) => (b.alive = false),
    ({ b }) => (b.pressure = 0.75),
    ({ b }) => (b.operating = true),
    ({ medic }) => (medic.assisting = null),
    ({ g }) => {
      g.smoke.push({ x: 0, y: 1.25, z: -8, radius: 4, density: 1 });
    },
  ]) {
    const f = fixture();
    windup(f.g, f.b);
    change(f);
    assert.equal(screenOrders(f.g), null);
    assert.equal(f.b.screenCast, null);
    assert.ok(!f.b.screenLife);
  }
});

test("a friendly does not screen the player's active firing lane or spend reserved radio capacity", () => {
  for (const change of [
    ({ p }) => Object.assign(p, { x: 0, z: 20, ads: 1 }),
    ({ p, g }) => Object.assign(p, { x: 0, z: 20, lastShot: g.time - 0.23 }),
    ({ p }) => Object.assign(p, { x: 6, z: 14, prepare: { smoke: true } }),
    ({ g, p }) =>
      g.grenades.push({ smoke: true, source: p, at: { x: 8, z: 10 } }),
    ({ g }) => {
      g.radio = { flight: { kind: "screen", sent: 0, sites: new Array(5) } };
      g.grenades.push({ smoke: true }, { smoke: true });
    },
  ]) {
    const f = fixture();
    windup(f.g, f.b);
    change(f);
    assert.equal(screenOrders(f.g), null);
    assert.equal(f.b.screenCast, null);
  }
  const { g, b, p } = fixture(-1);
  Object.assign(p, { x: 0, z: 20, ads: 1 });
  assert.ok(throwFor(g, b));
});

test("a teammate can cover the player while treating a casualty or being revived", () => {
  for (const saving of [true, false]) {
    const { g, p, b, medic, down } = fixture();
    medic.assisting = null;
    Object.assign(p, {
      x: 0,
      z: saving ? 2 : 0,
      dead: !saving,
      rescuing: saving ? down : null,
      medic: saving ? null : medic,
      aid: 0,
    });
    assert.ok(throwFor(g, b));
  }
});

test("one canister per life, separate team clocks, and a shared local exclusion area", () => {
  const { g, b } = fixture();
  throwFor(g, b);
  const second = fixture(1, 37),
    other = fixture(-1, 0);
  g.bots.push(...second.g.bots, ...other.g.bots);
  screenOrders(g);
  assert.ok(!second.b.screenCast && !other.b.screenCast);
  const far = fixture(-1, -32);
  g.bots.push(...far.g.bots);
  g.time += 0.34;
  far.threat.time = g.time;
  assert.ok(throwFor(g, far.b));
  g.time += 33;
  b.recalled = { ...b.recalled, time: g.time, until: g.time + 3 };
  screenOrders(g);
  assert.ok(!b.screenCast);
  b.lives++;
  g.time += 0.34;
  assert.ok(throwFor(g, b));
});

function retreat(team, player = false) {
  const f = fixture(team);
  const { g, b, p, medic, threat } = f;
  medic.assisting = null;
  const runner = player ? p : medic;
  Object.assign(runner, { x: 0, z: 7 * team, underFire: 1 });
  b.z = runner.z + 5 * team;
  threat.z = runner.z - 25 * team;
  g.mode = "signal";
  g.signal = { ...newSignal(), carrier: runner, side: team };
  return { ...f, runner };
}

test("a real smoke throw screens pursuit without blinding either courier's route home", () => {
  for (const team of [1, -1]) {
    const { g, b, runner, threat } = retreat(team);
    const prop = throwFor(g, b);
    while (prop.fuse > 0) stepThrow(prop, g.world.obstacles, FIXED_DT);
    releaseSmoke(g, prop.at, true);
    g.time += 2;
    smokeStep(g);
    const chest = { ...runner, y: 1.08 };
    assert.ok(screened(g, chest, threat));
    assert.ok(!screened(g, chest, { ...home(team), y: 1.08 }));
  }
  const { g, b } = retreat(1, true);
  windup(g, b);
  assert.equal(b.screenCast.kind, "relay");
  assert.ok(screenOrders(g).smoke);
});

test("no smoke on the return lane, at the ring, from the volunteer or after losing possession", () => {
  for (const change of [
    ({ b }) => (b.recalled = null),
    ({ runner }) => (runner.underFire = 0),
    ({ b, runner, threat }) => {
      b.z += 31;
      runner.z += 31;
      threat.z += 31;
    },
    ({ b, runner, threat }) => {
      b.z = runner.z - 5;
      threat.z = runner.z + 25;
    },
    ({ g, b }) => (g.signal.receiver = b.id),
  ]) {
    const f = retreat(1, true);
    change(f);
    screenOrders(f.g);
    assert.ok(!f.b.screenCast);
  }
  for (const carrier of [null, "mate"]) {
    const { g, b, medic } = retreat(1, true);
    windup(g, b);
    g.signal.carrier = carrier ? medic : null;
    assert.equal(screenOrders(g), null);
    assert.equal(b.screenCast, null);
    assert.equal(g.screenPlan.ready[1], 0);
    assert.ok(!b.screenLife);
  }
});

function uplink(team = 1) {
  const f = fixture(team);
  const { g, b, medic, threat } = f;
  Object.assign(medic, { assisting: null, underFire: 1, z: -9 * team });
  b.z = medic.z + 5 * team;
  threat.z = medic.z - 25 * team;
  Object.assign(g, {
    mode: "broadside",
    teamSize: 6,
    broadside: newBroadside(6),
  });
  const link = g.broadside.lanes[0];
  Object.assign(link, { carrier: medic, side: team, phase: "run" });
  return { ...f, link };
}

test("both sides screen a pinned carrier near the single link line, including a player rigging under observation", () => {
  for (const team of [1, -1]) {
    const { g, b } = uplink(team);
    const prop = throwFor(g, b);
    assert.ok(prop.v.z * team < 0);
    assert.equal(g.screenPlan.ready[team], 12.49 + 28);
  }
  const { g, b, p, link, medic } = uplink();
  Object.assign(p, { x: 0, z: -14, operating: true });
  link.carrier = p;
  medic.underFire = 0;
  windup(g, b);
  assert.equal(b.screenCast.kind, "link");
  assert.ok(screenOrders(g).smoke);
});

test("no automatic uplink smoke: require a threat, pressure or work, a nearby line and a carrier through release", () => {
  for (const change of [
    ({ b }) => (b.recalled = null),
    ({ medic }) => (medic.z = -4),
    ({ medic }) => (medic.underFire = 0),
    ({ g }) => (g.teamSize = 16),
  ]) {
    const f = uplink();
    change(f);
    screenOrders(f.g);
    assert.ok(!f.b.screenCast);
  }
  const { g, b, link } = uplink();
  windup(g, b);
  link.carrier = null;
  assert.equal(screenOrders(g), null);
  assert.equal(b.screenCast, null);
  assert.equal(g.screenPlan.ready[1], 0);
  assert.ok(!b.screenLife);
});

test("panel assignments and pressured advances compete for finite screens, not routine patrols", () => {
  for (const kind of ["panel", "push"]) {
    const { g, medic, b } = fixture();
    const q = {
      x: 0,
      z: 0,
      radius: 8,
      owner: -1,
      panel: { state: "online", x: 0, z: 0 },
    };
    Object.assign(g, {
      mode: "breakthrough",
      front: {},
      blackout: kind === "panel" ? {} : null,
    });
    Object.assign(medic, {
      assisting: null,
      moving: true,
      motionX: 0,
      motionZ: -1,
      post: q,
    });
    screenOrders(g);
    assert.ok(!b.screenCast);
    if (g.blackout) medic.panelJob = { q, role: "operator" };
    else medic.underFire = 1;
    g.time += 0.34;
    windup(g, b);
    assert.equal(b.screenCast.kind, kind);
    assert.ok(screenOrders(g));
  }
});

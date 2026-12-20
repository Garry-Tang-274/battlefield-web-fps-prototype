import assert from "node:assert/strict";
import test from "node:test";
import {
  box,
  castWorld,
  createNav,
  distance,
  surfaceHeight,
} from "../src/core.js";
import { FIXED_DT, GEAR } from "../src/config.js";
import { routeTo, walkRoute } from "../src/steering.js";
import {
  coverDuty,
  coverVolley,
  requestCoverFire,
  trimCoverFire,
} from "../src/cover-fire.js";

function field() {
  const walls = [box(0, -31, 14, 3.2, 2)];
  const origin = { x: 0, y: 1.7, z: 0 };
  const dir = { x: 0, y: 0, z: -1 };
  const env = castWorld(origin, dir, walls, 100, 0, surfaceHeight);
  const trace = { length: env.distance, env };
  const g = {
    mode: "conquest",
    teamSize: 32,
    columns: {},
    time: 1,
    player: { x: 0, y: 0, z: 0, eye: 1.7 },
    bots: [],
    smoke: [],
    world: { limit: 80, obstacles: walls, mobile: [], navigable: walls },
    order: { kind: "guard", x: 12, z: 3, until: 38 },
  };
  function add(x, id = "ar", squad = 0) {
    const gun = GEAR.find((w) => w.id === id);
    const b = {
      x,
      y: 0,
      z: 0,
      id: g.bots.length,
      team: 1,
      alive: true,
      lives: 3,
      squad,
      gun,
      mag: gun.mag,
      health: 100,
      burst: 0,
      reaction: 0,
      shotTime: 0,
      burstPause: 0,
      coverTime: 0,
      pressure: 0,
      navTime: 1,
      path: [],
      stalled: 0,
      slot: 1,
    };
    g.bots.push(b);
    return b;
  }
  const request = (nav) => requestCoverFire(g, origin, dir, trace, nav);
  return { g, add, walls, request, origin, dir, trace };
}

test("cover uses only two local squadmates, without looking up unseen hostiles or changing T", () => {
  const { g, add, request, trace } = field();
  const a = add(-3),
    b = add(4, "smg");
  const sniper = add(-11, "dmr"),
    other = add(2, "ar", 1);
  const order = g.order;
  const before = structuredClone(g.bots);
  const hostile = {
    team: -1,
    get x() {
      throw Error("must not read hidden actor");
    },
    get alive() {
      throw Error("must not inspect enemy state");
    },
  };
  g.bots.push(hostile);
  trace.target = hostile;
  trace.length = 24;
  const call = request();
  assert.deepEqual(
    call.shooters.map((s) => s.id),
    [a.id, b.id],
  );
  assert.deepEqual(g.bots.slice(0, 4), before);
  assert.equal(call.until, 5.5);
  g.coverFire = call;
  assert.equal(coverDuty(g, sniper), null);
  assert.equal(coverDuty(g, other), null);
  assert.equal(coverDuty(g, hostile), null);
  const s = coverDuty(g, a);
  trace.length = 14;
  a.track = { x: 20, z: 20 };
  g.time = 2;
  assert.deepEqual(coverVolley(g, a, s, false, 0, FIXED_DT).to, {
    x: 0,
    y: 1.7,
    z: -24,
  });
  assert.equal(g.order, order);
  assert.deepEqual([sniper, other], before.slice(2));
});

test("no clear order on sky, an ally, a hull, smoke, an intervening wall or a distant post", () => {
  for (const change of [
    ({ trace }) => (trace.env = null),
    ({ trace }) => (trace.target = { team: 1 }),
    ({ trace }) => (trace.env.collider.vehicle = {}),
    ({ trace }) => (trace.length = 4),
    ({ g }) => g.smoke.push({ x: 0, y: 1.5, z: -12, density: 1, radius: 4 }),
    ({ walls }) => walls.push(box(0, -8, 18, 4, 1)),
    ({ g }) => (g.player.dead = true),
    ({ g }) => (g.mode = "training"),
    ({ b }) => (b.x = 53),
    ({ b }) => (b.z = 36),
    ({ b }) => (b.mag = 1),
  ]) {
    const f = field();
    const b = f.add(-3);
    change({ ...f, b });
    assert.equal(f.request(), null);
    assert.equal(f.g.coverFire, undefined);
    assert.equal(f.g.order.kind, "guard");
  }
});

test("compact games use the same two followers; a floor mark covers the crossing at chest height", () => {
  const { g, origin, add } = field();
  g.teamSize = 6;
  g.columns = null;
  add(-4);
  add(8, "smg").alive = false;
  add(2);
  const length = Math.hypot(19, origin.y);
  const dir = { x: 0, y: -origin.y / length, z: -19 / length };
  const env = castWorld(origin, dir, g.world.obstacles, 100, 0, surfaceHeight);
  const call = requestCoverFire(g, origin, dir, { length: env.distance, env });
  assert.deepEqual(
    call.shooters.map((s) => s.id),
    [0],
  );
  assert.ok(call.y > 1 && call.y < 1.4);
  assert.ok(Math.abs(call.z + 19) < 0.3);
});

test("rescue, transport, panel work, a close threat, a throw and danger preempt a mission", () => {
  for (const change of [
    (g, b) => (b.assisting = {}),
    (g, b) => (g.player.medic = b),
    (g, b) => (b.passenger = {}),
    (g, b) => (b.insertion = {}),
    (g, b) => (b.rampGoal = {}),
    (g, b) => (g.signal = { carrier: b }),
    (g, b) => {
      g.salvage = {};
      b.haul = 1;
    },
    (g, b) => (b.runner = true),
    (g, b) => (b.operating = true),
    (g, b) => (b.panelJob = { role: "operator" }),
    (g, b) => (b.panelJob = { role: "reserve" }),
    (g, b) => (b.screenCast = {}),
    (g, b) => (b.arc = 0.2),
    (g, b) => (b.evade = { until: 4 }),
    (g, b) => (b.recalled = { kind: "sight", x: -3, z: -7, time: 1 }),
    (g, b) => (b.underFire = 0.1),
    (g, b) => (b.pressure = 0.54),
    (g, b) => (b.reloadTime = 0.8),
    (g, b) => (b.alive = false),
  ]) {
    const { g, add, request } = field();
    const b = add(-3);
    g.coverFire = request();
    assert.ok(coverDuty(g, b));
    change(g, b);
    assert.equal(coverDuty(g, b), null);
    assert.equal(g.coverFire, null);
    assert.equal(request(), null);
    assert.equal(g.order.kind, "guard");
  }
});

test("hold fire through turning and cooldown, then climb with recoil and release a dry rifle", () => {
  const { g, add, request } = field();
  const b = add(4);
  b.mag = 4;
  const order = (g.coverFire = request());
  const s = coverDuty(g, b);
  const shoot = (moving = false, delta = 0) =>
    coverVolley(g, b, s, moving, delta, FIXED_DT);
  assert.equal(shoot(), null);
  g.time = 2;
  assert.equal(shoot(true), null);
  assert.equal(shoot(false, 0.6), null);
  for (const k of ["shotTime", "burstPause", "reaction", "reloadTime"]) {
    b[k] = 0.3;
    assert.equal(shoot(), null);
    b[k] = 0;
  }
  const first = shoot();
  assert.equal(first.rhythm.interval, b.gun.interval);
  assert.equal(b.mag, 4); // fireInfantry, not the planner, consumes the round.
  b.mag--;
  g.time += first.rhythm.interval;
  assert.ok(shoot().to.y > first.to.y);
  assert.equal(order.shots, 2);
  b.mag = 0;
  trimCoverFire(g);
  assert.equal(g.coverFire, null);
  assert.equal(b.navTime, 0);
  assert.equal(b.mag, 0);
});

test("marksman cannot bank a warning through a crossing ally, a closing gate or smoke", () => {
  const { g, add, request, walls } = field();
  const b = add(4, "dmr");
  const friend = add(14, "ar", 1);
  g.coverFire = request();
  const s = coverDuty(g, b);
  const attempt = () => {
    g.time += FIXED_DT;
    return coverVolley(g, b, s, false, 0, FIXED_DT);
  };
  g.time = 1.8;
  for (let i = 0; i < 60; i++) assert.equal(attempt(), null);
  assert.ok(b.sightHold > 0.7);
  Object.assign(friend, { x: 2, z: -15 });
  assert.equal(attempt(), null);
  assert.equal(b.sightHold, 0);
  friend.x = 14;
  b.shotTime = 0;
  for (let i = 0; i < 60; i++) assert.equal(attempt(), null);
  walls.push(box(2, -15, 3, 3, 1));
  assert.equal(attempt(), null);
  assert.equal(b.sightHold, 0);
  walls.pop();
  b.shotTime = 0;
  g.smoke.push({ x: 2, y: 1.5, z: -15, radius: 4, density: 1 });
  assert.equal(attempt(), null);
  assert.equal(b.sightHold, 0);
  assert.equal(g.coverFire.shots, 0);
  g.smoke.length = b.shotTime = 0;
  for (let i = 0; i < 73; i++) if (attempt()) break;
  assert.equal(g.coverFire.shots, 1);
});

test("a real short sidestep can open a firing lane; expiry or X returns control to T", () => {
  const { g, add, request, walls } = field();
  const b = add(-4);
  const start = { ...b };
  walls.push(box(-3.47, -4, 1, 3, 1));
  assert.equal(request(), null);
  const nav = createNav(walls, 42);
  const order = g.order;
  g.coverFire = request(nav);
  const s = coverDuty(g, b, nav);
  assert.ok(s.move && distance(s.move, b) < 3);
  assert.equal(distance(b, start), 0);
  routeTo(g, nav, b, s.move);
  for (let i = 0; i < 120 && s.move; i++) {
    g.time += FIXED_DT;
    walkRoute(g, b, b.path[0], walls, FIXED_DT);
    coverDuty(g, b, nav);
  }
  assert.equal(s.move, null);
  assert.ok(distance(b, start) > 1 && distance(b, start) < 3);
  g.time += 0.8;
  assert.ok(coverVolley(g, b, s, false, 0, FIXED_DT));
  g.coverFire.until = g.time;
  trimCoverFire(g);
  assert.equal(g.coverFire, null);
  assert.deepEqual(b.path, []);
  assert.equal(b.dest, null);
  assert.equal(g.order, order);
});

test("a prolonged interruption ends the burst; a crossing friend never becomes the new point", () => {
  const { g, add, request } = field();
  const b = add(4);
  const friend = add(-4, "ar", 1);
  g.coverFire = request();
  const s = coverDuty(g, b);
  g.time = 2;
  const shoot = () => coverVolley(g, b, s, false, 0, FIXED_DT);
  const first = shoot();
  assert.equal(s.burst, 1);
  Object.assign(friend, { x: 2, z: -15 });
  g.time += 0.12;
  assert.equal(shoot(), null);
  assert.equal(g.coverFire.shots, 1);
  friend.x = 9;
  g.time += 0.29;
  b.shotTime = 0;
  assert.equal(coverDuty(g, b), s);
  assert.deepEqual(shoot().to, first.to);
  assert.equal(g.coverFire.shots, 2);
  // With no walkable alternative, don't tie up the shooter indefinitely.
  friend.x = 2;
  assert.equal(shoot(), null);
  g.time += 0.29;
  assert.equal(coverDuty(g, b), null);
  assert.equal(g.coverFire, null);
});

test("when an ally stops in the lane, step far enough for the whole next burst", () => {
  const { g, add, request, walls, trace } = field();
  trace.target = { team: -1 };
  trace.length = 22;
  const nav = createNav(walls, 42);
  const b = add(-4);
  const friend = add(4, "ar", 1);
  g.coverFire = request(nav);
  const s = coverDuty(g, b, nav);
  g.time = 2;
  const shoot = () => coverVolley(g, b, s, false, 0, FIXED_DT);
  const first = shoot();
  Object.assign(friend, { x: -3, z: -5.5 });
  g.time += first.rhythm.interval;
  assert.equal(shoot(), null);
  g.time += 0.29;
  b.shotTime = 0;
  assert.equal(coverDuty(g, b, nav), s);
  assert.ok(s.move);
  routeTo(g, nav, b, s.move);
  for (let i = 0; i < 120 && s.move; i++) {
    g.time += FIXED_DT;
    walkRoute(g, b, b.path[0], walls, FIXED_DT);
    coverDuty(g, b, nav);
  }
  assert.equal(s.move, null);
  let lastY = 0;
  for (let i = 0; i < first.rhythm.count; i++) {
    const shot = shoot();
    assert.ok(shot && shot.to.y > lastY, "lost clearance during recoil");
    lastY = shot.to.y;
    g.time += shot.rhythm.interval;
  }
  assert.equal(s.burst, 0);
});

test("the order cannot survive its deadline or be inherited by the next life", () => {
  const { g, add, request } = field();
  const a = add(-3);
  const b = add(4, "smg");
  g.coverFire = request();
  coverDuty(g, a);
  a.lives++;
  a.navTime = 0.91;
  trimCoverFire(g);
  assert.equal(a.navTime, 0.91);
  assert.deepEqual(
    g.coverFire.shooters.map((s) => s.id),
    [b.id],
  );
  g.time += 4.5;
  trimCoverFire(g);
  assert.equal(g.coverFire, null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { box, circleFree, createNav, distance } from "../src/core.js";
import { openGoal, routeTo, walkRoute } from "../src/steering.js";
import { FLEET } from "../src/vehicles.js";

// Railhead: stepping between the crate and two low barriers leaves room
// for boots, but no straight segment from the seam to a navigation cell.
function seam(mobile = []) {
  const walls = [
    box(18, -26, 2, 1.25, 1.5),
    box(17.875, -28, 2.25, 0.92, 0.66),
    box(20.125, -28, 2.25, 0.92, 0.66),
    box(11.5, -21, 3.01, 4.45, 13.23),
  ];
  const b = {
    x: 17.08,
    y: 0,
    z: -27.24,
    team: -1,
    slot: 2,
    alive: true,
    column: {},
    path: [],
    stalled: 0,
  };
  const g = {
    time: 0,
    teamSize: 16,
    mode: "breakthrough",
    attack: -1,
    front: {},
    player: {},
    bots: [b],
    world: { limit: 64, navigable: walls, mobile },
  };
  const goal = { x: 48, z: -46, stop: 1.4 };
  return {
    g,
    b,
    goal,
    walls: [...walls, ...mobile],
    nav: createNav(walls, 64, 2),
  };
}

for (const size of [6, 16]) {
  test(`a stranded ${size}v${size} soldier walks out of the seam without cutting through cover`, () => {
    const { g, b, goal, walls, nav } = seam();
    g.teamSize = size;
    if (size === 6) b.column = null;
    assert.ok(!nav.clear(b, nav.anchor(b, 3), [], 0.429));
    const start = { ...b };
    routeTo(g, nav, b, goal);
    assert.equal(distance(start, b), 0);
    assert.ok(b.path.length > 1);
    for (let i = 0; i < 12 / FIXED_DT; i++) {
      let next = b.path[0];
      if (next && distance(b, next) < 0.127) {
        b.path.shift();
        next = b.path[0];
      }
      walkRoute(g, b, next, walls, FIXED_DT);
      assert.ok(circleFree(b.x, b.z, 0.43, walls));
      g.time += FIXED_DT;
    }
    assert.ok(distance(b, goal) <= goal.stop);
  });
}

test("only blocked close formation posts move; a breach restores the original slot", () => {
  const { g, b, goal, walls, nav } = seam();
  g.teamSize = 6;
  b.column = null;
  b.id = 2;
  const inside = { x: 18, z: -26, stop: 1.25 };
  assert.equal(openGoal(g, b, goal, nav), goal);
  assert.ok(!circleFree(inside.x, inside.z, 0.43, walls));
  const post = openGoal(g, b, inside, nav);
  assert.ok(distance(post, inside) <= 9);
  assert.ok(circleFree(post.x, post.z, 0.43, walls));
  assert.equal(post.stop, inside.stop);
  for (const extra of [{ cache: true }, { doorPost: true }]) {
    const fixed = { ...inside, ...extra };
    assert.equal(openGoal(g, b, fixed, nav), fixed);
  }
  b.assisting = true;
  assert.equal(openGoal(g, b, inside, nav), inside);
  b.assisting = false;
  walls[0].disabled = true;
  nav.refresh(walls[0]);
  assert.equal(openGoal(g, b, inside, nav), inside);
});

test("closed exits don't produce a speculative route or an extra long search", () => {
  const { g, b, goal, nav } = seam([
    box(16, -27.25, 0.8, 2, 2),
    box(19.75, -27.25, 0.8, 2, 2),
  ]);
  let attempts = 0;
  const route = nav.route.bind(nav);
  nav.route = (...args) => {
    attempts++;
    return route(...args);
  };
  routeTo(g, nav, b, goal);
  assert.equal(attempts, 1);
  assert.deepEqual(b.path, []);
  assert.equal(b.x, 17.08);
  g.world.mobile.length = 0;
  routeTo(g, nav, b, goal);
  assert.ok(b.path.length > 1);
});

// Breakwater, centre road: during a pivot the conservative axis-aligned
// box can enclose walkers who have already yielded to the actual hull.
function pivot() {
  const v = {
    x: -0.015,
    z: -55.97,
    yaw: -0.46,
    chassis: FLEET.orca,
    obstacles: [],
  };
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw);
  const { halfWidth: w, halfLength: l, roof } = v.chassis;
  const hull = box(
    v.x,
    v.z,
    2 * (w * c - l * s),
    roof,
    2 * (l * c - w * s),
    0,
    { vehicle: v },
  );
  const b = {
    id: 17,
    team: -1,
    x: -2.5,
    y: 0,
    z: -56.99,
    alive: true,
    slot: 2,
    column: {},
    path: [],
    stalled: 0,
    navTime: 0,
  };
  const g = {
    mode: "conquest",
    teamSize: 16,
    player: {},
    time: 0,
    bots: [b],
    world: { mobile: [hull], navigable: [], limit: 100 },
  };
  const nav = createNav([], 100, 2),
    goal = { x: 6.43, z: -21.05, stop: 1.6 };
  const clearance = () => {
    const x = b.x - v.x,
      z = b.z - v.z;
    return Math.hypot(
      Math.max(0, Math.abs(c * x - s * z) - w),
      Math.max(0, Math.abs(s * x + c * z) - l),
    );
  };
  const tick = () => {
    if (b.navTime <= 0) {
      routeTo(g, nav, b, goal);
      b.navTime = 1.32;
    }
    if (b.path.length && distance(b, b.path[0]) < 0.127) b.path.shift();
    walkRoute(g, b, b.path[0], [hull, ...v.obstacles], FIXED_DT);
    b.navTime -= FIXED_DT;
    g.time += FIXED_DT;
  };
  return { g, v, b, goal, clearance, tick };
}

test("walkers clear a turned tank's box on foot and resume their route", () => {
  for (const at of [
    { x: -3.49, z: -55.04 },
    { x: -2.5, z: -56.99 },
  ]) {
    const { g, b, goal, clearance, tick } = pivot();
    Object.assign(b, at);
    assert.equal(circleFree(b.x, b.z, 0.43, g.world.mobile), false);
    assert.ok(clearance() > 0.43);
    for (let i = 0; i < 14 / FIXED_DT; i++) {
      const before = { ...b };
      tick();
      if (!i) assert.equal(b.path.length, 0);
      assert.ok(clearance() >= 0.43);
      assert.ok(distance(before, b) <= FIXED_DT * 6.1);
    }
    assert.ok(distance(b, goal) < goal.stop);
  }
});

test("a real hull face, closed corner or aid task is never a free pass", () => {
  for (const arrange of [
    ({ v, b }) => {
      b.x = v.x;
      b.z = v.z;
    },
    ({ v, b }) => {
      v.obstacles.push(
        box(b.x - 0.94, b.z, 1, 2, 5),
        box(b.x, b.z - 0.94, 5, 2, 1),
      );
    },
    ({ b }) => {
      b.assistTime = 0.8;
    },
  ]) {
    const sample = pivot();
    arrange(sample);
    const before = { ...sample.b };
    for (let i = 0; i < 60; i++) sample.tick();
    assert.equal(distance(sample.b, before), 0);
  }
});

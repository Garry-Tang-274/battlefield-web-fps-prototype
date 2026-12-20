import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { box, circleFree, createNav, distance } from "../src/core.js";
import { routeTo, walkRoute } from "../src/steering.js";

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

test("a stranded soldier walks out of the seam and rejoins the route without cutting through cover", () => {
  const { g, b, goal, walls, nav } = seam();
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

import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  createNav,
  distance,
  lineOfSight,
  rng,
  surfaceHeight,
} from "../src/core.js";
import { sections } from "../src/breach.js";
import { MAPS } from "../src/maps.js";
import { motionState, moveFoot } from "../src/movement.js";
import { chooseSpawn, deployHeading, spawnFocus } from "../src/tactics.js";

// Local collision geometry of the two Railhead starts: the south end of
// the central container, and the staggered barriers above East Platform.
function yard(
  mode,
  obstacles = [
    box(-3, 27, 5, 3.1, 8),
    box(3.44, 33, 1.53, 1.578, 1.53),
    box(4.98, 33.16, 1.37, 1.052, 1.37),
    box(26, 35, 5, 3.1, 10),
    ...sections(22, 48, 9).map((s) => s.collider),
    ...sections(32, 46, 6, true).map((s) => s.collider),
  ],
) {
  const g = {
    mode,
    attack: 1,
    teamSize: 6,
    stage: 0,
    player: { dead: true },
    bots: [],
    world: { points: MAPS.railhead.points, fleet: [], obstacles, mobile: [] },
  };
  return { g, nav: createNav(obstacles, 80) };
}

function walkForward(g, start) {
  const p = {
    ...motionState(),
    ...start,
    y: surfaceHeight(start.x, start.z),
    yaw: deployHeading(g, start, 1),
    vx: 0,
    vy: 0,
    vz: 0,
    eye: 1.7,
    stamina: 100,
    staminaDelay: 0,
    ads: 0,
    sprint: 0,
    grounded: true,
    gait: 0,
  };
  const input = { keys: new Set(["KeyW"]), jumpBuffer: 0 };
  for (let step = 0; step < 240; step++) {
    moveFoot(p, input, 1 / 120, 1, g.world.obstacles, "pavement", 0, () => {});
  }
  return distance(start, p);
}

test("close-quarter starts and reinforcements have a real exit without skipping the post", () => {
  for (const mode of ["skirmish", "breakthrough"]) {
    const { g, nav } = yard(mode);
    const post = spawnFocus(g, 1);
    for (const initial of [true, false]) {
      const positions = new Set();
      for (let i = 1; i <= 24; i++) {
        const start = chooseSpawn(g, nav, 1, 0, initial, null, rng(i));
        assert.ok(start && distance(start, post) < 14);
        positions.add([start.x, start.z].join(","));
        assert.ok(walkForward(g, start) >= 8, mode + " seed " + i);
      }
      assert.ok(positions.size >= 3);
    }
  }
});

test("a contested return keeps a way out and avoids close lines of fire", () => {
  const { g, nav } = yard("skirmish");
  for (const z of [0, 6]) {
    const foe = { alive: true, team: -1, x: 1, z, y: 0 };
    g.bots = [foe];
    const eye = { ...foe, y: 1.45 };
    assert.ok(lineOfSight({ x: 2, y: 1.5, z: 26 }, eye, g.world.obstacles));
    for (let i = 1; i <= 24; i++) {
      const start = chooseSpawn(g, nav, 1, 0, false, null, rng(i));
      assert.ok(start && distance(start, foe) >= 22);
      // The rear ring can also place the player outside the 42 m check.
      if (z === 6 || distance(start, foe) < 42)
        assert.ok(!lineOfSight(start, eye, g.world.obstacles));
      assert.ok(walkForward(g, start) >= 2);
    }
  }
});

test("an overrun compact front falls back to the team's own rear when sides swap", () => {
  const { g, nav } = yard("breakthrough", []);
  g.attack = -1;
  for (const team of [1, -1]) {
    const post = spawnFocus(g, team),
      goal = g.world.points[0];
    const t = 10 / distance(post, goal);
    g.bots = Array.from({ length: 6 }, (_, i) => ({
      team: -team,
      alive: true,
      x: post.x + (goal.x - post.x) * t + (i - 2.5) * 4,
      y: 0,
      z: post.z + (goal.z - post.z) * t,
    }));
    const member = team === 1 ? null : { team };
    const at = chooseSpawn(g, nav, team, 0, false, null, rng(9), member);
    assert.ok(at);
    assert.equal(at.z, team === 1 ? -66 : 66);
  }
});

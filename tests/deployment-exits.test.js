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
import {
  chooseSpawn,
  deployHeading,
  flankPost,
  frontAnchor,
  spawnFocus,
} from "../src/tactics.js";
import {
  approachLens,
  approachSpawn,
  closePosts,
  previewRoute,
} from "../src/reentry.js";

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

test("the train and winches split only the intended file on the intended side", () => {
  for (const [map, stage, sign, post] of [
    [MAPS.railhead, 2, 1, { x: -27, z: 3 }],
    [MAPS.shipbreak, 0, -1, { x: -31, z: 0 }],
  ]) {
    for (const attack of [1, -1]) {
      const g = { stage, attack, world: { points: map.points } };
      const team = sign * attack;
      for (const lane of [-1, 0])
        assert.deepEqual(frontAnchor(g, team, lane), post);
      assert.ok(distance(frontAnchor(g, team, 1), post) > 18);
      assert.deepEqual(frontAnchor(g, -team, 1), frontAnchor(g, -team));
    }
  }
});

test("every compact sector offers a distinct flank on our side at the original staging range", () => {
  const { g } = yard("breakthrough", []);
  for (const map of Object.values(MAPS)) {
    g.world.map = map;
    g.world.points = map.points.map((q) => ({ ...q }));
    for (g.attack of [1, -1]) {
      for (g.stage of [0, 1, 2]) {
        const q = g.world.points[g.stage];
        const [main, side] = closePosts(g);
        assert.deepEqual(main.point, spawnFocus(g, 1));
        assert.equal(main.value, "base");
        assert.deepEqual(side.point, flankPost(g));
        assert.equal(side.value, "flank:" + q.id);
        assert.ok(distance(side.point, main.point) > 18);
        const range = g.attack === 1 ? 30 : 25;
        assert.ok(Math.abs(distance(side.point, q) - range) < 1e-6);
        assert.ok(distance(side.point, frontAnchor(g, -1)) > range);
        assert.match(side.detail, new RegExp(range + " m$"));
      }
      g.stage = 3;
      assert.deepEqual(closePosts(g), []);
    }
  }
  g.stage = 0;
  const q = g.world.points[0];
  q.panel = { x: flankPost(g).x - 5, z: flankPost(g).z };
  assert.equal(closePosts(g)[1].detail, "东 E · 5 m");
  assert.deepEqual(closePosts({ ...g, teamSize: 32 }), []);
  assert.deepEqual(closePosts({ ...g, mode: "conquest" }), []);
});

test("the map estimates a walk around cover and takes a newly opened shortcut", () => {
  const wall = box(0, 0, 28, 2, 1);
  const { g, nav } = yard("breakthrough", [wall]);
  g.stats = { deaths: 1 };
  g.world.colliders = [wall];
  const q = { x: 0, z: -15 };
  g.world.points = [q];
  const post = { x: 0, z: 15, flank: true };
  const around = previewRoute(g, nav, post);
  assert.deepEqual(around.points[0], approachSpawn(g, nav, post));
  assert.ok(around.metres > 30 && around.points.length > 2);
  for (let i = 1; i < around.points.length; i++)
    assert.ok(nav.clear(around.points[i - 1], around.points[i]));
  wall.disabled = true;
  nav.refresh(wall);
  const direct = previewRoute(g, nav, post);
  assert.ok(direct.metres < around.metres);
  assert.equal(direct.points.length, 2);
  q.panel = { x: 0, z: -8 };
  const panel = previewRoute(g, nav, post);
  assert.deepEqual(panel.points.at(-1), q.panel);
  assert.equal(previewRoute(g, { ...nav, route: () => [] }, post), null);
  const short = { ...nav, route: () => [{ x: 0, z: -5 }] };
  assert.equal(previewRoute(g, short, post), null);
  g.bots = [{ ...post, team: -1, alive: true }];
  g.world.fleet.push({ ...post, altitude: 0 });
  assert.deepEqual(previewRoute(g, nav, post), panel);
  assert.equal(approachSpawn(g, nav, post), null);
});

test("close deployment framing keeps both approaches, the body and distant radios in view", () => {
  const pins = [
    { x: -48, z: 45 },
    { x: -24, z: 52 },
    { x: -28, z: 22 },
  ];
  const box = approachLens(pins);
  assert.equal(box.span, 44);
  assert.deepEqual(approachLens([...pins].reverse()), box);
  pins.push({ x: 82, z: -82 }, { x: -81, z: 82 });
  const wide = approachLens(pins);
  assert.ok(wide.span > box.span);
  for (const p of pins) {
    assert.ok(Math.abs(p.x - wide.x) < wide.span);
    assert.ok(Math.abs(p.z - wide.z) < wide.span);
  }
});

test("a requested side road requires a safe exit, never a silent HQ fallback", () => {
  const { g, nav } = yard("breakthrough", []);
  g.world.map = MAPS.railhead;
  const flank = flankPost(g);
  const choose = (graph = nav) =>
    chooseSpawn(g, graph, 1, 0, false, flank, rng(8));
  const at = choose();
  assert.ok(distance(at, flank) <= 8.5);
  assert.ok(walkForward(g, at) >= 8);
  assert.equal(choose({ ...nav, clear: () => false }), null);
  assert.equal(choose({ ...nav, route: () => [] }), null);
  assert.equal(choose({ ...nav, route: () => [flank] }), null);
  const enemy = { x: flank.x, z: flank.z, y: 0, alive: true, team: -1 };
  g.bots = [enemy];
  assert.equal(choose(), null);
  enemy.z -= 16;
  assert.equal(choose(), null);
  enemy.alive = false;
  assert.deepEqual(choose(), at);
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

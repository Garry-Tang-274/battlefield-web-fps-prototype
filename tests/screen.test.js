import test from "node:test";
import assert from "node:assert/strict";
import { box, castWorld } from "../src/core.js";
import { FIXED_DT } from "../src/config.js";
import {
  CLOUD_HEIGHT,
  MAX_CLOUDS,
  SMOKE_LIFE,
  releaseSmoke,
  smokeStep,
  screened,
} from "../src/smoke.js";
import { designate, applyPressure, nearPass } from "../src/contact.js";
import { newRound } from "../src/modes.js";
import { fieldStep, placeStation } from "../src/field-kit.js";
import { riftFocus } from "../src/armor.js";
import { alliedCredit } from "../src/commendations.js";
import { makeThrow, stepThrow, predictThrow } from "../src/throw.js";

const eye = { x: 0, y: 1.5, z: 9 },
  dir = { x: 0, y: 0, z: -1 };
function match() {
  const enemy = { id: 7, x: 0.61, y: 0, z: -17, team: -1, alive: true };
  const hull = {
    team: -1,
    x: 0,
    y: 0,
    z: -13,
    enabled: true,
    ai: true,
    chassis: { roof: 2.6 },
    obstacles: [],
  };
  const collider = box(0, -13, 2.5, 2.6, 4, 0, { vehicle: hull });
  return {
    ...newRound("conquest"),
    time: 0,
    smoke: [],
    world: { limit: 83, obstacles: [collider], fleet: [hull] },
    player: {
      x: 0,
      y: 0,
      z: 9,
      vx: 1,
      vz: -3,
      yaw: 0,
      grounded: true,
      eye: 1.5,
    },
    bots: [enemy],
  };
}
function cover(g, time = 4) {
  const c = releaseSmoke(g, { x: 0, y: 0.1, z: 0 });
  g.time += time;
  smokeStep(g);
  return c;
}
test("AI clouds can never evict the player's screen, even with simultaneous releases", () => {
  const g = match(),
    place = { x: 8, y: 1, z: 3 };
  const player = releaseSmoke(g, place);
  const oldBot = releaseSmoke(g, place, true);
  while (g.smoke.length < MAX_CLOUDS) releaseSmoke(g, place);
  assert.equal(releaseSmoke(g, place, true), null);
  releaseSmoke(g, place);
  assert.ok(g.smoke.includes(player));
  assert.ok(!g.smoke.includes(oldBot));
  assert.equal(g.smoke.length, MAX_CLOUDS);
});
test("the growing ellipsoid covers only the visible portion of the segment, with a close silhouette and a fade", () => {
  const g = match(),
    c = cover(g, 0),
    far = { ...eye, z: -10 };
  assert.equal(screened(g, eye, far), false);
  g.time = 3;
  smokeStep(g);
  assert.equal(screened(g, eye, far), true);
  assert.equal(screened(g, far, eye), true);
  assert.equal(screened(g, { ...eye, z: 0 }, { ...eye, z: -1.95 }), false);
  assert.equal(screened(g, eye, { ...eye, z: 7 }), false);
  assert.equal(screened(g, { ...eye, z: 8 }, { ...eye, z: 15 }), false);
  for (const [x, y] of [
    [c.radius, c.y],
    [0, c.y + c.radius * CLOUD_HEIGHT],
  ])
    assert.equal(screened(g, { x, y, z: 9 }, { x, y, z: -10 }), false);
  const start = { x: 0, y: c.y, z: 0 };
  assert.equal(screened(g, start, eye), true);
  g.time = SMOKE_LIFE - 0.19;
  smokeStep(g);
  assert.equal(screened(g, eye, far), false);
  g.time = SMOKE_LIFE;
  smokeStep(g);
  assert.equal(g.smoke.length, 0);
});
test("overlap and expiry keep renderer and observer inventories identical, with no smoke collision solid", () => {
  const g = match();
  const list = Array.from({ length: MAX_CLOUDS + 3 }, () => cover(g, 0.26));
  assert.equal(g.smoke.length, MAX_CLOUDS);
  assert.equal(g.smoke[0], list[3]);
  assert.equal(screened(g, eye, g.world.fleet[0]), true);
  assert.equal(
    castWorld(eye, dir, g.world.obstacles, 38).collider.vehicle,
    g.world.fleet[0],
  );
  g.time += SMOKE_LIFE;
  smokeStep(g);
  assert.equal(g.smoke.length, 0);
});
test("direct and soft visual marks, scan station and RIFT lock all respect a fresh screen", () => {
  const g = match(),
    v = g.world.fleet[0],
    b = g.bots[0];
  g.field.kit = "recon";
  assert.equal(placeStation(g), "deployed");
  const { collider } = castWorld(eye, dir, g.world.obstacles, 48);
  assert.equal(riftFocus(g, eye, dir), v);
  assert.equal(designate(g, eye, dir, { env: { collider } }).hull, true);
  cover(g, 0.8);
  assert.equal(riftFocus(g, eye, dir), null);
  assert.equal(designate(g, eye, dir, { env: { collider } }), null);
  assert.equal(designate(g, eye, dir, { target: b }), null);
  assert.equal(designate(g, eye, dir, { length: 40 }), null);
  assert.equal(fieldStep(g).count, 0);
  g.smoke = [];
  g.time = 3;
  g.world.obstacles = [];
  assert.equal(fieldStep(g).count, 2);
  assert.equal(g.field.pings[1].hull, true);
  v.x += 10;
  assert.equal(g.field.pings[1].x, 0);
});
test("markers are snapshots, and neither a nearby ally nor an obscured silhouette is a valid alternate", () => {
  const g = match(),
    b = g.bots[0];
  g.world.obstacles = [];
  const at = designate(g, eye, dir, { length: 40 });
  assert.ok(at);
  assert.equal(at.until, 5);
  b.x += 2;
  assert.equal(at.x, 0.61);
  b.x = 0.61;
  assert.equal(designate(g, eye, dir, { length: 22 }), null);
  g.world.obstacles = [box(0.4, -12, 1, 3, 1)];
  assert.equal(designate(g, eye, dir, { length: 40 }), null);
  assert.equal(designate(g, eye, dir, { target: { team: 1 } }), null);
  assert.equal(alliedCredit(g, b, { team: 1 }).points, 30);
  assert.equal(g.stats.spotAssists, 1);
  g.time = 6;
  assert.equal(alliedCredit(g, b, { team: 1 }), null);
});
test("whiz and suppression use a finite travelled segment, lateral cover, and strongest pellet per volley", () => {
  const g = match(),
    b = g.bots[0],
    near = { x: 1, y: 1.5, z: 0 };
  assert.ok(nearPass(g, near, eye, dir, 20));
  assert.equal(nearPass(g, near, eye, dir, 8), null);
  assert.equal(nearPass(g, { ...near, x: 3 }, eye, dir, 20), null);
  g.world.obstacles.push(box(0.5, 0, 0.25, 3, 2));
  assert.equal(nearPass(g, near, eye, dir, 20), null);
  for (let i = 0; i < 9; i++) applyPressure(g, b, 0.3, true);
  assert.equal(b.pressure, 0.3);
  applyPressure(g, b, 0.45, true);
  assert.ok(Math.abs(b.pressure - 0.45) < 1e-6);
  g.time = 0.08;
  applyPressure(g, b, 0.45, true);
  assert.ok(Math.abs(b.pressure - 0.9) < 1e-6 && b.pinnedUntil > g.time);
  assert.equal(alliedCredit(g, b, { team: 1 }).points, 20);
  assert.equal(g.stats.suppressions, 1);
});
test("trajectory preview and live bounces agree for a moving thrower; a nearby wall cannot be skipped", () => {
  for (const smoke of [false, true])
    for (const z of [8.45, 4, -26]) {
      const g = match(),
        wall = box(0, z, 6, 4, 0.25, 0, { surface: "metal" }),
        walls = [wall];
      const a = makeThrow(eye, dir, g.player, smoke, walls),
        b = makeThrow(eye, dir, g.player, smoke, walls);
      const view = [];
      const at = predictThrow(a, walls, (p) => view.push({ ...p }));
      while (b.fuse > 0) stepThrow(b, walls, FIXED_DT);
      assert.deepEqual(at, b.at);
      assert.ok(b.bounces >= 1);
      assert.ok(view.length < 96 && view.every((p) => p.z > wall.maxZ));
      assert.ok(at.y > 0.1);
      if (z > 0) assert.ok(at.z > z + 1);
    }
});

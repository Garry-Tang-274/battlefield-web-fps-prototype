import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { box, circleFree, distance } from "../src/core.js";
import { firingLane, lowCrossing } from "../src/fireteams.js";
import { sightProbe } from "../src/hit-volume.js";
import { walkRoute } from "../src/steering.js";

function door(walls = []) {
  const p = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    grounded: true,
    eye: 1.08,
    offsetX: 0,
    offsetZ: 0,
    ads: 1,
    lastShot: -99,
    pitch: 0,
    yaw: 0,
    recoil: 0,
    sideKick: 0,
  };
  const b = {
    id: 0,
    team: 1,
    alive: true,
    x: 0,
    y: 0,
    z: -4,
    yaw: 0,
    strideX: 0,
    strideZ: 0,
    stalled: 0,
    dest: { x: 0, z: -4, stop: 1.25 },
    path: [],
  };
  const g = {
    time: 10,
    mode: "conquest",
    teamSize: 6,
    player: p,
    bots: [b],
    world: { limit: 80, points: [], obstacles: walls, navigable: walls },
  };
  function advance(ticks = 1) {
    for (let i = 0; i < ticks; i++) {
      g.time += FIXED_DT;
      walkRoute(g, b, b.path[0], walls, FIXED_DT);
      assert.ok(circleFree(b.x, b.z, 0.43, walls));
    }
  }
  return { g, p, b, advance };
}

test("a posted soldier clears a low sightline with a real step, then stays put", () => {
  const { g, p, b, advance } = door();
  const enemy = { ...b, id: 1, team: -1, z: -10 };
  g.bots.push(enemy);
  const target = () =>
    sightProbe(g, firingLane(g), { x: 0, y: 0, z: -1 }, 13, p).target;
  const post = b.dest;
  assert.equal(target(), b);
  advance();
  assert.ok(b.x > 0 && b.x < 0.005);
  assert.equal(target(), b);
  advance(60);
  assert.equal(target(), enemy);
  assert.ok(distance(b, post) < post.stop);
  assert.equal(b.dest, post);
  assert.equal(b.z, -4);
  const side = b.x;
  advance(180);
  assert.equal(b.x, side);
});

test("a high bore still calls for a duck; a downward or prone aim needs a shoulder", () => {
  const { g, p, b, advance } = door();
  p.eye = 1.7;
  assert.equal(lowCrossing(g, b, firingLane(g)), true);
  advance(60);
  assert.equal(b.x, 0);
  p.pitch = -0.15;
  advance(60);
  assert.ok(b.x > 0.5);
  const second = door();
  Object.assign(second.p, { eye: 0.46, offsetX: 0.32 });
  second.advance(60);
  assert.ok(second.b.x < -0.26);
});

test("prefer a walkable, unoccupied shoulder inside the post and the scoring area", () => {
  const right = box(1, -4, 0.6, 3, 2);
  const left = box(-1, -4, 0.6, 3, 2);
  const post = door([right]),
    occupied = door(),
    point = door(),
    escort = door();
  const zone = { x: -7.85, z: -4 };
  occupied.g.bots.push({ ...occupied.b, id: 1, x: 1.1 });
  point.g.world.points.push(zone);
  escort.g.escort = {
    lanes: [{ x: 0, z: 0, radius: 10, relay: { ...zone, radius: 8 } }],
  };
  for (const { b, advance } of [post, occupied, point, escort]) {
    advance(60);
    assert.ok(b.x < -0.5 && distance(b, b.dest) < b.dest.stop);
  }
  const closed = door([left, right]);
  closed.advance(60);
  assert.equal(closed.b.x, 0);
});

test("no sightline through cover or smoke; no sidestep for distant or stowed weapons", () => {
  for (const hide of [
    ({ g }) => g.world.obstacles.push(box(0, -2, 3, 3, 0.25)),
    ({ g }) => (g.smoke = [{ x: 0, y: 1, z: -2, radius: 2, density: 1 }]),
    ({ p }) => (p.z = 10),
    ({ p }) => (p.ads = 0),
    ({ p }) => (p.reloadTime = 1),
    ({ p }) => (p.vehicle = true),
    ({ p }) => (p.yaw = Math.PI),
    ({ b }) => (b.team = -1),
  ]) {
    const scene = door();
    hide(scene);
    scene.advance(30);
    assert.equal(scene.b.x, 0);
  }
});

test("danger, aid and special assignments interrupt even a cached passing step", () => {
  for (const interrupt of [
    ({ b }) => (b.evade = { x: 1, z: -8 }),
    ({ b }) => (b.underFire = 1),
    ({ b }) => (b.pressure = 0.6),
    ({ b }) => (b.assisting = {}),
    ({ b, p }) => (p.medic = b),
    ({ b }) => (b.panelJob = { role: "operator" }),
    ({ b }) =>
      Object.assign(b, { coverTime: 1, coverDest: { kind: "support" } }),
    ({ g, b }) => (g.signal = { carrier: b }),
    ({ b }) => (b.runner = true),
  ]) {
    const scene = door();
    scene.advance(3);
    const x = scene.b.x;
    assert.ok(x > 0);
    interrupt(scene);
    scene.advance(30);
    assert.equal(scene.b.x, x);
  }
});

test("let a running player pass before contact, even when looking sideways", () => {
  const { p, b, advance } = door();
  Object.assign(p, { ads: 0, vz: -8, yaw: Math.PI / 2 });
  for (let i = 0; i < 100; i++) {
    p.z += p.vz * FIXED_DT;
    advance();
    assert.ok(distance(b, p) > 0.83);
  }
  assert.ok(distance(b, b.dest) < b.dest.stop);
});

test("a runner rounds a stationary player even when the camera points sideways", () => {
  const { p, b, advance } = door();
  Object.assign(p, { ads: 0, yaw: Math.PI / 2 });
  b.dest = { x: 0, z: 4, stop: 1.25 };
  b.path = [b.dest];
  for (let i = 0; i < 360; i++) {
    advance();
    assert.ok(distance(b, p) > 0.83);
  }
  assert.ok(distance(b, b.dest) < b.dest.stop);
});

test("a narrow opening takes priority over clearing the bore; the route remains usable", () => {
  const walls = [box(-1, -5, 0.8, 3, 5), box(1, -5, 0.8, 3, 5)];
  const { b, advance } = door(walls);
  const next = { x: 0, z: -10 };
  b.dest = { ...next, stop: 1 };
  b.path = [next];
  advance(60);
  assert.equal(b.x, 0);
  assert.ok(b.z < -5);
  advance(240);
  assert.ok(distance(b, b.dest) < b.dest.stop);
  assert.equal(b.path[0], next);
  assert.deepEqual(next, { x: 0, z: -10 });
});

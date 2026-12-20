import test from "node:test";
import assert from "node:assert/strict";
import {
  aidState,
  canPull,
  nearFallen,
  tendAlly,
  PULL_SECONDS,
  AID_SECONDS,
} from "../src/rescue.js";
import { box, distance } from "../src/core.js";
import { newRound } from "../src/modes.js";
import { motionState, moveFoot } from "../src/movement.js";

const dt = 1 / 120;
function incident(angle = 0) {
  const b = {
    x: 0,
    y: 0,
    z: -1.75,
    yaw: angle,
    downAxis: 0,
    team: 1,
    alive: false,
    fallTime: 1,
    respawn: 1,
    pulled: 0,
    pullTime: 0,
  };
  const p = {
    ...aidState(),
    ...motionState(),
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    eye: 1.7,
    grounded: true,
    stamina: 100,
    staminaDelay: 0,
    sprint: 0,
    ads: 0,
    gait: 0,
    lastDamage: -10,
    fieldTime: 0,
  };
  const g = {
    ...newRound("breakthrough", 1, 16),
    time: 2,
    world: { limit: 320, obstacles: [] },
    bots: [b],
    player: p,
  };
  p.rescuing = nearFallen(g, []);
  assert.equal(p.rescuing, b);
  return { g, p, b };
}

function step(g, keys, steps) {
  const walls = g.world.obstacles;
  const input = { keys: new Set(keys), jumpBuffer: 0 };
  let result;
  for (let i = 0; i < steps; i++) {
    g.time += dt;
    const recovered = tendAlly(
      g,
      walls,
      input.keys.has("KeyE"),
      dt,
      input.keys.has("KeyS"),
    );
    result ||= recovered;
    moveFoot(g.player, input, dt, 1, walls, "slab", 0, () => {});
    if (!g.bots[0].alive) g.bots[0].respawn -= dt;
  }
  return result;
}

test("backpedal pulls by the vest and crouches, releasing only S heals in place, exactly once", () => {
  const { g, p, b } = incident(Math.PI * 0.8);
  const last = { x: b.x, z: b.z };
  for (let i = 0; i < 210; i++) {
    step(g, ["KeyE", "KeyS"], 1);
    assert.ok(distance(b, last) <= 3.14 * dt + 1e-6);
    last.x = b.x;
    last.z = b.z;
  }
  assert.ok(p.towing && p.crouched && p.eye < 1.1);
  assert.ok(b.pulled > 4);
  assert.ok(Math.abs(b.yaw) < 0.01);
  assert.equal(p.aid, 0);
  assert.equal(g.stats.revives, 0);
  assert.equal(step(g, ["KeyE"], Math.round((AID_SECONDS + 0.02) / dt)), b);
  assert.ok(b.alive && b.revived && !p.towing);
  assert.equal(b.health, 64);
  assert.equal(distance(b, last), 0);
  assert.equal(g.stats.score, 120);
  assert.equal(g.stats.revives, 1);
  assert.equal(tendAlly(g, [], true, 2, true), null);
});

test("rear, prone, shallow ledge, or late-stage holds cannot unexpectedly switch to a pull", () => {
  const { g, p, b } = incident();
  p.yaw = Math.PI;
  assert.equal(canPull(p, b), false);
  p.yaw = 0;
  p.prone = true;
  assert.equal(canPull(p, b), false);
  p.prone = false;
  p.y = 0.5;
  assert.equal(canPull(p, b), false);
  p.y = 0;
  p.aid = 1;
  assert.equal(tendAlly(g, [], true, 0.7, true), b);
  assert.equal(b.pulled, 0);
});

test("the casualty cannot be reeled through low cover, an occupied gap or a closed gate", () => {
  for (const height of [0.29, 1.18, 3]) {
    const { g, p, b } = incident();
    g.world.obstacles.push(box(0, -0.95, 4, height, 0.26));
    step(g, ["KeyE", "KeyS"], 90);
    assert.ok(b.z <= -1.47);
    assert.equal(b.alive, false);
    assert.equal(p.towing, false);
    assert.equal(g.stats.revives, 0);
  }
});

test("a hit or releasing E drops the strap; regrabbing does not refill the pull budget", () => {
  for (const dmg of [true, false]) {
    const { g, p, b } = incident();
    b.respawn = 8;
    step(g, ["KeyE", "KeyS"], 85);
    const used = b.pullTime;
    assert.ok(used > 0.6);
    if (dmg) p.lastDamage = g.time;
    step(g, dmg ? ["KeyE", "KeyS"] : ["KeyS"], 1);
    assert.equal(p.rescuing, null);
    assert.equal(p.towing, false);
    assert.equal(b.pullTime, used);
    g.time += 0.25;
    p.rescuing = nearFallen(g, []);
    step(g, ["KeyE", "KeyS"], Math.ceil((PULL_SECONDS - used + 0.23) / dt));
    assert.ok(!p.towing && p.aid > 0);
    assert.ok(b.pullTime <= PULL_SECONDS + dt);
  }
});

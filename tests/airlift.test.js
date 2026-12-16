import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  circleFree,
  createNav,
  distance,
  surfaceHeight,
} from "../src/core.js";
import { FLEET } from "../src/vehicles.js";
import { descendMate } from "../src/air-section.js";
import {
  prepareAirlift,
  landed,
  liftOrder,
  stepAirlift,
  rampPose,
  LIFT_HEIGHT,
  PICKUP_RANGE,
} from "../src/airlift.js";
import { newRound } from "../src/modes.js";
import { canRevive } from "../src/rescue.js";
import { squadPost } from "../src/reinforcement.js";
import { escortStep } from "../src/escort.js";

function setup({ time = 0, training = false, mode = "escort" } = {}) {
  const nav = createNav([], 80);
  const body = {},
    obstacles = [body],
    walls = [];
  const v = {
    id: "osprey",
    chassis: FLEET.osprey,
    x: 0,
    z: 58,
    y: 0,
    altitude: 0,
    yaw: 0,
    passengers: [],
    speed: 0,
    obstacles: walls,
    limit: 320,
  };
  function move(x, z, height = 0, yaw = 0) {
    const floor = surfaceHeight(x, z);
    Object.assign(v, { x, z, altitude: height, y: floor + height, yaw });
    const s = Math.abs(Math.sin(yaw)),
      c = Math.abs(Math.cos(yaw));
    Object.assign(
      body,
      box(
        x,
        z,
        2 * (1.48 * c + 4.35 * s),
        3.45,
        2 * (4.35 * c + 1.48 * s),
        v.y,
      ),
    );
  }
  const g = {
    ...newRound(mode, 1, 16, "floodgate"),
    columns: training ? null : {},
    time,
    player: { vehicle: true, ride: v, x: 0, z: 58, y: 0, dead: false },
    world: { rain: { value: 0 }, obstacles, fleet: [v] },
    bots: [0, 1, 2].map((id) => ({
      team: 1,
      slot: id + 1,
      squad: 0,
      id,
      x: id * 2 + 4,
      z: 50,
      y: 0,
      yaw: 0,
      alive: true,
      health: 70 - id,
      lives: 3,
      deaths: 2,
      mag: 11,
      passenger: null,
      haul: 0,
      model: {
        group: {
          visible: true,
          position: { set() {} },
          rotation: { set() {} },
        },
        reset() {},
      },
    })),
  };
  const events = [];
  const send = (e) => events.push(e);
  function step(seconds, dt = 1 / 120) {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      g.time += dt;
      for (const b of g.bots)
        if (b.insertion) {
          const old = { x: b.x, y: b.y, z: b.z };
          if (descendMate(g, nav, b, dt) && landed(g, b)) send("delivered");
          assert.ok(Math.hypot(distance(old, b), b.y - old.y) < dt * 15);
          assert.ok(circleFree(b.x, b.z, 0.4, obstacles, b.y, 1.82));
        }
      stepAirlift(g, nav, v, dt, send);
    }
  }
  move(0, 58);
  prepareAirlift(g, v);
  return {
    g,
    v,
    nav,
    events,
    walls,
    move,
    step,
    order: () => liftOrder(g, nav, v),
  };
}

test("only full opening sorties start with two real squadmates, never passengers from live positions", () => {
  const { g, v, step } = setup();
  assert.deepEqual(
    v.passengers.map((b) => b.id),
    [0, 1],
  );
  assert.deepEqual(
    g.bots.map((b) => b.alive),
    [false, false, true],
  );
  g.player.dead = true;
  assert.match(squadPost(g, 0).status, /RIDING/);
  assert.equal(canRevive(g.bots[0]), false);
  g.player.dead = false;
  step(0.1);
  const lane = g.escort.lanes[1];
  lane.x = v.x;
  lane.z = v.z;
  g.player.dead = true;
  escortStep(g, 0.1);
  assert.equal(lane.blue, 1); // Only the third, unseated member.
  assert.equal(setup({ time: 19 }).v.airlift.count, 0);
  assert.equal(setup({ training: true }).v.airlift, undefined);
});

test("staggered jumps open after a free fall, land without a respawn and award the transfer at touchdown", () => {
  for (const yaw of [0, Math.PI / 4, Math.PI, -1.87]) {
    const { g, v, events, move, step, order } = setup();
    const [a, b] = g.bots;
    move(0, -12, LIFT_HEIGHT - 0.1, yaw);
    assert.equal(order(), "height");
    move(0, -12, 31, yaw);
    step(0.25);
    assert.ok(v.airlift.ready && v.airlift.preview);
    assert.equal(order(), "release");
    assert.equal(order(), null);
    step(0.65);
    assert.equal(v.airlift.count, 1);
    assert.ok(a.insertion && a.canopyAge < 0 && !a.alive && !a.passenger);
    assert.equal(v.airlift.door, 1);
    step(0.7);
    assert.ok(a.canopyAge > 0 && b.canopyAge < 0);
    assert.equal(v.passengers.length, 0);
    assert.equal(g.stats.support, 0);
    assert.ok(distance(a.insertion.to, b.insertion.to) >= 7);
    step(11);
    assert.equal(v.airlift.door, 0);
    assert.deepEqual(events, ["delivered", "delivered"]);
    assert.deepEqual(
      [g.stats.airlifts, g.stats.support, g.stats.score],
      [2, 120, 120],
    );
    for (const member of [a, b]) {
      assert.ok(
        member.alive && !member.insertion && member.model.group.visible,
      );
      assert.deepEqual(
        [member.lives, member.deaths, member.health, member.mag],
        [3, 2, 70 - member.id, 11],
      );
      assert.equal(landed(g, member), false);
    }
  }
});

test("a new obstruction after a valid order keeps passengers in the cabin; an abandoned flight unloads only after landing", () => {
  const { g, v, events, move, step, order } = setup();
  move(0, 0, 29);
  step(0.25);
  assert.ok(v.airlift.ready);
  assert.equal(order(), "release");
  const roof = box(0, 0, 90, 4, 90, 18);
  g.world.obstacles.push(roof);
  step(0.65);
  assert.equal(v.passengers.length, 2);
  assert.ok(events.includes("blocked"));
  assert.equal(order(), "blocked");
  roof.disabled = true;
  g.player.ride = null;
  step(0.6);
  assert.equal(v.passengers.length, 2);
  move(0, 58);
  step(2);
  assert.equal(v.passengers.length, 0);
  assert.equal(events.filter((e) => e === "ashore").length, 2);
  assert.equal(g.stats.score, 0);
});

test("boarding is a local walk to the rear ramp, never a teleport, new life, heal or free repeat reward", () => {
  const { g, v, events, step, order, move } = setup({ time: 20 });
  const [a, b, c] = g.bots;
  b.assisting = {};
  c.z = 62;
  assert.equal(order(), "boarding");
  assert.ok(a.rampGoal && !b.rampGoal && !c.rampGoal);
  step(0.45);
  assert.equal(v.passengers.length, 0);
  Object.assign(a, a.rampGoal);
  step(0.1);
  assert.deepEqual(events, ["boarded"]);
  assert.equal(v.airlift.count, 1);
  const boarding = rampPose(a, g.time);
  assert.ok(boarding.z > 4.5 && boarding.x < 0 && !a.alive);
  move(0, -10);
  assert.equal(order(), "release");
  step(0.18);
  assert.ok(rampPose(a, g.time).z < boarding.z);
  step(0.195);
  assert.equal(rampPose(a, g.time), null);
  step(0.24);
  const leaving = rampPose(a, g.time);
  assert.ok(leaving.z > 3.23 && leaving.z < 5.58 && !a.alive);
  step(0.3);
  assert.equal(v.airlift.count, 0);
  assert.equal(order(), null); // The ramp is still reserved after touchdown.
  assert.deepEqual(
    [a.lives, a.health, a.mag, g.stats.airlifts],
    [3, 70, 11, 1],
  );
  step(0.55);
  assert.equal(order(), "boarding");
  step(0.6);
  move(0, 58);
  assert.equal(order(), "release");
  step(1);
  assert.equal(g.stats.score, 60);
  assert.equal(a.lives, 3);
});

test("ramp steps belong to one member at a time and connect to the actual exit", () => {
  const { g, v, order, move, step } = setup();
  const [one, two] = g.bots;
  move(0, 0, 31);
  assert.equal(order(), "release");
  assert.equal(rampPose(one, g.time), null);
  step(0.26);
  const start = rampPose(one, g.time);
  assert.ok(start.z > 3.23 && start.z < 4.18);
  assert.equal(rampPose(two, g.time), null);
  const end = rampPose(one, v.airlift.next);
  assert.ok(end.z > start.z && end.y < start.y && end.duck < start.duck);
  assert.ok(!one.alive && one.passenger === v && one.z === v.z);
  step(0.32);
  assert.ok(
    Math.hypot(one.x - end.x, one.z - end.z, one.y - v.y - end.y) < 0.2,
  );
  assert.ok(!one.alive && !one.passenger && one.insertion);
  step(0.32);
  assert.ok(rampPose(two, g.time).x > 0 && !two.alive && two.passenger === v);
});

test("range, cargo, manual cancellation, takeoff and a destroyed cabin all release the correct roles", () => {
  const { g, v, events, step, order } = setup({ time: 15, mode: "salvage" });
  const [a, b] = g.bots;
  a.z = v.z - PICKUP_RANGE - 1;
  b.haul = 2;
  assert.equal(order(), "empty");
  a.z = 50;
  assert.equal(order(), "boarding");
  assert.equal(order(), "cancel");
  assert.ok(!a.rampGoal);
  assert.equal(order(), "boarding");
  v.altitude = 1;
  step(0.05);
  assert.deepEqual(events, ["cancel"]);
  assert.equal(order(), "park");
  v.altitude = 0;
  assert.equal(order(), "boarding");
  Object.assign(a, a.rampGoal);
  step(0.4);
  v.destroyed = true;
  step(0.01);
  assert.equal(a.respawn, 3);
  assert.ok(!a.passenger && !a.alive && !canRevive(a));
  assert.ok(b.alive && b.haul === 2);
  assert.deepEqual(
    [v.airlift, v.passengers.length, g.stats.support],
    [null, 0, 0],
  );
});

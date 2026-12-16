import test from "node:test";
import assert from "node:assert/strict";
import { newRound, home } from "../src/modes.js";
import { sector } from "../src/order-wheel.js";
import {
  orderAt,
  squadSlot,
  orderedMarker,
  trackOrder,
} from "../src/orders.js";
import { commandPoint } from "../src/squads.js";
import { assignGoal, following } from "../src/tactics.js";
import { openGoal } from "../src/steering.js";
import { box, distance } from "../src/core.js";
import { missionTarget } from "../src/match-ui.js";
import { STRIP } from "../src/theatre.js";

function game(mode, size = 6) {
  return {
    ...newRound(mode, 1, size),
    time: 0,
    columns: size > 6 ? {} : null,
    world: { points: [], navigable: [] },
    bots: [],
    player: { x: 0, z: 24, yaw: 0, vx: 0, vz: 0 },
  };
}
const mate = (id = 0) => ({ id, team: 1, alive: true, x: 2, z: 0 });

test("the command wheel has a neutral centre and four screen-space directions", () => {
  for (const [x, y, direction] of [
    [0, 0, -1],
    [12, -12, -1],
    [3, -18, 0],
    [22, -11, 1],
    [-4, 32, 2],
    [-51, 50, 3],
  ]) {
    assert.equal(sector(x, y), direction);
  }
});

test("follow slots travel with the player, keep their side after a glance and wait at the water", () => {
  const g = game("escort", 32),
    p = g.player;
  g.order = orderAt(g, "follow");
  const goals = [0, 1, 2].map((i) => squadSlot(g, mate(i)));
  assert.ok(goals[0].x > 0 && goals[1].x < 0 && goals[2].z > goals[0].z);
  assert.ok(goals.every((q) => q.z > p.z));
  assert.equal(commandPoint(g), null);
  assert.equal(missionTarget(g), g.escort.lanes[1]);
  p.yaw = Math.PI;
  assert.ok(trackOrder(g, 0.1));
  assert.deepEqual(assignGoal(g, mate()), goals[0]);
  Object.assign(p, { x: 5, vx: 6 });
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.x, p.x);
  assert.ok(g.order.heading < 0 && g.order.heading >= -0.2);
  Object.assign(p, { x: 130, z: 56, swimming: true });
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.x, 5);
  assert.equal(orderAt(g, "guard"), null);
  assert.equal(orderAt(g, "follow"), null);
  p.vehicle = true;
  assert.equal(trackOrder(g, 0.1), false);
  p.vehicle = false;
  p.dead = true;
  assert.equal(trackOrder(g, 0.1), false);
  p.dead = false;
  g.time = 60;
  assert.equal(trackOrder(g, 0.1), false);
});

test("hold stays put for 45 seconds and detours around a blocked slot on a close map", () => {
  const g = game("escort");
  g.order = orderAt(g, "guard");
  const q = assignGoal(g, mate());
  g.player.z = 0;
  g.time = 44.98;
  assert.ok(trackOrder(g, 0.1));
  assert.deepEqual(q, assignGoal(g, mate()));
  g.world.navigable = [box(q.x, q.z, 2, 2, 4)];
  assert.ok(distance(q, openGoal(g, mate(), q)) > 2);
  assert.equal(following(g, mate(1)), true);
  assert.equal(following(g, mate(2)), false);
  assert.equal(following(g, { ...mate(), team: -1 }), false);
  g.time = 45;
  assert.equal(trackOrder(g, 0.1), false);
});

test("objective orders bind the closest live drone or unsecured flag once, while a ground rally stands alone", () => {
  const g = game("escort", 16);
  g.player.x = -STRIP;
  g.order = orderAt(g, "task");
  assert.equal(g.order.label, "W");
  assert.equal(orderedMarker(g, g.order), "FlightW");
  assert.equal(g.order.until, 36);
  g.escort.lanes[0].locked = 1;
  assert.equal(orderAt(g, "task").label, "M");
  const rally = orderAt(g, "rally", { x: 8, z: 21, label: "" });
  assert.equal(orderedMarker(g, rally), null);
  const c = game("conquest");
  c.world.points = [
    { x: 0, z: 24, owner: 1, id: "A" },
    { x: 0, z: 0, owner: -1, id: "B" },
  ];
  assert.equal(orderedMarker(c, orderAt(c, "task")), "B");
  c.world.points[0].contested = true;
  assert.equal(orderAt(c, "task").label, "A");
  c.mode = "breakthrough";
  c.stage = 1;
  assert.equal(orderAt(c, "task").label, "B");
});

test("task takes the squad to the current case then its bank without taking control of a courier", () => {
  const g = game("salvage", 16),
    b = mate(2);
  g.order = orderAt(g, "task");
  assert.equal(g.order.z, 0);
  assert.equal(orderedMarker(g, g.order), "Cargo");
  assert.ok(following(g, b));
  b.haul = 1;
  assert.ok(!following(g, b));
  assert.equal(assignGoal(g, b).z, 38);
  g.player.haul = 1;
  g.time = 0.51;
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.z, 38);
  assert.equal(orderedMarker(g, g.order), "Bank");
  g.player.haul = 0;
  g.salvage.items = [];
  g.time = 1.02;
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.z, 0);
});

test("signal task follows the carrier and switches to home when we pick up the beacon", () => {
  const g = game("signal"),
    b = mate();
  g.order = orderAt(g, "task");
  assert.equal(orderedMarker(g, g.order), "Link");
  g.signal.carrier = b;
  g.signal.x = 12;
  assert.equal(following(g, b), false);
  g.time = 0.55;
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.x, 12);
  g.signal.carrier = g.player;
  g.time = 1.1;
  assert.ok(trackOrder(g, 0.1));
  assert.equal(g.order.z, home(1).z);
  assert.equal(orderedMarker(g, g.order), "Home");
  assert.equal(g.order.until, 22);
});

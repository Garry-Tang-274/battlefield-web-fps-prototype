import assert from "node:assert/strict";
import test from "node:test";
import { box, distance, indexWalls } from "../src/core.js";
import { formationStep, prepareRoad } from "../src/formation-drive.js";
import { drivetrain, FLEET } from "../src/vehicles.js";

// A blocked forward lane, the normal MAKO, scout and helicopter bays,
// and the player tank behind them. A hull fits between the two rows,
// but there's no room for a full pivot in the middle of the crossing.
function yard(z = 54, hz = 60) {
  const mid = { id: "D", owner: 1, x: 0, z: -3 };
  const far = { id: "G", owner: -1, x: 34, z: -197 };
  const tank = {
    ...drivetrain(),
    x: 0,
    y: 0,
    z,
    yaw: 0,
    speed: 0,
    steering: 0,
    drift: 0,
    limit: 272,
    team: 1,
    ai: true,
    enabled: true,
    chassis: FLEET.orca,
    route: { direction: 1, goal: null, next: 0, blocked: 0 },
    sync() {},
  };
  const fleet = [tank];
  function park(chassis, x = chassis.x, z = chassis.z) {
    const v = { chassis, x, z, y: 0, enabled: true };
    const { halfWidth, halfLength, roof } = chassis;
    v.collider = box(x, z, 2 * halfWidth, roof, 2 * halfLength, 0, {
      vehicle: v,
    });
    fleet.push(v);
    return v;
  }
  park(FLEET.mako);
  const scout = park(FLEET.scout);
  park(FLEET.petrel);
  park(FLEET.orca, 17, 75);
  const walls = [
    box(0, 30, 16, 4, 2),
    box(-5, 46, 1, 5, 32),
    box(5, 46, 1, 5, 32),
  ];
  const mobile = fleet.slice(1).map((j) => j.collider);
  tank.obstacles = indexWalls([...walls, ...mobile], walls, mobile);
  prepareRoad(fleet, tank);
  const player = { dead: true, y: 0 };
  const game = {
    mode: "conquest",
    time: 0,
    world: { fleet, points: [mid, far] },
    player,
    bots: [],
  };
  const dt = 1 / hz;
  function drive(seconds, done = () => false) {
    for (let i = 0; i < seconds * hz; i++) {
      const { x, z, yaw } = tank;
      game.time += dt;
      formationStep(game, tank, dt);
      assert.ok(distance(tank, { x, z }) <= tank.chassis.top * dt + 0.001);
      assert.ok(Math.abs(tank.yaw - yaw) <= tank.chassis.turn * dt + 0.001);
      if (!player.dead) assert.ok(distance(tank, player) >= 4.65);
      if (done()) return true;
    }
    return false;
  }
  return { tank, player, scout, mid, far, drive };
}

test("the central crew backs out of the bay and reaches G at different step sizes", () => {
  for (const [z, hz] of [
    [42, 30],
    [54, 120],
  ]) {
    const { tank, far, drive } = yard(z, hz);
    assert.ok(drive(8, () => tank.z > 68 && Math.abs(tank.x) < 0.1));
    assert.ok(drive(8, () => tank.x > 22 && tank.z < 70));
    assert.ok(drive(45, () => distance(tank, far) < 31));
  }
});

test("a parked scout blocks the straight leg even when both turn pads are clear", () => {
  const { tank, scout, drive } = yard();
  scout.z += 8;
  scout.collider.minZ += 8;
  scout.collider.maxZ += 8;
  drive(4);
  assert.equal(tank.z, 54);
  scout.enabled = false;
  scout.collider.disabled = true;
  assert.ok(drive(15, () => tank.x > 23));
});

test("a pedestrian can delay entry, or stop the tank mid-crossing, without stranding it", () => {
  const { tank, player, far, drive } = yard();
  Object.assign(player, { dead: false, x: 0, z: 63 });
  drive(4);
  assert.equal(tank.z, 54);
  player.dead = true;
  assert.ok(drive(12, () => tank.x > 3));
  Object.assign(player, { dead: false, x: 14, z: 69 });
  drive(5);
  assert.ok(tank.x > 8 && tank.x < 10);
  assert.equal(tank.speed, 0);
  player.x = 40;
  assert.ok(drive(45, () => distance(tank, far) < 31));
});

test("a recall during the crossing leads to D's east patrol after clearing the parked cars", () => {
  const { tank, mid, drive } = yard();
  assert.ok(drive(12, () => tank.x > 4));
  mid.contested = true;
  assert.ok(drive(10, () => tank.route.goal === mid));
  assert.ok(tank.x > 23);
  assert.ok(drive(25, () => tank.z < 0 && tank.x > 50));
});

test("a respawn abandons an unfinished crossing when the centre comes under attack", () => {
  const { tank, mid, drive } = yard();
  assert.ok(drive(12, () => tank.x > 4));
  tank.destroyed = true;
  drive(1);
  mid.contested = true;
  Object.assign(tank, { destroyed: false, x: 0, z: 56, speed: 0, yaw: 0 });
  assert.ok(drive(5, () => tank.z < 43 && Math.abs(tank.x) < 0.1));
  assert.equal(tank.route.goal, mid);
});

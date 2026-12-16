import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  createNav,
  indexWalls,
  circleFree,
  castWorld,
} from "../src/core.js";
import {
  createGate,
  GATE_RISE,
  GATE_DEPTH,
  GATE_WIDTH,
  GATE_SECONDS,
  gateInReach,
  gateStep,
  resetGate,
  toggleGate,
} from "../src/gates.js";

function setup(x = -26) {
  const wall = box(x, 0, GATE_WIDTH, GATE_RISE, GATE_DEPTH);
  const gate = createGate(x, wall, x > 0);
  const g = {
    world: { gates: [gate], fleet: [] },
    bots: [],
    time: 1,
    player: { grounded: true, x: x + 4, y: 0, z: 2.5 },
  };
  const walls = indexWalls([wall]);
  const updates = [];
  const nav = createNav(walls, 40);
  const update = (b) => {
    updates.push([b.minY, b.maxY]);
    nav.refresh(b);
  };
  function run(seconds) {
    let reversed = 0;
    for (let i = 0; i < Math.round(seconds * 120); i++) {
      g.time += 1 / 120;
      if (gateStep(g, gate, 1 / 120, update)) reversed++;
    }
    return reversed;
  }
  const through = () =>
    nav.path({ x, z: 6 }, { x, z: -6 }).every((q) => q.x === x);
  const blocked = () =>
    castWorld({ x, y: 1.66, z: 4 }, { x: 0, y: 0, z: -1 }, walls, 10);
  return { g, gate, nav, wall, walls, update, updates, run, through, blocked };
}

test("both panels on both approaches work only on foot and within reach", () => {
  for (const dir of [-1, 1]) {
    const { g, gate } = setup(26 * dir);
    const p = g.player;
    for (const approach of [-1, 1])
      for (const side of [-1, 1]) {
        p.x = gate.x + side * 3.9;
        p.z = approach * 2.55;
        assert.equal(gateInReach(g), gate);
        for (const state of ["vehicle", "dead", "para"]) {
          p[state] = true;
          assert.equal(gateInReach(g), null);
          p[state] = false;
        }
        p.y = 2;
        assert.equal(gateInReach(g), null);
        p.y = 0;
        p.grounded = false;
        assert.equal(gateInReach(g), null);
        p.grounded = true;
        p.z = approach * 0.6;
        assert.equal(gateInReach(g), null);
        p.z = approach * 5;
        assert.equal(gateInReach(g), null);
        p.x = gate.x;
        p.z = approach * 2;
        assert.equal(gateInReach(g), null);
      }
  }
});

test("a moving shutter clears low objects first and rebuilds the local route once in each direction", () => {
  const { g, gate, wall, walls, updates, run, through, blocked, nav } = setup();
  assert.equal(gate.code, "W");
  assert.equal(gate.open, false);
  assert.equal(through(), false);
  assert.equal(blocked()?.collider, wall);
  assert.ok(toggleGate(g, gate));
  run(0.5);
  assert.equal(gateInReach(g), null);
  assert.equal(toggleGate(g, gate), false);
  assert.ok(circleFree(gate.x, 0, 0.4, walls, 0, 0.66));
  assert.ok(!circleFree(gate.x, 0, 0.4, walls));
  assert.equal(through(), false);
  assert.equal(updates.length, 0);
  run(GATE_SECONDS - 0.5);
  assert.equal(wall.minY, GATE_RISE);
  assert.equal(wall.maxY, 2 * GATE_RISE);
  assert.ok(through());
  assert.equal(nav.route({ x: gate.x, z: 6 }, { x: gate.x, z: -6 }).length, 1);
  assert.ok(!blocked());
  assert.equal(updates.length, 1);
  assert.equal(toggleGate(g, gate), false);
  run(0.5);
  assert.equal(gateInReach(g), gate);
  assert.ok(toggleGate(g, gate));
  run(GATE_SECONDS);
  assert.equal(wall.minY, 0);
  assert.equal(updates.length, 2);
  assert.equal(through(), false);
});
test("a closing gate stops for people and vehicles, reverses without a jump, and will not close on a rescue", () => {
  const { g, gate, run, through, updates } = setup(26);
  assert.equal(gate.code, "E");
  assert.ok(gate.open);
  assert.ok(toggleGate(g, gate));
  run(0.45);
  const before = gate.lift;
  g.player.x = 26;
  g.player.z = 0;
  assert.equal(run(1 / 120), 1);
  assert.ok(gate.lift > before && gate.lift - before < 0.05);
  run(1);
  assert.ok(through());
  assert.equal(updates.length, 0);
  assert.equal(toggleGate(g, gate), false);
  g.player.dead = true;
  g.player.respawn = 2;
  assert.equal(toggleGate(g, gate), false);
  g.player.respawn = 0;
  g.bots.push({ x: 25, y: 0, z: 0, alive: true });
  assert.equal(toggleGate(g, gate), false);
  g.bots[0].alive = false;
  g.bots[0].respawn = 1;
  assert.equal(toggleGate(g, gate), false);
  g.bots[0].respawn = 0;
  assert.ok(toggleGate(g, gate));
  run(1.07);
  assert.equal(updates.length, 1);
  g.world.fleet.push({
    enabled: true,
    y: 0,
    collider: box(26, 2.5, 2, 2.1, 4.5),
  });
  assert.equal(run(2), 1);
  assert.ok(through());
  assert.equal(updates.length, 2);
  assert.equal(toggleGate(g, gate), false);
  g.world.fleet[0].destroyed = true;
  assert.ok(toggleGate(g, gate));
});
test("returning to deployment restores both defaults and cancels travel and lockout", () => {
  for (const x of [-26, 26]) {
    const { g, gate, run, through, update, updates } = setup(x);
    const original = gate.open;
    toggleGate(g, gate);
    run(1.4);
    assert.equal(through(), !original);
    resetGate(gate, update);
    assert.equal(gate.open, original);
    assert.equal(gate.moving, false);
    assert.equal(through(), original);
    assert.equal(gate.next, 0);
    assert.equal(updates.length, 2);
    assert.equal(gateInReach(g), gate);
  }
});

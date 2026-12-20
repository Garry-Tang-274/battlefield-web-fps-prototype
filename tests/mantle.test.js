import test from "node:test";
import assert from "node:assert/strict";
import { box, circleFree } from "../src/core.js";
import { motionState, moveFoot, stance } from "../src/movement.js";
import { ledge } from "../src/mantle.js";

const cargo = (height = 3.1) =>
  box(0, -2, 5, height, 4, 0, { freight: true, surface: "metal" });

function testRig(walls = [cargo()]) {
  const p = {
    x: 0,
    z: 1.2,
    y: 0,
    yaw: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    eye: 1.7,
    grounded: true,
    stamina: 100,
    staminaDelay: 0,
    ads: 0,
    sprint: 0,
    gait: 0,
    ...motionState(),
  };
  const input = { keys: new Set(["KeyW", "Space"]), jumpBuffer: 0.15 };
  const cues = [];
  return {
    p,
    input,
    cues,
    walls,
    tick(n) {
      for (let i = 0; i < n; i++) {
        const prev = { x: p.x, z: p.z, y: p.y };
        moveFoot(p, input, 1 / 120, 1, walls, "sand", 0, (c) => cues.push(c));
        assert.ok(
          Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) < 0.12,
          "no teleport",
        );
        assert.ok(
          circleFree(p.x, p.z, 0.388, walls, p.y, p.eye + 0.14),
          "clears head and feet",
        );
      }
    },
  };
}

test("a held jump catches real cargo at the apex; foot plants before drawing the weapon", () => {
  const { p, walls, tick, cues, input } = testRig();
  assert.ok(ledge(p, walls, true));
  assert.equal(ledge(p, walls), null);
  tick(46);
  assert.equal(stance(p), "mantle");
  assert.ok(p.y > 1 && p.y < 1.6 && p.z >= 0.39);
  input.keys.clear();
  tick(116);
  assert.equal(stance(p), "standing");
  assert.equal(p.y, 3.1);
  assert.ok(p.z < -0.5 && p.z > -0.8);
  assert.equal(p.stamina, 83);
  assert.deepEqual(cues, ["jump", "mantle", "plant", "settle"]);
});

test("a tap, a low ceiling, a narrow corner, physical blockers and a tall stack cannot force a grab", () => {
  for (const change of [
    (a) => a.input.keys.delete("Space"),
    (a) => a.walls.push(box(0, -0.8, 4, 0.85, 1.4, 4.25)),
    (a) => (a.p.x = 2.38),
    (a) => (a.walls[0].maxY = 3.6),
    (a) => (a.walls[0].vehicle = {}),
    (a) => (a.walls[0].noVault = true),
    (a) => (a.p.stamina = 5),
    (a) => (a.input.fire = true),
    (a) => (a.input.aim = true),
  ]) {
    const a = testRig();
    change(a);
    a.tick(110);
    assert.ok(!a.cues.includes("mantle"));
    assert.ok(a.p.z >= 0.39);
    assert.ok(a.p.grounded);
  }
});

test("destroying a crate under the hands releases the player to gravity", () => {
  const crate = box(0, -1.25, 1.55, 1.578, 2.5, 0, {
    crate: {},
    surface: "wood",
  });
  const { p, input, tick, cues } = testRig([crate]);
  tick(33);
  assert.equal(stance(p), "mantle");
  input.keys.clear();
  crate.disabled = true;
  tick(1);
  assert.equal(stance(p), "air");
  tick(96);
  assert.ok(p.y < 0.2 && p.grounded);
  assert.ok(!cues.includes("settle"));
});

test("a forward vault still crosses a low obstacle, leaving either hand free after landing", () => {
  const cover = box(0, 0, 4, 1, 0.8, 0, { crate: {} });
  const { tick, cues, p, input } = testRig([cover]);
  tick(12);
  input.keys.clear();
  assert.equal(stance(p), "vault");
  tick(96);
  assert.deepEqual(cues, ["vault", "land"]);
  assert.ok(p.z < -0.88);
});

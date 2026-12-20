import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import { box } from "../src/core.js";
import { walkRoute } from "../src/steering.js";

function lane({ hit = false, grenade = false, walls = [] } = {}) {
  const b = {
    team: -1,
    id: 3,
    x: 0,
    y: 0,
    z: 0,
    alive: true,
    strideHit: hit ? 0 : -10,
    evade: grenade && { until: 2 },
    coverTime: 1,
    coverDest: { kind: "shelter" },
    stalled: 0,
    navTime: 0.51,
    dest: { x: 28, z: 0, stop: 0.5 },
  };
  const g = {
    time: 0,
    mode: "skirmish",
    player: {},
    bots: [b],
    world: { limit: 82 },
  };
  return {
    b,
    g,
    move(ticks) {
      for (let n = 0; n < ticks; n++) {
        walkRoute(g, b, b.dest, walls, FIXED_DT);
        g.time += FIXED_DT;
      }
    },
  };
}

test("leaving cover, changing direction and flinching take time; no stunlock", () => {
  const free = lane(),
    flinch = lane({ hit: true }),
    danger = lane({ hit: true, grenade: true });
  for (const unit of [free, flinch, danger]) unit.move(12);
  assert.ok(flinch.b.x > 0 && flinch.b.x < free.b.x && free.b.x < danger.b.x);
  assert.ok(free.b.x < 0.19);
  for (const unit of [free, flinch, danger]) {
    unit.move(47);
    assert.ok(Math.abs(unit.b.strideX - 5.9) < 0.001);
  }
  free.b.dest.x = -20;
  free.move(1);
  assert.ok(free.b.strideX > 5);
  free.move(52);
  assert.ok(free.b.strideX < -5);
});

test("walls and a task stop clear stored motion without obscuring a stall", () => {
  const { b, move } = lane({ walls: [box(1, 0, 0.3, 2, 3)] });
  move(96);
  assert.ok(b.x <= 0.42 + 1e-6);
  assert.equal(b.strideX, 0);
  assert.ok(b.stalled > 0.25 && b.navTime <= 0.24);
  b.dest.z = 20;
  move(10);
  assert.ok(b.strideZ > 1 && b.strideZ < 3);
  b.assistTime = 0.1;
  move(1);
  assert.equal(b.strideZ, 0);
});

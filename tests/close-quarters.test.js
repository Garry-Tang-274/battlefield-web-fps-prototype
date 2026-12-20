import test from "node:test";
import assert from "node:assert/strict";
import { box } from "../src/core.js";
import { gunState, fired, armed, spreadOf } from "../src/gunplay.js";
import { shoulders, strikeTarget } from "../src/close-quarters.js";

const eye = { x: 0, y: 1.7, z: 0.95 },
  dir = { x: 0, y: 0, z: -1 };
const wall = () => box(0, 0, 5, 1.15, 0.86);
function soldier(extra = {}) {
  return {
    ...gunState(),
    weapon: 0,
    yaw: 0,
    grounded: true,
    ads: 1,
    lean: 0,
    vx: 0,
    vz: 0,
    focus: 0,
    fieldTime: 0,
    inventory: [{ mag: 12 }],
    ...extra,
  };
}
function settle(p, walls, origin = eye) {
  for (let i = 0; i < 45; i++) shoulders(p, origin, dir, 1 / 120, walls);
}
test("a static ledge braces the rifle, reducing kick and spread without changing aim or damage", () => {
  const p = soldier(),
    q = soldier();
  const b = wall();
  settle(p, [b]);
  assert.equal(p.rest, "sill");
  assert.ok(p.braced > 0.95 && spreadOf(p) < 0.75 * spreadOf(q));
  assert.equal(p.yaw, q.yaw);
  fired(p, armed(p), 1);
  fired(q, armed(q), 1);
  assert.ok(p.recoilV < q.recoilV * 0.67);
  assert.equal(armed(p).damage, armed(q).damage);
  b.disabled = true;
  settle(p, [b]);
  assert.equal(p.rest, "");
  assert.ok(p.braced < 0.01);
});
test("sprinting, a rolling hull or a canister never give a free support bonus", () => {
  for (const opts of [
    { ads: 0 },
    { vx: 2 },
    { grounded: false },
    { switchTime: 0.05 },
    { weapon: 4 },
    { fieldTime: 0.25 },
    { prepare: {} },
  ]) {
    const p = soldier(opts);
    settle(p, [wall()]);
    assert.equal(p.braced, 0);
  }
  for (const prop of ["barrel", "vehicle", "gate", "airdrop"]) {
    const p = soldier();
    settle(p, [{ ...wall(), [prop]: {} }]);
    assert.equal(p.rest, "");
  }
  const p = soldier({ ads: 0 });
  settle(p, [box(0, 0, 3, 2.4, 1)]);
  assert.ok(p.close > 0.8);
  settle(p, []);
  assert.ok(p.close < 0.01);
});
test("only lean that actually clears the edge can rest on the jamb", () => {
  const p = soldier({ lean: 1 });
  const jamb = box(-1, 0, 2, 3, 0.86);
  settle(p, [jamb], { ...eye, x: 0.26 });
  assert.equal(p.rest, "corner");
  settle(p, [jamb], { ...eye, x: 0 });
  assert.ok(!p.rest && p.close > 0.8);
});
test("a butt strike at full extension respects reach, height, sight, allies and current position", () => {
  const b = { x: 0, y: 0, z: -1, team: -1, alive: true };
  assert.equal(strikeTarget(eye, dir, [b], []).u, b);
  assert.equal(strikeTarget(eye, dir, [b], [box(0, 0, 5, 2, 0.04)]), null);
  assert.equal(strikeTarget(eye, dir, [b, { ...b, z: 0, team: 1 }], []), null);
  for (const change of [{ x: 3 }, { y: 6 }, { z: 1.5 }, { alive: false }])
    assert.equal(strikeTarget(eye, dir, [{ ...b, ...change }], []), null);
  assert.equal(strikeTarget(eye, { x: 0, y: 1, z: 0 }, [b], []), null);
});

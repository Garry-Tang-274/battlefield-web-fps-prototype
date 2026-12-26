import test from "node:test";
import assert from "node:assert/strict";
import { GEAR, FIXED_DT } from "../src/config.js";
import { launchRound, advanceRound } from "../src/ballistics.js";
import { box, castWorld, raySphere } from "../src/core.js";
import { stackAt, hitStack } from "../src/cargo.js";
import { infantryRound } from "../src/fireteams.js";

const eye = { x: 0, y: 0.76, z: 4 };
const ahead = { x: 0, y: 0, z: -1 };
const timber = (z, depth, attrs = {}) =>
  box(0, z, 10, 4, depth, 0, { surface: "wood", ...attrs });
function fire(
  walls,
  {
    slot = 0,
    from = eye,
    dir = ahead,
    target = { x: 0, y: 0.76, z: 1.05 },
    dt = FIXED_DT,
    bot = false,
    onEntry,
  } = {},
) {
  const round = bot
    ? infantryRound(from, dir, GEAR[slot], { team: -1 })
    : launchRound(from, dir, GEAR[slot]);
  const contacts = [];
  function probe(at, d, n, skip) {
    const env = castWorld(at, d, walls, n, 0, null, skip);
    const hit = target && raySphere(at, d, target, 0.12, env?.distance ?? n);
    return {
      length: hit ?? env?.distance ?? n,
      target: hit != null ? target : null,
      env,
    };
  }
  let ticks = 0;
  function record(r, { hit }, entering) {
    if (!hit.target && !hit.env) return;
    contacts.push({
      object: hit.target ?? hit.env.collider,
      at: { ...r.at },
      fraction: r.pierced?.retained ?? 1,
    });
    if (entering) onEntry?.(r, hit);
  }
  do {
    assert.ok(++ticks < 300);
  } while (!advanceRound(round, dt, probe, record));
  return { round, contacts, ticks };
}

test("a case in the first step sheds energy but cannot swallow a contact in the same sweep", () => {
  for (const bot of [false, true]) {
    const stack = stackAt(0, 2.48, 1.4, 3);
    const { round, contacts, ticks } = fire([stack.collider], {
      bot,
      onEntry: (r) => hitStack(stack, 28, r.at.y),
    });
    assert.equal(ticks, 1);
    assert.equal(contacts.length, 2);
    assert.equal(contacts[0].object, stack.collider);
    assert.equal(contacts[0].fraction, 1);
    assert.equal(stack.rows[1].health, 20);
    assert.equal(contacts[1].object.z, 1.05);
    assert.ok(contacts[1].fraction > 0.32 && contacts[1].fraction < 0.7);
    assert.ok(round.cruise < GEAR[0].velocity);
  }
});
test("one row is not the whole stack; falling pieces, a second wall and embedded metal stay solid", () => {
  const a = timber(3, 0.15);
  for (const b of [
    timber(2, 0.12),
    timber(2.95, 0.015, { surface: "metal" }),
  ]) {
    const { contacts } = fire([a, b]);
    assert.deepEqual(
      contacts.map((c) => c.object),
      [a, b],
    );
  }
  for (const falling of [false, true]) {
    const stack = stackAt(0, 2.5, 1.4, 4);
    if (falling) hitStack(stack, 99, 0.2);
    const { contacts } = fire([stack.collider], {
      from: { x: 0, y: 0.7, z: 4 },
      dir: { x: 0, y: 0.25, z: -Math.sqrt(1 - 0.25 ** 2) },
      target: null,
    });
    assert.equal(contacts.length, 2);
    assert.equal(contacts[1].object, stack.collider);
    assert.ok(Math.abs(contacts[1].at.y - 1.052) < 1e-6);
  }
});
test("actual oblique thickness and weapon, not a wood tag alone, decide a through shot", () => {
  const wall = timber(3, 0.32);
  const steep = { x: 0.8, y: 0, z: -0.6 };
  assert.equal(fire([wall]).contacts.length, 2);
  assert.ok(!fire([wall], { dir: steep }).round.pierced);
  assert.ok(fire([wall], { dir: steep, slot: 3 }).round.pierced);
  assert.ok(fire([timber(3, 0.12)], { slot: 1 }).round.pierced);
  for (const slot of [1, 2, 4])
    assert.ok(!fire([wall], { slot }).round.pierced);
  for (const attrs of [
    { surface: "metal" },
    { surface: "concrete" },
    { vehicle: {} },
    { uplink: "M" },
    { barricade: {} },
  ]) {
    assert.ok(!fire([timber(3, 0.02, attrs)], { slot: 3 }).round.pierced);
  }
});
test("tick boundaries preserve remaining time, drop, clock and range after passage", () => {
  const stack = stackAt(0, 0, 1.4, 2);
  const target = { x: 0, y: 0.76, z: -45 };
  const results = [1 / 120, 1 / 240, 1 / 63, 1 / 1200].map((dt) => {
    const { round, contacts, ticks } = fire([stack.collider], { target, dt });
    assert.equal(contacts[1].object, target);
    const time = 3.3 / GEAR[0].velocity + (round.distance - 3.3) / round.cruise;
    assert.equal(ticks, Math.ceil(time / dt));
    return contacts[1].at.y;
  });
  assert.ok(Math.max(...results) - Math.min(...results) < 0.001);
  const { round } = fire([stack.collider], { target: null });
  assert.ok(Math.abs(round.distance - GEAR[0].range) < 1e-6);
});

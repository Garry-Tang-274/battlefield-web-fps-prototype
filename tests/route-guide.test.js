import test from "node:test";
import assert from "node:assert/strict";
import { box, createNav, distance, surfaceHeight } from "../src/core.js";
import { newRound } from "../src/modes.js";
import { chartSpan, channelBlocks, flooded } from "../src/theatre.js";
import {
  newGuide,
  chartLens,
  cursorPoint,
  pinAt,
  setPin,
  updateGuide,
} from "../src/route-guide.js";
import { orderAt, orderedMarker, trackOrder } from "../src/orders.js";

function match(mode = "training", size = 6) {
  return {
    ...newRound(mode, 1, size, "floodgate"),
    player: { x: 0, y: 0, z: 30 },
    time: 0,
    world: { limit: size === 6 ? 83 : 320, mobile: [], points: [] },
    guide: newGuide(),
  };
}
function advance(g, nav, objective) {
  g.time += 0.25;
  updateGuide(g, nav, objective);
  return g.guide.points;
}
test("map magnification keeps a marker or a supply request under the cursor and inside the survey", () => {
  for (const full of [true, false]) {
    const outer = chartSpan(full);
    for (const [u, v] of [
      [0, 0],
      [0.7, 0.17],
      [0.21, 0.9],
      [1, 1],
    ]) {
      const target = cursorPoint(full, u, v);
      const twice = chartLens(full, null, u, v, 1);
      assert.equal(twice.zoom, 2);
      const max = chartLens(full, twice, u, v, 1);
      assert.equal(max.zoom, full ? 4 : 2);
      assert.ok(distance(cursorPoint(full, u, v, max), target) < 1e-8);
      const wide = chartLens(full, max, 1 - u, 1 - v, -1);
      for (const at of [max, wide]) {
        assert.ok(cursorPoint(full, 0, 0, at).x >= -outer - 1e-8);
        assert.ok(cursorPoint(full, 1, 1, at).z <= outer + 1e-8);
      }
      assert.equal(chartLens(full, twice, u, v, -1), null);
      assert.equal(cursorPoint(full, 1.4, 0.75, max), null);
    }
  }
});

test("both charts are north-up, reject the margins and keep clicks on dry land", () => {
  for (const full of [false, true]) {
    const span = chartSpan(full);
    assert.deepEqual(cursorPoint(full, 0, 0), { x: -span, z: -span });
    assert.deepEqual(cursorPoint(full, 1, 1), { x: span, z: span });
    assert.deepEqual(cursorPoint(full, 0.5, 0.5), { x: 0, z: 0 });
    assert.equal(cursorPoint(full, 1.01, 0.5), null);
    assert.equal(cursorPoint(full, 0.5, NaN), null);
  }
  const g = match(),
    nav = createNav([box(0, 0, 10, 5, 12)], 80);
  assert.equal(pinAt(g, nav, null), null);
  assert.equal(pinAt(g, nav, { x: 0, z: 0 }), null);
  assert.equal(pinAt(g, nav, { x: 82, z: 42 }), null);
  const pin = pinAt(g, nav, { x: -5, z: 0.1 });
  assert.equal(pin.id, "Pin");
  assert.ok(pin.at.x < -5);
  assert.equal(pinAt(match("challenge"), nav, { x: 22, z: 1 }), null);
  assert.equal(
    pinAt(match("training", 16), { size: 300 }, { x: 134, z: 41 }),
    null,
  );
});

test("a player already touching a wall can follow every bend, with no shortcuts through corners", () => {
  const g = match(),
    wall = box(0, 0, 4, 4, 20),
    nav = createNav([wall], 36);
  Object.assign(g.player, { x: -2.4, z: 0 });
  const target = { x: 16, z: 0 };
  setPin(g.guide, pinAt(g, nav, target));
  const steps = advance(g, nav);
  assert.ok(steps.length >= 3);
  assert.ok(g.guide.metres > distance(g.player, target) + 5);
  let turns = 0;
  while (g.guide.pin && turns < 10) {
    const next = g.guide.points[0];
    assert.ok(next && nav.clear(g.player, next, [], 0.399));
    assert.ok(distance(next, g.player) > 0.1);
    Object.assign(g.player, next);
    advance(g, nav);
    turns++;
  }
  assert.ok(turns < 10);
  assert.equal(g.guide.pin, null);
  assert.equal(g.guide.metres, 0);
});
test("a nearby user pin on the other side of a fence still needs a detour", () => {
  const g = match(),
    nav = createNav([box(0, 0, 0.5, 1.8, 10)], 30);
  Object.assign(g.player, { x: -1.4, z: 0 });
  setPin(g.guide, pinAt(g, nav, { x: 2, z: 0 }));
  assert.ok(advance(g, nav).length >= 3);
  assert.ok(g.guide.pin);
  assert.ok(g.guide.metres > 10);
  assert.equal(g.guide.pin.at.x, 2);
});
test("a route from the tank farm crosses the west channel on a bridge and follows an escort", () => {
  const g = match("escort", 32),
    nav = createNav(channelBlocks(), 300);
  Object.assign(g.player, { x: -87.9, z: 38.1 });
  const drone = g.escort.lanes[0];
  const pin = pinAt(g, nav, { x: drone.x + 4, z: -3 });
  setPin(g.guide, pin);
  assert.equal(pin.id, "FlightW");
  assert.equal(pin.at, drone);
  const chain = [g.player, ...advance(g, nav)];
  assert.ok(chain.length >= 3);
  assert.ok(g.guide.metres > distance(g.player, drone));
  for (let i = 1; i < chain.length; i++) {
    const a = chain[i - 1],
      b = chain[i];
    for (let t = 0; t <= 1; t += 0.01) {
      const x = a.x * (1 - t) + t * b.x,
        z = a.z * (1 - t) + t * b.z;
      assert.ok(!flooded(x, z));
      if (Math.abs(x + 134) < 5) assert.ok(z >= -21 && z <= -3);
    }
  }
  drone.z = -12;
  advance(g, nav);
  assert.equal(g.guide.goal.z, -12);
  drone.locked = 1;
  advance(g, nav, g.escort.lanes[1]);
  assert.equal(g.guide.pin, null);
  assert.ok(distance(g.guide.goal, g.escort.lanes[1]) < 1);
});
test("manual directions yield to the mission on clear or stage change, not on a short pause", () => {
  const g = match("breakthrough", 32),
    nav = createNav([], 70);
  const post = { x: -14, z: -12, band: 0, id: "A" };
  g.world.points.push(post);
  const q = { x: 10, z: 18 };
  setPin(g.guide, pinAt(g, nav, post));
  advance(g, nav, q);
  assert.equal(g.guide.pin.id, "A");
  assert.deepEqual(g.guide.goal, { x: post.x, z: post.z });
  const original = g.guide.points;
  updateGuide(g, nav, q);
  assert.equal(g.guide.points, original);
  g.stage = 1;
  advance(g, nav, q);
  assert.equal(g.guide.pin, null);
  assert.deepEqual(g.guide.goal, q);
  setPin(g.guide, pinAt(g, nav, { x: -26, z: 10 }));
  updateGuide(g, nav, q);
  assert.equal(g.guide.goal.x, -26);
  setPin(g.guide, null);
  updateGuide(g, nav, q);
  assert.deepEqual(g.guide.goal, q);
});
test("roadblocks are replanned without invented paths, and shortcuts reopen", () => {
  const g = match(),
    nav = createNav([], 40);
  const q = { x: 0, z: -18 };
  assert.equal(advance(g, nav, q).length, 1);
  g.world.mobile.push(box(0, 0, 12, 3, 4));
  assert.ok(advance(g, nav, q).length > 1);
  g.world.mobile[0].disabled = true;
  assert.equal(advance(g, nav, q).length, 1);
  g.world.mobile.push(box(0, 0, 96, 3, 4));
  assert.equal(advance(g, nav, q).length, 0);
  assert.equal(g.guide.metres, 0);
  g.world.mobile.pop();
  g.time += 1;
  assert.equal(advance(g, nav, q).length, 1);
});
test("skip walking legs in a vehicle, water, parachute or casualty state; clear a pin on high ground", () => {
  const nav = createNav([], 300),
    g = match("training", 16),
    hill = { x: 266, z: 108 };
  const pin = pinAt(g, nav, hill);
  setPin(g.guide, pin);
  for (const key of ["vehicle", "swimming", "para", "dead"]) {
    assert.ok(advance(g, nav).length);
    g.player[key] = true;
    assert.equal(advance(g, nav).length, 0);
    assert.equal(g.guide.pin, pin);
    g.player[key] = false;
  }
  const y = surfaceHeight(hill.x, hill.z);
  assert.ok(y > 3);
  Object.assign(g.player, hill, { y: y + 18, vehicle: true });
  advance(g, nav);
  assert.equal(g.guide.pin, pin);
  Object.assign(g.player, { y, vehicle: false });
  advance(g, nav);
  assert.equal(g.guide.pin, null);
});
test("a side relay gets one squad marker, cancels on link and cannot take a new order until reset", () => {
  const g = match("escort", 32),
    q = g.escort.lanes[1];
  const pin = pinAt(g, null, q.relay);
  const dest = { ...pin.at, relayId: pin.relayId };
  assert.equal(pin.id, "RelayM");
  g.order = orderAt(g, "rally", dest);
  assert.equal(orderedMarker(g, g.order), "RelayM");
  assert.ok(trackOrder(g, 1 / 120));
  for (const team of [1, -1]) {
    q.relay.team = team;
    assert.equal(trackOrder(g, 1 / 120), false);
    assert.equal(orderAt(g, "rally", dest), null);
  }
  q.relay.team = 0;
  assert.ok(orderAt(g, "rally", dest));
  q.locked = 1;
  assert.equal(orderAt(g, "rally", dest), null);
});

test("a salvo pin stays on its exact grid cell even beside a moving uplink, and never becomes a foot route", () => {
  const g = match("broadside", 32);
  const nav = { size: 320 };
  g.player.ride = { chassis: { artillery: true } };
  g.player.vehicle = true;
  const q = g.broadside.lanes[1];
  let aim = { x: q.x + 1.9, z: q.z + 0.77 };
  const mark = pinAt(g, nav, aim);
  assert.deepEqual([mark.at.x, mark.at.z], [aim.x, aim.z]);
  assert.equal(pinAt(g, nav, { x: 321, z: 1 }), null);
  assert.equal(pinAt(g, nav, { x: 134, z: 41 }).at.x, 134);
  setPin(g.guide, mark);
  q.x += 14;
  advance(g, nav);
  assert.equal(g.guide.pin.at.x, aim.x);
  g.player.ride = null;
  g.player.vehicle = false;
  advance(g, nav);
  assert.equal(g.guide.pin, null);
});

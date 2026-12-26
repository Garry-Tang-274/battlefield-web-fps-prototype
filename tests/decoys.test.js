import test from "node:test";
import assert from "node:assert/strict";
import { FLEET } from "../src/vehicles.js";
import { GEAR, RIFT } from "../src/config.js";
import { freshPower } from "../src/drive-powers.js";
import {
  releaseFlares,
  reactToCharge,
  flareCharge,
  interference,
  FLARE_BURN,
  FLARE_DELAY,
} from "../src/decoys.js";
import { pendingArc, riftSight, riftFocus, hullLoss } from "../src/armor.js";
import { box } from "../src/core.js";

function flight(id = "kite", ai = false) {
  const v = {
    id,
    chassis: FLEET[id],
    power: freshPower(),
    enabled: true,
    team: ai ? -1 : 1,
    ai,
    x: 0,
    y: 24,
    z: -20,
    altitude: 24,
    yaw: 0,
    speed: 19,
    airDrift: 2,
    vertical: -1,
    obstacles: [],
  };
  const b = {
    specialist: true,
    team: -v.team,
    alive: true,
    arc: 0.31,
    target: v,
    arcAt: 0,
  };
  const g = {
    time: 13,
    player: { ride: ai ? null : v, invulnerable: 0 },
    bots: [b],
    world: { obstacles: [], fleet: [v] },
  };
  return { g, v, b };
}
test("only aircraft aloft have flares, tied to the hull and renewed on a fresh spawn", () => {
  const equipped = [];
  for (const id of Object.keys(FLEET)) {
    const { g, v } = flight(id);
    v.altitude = 3.99;
    assert.equal(releaseFlares(g, v), null);
    v.altitude = 4;
    const volley = releaseFlares(g, v);
    if (!volley) continue;
    equipped.push(id);
    assert.deepEqual(volley.pack, {
      at: 13,
      x: 0,
      y: 24,
      z: -20,
      vx: 2,
      vy: -1,
      vz: -19,
      yaw: 0,
    });
    v.crewSeat = 1;
    v.x = 62;
    assert.equal(volley.pack.x, 0);
    assert.equal(flareCharge(g, v), FLARE_DELAY);
    assert.equal(releaseFlares(g, v), null);
    g.time += FLARE_DELAY;
    v.destroyed = true;
    assert.equal(releaseFlares(g, v), null);
    v.destroyed = false;
    assert.ok(releaseFlares(g, v));
    v.power = freshPower();
    assert.equal(flareCharge(g, v), 0);
    assert.equal(interference(g, v), 0);
  }
  assert.deepEqual(equipped.sort(), ["kite", "osprey", "peregrine", "petrel"]);
});
test("a salvo drops only locks on that hull; a new RIFT charge starts from zero", () => {
  const { g, v, b } = flight();
  const mate = { ...b, arc: 0.81 },
    other = { ...b, target: {} };
  g.bots.push(mate, other);
  assert.equal(reactToCharge(g, v), null);
  assert.equal(releaseFlares(g, v).broken, 2);
  assert.deepEqual(
    g.bots.map((x) => x.arc),
    [0, 0, 0.31],
  );
  assert.equal(pendingArc(g, b, v, 1.19), false);
  assert.equal(b.arc, 0);
  assert.equal(hullLoss(g, v, 82, b, "siege"), 82);
  g.time += FLARE_BURN + 0.01;
  assert.equal(pendingArc(g, b, v, 1.17), false);
  assert.equal(pendingArc(g, b, v, 0.02), true);
  assert.equal(releaseFlares(g, v), null);
});
test("gunship reacts to a sustained lock only; a decoy is visible, not lockable through it or cover", () => {
  const { g, v, b } = flight("kite", true);
  const eye = { x: 0, y: v.y + v.chassis.roof * 0.56, z: 0 },
    dir = { x: 0, y: 0, z: -1 };
  g.world.obstacles.push(box(0, -20, 3, 3, 5, 24, { vehicle: v }));
  assert.equal(riftFocus(g, eye, dir), v);
  assert.equal(reactToCharge(g, v), null);
  b.arc = 0.59;
  const released = g.time;
  assert.equal(reactToCharge(g, v).broken, 1);
  assert.equal(riftSight(g, eye, dir), v);
  assert.equal(riftFocus(g, eye, dir), null);
  g.time += GEAR[RIFT].reload;
  assert.ok(interference(g, v) >= 0.5);
  assert.equal(riftFocus(g, eye, dir), null);
  v.obstacles = [box(0, -10, 4, 6, 2, 23)];
  g.world.obstacles.push(...v.obstacles);
  assert.equal(riftSight(g, eye, dir), null);
  g.world.obstacles.pop();
  v.obstacles = [];
  g.time = released + FLARE_BURN + 0.01;
  assert.equal(riftFocus(g, eye, dir), v);
});

import test from "node:test";
import assert from "node:assert/strict";
import { box } from "../src/core.js";
import {
  nearbyFrag,
  returnFrag,
  canSwing,
  shoutWarning,
} from "../src/danger.js";
import { stepThrow } from "../src/throw.js";
import { reportFor, captions } from "../src/reports.js";

function fixture() {
  const player = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.64, grenades: 0 };
  const prop = {
    fuse: 1.1,
    at: { x: 0.45, y: 0.13, z: -1.63 },
    v: { x: 0, y: 0, z: 0 },
    source: { team: -1 },
    atRest: true,
    bounces: 3,
  };
  return {
    player,
    prop,
    g: { world: { obstacles: [] }, player, grenades: [prop] },
  };
}

test("only dangerous frags announce themselves; direction is relative to actual look", () => {
  const { player, prop, g } = fixture();
  let r = nearbyFrag(g);
  assert.ok(r.canReturn && r.angle > 0 && r.angle < 0.4);
  player.yaw = Math.PI;
  r = nearbyFrag(g);
  assert.ok(!r.canReturn && Math.cos(r.angle) < -0.9);
  assert.equal(returnFrag(g), false);
  prop.source.team = 1;
  assert.equal(nearbyFrag(g), null);
  prop.source = player;
  prop.fuse = 2.63;
  prop.bounces = 0;
  assert.equal(nearbyFrag(g), null);
  prop.bounces = 1;
  assert.equal(nearbyFrag(g).prop, prop);
  prop.smoke = true;
  assert.equal(nearbyFrag(g), null);
});

test("a return redirects the existing body without resetting time or replenishing inventory", () => {
  const { player, prop, g } = fixture();
  assert.ok(returnFrag(g));
  assert.equal(prop.source, player);
  assert.equal(prop.fuse, 1.1);
  assert.equal(prop.at.z, -1.63);
  assert.equal(player.grenades, 0);
  assert.equal(g.grenades.length, 1);
  assert.ok(prop.counter && !prop.atRest);
  assert.equal(returnFrag(g), false);
  assert.equal(nearbyFrag(g), null);
  for (let i = 0; i < 120; i++) stepThrow(prop, g.world.obstacles, 1 / 120);
  assert.ok(prop.at.z < -12 && prop.fuse < 0.11);
  assert.equal(nearbyFrag(g), null);
});

test("squad callout requires a living witness and a useful warning window; one per enemy throw", () => {
  const { prop, g } = fixture();
  const b = { x: 6, y: 0, z: 0, alive: true, team: 1 };
  g.bots = [b];
  g.world.obstacles = [box(3, -1, 0.42, 7, 6)];
  assert.ok(nearbyFrag(g));
  assert.equal(shoutWarning(g), false);
  g.world.obstacles = [];
  for (const extra of [
    { insertion: {} },
    { passenger: {} },
    { x: 23 },
    { alive: false },
    { team: -1 },
  ]) {
    g.bots = [{ ...b, ...extra }];
    assert.equal(shoutWarning(g), false);
  }
  g.bots = [b];
  prop.fuse = 0.52;
  assert.equal(shoutWarning(g), false);
  prop.fuse = 1;
  prop.source = g.player;
  assert.equal(shoutWarning(g), false);
  prop.source = { team: -1 };
  assert.ok(shoutWarning(g));
  assert.equal(shoutWarning(g), false);
});

test("no prompt through walls, beyond reach, too late to swing or while bound to a vehicle", () => {
  const { player, g, prop } = fixture();
  g.world.obstacles = [box(0, -0.87, 5, 2, 0.4)];
  assert.equal(nearbyFrag(g), null);
  assert.equal(returnFrag(g), false);
  g.world.obstacles = [];
  prop.at.z = -4;
  assert.equal(nearbyFrag(g).canReturn, false);
  assert.equal(returnFrag(g), false);
  prop.at.z = -1;
  prop.fuse = 0.08;
  assert.equal(nearbyFrag(g).canReturn, false);
  prop.fuse = 1.1;
  for (const flag of [
    "dead",
    "switchTime",
    "vault",
    "rescuing",
    "dive",
    "operating",
    "vehicle",
    "grenadeTime",
  ]) {
    player[flag] = 1;
    assert.equal(canSwing(player), false);
    assert.ok(!nearbyFrag(g)?.canReturn);
    player[flag] = 0;
  }
  player.meleeTime = 0.2;
  assert.ok(!canSwing(player));
  assert.ok(returnFrag(g), "contact within an existing swing must still work");
});

test("control radio announces useful events, not the full stream of captures", () => {
  const g = { player: { x: 0, z: 0 }, attack: -1 };
  const capture = { type: "capture", point: { id: "C", x: 87, z: 0 }, team: 1 };
  assert.ok(!reportFor(g, capture));
  capture.present = true;
  assert.equal(reportFor(g, capture), "secure");
  capture.team = -1;
  capture.present = false;
  assert.ok(!reportFor(g, capture));
  g.order = { label: "C" };
  assert.equal(reportFor(g, capture), "lost");
  assert.equal(reportFor(g, { type: "advance" }), "retreat");
  g.attack = 1;
  assert.equal(reportFor(g, { type: "advance" }), "advance");
  assert.equal(reportFor(g, { type: "dock", sprint: true }), "sprint");
  assert.equal(
    reportFor(g, { type: "dock", sprint: true, winner: -1 }),
    "defeat",
  );
  assert.equal(reportFor(g, { winner: 1 }), "victory");
  assert.equal(reportFor(g, { winner: 0 }), null);
  assert.equal(reportFor(g, { type: "collect" }), "extract");
  for (const pair of Object.values(captions))
    assert.ok(pair.length === 2 && pair[0] && pair[1]);
});

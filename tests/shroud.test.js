import test from "node:test";
import assert from "node:assert/strict";
import { castWorld, box } from "../src/core.js";
import { actionsOf, freshPower, pattern } from "../src/drive-powers.js";
import { FLEET } from "../src/vehicles.js";
import { smokeStep, screened, releaseSmoke, MAX_CLOUDS } from "../src/smoke.js";
import {
  SHROUD_DELAY,
  chargeSource,
  alarmHeading,
  rack,
  rackTime,
  eject,
  rallyScreen,
} from "../src/shroud.js";
import { hullLoss, mountedLoss, riftFocus, hullCenter } from "../src/armor.js";

const point = { x: 0, y: 1.6, z: 32 };
function match(id = "orca") {
  const ride = {
    ...point,
    x: 0,
    z: 0,
    y: 0,
    id,
    chassis: FLEET[id],
    team: 1,
    enabled: true,
    obstacles: [],
    power: freshPower(),
  };
  return {
    time: 10,
    bots: [],
    player: { ...ride, yaw: 0, ride },
    smoke: [],
    world: { obstacles: [], fleet: [ride] },
  };
}
test("Y projects a fast, short screen only on the five surface armour types", () => {
  assert.deepEqual(
    Object.keys(FLEET)
      .filter((id) => rack(match(id).player.ride))
      .sort(),
    ["bastion", "bison", "marlin", "orca", "squall"],
  );
  for (const id of ["bastion", "bison", "marlin", "orca", "squall"]) {
    const g = match(id),
      v = g.player.ride;
    const at = eject(g, v);
    assert.ok(at.z < -5.7 && Math.abs(at.x) < 0.001);
    assert.equal(rackTime(g, v), SHROUD_DELAY);
    g.time += 0.19;
    smokeStep(g);
    assert.ok(screened(g, hullCenter(v), { x: 0, y: 1.5, z: -24 }));
    assert.ok(!screened(g, hullCenter(v), { x: 24, y: 1.5, z: 0 }));
    g.time += 7.4;
    smokeStep(g);
    assert.equal(g.smoke.length, 0);
    g.player.ride = null;
    assert.ok(!eject(g, v));
    g.time += SHROUD_DELAY - 7.59;
    assert.ok(eject(g, v));
  }
});
test("an imminent valid lock overrides aim, not sight checks, time or damage rules", () => {
  const g = match(),
    v = g.player.ride;
  const source = { ...point, team: -1, alive: true, target: v, arc: 0.76 };
  assert.equal(chargeSource(g), null);
  g.bots = [
    { ...source, z: -32, arc: 0.36 },
    source,
    { ...source, arc: 0.8, alive: false },
    { ...source, target: null, arc: 0.98 },
  ];
  assert.equal(chargeSource(g), source);
  assert.equal(alarmHeading(g.player, source), Math.PI);
  eject(g, v, chargeSource(g));
  g.time += 0.22;
  smokeStep(g);
  assert.ok(screened(g, point, hullCenter(v)));
  assert.ok(!screened(g, { ...point, z: -32 }, hullCenter(v)));
  // The other side still hits the hull physically, but can no longer
  // establish a RIFT target on it through the same screen.
  v.ai = true;
  v.team = -1;
  g.player.ride = null;
  const hull = box(0, 0, 3.5, 2.6, 6.4, 0, { vehicle: v });
  const dir = { x: 0, y: 0, z: -1 };
  g.world.obstacles = [hull];
  assert.equal(castWorld(point, dir, [hull], 60).collider.vehicle, v);
  assert.equal(riftFocus(g, point, dir), null);
  g.time += 8;
  smokeStep(g);
  assert.equal(riftFocus(g, point, dir), v);
});
test("a screen against a high helicopter covers the roof, not the road ahead", () => {
  const g = match(),
    v = g.player.ride,
    sky = { x: 0, y: 50, z: 21 };
  const at = eject(g, v, sky);
  assert.ok(at.z > 0.5 && at.z < 1);
  g.time += 0.31;
  smokeStep(g);
  assert.ok(screened(g, sky, hullCenter(v)));
});
test("armour reacts to sustained direct fire, including a burst crossing 55% health", () => {
  for (const id of ["squall", "kite", "marlin"]) {
    const g = match(),
      v = g.player.ride,
      gun = match(id).player.ride,
      cast = { v: gun, origin: point };
    g.player.ride = gun;
    v.ai = true;
    v.team = -1;
    const impact = mountedLoss(cast, v, pattern(gun, false)[0].strength);
    const loss = hullLoss(g, v, impact, g.player, "siege", cast);
    assert.ok(loss < 55 && loss * 2 >= 55, id);
    v.health = v.chassis.health * 0.55 + loss * 0.5;
    assert.equal(rallyScreen(g, v, point, loss, cast), null);
    g.time += actionsOf(gun).interval;
    v.health -= loss;
    assert.ok(rallyScreen(g, v, point, loss, cast)?.z > 0, id);
    assert.equal(rackTime(g, v), SHROUD_DELAY);
    assert.equal(rallyScreen(g, v, point, loss, cast), null);
    assert.equal(g.smoke.length, 1);
  }
});
test("isolated hits, splash and barrage cannot build pressure on the smoke rack", () => {
  const g = match(),
    v = g.player.ride,
    cast = { v: match("squall").player.ride };
  v.ai = true;
  v.health = 300;
  assert.equal(rallyScreen(g, v, point, 36, cast), null);
  g.time += 0.51;
  assert.equal(rallyScreen(g, v, point, 36, cast), null);
  for (const splash of [null, { ...cast, special: true }, { rack: {} }]) {
    assert.equal(rallyScreen(g, v, point, 54, splash), null);
  }
  v.power = freshPower();
  assert.equal(rallyScreen(g, v, point, 24, cast), null);
  g.time += 0.17;
  assert.equal(rallyScreen(g, v, point, 25, cast), null);
  g.time += 0.17;
  assert.ok(rallyScreen(g, v, point, 6, cast));
});
test("a wall arrests the ejection, simulated crews react to heavy impacts only, never dummies", () => {
  const g = match(),
    v = g.player.ride;
  v.ai = true;
  v.obstacles = [box(0, 4.2, 8, 4, 1)];
  v.health = v.chassis.health * 0.8;
  assert.equal(rallyScreen(g, v, point, 100), null);
  v.health = v.chassis.health * 0.48;
  v.dummy = true;
  assert.equal(rallyScreen(g, v, point, 100), null);
  v.dummy = false;
  assert.equal(rallyScreen(g, v, point, 4), null);
  const at = rallyScreen(g, v, point, 100);
  assert.ok(at.z > 2.5 && at.z < 3.7);
  assert.equal(rallyScreen(g, v, point, 100), null);
  assert.equal(g.smoke.length, 1);
  v.power = freshPower();
  assert.equal(rallyScreen(g, v, point, 100), null);
  g.smoke.length = 0;
  for (let n = 0; n < MAX_CLOUDS; n++)
    releaseSmoke(g, { x: 60 + n, y: 1, z: 60 });
  assert.equal(rallyScreen(g, v, point, 100), null);
  assert.equal(rackTime(g, v), 0);
});

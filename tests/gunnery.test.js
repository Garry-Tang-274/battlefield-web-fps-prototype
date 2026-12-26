import test from "node:test";
import assert from "node:assert/strict";
import { freshPower } from "../src/drive-powers.js";
import { FLEET } from "../src/vehicles.js";
import { pulseField } from "../src/pulse-field.js";
import { yawDelta, ranging, identify } from "../src/gunnery.js";
import { box } from "../src/core.js";
import { releaseSmoke, smokeStep } from "../src/smoke.js";
import { newRound } from "../src/modes.js";
import { podOrigin } from "../src/ordnance.js";

function duel(id = "orca") {
  const v = {
    id,
    team: -1,
    ai: true,
    enabled: true,
    chassis: FLEET[id],
    x: 0,
    y: 0,
    z: 40,
    yaw: 0,
    obstacles: [],
    power: freshPower(),
  };
  const p = {
    x: 0,
    y: 0,
    z: 0,
    eye: 1.62,
    offsetX: 0,
    offsetZ: 0,
    yaw: 0,
    invulnerable: 0,
    dead: false,
    lastShot: -99,
  };
  const g = {
    ...newRound("conquest", 1, 16),
    player: p,
    bots: [],
    world: { fleet: [v], colliders: v.obstacles },
    smoke: [],
    time: 0,
  };
  const fire = [],
    hits = [];
  const field = pulseField(g, {
    start() {
      fire.push(g.time);
    },
    unit(u) {
      hits.push(u);
    },
    trail() {},
    impact() {},
  });
  function frames(n) {
    for (let i = 0; i < n; ++i) {
      g.time += 1 / 120;
      smokeStep(g);
      field.step(1 / 120);
    }
  }
  return { v, p, g, field, frames, fire, hits };
}

test("ground gunners feed AP against protected surface vehicles, HE against aircraft and soft targets", () => {
  for (const gun of ["orca", "bison"]) {
    for (const [id, chassis] of Object.entries(FLEET)) {
      const { v, p, frames } = duel(gun);
      p.ride = { id, chassis, x: 0, y: chassis.air ? 8 : 0, z: 0 };
      frames(1);
      assert.equal(v.watch.target, p.ride);
      const ap = ["orca", "bison", "squall", "bastion", "marlin"].includes(id);
      assert.equal(v.power.ap, ap, gun + " → " + id);
    }
  }
});

test("the floating sight warns before a gunship fires; ducking into smoke cancels the pass", () => {
  const { g, v, frames, fire } = duel("kite");
  v.y = v.altitude = 24;
  frames(56);
  assert.equal(ranging(g), v);
  assert.equal(fire.length, 0);
  const cloud = releaseSmoke(g, { x: 0, y: 0, z: 2 }, false, true);
  frames(99);
  assert.equal(ranging(g), null);
  assert.equal(fire.length, 0);
  cloud.until = g.time;
  frames(91);
  assert.equal(ranging(g), v);
  assert.equal(fire.length, 0);
  frames(103);
  assert.equal(fire.length, 1);
  assert.equal(v.power.ap, false);
});

test("KT-28 cannot fire through its tail, bank time on the ground or shoot straight through its rotor", () => {
  const { v, p, g, fire, frames } = duel("kite");
  v.y = v.altitude = 18;
  p.z = 82;
  p.y = 18;
  frames(376);
  assert.equal(ranging(g), null);
  p.z = 19;
  p.y = 50;
  frames(376);
  assert.equal(fire.length, 0);
  p.y = 0;
  v.altitude = 2.5;
  frames(289);
  assert.equal(v.watch, null);
  v.altitude = 18;
  frames(79);
  assert.equal(fire.length, 0);
  frames(100);
  assert.equal(fire.length, 1);
});

test("each KT-28 volley pulse departs its moving chin mount, aimed at the same sampled position", () => {
  const { v, p, g } = duel("kite");
  v.y = v.altitude = 21;
  const paths = [];
  const f = pulseField(g, {
    start() {},
    unit() {},
    impact() {},
    trail(_, from, to) {
      paths.push({ from, to });
    },
  });
  const go = () => {
    g.time += 1 / 120;
    f.step(1 / 120);
  };
  for (let i = 0; i < 180 && !paths.length; i++) go();
  assert.equal(paths.length, 1);
  assert.deepEqual(paths[0].from, podOrigin(v));
  v.roll = -0.16;
  for (let i = 0; i < 60 && paths.length < 2; i++) {
    p.x += 0.06;
    v.x += 0.17;
    go();
  }
  assert.equal(paths.length, 2);
  assert.deepEqual(paths[1].from, podOrigin(v));
  assert.ok(paths[1].from.x > paths[0].from.x + 4);
  assert.ok(Math.abs(paths[1].to.x) < 0.01);
});

test("a rear contact makes the turret move through every bearing; shots cannot snap, even at the ±π seam", () => {
  assert.ok(Math.abs(yawDelta(-Math.PI + 0.01, Math.PI - 0.02) - 0.03) < 1e-8);
  for (const id of ["orca", "bison"]) {
    const { v, p, frames, fire, g } = duel(id);
    p.z = 79;
    p.x = 0.3;
    let prev = 0;
    for (let i = 0; i < 550 && !fire.length; i++) {
      frames(1);
      assert.ok(
        Math.abs(yawDelta(v.laid.yaw, prev)) <=
          (id === "orca" ? 0.94 : 1.51) / 120 + 1e-7,
      );
      if (i === 194) p.x = -0.35;
      prev = v.laid.yaw;
    }
    assert.equal(fire.length, 1);
    assert.ok(fire[0] > (id === "orca" ? 3.3 : 2.07));
    assert.equal(ranging(g), null);
    assert.ok(Math.cos(v.laid.yaw) < -0.999);
  }
});

test("a watched runner can mask the lane; the gun cannot bank time through smoke or transfer it to another target", () => {
  const { v, p, g, frames, fire } = duel();
  frames(70);
  assert.equal(ranging(g), v);
  const c = releaseSmoke(g, { x: 0, y: 0, z: 20 });
  frames(160);
  assert.equal(ranging(g), null);
  assert.equal(fire.length, 0);
  c.until = g.time;
  frames(111);
  assert.equal(ranging(g), v);
  assert.equal(fire.length, 0);
  const another = { x: p.x, y: p.y, z: p.z, yaw: 0, alive: true, team: 1 };
  g.bots.push(another);
  p.dead = true;
  frames(120);
  assert.equal(fire.length, 0);
  assert.equal(v.watch.target, another);
  frames(88);
  assert.equal(fire.length, 1);
});

test("a last-tick friendly crossing, hard cover or seat change cancels release; a shell in flight can still strike new cover", () => {
  for (const kind of ["mate", "wall", "seat", "flight"]) {
    const { v, p, g, field, frames, hits, fire } = duel();
    frames(1);
    while (g.time + 1 / 120 < v.watch.ready) frames(1);
    assert.equal(ranging(g), v);
    if (kind === "flight") {
      frames(1);
      assert.equal(fire.length, 1);
      assert.equal(field.shells.length, 1);
    }
    if (kind === "mate")
      g.bots.push({ team: -1, alive: true, x: 0, y: 0, z: 20 });
    else if (kind === "seat")
      p.ride = { ...v, id: "kite", x: 0, z: 0, team: 1, ai: false };
    else v.obstacles.push(box(0, 20, 6, 3, 1));
    frames(13);
    assert.equal(fire.length, kind === "flight" ? 1 : 0, kind);
    assert.equal(field.shells.length, 0);
    assert.deepEqual(hits, []);
  }
});

test("rangefinders distinguish vehicles, crouched, quiet and firing infantry; air and ground have separate acquisition", () => {
  const { v, p, g } = duel();
  assert.ok(identify(g, v, 90) < 1);
  assert.equal(identify(g, p, 85), Infinity);
  assert.ok(identify(g, p, 70) > 2);
  p.eye = 1.06;
  assert.equal(identify(g, p, 60), Infinity);
  p.lastShot = g.time;
  p.report = { hushed: true };
  assert.equal(identify(g, p, 85), Infinity);
  p.report.hushed = false;
  assert.ok(identify(g, p, 85) < 1.2);
  p.para = true;
  assert.equal(identify(g, p, 30), 1.22);
});

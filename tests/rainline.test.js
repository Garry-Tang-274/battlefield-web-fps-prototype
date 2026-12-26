import test from "node:test";
import assert from "node:assert/strict";
import { box, distance } from "../src/core.js";
import { newRound } from "../src/modes.js";
import { newBroadside, LINK_HP } from "../src/broadside.js";
import { pulseField } from "../src/pulse-field.js";
import { arcAt } from "../src/barrage.js";
import {
  RAINLINE,
  pattern,
  newRainline,
  deployRainline,
  recallRainline,
  fireRainline,
  stepRainline,
} from "../src/rainline.js";
import { opticalContact, outlineArcs } from "../src/downlink.js";
import {
  enterSight,
  lowerSight,
  stepSight,
  steerSight,
  zoomDrone,
  sightPlot,
  commitSight,
  focusOrder,
  flightCamera,
  patternKey,
} from "../src/salvo-sight.js";
import { nextMove } from "../src/pause-report.js";

function runRange() {
  const walls = [];
  const p = {
    x: 0,
    y: 0,
    z: 60,
    yaw: 0,
    pitch: 0.32,
    grounded: true,
    eye: 1.7,
    health: 100,
  };
  const g = {
    ...newRound("conquest", 1, 32),
    time: 0,
    player: p,
    bots: [],
    targets: [],
    rainline: newRainline(),
    world: { limit: 320, obstacles: walls, colliders: walls, fleet: [] },
  };
  const log = { launch: [], impact: [], unit: [], confirm: [], fall: [] },
    io = {};
  for (const [key, a] of Object.entries(log))
    io[key] = (...args) => a.push([g.time, ...args]);
  const field = pulseField(g, io);
  const run = (seconds, step = 1 / 120) => {
    for (let i = 0; i < Math.round(seconds / step); i++) {
      g.time += step;
      stepRainline(g);
      stepSight(g, step, 1.6);
      field.step(step);
    }
  };
  return { g, p, field, run, log, walls, io };
}
const at = { x: 0, z: -66 };
test("only a free operator on open ground can unfold; free recall before release", () => {
  const { g, p, run, walls } = runRange();
  for (const k of [
    "dead",
    "vehicle",
    "vault",
    "operating",
    "prepare",
    "slide",
    "para",
  ]) {
    p[k] = true;
    assert.match(deployRainline(g), /FOOT/);
    p[k] = false;
  }
  g.signal = { carrier: p };
  assert.match(deployRainline(g), /FOOT/);
  g.signal = null;
  walls.push(box(0, 60, 10, 0.2, 10, 5));
  assert.match(deployRainline(g), /GROUND/);
  walls.length = 0;
  assert.equal(deployRainline(g), true);
  run(0.6);
  assert.equal(fireRainline(g, at), false);
  recallRainline(g);
  assert.equal(g.rainline.rack, null);
  assert.equal(g.rainline.ready, 0);
  g.mode = "challenge";
  assert.match(deployRainline(g), /GUNS/);
});

test("RMB opens immediately above the real world, never at an M pin; steering moves all 12 marks before the camera", () => {
  const { g, p, run } = runRange();
  g.guide = { pin: { at: { x: 100, z: 180 } } };
  assert.equal(enterSight(g, 16 / 9), false);
  assert.equal(deployRainline(g), true);
  run(1.2);
  assert.equal(g.rainline.sight, null);
  assert.match(nextMove(g)[1], /RMB/);
  assert.equal(enterSight(g, 16 / 9), true);
  const s = g.rainline.sight;
  assert.deepEqual(s.aim, { x: 0, z: -36 });
  const camera = {
    position: {
      set(...values) {
        this.xyz = values;
      },
    },
    rotation: {
      set(...values) {
        this.xyz = values;
      },
    },
    updateProjectionMatrix() {},
    updateMatrixWorld() {},
  };
  flightCamera(g, camera);
  assert.deepEqual(camera.position.xyz, [0, 108, -36]);
  assert.equal(camera.rotation.xyz[0], -Math.PI / 2);
  const before = sightPlot(g);
  s.keys.add("KeyD");
  run(0.13);
  const after = sightPlot(g);
  assert.equal(s.x, 0);
  assert.ok(s.aim.x > 1);
  for (const [i, m] of after.marks.entries()) {
    assert.ok(Math.abs(m.x - before.marks[i].x - s.aim.x) < 1e-8);
    assert.equal(m.z, before.marks[i].z);
  }
  s.keys.clear();
  for (const direction of [1, 1, -1, -1]) {
    zoomDrone(g, 16 / 9, direction);
    assert.deepEqual(sightPlot(g), after);
  }
  assert.equal(s.zoom, 1);
  steerSight(g, "KeyW", 1.6);
  s.keys.delete("KeyW");
  assert.ok(s.aim.z < after.centre.z - 0.5);
  steerSight(g, "ArrowDown", 1.6);
  s.keys.delete("ArrowDown");
  assert.equal(p.x, 0);
  assert.equal(p.z, 60);
  assert.equal(p.yaw, 0);
  assert.equal(p.pitch, 0.32);
  assert.match(nextMove(g)[0], /12/);
  lowerSight(g);
  assert.equal(g.rainline.ready, 0);
  assert.equal(enterSight(g, 16 / 9), true);
  assert.deepEqual(sightPlot(g), after);
});
test("first-frame release is one immutable order even if keys, observation and handset change during flight", () => {
  const { g, run, log } = runRange();
  deployRainline(g);
  enterSight(g, 16 / 9);
  const plot = sightPlot(g);
  assert.equal(commitSight(g), true);
  assert.equal(commitSight(g), false);
  const s = g.rainline.sight;
  s.keys.add("KeyW");
  s.keys.add("ShiftRight");
  run(0.46);
  assert.ok(s.z < -75);
  assert.equal(patternKey(g, "KeyR", 16 / 9), false);
  assert.deepEqual(sightPlot(g), plot);
  assert.deepEqual(
    g.rockets.map((r) => r.end),
    plot.marks,
  );
  assert.equal(g.rainline.rack.opened, 1);
  lowerSight(g);
  assert.equal(enterSight(g, 16 / 9), true);
  assert.equal(commitSight(g), false);
  assert.deepEqual(sightPlot(g), plot);
  recallRainline(g);
  run(8);
  assert.equal(log.impact.length, 12);
  assert.equal(g.stats.shots, 1);
});

test("area covers the reticle; sweep endpoints define a directional strip, never one shell", () => {
  const point = pattern(at);
  assert.equal(point.marks.length, 12);
  assert.equal(point.sweep, false);
  assert.ok(Math.abs(point.marks.reduce((a, m) => a + m.x, 0)) < 0.0001);
  const line = pattern(at, { x: 220, z: -66 });
  assert.ok(line.sweep);
  assert.equal(line.span, RAINLINE.swath);
  assert.equal(line.marks.at(-1).x, 84);
  const reverse = pattern({ x: 84, z: -66 }, at);
  for (let i = 0; i < 12; i++)
    assert.ok(distance(line.marks[i], reverse.marks[11 - i]) < 0.001);
});
test("a compressed sweep remains a full strip centred on the reticle in either direction", () => {
  const left = { x: -3, z: -66 },
    right = { x: 3, z: -66 };
  const short = pattern(left, right);
  assert.equal(short.span, 22);
  assert.equal(short.marks[0].x, -11);
  assert.equal(short.marks.at(-1).x, 11);
  assert.deepEqual(short.marks, pattern(right, left).marks.reverse());
  assert.equal(pattern(left, at).sweep, false);

  const { g } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  const s = g.rainline.sight;
  patternKey(g, "KeyR", 1.6);
  for (let i = 0; i < 30; i++) patternKey(g, "BracketLeft", 1.6);
  assert.equal(s.length, RAINLINE.minSweep);
  const plot = sightPlot(g);
  assert.ok(distance(plot.centre, s.aim) < 1e-8);
  assert.equal(plot.marks.length, 12);
  assert.ok(Math.abs(plot.span - 22) < 1e-8);
  assert.equal(commitSight(g), true);
  assert.deepEqual(
    g.rockets.map((r) => r.end),
    plot.marks,
  );
});
test("reframe shows the ordered strip, not a moving target, and cannot repeat a salvo", () => {
  const { g, run } = runRange();
  g.mode = "training";
  deployRainline(g);
  enterSight(g, 1.6);
  run(1);
  const s = g.rainline.sight;
  assert.equal(focusOrder(g, 1.6), false);
  const end = { x: 0, z: -150 };
  assert.equal(fireRainline(g, at, end), true);
  const { shots, plot } = g.rainline.rack;
  assert.equal(plot.eta, shots[0].duration + RAINLINE.align);
  assert.ok(Number.isFinite(plot.yaw)); // inset camera faces the centre
  end.z = -45;
  s.x = 130;
  s.z = 20;
  s.zoom = 4;
  assert.equal(focusOrder(g, 1.6), true);
  assert.equal(s.zoom, 1);
  assert.ok(Math.abs(s.x) < 1e-6 && Math.abs(s.z + 108) < 1e-6);
  recallRainline(g);
  run(10.1);
  assert.equal(deployRainline(g), true);
  run(1.1);
  assert.equal(focusOrder(g, 1.6), false);
  enterSight(g, 1.6);
  const next = g.rainline.sight;
  assert.equal(focusOrder(g, 1.6), true);
  assert.equal(next.z, s.z);
  assert.equal(g.stats.shots, 1);
  assert.equal(g.rockets.length, 0);
  assert.equal(newRainline().lastPlot, null);
});
test("the swath shows exposed edges only, including gaps on long sweeps and arcs crossing north", () => {
  const a = { x: 0, y: 0, r: 10 },
    b = { x: 10, y: 0, r: 10 };
  const [[lo, hi]] = outlineArcs(a, [a, b]);
  assert.ok(
    Math.abs(lo - Math.PI / 3) < 1e-9 &&
      Math.abs(hi - (5 * Math.PI) / 3) < 1e-9,
  );
  assert.equal(outlineArcs(b, [a, b]).length, 2);
  assert.deepEqual(outlineArcs(a, [a, { ...b, x: 20 }]), [[0, Math.PI * 2]]);
  assert.deepEqual(outlineArcs(a, [a, { ...b, r: 21 }]), []);
  for (const end of [at, { x: 84, z: -66 }]) {
    const discs = pattern(at, end).marks.map((m) => ({
      x: m.x,
      y: m.z,
      r: RAINLINE.radius,
    }));
    for (const d of discs) {
      const arcs = outlineArcs(d, discs);
      for (let i = 0; i < 72; i++) {
        const theta = ((i + 0.5) * Math.PI) / 36;
        const x = d.x + d.r * Math.cos(theta),
          y = d.y + d.r * Math.sin(theta);
        const visible = discs.every(
          (o) => o === d || Math.hypot(o.x - x, o.y - y) >= o.r,
        );
        assert.equal(
          arcs.some(([lo, hi]) => lo <= theta && hi >= theta),
          visible,
        );
      }
    }
  }
});
test("short taps between ticks move the 4× footprint and adjust a sweep without panning the camera", () => {
  const { g } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  zoomDrone(g, 1.6, 1);
  const s = g.rainline.sight;
  const tap = (code) => {
    steerSight(g, code, 1.6);
    s.keys.delete(code);
  };
  const cameraZ = s.z;
  const before = sightPlot(g);
  tap("KeyW");
  const after = sightPlot(g);
  assert.equal(s.z, cameraZ);
  for (const [i, m] of before.marks.entries())
    assert.ok(after.marks[i].z < m.z);
  patternKey(g, "KeyR", 1.6);
  const strip = sightPlot(g);
  tap("KeyQ");
  const turned = sightPlot(g);
  assert.ok(distance(strip.centre, turned.centre) < 1e-8);
  assert.ok(distance(strip.marks[0], turned.marks[0]) > 0.5);
  tap("KeyE");
  assert.deepEqual(sightPlot(g), strip);
});

test("keyboard-only sweep rotates around its center, fits the view and fires the actual preview", () => {
  const { g, run } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  const s = g.rainline.sight;
  zoomDrone(g, 1.6, 1);
  assert.equal(s.zoom, 4);
  assert.equal(patternKey(g, "KeyR", 1.6), true);
  for (let i = 0; i < 13; i++) patternKey(g, "BracketRight", 1.6);
  assert.equal(s.length, 84);
  s.keys.add("KeyE");
  run(0.88);
  s.keys.clear();
  const plot = sightPlot(g);
  assert.equal(s.zoom, 1);
  assert.ok(distance(plot.centre, s.aim) < 1e-8);
  assert.ok(plot.sweep && plot.span > 83.99);
  assert.equal(plot.marks.length, 12);
  assert.equal(commitSight(g), true);
  assert.deepEqual(
    g.rockets.map((r) => r.end),
    plot.marks,
  );
});

test("arrows, boost, diagonals, limits and rejected orders keep the shooter in place and the rack ready", () => {
  const { g, p, run } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  const s = g.rainline.sight;
  const start = { ...s.aim };
  s.keys.add("ArrowRight");
  s.keys.add("ArrowDown");
  s.keys.add("ShiftLeft");
  run(0.5);
  const moved = distance(start, s.aim);
  assert.ok(Math.abs(moved - 82 / Math.sqrt(2)) < 1e-6);
  assert.ok(Math.abs(s.aim.x - s.aim.z + start.z) < 1e-6);
  assert.ok(s.x > 0 && s.z > start.z);
  run(5);
  assert.deepEqual(s.aim, { x: 320, z: 320 });
  assert.match(commitSight(g), /OUTSIDE/);
  assert.equal(g.rockets.length, 0);
  assert.equal(g.rainline.ready, 0);
  s.keys.clear();
  s.aim = { x: p.x, z: p.z };
  assert.match(sightPlot(g).reason, /MIN/);
  assert.match(commitSight(g), /MIN/);
  s.aim = { x: 260, z: -300 };
  assert.match(commitSight(g), /MAX/);
  assert.equal(g.stats.shots, 0);
  assert.equal(p.z, 60);
});

test("live feedback uses applied damage and counts an effective rocket only once across multiple casualties", () => {
  const { g, run, io } = runRange();
  const b = {
    team: -1,
    alive: true,
    x: 0,
    z: -66,
    y: 0,
    duck: 0,
    yaw: 0,
    health: 13,
  };
  g.bots.push(b, { ...b, health: 19 });
  io.unit = (target, n) => {
    target.health = Math.max(0, target.health - n);
    target.alive = target.health > 0;
  };
  deployRainline(g);
  enterSight(g, 1.6);
  run(1);
  const rack = g.rainline.rack;
  assert.equal(fireRainline(g, at), true);
  assert.match(nextMove(g)[1], /continue/);
  run(7);
  assert.equal(rack.hits, 1);
  assert.equal(rack.damage, 32);
  assert.deepEqual(rack.shots.map((s) => s.applied).filter(Boolean), [32]);
  assert.equal(g.stats.salvoHits, 1);
});

test("a salvo can break an exposed enemy uplink and report its remaining HP only once", () => {
  const { g, run, log } = runRange();
  g.broadside = newBroadside(6);
  const q = g.broadside.lanes[0];
  Object.assign(q, at, { phase: "link", side: -1, health: LINK_HP, left: 7 });
  deployRainline(g);
  enterSight(g, 1.6);
  run(1);
  const rack = g.rainline.rack;
  assert.equal(fireRainline(g, at), true);
  run(8);
  assert.equal(q.phase, "reset");
  assert.ok(rack.hits > 1 && rack.hits < 12);
  assert.equal(Math.round(rack.damage), LINK_HP);
  assert.equal(rack.shots.filter((s) => s.applied > 0).length, rack.hits);
  assert.equal(
    Math.round(rack.shots.reduce((n, s) => n + s.applied, 0)),
    LINK_HP,
  );
  assert.equal(g.stats.intercepts, 1);
  assert.equal(g.stats.salvoHits, 1);
  assert.equal(g.stats.hits, 1);
  assert.equal(log.confirm.length, 1);
});

test("overshoot, short rounds or a blocked launch never charge the rack or publish partial volleys", () => {
  const { g, run, walls } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  run(1.1);
  assert.match(fireRainline(g, { x: 0, z: 60 }), /MIN/);
  assert.match(fireRainline(g, { x: 319, z: -301 }), /MAX|OUTSIDE/);
  assert.match(fireRainline(g, { x: 319, z: 0 }), /OUTSIDE/);
  walls.push(box(0, 58, 16, 0.3, 9, 4));
  assert.match(fireRainline(g, at), /OVERHEAD/);
  assert.equal(g.stats.shots, 0);
  assert.equal(g.rainline.ready, 0);
  assert.equal(g.rockets.length, 0);
});

test("one commit launches twelve independent arcs over three seconds, including after leaving the sight", () => {
  for (const step of [1 / 60, 1 / 120]) {
    const { g, run, log } = runRange();
    const b = {
      team: -1,
      alive: true,
      x: 0,
      z: -66,
      y: 0,
      duck: 0,
      yaw: 0,
      health: 100,
    };
    g.bots.push(b, { ...b, team: 1 });
    deployRainline(g);
    enterSight(g, 1.6);
    run(1);
    assert.equal(fireRainline(g, at), true);
    assert.equal(fireRainline(g, at), false);
    const shots = g.rockets.slice();
    assert.equal(shots.length, 12);
    assert.ok(shots.every((r) => arcAt(r, 0.5).y > 30));
    run(1, step);
    recallRainline(g);
    assert.equal(log.launch.length, 3);
    assert.match(deployRainline(g), /RELOAD/);
    run(9, step);
    assert.equal(g.rockets.length, 0);
    assert.equal(log.launch.length, 12);
    assert.equal(log.impact.length, 12);
    assert.equal(log.fall.length, 12);
    assert.equal(log.confirm.length, 1);
    assert.equal(g.stats.salvoHits, 1);
    assert.ok(log.unit.length > 0 && log.unit.every((h) => h[1] === b));
    assert.deepEqual(
      [g.stats.shots, g.stats.hits, g.stats.vehicleHits],
      [1, 1, 0],
    );
    assert.ok(
      Math.abs(log.launch.at(-1)[0] - log.launch[0][0] - 2.97) < step + 0.001,
    );
    assert.ok(
      shots.every((r, i) => log.launch[i][1] === r && r.impactAt > r.start),
    );
  }
});

test("a late roof intercepts a rocket above the target, reset clears pending tubes", () => {
  const { g, run, walls, log, field } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  run(1);
  fireRainline(g, at);
  run(0.72);
  walls.push(box(0, -65, 38, 1, 36, 9));
  run(3);
  assert.ok(
    log.impact.length > 0 &&
      log.impact.every((e) => e[2].y >= 10 && e[4].collider === walls[0]),
  );
  const before = log.impact.length;
  field.reset();
  g.rainline = newRainline();
  run(8);
  assert.equal(log.impact.length, before);
});

test("the optical feed loses a contact behind smoke, inside cover, in transit, or beyond the zoom frame", () => {
  const { g, run, walls } = runRange();
  deployRainline(g);
  enterSight(g, 1.6);
  run(1);
  const b = { x: 1, z: -36, y: 0, alive: true, team: -1 };
  assert.ok(opticalContact(g, b, 1.6));
  walls.push(box(1, -36, 8, 1, 8, 4));
  assert.equal(opticalContact(g, b, 1.6), null);
  walls.length = 0;
  g.smoke = [{ x: 1, y: 2, z: -36, radius: 5, density: 1 }];
  assert.equal(opticalContact(g, b, 1.6), null);
  g.smoke = [];
  b.passenger = {};
  assert.equal(opticalContact(g, b, 1.6), null);
  b.passenger = null;
  b.x = 40;
  assert.ok(opticalContact(g, b, 1.6));
  g.rainline.sight.zoom = 4;
  assert.equal(opticalContact(g, b, 1.6), null);
});

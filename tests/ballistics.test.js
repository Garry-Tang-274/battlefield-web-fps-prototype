import test from "node:test";
import assert from "node:assert/strict";
import {
  SPEED,
  ZERO,
  lensFov,
  rangeReading,
  holdAngle,
  dialZero,
  launchRound,
  flyRound,
  tallyRound,
} from "../src/ballistics.js";
import { FIXED_DT, GEAR, WEAPONS } from "../src/config.js";
import { castWorld, box, raySphere } from "../src/core.js";
import { deflection } from "../src/armor.js";
import { releaseSmoke, smokeStep } from "../src/smoke.js";
import { combatLog, elimination, strikeRange } from "../src/commendations.js";

const from = { x: 0, y: 3, z: 10 };
const north = { x: 0, y: 0, z: -1 };
const gun = GEAR.find((w) => w.id === "dmr");
const clear = (p, d, length) => ({ length });
test("five infantry weapons keep their own zero and flight time at any tick rate", () => {
  const ticks = [];
  for (const w of WEAPONS)
    for (const dt of [FIXED_DT, 1 / 50, 1 / 60]) {
      for (const range of [w.zero, 50, w.range]) {
        const round = launchRound(from, north, { ...w, range });
        let steps = 1;
        while (!flyRound(round, dt, clear).done) assert.ok(++steps < 120);
        assert.equal(steps, Math.ceil(range / (w.velocity * dt)));
        near(round.at.z, from.z - range);
        near(
          round.at.y,
          from.y - (9.81 * range * (range - w.zero)) / (2 * w.velocity ** 2),
        );
        if (range === 50 && dt === FIXED_DT) ticks.push(steps);
      }
    }
  assert.deepEqual(ticks, [8, 17, 18, 14, 17]);
});

test("nine independent trajectories share one hit credit and one streak of light", () => {
  const w = GEAR[2],
    group = { hit: false };
  const rounds = Array.from({ length: w.pellets }, () =>
    launchRound(from, north, w, group),
  );
  assert.equal(rounds.filter((r) => r.tracer).length, 1);
  assert.deepEqual(
    rounds.map((r, i) => tallyRound(r, i > 2 && i < 8)),
    [false, false, false, true, false, false, false, false, false],
  );
  assert.equal(
    tallyRound(launchRound(from, north, w, { hit: false }), true),
    true,
  );
  assert.equal(tallyRound(launchRound(from, north, gun), true), true);
});
function near(a, b, eps = 1e-5) {
  assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
}
test("each optic preserves projected magnification across the player's chosen field of view", () => {
  for (const power of [4, 7])
    for (const fov of [60, 78, 95]) {
      const zoom = lensFov(fov, power);
      near(
        Math.tan((fov * Math.PI) / 360) / Math.tan((zoom * Math.PI) / 360),
        power,
      );
    }
  near(holdAngle(ZERO), 0);
  near(holdAngle(300), 2 * holdAngle(200));
  near(holdAngle(300, Math.PI / 3), holdAngle(200));
});
test("the etched 100 m zero, two holdovers and hard stop match the actual swept arc", () => {
  for (const range of [30, 100, 200, 300, gun.range]) {
    for (const step of [FIXED_DT, 1 / 60, 1 / 50]) {
      const r = launchRound(from, north, { ...gun, range });
      let i = 0;
      while (!flyRound(r, step, clear).done) assert.ok(++i < 150);
      near(r.at.y, from.y - range * holdAngle(range));
      near(r.at.z, from.z - range);
      near(r.distance, range);
      assert.equal(i + 1, Math.ceil(range / (SPEED * step)));
    }
  }
  assert.deepEqual(from, { x: 0, y: 3, z: 10 });
});
test("the S-82 drum moves all three etched distances without changing a round already in flight", () => {
  let z = ZERO;
  const old = launchRound(from, north, gun, null, z);
  for (const direction of [-1, 1, 1, 1, -1, -1]) {
    z = dialZero(z, direction);
    for (const metres of [100, 200, 300]) {
      const r = launchRound(from, north, { ...gun, range: metres }, null, z);
      while (!flyRound(r, FIXED_DT, clear).done) {}
      near(r.at.y, from.y - metres * holdAngle(metres, 0, z));
      if (metres === z) near(r.at.y, from.y);
    }
  }
  while (!flyRound(old, FIXED_DT, clear).done) {}
  near(old.at.y, from.y - gun.range * holdAngle(gun.range));
  assert.equal(gun.zero, 100);
  assert.equal(dialZero(100, -1), 100);
  assert.equal(dialZero(300, 1), 300);
});
test("a moving contact is tested at arrival and the round stops at a thin closed wall", () => {
  const fixed = { x: 0, y: 3, z: from.z - 100 };
  const panel = box(0, from.z - 49, 1, 4, 0.02);
  function shot(x, v) {
    const r = launchRound(from, north, gun);
    const walls = [];
    const probe = (a, d, length) => {
      const env = castWorld(a, d, walls, length);
      const target = { ...fixed, x: x + (v * r.distance) / SPEED };
      const t = raySphere(a, d, target, 0.24, env?.distance ?? length);
      return {
        env,
        target: t == null ? null : target,
        length: t ?? env?.distance ?? length,
      };
    };
    for (let i = 1; i < 100; i++) {
      if (x === null && i === 10) walls.push(panel);
      const s = flyRound(r, FIXED_DT, probe);
      if (s.done) return { s, i, r };
    }
    assert.fail("round did not expire");
  }
  const early = shot(0, 4);
  assert.equal(early.s.hit.target, null);
  const led = shot((-4 * 100) / SPEED, 4);
  assert.ok(led.s.hit.target);
  assert.equal(led.i, Math.ceil((100 - 0.24) / SPEED / FIXED_DT));
  const blocked = shot(null, 0);
  assert.equal(blocked.s.hit.env.collider, panel);
  near(blocked.r.distance, 48.99);
  assert.equal(blocked.s.hit.target, null);
});
test("rangefinder cannot range air or a target through smoke; closer surfaces still register", () => {
  const g = { time: 0, smoke: [] };
  const hit = { length: 97.6, target: {} };
  assert.equal(rangeReading(g, from, north, { length: 320 }), null);
  assert.equal(rangeReading(g, from, north, hit), 98);
  releaseSmoke(g, { x: 0, y: 0, z: -40 });
  g.time = 3;
  smokeStep(g);
  assert.equal(rangeReading(g, from, north, hit), null);
  assert.equal(rangeReading(g, from, north, { length: 33.3, env: {} }), 33);
});
test("a long-shot award uses the firing position, not the player's position on impact", () => {
  const g = {
    time: 3,
    combat: combatLog(),
    stats: {
      kills: 0,
      streak: 0,
      headshots: 0,
      score: 0,
      bestStreak: 0,
      longest: 0,
      bestChain: 0,
    },
    player: { health: 100, x: 0, z: 7 },
    world: { points: [] },
  };
  const result = elimination(g, { id: 8, x: 0, z: -91 }, gun.name, true, from);
  assert.equal(result.distance, 101);
  assert.match(result.note, /LONGSHOT/);
  assert.equal(g.stats.longest, 101);
  assert.equal(g.stats.score, 150);
});
test("combat distance includes vertical separation and uses the actual contact, not the target's boots", () => {
  const start = { x: 8, y: 61.6, z: 10 };
  assert.equal(strikeRange(start, { x: 8, y: 1.6, z: 10 }), 60);
  assert.equal(
    strikeRange({ x: 0, y: 1.62, z: 42 }, { x: 0, y: 23.99, z: 5 }),
    43,
  );
  const stats = {
    kills: 0,
    streak: 0,
    headshots: 0,
    score: 0,
    bestStreak: 0,
    longest: 0,
    bestChain: 0,
  };
  const g = {
    time: 3,
    combat: combatLog(),
    stats,
    player: { x: 5, y: 10, z: 21, health: 100 },
    world: { points: [] },
  };
  const target = { id: 8, x: 8, y: 0, z: -70 };
  const result = elimination(g, target, "S-82", true, start, {
    ...target,
    y: 1.6,
  });
  assert.equal(result.distance, 100);
  assert.equal(g.stats.longest, 100);
  assert.match(result.note, /LONGSHOT/);
});
test("armor deflection is a clipped visual path in the reflected direction", () => {
  const normal = { x: 0, y: 0, z: 1 },
    d = { x: 0.6, y: 0, z: -0.8 };
  const reflection = deflection(from, d, normal, []);
  assert.deepEqual(reflection.dir, { x: 0.6, y: 0, z: 0.8 });
  assert.equal(reflection.length, 18);
  const wall = box(2.9, 14.1, 12, 4, 0.2);
  const short = deflection(from, d, normal, [wall]);
  near(short.from.z + short.length * short.dir.z, 14);
  assert.equal(deflection(from, d, normal, [box(0, 10.1, 2, 5, 0.1)]), null);
  assert.equal(deflection(from, d, north, []), null);
});

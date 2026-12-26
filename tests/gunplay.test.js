import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT, GEAR, RIFT } from "../src/config.js";
import { launchRound } from "../src/ballistics.js";
import {
  gunState,
  armed,
  profile,
  handleStep,
  fired,
  cycleMode,
  triggerDown,
  triggerMode,
  releaseTrigger,
  startLoad,
  loadStep,
  loadPhase,
  sampleDisc,
  aimScale,
  spreadOf,
  firePress,
} from "../src/gunplay.js";

const player = (weapon = 0) => ({
  ...gunState(),
  selectors: [],
  weapon,
  inventory: GEAR.map(({ mag, reserve }) => ({ mag, reserve })),
  cooldown: 0,
  reloadTime: 0,
  vx: 0,
  vz: 0,
  focus: 0,
  yaw: -101.34,
  pitch: 0.21,
  grounded: true,
  ads: 1,
});
test("Hush removes tracers and costs draw time and length, not scope zero or impact damage", () => {
  for (let i = 0; i < RIFT; i++) {
    const p = player(i),
      normal = armed(p);
    p.builds = [];
    p.builds[i] = 3;
    const quiet = armed(p);
    assert.ok(quiet.hushed && !normal.hushed);
    assert.ok(
      quiet.extension > 0.1 &&
        quiet.draw > normal.draw &&
        quiet.raise > normal.raise,
    );
    for (const k of ["damage", "velocity", "zero", "mag", "reserve"])
      assert.equal(quiet[k], normal[k]);
    assert.ok(!launchRound({}, { x: 0, y: 0, z: -1 }, quiet).tracer);
    assert.ok(launchRound({}, { x: 0, y: 0, z: -1 }, normal).tracer);
  }
  assert.equal(profile(RIFT, 3).hushed, false);
  assert.equal(profile(RIFT, 3).extension, 0);
});
function hold(p, ticks = 120) {
  const results = [];
  const input = { fire: true, queued: 0.06 };
  const w = armed(p);
  for (let i = 0; i < ticks; i++) {
    handleStep(p, w, FIXED_DT);
    if (triggerDown(p, input) && !p.cooldown && p.inventory[p.weapon].mag) {
      p.inventory[p.weapon].mag--;
      fired(p, w, i * FIXED_DT);
      results.push(i * FIXED_DT);
      input.queued = 0;
    }
  }
  return results;
}

test("held automatic fire accumulates fractional ticks; a burst ends and a semi press never repeats", () => {
  for (const slot of [0, 1]) {
    const p = player(slot);
    const shots = hold(p, 216);
    assert.equal(shots.length, Math.ceil(1.8 / GEAR[slot].interval));
    assert.ok(
      shots.every(
        (s, i) => Math.abs(s - i * GEAR[slot].interval) < FIXED_DT + 0.00001,
      ),
    );
    assert.equal(cycleMode(p), "burst");
    const three = hold(p);
    assert.equal(three.length, 3);
    assert.equal(cycleMode(p), "semi");
    assert.equal(hold(p).length, 1);
    assert.equal(cycleMode(p), "auto");
  }
  const p = player(3);
  assert.equal(cycleMode(p), null);
  assert.equal(triggerMode(p), "semi");
});

test("a fresh trigger has no timing debt; pause or other actions abort a committed burst", () => {
  const p = player();
  cycleMode(p);
  hold(p, 2);
  assert.equal(p.salvo, 2);
  assert.equal(cycleMode(p), null);
  releaseTrigger(p);
  assert.equal(triggerDown(p, { fire: false, queued: 0 }), false);
  p.inventory[0].mag = 1;
  assert.equal(hold(p).length, 1);
  assert.equal(p.salvo, 0);
  assert.equal(p.cadence, 0);
});

test("rapid pistol pairs buffer a second press for the exact 24th tick, never across the full cycle", () => {
  for (const delay of [2, 10, 18]) {
    const p = player(4),
      w = armed(p),
      input = { fire: false, queued: 0 };
    fired(p, w, 0);
    const shots = [];
    for (let i = 1; i < 65; i++) {
      if (i === delay) firePress(p, input);
      handleStep(p, w, FIXED_DT);
      input.queued = Math.max(0, input.queued - FIXED_DT);
      if (!p.cooldown && triggerDown(p, input)) {
        shots.push(i);
        fired(p, w, i * FIXED_DT);
        input.queued = 0;
      }
    }
    assert.deepEqual(shots, delay === 2 ? [] : [24]);
  }
});
test("kick never modifies input, remains bounded, settles monotonically past the peak", () => {
  for (let slot = 0; slot < RIFT; slot++) {
    const p = player(slot),
      w = armed(p);
    fired(p, w, 1);
    let peak = 0,
      falling = false;
    for (let i = 0; i < 120; i++) {
      const last = p.recoil;
      handleStep(p, w, FIXED_DT);
      if (p.recoil < last) falling = true;
      if (falling) assert.ok(p.recoil <= last && p.recoil >= 0);
      peak = Math.max(peak, p.recoil);
      if (i === 10) p.yaw += 34;
    }
    assert.equal(p.yaw, -101.34 + 34);
    assert.equal(p.pitch, 0.21);
    assert.ok(
      peak > 0 &&
        peak < w.recoil &&
        p.recoil < 0.00001 &&
        Math.abs(p.sideKick) < 0.00001,
    );
  }
});

test("stance, rest, motion and hardware affect different parts of the cone without changing damage", () => {
  for (let i = 0; i < RIFT; i++) {
    const base = profile(i),
      rush = profile(i, 1),
      anchor = profile(i, 2);
    assert.equal(rush.damage, base.damage);
    assert.equal(anchor.mag, base.mag);
    assert.ok(
      rush.raise < base.raise &&
        rush.spread < base.spread &&
        rush.recoil > base.recoil,
    );
    assert.ok(
      anchor.draw > base.draw &&
        anchor.adsSpread < base.adsSpread &&
        anchor.recoil < base.recoil,
    );
  }
  const p = player();
  const stable = spreadOf(p);
  p.crouched = true;
  assert.ok(spreadOf(p) < stable);
  p.prone = true;
  p.focus = 1;
  assert.ok(spreadOf(p) < stable * 0.3);
  p.grounded = false;
  assert.ok(spreadOf(p) > stable);
  assert.equal(profile(RIFT, 2).build, 0);
  const s = { fov: 78, aimSensitivity: 0.8 };
  const four = (Math.atan(Math.tan((78 * Math.PI) / 360) / 4) * 360) / Math.PI;
  assert.ok(Math.abs(aimScale(p, s, four) - 0.2) < 0.000001);
  p.ads = 0;
  assert.equal(aimScale(p, s, four), 1);
});

test("a pump reload commits one shell at a time and consumes neither partial steps nor phantom reserves", () => {
  const p = player(2),
    w = armed(p);
  const a = p.inventory[2];
  a.mag = 1;
  a.reserve = 3;
  assert.ok(startLoad(p, w));
  assert.equal(loadStep(p, w, 0.32), undefined);
  assert.equal(a.mag, 1);
  assert.ok(loadPhase(p) > 0.5);
  assert.equal(loadStep(p, w, 0.28), "shell");
  assert.equal(a.mag, 2);
  p.reloadTime = 0;
  assert.equal(loadPhase(p), 0);
  assert.equal(a.reserve, 2);
  assert.ok(startLoad(p, w));
  let count = 0;
  for (let i = 0; i < 200; i++)
    if (loadStep(p, w, FIXED_DT) === "shell") count++;
  assert.deepEqual([count, a.mag, a.reserve, p.reloadTime], [2, 4, 0, 0]);
  assert.equal(startLoad(p, w), false);
});

test("normal reload has one seat and one close, no double grant and safe early interruption", () => {
  const p = player(),
    w = armed(p),
    a = p.inventory[0];
  a.mag = 9;
  assert.ok(startLoad(p, w));
  assert.equal(loadStep(p, w, 1.55), "seat");
  p.reloadTime = 0;
  loadStep(p, w, 1);
  assert.equal(a.mag, 9);
  startLoad(p, w);
  const audio = [];
  while (p.reloadTime) {
    const s = loadStep(p, w, FIXED_DT);
    if (s) audio.push(s);
  }
  assert.deepEqual(audio, ["seat", "close"]);
  assert.deepEqual(a, { mag: 30, reserve: 159 });
});

test("a shotgun group retains a centre pellet even at the edge of random jitter", () => {
  assert.equal(sampleDisc(0, 9, 0.7).r, 0);
  const shot = Array.from({ length: 8 }, (_, i) =>
    sampleDisc(i + 1, 9, 0.7, () => 1),
  );
  assert.ok(shot.every(({ r }) => r < 1));
  assert.equal(shot.filter(({ r }) => r < 0.66).length, 4);
});

test("chambered magazine swaps shorten the cycle but still wait for the physical seat and close", () => {
  for (const i of [0, 1, 3, 4]) {
    const p = player(i),
      w = armed(p),
      a = p.inventory[i];
    a.mag = 1;
    const total = a.reserve + a.mag;
    startLoad(p, w);
    assert.ok(p.tacticalLoad && p.reloadSpan < w.reload);
    assert.equal(loadStep(p, w, p.reloadSpan * 0.71), undefined);
    assert.equal(loadStep(p, w, p.reloadSpan * 0.02), "seat");
    assert.equal(a.mag, 1);
    assert.equal(loadStep(p, w, p.reloadSpan * 0.28), "close");
    assert.equal(a.mag, w.mag);
    assert.equal(a.mag + a.reserve, total);
    a.mag = 0;
    startLoad(p, w);
    assert.ok(!p.tacticalLoad);
    assert.equal(p.reloadSpan, w.reload);
  }
});

test("a last-instant press takes the fresh magazine or first pump shell, a deliberate cancel keeps the old one", () => {
  for (const i of [0, 1, 2, 3, 4]) {
    for (const rounds of [0, 1]) {
      const p = player(i),
        w = armed(p),
        a = p.inventory[i],
        input = {};
      a.mag = rounds;
      startLoad(p, w);
      loadStep(p, w, p.reloadSpan - 0.04);
      assert.ok(!firePress(p, input));
      assert.ok(triggerDown(p, input));
      assert.equal(a.mag, rounds);
      assert.equal(loadStep(p, w, 0.05, true), i === 2 ? "shell" : "close");
      assert.equal(a.mag, i === 2 ? rounds + 1 : w.mag);
      assert.equal(p.reloadTime, 0);
    }
    const p = player(i),
      w = armed(p),
      a = p.inventory[i],
      input = {};
    a.mag = 1;
    startLoad(p, w);
    assert.equal(firePress(p, input), true);
    assert.equal(a.mag, 1);
    assert.equal(p.reloadTime, 0);
    assert.ok(p.cooldown > 0 && input.queued > p.cooldown);
  }
});

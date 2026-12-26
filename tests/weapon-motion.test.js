import test from "node:test";
import assert from "node:assert/strict";
import { GEAR } from "../src/config.js";
import { travelPhase, weaponMotion } from "../src/weapon-motion.js";

test("a shot transfers weight to the stock before peak muzzle rise", () => {
  const peaks = GEAR.map((gun, slot) => {
    const rig = weaponMotion(slot);
    rig.strike();
    let strokeAt = 0,
      riseAt = 0,
      stroke = 0,
      rise = 0;
    for (let ms = 1; ms <= 120; ms++) {
      const frame = rig.advance(0.001);
      if (frame.stroke > stroke) {
        stroke = frame.stroke;
        strokeAt = ms;
      }
      if (frame.pitch > rise) {
        rise = frame.pitch;
        riseAt = ms;
      }
    }
    assert.ok(strokeAt > 0 && strokeAt < riseAt, gun.id);
    const rest = rig.advance(0.88);
    for (const v of Object.values(rest)) assert.ok(Math.abs(v) < 0.00005);
    return { stroke, rise, riseAt };
  });
  const [ar, vx, pump, dmr, pistol, cell] = peaks;
  assert.ok(
    pump.stroke > dmr.stroke && dmr.stroke > ar.stroke && ar.stroke > vx.stroke,
  );
  assert.ok(
    vx.riseAt < ar.riseAt && ar.riseAt < dmr.riseAt && dmr.riseAt < pump.riseAt,
  );
  assert.ok(pistol.rise > ar.rise && pistol.riseAt < ar.riseAt);
  assert.ok(cell.stroke < pump.stroke && cell.riseAt > dmr.riseAt);
});

test("bursts preserve receiver momentum through a long frame without changing the result", () => {
  for (const slot of [0, 1]) {
    const interval = GEAR[slot].interval;
    const pose = (steps) => {
      const rig = weaponMotion(slot);
      rig.strike(1.21);
      for (let j = 1; j < 4; j++) {
        for (let i = 0; i < steps; i++) rig.advance(interval / steps);
        rig.strike(1.21);
      }
      return rig.advance(0.013);
    };
    const split = pose(12),
      coarse = pose(1);
    const single = weaponMotion(slot);
    single.strike(1.21);
    assert.ok(split.stroke > 0 && split.pitch > single.advance(0.013).pitch);
    for (const key in split)
      assert.ok(Math.abs(split[key] - coarse[key]) < 1e-12);
  }
});

test("bolt stop, empty-mag release and pump have independent phases", () => {
  for (const slot of [0, 1, 3, 4]) {
    assert.equal(travelPhase(slot, 0, 0, false), 0);
    assert.ok(travelPhase(slot, 0.012, 0, false) > 0);
    assert.equal(travelPhase(slot, 0.2, 0, true), 0);
    assert.equal(travelPhase(slot, 1.2, 0.72, false), 1);
    const strike = travelPhase(slot, 1.3, 0.815, false);
    assert.ok(strike > 0 && strike < 1);
    assert.equal(travelPhase(slot, 1.4, 0.84, false), 0);
  }
  assert.equal(travelPhase(2, 0.16, 0, false), 0);
  assert.equal(travelPhase(2, 0.307, 0, true), 1);
  assert.equal(travelPhase(2, 0.5, 0.2, true), 0);
  assert.equal(travelPhase(5, 0.307, 0.3, false), 0);
});

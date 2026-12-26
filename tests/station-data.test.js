import test from "node:test";
import assert from "node:assert/strict";
import { FLEET } from "../src/vehicles.js";
import { selectAux, fireAux, gunReadyIn } from "../src/coaxial.js";
import { changeShell } from "../src/ordnance.js";
import {
  actionsOf,
  freshPower,
  refillPower,
  spendPower,
} from "../src/drive-powers.js";
import { annunciator, riderPitch, treadSpeeds } from "../src/station-data.js";

const ride = (id) => ({
  id,
  chassis: FLEET[id],
  power: freshPower(),
  enabled: true,
  crewSeat: 0,
});
const lamps = (v) => annunciator(v, 10);

test("the track repeaters show reverse and opposing tracks during a pivot", () => {
  const v = {
    chassis: { top: 10 },
    contactPatch: [{ x: -1.25 }],
    speed: 5,
    yawRate: 0,
  };
  assert.deepEqual(treadSpeeds(v), [0.5, 0.5]);
  v.speed = -3;
  assert.deepEqual(treadSpeeds(v), [-0.3, -0.3]);
  v.speed = 0;
  v.yawRate = 2;
  assert.deepEqual(treadSpeeds(v), [-0.25, 0.25]);
  v.speed = 10;
  v.yawRate = -2;
  assert.deepEqual(treadSpeeds(v), [1, 0.75]);
});

test("a damaged feed, energy lock, or blocked line never lights ready", () => {
  const v = ride("bison");
  assert.deepEqual(lamps(v), { mode: "ready", lit: 10 });
  for (const flag of ["masked", "limited"]) {
    v.laid = { [flag]: true };
    assert.equal(lamps(v).mode, "alert");
  }
  v.laid = null;
  assert.ok(spendPower(v, false));
  v.power.fault = { kind: "feed", left: 3.6 };
  refillPower(v, actionsOf(v).interval);
  const half = lamps(v);
  assert.equal(half.mode, "cycle");
  assert.ok(half.lit > 0 && half.lit < 10);
  refillPower(v, gunReadyIn(v, actionsOf(v)) + 0.001);
  assert.equal(lamps(v).mode, "ready");
  assert.ok(spendPower(v, false));
  assert.equal(v.power.locked, false);
  assert.equal(lamps(v).mode, "cycle");
  refillPower(v, gunReadyIn(v, actionsOf(v)) + 0.001);
  assert.equal(lamps(v).mode, "ready");
  assert.ok(spendPower(v, false));
  assert.ok(v.power.locked);
  assert.equal(lamps(v).mode, "alert");
  refillPower(v, gunReadyIn(v, actionsOf(v)) + 0.001);
  assert.equal(lamps(v).mode, "ready");
});

test("Scout uses its own heat circuit and retains the warning until unlocked", () => {
  const v = ride("scout");
  v.heat = 0.85;
  assert.deepEqual(lamps(v), { mode: "cycle", lit: 2 });
  v.heat = 0.45;
  v.overheated = true;
  assert.deepEqual(lamps(v), { mode: "alert", lit: 10 });
  v.heat = 0.19;
  v.overheated = false;
  assert.deepEqual(lamps(v), { mode: "aux", lit: 9 });
});

test("changing the shell keeps the chamber busy but leaves the coax display live", () => {
  for (const id of ["orca", "bison"]) {
    const v = ride(id);
    assert.ok(changeShell(v));
    assert.ok(v.power.ap);
    assert.equal(lamps(v).mode, "cycle");
    assert.ok(selectAux(v));
    assert.equal(lamps(v).mode, "aux");
    refillPower(v, v.power.chamber + 0.001);
    assert.equal(v.power.chamber, 0);
    assert.ok(selectAux(v));
    assert.equal(lamps(v).mode, "ready");
  }
});

test("the auxiliary strip follows actual bursts and cooldown across the two Kite seats", () => {
  const v = ride("kite");
  assert.ok(selectAux(v));
  assert.deepEqual(lamps(v), { mode: "aux", lit: 10 });
  for (let i = 0; i < 21; i++) {
    refillPower(v, 0.1);
    assert.ok(fireAux(v));
  }
  assert.deepEqual(lamps(v), { mode: "cycle", lit: 2 });
  v.crewSeat = 1;
  for (let i = 0; i < 4; i++) {
    refillPower(v, 0.1);
    assert.ok(fireAux(v));
  }
  assert.equal(lamps(v).mode, "alert");
  assert.ok(selectAux(v));
  assert.equal(lamps(v).mode, "ready");
  assert.ok(spendPower(v, false));
  refillPower(v, actionsOf(v).interval / 2);
  assert.deepEqual(lamps(v), { mode: "cycle", lit: 5 });
  assert.ok(selectAux(v));
  assert.equal(lamps(v).mode, "alert");
  refillPower(v, 3.3);
  assert.equal(lamps(v).mode, "aux");
});

test("a downward glance stays smooth and the quad clears either mirror without a yaw seam", () => {
  for (const quad of [false, true]) {
    assert.equal(riderPitch(0.3, 0, quad), 0);
    let prev = 0;
    for (let i = 1; i <= 1080; i++) {
      const pitch = -i / 1000;
      const tilt = riderPitch(pitch, 0, quad);
      assert.ok(tilt <= prev && prev - tilt <= 0.001001);
      assert.ok(tilt - pitch >= 0 && tilt - pitch <= 0.045001);
      prev = tilt;
    }
    assert.equal(
      riderPitch(-0.3, Math.PI, quad),
      riderPitch(-0.3, -Math.PI, quad),
    );
  }
  const left = riderPitch(-0.4, 0.75, true);
  assert.equal(left, riderPitch(-0.4, -0.75, true));
  assert.ok(left < riderPitch(-0.4, 0, true));
});

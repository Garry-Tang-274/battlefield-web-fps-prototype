import test from "node:test";
import assert from "node:assert/strict";
import { FIXED_DT } from "../src/config.js";
import {
  AUX,
  withAux,
  selectAux,
  spreadAux,
  fireAux,
  gunReadyIn,
  mountHeight,
} from "../src/coaxial.js";
import { FLEET } from "../src/vehicles.js";
import { hullLoss } from "../src/armor.js";
import { damageAtRange } from "../src/core.js";
import {
  actionsOf,
  freshPower,
  refillPower,
  spendPower,
} from "../src/drive-powers.js";

const ride = (id) => ({
  id,
  chassis: FLEET[id],
  power: freshPower(),
  team: 1,
  enabled: true,
  ai: false,
  brace: 0,
  speed: 0,
  drift: 0,
});
const wind = (v, dt) => {
  for (let t = 0; t < dt - 1e-8; t += FIXED_DT)
    refillPower(v, Math.min(dt - t, FIXED_DT));
};
test("only four player mounts have the parallel trigger; destroyed and inactive stations reject input", () => {
  const names = Object.keys(FLEET).filter((key) => withAux(ride(key)));
  assert.deepEqual(names.sort(), ["bastion", "bison", "kite", "orca"]);
  for (const id of names)
    for (const change of [
      { ai: true },
      { destroyed: true },
      { enabled: false },
    ]) {
      const v = ride(id);
      Object.assign(v, change);
      assert.ok(!selectAux(v));
      v.power.aux.selected = true;
      assert.ok(!fireAux(v));
    }
});
test("a burst has a finite thermal budget, retains heat across seat changes and does not consume the main gun", () => {
  for (const id of Object.keys(AUX)) {
    const v = ride(id),
      s = v.power,
      a = s.aux;
    assert.ok(!fireAux(v));
    assert.ok(selectAux(v));
    assert.ok(!selectAux(v));
    assert.ok(!fireAux(v));
    wind(v, 0.08);
    let count = 0;
    for (let i = 0; i < 450 && !a.lock; i++) {
      if (fireAux(v)) count++;
      assert.ok(!fireAux(v));
      refillPower(v, FIXED_DT);
    }
    assert.ok(a.lock);
    assert.equal(count, Math.ceil(1 / AUX[id].heat));
    assert.equal(a.shots, count);
    assert.deepEqual([s.energy, s.charge, s.casts, s.cooldown], [1, 1, 0, 0]);
    v.crewSeat = id === "kite" ? 1 : 0;
    wind(v, 0.27);
    assert.ok(!fireAux(v));
    assert.ok(selectAux(v));
    assert.ok(spendPower(v, false));
    assert.ok(spendPower(v, true));
    assert.ok(!spendPower(v, true));
    assert.ok(a.lock);
    wind(v, 0.1);
    assert.ok(selectAux(v));
    wind(v, 0.2);
    assert.ok(!fireAux(v));
    wind(v, 3);
    assert.ok(fireAux(v));
    assert.equal(s.specials, 1);
    assert.ok(s.charge < 0.5);
    v.power = freshPower();
    assert.deepEqual(
      [v.power.aux.shots, v.power.aux.heat, v.power.aux.selected],
      [0, 0, false],
    );
  }
});
test("camera speed, bracing and heat affect dispersion and the gun height follows the brace", () => {
  const v = ride("bastion");
  const stationary = spreadAux(v),
    height = mountHeight(v);
  v.speed = v.chassis.top;
  assert.ok(spreadAux(v) > stationary);
  v.speed = 0;
  v.brace = 1;
  assert.ok(spreadAux(v) < stationary);
  assert.ok(Math.abs(mountHeight(v) - height + 0.36) < 1e-6);
  v.power.aux.heat = 0.93;
  assert.ok(spreadAux(v) > stationary);
});
test("coax channels have finite headshot damage, distance falloff and no anti-armor bypass", () => {
  const player = { team: 1 };
  for (const spec of Object.values(AUX)) {
    const vehicle = { ...ride("orca"), team: -1 };
    assert.equal(damageAtRange(spec, 4, true), spec.damage * spec.head);
    assert.ok(damageAtRange(spec, spec.range, true) < spec.damage);
    assert.equal(hullLoss({ player }, vehicle, 100, player, "light"), 0);
  }
});
test("Kite's heavy seat needs its own shot cost even when the pilot circuit has not locked", () => {
  const v = ride("kite");
  for (let i = 0; i < 12; i++) {
    assert.ok(spendPower(v, false));
    wind(v, 0.215);
  }
  assert.equal(v.power.locked, false);
  assert.equal(gunReadyIn(v, actionsOf(v)), 0);
  v.crewSeat = 1;
  const wait = gunReadyIn(v, actionsOf(v));
  assert.ok(wait > 0.31 && wait < 0.33);
  wind(v, wait - 0.01);
  assert.equal(spendPower(v, false), false);
  wind(v, 0.011);
  assert.equal(gunReadyIn(v, actionsOf(v)), 0);
  assert.ok(spendPower(v, false));
});
test("hydrofoil and boost capacitor timers match the first legal trigger", () => {
  for (const id of ["ray", "marlin", "mako", "swift", "peregrine"]) {
    const v = ride(id);
    v.sport = v.afloat = true;
    Object.assign(v.power, { energy: 0.04, locked: true, recovery: 0.1 });
    const ready = gunReadyIn(v, actionsOf(v));
    wind(v, ready - 0.001);
    assert.equal(spendPower(v, false), false);
    wind(v, 0.002);
    assert.ok(spendPower(v, false));
  }
});
test("main readiness accounts for energy lock after the normal cycle ends", () => {
  const v = ride("orca"),
    s = v.power;
  const spec = actionsOf(v);
  const time = () => gunReadyIn(v, spec);
  assert.ok(spendPower(v, false));
  wind(v, spec.interval + 0.002);
  assert.equal(time(), 0);
  s.energy = 0.02;
  s.locked = true;
  s.cooldown = 0.6;
  s.recovery = 0.8;
  const ready = time();
  assert.ok(ready > 2);
  wind(v, ready - 0.05);
  assert.ok(!spendPower(v, false));
  wind(v, 0.06);
  assert.equal(time(), 0);
  assert.ok(spendPower(v, false));
});

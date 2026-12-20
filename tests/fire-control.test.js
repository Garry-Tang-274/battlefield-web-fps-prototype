import test from "node:test";
import assert from "node:assert/strict";
import { AUX, HMG } from "../src/coaxial.js";
import { freshPower } from "../src/drive-powers.js";
import { gunSight, mountRound, setPower } from "../src/fire-control.js";
import { pulseTime } from "../src/ordnance.js";
import { flyRound } from "../src/ballistics.js";

const origin = { x: 0, y: 1.8, z: 0 },
  dir = { x: 0, y: 0, z: -1 };
const probe = (length, range = 245) => ({
  origin,
  at: { ...origin, z: -length },
  length,
  range,
});
function scene(id = "orca") {
  const ride = { id, power: freshPower(), heat: 0.41 };
  return {
    player: { ride, seatPower: 2 },
    world: { jeep: id === "scout" ? ride : {} },
    smoke: [],
  };
}

test("a zoom step never modifies a bearing, cycles the gun or accumulates scroll", () => {
  const { player: p } = scene();
  p.yaw = 2.77;
  p.pitch = -0.63;
  assert.ok(setPower(p, 120));
  assert.equal(p.seatPower, 4);
  assert.equal(setPower(p, 0.35), false);
  assert.equal(setPower(p, 0), false);
  assert.ok(setPower(p, -120));
  assert.equal(p.seatPower, 2);
  assert.deepEqual([p.yaw, p.pitch, p.ride.power.casts], [2.77, -0.63, 0]);
});
test("fire control shows the measured ray or no reading, never a range through smoke or at sky", () => {
  const g = scene();
  for (const length of [12, 37, 106, 220]) {
    const s = gunSight(g, probe(length));
    assert.equal(s.metres, length);
    assert.equal(s.ammo, "HE");
    assert.ok(Math.abs(s.lead * length - (8 * length) / 515) < 1e-8);
    assert.equal(
      gunSight(scene("kite"), probe(length)).time,
      pulseTime(length),
    );
    const heavy = scene();
    heavy.player.ride.power.ap = true;
    const ap = gunSight(heavy, probe(length));
    assert.equal(ap.ammo, "AP");
    assert.ok(Math.abs(ap.lead * length - (8 * length) / 890) < 1e-8);
  }
  assert.equal(gunSight(g, probe(245)).metres, null);
  g.smoke = [{ x: 0, y: 1.8, z: -45, density: 1, radius: 5 }];
  const s = gunSight(g, probe(111));
  assert.deepEqual([s.metres, s.time, s.lead], [null, null, 0]);
  assert.equal(gunSight(g, probe(32)).metres, 32);
  g.player.ride.laid = { limited: true };
  assert.equal(gunSight(g, probe(32)).lead, 0);
  g.player.ride.laid = { masked: true };
  assert.equal(gunSight(g, probe(32)).lead, 0);
});
test("all five mounted MG channels fly to their actual zero; heat replaces main reload without cancelling it", () => {
  for (const id of ["scout", ...Object.keys(AUX)]) {
    const g = scene(id),
      v = g.player.ride,
      gun = AUX[id] ?? HMG;
    if (id !== "scout") {
      v.power.cooldown = 0.73;
      assert.equal(gunSight(g, probe(75)).wait, 0.73);
      Object.assign(v.power.aux, { selected: true, heat: 0.41, lock: true });
    }
    const s = gunSight(g, probe(gun.zero));
    assert.equal(s.time, gun.zero / gun.velocity);
    assert.equal(s.heat, 0.41);
    assert.equal(s.wait, 0);
    const r = mountRound(v, origin, dir, gun);
    assert.equal(r.mount, v);
    const circuit = v.power;
    v.power = freshPower();
    assert.equal(r.circuit, circuit);
    let age = 0;
    while (age < s.time) {
      const dt = Math.min(s.time - age, 1 / 120);
      flyRound(r, dt, (_start, _dir, length) => ({ length }));
      age += dt;
    }
    assert.ok(Math.abs(r.at.z + gun.zero) < 1e-6);
    assert.ok(Math.abs(r.at.y - origin.y) < 1e-6);
  }
});

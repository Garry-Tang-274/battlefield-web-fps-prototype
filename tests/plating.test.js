import test from "node:test";
import assert from "node:assert/strict";
import { hullLoss, armorFace } from "../src/armor.js";
import { strikeSystem } from "../src/hull-fault.js";
import { freshPower, refillPower } from "../src/drive-powers.js";
import { FLEET } from "../src/vehicles.js";
import { GEAR, RIFT } from "../src/config.js";
import { trackGun } from "../src/gunnery.js";
import { layGun, loadShell } from "../src/ordnance.js";
import { box, rayBox, castWorld, lineOfSight } from "../src/core.js";

function tank(id = "orca") {
  const chassis = FLEET[id];
  return {
    id,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    ai: true,
    team: -1,
    chassis,
    enabled: true,
    health: chassis.health,
    power: freshPower(),
  };
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, a + " != " + b);
test("a real shot, a sight and the reflex normal use the yawed hull, not its enclosing box", () => {
  for (const id of Object.keys(FLEET)) {
    const v = tank(id),
      { halfWidth: w, halfLength: l } = v.chassis;
    v.yaw = Math.PI / 4;
    const r = (w + l) * Math.SQRT2;
    const hull = box(0, 0, r, v.chassis.roof, r, 0, { vehicle: v });
    const up = { x: 0, y: -1, z: 0 };
    const corner = { x: r * 0.45, y: 5, z: -r * 0.45 };
    assert.ok(!rayBox(corner, up, hull), id);
    assert.ok(lineOfSight(corner, { ...corner, y: 0.9 }, [hull]), id);
    const at = { x: 0, y: 1, z: 10 };
    const hit = rayBox(at, { x: 0, y: 0, z: -1 }, hull);
    assert.equal(hit.collider, hull);
    close(hit.distance, 10 - Math.SQRT2 * w);
    close(hit.normal.x, -Math.SQRT1_2);
    close(hit.normal.z, Math.SQRT1_2);
    const next = box(corner.x, corner.z, 1, 0.3, 1);
    assert.equal(castWorld(corner, up, [hull, next], 8).collider, next);
    assert.ok(!rayBox(at, { x: 0, y: 0, z: -1 }, hull, hit.distance - 0.01));
  }
});
test("facing matters only for penetrators on tracked hulls; turning the turret or moving after release cannot fake a flank", () => {
  const p = { x: 0, z: 30 },
    g = { player: p, mode: "conquest" };
  for (const id of ["orca", "bison", "squall"]) {
    const v = tank(id),
      from = { x: 0, z: -30 };
    for (const [yaw, face, ap, charge] of [
      [0, "front", 0.86, 1],
      [Math.PI / 2, "side", 1.1, 1.15],
      [Math.PI, "rear", 1.26, 1.4],
    ]) {
      v.yaw = yaw;
      v.aimYaw = Math.PI - yaw;
      const cast = { v: tank(), actor: p, origin: from, side: 1, ap: true };
      assert.equal(armorFace(v, from), face);
      close(hullLoss(g, v, 354, p, "siege", cast), ap * 354);
      close(hullLoss(g, v, 246, p, "rift", cast), charge * 246);
      close(hullLoss(g, v, 354, p, "siege", { ...cast, ap: false }), 354);
      close(hullLoss(g, v, 50, p, "light"), 0);
      v.power = freshPower();
      assert.equal(
        strikeSystem(g, v, p, "siege", cast),
        face === "front" ? "feed" : "drive",
      );
    }
  }
  for (const v of [tank("bastion"), tank("kite"), { ...tank(), dummy: true }]) {
    assert.equal(armorFace(v, p), null);
    close(hullLoss(g, v, 246, p, "rift"), 246);
  }
  const v = tank(),
    shots = () =>
      Math.ceil(v.health / hullLoss(g, v, GEAR[RIFT].damage, p, "rift"));
  assert.equal(shots(), 2);
  v.yaw = Math.PI;
  assert.equal(shots(), 3);
  assert.equal(hullLoss(g, v, 246, { ...p, team: -1 }, "rift"), 0);
});
test("a crew seen loading AP must finish the feed and cannot swap to HE instantly on losing armour", () => {
  for (const id of ["orca", "bison"])
    for (const swap of [false, true]) {
      const v = tank(id),
        p = { ...tank(), team: 1, z: -33 };
      const infantry = { x: 0, y: 1, z: -30 };
      const g = { time: 0, player: p };
      const fire = [];
      let unit = p;
      const scan = () => ({
        unit,
        point: infantry,
        bore: layGun(v, infantry),
        delay: 0.3,
      });
      const step = () => {
        g.time += 1 / 120;
        refillPower(v, 1 / 120, g.time);
        trackGun(g, v, 1 / 120, scan, (mount, origin, aim) => {
          fire.push({
            time: g.time,
            round: loadShell({ v: mount, origin }, aim, {}),
          });
        });
      };
      for (let i = 0; i < 40; i++) step();
      assert.equal(v.power.ap, true);
      if (swap) unit = infantry;
      while (g.time < 1.8) step();
      assert.equal(fire.length, 1);
      const { time, round } = fire[0];
      assert.equal(round.ap, !swap);
      assert.ok(time > (swap ? 1.48 : 0.74));
      if (!swap) assert.equal(round.damage, id === "orca" ? 162 : 86);
    }
});

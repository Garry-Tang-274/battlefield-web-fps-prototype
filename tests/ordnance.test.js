import test from "node:test";
import assert from "node:assert/strict";
import { GUNS, layGun, shock, recoilTravel, travel } from "../src/ordnance.js";
import { box, castWorld } from "../src/core.js";
import { mountAngles } from "../src/vehicle-pose.js";
function close(a, b) {
  assert.ok(Math.abs(a - b) < 1e-8, a + " ≠ " + b);
}
const orca = { id: "orca", x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 };
test("both turrets converge at the selected target in all quadrants, even on banked roads", () => {
  for (const id of Object.keys(GUNS))
    for (const yaw of [0, 1.31, -2.51, Math.PI])
      for (const heading of [-2.1, -0.45, 0, 2.17]) {
        const v = {
          ...orca,
          id,
          yaw,
          pitch: 0.061,
          roll: -0.079,
          x: 4.31,
          y: 5,
          z: -4,
          bump: 0.056,
        };
        const at = {
          x: v.x + Math.sin(heading) * 40,
          y: 5.9,
          z: v.z - Math.cos(heading) * 40,
        };
        const { origin: a, dir: d, limited, pitch, yaw: az } = layGun(v, at);
        assert.equal(limited, false);
        const distance = Math.hypot(a.x - at.x, a.y - at.y, a.z - at.z);
        for (const axis of ["x", "y", "z"])
          close(a[axis] + distance * d[axis], at[axis]);
        const q = mountAngles(v, Math.atan2(-d.x, -d.z), Math.asin(d.y));
        close(q.pitch, pitch);
        close(Math.cos(q.yaw), Math.cos(az));
      }
});
test("a low wall blocks the bore when the observation slit can see over it", () => {
  const at = { x: 0, y: 2, z: -45 },
    eye = { x: 0, y: 2.52, z: 0 };
  const { origin, dir } = layGun(orca, at),
    wall = box(0, -3, 3, 2.21, 0.4);
  const distance = Math.hypot(45, 0.52);
  const sight = { x: 0, y: -0.52 / distance, z: -45 / distance };
  assert.equal(castWorld(eye, sight, [wall], distance), null);
  const shot = castWorld(origin, dir, [wall], distance);
  assert.ok(shot.distance > 0 && shot.distance < GUNS.orca.barrel);
});
test("short and high requests stop the tube at the physical elevation limit", () => {
  for (const id of ["orca", "bison"])
    for (const y of [-30, 30]) {
      const v = { ...orca, id };
      const r = layGun(v, { x: 0, y, z: -4 });
      assert.ok(r.limited);
      close(r.pitch, GUNS[id][y < 0 ? "low" : "high"]);
      close(Math.asin(r.dir.y), r.pitch);
    }
});
test("kick is frame independent, bounded under overlap and respects zero camera shake", () => {
  const high = shock(4, null, 1.5, -2);
  assert.equal(travel(high, 4, 1), 0);
  close(travel(high, 4 + 1 / 22, 1), 1);
  assert.equal(shock(4.05, high, 0.42, 1), high);
  assert.equal(travel(high, 4.05, 0), 0);
  assert.equal(travel(high, 4.61, 1), 0);
  assert.equal(recoilTravel(-0.08), 0);
});

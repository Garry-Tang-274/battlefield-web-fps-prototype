import test from "node:test";
import assert from "node:assert/strict";
import { box, surfaceHeight } from "../src/core.js";
import { WATER } from "../src/theatre.js";
import { FLEET, drivetrain, stepAir, stepRoad } from "../src/vehicles.js";
import { mountAngles, trackTravel } from "../src/vehicle-pose.js";

function rig(id, x = 0, z = 80, yaw = 0) {
  return {
    ...drivetrain(),
    id,
    chassis: FLEET[id],
    x,
    z,
    yaw,
    y: surfaceHeight(x, z),
    limit: 320,
    speed: 0,
    steering: 0,
    drift: 0,
    obstacles: [],
    t: 0,
  };
}
function run(j, seconds, keys, sample, hz = 120) {
  const input = new Set(keys),
    dt = 1 / hz;
  for (let n = 0; n < Math.round(seconds * hz); n++) {
    j.t += dt;
    const result = j.chassis.air
      ? stepAir(j, input, dt, 0, j.t)
      : stepRoad(j, input, dt, "pavement", 0, j.t);
    sample?.(j, result);
  }
}

test("a shallow scrape preserves speed along the wall without repeatedly charging full impact", () => {
  for (const id of ["orca", "atlas", "scout", "marlin"]) {
    const j = rig(id, 0, 80, 0.21);
    j.obstacles = [box(-6, 0, 1, 4, 320)];
    let initial,
      repeated = 0;
    run(j, 3, ["KeyW"], (v, r) => {
      if (!r.wall) return;
      if (!initial) initial = r.impact;
      else repeated = Math.max(repeated, r.impact);
    });
    const z = j.z;
    run(j, 1, ["KeyW"]);
    assert.ok(initial > 2 && initial < 4 && repeated < 1, id);
    assert.ok(z - j.z > 10 && j.speed > 10, id);
    const reach =
      j.chassis.halfWidth * Math.cos(j.yaw) +
      j.chassis.halfLength * Math.sin(j.yaw);
    assert.ok(j.x - reach >= j.obstacles[0].maxX);
  }
});

test("head-on collision compresses the suspension once, then allows immediate reverse", () => {
  const j = rig("orca", 0, 40);
  j.obstacles = [box(0, 8, 28, 4, 1)];
  let hit,
    low = 0,
    kicks = 0;
  run(j, 5, ["KeyW"], (v, r) => {
    if (r.wall && !hit) hit = r;
    if (v.jolt?.time === v.t) kicks++;
    low = Math.min(low, v.pitch);
  });
  assert.ok(hit.impact > 12 && !j.speed && !j.drift);
  assert.ok(kicks === 1 && low < -0.03 && Math.abs(j.pitch) < 0.003 && !j.jolt);
  const z = j.z;
  run(j, 0.1, ["KeyS"]);
  assert.ok(j.speed < 0 && j.z > z);
  run(j, 1, ["Space", "KeyS"]);
  assert.ok(!j.speed && !j.throttle);
});

test("a lateral hull strike counts sideways velocity and a breakable crate retains drive-through momentum", () => {
  const j = rig("marlin");
  j.obstacles = [box(2.31, 80, 1, 5, 15)];
  j.drift = 12;
  let hit;
  run(j, 0.1, [], (v, r) => {
    if (r.wall) hit ??= r;
  });
  assert.ok(hit.impact > 8 && !j.drift && j.jolt.side > 0);
  const k = rig("orca", 0, 40);
  k.obstacles = [box(0, 8, 28, 2, 1, 0, { crate: {} })];
  let driveThrough = false;
  run(k, 5, ["KeyW"], (v, r) => {
    if (!r.wall) return;
    driveThrough = !!r.wall.crate && r.impact > 4.8 && v.speed > r.impact * 0.8;
    r.wall.disabled = true;
  });
  assert.ok(driveThrough && k.z < 8);
});

test("rotorcraft carry outward momentum in a bank, flare on braking and settle back into hover", () => {
  for (const id of ["kite", "petrel", "osprey"]) {
    const j = rig(id);
    run(j, 3, ["Space"]);
    run(j, 3, ["KeyW"]);
    run(j, 0.45, ["KeyW", "KeyA"]);
    assert.ok(
      j.airDrift > 3 &&
        j.roll > 0.1 &&
        j.pitch < 0 &&
        Math.hypot(j.speed, j.airDrift) <= j.chassis.top,
      id,
    );
    run(j, 0.5, []);
    assert.ok(j.pitch > 0 && j.airDrift > 0);
    run(j, 3, []);
    assert.ok(
      Math.hypot(j.speed, j.airDrift) < 0.03 && Math.abs(j.roll) < 0.01,
    );
    run(j, 1, ["KeyA"]);
    assert.ok(Math.abs(j.roll) < 0.05);
  }
});

test("manual descent with forward thrust levels off and touches down without sliding at 30 or 120 Hz", () => {
  for (const hz of [30, 120])
    for (const id of ["kite", "petrel", "osprey"]) {
      const j = rig(id, 0, 130);
      run(j, 3, ["Space"], null, hz);
      run(j, 3, ["KeyW", "ShiftLeft"], null, hz);
      let approach, stop;
      run(
        j,
        8,
        ["KeyW", "ShiftLeft", "KeyC"],
        (v) => {
          if (v.altitude > 0) approach = { ...v };
          else stop ??= v.z;
        },
        hz,
      );
      assert.ok(
        approach.flare === 1 &&
          Math.abs(approach.speed) < 0.5 &&
          Math.abs(approach.vertical) < 2,
      );
      assert.ok(Math.abs(approach.pitch) < 0.03 && j.altitude === 0);
      assert.ok(
        !j.speed && !j.airDrift && !j.throttle && !j.flare && j.z === stop,
      );
    }
});

test("a low pass or refused landing keeps cyclic authority; a rotor grazing a wall can travel alongside it", () => {
  const j = rig("kite");
  Object.assign(j, { rpm: 1, altitude: 4, y: 4 });
  run(j, 2, ["KeyW"]);
  assert.ok(!j.flare && j.speed > 26);
  run(j, 0.27, ["ControlLeft", "KeyW"]);
  assert.ok(j.flare > 0.5);
  run(j, 1, ["Space", "KeyW"]);
  assert.ok(!j.flare && j.altitude > 7 && j.speed > 22);
  const sea = rig("kite", -134, 134);
  Object.assign(sea, { rpm: 1, altitude: 4, y: WATER + 4 });
  run(sea, 1.5, ["KeyC", "KeyW"]);
  assert.ok(
    sea.blocked && sea.altitude >= 2.49 && sea.speed > 22 && !sea.flare,
  );
  const near = rig("kite", 0, 80, 0.21);
  Object.assign(near, {
    rpm: 1,
    altitude: 10,
    y: 10,
    obstacles: [box(-10, 0, 1, 30, 320)],
  });
  run(near, 3, ["KeyW"]);
  const z = near.z;
  run(near, 1, ["KeyW"]);
  assert.ok(
    near.blocked && z - near.z > 23 && near.x - near.chassis.rotor >= -9.5,
  );
});

test("foil and hovercraft bank with actual drift and smooth out the bridge transition", () => {
  for (const id of ["marlin", "ray"]) {
    const j = rig(id, -134, 134);
    let previous = 0,
      rate = 0,
      crossed = false;
    run(j, 10, ["KeyW", "ShiftLeft"], (v) => {
      rate = Math.max(rate, Math.abs(v.pitch - previous) * 120);
      previous = v.pitch;
      if (!v.afloat) crossed = true;
    });
    assert.ok(crossed && j.afloat && rate < 1.6);
    const boat = rig(id, -134, 134);
    run(boat, 2.2, ["KeyW"]);
    run(boat, 0.5, ["KeyW", "KeyA"]);
    assert.ok(boat.drift > 2 && boat.roll > 0.01);
  }
});

test("the mount counter-rotates the correct axis when firing broadside on a bank", () => {
  const j = rig("orca", 0, 80, 0.91);
  j.pitch = 0.29;
  const forward = mountAngles(j, j.yaw, 0);
  const across = mountAngles(j, j.yaw + Math.PI / 2, 0);
  assert.ok(
    Math.abs(forward.pitch + j.pitch) < 1e-8 && Math.abs(across.pitch) < 1e-8,
  );
  j.roll = 0.21;
  const left = mountAngles(j, j.yaw + Math.PI / 2, 0);
  const right = mountAngles(j, j.yaw - Math.PI / 2, 0);
  assert.ok(
    Math.abs(left.pitch - j.roll) < 1e-8 &&
      Math.abs(right.pitch + j.roll) < 1e-8,
  );
});

test("each crawler run conforms to its own ground rather than the sprung hull", () => {
  const j = rig("orca", -65, 49);
  const offsets = new Float32Array(8);
  trackTravel(j, -1.381, 2.57, offsets);
  assert.ok(Math.abs(offsets[0]) < 0.001 && offsets.at(-1) < -0.04);
  j.roll = 0.04;
  trackTravel(j, -1.381, 2.57, offsets);
  assert.ok(offsets[0] > 0.05);
  trackTravel(j, 1.381, 2.57, offsets);
  assert.ok(offsets[0] < -0.05);
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  FLEET,
  drivetrain,
  stepRoad,
  stepAir,
  landable,
  safeExit,
  availableRide,
} from "../src/vehicles.js";
import { box, surfaceHeight } from "../src/core.js";
import { WATER, CROSSINGS, flooded } from "../src/theatre.js";
import { BattlefieldAudio } from "../src/audio.js";
import { hornHz, motorVoice, trafficMixer } from "../src/motor-audio.js";
const dt = 1 / 120;
function car(id) {
  const chassis = FLEET[id];
  return {
    ...drivetrain(),
    id,
    chassis,
    x: chassis.x,
    z: chassis.z,
    y: 0,
    yaw: 0,
    speed: 0,
    steering: 0,
    drift: 0,
    obstacles: [],
  };
}
function air(j, seconds, keys = [], crowd = []) {
  const k = new Set(keys);
  for (let n = 0; n < seconds / dt; n++) stepAir(j, k, dt, 0.16, n * dt, crowd);
}
function drive(j, seconds, keys = [], wet = 0) {
  const k = new Set(keys);
  for (let n = 0; n < seconds / dt; n++)
    stepRoad(j, k, dt, "pavement", wet, n * dt);
}
test("quad is narrower than the scout and consumes sprint charge", () => {
  const a = car("mako"),
    b = car("scout");
  for (const j of [a, b]) {
    j.x = 0;
    j.z = 8;
    j.obstacles = [box(-2.1, 0, 2, 2, 3), box(2.1, 0, 2, 2, 3)];
    drive(j, 1.65, ["KeyW", "ShiftLeft"]);
  }
  assert.ok(a.z < 0 && b.z > 0);
  assert.ok(a.battery < 0.7);
  const before = a.battery;
  drive(a, 1, ["Space"]);
  assert.ok(a.battery > before);
  assert.equal(a.speed, 0);
});
test("scout decelerates without throttle and drifts more in a squall", () => {
  const a = car("scout"),
    b = car("scout");
  drive(a, 1.2, ["KeyW", "KeyA"]);
  drive(b, 1.2, ["KeyW", "KeyA"], 1);
  assert.ok(b.drift > a.drift);
  const speed = a.speed;
  drive(a, 0.39);
  assert.ok(a.speed < speed);
});
test("safe dismount rejects any side buried in solids", () => {
  const j = car("mako");
  j.x = j.z = 0;
  assert.ok(safeExit(j, []).x > 1.9);
  j.obstacles.push(box(1.62, 0, 0.25, 3, 6));
  assert.ok(safeExit(j, j.obstacles).x < 0);
  assert.equal(safeExit(j, [box(0, 0, 24, 6, 24)]), null);
});
test("boarding is disabled for couriers and out-of-reach pilots", () => {
  const j = car("petrel"),
    p = { x: j.x + 2, z: j.z, y: 0 };
  const g = { world: { fleet: [j] }, player: p, mode: "signal" };
  assert.equal(availableRide(g), j);
  g.signal = { carrier: p };
  assert.equal(availableRide(g), null);
  g.signal = null;
  j.altitude = 4;
  assert.equal(availableRide(g), null);
});
test("rotors spool up, hover, cap altitude and settle under auto-land", () => {
  const j = car("petrel");
  air(j, 0.6, ["Space"]);
  assert.equal(j.altitude, 0);
  air(j, 8, ["Space"]);
  assert.equal(j.altitude, 46);
  air(j, 1);
  assert.equal(j.altitude, 46);
  j.autoLand = true;
  air(j, 11);
  assert.equal(j.altitude, 0);
  assert.equal(j.autoLand, false);
});
test("a structure stops descent and an occupied pad is not landable", () => {
  const j = car("petrel");
  air(j, 3, ["Space"]);
  j.obstacles = [box(j.x, j.z, 9, 5, 9)];
  air(j, 4, ["KeyC"]);
  assert.ok(j.altitude >= 5);
  assert.equal(landable(j), false);
  j.obstacles = [];
  assert.equal(landable(j, [{ alive: true, x: j.x, z: j.z - 1 }]), false);
  air(j, 2, ["KeyC"]);
  assert.equal(j.altitude, 0);
});
test("a parachute departure sends the aircraft back to the original pad", () => {
  const j = car("petrel");
  air(j, 4, ["Space"]);
  air(j, 3, ["KeyW"]);
  assert.ok(j.z < 27);
  j.returning = true;
  air(j, 24);
  assert.ok(Math.hypot(j.z - j.chassis.z, j.x - j.chassis.x) < 2);
  assert.ok(j.y === 0 && !j.returning);
});

function onTheatre(id, x, z, yaw = 0) {
  const j = car(id);
  return Object.assign(j, { limit: 320, x, z, yaw, y: surfaceHeight(x, z) });
}

test("disabled, AI-driven and walled-off vehicles cannot be boarded", () => {
  const j = onTheatre("atlas", 214, 178);
  const g = { world: { fleet: [j] }, player: { x: 217, z: 178, y: 0 } };
  j.enabled = false;
  assert.equal(availableRide(g), null);
  j.enabled = j.ai = true;
  assert.equal(availableRide(g), null);
  j.ai = false;
  const wall = box(216, 178, 0.15, 2, 9);
  j.obstacles.push(wall);
  assert.equal(availableRide(g), null);
  wall.disabled = true;
  assert.equal(availableRide(g), j);
});

test("all chassis can be exited and reboarded at an oblique heading on a distant pad", () => {
  for (const id of Object.keys(FLEET)) {
    const j = onTheatre(id, -188, -179, Math.PI / 4);
    const { halfLength, halfWidth, roof } = j.chassis;
    const width = Math.SQRT2 * (halfLength + halfWidth);
    const walls = [box(j.x, j.z, width, roof, width)];
    const exit = safeExit(j, walls);
    assert.ok(exit, id);
    const g = { world: { fleet: [j] }, player: { ...exit, y: 0 } };
    assert.equal(availableRide(g), j, id);
    const next = safeExit(j, walls, [{ ...exit, alive: true }]);
    assert.ok(next && Math.hypot(exit.x - next.x, exit.z - next.z) > 0.9, id);
  }
  const j = car("scout");
  j.x = 79;
  assert.ok(safeExit(j, []).x < j.x, "use the landward door at the edge");
});

test("motorcycle leans into a bend and spends boost; tracked and fan vehicles pivot in place", () => {
  const bike = car("swift");
  drive(bike, 1.8, ["KeyW", "ShiftRight"]);
  assert.ok(bike.speed > 17 && bike.battery < 0.62 && bike.sport);
  drive(bike, 0.45, ["KeyW", "KeyA"]);
  assert.ok(bike.roll > 0.38 && bike.yaw > 0.55);
  drive(bike, 1.5, ["Space"]);
  assert.ok(bike.battery > 0.9 && Math.abs(bike.roll) < 0.04);
  for (const id of ["bison", "ray", "atlas"]) {
    const j = car(id),
      { x, z } = j;
    drive(j, 1, ["KeyD"]);
    assert.equal(j.x, x);
    assert.equal(j.z, z);
    assert.ok(id === "atlas" ? j.yaw === 0 : j.yaw < -0.75, id);
  }
});

test("the inlet stops every road vehicle without trapping it; all causeways remain open", () => {
  for (const id of ["scout", "mako", "swift", "bison", "atlas"]) {
    const j = onTheatre(id, 68, 47, -Math.PI / 2);
    drive(j, 5.3, ["KeyW"]);
    assert.ok(!flooded(j.x, j.z) && j.x > 101 && j.x < 111, id);
    const before = j.x;
    drive(j, 1.2, ["KeyS"]);
    assert.ok(j.x < before - 2.8, id);
  }
  for (const z of CROSSINGS) {
    const j = onTheatre("atlas", 82, z, -Math.PI / 2);
    drive(j, 8.1, ["KeyW"]);
    assert.ok(!j.blocked && j.x > 171 && j.y === 0, "crossing at " + z);
  }
});

test("the hovercraft rides the water rather than the seabed and can reach the opposite shore", () => {
  const j = onTheatre("ray", 68, 47, -Math.PI / 2);
  drive(j, 5, ["KeyW"]);
  assert.ok(
    j.afloat && j.speed > j.chassis.top && surfaceHeight(j.x, j.z) < j.y,
  );
  assert.equal(j.y, WATER);
  const out = safeExit(j, []);
  assert.ok(out);
  const player = { ...out, y: surfaceHeight(out.x, out.z) };
  assert.equal(availableRide({ player, world: { fleet: [j] } }), j);
  drive(j, 2.25, ["KeyW"]);
  assert.ok(!j.afloat && j.y === 0 && j.x > 171);
});

test("road suspension follows the ridge and a held brake prevents downhill creep", () => {
  for (const id of ["bison", "atlas", "swift", "ray"]) {
    const j = onTheatre(id, 260, 108, Math.PI / 2);
    drive(j, 0.8, ["KeyW"]);
    drive(j, 2.1, ["Space"]);
    assert.ok(
      j.y > 8 && j.grade < -0.4 && Math.abs(j.pitch - j.grade) < 0.04,
      id,
    );
    const x = j.x;
    drive(j, 1, ["Space"]);
    assert.ok(Math.abs(x - j.x) < 0.01, id);
  }
});

test("compact and large operations confine road and air motion to their own limits", () => {
  for (const limit of [83, 320]) {
    const j = onTheatre("swift", 0, 0);
    j.limit = limit;
    const aircraft = onTheatre("petrel", 0, 0);
    aircraft.limit = limit;
    drive(j, 20, ["KeyW"]);
    air(aircraft, 23, ["Space", "KeyW"]);
    assert.ok(Math.abs(j.z) > limit - 20 && Math.abs(j.z) < limit);
    assert.equal(aircraft.z, -limit + 7);
    assert.equal(aircraft.speed, 0);
    assert.ok(aircraft.blocked);
    assert.equal(aircraft.y, limit === 83 ? 46 : 86);
  }
});

test("the tilt rotor needs clearance for cruise and folds back into hover to land", () => {
  const j = onTheatre("osprey", 0, 248);
  air(j, 1.74, ["Space"]);
  air(j, 1.2, ["KeyW", "ShiftLeft"]);
  assert.equal(j.cruise, 0);
  air(j, 1.4, ["Space"]);
  air(j, 3.5, ["KeyW", "ShiftRight"]);
  assert.ok(j.speed > 40 && j.cruise > 0.95);
  j.autoLand = true;
  air(j, 6);
  assert.ok(j.cruise < 0.01 && j.altitude === 0 && !j.autoLand);
});

test("tilt-rotor clearance includes both rotor tips and excludes low furniture below the wings", () => {
  const j = onTheatre("osprey", 20, 248);
  for (const side of [-1, 1]) {
    const tower = box(j.x + 7.35 * side, j.z, 0.27, 5, 0.27);
    j.obstacles = [tower];
    assert.equal(landable(j), false);
    tower.maxY = 1.4;
    assert.equal(landable(j), true);
  }
});

test("both aircraft refuse water, clear high terrain, and return to their assigned apron", () => {
  for (const id of ["petrel", "osprey"]) {
    const j = onTheatre(id, 134, 47, -1);
    Object.assign(j, { y: 14, altitude: 14 - WATER, rpm: 1, autoLand: true });
    air(j, 4);
    assert.ok(!landable(j) && !j.autoLand && j.altitude >= 2.49, id);
    j.base = { x: -47, z: -250, yaw: Math.PI };
    j.obstacles = [box(34, -115, 21, 36, 22)];
    j.returning = true;
    const keys = new Set(["KeyA", "KeyS", "KeyC"]);
    for (let i = 0; j.returning && i < 60 / dt; i++)
      stepAir(j, keys, dt, 0.16, i * dt, []);
    assert.ok(!j.returning && j.altitude === 0, id);
    assert.ok(Math.hypot(j.x - j.base.x, j.z - j.base.z) < 0.8, id);
    assert.equal(j.yaw, j.base.yaw, id);
  }
});

test("an occupied return pad keeps the empty aircraft airborne until it clears", () => {
  const j = onTheatre("osprey", -35, 248);
  Object.assign(j, {
    y: 17,
    altitude: 17,
    rpm: 1,
    base: { x: -35, z: 248, yaw: 0 },
    returning: true,
  });
  const player = { x: -35, z: 247, dead: false };
  air(j, 6, [], [player]);
  assert.ok(j.returning && j.blocked && j.altitude > 2.4);
  air(j, 2);
  assert.ok(!j.returning && j.altitude === 0);
});

test("every chassis has a distinct finite motor and horn voice", () => {
  const pitch = new Set(),
    horns = new Set();
  for (const id of Object.keys(FLEET)) {
    const j = car(id);
    if (j.chassis.air) air(j, 3, ["Space"]);
    else drive(j, 1.4, ["KeyW"]);
    const m = motorVoice(j);
    assert.ok(Object.values(m).every(Number.isFinite), id);
    assert.ok(m.level > 0 && hornHz[id] > 0, id);
    pitch.add(Math.round(m.whine));
    horns.add(hornHz[id]);
  }
  assert.equal(pitch.size, 8);
  assert.equal(horns.size, 8);
});

test("convoy sound is spatial, fades on removal, and reuses its live source", () => {
  const pan = [],
    gain = [],
    pitch = [];
  function param(record) {
    return {
      setTargetAtTime: (v, t) => record.push([v, t]),
      cancelScheduledValues() {},
    };
  }
  let sources = 0;
  const ctx = {
    currentTime: 1,
    createBuffer() {
      return { getChannelData: () => new Float32Array(24000) };
    },
    createBufferSource() {
      sources++;
      return { connect() {}, start() {}, playbackRate: param(pitch) };
    },
    createStereoPanner() {
      return { connect() {}, pan: param(pan) };
    },
    createGain() {
      return { connect() {}, gain: param(gain) };
    },
  };
  const mix = trafficMixer(ctx, {}, {}),
    listener = { x: 0, y: 1, z: 0, yaw: 0 };
  const j = { ...car("bison"), ai: true, x: 15, z: 15, speed: 12, rpm: 0.86 };
  mix([j], listener, false);
  assert.ok(
    pan[0][0] > 0 && gain[0][0] > 0 && gain[1][0] === 0 && gain[1][1] > 1,
  );
  ctx.currentTime += 0.06;
  j.x = -15;
  j.z = -15;
  mix([j], listener, false);
  assert.ok(pan[1][0] < 0 && pitch[1][0] < pitch[0][0]);
  assert.equal(sources, 1);
  ctx.currentTime += 0.06;
  j.destroyed = true;
  mix([j], listener, false);
  assert.equal(gain.length, 4);
});

test("an unmanned aircraft clears the central bridge crossbeam before climbing home", () => {
  for (const id of ["petrel", "osprey"]) {
    const j = onTheatre(id, 116, -12);
    Object.assign(j, {
      y: 11,
      altitude: 11,
      rpm: 1,
      returning: true,
      base: { x: 0, z: 248, yaw: 0 },
      obstacles: [
        box(116, -12, 1.24, 1.23, 14.8, 21.285),
        box(116, -4, 1.71, 23, 1.73),
        box(116, -20, 1.71, 23, 1.73),
      ],
    });
    air(j, 48);
    assert.ok(!j.returning && Math.hypot(j.x, j.z - 248) < 0.8, id);
  }
});

test("parachute exits clear each aircraft's own oblique collider and cannot cross a tower", () => {
  for (const id of ["petrel", "osprey"]) {
    const j = onTheatre(id, 0, 0, Math.PI / 4);
    const { halfWidth, halfLength, roof } = j.chassis;
    const width = Math.SQRT2 * (halfWidth + halfLength);
    j.y = j.altitude = 8.9;
    assert.equal(safeExit(j, []), null);
    j.y = j.altitude = 12;
    const hull = box(j.x, j.z, width, roof, width, j.y);
    const exit = safeExit(j, [hull]);
    assert.ok(exit, id);
    const tower = box(exit.x * 0.5, exit.z * 0.5, 0.49, 35, 0.49);
    j.obstacles = [tower];
    const fallback = safeExit(j, [hull, tower]);
    assert.ok(
      fallback && Math.hypot(exit.x - fallback.x, exit.z - fallback.z) > 4,
      id,
    );
  }
});

test("traffic on distant fronts cannot steal all voices from a local driver", () => {
  const audio = new BattlefieldAudio();
  let allocations = 0;
  function node() {
    allocations++;
    return { gain: {}, frequency: {}, pan: {}, connect() {}, disconnect() {} };
  }
  audio.ctx = {
    state: "running",
    createGain: node,
    createBiquadFilter: node,
    createStereoPanner: node,
  };
  audio.voices = 17;
  assert.equal(audio.bus({ x: 128, y: 1, z: 0 }), null);
  audio.voices = 44;
  assert.equal(audio.bus({ x: 17, y: 1, z: 0 }), null);
  assert.equal(allocations, 0);
  const driver = audio.bus(null, 0.184, true);
  assert.ok(driver);
  driver.close();
  assert.equal(audio.voices, 44);
});

test("a parked vehicle does not replay its last throttle when boarded again", () => {
  const j = car("atlas");
  drive(j, 0.8, ["KeyW"]);
  j.speed = j.steering = j.drift = 0;
  const z = j.z;
  drive(j, 1);
  assert.equal(j.z, z);
  assert.equal(j.throttle, 0);
});

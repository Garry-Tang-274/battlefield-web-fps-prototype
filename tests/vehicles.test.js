import test from "node:test";
import assert from "node:assert/strict";
import {
  FLEET,
  drivetrain,
  stationHeight,
  suspension,
  stepRoad,
  stepAir,
  landable,
  safeExit,
  availableRide,
} from "../src/vehicles.js";
import { box, surfaceHeight } from "../src/core.js";
import { WATER, CROSSINGS, flooded } from "../src/theatre.js";
import { swellAt } from "../src/swell.js";
import { footprint, kneeAngles, padPose } from "../src/walker.js";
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
  for (const id of ["bison", "ray", "atlas", "orca"]) {
    const j = car(id),
      { x, z } = j;
    drive(j, 1, ["KeyD"]);
    assert.equal(j.x, x);
    assert.equal(j.z, z);
    assert.ok(id === "atlas" ? j.yaw === 0 : j.yaw < -0.75, id);
  }
});

test("the inlet stops every road vehicle without trapping it; all causeways remain open", () => {
  for (const id of [
    "scout",
    "mako",
    "swift",
    "bison",
    "atlas",
    "orca",
    "bastion",
  ]) {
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

test("Bastion strafes relative to the view without snapping after a flick or speeding up diagonally", () => {
  const j = car("bastion");
  drive(j, 1, ["KeyD"]);
  assert.ok(j.x > 7 && j.z === 61 && j.yaw === 0);
  drive(j, 1, ["KeyA", "KeyW"]);
  assert.ok(Math.abs(Math.hypot(j.speed, j.drift) - j.chassis.top) < 1e-6);
  drive(j, 1, ["KeyW"]);
  const { x, z } = j;
  j.aimYaw = -Math.PI / 2;
  drive(j, dt, ["KeyW"]);
  assert.ok(
    j.z < z - 0.06 && j.x - x < 0.01,
    "keep forward inertia while the view swings",
  );
  drive(j, 1, ["KeyW"]);
  assert.ok(j.x > x + 6 && Math.abs(j.yaw - j.aimYaw) < 1e-6);
  drive(j, 1, ["KeyD"]);
  assert.ok(j.z > z + 4, "right is now south");
});

test("Bastion plants only after stopping, settles its sight and never marches against a wall", () => {
  const j = car("bastion");
  drive(j, 1, ["KeyA"]);
  drive(j, 0.1, ["Space"]);
  assert.ok(j.drift < 0 && j.brace === 0);
  drive(j, 1, ["Space", "KeyW"]);
  assert.equal(j.brace, 1);
  assert.equal(stationHeight(j), j.chassis.eye - 0.36);
  const { x, z, stride } = j;
  j.aimYaw = 1.2;
  drive(j, 1, ["Space", "KeyD"]);
  assert.deepEqual([j.x, j.z, j.yaw, j.stride], [x, z, 0, stride]);
  j.aimYaw = 0;
  j.obstacles.push(box(x + 5, z, 1, 4, 40));
  drive(j, 1, ["KeyD"]);
  assert.equal(j.brace, 0);
  assert.equal(stationHeight(j), j.chassis.eye);
  assert.equal(j.drift, 0);
  const contact = j.stride;
  drive(j, 1, ["KeyD"]);
  assert.ok(!j.planted && j.stride === contact && Math.abs(j.stepX) < 0.001);
  drive(j, 0.8, ["KeyD", "KeyW"]);
  assert.ok(j.z < z - 3 && !j.drift, "retain motion parallel to the wall");
});

test("diagonal pad pairs share a beat and both rigid links reach the same ankle as the tread print", () => {
  const j = car("bastion");
  j.stepZ = -1;
  for (const phase of [0.5, 1.5]) {
    j.stride = phase;
    for (const side of [-1, 1]) {
      const planted = phase < 1 ? side : -side;
      const stance = padPose(j, side, planted);
      assert.equal(stance.lift, 0);
      assert.deepEqual(footprint(j, side), {
        x: j.x + stance.x,
        z: j.z + stance.z,
      });
      assert.ok(padPose(j, side, -planted).lift > 0.39);
    }
  }
  for (const [run, drop] of [
    [1.4, 1.33],
    [0.65, 0.37],
    [1.65, 2.23],
    [0.33, 0.11],
  ]) {
    const { thigh, shin, extension } = kneeAngles(run, drop);
    const on = (project) =>
      0.88 * project(thigh) + 1.45 * extension * project(shin);
    assert.ok(Math.abs(on(Math.sin) - run) < 1e-6);
    assert.ok(Math.abs(on(Math.cos) - drop) < 1e-6);
  }
});

test("Marlin spends boost only on water, lifts its seat, folds down the wheels and takes to the water again", () => {
  const j = onTheatre("marlin", -134, 134);
  const fast = ["KeyW", "ShiftLeft"];
  drive(j, 0.12);
  assert.ok(j.afloat && j.y === WATER);
  const low = stationHeight(j);
  drive(j, 3, fast);
  assert.ok(j.speed > 32 && j.sport && j.battery < 0.25);
  assert.ok(j.foil > 0.94 && stationHeight(j) > low + 0.49);
  const exit = safeExit(j, []);
  const g = {
    world: { fleet: [j] },
    player: { ...exit, y: surfaceHeight(exit.x, exit.z) },
  };
  assert.equal(availableRide(g), j);
  for (let i = 0; i < 480 && j.afloat; i++) drive(j, dt, fast);
  assert.ok(!j.afloat && !j.sport && j.z > -12);
  const before = j.battery;
  drive(j, 0.78, fast);
  assert.ok(!j.afloat && !j.sport && j.foil < 0.01 && j.battery > before);
  drive(j, 1.44, fast);
  assert.ok(j.afloat && j.z < -27 && j.y === WATER && j.foil > 0);
  const road = car("marlin");
  drive(road, 2.8, fast);
  assert.equal(road.speed, road.chassis.top);
  assert.ok(!road.sport && road.foil === 0 && road.battery === 1);
});

test("moored craft ride the same swell as the sea, with a stronger response during rain but a stable waterline", () => {
  function motion(id, wet, x) {
    const j = onTheatre(id, x, 134);
    const heave = [],
      pitch = [],
      roll = [];
    for (let n = 0; n < 9 / dt; n++) {
      suspension(j, j.x, j.z, 0, 1, dt, n * dt, wet);
      if (n < 120) continue;
      assert.equal(j.y, x === -134 ? WATER : surfaceHeight(x, 134));
      heave.push(j.bump);
      pitch.push(j.pitch);
      roll.push(j.roll);
    }
    return [heave, pitch, roll].map(
      (samples) => Math.max(...samples) - Math.min(...samples),
    );
  }
  const height = swellAt(-134, 134, 3.6, 0);
  assert.ok(Math.abs(height) > 1e-3);
  assert.ok(Math.abs(swellAt(-134, 134, 3.6, 1) - height * 1.84) < 1e-9);
  for (const id of ["ray", "marlin"]) {
    const fair = motion(id, 0, -134),
      storm = motion(id, 1, -134);
    assert.ok(fair[0] > 0.075 && storm[0] < 0.27);
    for (let i = 0; i < 3; i++)
      assert.ok(storm[i] > fair[i] * 1.6 && fair[i] > 0.004);
    assert.deepEqual(motion(id, 1, 0), motion(id, 0, 0));
  }
});

test("a player carrying a recovered case cannot board until the cargo is released", () => {
  const j = car("bastion"),
    player = { x: j.x + 3, z: j.z, y: j.y, haul: 1 };
  const g = { world: { fleet: [j] }, player, mode: "salvage", salvage: {} };
  assert.equal(availableRide(g), null);
  player.haul = 0;
  assert.equal(availableRide(g), j);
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
  for (const id of ["bison", "atlas", "swift", "ray", "orca"]) {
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

test("rotorcraft refuse water, clear high terrain, and return to their assigned apron", () => {
  for (const id of ["petrel", "osprey", "kite"]) {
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
  assert.equal(pitch.size, Object.keys(FLEET).length);
  assert.equal(horns.size, Object.keys(FLEET).length);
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
  for (const id of ["petrel", "osprey", "kite"]) {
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
  for (const id of ["petrel", "osprey", "kite", "peregrine"]) {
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

test("Kite protects the full width of the wings, tail and both rotor discs", () => {
  for (const [x, z, y] of [
    [-3, 0.5, 1],
    [3, 0.5, 1],
    [0.95, 5.15, 2.6],
    [-5, 0, 3.12],
    [5, 0, 3.47],
    [0, -3.7, 1],
  ]) {
    const j = onTheatre("kite", 0, 0);
    j.obstacles = [box(x, z, 0.12, 0.12, 0.12, y)];
    assert.equal(landable(j), false);
    j.obstacles[0].disabled = true;
    assert.ok(landable(j));
  }
});

test("Kite front crew circles a marker, holds without drift and yields to the pilot without a snap", () => {
  for (const limit of [83, 320]) {
    const j = onTheatre("kite", 0, 64);
    Object.assign(j, { limit, crewSeat: 1 });
    const keys = new Set(["KeyW", "KeyC", "KeyD"]);
    const focus = { x: 0, z: 0 };
    const update = (seconds, goal) => {
      for (let i = 0; i < seconds / dt; i++) {
        const { x, z, yaw } = j;
        stepAir(j, keys, dt, 0.9, i * dt, [], goal);
        assert.ok(Math.hypot(j.x - x, j.z - z) < (j.chassis.top + 1) * dt);
        assert.ok(Math.abs(j.yaw - yaw) < dt * 1.34);
      }
    };
    update(14, focus);
    const { x, z } = j;
    update(6, focus);
    assert.ok(Math.hypot(x - j.x, z - j.z) > 22);
    assert.ok(Math.abs(Math.hypot(j.x, j.z) - (limit === 83 ? 23 : 48)) < 0.5);
    update(5, null);
    const hold = { x: j.x, z: j.z, y: j.y };
    update(2, null);
    assert.ok(Math.hypot(j.x - hold.x, j.y - hold.y, j.z - hold.z) < 0.01);
    j.crewSeat = 0;
    update(1, focus);
    assert.ok(j.y < hold.y - 3 && j.speed > 5);
    assert.equal(j.holdHeight, null);
  }
});

test("a border marker tightens the Kite circuit instead of sticking to the map edge", () => {
  const j = onTheatre("kite", 287, 285);
  j.crewSeat = 1;
  const goal = { x: 318, z: 318 };
  const keys = new Set();
  for (let i = 0; i < 30 / dt; i++) {
    stepAir(j, keys, dt, 0, i * dt, [], goal);
    assert.ok(Math.max(Math.abs(j.x), Math.abs(j.z)) < 313);
  }
  assert.ok(!j.blocked && Math.abs(j.airDrift) > 1.5);
  assert.ok(Math.abs(Math.hypot(j.x - 300, j.z - 300) - 10) < 0.4);
});

function runway(side = 1) {
  const j = onTheatre("peregrine", 0, side * 265, side > 0 ? 0 : Math.PI);
  j.base = { x: j.x, z: j.z, yaw: j.yaw };
  j.elapsed = 0;
  return j;
}
function flyJet(j, seconds, buttons = [], crowd = [], observe = () => {}) {
  const keys = new Set(buttons);
  const tick = 1 / 60;
  for (let n = 0; n < Math.round(seconds / tick); n++) {
    const { x, z, y, yaw } = j;
    j.elapsed += tick;
    const turn = stepAir(j, keys, tick, 0.28, j.elapsed, crowd);
    assert.equal(turn, j.yaw - yaw);
    assert.ok(Math.abs(turn) < 1.5 * tick);
    assert.ok(Math.hypot(x - j.x, z - j.z) <= j.chassis.top * tick + 0.001);
    assert.ok(Math.abs(y - j.y) <= j.chassis.lift * tick + 0.015);
    assert.ok(Math.max(Math.abs(j.x), Math.abs(j.z)) < 313);
    if (j.jetPhase === "cruise") assert.ok(j.speed >= 30);
    observe(j);
  }
}
test("Peregrine launches on a tap, banks, brakes in flight and turns in bounds", () => {
  for (const side of [1, -1]) {
    const j = runway(side);
    flyJet(j, 1, ["KeyW"]);
    assert.ok(j.jetPhase === "parked" && j.speed === 0);
    flyJet(j, 0.1, ["Space"]);
    flyJet(j, 4);
    assert.ok(j.jetPhase === "cruise" && j.altitude > 25 && j.speed > 42);
    flyJet(j, 1.2, ["KeyS", "KeyA"]);
    assert.ok(j.speed === 30 && j.roll > 0.85);
    let turning = false,
      released = false,
      fast = false;
    flyJet(j, 32, ["KeyW", "KeyC"], [], (v) => {
      if (v.jetTurn) turning = true;
      else if (turning) released = true;
      if (v.sport && v.speed > 63) fast = true;
      assert.ok(v.altitude >= 9, "ridge clearance preserves parachute access");
    });
    assert.ok(turning && released && fast);
  }
});
test("Peregrine returns after pilot exit, waits above an occupied runway and only launches on fresh input", () => {
  const j = runway();
  flyJet(j, 7, ["Space", "KeyW"]);
  assert.ok(safeExit(j, j.obstacles));
  j.returning = true;
  const walker = { x: 5, z: 267, y: 0, alive: true };
  flyJet(j, 33, ["Space", "KeyA"], [walker]);
  assert.ok(
    j.returning && j.jetPhase === "landing" && j.blocked && j.altitude > 8,
  );
  flyJet(j, 13, ["Space"]);
  assert.ok(!j.returning && j.jetPhase === "parked" && j.altitude === 0);
  assert.ok(Math.hypot(j.x, j.z - 265) < 0.05 && Math.cos(j.yaw) > 0.999);
  flyJet(j, 0.1);
  flyJet(j, 5, ["Space"]);
  j.autoLand = true;
  flyJet(j, 32);
  assert.ok(j.jetPhase === "parked" && !j.autoLand);
});
test("Peregrine can wave off near a boundary without leaving the map", () => {
  const j = runway();
  Object.assign(j, {
    jetPhase: "approach",
    yaw: Math.PI,
    altitude: 62,
    y: 62,
    z: 264,
    rpm: 1,
    speed: 2,
  });
  flyJet(j, 8, ["KeyW"]);
  assert.ok(j.jetPhase === "cruise" && j.speed > 60 && j.z < 180);
});
test("wingtip obstacles prevent jet landing even when the cabin would fit", () => {
  const j = runway();
  const lights = box(5.75, 267.3, 0.3, 1.8, 0.3);
  j.obstacles.push(lights);
  assert.equal(landable(j), false);
  lights.maxY = 0.24;
  assert.equal(landable(j), true);
});

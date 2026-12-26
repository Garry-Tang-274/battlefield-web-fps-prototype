import test from "node:test";
import assert from "node:assert/strict";
import { box } from "../src/core.js";
import { WATER } from "../src/theatre.js";
import { newRound } from "../src/modes.js";
import { combatBay } from "../src/transport.js";
import { FLEET } from "../src/vehicles.js";
import { acquire } from "../src/awareness.js";
import { GEAR, RIFT, WEAPONS } from "../src/config.js";
import { hullLoss, riftFocus, pendingArc, canEngage } from "../src/armor.js";
import {
  POWERS,
  actionsOf,
  pattern,
  freshPower,
  spendPower,
  refillPower,
} from "../src/drive-powers.js";
import { pulseField } from "../src/pulse-field.js";
import { changeShell } from "../src/ordnance.js";
import { selectAux, fireAux, gunReadyIn } from "../src/coaxial.js";

function vehicle(id, team = 1) {
  return {
    id,
    team,
    ai: team === -1,
    x: 0,
    y: 0,
    z: 0,
    speed: 0,
    powered: false,
    enabled: true,
    chassis: FLEET[id],
    health: FLEET[id].health,
    altitude: 0,
    power: freshPower(),
    obstacles: [],
    crewSeat: 0,
  };
}

function hullBox(v) {
  const { halfWidth: w, halfLength: l, roof } = v.chassis;
  const s = Math.abs(Math.sin(v.yaw)),
    c = Math.abs(Math.cos(v.yaw));
  return box(v.x, v.z, 2 * (w * c + l * s), roof, 2 * (w * s + l * c), v.y, {
    vehicle: v,
  });
}

const start = { x: 0, y: 1.6, z: 0 },
  north = { x: 0, y: 0, z: -1 };
function arena(ride = null, walls = []) {
  const player = {
    ...start,
    y: 0,
    eye: 1.6,
    offsetX: 0,
    offsetZ: 0,
    dead: false,
    invulnerable: 0,
    ride,
    vehicle: !!ride,
  };
  if (ride) ride.obstacles = walls;
  const g = {
    ...newRound("breakthrough", 1, 32),
    time: 1,
    player,
    difficulty: "regular",
    bots: [],
    world: { fleet: ride ? [ride] : [], obstacles: walls, colliders: walls },
  };
  const log = {
    units: [],
    hulls: [],
    trails: [],
    start: [],
    hits: 0,
    ready: 0,
  };
  const field = pulseField(g, {
    start(...e) {
      log.start.push(e);
    },
    impact() {},
    unit(...e) {
      log.units.push(e);
    },
    hull(...e) {
      log.hulls.push(e);
    },
    ready() {
      log.ready++;
    },
    confirm() {
      log.hits++;
    },
    trail(...e) {
      log.trails.push(e);
    },
  });
  function advance(t) {
    while (t > 0.00001) {
      const step = Math.min(t, 1 / 120);
      g.time += step;
      field.step(step);
      t -= step;
    }
  }
  return { g, player, log, field, advance };
}
const soldier = (x, z, team = -1) => ({
  id: 7,
  x,
  y: 0,
  z,
  team,
  health: 100,
  alive: true,
  arc: 0,
  arcAt: 0,
  reaction: 0,
  yaw: 0,
});

test("light hits cannot reduce protected hulls or chip a friendly vehicle", () => {
  const { g, player } = arena();
  for (const id of [
    "orca",
    "bison",
    "kite",
    "peregrine",
    "bastion",
    "marlin",
  ]) {
    const enemy = vehicle(id, -1);
    for (const from of [player, { team: 1 }]) {
      assert.equal(hullLoss(g, enemy, 900, from, "light"), 0, id);
      assert.equal(hullLoss(g, enemy, 246, from, "rift"), 246);
      assert.equal(hullLoss(g, enemy, 100, from, "siege"), 100);
    }
  }
  const light = vehicle("mako", -1);
  assert.ok(hullLoss(g, light, 20, player, "light") > 0);
  assert.equal(hullLoss(g, light, 20, { team: -1 }, "rift"), 0);
  const mount = vehicle("orca");
  player.ride = mount;
  player.invulnerable = 1;
  assert.equal(hullLoss(g, mount, 80, { team: -1 }, "rift"), 0);
  player.invulnerable = 0;
  assert.equal(hullLoss(g, mount, 80, { team: -1 }, "rift"), 80);
});

test("Rift is a sixth slot, not a starting gun. It rejects friendly, occluded, destroyed and distant vehicles", () => {
  assert.equal(GEAR[RIFT].id, "rift");
  assert.equal(WEAPONS.length, 5);
  const { g } = arena();
  const rival = Object.assign(vehicle("orca", -1), { z: -24 });
  g.world.fleet.push(rival);
  g.bots.push(soldier(0, -15));
  const shape = box(0, -24, 3, 3, 6, 0, { vehicle: rival });
  g.world.obstacles.push(shape);
  assert.equal(riftFocus(g, start, north), rival);
  g.world.obstacles.push(box(0, -9, 4, 3, 2));
  rival.obstacles = [g.world.obstacles[1]];
  assert.equal(riftFocus(g, start, north), null);
  g.world.obstacles.pop();
  g.world.obstacles.length = 0;
  rival.obstacles = [];
  rival.team = 1;
  assert.equal(riftFocus(g, start, north), null);
  Object.assign(rival, { team: -1, destroyed: true });
  assert.equal(riftFocus(g, start, north), null);
  Object.assign(rival, { destroyed: false, z: -GEAR[RIFT].range - 3 });
  assert.equal(riftFocus(g, start, north), null);
});

test("Rift grants a small angular assist, never an eight-metre lock on empty ground", () => {
  const lock = (x, z, id = "orca", yaw = 0) => {
    const { g } = arena();
    const rival = Object.assign(vehicle(id, -1), { x, z, yaw });
    g.world.fleet.push(rival);
    g.world.obstacles.push(hullBox(rival));
    return riftFocus(g, start, north);
  };
  assert.equal(lock(2, -30), null);
  assert.ok(lock(2, -60));
  assert.ok(lock(3.4, -185));
  assert.equal(lock(3.6, -185), null);
  // A direct physical hit is not an assisted lock.
  assert.ok(lock(4.8, -70, "peregrine", Math.PI / 2));
});

test("only specialists reserve heavy hulls, at most two at once, and a charge cannot survive exit", () => {
  const ride = vehicle("orca");
  const { g, player } = arena(ride);
  const b = soldier(0, 26);
  g.bots.push(b);
  assert.equal(acquire(g, b), null);
  b.specialist = true;
  assert.equal(acquire(g, b), ride);
  b.reaction = 0;
  assert.equal(pendingArc(g, b, ride, 1), false);
  assert.equal(pendingArc(g, b, ride, 0.19), true);
  assert.equal(pendingArc(g, b, ride, 2), false);
  g.time += 9;
  g.bots.push(
    ...[-2, 2].map((x) => ({ ...soldier(x, 26), target: ride, arc: 0.7 })),
  );
  assert.equal(pendingArc(g, b, ride, 2), false);
  g.bots.pop();
  assert.equal(pendingArc(g, b, ride, 1), false);
  player.ride = null;
  assert.equal(canEngage(g, ride, -1), false);
  assert.equal(pendingArc(g, b, ride, 1), false);
  assert.equal(b.arc, 0);
});

test("deployment never creates a new hull, repairs it, bypasses the return or displaces a crew", () => {
  const { g } = arena();
  const ai = { ...vehicle("orca"), ai: true };
  const own = { ...vehicle("orca"), health: 381 };
  g.world.fleet.push(ai, own);
  assert.equal(combatBay(g, "orca").vehicle, own);
  assert.equal(own.health, 381);
  own.destroyed = true;
  own.respawn = 12.35;
  assert.deepEqual(combatBay(g, "orca"), { status: "13 s" });
  own.destroyed = false;
  g.bots.push(soldier(0, -8));
  assert.ok(!combatBay(g, "orca").vehicle);
  g.bots[0].alive = false;
  assert.equal(combatBay(g, "orca").vehicle, own);
  own.enabled = false;
  assert.equal(combatBay(g, "orca"), null);
  const air = vehicle("kite");
  air.returning = true;
  g.world.fleet.push(air);
  assert.ok(!combatBay(g, "kite").vehicle);
});

test("every chassis has its own ability and full recharge; seat swaps share both costs and cooldowns", () => {
  assert.deepEqual(Object.keys(POWERS).sort(), Object.keys(FLEET).sort());
  assert.equal(
    new Set(Object.values(POWERS).map((spec) => spec.skill)).size,
    14,
  );
  for (const id of Object.keys(FLEET)) {
    const v = vehicle(id);
    assert.ok(pattern(v, true, false, [start]).length > 0, id);
    if (id !== "scout") {
      assert.ok(pattern(v, false).length > 0, id);
      assert.equal(spendPower(v, false), true);
      assert.equal(spendPower(v, false), false);
    }
    assert.ok(spendPower(v, true));
    const spec = actionsOf(v);
    if (id === "kite") {
      v.crewSeat = 1;
      assert.notEqual(actionsOf(v), spec);
      assert.equal(spendPower(v, false), false);
    }
    assert.equal(spendPower(v, true), false);
    assert.ok(!refillPower(v, spec.recharge - 0.01));
    assert.equal(spendPower(v, true), false);
    assert.ok(refillPower(v, 0.01));
    assert.ok(spendPower(v, true));
  }
});

test("a sustained multi-beat hit earns one accuracy event and respects cover, movement and round reset", () => {
  const v = vehicle("orca");
  const { g, log, field, advance } = arena(v, [box(3, -24, 1, 5, 4)]);
  const enemy = soldier(0, -24);
  g.bots.push(enemy, soldier(5, -24), soldier(0, -23, 1));
  assert.ok(field.launch(v, start, { x: 0, y: 1, z: -24 }, north, true));
  advance(0.19);
  assert.equal(log.units.length, 1);
  assert.equal(log.units[0][0], enemy);
  advance(0.7);
  assert.equal(log.units.length, 2);
  enemy.x = -25;
  advance(0.7);
  assert.equal(log.units.length, 2);
  field.reset();
  enemy.x = 0;
  advance(2);
  assert.equal(log.units.length, 2);
  assert.deepEqual(
    [g.stats.shots, g.stats.vehicleHits, g.stats.hits, log.hits],
    [1, 1, 1, 1],
  );
});

test("switching the loader keeps both the firing deadline and the in-flight shell", () => {
  for (const id of ["orca", "bison"]) {
    const v = vehicle(id);
    const { g, field, advance, log } = arena(v);
    assert.ok(changeShell(v));
    assert.ok(!changeShell(v));
    assert.ok(!spendPower(v, false));
    assert.ok(selectAux(v));
    advance(0.12);
    assert.ok(fireAux(v));
    assert.ok(selectAux(v));
    advance(0.64);
    const target = vehicle("orca", -1);
    target.z = -80;
    target.dummy = true;
    g.world.fleet.push(target);
    v.obstacles.push(box(0, -80, 3.5, 2.69, 6.7, 0, { vehicle: target }));
    g.bots.push(soldier(1.86, -77));
    assert.ok(field.launch(v, start, { ...start, z: -78 }, north));
    const deadline = gunReadyIn(v, actionsOf(v));
    assert.ok(changeShell(v));
    assert.equal(gunReadyIn(v, actionsOf(v)), deadline);
    g.player.ride = null;
    advance(0.06);
    assert.equal(log.hulls.length, 0);
    advance(0.06);
    assert.equal(log.hulls.length, 1);
    const [hit, amount, actor, kind, cast] = log.hulls[0];
    assert.equal(hit, target);
    assert.equal(amount, id === "orca" ? 354 : 192);
    assert.equal(actor, g.player);
    assert.equal(kind, "siege");
    assert.ok(cast.ap);
    assert.equal(log.units.length, 0);
    assert.deepEqual(
      [g.stats.shots, g.stats.hits, g.stats.vehicleHits],
      [1, 1, 1],
    );
  }
  for (const id of ["mako", "scout", "kite", "marlin"])
    assert.ok(!changeShell(vehicle(id)));
});
function stationaryDuel(id, target = "orca", range = 60, yaw = Math.PI) {
  const v = vehicle(id),
    scene = arena(v);
  const foe = Object.assign(vehicle(target, -1), {
    z: -range,
    yaw,
    watch: { scan: Infinity },
  });
  v.power.next = foe.power.next = Infinity; // no AI return fire or copilot
  scene.g.world.colliders = []; // hulls are dynamic, not static blast cover
  scene.g.world.fleet.push(foe);
  v.obstacles.push(hullBox(foe));
  return { ...scene, v };
}

test("HE at the measured face is a direct hit at every range, not an airburst rounded short", () => {
  // At 80.6 m the near face is exactly eighteen 120 Hz HE flight steps away.
  for (const range of [20, 60, 80, 80.6, 140, 225]) {
    for (const gap of [0, 0.05]) {
      const { v, field, log, advance } = stationaryDuel("bison", "orca", range);
      const z = v.obstacles[0].maxZ + gap;
      assert.ok(field.launch(v, start, { ...start, z }, north));
      advance(0.5);
      assert.equal(log.hulls.length, 1);
      const [, , , , direct] = log.hulls[0];
      assert.equal(!!direct, !gap, "range " + range);
    }
  }
});

test("Orca needs four HE or three frontal AP hits; a flank saves a shell and a rear combo beats a frontal one", () => {
  const shot = (yaw, ap, special = false) => {
    const { g, log, field, advance, v } = stationaryDuel(
      "orca",
      "orca",
      60,
      yaw,
    );
    v.power.ap = ap;
    assert.ok(field.launch(v, start, { ...start, z: -60 }, north, special));
    advance(special ? 2.3 : 0.2);
    assert.equal(log.hulls.length, special ? 4 : 1);
    return log.hulls.reduce((sum, args) => sum + hullLoss(g, ...args), 0);
  };
  const hp = FLEET.orca.health;
  const he = shot(Math.PI, false),
    ap = shot(Math.PI, true),
    side = shot(Math.PI / 2, true),
    rear = shot(0, true),
    skill = shot(Math.PI, false, true);
  assert.deepEqual(
    [he, ap, side, rear].map((d) => Math.ceil(hp / d)),
    [4, 3, 2, 2],
  );
  assert.ok(skill + ap < hp && skill + rear >= hp);
});

test("one full charge lets the chain gun and pilot break light transports, not tanks; the heavy seat can", () => {
  const burst = (id, target, seat = 0) => {
    const { g, log, field, advance, v } = stationaryDuel(id, target);
    v.crewSeat = seat;
    for (let i = 0; !v.power.locked && i < 20; i++) {
      assert.ok(field.launch(v, start, { ...start, z: -60 }, north));
      advance(actionsOf(v).interval + 0.01);
    }
    assert.ok(v.power.locked);
    return log.hulls.reduce((sum, args) => sum + hullLoss(g, ...args), 0);
  };
  for (const id of ["squall", "kite"]) {
    assert.ok(burst(id, "atlas") >= FLEET.atlas.health);
    assert.ok(burst(id, "orca") < FLEET.orca.health);
  }
  assert.ok(burst("kite", "orca", 1) >= FLEET.orca.health);
});

test("Orca HE still clears exposed infantry at six metres but leaves an escape band", () => {
  const v = vehicle("orca");
  const { g, log, field, advance } = arena(v);
  const close = soldier(6, -40),
    edge = soldier(8, -40);
  g.bots.push(close, edge);
  assert.ok(field.launch(v, start, { x: 0, y: 1.1, z: -40 }, north));
  advance(0.2);
  const loss = new Map(log.units);
  assert.ok(loss.get(close) > 100);
  assert.ok(loss.get(edge) > 0 && loss.get(edge) < 100);
});

test("AP does not snap to a departing target; a crossing unit can intercept a shell", () => {
  for (const ap of [true, false]) {
    const v = vehicle("orca");
    const { g, log, field, advance } = arena(v);
    v.power.ap = ap;
    const far = soldier(0, -80),
      near = soldier(6, -58);
    g.bots.push(near, far);
    const launch = () =>
      field.launch(v, start, { x: 0, y: 1.21, z: -80 }, north);
    assert.ok(launch());
    advance(0.025);
    far.x = 4;
    advance(0.2);
    assert.equal(log.units.length, ap ? 0 : 1);
    if (!ap) assert.equal(log.units[0][0], far);
    advance(2);
    assert.ok(launch());
    advance(0.036);
    near.x = 0;
    advance(0.11);
    assert.equal(log.units.at(-1)[0], near);
    assert.equal(field.shells.length, 0);
    advance(2);
    assert.ok(launch());
    field.reset();
    assert.equal(field.shells.length, 0);
  }
});
test("a barrier closing during flight intercepts both rounds and shields the unit behind it", () => {
  for (const ap of [false, true]) {
    const v = vehicle("bison");
    const walls = [],
      { g, field, advance, log } = arena(v, walls);
    v.power.ap = ap;
    g.bots.push(soldier(0, -70));
    field.launch(v, start, { x: 0, y: 1.3, z: -70 }, north);
    advance(0.04);
    walls.push(box(0, -66, 3, 3, 1));
    advance(0.19);
    assert.equal(field.shells.length, 0);
    assert.equal(log.units.length, 0);
    assert.equal(g.stats.hits, 0);
  }
});
test("Bastion's completed brace mitigates incoming energy, not collisions, and unlocks a second pulse", () => {
  const v = vehicle("bastion"),
    foe = { team: -1 };
  const { g, log, field, advance } = arena(v);
  v.brace = 0.99;
  assert.equal(hullLoss(g, v, 100, foe, "siege"), 100);
  assert.equal(pattern(v, false).length, 1);
  v.brace = 1;
  assert.equal(hullLoss(g, v, 100, foe, "siege"), 67);
  assert.equal(hullLoss(g, v, 100, null, "collision"), 100);
  g.bots.push(soldier(0, -24));
  assert.ok(field.launch(v, start, { x: 0, y: 1, z: -24 }, north));
  v.brace = 0;
  advance(0.11);
  assert.equal(log.units.length, 1);
  advance(0.15);
  assert.equal(log.units.length, 2);
  assert.deepEqual([g.stats.shots, g.stats.vehicleHits, log.hits], [1, 1, 1]);
});

test("Ringquake expands from the cast point, respects cover, and never hits an actor twice", () => {
  const v = vehicle("bastion");
  const { g, log, field, advance } = arena(v, [box(4, 0, 1, 4, 4)]);
  const a = soldier(0, -5),
    b = soldier(0, -11),
    c = soldier(0, -17);
  g.bots.push(a, b, c, soldier(10, 0), soldier(3, 0, 1), soldier(0, -19));
  assert.ok(field.launch(v, start, { x: 0, y: 0, z: -42 }, north, true));
  advance(0.05);
  assert.deepEqual(
    log.units.map(([u]) => u),
    [a],
  );
  v.z = 3;
  a.z = -14;
  advance(0.22);
  assert.deepEqual(
    log.units.map(([u]) => u),
    [a, b],
  );
  advance(0.31);
  assert.deepEqual(
    log.units.map(([u]) => u),
    [a, b, c],
  );
  assert.deepEqual(
    log.units.map(([, amount]) => amount),
    [175, 139, 113],
  );
  assert.deepEqual(
    [log.trails.length, g.stats.shots, g.stats.hits, log.hits],
    [0, 1, 1, 1],
  );
});

test("leaving a walker interrupts the remaining rings", () => {
  const v = vehicle("bastion");
  const { g, player, log, field, advance } = arena(v);
  g.bots.push(soldier(0, 5), soldier(0, 10));
  field.launch(v, start, start, north, true);
  advance(0.16);
  player.ride = null;
  advance(0.65);
  assert.equal(log.units.length, 1);
});

test("Marlin needs water and boost for twin pulses; Pincer converges in pairs with one score event", () => {
  const v = vehicle("marlin");
  const { g, log, field, advance } = arena(v);
  v.sport = true;
  assert.equal(pattern(v, false).length, 1);
  v.afloat = true;
  assert.equal(pattern(v, false).length, 2);
  v.sport = false;
  assert.equal(pattern(v, false).length, 1);
  g.bots.push(
    soldier(-9, -27),
    soldier(9, -27),
    soldier(0, -40),
    soldier(0, -40, 1),
  );
  assert.ok(field.launch(v, start, { x: 0, y: 1, z: -40 }, north, true));
  advance(0.14);
  assert.equal(log.trails.length, 2);
  assert.equal(log.units.length, 2);
  advance(0.15);
  assert.equal(log.trails.length, 4);
  advance(0.19);
  assert.equal(log.trails.length, 5);
  assert.ok(Math.abs(log.trails[4][2].x) < 0.1);
  assert.ok(log.units.some(([u]) => u === g.bots[2]));
  assert.ok(log.units.every(([u]) => u.team === -1));
  assert.deepEqual([g.stats.shots, g.stats.vehicleHits, log.hits], [1, 1, 1]);
});

test("Pincer crosses water at the surface and leaves the shared aim point alone", () => {
  const v = Object.assign(vehicle("marlin"), {
    afloat: true,
    y: WATER,
    x: -134,
    z: 99,
  });
  const { log, field, advance } = arena(v);
  const origin = { x: v.x, y: WATER + 1.52, z: v.z };
  const aim = { x: v.x, y: -3.75, z: 61 };
  assert.ok(field.launch(v, origin, aim, north, true));
  advance(0.7);
  assert.equal(log.trails.length, 5);
  assert.ok(
    log.trails.every(([, from, to]) => from === origin && to.y > WATER),
  );
  assert.equal(aim.y, -3.75);
});

test("losing a hull stops the remaining beats without erasing a pulse already in flight", () => {
  for (const lost of ["destroyed", "replaced"]) {
    const v = vehicle("orca");
    const { g, log, field, advance } = arena(v);
    g.bots.push(soldier(0, -65));
    assert.ok(field.launch(v, start, { x: 0, y: 1, z: -65 }, north, true));
    advance(0.025);
    assert.equal(log.trails.length, 1);
    assert.equal(log.units.length, 0);
    if (lost === "destroyed") v.destroyed = true;
    else v.power = freshPower();
    advance(3);
    assert.equal(log.trails.length, 1);
    assert.equal(log.units.length, 1);
    assert.equal(g.stats.vehicleHits, 1);
  }
});

test("Kite's second seat contributes independently until the player takes over; no phantom player accuracy", () => {
  const v = Object.assign(vehicle("kite"), {
    altitude: 28,
    y: 28,
    aimYaw: 0.7,
    aimPitch: -0.15,
  });
  const { g, log, advance } = arena(v);
  g.bots.push(soldier(0, -22));
  advance(0.03);
  assert.deepEqual([v.aimYaw, v.aimPitch], [0.7, -0.15]);
  assert.equal(v.power.crewAim.yaw, 0);
  assert.equal(v.power.crewAim.hit, false);
  assert.equal(log.trails[0][0].forwardSeat, true);
  advance(0.11);
  assert.equal(v.power.crewCasts, 1);
  assert.equal(log.start[0][2], true);
  assert.equal(g.stats.crewHits, 1);
  assert.equal(v.power.crewAim.hit, true);
  assert.equal(v.power.flash, 0);
  v.crewSeat = 1;
  advance(4);
  assert.equal(log.units.length, 1);
  assert.equal(v.power.crewCasts, 1);
  assert.deepEqual([g.stats.shots, g.stats.hits], [0, 0]);
  v.crewSeat = 0;
  advance(0.5);
  assert.equal(v.power.crewCasts, 2);
});

test("Nova checks the foreground, does not spend on an empty view and caps one cast at four marks", () => {
  const v = vehicle("peregrine"),
    { g, log, field, advance } = arena(v);
  const origin = { ...start, y: 24 };
  const dir = { x: 0, y: -0.32, z: -Math.sqrt(1 - 0.32 ** 2) };
  assert.equal(field.launch(v, origin, start, dir, true), false);
  v.altitude = 24;
  assert.equal(field.launch(v, origin, start, dir, true), false);
  assert.equal(v.power.charge, 1);
  g.bots.push(
    ...[-20, -10, 0, 10, 20].map((x) => soldier(x, -68)),
    soldier(0, 10),
    soldier(1, -55, 1),
  );
  assert.equal(field.paint(v, origin, dir).length, 4);
  v.obstacles.push(box(0, -25, 100, 32, 3));
  assert.equal(field.paint(v, origin, dir).length, 0);
  v.obstacles.pop();
  assert.equal(field.launch(v, origin, start, dir, true), true);
  advance(1);
  assert.equal(log.trails.length, 4);
  assert.equal(log.units.length, 4);
  assert.equal(g.stats.vehicleHits, 1);
  assert.equal(g.stats.shots, 1);
});

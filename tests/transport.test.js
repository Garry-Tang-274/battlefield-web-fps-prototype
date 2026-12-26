import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  createNav,
  distance,
  indexWalls,
  rng,
  surfaceHeight,
} from "../src/core.js";
import { chooseSpawn } from "../src/tactics.js";
import { MAPS } from "../src/maps.js";
import { newEscort } from "../src/escort.js";
import { assaultPoints, STRIP } from "../src/theatre.js";
import {
  FLEET,
  landable,
  drivetrain,
  stepRoad,
  availableRide,
  safeExit,
} from "../src/vehicles.js";
import {
  AIRFIELD,
  playerBase,
  positionFleet,
  embark,
  convoyStep,
  canRespawn,
} from "../src/transport.js";

function vehicle(id, team = 0) {
  return {
    id,
    team: team || 1,
    ai: !!team,
    chassis: FLEET[id],
    collider: {},
    reset() {
      Object.assign(this, drivetrain(), this.base, {
        steering: 0,
        drift: 0,
        y: surfaceHeight(this.base.x, this.base.z),
        speed: 0,
        destroyed: false,
        cruise: 0,
      });
      this.sync();
    },
    sync() {
      const c = Math.abs(Math.cos(this.yaw)),
        s = Math.abs(Math.sin(this.yaw));
      const { halfWidth: w, halfLength: l, roof } = this.chassis;
      Object.assign(
        this.collider,
        box(
          this.x,
          this.z,
          2 * (w * c + l * s),
          roof,
          2 * (w * s + l * c),
          this.y,
        ),
        {
          vehicle: this,
          disabled: !this.enabled || this.destroyed,
        },
      );
    },
  };
}

function operation(map = MAPS.breakwater, attack = 1, size = 32, walls = []) {
  const fleet = Object.keys(FLEET).map((id) => vehicle(id));
  for (const team of [1, -1])
    for (const id of ["bison", "atlas", "orca", "kite", "squall"])
      fleet.push(vehicle(id, team));
  indexWalls(walls);
  for (const v of fleet) {
    const mobile = fleet.filter((b) => b !== v).map((b) => b.collider);
    v.obstacles = indexWalls([...walls, ...mobile], walls, mobile);
  }
  const points = assaultPoints(map);
  positionFleet(fleet, size, "breakthrough", "petrel", attack, points[0]);
  return {
    mode: "breakthrough",
    teamSize: size,
    attack,
    stage: 0,
    time: 0,
    world: { map, points, fleet },
    player: { x: 0, z: 68, y: 0, dead: false },
    bots: [],
  };
}

function recruit(g, v) {
  const b = {
    team: v.team,
    lane: v.lane,
    alive: true,
    model: { group: { visible: true } },
  };
  g.bots.push(b);
  return b;
}

function run(g, seconds, deploy, step = 1 / 60, observe = () => {}) {
  for (let i = 0; i < Math.round(seconds / step); i++) {
    g.time += step;
    for (const v of g.world.fleet) {
      if (!v.ai || !v.enabled) continue;
      const { x, z, yaw } = v;
      convoyStep(g, v, step, deploy);
      assert.ok(
        Math.hypot(x - v.x, z - v.z) <= step * v.chassis.top + 0.001,
        `discontinuous position ${v.id} t=${g.time} v=${Math.hypot(x - v.x, z - v.z) / step}`,
      );
      assert.ok(Math.abs(v.yaw - yaw) < step * 2.8, "discontinuous heading");
      if (!v.chassis.combat)
        assert.ok(Math.abs(v.x - v.lane * STRIP) < 2.26, "left driving lanes");
      for (const b of v.passengers) {
        assert.ok(!b.alive && b.passenger === v);
        assert.equal(distance(b, v), 0);
      }
      observe(v);
    }
  }
}

test("crossing gunships split levels before their rotor discs meet, with no permanent high team", () => {
  for (const direction of [1, -1])
    for (const reserved of [null, 46, 60]) {
      const g = operation();
      const pair = g.world.fleet.filter((v) => v.ai && v.chassis.air);
      if (reserved)
        g.player.ride = { id: "kite", crewSeat: 1, x: 0, z: 0, y: 53 };
      for (const v of pair) {
        const side = direction * v.team;
        Object.assign(v, {
          x: 0,
          z: side * 75,
          y: reserved ?? 46,
          altitude: reserved ?? 46,
          rpm: 1,
          yaw: side > 0 ? 0 : Math.PI,
          speed: 28,
          throttle: 1,
        });
        Object.assign(v.route, {
          next: 1000,
          band: 0,
          goal: { x: 0, z: -side * 180 },
        });
        v.sync();
      }
      let passed = false;
      for (let i = 0; i < 120 * 6; i++) {
        g.time += 1 / 120;
        for (const v of pair) convoyStep(g, v, 1 / 120);
        if (distance(...pair) < 12) {
          passed = true;
          assert.ok(Math.abs(pair[0].y - pair[1].y) > 5.5);
          assert.ok((pair[0].y - pair[1].y) * direction > 0);
          if (reserved)
            assert.ok(
              pair.every((v) => (v.y - 53) * Math.sign(reserved - 53) > 6),
            );
        }
      }
      assert.ok(passed);
      assert.ok(pair.every((v) => v.route.level === 46));
    }
});

test("a flare break builds lateral speed and height before returning to the infantry", () => {
  for (const side of [-1, 1]) {
    const g = operation();
    const v = g.world.fleet.find(
      (v) => v.ai && v.id === "kite" && v.team === side,
    );
    Object.assign(v, { x: 0, z: 48, y: 46, altitude: 46, rpm: 1, yaw: 0 });
    Object.assign(v.route, { next: 1000, band: 0, goal: { x: 0, z: 0 } });
    v.sync();
    function fly(seconds) {
      for (let i = 0; i < seconds * 120; i++) {
        g.time += 1 / 120;
        convoyStep(g, v, 1 / 120);
      }
    }
    fly(2);
    assert.ok(Math.abs(v.y - 46) < 0.01 && Math.abs(v.airDrift) < 9);
    v.power = { decoys: { at: g.time } };
    fly(2);
    assert.ok(v.y > 58 && Math.abs(v.airDrift) > 13);
    fly(7);
    assert.ok(Math.abs(v.y - 46) < 0.1 && Math.abs(v.airDrift) < 9);
  }
});

test("both armoured lanes clear the hangar and the two active patrols on either approach to A", () => {
  const dt = 1 / 60,
    keys = new Set(["KeyW"]);
  for (const map of [MAPS.breakwater, MAPS.railhead])
    for (const attack of [1, -1])
      for (const id of ["orca", "bastion"]) {
        const flank = map === MAPS.railhead ? -1 : 1;
        const walls = [
          box(20.3 * flank, 209.75, 18.4, 6.4, 16.5),
          box(-7.8, 165, 0.4, 7.9, 0.4),
        ];
        const g = operation(map, attack, 32, walls);
        const v = g.world.fleet.find((v) => v.id === id && !v.ai);
        const patrols = g.world.fleet.filter((v) => v.id === "orca" && v.ai);
        Object.assign(g.player, { vehicle: true, ride: v });
        v.aimYaw = v.yaw;
        const start = v.z;
        for (let i = 0; i < 9 / dt; i++) {
          g.time += dt;
          const { wall } = stepRoad(v, keys, dt, "pavement", 0, g.time);
          assert.ok(!wall, map.id + " / " + id + " blocked at " + v.z);
          v.sync();
          for (const j of patrols) convoyStep(g, j, dt, () => assert.fail());
        }
        assert.ok((start - v.z) * attack > (id === "orca" ? 99 : 76));
        assert.ok(
          patrols.every(
            (j) => Math.sign(j.x) === flank && distance(j, j.route.goal) < 41,
          ),
        );
      }
});

test("fourteen player bays face the active line; all four aircraft have clean approaches", () => {
  for (const attack of [1, -1]) {
    const g = operation(MAPS.railhead, attack);
    const base = playerBase(g);
    assert.deepEqual(base, { x: 0, z: 248 * attack });
    assert.equal(g.world.fleet.filter((v) => v.enabled).length, 24);
    for (const v of g.world.fleet.filter((v) => !v.ai)) {
      if (!v.chassis.combat)
        assert.equal(v.z, v.chassis.jet ? 265 * attack : base.z);
      assert.ok(Math.cos(v.yaw) * attack > 0.999);
      if (v.chassis.air) assert.ok(landable(v), v.id);
      for (const u of g.world.fleet)
        if (u !== v)
          assert.ok(
            Math.abs(v.x - u.x) > v.chassis.halfWidth + u.chassis.halfWidth ||
              Math.abs(v.z - u.z) > v.chassis.halfLength + u.chassis.halfLength,
          );
    }
    assert.equal(playerBase({ ...g, mode: "skirmish" }), AIRFIELD);
    assert.equal(playerBase({ ...g, teamSize: 6 }), AIRFIELD);
  }
});

test("both roads deliver real reinforcements to each successive line on either map and side", () => {
  for (const map of Object.values(MAPS))
    for (const attack of [1, -1]) {
      const g = operation(map, attack, attack > 0 ? 32 : 16);
      const seats = g.teamSize === 32 ? 4 : 2;
      const trucks = g.world.fleet.filter((v) => v.ai && !v.chassis.combat);
      const seen = new Set();
      const deploy = (b, initial, v) => {
        assert.equal(initial, false);
        assert.equal(b.passenger, null);
        assert.ok(distance(b, v) < 0.05);
        const q = g.world.points.find(
          (q) => q.band === g.stage && q.x * v.lane > 100,
        );
        assert.ok(Math.abs(q.z - v.z) < 18);
        assert.equal(Math.sign(v.z - q.z), v.team * attack);
        assert.ok(!seen.has(b));
        seen.add(b);
      };
      for (let stage = 0; stage < 3; stage++) {
        g.stage = stage;
        const manifest = new Map();
        const board = (v) => {
          if (!manifest.has(v) && !v.inbound && v.wait > 0) {
            const squad = Array.from({ length: seats }, () => recruit(g, v));
            for (const b of squad) assert.ok(embark(g, b));
            assert.ok(!embark(g, { team: v.team, lane: v.lane }));
            manifest.set(v, squad);
          }
        };
        run(g, 62, deploy, 1 / 30, board);
        for (const v of trucks)
          assert.ok(
            manifest.get(v)?.every((b) => seen.has(b)),
            [map.id, attack, stage, v.id, v.team, v.z].join("/"),
          );
      }
    }
});

test("a line change while driving retasks live crews and never teleports their passengers", () => {
  const g = operation(MAPS.breakwater, -1, 16);
  const delivered = [];
  for (const v of g.world.fleet.filter((v) => v.ai && !v.chassis.combat)) {
    const b = recruit(g, v);
    assert.ok(embark(g, b));
    assert.ok(!embark(g, b));
  }
  run(g, 4, () => assert.fail("premature stop"));
  g.stage = 1;
  run(g, 37, (b, initial, v) => {
    assert.ok(v.z < -50);
    assert.equal(distance(b, v), 0);
    delivered.push(b);
  });
  assert.equal(delivered.length, 4);
  assert.equal(new Set(delivered).size, 4);
});

test("traffic waits for pedestrians and uses the other lane for a stationary obstruction", () => {
  const g = operation();
  const v = g.world.fleet.find((v) => v.ai && v.team === 1 && v.lane === 1);
  g.player.x = v.x;
  g.player.z = v.z - 47;
  const b = recruit(g, v);
  assert.ok(embark(g, b));
  const delivered = [];
  let passed = false,
    braked = false;
  run(
    g,
    34,
    (unit, initial, where) => delivered.push([unit, where.z]),
    1 / 60,
    (u) => {
      if (v !== u) return;
      assert.ok(distance(g.player, v) > 3.1, "pedestrian overlap");
      if (v.z > g.player.z + 9 && v.z < g.player.z + 20 && !v.speed)
        braked = true;
      if (Math.abs(v.z - g.player.z) < 1 && Math.abs(v.x - g.player.x) > 4)
        passed = true;
    },
  );
  assert.ok(braked && passed);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0][0], b);
  assert.ok(Math.abs(delivered[0][1] - 84) < 0.06);
});

test("a road closure never becomes a remote boarding or drop point", () => {
  const wall = box(-STRIP, 138, 12, 4, 5);
  const g = operation(MAPS.breakwater, 1, 32, [wall]);
  const v = g.world.fleet.find((v) => v.ai && v.lane === -1 && v.team === 1);
  const b = recruit(g, v);
  assert.ok(embark(g, b));
  const dropped = [];
  run(
    g,
    36,
    (unit, initial, where) => {
      assert.equal(unit, b);
      assert.equal(distance(unit, where), 0);
      assert.ok(where.z > wall.maxZ + 3);
      dropped.push(unit);
    },
    1 / 60,
    (u) => {
      if (u === v && distance(v, v.base) > 1) {
        assert.ok(!embark(g, { team: v.team, lane: v.lane }));
      }
    },
  );
  assert.deepEqual(dropped, [b]);
});

test("changing modes and respawning a destroyed carrier both reset route state", () => {
  const g = operation();
  const v = g.world.fleet.find((v) => v.ai);
  const b = recruit(g, v);
  assert.ok(embark(g, b));
  run(g, 3, () => assert.fail());
  v.destroyed = true;
  g.stage = 2;
  convoyStep(g, v, 1 / 60, () => assert.fail());
  assert.ok(!b.passenger && b.respawn > 0 && b.revived);
  v.reset();
  assert.ok(v.z < 0 && v.wait > 0 && !v.inbound);
  const replacement = recruit(g, v);
  assert.ok(embark(g, replacement));
  positionFleet(g.world.fleet, 6, "breakthrough", "osprey", -1);
  assert.equal(replacement.passenger, null);
  assert.equal(g.world.fleet.filter((u) => u.enabled).length, 3);
  assert.ok(g.world.fleet.every((u) => !u.ai || !u.enabled));
  positionFleet(g.world.fleet, 16, "conquest", "scout", -1);
  assert.equal(v.z, v.team * 177);
  assert.equal(v.passengers.length, 0);
});

test("return lane obstructions prompt a single retreat, even if entered mid-turn", () => {
  for (const late of [false, true]) {
    const g = operation();
    const v = g.world.fleet.find((v) => v.ai && v.team === 1 && v.lane === 1);
    let backedUp = false,
      arrivals = 0,
      previous = false;
    const block = () => Object.assign(g.player, { x: v.base.x - 4.5, z: 84 });
    if (!late) block();
    run(
      g,
      103,
      () => assert.fail(),
      1 / 30,
      (u) => {
        if (u !== v) return;
        if (late && u.route.curve?.t > 0.1) block();
        if (u.speed < 0 && u.z > 89) backedUp = true;
        if (distance(u, g.player) < 6) {
          const dx = u.x - g.player.x,
            dz = u.z - g.player.z;
          const c = Math.cos(u.yaw),
            s = Math.sin(u.yaw);
          assert.ok(
            Math.abs(dx * c - dz * s) >= u.chassis.halfWidth + 0.5 ||
              Math.abs(dx * s + dz * c) >= u.chassis.halfLength + 0.5,
            "vehicle hit pedestrian",
          );
        }
        const pickup = !u.inbound && u.wait > 0;
        if (pickup && !previous && g.time > 2) arrivals++;
        previous = pickup;
      },
    );
    assert.ok(backedUp);
    assert.ok(arrivals >= 2, "turning loop prevented further pickups");
  }
});

test("an occupied boarding bay is skipped, then reused only when clear", () => {
  const g = operation();
  const v = g.world.fleet.find((v) => v.ai && v.team === 1 && v.lane === 1);
  run(g, 9, () => assert.fail());
  Object.assign(g.player, { x: v.base.x, z: v.base.z });
  const b = recruit(g, v);
  let skipped = false;
  run(
    g,
    39,
    () => assert.fail(),
    1 / 30,
    (u) => {
      if (u !== v) return;
      if (g.time > 35 && u.z < 163 && !u.inbound) skipped = true;
      assert.ok(!embark(g, b));
    },
  );
  assert.ok(skipped);
  g.player.x = 0;
  let resumed = false;
  run(
    g,
    28,
    () => assert.fail(),
    1 / 30,
    (u) => {
      if (u === v && !resumed && embark(g, b)) {
        assert.ok(distance(v, v.base) < 0.1);
        resumed = true;
      }
    },
  );
  assert.ok(resumed);
});

test("armoured crews move between lines while keeping all transport slots free", () => {
  const g = operation(MAPS.breakwater);
  const units = g.world.fleet.filter((v) => v.ai && v.chassis.combat);
  g.player.x = 26;
  assert.equal(units.length, 6);
  for (let stage = 0; stage < 3; stage++) {
    g.stage = stage;
    const arrived = new Set();
    run(
      g,
      57,
      () => assert.fail(),
      1 / 30,
      (v) => {
        if (!v.chassis.combat) return;
        assert.ok(!v.passengers.length);
        if (v.chassis.artillery) {
          assert.equal(distance(v, v.base), 0);
          return;
        }
        assert.equal(v.route.goal.band, stage);
        if (
          distance(v, v.route.goal) < 70 &&
          (!v.chassis.air || v.altitude > 30)
        )
          arrived.add(v);
      },
    );
    assert.equal(arrived.size, 4);
  }
});

test("armoured bays respect people and parked vehicles, but can reopen after a line change", () => {
  const g = operation();
  const v = g.world.fleet.find((v) => v.ai && v.team === 1 && v.id === "orca");
  const blocker = g.world.fleet.find((v) => !v.ai && v.id === "bison");
  v.destroyed = true;
  v.sync();
  const { x, z } = v.base;
  Object.assign(g.player, { x, z });
  assert.ok(!canRespawn(g, v));
  g.player.x += 14;
  Object.assign(blocker, { x, z });
  blocker.sync();
  assert.ok(!canRespawn(g, v));
  g.stage = 1;
  convoyStep(g, v, 1 / 60, () => assert.fail());
  assert.ok(canRespawn(g, v));
  assert.ok(Math.abs(v.z - v.base.z) > 55);
  v.reset();
  assert.equal(distance(v, v.base), 0);
  assert.ok(!embark(g, { team: v.team, lane: v.lane }));
});

test("the large training area has one stationary armour target; switching modes clears it", () => {
  const g = operation();
  const fleet = g.world.fleet;
  g.mode = "training";
  positionFleet(fleet, 32, g.mode, "orca");
  const targets = fleet.filter((v) => v.enabled && v.ai);
  assert.equal(targets.length, 1);
  const [target] = targets;
  assert.ok(target.dummy && target.team === -1 && target.id === "orca");
  run(g, 4, () => assert.fail());
  assert.equal(distance(target, target.base), 0);
  for (const id of ["orca", "kite", "bastion", "marlin", "squall"]) {
    positionFleet(fleet, 6, "training", id);
    assert.ok(!fleet.some((v) => v.dummy));
    const active = fleet.filter((v) => v.enabled);
    assert.equal(active.length, 3);
    const v = active.find((v) => v.id === id);
    const exit = safeExit(
      v,
      active.map((j) => j.collider),
    );
    assert.ok(exit);
    assert.equal(availableRide({ ...g, player: { ...exit, y: 0 } }), v);
  }
});

test("moving escort lanes retask approaching shuttles without reversing during the final stop", () => {
  const g = operation();
  g.mode = "escort";
  g.escort = newEscort(32);
  const { fleet } = g.world;
  positionFleet(fleet, g.teamSize, g.mode, "marlin");
  const west = g.escort.lanes[0],
    east = g.escort.lanes[2];
  west.z = 30;
  east.locked = 1;
  const trucks = fleet.filter((v) => v.ai && !v.chassis.combat);
  const lead = trucks.find((v) => v.team === 1 && v.lane === -1);
  for (const v of trucks) assert.ok(embark(g, recruit(g, v)));
  const delivered = new Map();
  const deploy = (b, initial, v) => {
    assert.ok(!initial && b.passenger === null && distance(b, v) < 0.01);
    assert.ok(!delivered.has(v));
    delivered.set(v, v.z);
  };
  run(g, 4, deploy);
  west.z = 18;
  let frozen;
  run(g, 22, deploy, 1 / 60, (v) => {
    if (v !== lead || delivered.has(v) || v.route.stop == null) return;
    frozen ??= v.route.stop;
    assert.equal(v.route.stop, frozen);
    west.z = Math.sin(g.time * 3) * 4 + 19;
  });
  assert.equal(frozen, 40, "the approach followed the new drone position");
  assert.equal(delivered.size, 4);
  assert.ok(Math.abs(delivered.get(lead) - frozen) < 0.05);
  for (const v of trucks.filter((v) => v.lane === 1))
    assert.ok(Math.abs(delivered.get(v) - 56 * v.team) < 0.05);
  run(g, 28, deploy);
  assert.ok(trucks.every((v) => !v.passengers.length));
});

test("the full salvage roster includes both fleets and the two player-only rigs", () => {
  const g = operation();
  g.mode = "salvage";
  const { fleet } = g.world;
  positionFleet(fleet, 16, g.mode, "bastion");
  assert.equal(fleet.filter((v) => v.enabled).length, 22);
  assert.equal(fleet.filter((v) => v.ai && v.enabled).length, 8);
  for (const id of ["bastion", "marlin"]) {
    const rides = fleet.filter((v) => v.id === id);
    assert.equal(rides.length, 1);
    assert.ok(rides[0].enabled && !rides[0].ai && canRespawn(g, rides[0]));
  }
  const j = fleet.find((v) => v.id === "bastion");
  const { x, z } = j.base;
  j.obstacles = [box(x + 2.27, z, 0.17, 3, 0.17)];
  assert.equal(
    canRespawn(g, j),
    false,
    "the parked diagonal corner is not clear",
  );
  j.base.yaw = 0;
  assert.equal(canRespawn(g, j), true);
});

test("Railhead prefers pedestrian spawns outside the busy patrol lane without redirecting requested posts", () => {
  const g = operation(MAPS.railhead);
  g.mode = "escort";
  g.escort = newEscort(32);
  const { fleet } = g.world;
  positionFleet(fleet, 32, g.mode, "foot");
  g.world.obstacles = fleet.map((v) => v.collider);
  g.player.dead = true;
  const nav = createNav([], 100, 2);
  for (let i = 1; i < 30; i++) {
    const spot = chooseSpawn(g, nav, 1, 0, true, null, rng(i));
    assert.ok(spot && (Math.abs(spot.x) >= 5 || spot.z >= 61 || spot.z < 39));
  }
  const requested = { x: 0, z: 49, ai: true };
  const expected = chooseSpawn(g, nav, 1, 0, false, requested, rng(51));
  const orca = fleet.find((v) => v.ai && v.team === 1 && v.id === "orca");
  orca.ai = false;
  assert.deepEqual(
    chooseSpawn(g, nav, 1, 0, false, requested, rng(51)),
    expected,
  );
});

test("patrols pass stationary pedestrians without cutting through a post or clipping a corner", () => {
  for (const [map, x, z] of [
    [MAPS.railhead, 2, 48],
    [MAPS.railhead, 4, 54],
    [MAPS.railhead, -2, 48],
    [MAPS.railhead, 0, 48],
    [MAPS.breakwater, 2, 48],
    [MAPS.breakwater, -2, 48],
    [MAPS.breakwater, 0, 48],
  ]) {
    // Railhead's short loop has a blind turn. The harbour has two crates
    // on one side of its longer loop and a narrow lamp post on the other.
    const walls =
      map === MAPS.railhead
        ? [
            box(5.5, 48, 0.86, 1.15, 5),
            box(-9.5, 57, 5, 1.15, 0.86),
            box(-7.69, 43, 0.47, 6, 0.52),
            box(-10, 51.6, 2.6, 3, 0.96),
            box(-10, 32, 3, 3, 13.24),
            box(-5, 35, 1.53, 2, 1.53),
            box(-3.46, 35.16, 1.37, 2, 1.37),
          ]
        : [
            box(-9, 49, 0.86, 1.15, 5),
            box(-8, 59, 0.86, 1.15, 4),
            box(-6.73, 43, 0.4, 6, 0.4),
            box(3.47, 42, 1.44, 2, 1.44),
            box(4.99, 42.36, 1.4, 2, 1.4),
          ];
    const g = operation(map, 1, 32, walls);
    g.mode = "escort";
    g.escort = newEscort(32);
    const { fleet } = g.world;
    positionFleet(fleet, 32, g.mode, "foot");
    Object.assign(g.player, { x, z });
    const lead = fleet.find((v) => v.ai && v.team === 1 && v.id === "orca");
    let nearest = distance(lead, g.player),
      reached = false,
      moved = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 25 / dt; i++) {
      g.time += dt;
      const before = { x: lead.x, z: lead.z };
      convoyStep(g, lead, dt, () => assert.fail());
      const travel = distance(lead, before);
      assert.ok(travel <= lead.chassis.top * dt + 0.001);
      moved += travel;
      nearest = Math.min(nearest, distance(lead, g.player));
      if (lead.z < (map === MAPS.railhead ? 42.1 : 17.1)) reached = true;
    }
    assert.ok(
      reached && moved > 17,
      [map.id, x, z, lead.x, lead.z, moved].join("/"),
    );
    assert.ok(nearest >= Math.min(4.65, Math.hypot(x, z - 56)) - 0.001);
  }
});

test("a blocked central patrol holds in the lane, then resumes when the pedestrian leaves", () => {
  const g = operation(MAPS.railhead, 1, 32, [
    box(-3, 48, 1, 2, 22),
    box(3, 48, 1, 2, 22),
  ]);
  g.mode = "salvage";
  g.salvage = {};
  const { fleet } = g.world;
  positionFleet(fleet, 32, g.mode, "foot");
  Object.assign(g.player, { x: 0, z: 48 });
  const v = fleet.find((v) => v.ai && v.team === 1 && v.id === "orca");
  let cleared = false;
  for (let i = 0; i < 20 * 60; i++) {
    if (i === 12 * 60) g.player.x = 10;
    g.time += 1 / 60;
    convoyStep(g, v, 1 / 60);
    if (i < 12 * 60) {
      assert.ok(distance(v, g.player) >= 4.65);
      assert.ok(Math.abs(v.x) < 0.01);
      if (i > 6 * 60) assert.equal(v.speed, 0);
    } else if (v.z < 42.1) cleared = true;
  }
  assert.ok(cleared);
});

test("the jet belongs to the player on full fields only and never replaces a compact bay", () => {
  const g = operation();
  const fleet = g.world.fleet;
  const jets = fleet.filter((v) => v.chassis.jet);
  assert.equal(jets.length, 1);
  const [jet] = jets;
  for (const size of [6, 16, 32]) {
    for (const mode of [
      "breakthrough",
      "conquest",
      "skirmish",
      "signal",
      "training",
      "challenge",
    ]) {
      positionFleet(fleet, size, mode, "peregrine", -1);
      assert.equal(jet.enabled, size > 6 && mode !== "challenge");
      if (size === 6) assert.equal(fleet.filter((v) => v.enabled).length, 3);
      if (!jet.enabled) continue;
      assert.ok(!jet.ai && landable(jet));
      assert.equal(jet.z, mode === "breakthrough" ? -265 : 265);
      const exit = safeExit(
        jet,
        fleet.map((v) => v.collider),
      );
      assert.ok(exit);
      assert.equal(
        availableRide({ ...g, mode, player: { ...exit, y: 0 } }),
        jet,
      );
    }
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { box, distance, indexWalls, surfaceHeight } from "../src/core.js";
import { MAPS } from "../src/maps.js";
import { assaultPoints, STRIP } from "../src/theatre.js";
import {
  FLEET,
  landable,
  drivetrain,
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
    for (const id of ["bison", "atlas", "orca", "kite"])
      fleet.push(vehicle(id, team));
  indexWalls(walls);
  for (const v of fleet) {
    const mobile = fleet.filter((b) => b !== v).map((b) => b.collider);
    v.obstacles = indexWalls([...walls, ...mobile], walls, mobile);
  }
  positionFleet(fleet, size, "breakthrough", "petrel", attack);
  return {
    mode: "breakthrough",
    teamSize: size,
    attack,
    stage: 0,
    time: 0,
    world: { map, points: assaultPoints(map), fleet },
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

test("eleven player bays face the active line; all four aircraft have clean approaches", () => {
  for (const attack of [1, -1]) {
    const g = operation(MAPS.railhead, attack);
    const base = playerBase(g);
    assert.deepEqual(base, { x: 0, z: 248 * attack });
    assert.equal(g.world.fleet.filter((v) => v.enabled).length, 19);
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
  assert.equal(units.length, 4);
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
  for (const id of ["orca", "kite"]) {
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

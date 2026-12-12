import assert from "node:assert/strict";
import test from "node:test";
import { createNav, indexWalls, surfaceHeight } from "../src/core.js";
import { MAPS } from "../src/maps.js";
import {
  newRound,
  setupPoints,
  tickRound,
  activePoint,
  casualty,
} from "../src/modes.js";
import { motionState, moveFoot, stance } from "../src/movement.js";
import { canRevive } from "../src/rescue.js";
import {
  channelBlocks,
  fieldLimit,
  flooded,
  highway,
  largePoints,
  SIZES,
  CROSSINGS,
  WATER,
} from "../src/theatre.js";
import {
  convoyStep,
  embark,
  mobilePost,
  positionFleet,
  supportStep,
} from "../src/transport.js";
import { FLEET } from "../src/vehicles.js";

function operation(mode = "conquest", size = 32, map = MAPS.breakwater) {
  const vehicle = (id, team = 0) => ({
    id,
    team,
    ai: !!team,
    chassis: FLEET[id],
    obstacles: [],
    sync() {},
    reset() {
      Object.assign(this, this.base, { y: 0, speed: 0, destroyed: false });
    },
  });
  const fleet = Object.keys(FLEET).map((id) => vehicle(id));
  for (const side of [-1, 1])
    for (const id of ["bison", "atlas"]) fleet.push(vehicle(id, side));
  positionFleet(fleet, size, mode, "scout");
  const points =
    size === 6 ? map.points.map((q) => ({ ...q })) : largePoints(map);
  const g = {
    ...newRound(mode, 1, size),
    time: 18,
    world: { points, fleet },
    bots: [],
    player: { x: 0, y: 0, z: 68, health: 65, lastDamage: 0 },
  };
  setupPoints(g, points);
  return g;
}

test("compact and full theatres preserve the central objective and have dry, separate flags", () => {
  assert.deepEqual(SIZES.map(fieldLimit), [83, 320, 320]);
  for (const map of Object.values(MAPS)) {
    const {
      world: { points },
      tickets,
    } = operation("conquest", 32, map);
    assert.deepEqual(
      points.map((q) => q.id),
      [..."ABCDEFG"],
    );
    assert.deepEqual(
      points.map((q) => q.owner),
      [1, 1, 0, 0, 0, -1, -1],
    );
    assert.equal(points[3].name, map.points[1].name);
    assert.equal(new Set(points.map((q) => [q.x, q.z].join())).size, 7);
    assert.ok(
      points.every(
        (q) =>
          !flooded(q.x, q.z) && Math.max(Math.abs(q.x), Math.abs(q.z)) < 300,
      ),
    );
    assert.deepEqual(tickets, { blue: 620, red: 620 });
    assert.equal(operation("conquest", 6, map).world.points.length, 3);
    assert.equal(operation("conquest", 16, map).tickets.red, 400);
  }
});

test("all six crossings carry a continuous road; AI goes around the water to both flanks", () => {
  const nav = createNav(indexWalls(channelBlocks()), 300, 2);
  for (const side of [-1, 1]) {
    for (const z of CROSSINGS)
      for (let x = 99; x < 171; x++) {
        assert.ok(highway(side * x, z));
        assert.equal(surfaceHeight(side * x, z), 0);
      }
    assert.ok(flooded(side * 134, 92));
    const route = nav.path({ x: side * 80, z: 92 }, { x: side * 212, z: 92 });
    assert.ok(route.some((p) => Math.abs(p.x) === 134));
    assert.ok(route.every((p) => !flooded(p.x, p.z)));
  }
});

test("swimmers keep their head above the water, ignore prone and climb back onto the bank", () => {
  const p = {
    x: 134,
    z: 92,
    y: surfaceHeight(134, 92),
    limit: 320,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: -Math.PI / 2,
    eye: 1.7,
    stamina: 100,
    staminaDelay: 0,
    ads: 0,
    sprint: 0,
    grounded: true,
    gait: 0,
    ...motionState(),
  };
  const input = { keys: new Set(["KeyW"]), jumpBuffer: 0.1, toggleProne: true };
  const step = () =>
    moveFoot(
      p,
      input,
      1 / 60,
      1,
      [],
      flooded(p.x, p.z) ? "water" : "grass",
      0,
      () => {},
    );
  step();
  assert.equal(stance(p), "swim");
  assert.ok(!p.prone && p.y + p.eye > WATER && p.vy === 0);
  for (let i = 0; i < 760; i++) step();
  assert.ok(p.x > 170 && !p.swimming && p.y === 0);
});

test("seven sectors must be won in order; the match ends only on G", () => {
  const g = operation("breakthrough");
  for (const [i, q] of g.world.points.entries()) {
    assert.deepEqual(
      g.world.points.filter((r) => activePoint(g, r)),
      [q],
    );
    Object.assign(g.player, { x: q.x, z: q.z });
    const time = g.remaining,
      result = tickRound(g, 11);
    if (i < 6) {
      assert.equal(result.type, "advance");
      assert.equal(g.remaining, time - 11 + 90);
    } else assert.equal(result.winner, 1);
  }
  assert.equal(g.stats.captures, 7);
});

test("more flags drain tickets; skirmish uses the selected roster target", () => {
  const g = operation();
  g.world.points[4].owner = 1;
  g.world.points[4].progress = 1;
  g.tickets.red = 0.25;
  assert.equal(tickRound(g, 1).winner, 1);
  for (const [size, goal] of [
    [6, 36],
    [16, 88],
    [32, 144],
  ]) {
    const match = operation("skirmish", size);
    match.tickets.blue = goal - 1;
    assert.equal(tickRound(match, 0.1), null);
    casualty(match, -1);
    assert.equal(tickRound(match, 0.1).winner, 1);
  }
});

test("eight player bays plus four transports on full conquest; compact substitutes the selected chassis", () => {
  const { fleet } = operation().world;
  const available = () => fleet.filter((v) => v.enabled);
  assert.equal(available().length, 12);
  assert.equal(new Set(available().map((v) => [v.x, v.z].join())).size, 12);
  positionFleet(fleet, 16, "training", "ray");
  assert.equal(available().length, 8);
  for (const selected of Object.keys(FLEET)) {
    positionFleet(fleet, 6, "training", selected);
    assert.ok(available().some((v) => v.id === selected));
    assert.equal(available().length, 3);
    assert.equal(new Set(available().map((v) => [v.x, v.z].join())).size, 3);
    assert.ok(
      available().every((v) => !v.ai && v.limit === 83 && Math.abs(v.z) < 83),
    );
  }
});

function recruit(g, v) {
  const b = {
    team: v.team,
    lane: v.lane,
    model: { group: { visible: true } },
    alive: true,
  };
  g.bots.push(b);
  return b;
}

test("both columns carry roster members, unload once at the front and return to collect more", () => {
  for (const size of [16, 32])
    for (const mode of ["conquest", "skirmish"]) {
      const g = operation(mode, size),
        onboard = size === 32 ? 3 : 1;
      for (const v of g.world.fleet.filter((v) => v.ai)) {
        for (let i = 0; i < onboard; i++) assert.ok(embark(g, recruit(g, v)));
        assert.ok(!embark(g, recruit(g, v)));
        const passengers = v.passengers.slice(),
          delivered = [];
        assert.ok(
          passengers.every(
            (b) =>
              !b.alive &&
              !canRevive(b) &&
              b.passenger === v &&
              !b.model.group.visible,
          ),
        );
        const deploy = (b, initial, where) => {
          assert.equal(where, v);
          assert.equal(initial, false);
          assert.equal(b.passenger, null);
          assert.ok(
            Math.abs(where.z - v.team * (mode === "conquest" ? 31 : 23)) < 0.06,
          );
          delivered.push(b);
        };
        for (let i = 0; i < 60 * 50; i++) {
          convoyStep(g, v, 1 / 60, deploy);
          if (!v.inbound && delivered.length && v.wait > 0) break;
        }
        assert.deepEqual(delivered, passengers);
        assert.ok(Math.abs(v.z - v.base.z) < 0.06);
        assert.ok(embark(g, recruit(g, v)));
      }
    }
});

test("destroyed transport releases its passengers to respawn, never as a revive marker", () => {
  const g = operation(),
    v = g.world.fleet.find((v) => v.ai && v.team === 1),
    b = recruit(g, v);
  assert.ok(embark(g, b));
  v.destroyed = true;
  convoyStep(g, v, 0.1, () => assert.fail("deployed at wreck"));
  b.fallTime = 1;
  assert.ok(
    !canRevive(b) && b.respawn > 0 && !b.passenger && !v.passengers.length,
  );
});

test("a mobile post must leave the apron, stop, be empty and have a safe perimeter", () => {
  const g = operation(),
    v = g.world.fleet.find((v) => !v.ai && v.id === "bison");
  assert.equal(mobilePost(g), null);
  v.z -= 18;
  v.speed = 1;
  assert.equal(mobilePost(g), null);
  v.speed = 0;
  g.player.ride = v;
  assert.equal(mobilePost(g), null);
  assert.equal(mobilePost(g, true), v);
  g.player.ride = null;
  assert.equal(mobilePost(g), v);
  g.bots.push({ team: -1, alive: true, x: v.x, z: v.z + 16 });
  assert.equal(mobilePost(g), null);
  g.bots[0].alive = false;
  assert.equal(mobilePost(g), v);
  v.destroyed = true;
  assert.equal(mobilePost(g), null);
});

test("Atlas heals incrementally and re-entry does not skip the resupply cooldown", () => {
  const g = operation("training"),
    v = g.world.fleet.find((v) => !v.ai && v.id === "atlas"),
    p = g.player;
  const stock = [{ reserve: 120 }];
  Object.assign(p, {
    x: v.x + 4,
    z: v.z,
    inventory: [{ reserve: 10 }],
    resupplyAt: 0,
    grenades: 0,
  });
  v.speed = 3;
  assert.ok(!supportStep(g, 1, stock));
  assert.equal(p.health, 65);
  v.speed = 0;
  assert.ok(supportStep(g, 1, stock));
  assert.equal(p.health, 77);
  assert.equal(p.inventory[0].reserve, 120);
  p.grenades = 0;
  p.x += 10;
  g.time++;
  supportStep(g, 1, stock);
  p.x -= 10;
  assert.ok(!supportStep(g, 1, stock));
  assert.equal(p.grenades, 0);
  g.time += 11;
  assert.ok(supportStep(g, 1, stock));
  assert.equal(p.grenades, 2);
});

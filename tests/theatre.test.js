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
import {
  AID_SECONDS,
  canRevive,
  findRescues,
  tendSquad,
} from "../src/rescue.js";
import {
  billet,
  directRelief,
  formSquads,
  frontPost,
  planColumns,
  setAxis,
  commandPoint,
  crewFocus,
} from "../src/squads.js";
import {
  channelBlocks,
  fieldLimit,
  flooded,
  highway,
  largePoints,
  assaultPoints,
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
    for (const id of ["bison", "atlas", "orca", "kite", "squall"])
      fleet.push(vehicle(id, side));
  positionFleet(fleet, size, mode, "scout");
  const points =
    size === 6
      ? map.points.map((q) => ({ ...q }))
      : mode === "breakthrough"
        ? assaultPoints(map)
        : largePoints(map);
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

test("a full assault takes two of three districts for 12 uninterrupted seconds, never moving an actor", () => {
  for (const map of Object.values(MAPS)) {
    const g = operation("breakthrough", 32, map);
    assert.equal(g.remaining, 180);
    assert.deepEqual(
      g.world.points.map((q) => q.id),
      [..."ABCDEFGHI"],
    );
    assert.ok(
      g.world.points.every((q) => !flooded(q.x, q.z) && q.radius >= 16),
    );
    for (let i = 0; i < 3; i++) {
      const flags = g.world.points.filter((q) => activePoint(g, q));
      assert.deepEqual(
        flags.map((q) => q.id),
        [...["ABC", "DEF", "GHI"][i]],
      );
      const [, q, r] = flags;
      Object.assign(g.player, {
        x: q.x,
        z: q.z,
        health: 61,
        vehicle: true,
        ride: { health: 288 },
      });
      tickRound(g, 16);
      assert.equal(g.front.held, 1);
      tickRound(g, 13);
      assert.equal(g.front.hold, 0);
      g.bots = [{ team: 1, x: r.x, z: r.z, alive: true, health: 51 }];
      tickRound(g, 16);
      assert.equal(g.front.held, 2);
      const before = structuredClone([g.player, g.bots]);
      assert.equal(tickRound(g, 11.95), null);
      const time = g.remaining,
        result = tickRound(g, 0.05);
      assert.deepEqual([g.player, g.bots], before);
      assert.equal(g.stage, i + 1);
      if (i < 2) {
        assert.equal(result.type, "advance");
        assert.equal(g.remaining, time - 0.05 + 90);
      } else assert.equal(result.winner, 1);
    }
    assert.equal(g.stats.captures, 3);
  }
});

test("neutralising a second district cancels the hold, even after eleven seconds", () => {
  const g = operation("breakthrough");
  const [a, b] = g.world.points;
  for (const q of [a, b]) q.owner = q.progress = 1;
  tickRound(g, 0.1);
  tickRound(g, 11);
  assert.equal(g.front.hold, 11);
  b.progress = 0.02;
  g.bots = [{ team: -1, alive: true, x: b.x, z: b.z }];
  tickRound(g, 0.3);
  assert.equal(b.owner, 0);
  assert.equal(g.front.hold, 0);
  g.bots[0].team = 1;
  tickRound(g, 8);
  assert.equal(g.front.held, 2);
  assert.equal(tickRound(g, 11.99), null);
  assert.equal(tickRound(g, 0.01).type, "advance");
  assert.equal(g.stage, 1);
});

test("a quiet flag cannot force overtime; a live push gets a four-second grace period and a sixty-second ceiling", () => {
  for (const attack of [1, -1]) {
    const timed = () => {
      const g = operation("breakthrough", 16);
      g.attack = attack;
      g.player.dead = true;
      setupPoints(g, g.world.points);
      g.world.points[0].owner = g.world.points[0].progress = attack;
      g.remaining = 0.1;
      return g;
    };
    assert.equal(tickRound(timed(), 0.1).winner, -attack);
    for (const abandon of [true, false]) {
      const g = timed(),
        q = g.world.points[1];
      g.bots = [attack, -attack].map((team) => ({
        team,
        x: q.x,
        z: q.z,
        alive: true,
      }));
      assert.equal(tickRound(g, 0.1).type, "overtime");
      assert.equal(g.grace, 4);
      if (abandon) g.bots[0].alive = false;
      assert.equal(tickRound(g, abandon ? 3.95 : 59.95), null);
      assert.equal(tickRound(g, 0.06).winner, -attack);
    }
    const saved = timed(),
      b = saved.world.points[1];
    b.owner = b.progress = attack;
    assert.equal(tickRound(saved, 0.1).type, "overtime");
    assert.equal(tickRound(saved, 12).type, "advance");
    assert.deepEqual(
      [saved.overtime, saved.grace, saved.front.extra, saved.remaining],
      [false, 0, 0, 90],
    );
  }
});

function platoons(size = 32, mode = "breakthrough") {
  const g = operation(mode, size);
  for (const team of [1, -1]) {
    for (let role = 0; role < size - (team === 1 ? 1 : 0); role++) {
      g.bots.push({
        id: g.bots.length,
        team,
        role,
        alive: true,
        x: 0,
        y: 0,
        z: 0,
        respawn: 0,
      });
    }
  }
  formSquads(g, () => 0.25);
  for (const b of g.bots) Object.assign(b, billet(g, b, true));
  return g;
}

test("field orders transfer one squad between routes without moving soldiers, draining a lane, or bypassing the cooldown", () => {
  for (const size of [16, 32])
    for (const mode of ["conquest", "breakthrough"]) {
      const g = platoons(size, mode);
      const positions = () =>
        g.bots.map(({ x, z, alive, respawn }) => [x, z, alive, respawn]);
      const initial = positions();
      const allies = g.bots.filter((b) => b.team === 1);
      const lanes = () => new Set(allies.map((b) => b.lane));
      assert.equal(lanes().size, 3);
      assert.equal(g.columns.groups.length, size / 2);
      for (const s of g.columns.groups) {
        const members = g.bots.filter((b) => b.column === s);
        assert.equal(members.length, s.team === 1 && s.id === 0 ? 3 : 4);
        assert.equal(members.filter((b) => b.specialist).length, 1);
      }
      const before = allies.map((b) => b.lane);
      const order = directRelief(g, 1);
      assert.equal(order.readyAt, g.time + 32);
      const moved = allies.filter((b, i) => b.lane !== before[i]);
      assert.equal(moved.length, 4);
      assert.ok(
        moved.every(
          (b) =>
            b.squad === order.squad &&
            b.lane === 1 &&
            b.post === order.post &&
            b.duty === "relief",
        ),
      );
      assert.equal(lanes().size, 3);
      g.time = order.readyAt - 0.01;
      assert.equal(directRelief(g, -1), null);
      g.time = order.readyAt;
      assert.ok(directRelief(g, -1));
      setAxis(g, 1);
      assert.ok(allies.filter((b) => b.squad === 0).every((b) => b.lane === 1));
      assert.equal(lanes().size, 3);
      assert.deepEqual(positions(), initial);
      g.time = g.columns.relief.until + 1;
      planColumns(g);
      assert.equal(g.columns.relief, null);
      assert.ok(allies.every((b) => b.duty !== "relief"));
    }
  assert.equal(directRelief(operation("breakthrough", 6), 0), null);
});

test("Kite orbit follows the live line or a pilot waypoint, independently of the infantry rally", () => {
  const g = platoons();
  const v = (g.player.ride = g.world.fleet.find(
    (v) => v.id === "kite" && !v.ai,
  ));
  g.order = { x: 191, z: 30, until: g.time + 32 };
  assert.equal(commandPoint(g), g.order);
  assert.equal(crewFocus(g), null);
  v.crewSeat = 1;
  assert.equal(crewFocus(g), g.world.points[0]);
  g.stage++;
  assert.equal(crewFocus(g), g.world.points[3]);
  v.orbit = { x: -193, z: -81 };
  assert.equal(commandPoint(g), v.orbit);
  assert.equal(crewFocus(g), v.orbit);
  v.holdPosition = true;
  v.orbit = null;
  assert.equal(crewFocus(g), null);
  assert.equal(commandPoint(g), null);
  v.crewSeat = 0;
  assert.equal(commandPoint(g), g.order);
});

test("the forward post follows a second grounded arrival, not a lone scout or a flyover", () => {
  const g = platoons();
  const [a, , , d] = g.world.points;
  g.player.dead = true;
  g.stage = 1;
  planColumns(g);
  const [one, two] = g.bots;
  const start = frontPost(g, 1, 0).z;
  assert.equal(start, a.z);
  one.z = two.z = d.z;
  two.y = 42;
  g.time += 2;
  planColumns(g);
  assert.equal(frontPost(g, 1, 0).z, start);
  two.y = 0;
  g.time += 2;
  planColumns(g);
  const moved = frontPost(g, 1, 0).z;
  assert.ok(moved < start && moved >= start - 9.6);
  assert.equal(
    frontPost(g, 1, -1).z,
    g.world.points.find((q) => q.band === 0 && q.x < -100).z,
  );
});

test("a squad sends one local helper, releases them under pressure, and leaves player-led rescues alone", () => {
  for (const team of [1, -1]) {
    const g = platoons(32, "conquest");
    const key = team === 1 ? "blue" : "red";
    casualty(g, team);
    const [down, helper, other] = g.bots.filter((b) => b.team === team);
    g.bots = [down, helper, other];
    Object.assign(down, { alive: false, respawn: 6, fallTime: 1 });
    Object.assign(helper, { x: down.x + 1, z: down.z });
    Object.assign(other, { x: down.x + 2, z: down.z });
    findRescues(g);
    assert.equal(down.helper, helper);
    assert.ok(!other.assisting);
    assert.equal(tendSquad(g, helper, [], 1), null);
    helper.underFire = 1;
    assert.equal(tendSquad(g, helper, [], 1), null);
    assert.ok(!down.helper && !helper.assisting && !down.alive);
    assert.equal(g.tickets[key], g.bank - 1);
    g.time++;
    if (team === 1) {
      g.player.rescuing = down;
      findRescues(g);
      assert.ok(!down.helper);
      g.player.rescuing = null;
      g.time++;
    }
    findRescues(g);
    assert.equal(down.helper, other);
    assert.equal(tendSquad(g, other, [], AID_SECONDS), down);
    assert.ok(down.alive && down.revived && !down.helper && !other.assisting);
    assert.equal(g.columns.saves, 1);
    assert.equal(g.tickets[key], g.bank);
    assert.equal(g.stats.revives, 0);
    Object.assign(down, { alive: false, respawn: 5, fallTime: 1 });
    assert.equal(canRevive(down, team), false);
  }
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

test("fourteen player bays, four shuttles, four mobile combat vehicles and two batteries; compact substitutes compatible chassis", () => {
  const { fleet } = operation().world;
  const available = () => fleet.filter((v) => v.enabled);
  assert.deepEqual(
    available()
      .filter((v) => !v.ai)
      .map((v) => v.id)
      .sort(),
    Object.keys(FLEET).sort(),
  );
  assert.equal(available().length, 24);
  assert.equal(new Set(available().map((v) => [v.x, v.z].join())).size, 24);
  assert.equal(
    available().filter((v) => v.ai && v.chassis.artillery).length,
    2,
  );
  positionFleet(fleet, 16, "conquest", "squall");
  assert.equal(available().length, 22);
  assert.ok(!available().some((v) => v.ai && v.chassis.artillery));
  positionFleet(fleet, 16, "training", "ray");
  assert.equal(available().length, 15);
  assert.deepEqual(
    available()
      .filter((v) => v.dummy)
      .map((v) => v.id),
    ["orca"],
  );
  for (const selected of Object.keys(FLEET)) {
    positionFleet(fleet, 6, "training", selected);
    assert.equal(
      available().some((v) => v.id === selected),
      !FLEET[selected].largeOnly,
    );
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
      for (const v of g.world.fleet.filter((v) => v.ai && !v.chassis.combat)) {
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

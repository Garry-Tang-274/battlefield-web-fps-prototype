import test from "node:test";
import assert from "node:assert/strict";
import {
  box,
  castWorld,
  circleFree,
  createNav,
  indexWalls,
  lineOfSight,
  moveCircle,
  moveScout,
} from "../src/core.js";
import { DOCK_HEIGHT, flightX, relaySite } from "../src/escort.js";
import { breachCover, sections } from "../src/breach.js";
import { stackAt } from "../src/cargo.js";
import { MAPS } from "../src/maps.js";
import {
  CLOCK,
  faces,
  shops,
  streetPlan,
  streetCover,
  rangeSide,
} from "../src/bellmarket-plan.js";
import { towerParts, pierOffset } from "../src/bellmarket-tower.js";
import {
  MARKET_START,
  ENTRY_START,
  PLATES,
  EXIT,
  EXIT_RADIUS,
} from "../src/entry-course.js";
import { largePoints } from "../src/theatre.js";
import { FLEET } from "../src/vehicles.js";
import { assignGoal, spawnFocus } from "../src/tactics.js";
import { orderAt, trackOrder } from "../src/orders.js";
import { canStack, doorBearing } from "../src/door-order.js";
import { openGoal, routeTo } from "../src/steering.js";

const noop = () => {};
const map = MAPS.bellmarket;
function district() {
  const walls = [],
    panels = [];
  const interiors = streetPlan(
    {
      solid: (x, z, w, h, d, surface, y) =>
        walls.push(box(x, z, w, h, d, y, { surface })),
      wall: noop,
      counter: noop,
      stall: noop,
      panel: (item) => {
        panels.push(item);
        walls.push(item.collider);
      },
    },
    towerParts,
  );
  function barrier(...p) {
    for (const i of sections(...p)) walls.push(i.collider);
  }
  streetCover({
    barrier,
    revetment: (x, z, along) => barrier(x, z, 4.5, along, true),
    crate: (...p) => walls.push(stackAt(...p).collider),
    barrel: (x, z) => walls.push(box(x, z, 1, 1.4, 1)),
    supply: (x, z) => walls.push(box(x, z, 2, 1.25, 1.5)),
  });
  for (const [a, b] of rangeSide)
    walls.push(box(-74, (a + b) / 2, 0.7, 2.8, b - a));
  walls.push(box(-65, -26, 18, 4, 0.7));
  indexWalls(walls);
  return { walls, panels, interiors, nav: createNav(walls, 80) };
}

test("Bellmarket: no disconnected walkable cells behind stalls, even with every seal shut", () => {
  const { nav } = district();
  const pending = [{ x: 0, z: 0 }],
    seen = new Set();
  for (const p of pending) {
    const key =
      ((p.z + nav.size) / nav.cell) * nav.n + (p.x + nav.size) / nav.cell;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ]) {
      const a = { x: p.x + dx * nav.cell, z: p.z + dz * nav.cell };
      if (Math.abs(a.x) > 76 || Math.abs(a.z) > 76) continue;
      const next = key + dz * nav.n + dx;
      if (!seen.has(next) && nav.cells[next] && nav.clear(p, a))
        pending.push(a);
    }
  }
  for (let z = -76; z <= 76; z += nav.cell)
    for (let x = -76; x <= 76; x += nav.cell) {
      const idx =
        ((z + nav.size) / nav.cell) * nav.n + (x + nav.size) / nav.cell;
      if (nav.cells[idx])
        assert.ok(seen.has(idx), "isolated pocket at " + x + "," + z);
    }
});

test("A squad can wait on either face of all twelve seals and cross on a real opening, not on a timer", () => {
  const { walls, nav, panels } = district();
  for (const item of panels)
    for (const sign of [-1, 1]) {
      const normal = item.row.along ? { x: sign, z: 0 } : { x: 0, z: sign };
      const at = (depth) => ({
        x: item.x + normal.x * depth,
        z: item.z + normal.z * depth,
        y: 1.6,
      });
      const delta = (q) =>
        (q.x - item.x) * normal.x + (q.z - item.z) * normal.z;
      const player = at(2);
      const g = {
        time: 2,
        teamSize: 32,
        mode: "conquest",
        player,
        bots: [0, 1, 2].map((id) => ({ ...player, id, team: 1, alive: true })),
        world: {
          barricades: panels,
          obstacles: walls,
          navigable: walls,
          mobile: [],
        },
      };
      const hit = { item, normal, range: 2, at: at(0.14) };
      const label = JSON.stringify({ ...item.row, x: item.x, z: item.z, sign });
      assert.ok(canStack(g, hit, player));
      assert.ok(!canStack(g, { ...hit, range: 26 }, player));
      g.order = orderAt(g, "stack", hit);
      assert.equal(g.order.kind, "stack");
      assert.equal(g.order.count, 3);
      // Dot the direction of sight with the door's outward normal and right jamb.
      const eyes = (id) => {
        const angle = doorBearing(g.order, { id }, g.time);
        const u = -Math.sin(angle),
          v = -Math.cos(angle);
        return {
          out: u * normal.x + v * normal.z,
          right: u * normal.z - v * normal.x,
        };
      };
      assert.ok(
        eyes(0).right > 0.85 && eyes(1).right < -0.85 && eyes(2).out > 0.85,
      );
      for (const b of g.bots) {
        const p = assignGoal(g, b, nav);
        assert.ok(p.doorPost && delta(p) > 0.8, label + " " + b.id);
        assert.ok(
          Math.abs((p.x - item.x) * normal.z - (p.z - item.z) * normal.x) >
            1.45,
        );
        assert.ok(
          nav.clear(player, p, [], 0.43) || nav.route(player, p, []).length,
          label,
        );
        assert.equal(openGoal(g, b, p), p);
        Object.assign(b, {
          x: p.x,
          z: p.z,
          dest: p,
          navTime: 2,
          routeUntil: g.time + 3,
        });
      }
      g.time += 9;
      assert.ok(trackOrder(g, 1 / 120));
      assert.equal(g.order.ready, 3);
      g.bots[1].assisting = {};
      trackOrder(g, 1 / 120);
      assert.equal(g.order.ready, 2);
      g.bots[1].assisting = null;
      assert.equal(g.order.kind, "stack");
      assert.ok(!nav.clear(player, at(-2)));
      item.collider.disabled = true;
      nav.refresh(item.collider);
      assert.equal(canStack(g, hit, player), false);
      assert.ok(trackOrder(g, 1 / 120));
      assert.equal(g.order.kind, "clear");
      assert.ok(
        eyes(0).right > 0.48 && eyes(1).right < -0.48 && eyes(2).out < -0.85,
      );
      for (const b of g.bots) {
        const p = assignGoal(g, b, nav);
        assert.ok(p.doorPost && delta(p) < -1.6, label + " " + b.id);
        assert.ok(nav.route(b, p, []).length, label);
        assert.equal(b.navTime, 0);
        assert.equal(b.routeUntil, 0);
        routeTo(g, nav, b, p);
        if (item === panels[0] && sign === 1 && b.id !== 2) {
          assert.ok(b.path.length >= 3);
          for (const point of b.path)
            assert.ok((point.x - item.x) * (b.id === 1 ? -1 : 1) > 0.5);
        }
      }
      g.time += 12;
      assert.equal(trackOrder(g, 1 / 120), false);
      item.collider.disabled = false;
      nav.refresh(item.collider);
    }
});

test("Bellmarket: every shop has a way in without explosives; lintels and upper floors stop rounds", () => {
  const { walls, nav, panels, interiors } = district();
  assert.equal(shops.length, 21);
  assert.equal(interiors.length, 16);
  assert.equal(panels.length, 12);
  for (const shop of shops) {
    const { x, z } = shop;
    const start = { x, z, y: 1.6 };
    assert.equal(circleFree(x, z, 0.75, walls), !!shop.doors);
    if (!shop.doors) continue;
    const ceiling = castWorld(start, { x: 0, y: 1, z: 0 }, walls, 6);
    assert.ok(ceiling.distance > 2 && ceiling.distance < 2.6);
    for (const f of faces(shop)) {
      if (f.kind === "wall") continue;
      const [outX, outZ] = f.at(0, 1.86, 0, 0);
      const out = { x: outX, z: outZ, y: 1.6 };
      const label = shop.x + "," + shop.z + " " + f.side;
      assert.equal(lineOfSight(start, out, walls), f.kind !== "seal", label);
      assert.equal(nav.clear(start, out), f.kind === "door", label);
      assert.equal(
        lineOfSight({ ...start, y: 3.32 }, { ...out, y: 3.32 }, walls),
        false,
        label,
      );
      if (f.kind === "door") assert.ok(nav.anchor(out, 2.5), label);
      if (f.kind === "window")
        assert.equal(
          lineOfSight({ ...start, y: 0.6 }, { ...out, y: 0.6 }, walls),
          false,
        );
      if (f.kind !== "seal") continue;
      const item = panels.find((b) => b.x === f.x && b.z === f.z);
      const [inX, inZ] = f.at(0, -2.2, 0, 0);
      const inside = { x: inX, z: inZ, y: 1.6 };
      const walk = () => {
        const p = { ...out };
        moveCircle(p, inX - p.x, inZ - p.z, 0.43, walls, 0, 1.8);
        return Math.hypot(p.x - inX, p.z - inZ) < 0.02;
      };
      assert.ok(!walk());
      const blast = (power) =>
        breachCover(
          walls,
          { x: f.x, z: f.z, y: 1.7 },
          power,
          1.5,
          nav.refresh,
          noop,
        );
      assert.equal(blast(65), 0);
      assert.ok(!lineOfSight(inside, out, walls));
      assert.equal(blast(65), 1);
      assert.ok(item.collider.disabled);
      assert.ok(
        lineOfSight(inside, out, walls) && nav.clear(inside, out) && walk(),
        label,
      );
      assert.deepEqual(nav.route(out, start), [{ x, z }]);
      assert.equal(blast(200), 0);
      assert.ok(
        !lineOfSight({ ...inside, y: 3.32 }, { ...out, y: 3.32 }, walls),
      );
      item.collider.disabled = false;
      item.health = item.max;
      nav.refresh(item.collider);
      assert.equal(nav.clear(inside, out), false);
    }
  }
});

test("Bellmarket: armour can cross both axes; the escort aircraft, both drops and the relay have actual clearance", () => {
  const { walls } = district();
  for (const chassis of [FLEET.orca, FLEET.atlas])
    for (const sign of [-1, 1]) {
      const v = { x: sign * 94, z: -12, yaw: (sign * Math.PI) / 2, chassis };
      assert.equal(moveScout(v, -sign * 188, 0, 0, walls, 320).hitX, null);
      const through = { x: 0, z: sign * 67, yaw: 0, chassis };
      assert.equal(moveScout(through, 0, -sign * 134, 0, walls).hitZ, null);
    }
  const center = largePoints(map)[3];
  assert.deepEqual([center.x, center.z], [map.points[1].x, map.points[1].z]);
  for (let z = -78; z <= 78; z += 0.25)
    assert.ok(
      circleFree(flightX(0, z), z, 1.5, walls, DOCK_HEIGHT - 0.55, 1.1),
      "drone " + z,
    );
  const relay = relaySite(0, map.id);
  assert.ok(circleFree(relay.x, relay.z, 5.5, walls, 0, 8), "relay");
  assert.ok(circleFree(-34, 6, 3, walls, 0, 32), "west drop");
  assert.ok(circleFree(38, 28, 5.52, walls, 0, 32), "helipad");
  for (const [x, z] of [
    [17, 75],
    [-41, 73],
    [-45, 70],
    [-65, 55],
    [-69.7, -18.4],
    [0, 56],
  ])
    assert.ok(circleFree(x, z, 3, walls, 0, 6), "post " + x + "," + z);
});

test("Bellmarket: both sides have a clear last step to every current capture post", () => {
  const { walls, nav, panels } = district();
  const g = {
    teamSize: 6,
    mode: "breakthrough",
    world: { obstacles: walls, points: map.points.map((q) => ({ ...q })) },
  };
  for (const cut of [false, true]) {
    if (cut)
      for (const item of panels) {
        item.collider.disabled = true;
        nav.refresh(item.collider);
      }
    for (const attack of [1, -1])
      for (let stage = 0; stage < 3; stage++) {
        Object.assign(g, { attack, stage });
        for (const pressure of [0, 0.2])
          for (const team of [1, -1])
            for (let role = 0; role < 6; role++) {
              g.world.points[stage].pressure = pressure;
              const post = assignGoal(g, { team, role }, nav);
              const cell = nav.anchor(post, 2.4);
              assert.ok(
                cell && nav.clear(cell, post, [], 0.43),
                JSON.stringify({ stage, team, role, post }),
              );
            }
      }
  }
});

test("Both Conquest flankers can reach the far flag without crossing Clock Square", () => {
  const { walls, nav } = district();
  const points = map.points.map((q, i) => ({ ...q, progress: 1 - i }));
  const g = {
    teamSize: 6,
    mode: "conquest",
    world: { obstacles: walls, points },
  };
  for (const team of [1, -1]) {
    const start = spawnFocus(g, team, team);
    const destination = assignGoal(g, { team, role: 3 }, nav);
    const path = nav.route(start, destination);
    assert.ok(path.length, "route to opposite courtyard");
    assert.ok(
      path.every((step) => step.x * team >= 14),
      "stay outside the centre lane",
    );
    const last = path.at(-1);
    assert.ok(Math.hypot(last.x - destination.x, last.z - destination.z) < 2);
  }
});

test("Bellmarket: the belfry has a solid bell and piers, with real daylight between them", () => {
  const { walls } = district();
  const across = (dx, y) =>
    lineOfSight(
      { x: CLOCK.x + dx, y, z: CLOCK.z - 6 },
      { x: CLOCK.x + dx, y, z: CLOCK.z + 6 },
      walls,
    );
  assert.ok(!across(0, 23));
  assert.ok(!across(pierOffset, 23));
  assert.ok(across(1.52, 23));
  assert.ok(!across(1.52, 25.9));
  assert.ok(!across(1.52, 4));
});

test("Bellmarket: the north exit, all plates and the close Conquest posts stay usable before and after a cut", () => {
  const { walls, nav, panels } = district();
  assert.ok(nav.clear(MARKET_START, ENTRY_START, [], 0.83));
  const facing = castWorld(
    { ...MARKET_START, y: 1.7 },
    { x: 0, y: 0, z: -1 },
    walls,
    13,
  );
  assert.equal(facing.collider, panels[0].collider);
  assert.ok(circleFree(ENTRY_START.x, ENTRY_START.z, 0.7, walls));
  assert.ok(circleFree(EXIT.x, EXIT.z, EXIT_RADIUS, walls));
  assert.ok(!nav.clear(ENTRY_START, EXIT));
  for (const p of PLATES) assert.ok(circleFree(p.x, p.z, 0.45, walls));
  const g = {
    teamSize: 6,
    mode: "conquest",
    world: { obstacles: walls, points: map.points.map((q) => ({ ...q })) },
  };
  for (const open of [false, true]) {
    if (open)
      for (const b of panels) {
        b.collider.disabled = true;
        nav.refresh(b.collider);
      }
    assert.equal(nav.clear(ENTRY_START, EXIT), open);
    for (const team of [1, -1])
      for (const q of g.world.points)
        for (const progress of [team, -team, 0]) {
          q.progress = progress;
          for (let role = 0; role < 6; role++) {
            const post = assignGoal(g, { team, role }, nav);
            assert.ok(
              circleFree(post.x, post.z, 0.7, walls),
              JSON.stringify(post),
            );
            assert.ok(nav.anchor(post, 2.4));
          }
        }
  }
});

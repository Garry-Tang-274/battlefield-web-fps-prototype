import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recordLoss,
  lastExchange,
  otherSector,
  reliefLane,
  spreadPosts,
} from "../src/reentry.js";

test("hit review and casualty totals follow HUD health through fractional hits and recovery", () => {
  const g = { time: 2, player: { x: 0, z: 0, health: 100 } };
  const p = g.player;
  const hit = (damage, east) => {
    p.health -= damage;
    const source = east
      ? { name: "A", x: 12, z: 0 }
      : { name: "B", x: 0, z: -13 };
    recordLoss(g, damage, source, "AR-4", source, false);
  };
  hit(0.25, true);
  hit(63.25, true);
  hit(36.5, false);
  assert.deepEqual(p.incoming.map((h) => h.hpLoss), [0, 63, 37]);
  const report = lastExchange(p);
  assert.equal(report.lost + report.other, 100);
  assert.equal(otherSector(p).hpLoss, report.other);
  assert.equal(otherSector(p).damage, 63.5);
  p.incoming = [];
  p.health = 64;
  hit(3.75, true);
  p.health = 74.25;
  hit(74.25, false);
  assert.deepEqual(p.incoming.map((h) => h.hpLoss), [3, 75]);
  assert.equal(lastExchange(p).lost, 75);
});

test("the secondary sector groups a distinct direction, never duplicates the final burst or wraps N to NW", () => {
  const g = { time: 3, player: { x: 0, z: 0 } };
  const hit = (name, damage, x, z) =>
    recordLoss(g, damage, { name }, "AR-4", { x, z }, false);
  hit("A", 6, 20, 0);
  hit("B", 15, -10, -10);
  hit("C", 10, 0, 10);
  hit("C", 16, 0, -10);
  assert.equal(otherSector(g.player), null);
  hit("A", 5, 14, 1);
  hit("D", 4, -15, 0);
  hit("C", 5, 0, -10);
  const crossfire = otherSector(g.player);
  assert.equal(crossfire.bearing, "E");
  assert.equal(crossfire.damage, 11);
  assert.equal(g.player.incoming[0].damage, 6);
  recordLoss(g, 2, null, "fall", null, false);
  assert.equal(otherSector(g.player), null);
});
test("damage report freezes the last hit, groups a marksman across projectile objects and drops old damage", () => {
  const g = { time: 5, player: { x: 20, z: 11 } };
  const b = { name: "RAVEN-01", x: 35, z: -9 };
  recordLoss(g, 44, b, "AR-4", b, false);
  g.time = 11;
  recordLoss(g, 12, { ...b }, "S-82", b, false);
  g.time = 15;
  recordLoss(g, 15, { name: "RAVEN-02" }, "AR-4", b, false);
  g.time = 17;
  recordLoss(g, 48.98, { ...b }, "S-82", b, true);
  b.x = -36;
  b.z = 58;
  assert.deepEqual(lastExchange(g.player), {
    hits: 2,
    lost: 61,
    other: 15,
    name: "RAVEN-01",
    weapon: "S-82",
    head: true,
    time: 17,
    damage: 48.98,
    arc: 1,
    distance: 25,
    bearing: "NE",
  });
});
test("a blast shows its impact, not the remote shooter; a fall gives no spurious north indicator", () => {
  const g = { time: 1, player: { x: 0, z: 20 } };
  recordLoss(
    g,
    40,
    { name: "red", x: 0, z: 100 },
    "blast",
    { x: -6, z: 20 },
    false,
  );
  assert.equal(lastExchange(g.player).bearing, "W");
  assert.equal(lastExchange(g.player).distance, 6);
  recordLoss(g, 12, null, "fall", null, false);
  assert.equal(lastExchange(g.player).bearing, null);
  assert.equal(lastExchange(g.player).arc, null);
});
test("a suggested lane targets live terminals and skips defuses shorter than the return clock plus the interaction", () => {
  const points = [-1, 0, 1].map((lane, i) => ({
    x: lane * 184,
    band: 0,
    id: "ABC"[i],
    panel: { state: "online", work: 0 },
  }));
  const g = {
    front: {},
    blackout: {},
    stage: 0,
    attack: 1,
    world: { points },
    player: { respawn: 5 },
  };
  const totals = [2, 3, 10];
  points[0].panel.state = "off";
  assert.equal(reliefLane(g, totals).value, "lane:0");
  Object.assign(points[2].panel, { state: "armed", left: 7 });
  assert.equal(reliefLane(g, totals).value, "lane:1");
  g.attack = -1;
  assert.equal(reliefLane(g, totals).value, "lane:0");
  g.player.respawn = 0;
  assert.equal(reliefLane(g, totals).value, "lane:1");
  g.stage = 1;
  assert.equal(reliefLane(g, totals), null);
});
test("escort never points the player at an already finished lane", () => {
  const g = {
    escort: {
      lanes: [{ locked: true, owner: -1 }, { owner: 1 }, { owner: -1 }],
    },
  };
  assert.equal(reliefLane(g, [0, 5, 14]).value, "lane:1");
  g.escort.lanes.forEach((q) => (q.locked = true));
  assert.equal(reliefLane(g, [0, 5, 14]), null);
});
test("even neighbouring posts at the airfield leave room for the selection ring and incoming sector", () => {
  for (const size of [316, 369, 498]) {
    const marks = [{ x: size / 2, y: size - 51 }];
    const positions = spreadPosts(
      [
        { x: size / 2, y: size - 42 },
        { x: size / 2 + 26, y: size - 43 },
        { x: size / 2, y: size - 38 },
        { x: size - 22, y: size - 9 },
      ],
      marks,
      size,
    );
    for (const p of positions) {
      assert.ok(p.x >= 26 && p.x <= size - 26 && p.y >= 20 && p.y <= size - 20);
      assert.ok(
        Math.abs(p.x - marks[0].x) >= 38 || Math.abs(p.y - marks[0].y) >= 29,
      );
      for (const q of positions)
        if (q !== p)
          assert.ok(Math.abs(q.x - p.x) >= 56 || Math.abs(q.y - p.y) >= 38);
    }
  }
});

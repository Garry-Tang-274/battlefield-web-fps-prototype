import test from "node:test";
import assert from "node:assert/strict";
import { newRound, tickRound, carries, casualty } from "../src/modes.js";
import {
  flightX,
  DOCK_HEIGHT,
  SPRINT_METRES,
  SURGE_TIME,
  LINK_TIME,
  RELAY_SECONDS,
} from "../src/escort.js";
import {
  dropCargo,
  nearestBank,
  BANK_TIME,
  PACK_LIMIT,
} from "../src/salvage.js";
import {
  assignGoal,
  deployHeading,
  rallyTarget,
  following,
} from "../src/tactics.js";
import {
  formSquads,
  planColumns,
  directRelief,
  laneObjective,
} from "../src/squads.js";
import { availableRide } from "../src/vehicles.js";
import { missionTarget, hasLanes, scoreDetail } from "../src/match-ui.js";
import { CueDirector, scoreCue } from "../src/music.js";
import { SIZES, fieldLimit, STRIP } from "../src/theatre.js";

function round(mode, size = 6) {
  return {
    ...newRound(mode, 1, size),
    phase: "active",
    time: 0,
    world: { limit: fieldLimit(size), points: [], fleet: [], obstacles: [] },
    bots: [],
    player: {
      x: 0,
      y: 0,
      z: 52,
      grounded: true,
      haul: 0,
      transfer: 0,
      dead: false,
    },
  };
}
function add(g, team, pos) {
  const role = g.bots.filter((b) => b.team === team).length;
  const bot = {
    id: g.bots.length,
    role,
    team,
    alive: true,
    x: pos.x,
    y: 0,
    z: pos.z,
    haul: 0,
    transfer: 0,
  };
  g.bots.push(bot);
  return bot;
}
const at = (p, q) => {
  p.x = q.x;
  p.z = q.z;
};
function step(g, dt = 0.1, reachable) {
  g.time += dt;
  return tickRound(g, dt, reachable);
}
function march(g, unit, q, seconds) {
  let report = null;
  for (let i = 0; i < seconds * 60; i++) {
    at(unit, q);
    const event = step(g, 1 / 60);
    if (event) report = event;
    if (event && "winner" in event) break;
  }
  return report;
}

test("all scales have fresh objectives, valid deployment headings and distinct quotas", () => {
  for (const [i, n] of SIZES.entries()) {
    const g = round("escort", n),
      s = round("salvage", n);
    assert.equal(g.escort.lanes.length, n === 6 ? 1 : 3);
    assert.equal(g.goal, n === 6 ? 1 : 2);
    assert.equal(s.salvage.depots.length, n === 6 ? 2 : 6);
    assert.equal(s.goal, [18, 48, 84][i]);
    for (const entry of [s, g]) {
      assert.equal(hasLanes(entry.mode, n), n > 6);
      assert.ok(Number.isFinite(deployHeading(entry, entry.player, 1)));
      assert.equal(scoreCue(entry), "silence");
      casualty(entry, -1);
      assert.equal(entry.tickets.blue, 0);
    }
    s.salvage.items.length = 0;
    assert.ok(round("salvage", n).salvage.items.length > 0);
  }
});

test("a drone follows a majority and stops at a tie; the player cannot push from the air", () => {
  const g = round("escort"),
    p = g.player,
    q = g.escort.lanes[0];
  at(p, q);
  p.para = true;
  step(g);
  assert.equal(q.z, 0);
  p.para = false;
  p.ride = { altitude: 5, chassis: { air: true } };
  step(g);
  assert.equal(q.present, false);
  p.ride = null;
  step(g);
  const a = q.z;
  assert.ok(a < 0);
  const b = add(g, -1, q);
  step(g);
  assert.equal(q.contested, true);
  assert.equal(q.z, a);
  add(g, -1, q);
  step(g);
  assert.ok(q.z > a);
  assert.equal(q.owner, -1);
  b.alive = false;
  step(g);
  assert.equal(q.owner, 0);
  p.dead = true;
  const event = march(g, g.bots[1], q, 33);
  assert.equal(event.winner, -1);
  assert.equal(g.stats.score, 0);
  assert.equal(g.tickets.red, 1);
});

test("on one short route, contest slows the majority symmetrically until the circle is cleared", () => {
  for (const team of [1, -1]) {
    const g = round("escort"),
      q = g.escort.lanes[0];
    g.player.dead = true;
    add(g, team, q);
    step(g);
    const pace = q.speed;
    assert.ok(pace * team > 0);
    const rival = add(g, -team, q);
    step(g);
    assert.equal(q.speed, 0);
    add(g, team, q);
    step(g);
    assert.ok(q.contested);
    assert.equal(q.speed, pace * 0.55);
    rival.alive = false;
    step(g);
    assert.equal(q.contested, false);
    assert.ok(q.speed * team > pace * team);
  }
});

test("a clear flight accelerates after three seconds and loses its boost the instant a rival boards the ring", () => {
  const g = round("escort", 32),
    q = g.escort.lanes[1];
  march(g, g.player, q, SURGE_TIME - 0.1);
  const pace = q.speed;
  march(g, g.player, q, 0.15);
  assert.ok(q.speed > pace && q.clear === SURGE_TIME);
  const ally = add(g, 1, q);
  add(g, -1, q);
  step(g);
  assert.equal(q.speed, pace);
  assert.equal(q.clear, 0);
  g.player.dead = true;
  ally.alive = false;
  step(g);
  assert.equal(q.speed, -pace);
  assert.ok(q.clear < SURGE_TIME);
});

test("the spur charges only with an unopposed ground presence and cannot tow an empty drone", () => {
  const g = round("escort", 32),
    [q, middle] = g.escort.lanes,
    r = q.relay;
  assert.equal(round("escort").escort.lanes[0].relay, null);
  const p = g.player;
  at(p, r);
  p.ride = { chassis: { air: true } };
  step(g, 1);
  assert.equal(r.present, false);
  p.ride = null;
  step(g, 1);
  assert.equal(g.escort.links[0].team, 0);
  const held = r.progress;
  const rival = add(g, -1, r);
  step(g, 1);
  assert.ok(r.contested);
  assert.equal(r.progress, held);
  p.dead = true;
  step(g, 0.1);
  assert.ok(r.progress < 0 && r.progress > -0.05);
  rival.alive = false;
  step(g);
  assert.equal(r.progress, 0);
  p.dead = false;
  for (let i = 0; i < LINK_TIME * 120; i++) step(g, 1 / 120);
  assert.equal(r.team, 1);
  assert.equal(g.escort.links[0].team, 1);
  assert.equal(middle.relay.team, 0);
  assert.equal(q.z, 0);
  assert.equal(g.stats.relays, 1);
  assert.equal(g.stats.score, 100);
  at(p, q);
  const normal = add(g, 1, middle);
  step(g);
  assert.ok(q.speed > middle.speed * 2);
  assert.equal(g.escort.links.length, 0);
  rival.alive = true;
  at(rival, q);
  step(g);
  assert.equal(q.speed, 0);
  at(p, r);
  step(g);
  assert.ok(q.speed < 0 && Math.abs(q.speed) < middle.speed);
  g.time = r.until;
  step(g);
  assert.equal(r.team, 0);
  assert.equal(g.stats.score, 100);
  assert.ok(normal.alive);
  assert.equal(g.escort.links[0].team, 0);
});

test("a wing runner returns to the escort when a relay links; a reinforcement keeps its order", () => {
  const g = round("escort", 16);
  for (let i = 0; i < 15; i++) add(g, 1, { x: 0, z: 70 });
  for (let i = 0; i < 16; i++) add(g, -1, { x: 0, z: -70 });
  formSquads(g, () => 0.49);
  const b = g.bots.find(
    (b) => b.team === -1 && b.slot === 3 && b.column.rank === 0,
  );
  const q = b.post,
    r = q.relay;
  const gap = () => {
    const pos = assignGoal(g, b);
    return Math.hypot(pos.x - r.x, pos.z - r.z);
  };
  assert.ok(gap() < r.radius);
  b.duty = "relief";
  assert.ok(gap() > r.radius);
  b.duty = "intercept";
  at(b, r);
  march(g, b, r, LINK_TIME);
  assert.equal(r.team, -1);
  assert.ok(Math.abs(r.until - g.time - RELAY_SECONDS) < 1e-7);
  assert.equal(g.stats.relays, 0);
  assert.ok(gap() > r.radius);
});

test("escort rewards metres travelled in the circle once and docks at a physical endpoint", () => {
  const g = round("escort"),
    q = missionTarget(g);
  assert.equal(q, g.escort.lanes[0]);
  const origin = { x: q.x, y: DOCK_HEIGHT, z: 19 };
  assert.equal(rallyTarget(g, origin, { x: 0, y: 0, z: -1 }, 40).label, "M");
  assert.ok(flightX(0, -8) > 4);
  const event = march(g, g.player, q, 35);
  assert.equal(event.winner, 1);
  assert.equal(event.type, "dock");
  assert.equal(event.present, true);
  assert.equal(g.stats.deliveries, 1);
  assert.equal(Math.round(g.stats.escorted), 38);
  assert.equal(g.stats.score, 370);
  assert.equal(q.z, -q.span);
  assert.equal(scoreDetail(g)[0], "38 m");
});

test("escort reserves can contest the same wing and respond to a reversal without moving the living", () => {
  for (const size of [16, 32]) {
    const g = round("escort", size);
    for (const t of [1, -1])
      for (let i = 0; i < (t === 1 ? size - 1 : size); i++)
        add(g, t, { x: i, z: 52 * t });
    formSquads(g, () => 0.1);
    const groups = (team) => g.columns.groups.filter((s) => s.team === team);
    const counts = (team) =>
      [-1, 0, 1].map((l) => groups(team).filter((s) => s.lane === l).length);
    assert.deepEqual(counts(1), size === 16 ? [2, 1, 1] : [3, 3, 2]);
    assert.deepEqual(counts(1), counts(-1));
    const positions = g.bots.map((b) => [b.x, b.z, b.alive]);
    const [west, , east] = g.escort.lanes;
    Object.assign(west, { owner: 1, blue: 4, red: 1, progress: 0.4 });
    Object.assign(east, { owner: -1, blue: 1, red: 5, progress: -0.45 });
    g.time = 28;
    planColumns(g);
    assert.deepEqual(counts(1), size === 16 ? [1, 1, 2] : [2, 3, 3]);
    assert.ok(counts(-1).every((n) => n > 0));
    assert.deepEqual(
      positions,
      g.bots.map((b) => [b.x, b.z, b.alive]),
    );
    assert.equal(groups(1)[0].lane, 0);
    assert.ok(g.bots.every((b) => b.post === g.escort.lanes[b.lane + 1]));
  }
});

test("docking reroutes live columns and expires support, without relocating a soldier", () => {
  const g = round("escort", 32);
  for (const t of [1, -1])
    for (let i = 0; i < (t === 1 ? 31 : 32); i++)
      add(g, t, { x: 0, z: 125 * t });
  formSquads(g, () => 0.4);
  const q = laneObjective(g);
  assert.equal(q.lane, 0);
  const relief = directRelief(g, q.lane);
  assert.equal(relief.post, q);
  const positions = g.bots.map((b) => [b.x, b.z]);
  q.z = -q.span + 0.04;
  at(g.player, q);
  assert.equal(step(g).type, "dock");
  planColumns(g, true);
  assert.equal(g.columns.relief, null);
  assert.notEqual(g.axis, 0);
  assert.equal(
    g.bots.every((b) => !b.post.locked),
    true,
  );
  assert.deepEqual(
    positions,
    g.bots.map((b) => [b.x, b.z]),
  );
  assert.equal(directRelief(g, 0), null);
  assert.notEqual(missionTarget(g), q);
  const other = g.escort.lanes[0];
  other.z = -other.span + 0.04;
  at(g.player, other);
  assert.equal(step(g).winner, 1);
  assert.equal(g.tickets.blue, 2);
});

test("at one dock apiece only new metres count; a reversal never erases the other score", () => {
  const g = round("escort", 16),
    [w, m, e] = g.escort.lanes;
  w.z = -w.span + 0.02;
  e.z = e.span - 0.02;
  at(g.player, w);
  const rival = add(g, -1, e);
  const event = step(g);
  assert.equal(event.sprint, true);
  assert.deepEqual(g.escort.sprint, { blue: 0, red: 0 });
  assert.equal(g.tickets.blue, 1);
  assert.equal(g.tickets.red, 1);
  g.player.dead = true;
  march(g, rival, m, 15);
  const behind = m.z;
  assert.ok(behind > 30);
  assert.equal(g.escort.sprint.red, behind);
  rival.alive = false;
  g.player.dead = false;
  march(g, g.player, m, 41);
  assert.equal(scoreCue(g), "rise");
  assert.equal(g.escort.sprint.red, behind);
  const won = march(g, g.player, m, 10);
  assert.equal(won.winner, 1);
  assert.match(won.reason, /SPRINT/);
  assert.equal(g.escort.sprint.blue, SPRINT_METRES);
  assert.equal(m.locked, 0);
  assert.equal(g.stats.deliveries, 1);
});

test("a contested tie can extend once, while an undisputed timer uses deliveries then net metres", () => {
  const g = round("escort"),
    q = missionTarget(g);
  at(g.player, q);
  add(g, -1, q);
  q.z = 4;
  g.remaining = 0.05;
  assert.equal(step(g).type, "overtime");
  assert.equal(g.remaining, 30);
  const result = step(g, 30);
  assert.equal(result.winner, -1);
  assert.equal(result.net, -4);
  const other = round("escort", 16);
  other.tickets.blue = 1;
  other.escort.lanes[1].z = 50;
  assert.equal(step(other, 360).winner, 1);
});
test("a simultaneous ten-metre reward cannot replace a dock event and skip the final sprint", () => {
  const g = round("escort", 32),
    [w, m, e] = g.escort.lanes;
  w.locked = 1;
  w.z = -w.span;
  g.tickets.blue = 1;
  m.z = m.span - 0.01;
  add(g, -1, m);
  at(g.player, e);
  g.stats.escorted = 9.95;
  const event = step(g);
  assert.equal(event.type, "dock");
  assert.ok(event.sprint);
  assert.deepEqual(g.escort.sprint, { blue: 0, red: 0 });
  assert.equal(g.stats.score, 40);
});

test("overlapping cases use a bounded pack, nearest eligible courier and actual sight", () => {
  const g = round("salvage"),
    p = g.player,
    box = g.salvage.items[0];
  at(p, box);
  box.count = 6;
  step(g, 0.2);
  assert.equal(p.haul, 0);
  p.vehicle = true;
  step(g, 0.2);
  assert.equal(p.haul, 0);
  p.vehicle = false;
  step(g, 0.2, () => false);
  assert.equal(p.haul, 0);
  p.grounded = false;
  step(g);
  assert.equal(p.haul, 0);
  p.grounded = true;
  assert.deepEqual(step(g), { type: "collect", count: PACK_LIMIT });
  assert.equal(carries(g, p), true);
  assert.equal(box.count, 2);
  assert.equal(g.stats.pickups, PACK_LIMIT);
  assert.equal(availableRide(g), null);
  const other = add(g, -1, box);
  step(g);
  assert.equal(other.haul, 2);
  assert.equal(g.salvage.items.length, 0);
  dropCargo(g, other, true);
  assert.equal(other.haul, 0);
  assert.equal(g.salvage.items[0].count, 3);
  dropCargo(g, p, false);
  assert.equal(g.salvage.items[1].count, 4);
  assert.equal(carries(g, p), false);
});

test("a courier ignores a rally, routes to the closest friendly bank and must stay until transfer completes", () => {
  const g = round("salvage", 16);
  const b = add(g, 1, { x: -STRIP, z: 2 });
  g.order = { x: 47, z: 45 };
  step(g, 0.5);
  assert.equal(b.haul, 1);
  assert.equal(following(g, b), false);
  const bank = nearestBank(g, b);
  assert.equal(bank.lane, -1);
  assert.equal(assignGoal(g, b).z, bank.z);
  at(b, bank);
  b.y = 4;
  step(g, BANK_TIME);
  assert.equal(b.transfer, 0);
  b.y = 0;
  step(g, 0.85);
  assert.equal(g.tickets.blue, 0);
  b.z += 9;
  step(g);
  assert.equal(b.transfer, 0);
  at(b, bank);
  step(g, BANK_TIME);
  assert.equal(g.tickets.blue, 1);
  assert.equal(b.banked, 1);
  assert.equal(g.stats.score, 0);
  assert.equal(following(g, b), true);
});

test("delivery is atomic, claims only once, keeps the final event and can settle overtime", () => {
  const g = round("salvage"),
    p = g.player;
  g.remaining = 0.1;
  assert.equal(step(g).type, "overtime");
  p.haul = 3;
  at(p, missionTarget(g));
  assert.equal(p.z, 38);
  const result = step(g, BANK_TIME);
  assert.equal(result.type, "deposit");
  assert.equal(result.winner, 1);
  assert.equal(result.count, 3);
  assert.equal(g.stats.deliveries, 3);
  assert.equal(g.stats.score, 450);
  assert.equal(g.tickets.blue, 3);
  assert.equal(p.transfer, 0);
  assert.equal(p.haul, 0);
  const draw = round("salvage");
  step(draw, 301);
  assert.equal(step(draw, 45).winner, 0);
});

test("abandoned cargo expires, water never creates phantom caches, and new neutral drops remain available", () => {
  const g = round("salvage", 32),
    p = g.player;
  const first = g.salvage.items[0].id;
  p.x = 134;
  p.z = 54;
  p.haul = 2;
  dropCargo(g, p, true);
  assert.equal(g.salvage.items.length, 3);
  assert.equal(p.haul, 0);
  for (let i = 0; i < 100; i++) {
    p.x = i % 5;
    p.z = 30;
    dropCargo(g, p, true);
  }
  assert.equal(g.salvage.items.length, g.salvage.capacity);
  p.dead = true;
  step(g, 27);
  assert.equal(g.salvage.items.length, 3);
  assert.ok(g.salvage.items.every((c) => c.id > first));
});

test("only a dock or the decider calls for a musical accent, not linking a relay", () => {
  const g = round("escort", 32),
    d = new CueDirector();
  assert.equal(d.next(g), "silence");
  g.escort.lanes[0].relay.team = -1;
  g.time = 43;
  assert.equal(d.next(g), null);
  g.tickets.red = 1;
  assert.equal(d.next(g), "setback");
  assert.equal(d.next(g), null);
  g.time += 31;
  g.tickets.blue = 1;
  g.escort.sprint = { blue: 0, red: 0 };
  assert.equal(d.next(g), "crosscurrent");
  g.time += 45;
  assert.equal(d.next(g), null);
});

test("no ambient score in either operation; one short cue for a threatened finish and a reversal", () => {
  const g = round("escort"),
    q = missionTarget(g),
    d = new CueDirector();
  assert.equal(d.next(g), "silence");
  q.progress = 0.6;
  q.owner = 1;
  g.time = 56;
  assert.equal(d.next(g), null);
  q.progress = 0.86;
  g.time++;
  assert.equal(d.next(g), "rise");
  assert.equal(d.next(g), null);
  q.progress = 0.53;
  g.time += 8;
  assert.equal(d.next(g), "setback");
  assert.equal(d.next(g), null);
  const s = round("salvage");
  assert.equal(d.next(s), "silence");
  s.tickets.red = s.goal - 3;
  assert.equal(d.next(s), "danger");
  assert.equal(d.next(s), null);
});

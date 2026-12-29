import test from "node:test";
import assert from "node:assert/strict";
import { box, createNav, distance, lineOfSight, rng } from "../src/core.js";
import {
  acquire,
  hazardEscape,
  planManeuver,
  seekCover,
  sidestep,
  sightPoint,
  trackContact,
  visible,
  volley,
  watchPoint,
} from "../src/awareness.js";
import { routeTo, walkRoute } from "../src/steering.js";
import { releaseSmoke, smokeStep, SMOKE_LIFE } from "../src/smoke.js";
import { pulseField } from "../src/pulse-field.js";
import { FLEET } from "../src/vehicles.js";
import { freshPower } from "../src/drive-powers.js";
import { assignGoal, chooseSpawn, deployHeading } from "../src/tactics.js";
import { MAPS } from "../src/maps.js";
import { setupPoints } from "../src/modes.js";
import { largePoints } from "../src/theatre.js";
import { columnGoal } from "../src/squads.js";

function field(walls = []) {
  const player = {
    x: 0,
    y: 0,
    z: -24,
    eye: 1.7,
    offsetX: 0,
    offsetZ: 0,
    lastShot: -99,
    dead: false,
    invulnerable: 0,
  };
  const g = {
    time: 10,
    difficulty: "regular",
    teamSize: 6,
    mode: "skirmish",
    player,
    grenades: [],
    smoke: [],
    bots: [],
    stats: {},
    world: {
      fleet: [],
      obstacles: walls,
      navigable: walls,
      colliders: walls,
      mobile: [],
      limit: 83,
    },
  };
  function add(x, z, team = -1) {
    const id = g.bots.length;
    const b = {
      id,
      role: id,
      team,
      x,
      y: 0,
      z,
      yaw: 0,
      target: null,
      alive: true,
      health: 100,
      mag: 24,
      burst: 0,
      pressure: 0,
      tacticTime: 0,
      coverTime: 0,
      underFire: 0,
      reloadTime: 0,
      lastFired: -99,
      path: [],
      stalled: 0,
      assistTime: 0,
    };
    g.bots.push(b);
    return b;
  }
  return { g, player, add };
}

test("a quiet prone player can pass behind; a gun report turns a guard to the old bearing only", () => {
  const { g, player, add } = field();
  const b = add(0, 0);
  Object.assign(player, { prone: true, eye: 0.46, z: 9 });
  assert.equal(acquire(g, b), null);
  player.lastShot = g.time;
  player.report = { x: 0, y: 0.46, z: 8.3 };
  assert.equal(acquire(g, b), null);
  const heard = watchPoint(g, b, null);
  assert.equal(heard.kind, "sound");
  assert.equal(heard.z, 8);
  player.x = 10;
  g.time += 0.22;
  assert.equal(acquire(g, b), null);
  assert.equal(watchPoint(g, b, null).x, 0);
  b.yaw = Math.PI;
  assert.equal(acquire(g, b), player);
  const mark = watchPoint(g, b, null);
  player.x = 12;
  g.time += 0.01;
  trackContact(g, b);
  assert.equal(watchPoint(g, b, null).x, 10);
  g.world.obstacles.push(box(4, 4, 9, 4, 1));
  assert.equal(visible(g, b, player), false);
  g.time += 0.09;
  trackContact(g, b);
  assert.equal(b.target, null);
  assert.equal(watchPoint(g, b, null), mark);
  g.time += 4;
  assert.equal(watchPoint(g, b, null), null);
});

test("a designation only turns nearby friendlies or the player's squad and cannot pierce a wall", () => {
  const { g, add } = field([box(0, -10, 5, 3, 1)]);
  const mate = add(0, 0, 1),
    rival = add(0, -22),
    far = add(0, 49, 1);
  g.spot = { team: 1, x: 0, y: 1.5, z: -22, until: g.time + 5, hull: false };
  assert.equal(watchPoint(g, mate, null), g.spot);
  assert.equal(watchPoint(g, rival, null), null);
  assert.equal(watchPoint(g, far, null), null);
  assert.equal(acquire(g, mate), null);
  g.world.obstacles.pop();
  assert.equal(acquire(g, mate), rival);
  g.time += 5;
  assert.equal(watchPoint(g, mate, null), null);
});

test("smoke immediately drops an acquired target and charge but isn't a frag", () => {
  const { g, player, add } = field();
  const b = add(0, 0);
  assert.equal(acquire(g, b), player);
  const at = { x: 0, y: 0.3, z: -3 };
  g.grenades.push({
    source: player,
    fuse: 1,
    smoke: true,
    mesh: { position: at },
  });
  assert.equal(hazardEscape(g, b), null);
  g.grenades[0].smoke = false;
  assert.ok(hazardEscape(g, b));
  releaseSmoke(g, { x: 0, y: 0, z: -12 });
  g.time += 1;
  smokeStep(g);
  b.arc = 0.6;
  b.recalled.time = g.time;
  trackContact(g, b);
  assert.equal(b.target, null);
  assert.equal(b.arc, 0);
  assert.equal(acquire(g, b), null);
  g.time += SMOKE_LIFE;
  smokeStep(g);
  assert.equal(acquire(g, b), player);
});

test("pressure finds a reachable shadowed face, moves via normal collision, then peeks when safe", () => {
  const walls = [box(2.7, -2, 3, 2.5, 1)];
  const { g, player, add } = field(walls);
  const nav = createNav(walls, 34, 2),
    b = add(0, 0);
  assert.equal(acquire(g, b), player);
  const preview = seekCover(g, b, player);
  assert.ok(preview);
  assert.equal(
    lineOfSight(sightPoint(g, player), { ...preview, y: 1.12 }, walls),
    false,
  );
  b.pressure = 0.67;
  planManeuver(g, b, nav);
  const cover = b.coverDest;
  assert.equal(cover.kind, "shelter");
  assert.deepEqual([b.x, b.z], [0, 0]);
  assert.equal(
    lineOfSight(sightPoint(g, player), { ...cover, y: 1.12 }, walls),
    false,
  );
  routeTo(g, nav, b, cover);
  for (let i = 0; i < 100; i++) {
    const before = { x: b.x, z: b.z };
    walkRoute(g, b, b.path[0], walls, 1 / 120);
    assert.ok(distance(before, b) < 0.051);
  }
  assert.ok(distance(b, cover) < 0.3);
  b.pressure = 0;
  b.coverTime = 0;
  g.time += 2;
  planManeuver(g, b, nav);
  assert.equal(b.coverDest.kind, "peek");
  assert.ok(
    lineOfSight(sightPoint(g, player), { ...b.coverDest, y: 1.5 }, walls),
  );
});

test("one soldier supports while another bounds. Orders, aid and carrying a case take precedence", () => {
  const { g, add } = field();
  const nav = createNav([], 34, 2);
  const runner = add(2, 1),
    leader = add(-2, 0);
  acquire(g, leader);
  planManeuver(g, leader, nav);
  assert.equal(leader.coverDest.kind, "support");
  assert.equal(runner.coverDest.kind, "bound");
  assert.ok(distance(runner, runner.coverDest) > 6);
  assert.equal(runner.target, null);
  assert.equal(leader.coverTime, runner.coverTime);
  g.player.medic = runner;
  planManeuver(g, runner, nav);
  assert.equal(runner.coverDest, null);
  g.player.medic = null;
  g.signal = { carrier: leader };
  planManeuver(g, leader, nav);
  assert.equal(leader.coverDest, null);
  g.signal = null;
  g.order = { kind: "follow" };
  runner.team = leader.team = 1;
  const foe = add(0, -24, -1);
  assert.equal(acquire(g, leader), foe);
  planManeuver(g, leader, nav);
  assert.equal(runner.coverDest, null);
  assert.equal(leader.coverDest, null);
});

test("a crossing friendly changes target priority, and pressure and range alter the burst", () => {
  const { g, player, add } = field();
  const b = add(0, 0),
    mate = add(0, -8),
    other = add(15, -26, 1);
  assert.equal(acquire(g, b), other);
  mate.alive = false;
  b.target = null;
  assert.equal(acquire(g, b), player);
  const normal = volley(g, b, player, false);
  assert.equal(normal.count, 3);
  assert.ok(volley(g, b, player, true).spread > normal.spread);
  player.z = -42;
  assert.equal(volley(g, b, player, false).count, 2);
  player.z = -8;
  assert.equal(volley(g, b, player, false).count, 4);
  b.pressure = 0.5;
  const pinned = volley(g, b, player, false);
  assert.equal(pinned.count, 2);
  assert.ok(pinned.spread > normal.spread);
  assert.ok(pinned.pause > normal.pause);
  sidestep(g, b, player);
  assert.equal(b.coverDest.kind, "clear");
});

test("a tank waits for smoke and a friendly crossing, but smoke doesn't recall an airborne round", () => {
  const { g, player, add } = field();
  const v = {
    x: 0,
    y: 0,
    z: 0,
    id: "orca",
    chassis: FLEET.orca,
    team: -1,
    ai: true,
    power: freshPower(),
    obstacles: [],
    enabled: true,
  };
  const mate = add(0, -12);
  g.world.fleet.push(v);
  const hits = [];
  const fieldFx = pulseField(g, {
    start() {},
    trail() {},
    impact() {},
    unit(u) {
      hits.push(u);
    },
  });
  fieldFx.step(0.01);
  assert.equal(v.power.casts, 0);
  mate.x = 5;
  const wall = { x: 0, y: 0, z: -12 };
  releaseSmoke(g, wall);
  g.time += 1;
  smokeStep(g);
  fieldFx.step(0.01);
  assert.equal(v.power.casts, 0);
  g.time += SMOKE_LIFE;
  smokeStep(g);
  fieldFx.step(0.01);
  assert.equal(v.power.casts, 0);
  for (let i = 0; i < 180 && !v.power.casts; i++) {
    g.time += 1 / 120;
    fieldFx.step(1 / 120);
  }
  assert.equal(v.power.casts, 1);
  assert.equal(v.report.z, 0);
  releaseSmoke(g, wall);
  g.time += 1;
  smokeStep(g);
  fieldFx.step(0.06);
  assert.deepEqual(hits, [player]);
});

test("an aircraft cannot paint a target hidden inside smoke", () => {
  const { g, add } = field();
  const enemy = add(0, -40);
  const v = { id: "peregrine", altitude: 24, obstacles: [] };
  const fx = pulseField(g, {});
  const origin = { x: 0, y: 24, z: 0 };
  const dir = { x: 0, y: -0.5, z: -Math.sqrt(0.75) };
  assert.equal(fx.paint(v, origin, dir).length, 1);
  releaseSmoke(g, enemy);
  g.time += 1;
  smokeStep(g);
  assert.equal(fx.paint(v, origin, dir).length, 0);
});

test("a firing tank makes riflemen move, not shoot at its armour; the specialist still needs a clear sightline", () => {
  const { g, add, player } = field();
  player.dead = true;
  const v = {
    x: 0,
    y: 0,
    z: -26,
    id: "orca",
    chassis: FLEET.orca,
    team: 1,
    ai: true,
    obstacles: g.world.obstacles,
    enabled: true,
    lastFired: g.time,
  };
  g.world.fleet.push(v);
  const b = add(0, 0),
    specialist = add(3, 0);
  b.column = specialist.column = {};
  specialist.specialist = true;
  specialist.arcAt = 0;
  assert.equal(acquire(g, b), null);
  assert.equal(b.column.contact.kind, "armor");
  planManeuver(g, b, createNav([], 34, 2));
  assert.equal(b.coverDest.kind, "break");
  g.world.obstacles.push(box(1, -12, 7, 4, 1));
  assert.equal(acquire(g, specialist), null);
  g.world.obstacles.pop();
  assert.equal(acquire(g, specialist), v);
});

test("a close signal selects one runner, excludes a medic and spreads the intercept", () => {
  const { g, add } = field();
  g.mode = "signal";
  g.signal = { x: 0, z: 0, side: 0, carrier: null };
  const group = [1, 2, 3, 4, 5].map((z) => add(0, z, 1));
  g.player.medic = group[0];
  const runners = group
    .slice(1)
    .filter((b) => distance(assignGoal(g, b), g.signal) < 1);
  assert.deepEqual(runners, [group[1]]);
  g.signal.side = -1;
  const goals = group.map((b) => assignGoal(g, b));
  assert.equal(new Set(goals.map((a) => a.x)).size, 5);
  assert.equal(goals.filter((a) => a.z < -5).length, 2);
});

test("a tied flag calls in the lead scout but leaves the reserve screening", () => {
  const { g, add } = field();
  g.mode = "conquest";
  g.teamSize = 16;
  const post = { x: 0, z: 0, blue: 1, red: 1, radius: 16 };
  const b = Object.assign(add(0, 22, 1), {
    column: { rank: 0, task: "advance" },
    slot: 3,
    squad: 0,
    post,
  });
  const reserve = { ...b, column: { rank: 1, task: "screen" }, squad: 1 };
  assert.ok(distance(columnGoal(g, b), post) < post.radius);
  assert.ok(distance(columnGoal(g, reserve), post) > post.radius);
  b.z = 8;
  post.blue = 2;
  assert.ok(distance(columnGoal(g, b), post) < post.radius);
  post.blue = 4;
  assert.ok(distance(columnGoal(g, b), post) > post.radius);
});

test("a foot deployment checks the forward sprint past both parked hulls", () => {
  const { g } = field();
  g.mode = "conquest";
  g.teamSize = 16;
  g.player.dead = true;
  g.world.points = largePoints(MAPS.breakwater);
  setupPoints(g, g.world.points);
  const nav = createNav([], 120, 2);
  for (const [id, x, z] of [
    ["orca", 17, 75],
    ["scout", 10, 61],
  ]) {
    const chassis = FLEET[id];
    const v = { x, z, chassis, enabled: true, altitude: 0 };
    g.world.fleet.push(v);
    const shape = box(
      x,
      z,
      chassis.halfWidth * 2,
      chassis.roof,
      chassis.halfLength * 2,
    );
    g.world.mobile.push(shape);
    g.world.obstacles.push(shape);
  }
  for (let i = 1; i <= 24; i++) {
    const at = chooseSpawn(g, nav, 1, 0, true, null, rng(i));
    assert.ok(at);
    const heading = deployHeading(g, at, 1, 0);
    const ahead = {
      x: at.x - Math.sin(heading) * 31,
      z: at.z - Math.cos(heading) * 31,
    };
    assert.ok(nav.clear(at, ahead, g.world.mobile, 0.5));
  }
});

test("riflemen defend against a nearby drop but prioritise an armed threat", () => {
  const { g, add, player } = field();
  const guard = add(0, 0);
  Object.assign(player, { para: true, y: 16, z: -48 });
  assert.equal(acquire(g, guard), null);
  player.z = -14;
  const threat = add(12, -24, 1);
  assert.equal(acquire(g, guard), threat);
  threat.alive = false;
  const delay = guard.reaction;
  assert.equal(acquire(g, guard), player);
  assert.ok(guard.reaction > delay);
});

test("tracked and air crews both confirm a nearby parachute continuously but can engage armed aircraft farther away", () => {
  for (const id of ["orca", "kite"]) {
    const { g, player, add } = field();
    const v = {
      id,
      chassis: FLEET[id],
      x: 0,
      y: 0,
      z: 0,
      altitude: id === "kite" ? 12 : 0,
      ai: true,
      team: -1,
      power: freshPower(),
      enabled: true,
      obstacles: [],
    };
    g.world.fleet.push(v);
    const results = [];
    const fx = pulseField(g, {
      start() {},
      trail() {},
      impact() {},
      unit(u, amount) {
        results.push([u, amount]);
      },
      hull(u, amount) {
        results.push([u, amount]);
      },
    });
    Object.assign(player, { para: true, z: -75, y: 10 });
    const scan = () => {
      g.time += 0.47;
      fx.step(0.47);
    };
    scan();
    scan();
    assert.equal(v.power.casts, 0);
    player.z = -30;
    scan();
    assert.equal(v.power.casts, 0);
    const mate = add(0, -1);
    mate.y = v.chassis.roof * 0.87;
    scan();
    mate.alive = false;
    scan();
    assert.equal(v.power.casts, 0);
    scan();
    assert.equal(v.power.casts, 0);
    scan();
    assert.equal(v.power.casts, 0);
    scan();
    assert.equal(v.power.casts, 1);
    scan();
    assert.equal(results[0][0], player);
    assert.ok(results[0][1] >= 31);
    player.dead = true;
    const craft = {
      ...v,
      id: "kite",
      chassis: FLEET.kite,
      x: 12,
      z: -80,
      y: 18,
      altitude: 18,
      team: 1,
      power: freshPower(),
      dummy: true,
    };
    g.world.fleet.push(craft);
    g.time += 4;
    scan();
    assert.equal(v.power.casts, 1);
    scan();
    assert.equal(v.power.casts, 1);
    scan();
    assert.equal(v.power.casts, 2);
    scan();
    assert.equal(results.at(-1)[0], craft);
  }
});

test("Last Light's reserve checks the console, not the hidden technician; sight and reaction still gate a shot", () => {
  const wall = box(0, -6, 3, 4, 1);
  const { g, player, add } = field([wall]);
  const b = add(0, 0);
  const t = { x: 1, z: -12, work: 0.1 };
  const next = { x: 8, z: -4 };
  b.panelJob = { q: { panel: t }, role: "reserve" };
  g.mode = "breakthrough";
  g.attack = b.team;
  Object.assign(player, { operating: true, z: -12 });
  g.blackout = {};
  assert.equal(watchPoint(g, b, next), next);
  g.blackout.lastLight = true;
  assert.equal(watchPoint(g, b, next), t);
  assert.equal(acquire(g, b), null);
  wall.disabled = true;
  releaseSmoke(g, { x: 0, y: 0, z: -6 });
  g.time += 1;
  smokeStep(g);
  assert.equal(acquire(g, b), null);
  g.time += SMOKE_LIFE;
  smokeStep(g);
  const closer = add(5, -8, 1);
  assert.ok(distance(b, closer) < distance(b, player));
  assert.equal(acquire(g, b), player);
  assert.ok(b.reaction > 0);
  b.recalled = b.target = null;
  t.work = 0;
  player.operating = false;
  assert.equal(watchPoint(g, b, next), next);
  assert.equal(acquire(g, b), closer);
});

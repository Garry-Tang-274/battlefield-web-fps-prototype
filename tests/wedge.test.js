import test from "node:test";
import assert from "node:assert/strict";
import { box, createNav, indexWalls, lineOfSight } from "../src/core.js";
import { sections } from "../src/breach.js";
import { sealAt } from "../src/bellmarket-plan.js";
import { listen } from "../src/hearing.js";
import {
  ARM,
  REACH,
  RECYCLE,
  PRACTICE,
  newWedge,
  stepWedge,
  useWedge,
  wedgePoint,
  wedgeProgress,
  wedgePrompt,
  wedgeReadout,
} from "../src/wedge.js";
import {
  breachTeams,
  approachDoor,
  stepBreachTeam,
} from "../src/breach-team.js";

const eye = { x: 0, y: 1.5, z: 2 },
  north = { x: 0, y: 0, z: -1 };
function setup(parts = [sealAt({ x: 0, z: 0, along: false })], walls = []) {
  const obstacles = indexWalls([...parts.map((p) => p.collider), ...walls]);
  const nav = createNav(obstacles, 20);
  const g = {
    time: 5,
    mode: "conquest",
    stage: 0,
    teamSize: 6,
    player: {
      x: 0,
      z: 2,
      y: 0,
      eye: 1.5,
      grounded: true,
      health: 100,
      invulnerable: 2,
    },
    bots: [],
    targets: [],
    wedge: newWedge(),
    world: {
      fleet: [],
      obstacles,
      barricades: parts,
      cut(item, at, refresh) {
        item.collider.disabled = true;
        item.health = 0;
        refresh(item.collider);
      },
    },
  };
  const press = (a = eye, d = north) => useWedge(g, a, d, nav.refresh);
  const ready = () => {
    g.time += ARM;
    g.player.fieldTime = 0;
    return stepWedge(g);
  };
  return { g, nav, parts, press, ready };
}

test("Stack hints cover the full command range, even without autonomous sappers", () => {
  const { g } = setup();
  g.world.map = { id: "bellmarket" };
  g.bots.push({ team: 1, alive: true, x: 6, z: 0, y: 0 });
  g.mode = "escort";
  assert.equal(breachTeams(g), null);
  const hint = (z) => wedgePrompt(g, { ...eye, z }, north)?.key;
  assert.equal(hint(24), "T");
  assert.equal(hint(24.5), undefined);
  assert.equal(hint(2.15), "8");
  g.order = { kind: "stack" };
  assert.equal(hint(10), undefined);
  assert.equal(hint(4), "8");
  g.order = null;
  g.mode = "training";
  assert.equal(hint(9), undefined);
});

test("The wrist indicator tracks arming, then goes dark on use or loss", () => {
  for (const lost of [true, false]) {
    const { g, press, parts } = setup();
    assert.equal(wedgeProgress(g), null);
    assert.equal(press(), "plant");
    assert.ok(Math.abs(wedgeProgress(g)) < 1e-8);
    g.time += ARM / 2;
    assert.ok(Math.abs(wedgeProgress(g) - 0.5) < 1e-8);
    g.time += ARM;
    assert.equal(stepWedge(g), "armed");
    g.time += 1;
    assert.equal(wedgeProgress(g), 1);
    if (lost) {
      parts[0].collider.disabled = true;
      assert.equal(stepWedge(g), "lost");
    } else {
      g.player.fieldTime = 0;
      assert.equal(press(), "open");
    }
    assert.equal(wedgeProgress(g), null);
  }
});

test("Only the near visible face accepts a Wedge, from either side of either axis", () => {
  for (const along of [false, true])
    for (const s of [-1, 1]) {
      const item = sealAt({ x: 0, z: 0, along });
      const { g, nav, press, ready } = setup([item]);
      const axis = along ? "x" : "z";
      const at = { x: 0, z: 0, y: 1.43, [axis]: s * 2.2 };
      const dir = { x: 0, z: 0, y: 0, [axis]: -s };
      const other = { ...at, [axis]: -s * 2.2 };
      assert.equal(
        wedgePoint(g, { ...at, [axis]: s * (REACH + 0.16) }, dir),
        null,
      );
      assert.equal(wedgePrompt(g, { ...at, [axis]: s * 3 }, dir).key, "8");
      assert.ok(
        !nav.clear(at, other) && !lineOfSight(at, other, g.world.obstacles),
      );
      assert.equal(press(at, dir), "plant");
      assert.ok(Math.abs(g.wedge.placed.at[axis] - s * 0.14) < 1e-6);
      assert.equal(g.wedge.placed.normal[axis], s);
      assert.equal(g.player.invulnerable, 0);
      assert.equal(press(), "busy");
      g.player.fieldTime = 0;
      assert.equal(press(), "arming");
      assert.equal(ready(), "armed");
      assert.equal(stepWedge(g), undefined);
      const snapshot = wedgeReadout(g);
      assert.equal(snapshot.state, "armed");
      snapshot.at.z = 300;
      assert.notEqual(g.wedge.placed.at.z, 300);
      assert.equal(press({ x: 14, y: 1, z: 0 }, north), "open");
      assert.equal(press(), "recycle");
      assert.equal(wedgeReadout(g).readyIn, RECYCLE);
      assert.equal(wedgeReadout(g).panels[0].open, true);
      assert.ok(
        nav.clear(at, other) && lineOfSight(at, other, g.world.obstacles),
      );
      assert.equal(g.wedge.opened, 1);
      g.time += RECYCLE;
      assert.equal(press(at, dir), "aim");
    }
});

test("A plate cannot pass through a wall, a body, a busy hand, a moving vault or Time Trial", () => {
  const wall = box(0, 1, 3, 4, 0.3);
  const { g, press } = setup(undefined, [wall]);
  assert.equal(press(), "aim");
  wall.disabled = true;
  assert.equal(press({ ...eye, x: 2 }), "aim");
  const mate = { x: 0, y: 0, z: 1, team: 1, yaw: 0, alive: true };
  g.bots.push(mate);
  assert.equal(press(), "aim");
  mate.alive = false;
  for (const key of [
    "prepare",
    "operating",
    "ride",
    "vault",
    "slide",
    "rescuing",
    "reloadTime",
    "para",
    "meleeTime",
    "switchTime",
  ]) {
    g.player[key] = true;
    assert.equal(press(), "busy", key);
    g.player[key] = false;
  }
  g.player.swimming = true;
  assert.equal(press(), "ground");
  g.player.swimming = false;
  g.rainline = { equipped: true };
  assert.equal(press(), "busy");
  g.rainline = null;
  g.mode = "challenge";
  assert.equal(press(), "trial");
  assert.equal(wedgePrompt(g, eye, north), null);
  assert.equal(wedgeReadout(g).state, "off");
});

test("Wedge cuts a single low section and does not spread down a sandbag or concrete row", () => {
  for (const sand of [true, false]) {
    const parts = sections(0, 0, 6.75, false, sand);
    const { g, press, ready } = setup(parts);
    g.mode = "training";
    const a = { ...eye, y: 0.82 };
    assert.equal(press(a), "plant");
    assert.equal(g.wedge.placed.at.y, parts[1].collider.maxY);
    assert.equal(ready(), "armed");
    assert.equal(press(), "open");
    assert.deepEqual(
      parts.map((p) => !!p.collider.disabled),
      [false, true, false],
    );
    assert.equal(wedgeReadout(g).readyIn, PRACTICE);
  }
});

test("A lost device spends its own cooldown; death, revival and another blast never duplicate it", () => {
  for (const dead of [false, true]) {
    const { g, press, ready, parts } = setup();
    press();
    ready();
    if (dead) g.player.dead = true;
    else parts[0].collider.disabled = true;
    assert.equal(stepWedge(g), "lost");
    assert.equal(stepWedge(g), undefined);
    g.player.dead = false;
    g.time += 5;
    assert.equal(press(), "recycle");
    assert.equal(g.wedge.opened, 0);
    assert.equal(g.wedge.report, null);
  }
});

test("The breach gives pressure, never HP damage or credit. Hearing points to the hole, not its operator", () => {
  const { g, press, ready } = setup(undefined, [box(0, -2, 8, 4, 0.25)]);
  const actor = (z, team = -1) => ({
    x: 0,
    y: 0,
    z,
    yaw: 0,
    alive: true,
    team,
    health: 100,
  });
  const front = actor(-1),
    back = actor(-3),
    mate = actor(-1, 1),
    far = actor(16);
  g.bots.push(front, back, mate, far);
  press();
  ready();
  g.player.x = 20;
  assert.equal(press(), "open");
  assert.ok(front.pressure > 0.42);
  assert.equal(front.pinnedUntil, undefined);
  assert.ok([back, mate, far, g.player].every((u) => !u.pressure));
  assert.ok(g.bots.every((u) => u.health === 100));
  const ear = { x: 0, y: 1.1, z: 16 };
  const memory = listen(g, far, ear);
  assert.equal(memory.cue, "breach");
  assert.equal(memory.x, 0);
  assert.ok(Math.abs(memory.z) < 1);
  assert.equal(listen(g, mate, ear), null);
  far.recalled = memory;
  assert.equal(listen(g, far, ear), null);
  g.time += 0.6;
  stepWedge(g);
  assert.equal(g.wedge.report, null);
});

function teamFixture(team = 1) {
  const { g, parts, nav } = setup();
  Object.assign(g.player, { x: 10, z: 2 });
  const b = {
    x: 0,
    z: 6,
    y: 0,
    duck: 0,
    role: 1,
    alive: true,
    team,
    yaw: 0,
    path: [
      { x: 4, z: 2 },
      { x: 4, z: -2 },
      { x: 0, z: -6 },
    ],
    dest: { x: 0, z: -6 },
  };
  g.bots.push(b);
  g.sappers = breachTeams(g);
  const kit = g.sappers[team];
  const step = () => stepBreachTeam(g, kit, nav.refresh);
  return { g, nav, b, kit, item: parts[0], step };
}

test("A flanker must walk up, face the seal and finish arming it; both sides have the same limits", () => {
  for (const team of [-1, 1]) {
    const { g, nav, b, kit, item, step } = teamFixture(team);
    approachDoor(g, nav, b);
    assert.equal(kit.task.item, item);
    assert.equal(step(), undefined);
    assert.equal(b.z, 6);
    b.z = b.dest.z;
    b.yaw = Math.PI;
    assert.equal(step(), undefined);
    b.yaw = 0;
    assert.equal(step(), "plant");
    g.time += ARM;
    assert.equal(step(), undefined);
    assert.ok(kit.placed.lit);
    g.time += 0.2;
    assert.equal(step(), "open");
    assert.equal(kit.opened, 1);
    assert.equal(kit.ready, g.time + RECYCLE);
    assert.ok(!b.dest && !b.path.length && !kit.task);
    assert.equal(kit.report.kind, "breach");
    assert.equal(g.wedge.opened, 0);
    assert.equal(item.health, 0);
  }
});
test("only close Blackout guards can cut a shortcut before a hack", () => {
  for (const team of [-1, 1]) {
    const { g, nav, b, item } = teamFixture(team);
    Object.assign(g, { mode: "breakthrough", blackout: {}, front: {} });
    assert.equal(breachTeams(g), null);
    g.front = null;
    g.sappers = breachTeams(g);
    const kit = g.sappers[team];
    const q = { panel: { state: "online" } };
    for (const role of [null, "operator", "reserve"]) {
      b.panelJob = role && { q, role };
      approachDoor(g, nav, b);
      assert.equal(kit.task, null);
    }
    b.panelJob = { q, role: "guard" };
    q.panel.state = "armed";
    approachDoor(g, nav, b);
    assert.equal(kit.task, null);
    q.panel.state = "online";
    approachDoor(g, nav, b);
    assert.equal(kit.task.item, item);
  }
});

test("a live hack or a reassignment interrupts a Blackout breach before it opens", () => {
  for (const event of ["armed", "reserve", "operator"]) {
    const { g, nav, b, item } = teamFixture();
    Object.assign(g, { mode: "breakthrough", blackout: {} });
    g.sappers = breachTeams(g);
    const kit = g.sappers[1];
    b.panelJob = { q: { panel: { state: "online" } }, role: "guard" };
    approachDoor(g, nav, b);
    b.z = b.dest.z;
    assert.equal(stepBreachTeam(g, kit, nav.refresh), "plant");
    if (event === "armed") b.panelJob.q.panel.state = event;
    else b.panelJob.role = event;
    g.time += ARM + 0.3;
    assert.equal(stepBreachTeam(g, kit, nav.refresh), undefined);
    assert.ok(!kit.task && !kit.placed && !item.collider.disabled);
    assert.equal(kit.ready, g.time + RECYCLE);
  }
});

test("Fire, death, explicit orders and an existing player Wedge take priority over a bot shortcut", () => {
  for (const conflict of ["casualty", "contact", "order", "claim"]) {
    const { g, nav, b, kit, item, step } = teamFixture();
    b.id = 1;
    g.order = { kind: "guard" };
    approachDoor(g, nav, b);
    assert.equal(kit.task, null);
    g.order = null;
    approachDoor(g, nav, b);
    b.z = b.dest.z;
    assert.equal(step(), "plant");
    if (conflict === "casualty") b.alive = false;
    if (conflict === "contact") b.target = {};
    if (conflict === "order") g.order = { kind: "follow" };
    if (conflict === "claim") g.wedge.placed = { item };
    g.time += 1;
    assert.equal(step(), undefined);
    assert.ok(!kit.placed && !kit.task && !item.collider.disabled);
    assert.ok(kit.ready > g.time);
  }
});

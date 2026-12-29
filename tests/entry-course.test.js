import test from "node:test";
import assert from "node:assert/strict";
import {
  createCourse,
  courseEvent,
  startEntry,
  stepEntry,
} from "../src/range-course.js";
import {
  entryReadout,
  entryCue,
  entrySeal,
  ENTRY_START,
  EXIT,
  PLATES,
} from "../src/entry-course.js";
import { sealAt, shops, faces } from "../src/bellmarket-plan.js";
import { nextMove } from "../src/pause-report.js";
import { selectSortie } from "../src/sorties.js";

function fixture(best) {
  const g = {
    course: createCourse(false, false, true, best),
    stats: { shots: 2 },
    time: 3,
    player: { ...ENTRY_START, y: 0 },
    targets: PLATES.map((p) => ({
      ...p,
      alive: false,
      model: { group: { visible: false } },
    })),
  };
  return g;
}

test("Both Bellmarket presets keep the weapon and weather; only Entry starts the stopclock course", () => {
  const ui = { weapon: 1, fieldKit: "recon", settings: { rain: true } };
  selectSortie(ui, "rainline");
  assert.ok(ui.rocketDrill);
  assert.equal(selectSortie(ui, "entry"), "bellmarket");
  assert.ok(ui.drill && !ui.rocketDrill);
  assert.equal(ui.teamSize, 6);
  assert.equal(ui.mode, "training");
  assert.equal(ui.assaultRide, "foot");
  assert.equal(ui.weapon, 1);
  assert.equal(ui.fieldKit, "recon");
  assert.ok(!ui.requestDrop && ui.settings.rain);
  assert.equal(selectSortie(ui, "market"), "bellmarket");
  assert.ok(!ui.drill && !ui.rocketDrill);
  assert.equal(ui.mode, "conquest");
  assert.equal(ui.sortie, "market");
  assert.equal(ui.teamSize, 6);
  assert.equal(createCourse(true, false, true).entry, null);
});

test("The race starts on a real breach, ignores skip or other courses and freezes when the last plate and exit are both clear", () => {
  const g = fixture();
  startEntry(g);
  assert.equal(g.course.current, "plant");
  assert.equal(entryReadout(g).elapsed, null);
  assert.equal(courseEvent(g, "skip"), false);
  assert.equal(courseEvent(g, "plate"), false);
  assert.equal(courseEvent(g, "plant"), true);
  g.time = 12;
  startEntry(g);
  assert.ok(g.targets.every((t) => t.alive && t.model.group.visible));
  assert.equal(g.course.current, "clear");
  assert.equal(entryReadout(g).elapsed, 0);
  Object.assign(g.player, EXIT);
  for (const i of [2, 1, 3]) {
    g.targets[i].alive = false;
    g.time += 1;
    g.stats.shots += 3;
    assert.equal(stepEntry(g), false);
  }
  startEntry(g);
  assert.equal(entryReadout(g).down, 3);
  assert.equal(entryReadout(g).shots, 9);
  assert.equal(entryReadout(g).elapsed, 3);
  Object.assign(g.player, ENTRY_START);
  g.time = 17;
  g.stats.shots += 2;
  g.targets[0].alive = false;
  assert.equal(stepEntry(g), false);
  assert.equal(g.course.current, "exit");
  Object.assign(g.player, EXIT, { dead: true });
  assert.equal(stepEntry(g), false);
  g.player.dead = false;
  g.time = 20;
  assert.equal(stepEntry(g), true);
  const read = entryReadout(g);
  assert.equal(read.elapsed, 8);
  assert.equal(read.best, 8);
  assert.equal(read.record, true);
  assert.equal(read.shots, 11);
  assert.match(entryCue(g, null)[2], /11 shots · Last leg 3.00 s/);
  assert.equal(g.course.current, null);
  g.time = 42;
  g.stats.shots++;
  assert.equal(stepEntry(g), false);
  assert.deepEqual(entryReadout(g), read);
  read.finish.x = 444;
  assert.equal(entryReadout(g).finish.x, EXIT.x);
});

test("K resets the run but retains this visit's best. A destroyed starting door explicitly asks for a restart", () => {
  const g = fixture(6.5);
  const knockout = faces(shops[0]).find((f) => f.kind === "seal");
  const panel = sealAt(knockout);
  const other = sealAt({ ...knockout, x: knockout.x + 3 });
  g.world = { barricades: [other, panel] };
  g.wedge = { placed: null };
  assert.ok(entrySeal(panel) && !entrySeal(other));
  assert.equal(entryCue(g, "plant")[3], panel);
  panel.collider.disabled = true;
  assert.match(entryCue(g, "plant")[2], /Press K/);
  assert.deepEqual(nextMove(g), entryCue(g, "plant").slice(1));
  panel.collider.disabled = false;
  g.wedge.placed = { item: other };
  assert.match(entryCue(g, "plant")[2], /Press K/);
  assert.equal(entryReadout(g).elapsed, null);
  courseEvent(g, "plant");
  startEntry(g);
  g.targets.forEach((t) => (t.alive = false));
  Object.assign(g.player, EXIT);
  g.time += 7;
  assert.equal(stepEntry(g), true);
  assert.equal(entryReadout(g).best, 6.5);
  assert.equal(entryReadout(g).record, false);
});

test("The pace line follows the fastest whole run and never a partial run or an exposed array", () => {
  const start = (previous) => {
    const g = fixture(previous);
    courseEvent(g, "plant");
    startEntry(g);
    return g;
  };
  const shoot = (g, i, time) => {
    g.time = g.course.entry.start + time;
    g.targets[i].alive = false;
    stepEntry(g);
  };
  const finish = (g, time) => {
    g.time = g.course.entry.start + time;
    Object.assign(g.player, EXIT);
    assert.equal(stepEntry(g), true);
    return entryReadout(g);
  };
  const first = start();
  for (let i = 0; i < 4; i++) shoot(first, i, i + 1);
  const a = finish(first, 5);
  assert.deepEqual(a.splits, [1, 2, 3, 4]);
  assert.equal(a.difference, null);
  a.splits[0] = 0;
  const second = start(first.course.entry);
  shoot(second, 2, 0.75);
  assert.equal(entryReadout(second).difference, -0.25);
  shoot(second, 0, 1.5);
  shoot(second, 1, 3);
  shoot(second, 3, 4.5);
  assert.equal(entryReadout(second).difference, 0.5);
  const b = finish(second, 5.75);
  assert.equal(b.difference, 0.75);
  assert.equal(b.best, 5);
  const third = start(second.course.entry);
  shoot(third, 2, 0.5);
  assert.equal(entryReadout(third).difference, -0.5);
  const fourth = start(third.course.entry);
  assert.deepEqual(fourth.course.entry.pace, [1, 2, 3, 4]);
  for (let i = 0; i < 4; i++) shoot(fourth, i, i + 0.5);
  assert.equal(finish(fourth, 4.75).difference, -0.25);
  const fifth = start(fourth.course.entry);
  assert.deepEqual(fifth.course.entry.pace, [0.5, 1.5, 2.5, 3.5]);
});

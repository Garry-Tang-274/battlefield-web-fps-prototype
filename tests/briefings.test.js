import test from "node:test";
import assert from "node:assert/strict";
import { createCourse, courseEvent } from "../src/range-course.js";
import { SORTIES, selectSortie } from "../src/sorties.js";
import { newRound } from "../src/modes.js";

test("briefings reset conflicting deployment choices while leaving weapon, field kit and other settings alone", () => {
  const ui = {
    settings: { dusk: false, rain: true },
    assaultRide: "bison",
    weapon: 2,
    attack: -1,
    fieldKit: "tech",
  };
  assert.equal(selectSortie(ui, "__proto__"), false);
  assert.equal(ui.attack, -1);
  for (const id of [
    "wind",
    "first",
    "ember",
    "steel",
    "wind",
    "ember",
    "first",
  ]) {
    const map = selectSortie(ui, id);
    const g = newRound(ui.mode, ui.attack, ui.teamSize, map);
    assert.equal(ui.attack, 1);
    assert.equal(ui.fieldKit, "tech");
    assert.equal(ui.weapon, 2);
    assert.ok(ui.settings.rain);
    assert.equal(ui.drill, id === "first");
    assert.equal(ui.requestDrop, id === "ember");
    assert.equal(ui.blackout, id === "ember");
    assert.equal(g.mode, SORTIES[id].mode);
    assert.equal(ui.assaultRide, { wind: "kite", steel: "orca" }[id] ?? "foot");
    assert.equal(ui.settings.dusk, id === "wind" || id === "ember");
    assert.equal(ui.teamSize, id === "steel" || id === "ember" ? 32 : 16);
    assert.equal(
      map,
      { steel: "railhead", ember: "floodgate" }[id] ?? "breakwater",
    );
  }
});
test("Cut & Run clears the previous sortie and opens a 16v16 foot race at Bellmarket", () => {
  const ui = { settings: { dusk: true }, weapon: 2, fieldKit: "tech" };
  for (const previous of ["lastlight", "rainline", "wind", "ember"]) {
    selectSortie(ui, previous);
    const map = selectSortie(ui, "relay");
    assert.equal(map, "bellmarket");
    assert.equal(ui.mode, "signal");
    assert.equal(ui.teamSize, 16);
    assert.equal(ui.attack, 1);
    assert.equal(ui.axis, 0);
    assert.equal(ui.assaultRide, "foot");
    assert.ok(!ui.settings.dusk && !ui.requestDrop);
    assert.ok(!ui.blackout && !ui.lastLight && !ui.drill && !ui.rocketDrill);
    assert.equal(ui.weapon, 2);
    assert.equal(ui.fieldKit, "tech");
    const round = newRound(ui.mode, ui.attack, ui.teamSize, map);
    assert.ok(round.signal);
    assert.equal(round.goal, 3);
  }
  selectSortie(ui, "lastlight");
  assert.ok(ui.lastLight && ui.blackout);
  assert.equal(ui.attack, -1);
  assert.equal(ui.teamSize, 6);
});
test("the launcher lesson and Iron Tide select different full fields without leaking their flags", () => {
  const ui = { settings: { dusk: true }, assaultRide: "squall" };
  assert.equal(selectSortie(ui, "rainline"), "shipbreak");
  assert.ok(ui.drill && ui.rocketDrill && !ui.settings.dusk);
  assert.equal(ui.assaultRide, "foot");
  assert.equal(ui.mode, "training");
  const g = { course: createCourse(ui.teamSize > 6, ui.rocketDrill), time: 0 };
  assert.equal(courseEvent(g, "armor"), false);
  for (const key of ["drone", "salvo", "direct"]) {
    assert.equal(g.course.current, key);
    assert.equal(courseEvent(g, key), true);
    assert.equal(courseEvent(g, key), false);
  }
  assert.equal(g.course.current, null);
  assert.equal(selectSortie(ui, "tide"), "shipbreak");
  assert.ok(!ui.drill && !ui.rocketDrill && ui.settings.dusk);
  assert.equal(ui.mode, "broadside");
  assert.equal(ui.teamSize, 32);
  selectSortie(ui, "rainline");
  selectSortie(ui, "first");
  assert.ok(ui.drill && !ui.rocketDrill);
  assert.deepEqual(createCourse(false, true).steps, [
    "plate",
    "smoke",
    "slide",
  ]);
});
test("the full range counts real tasks once, even when completed out of order", () => {
  const g = { course: createCourse(true), time: 12 };
  const c = g.course;
  assert.equal(c.current, "plate");
  assert.equal(courseEvent(g, "slide"), false);
  assert.equal(courseEvent(g, "slide"), false);
  assert.equal(courseEvent(g, "coax"), false);
  assert.equal(c.done.size, 1);
  assert.ok(courseEvent(g, "plate"));
  assert.equal(c.current, "armor");
  assert.ok(courseEvent(g, "armor"));
  assert.ok(courseEvent(g, "smoke"));
  assert.equal(c.current, "board");
  assert.ok(courseEvent(g, "board"));
  assert.equal(courseEvent(g, "coax"), false);
  g.time = 60;
  assert.equal(courseEvent(g, "coax"), true);
  assert.equal(c.current, null);
  assert.equal(c.skipped, 0);
  assert.equal(c.changed, 60);
  assert.equal(courseEvent(g, "skip"), false);
  assert.equal(c.done.size, 6);
});
test("skipping a drill cannot award completion; close range never demands an unavailable tank", () => {
  assert.equal(courseEvent({}, "plate"), false);
  const g = { course: createCourse(false), time: 0 };
  assert.equal(courseEvent(g, "armor"), false);
  assert.equal(courseEvent(g, "coax"), false);
  assert.ok(courseEvent(g, "skip"));
  assert.equal(g.course.current, "smoke");
  assert.ok(courseEvent(g, "smoke"));
  assert.ok(courseEvent(g, "slide"));
  assert.equal(g.course.current, null);
  assert.equal(g.course.skipped, 1);
  assert.equal(g.course.done.size - g.course.skipped, 2);
});

test("Last Light is a 6v6 Blackout defence, not a persistent setting", () => {
  const ui = { settings: { dusk: true }, weapon: 2, fieldKit: "tech" };
  for (const next of ["ember", "entry", "market", "tide"]) {
    assert.equal(selectSortie(ui, "lastlight"), "shipbreak");
    assert.equal(ui.teamSize, 6);
    assert.ok(ui.lastLight && ui.blackout && !ui.drill && !ui.requestDrop);
    assert.equal(ui.mode, "breakthrough");
    assert.equal(ui.attack, -1);
    assert.equal(ui.assaultRide, "foot");
    assert.equal(ui.weapon, 2);
    assert.equal(ui.fieldKit, "tech");
    assert.ok(!ui.settings.dusk);
    selectSortie(ui, next);
    assert.equal(ui.lastLight, false);
    assert.equal(ui.attack, 1);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { Feedback } from "../src/feedback.js";
import { Interface } from "../src/ui.js";

test("first graze, incoming hit and suppression paint together before play without leaking into a match", async (t) => {
  function element() {
    const names = new Set();
    return {
      style: {},
      classList: {
        contains: (name) => names.has(name),
        add: (...list) => list.forEach((name) => names.add(name)),
        toggle: (name, state) => (state ? names.add(name) : names.delete(name)),
      },
    };
  }
  const nodes = {};
  const byId = (id) => (nodes[id] ??= element());
  const previous = globalThis.document;
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  globalThis.document = { getElementById: byId };
  const arcs = [element(), element(), element()];
  byId("damageDirection").children = arcs;
  const game = Object.freeze({
    player: Object.freeze({ yaw: 0.5, pressure: 0 }),
    time: 0,
    phase: "menu",
    combat: Object.freeze({ last: -99, chain: 0 }),
  });
  const ui = Object.assign(Object.create(Interface.prototype), {
    feed: [],
    feedback: new Feedback({ shake: 1 }),
    project(g) {
      this.feedback.project(g.player.yaw, "");
    },
    update(dt, g) {
      this.feedback.step(dt, g);
      byId("nearFire").style.opacity = g.player.pressure;
    },
  });
  let primed = false;
  await ui.warmHud(game, async () => {
    assert.ok(nodes.hud.inert && !nodes.hud.classList.contains("hidden"));
    if (!(nodes.nearFire.style.opacity > 0)) return;
    const painted = arcs.filter((a) => !a.hidden && a.style.opacity > 0);
    assert.equal(painted.length, 2);
    assert.equal(painted.filter((a) => a.classList.contains("near")).length, 1);
    assert.notEqual(painted[0].style.transform, painted[1].style.transform);
    primed = true;
  });
  assert.ok(primed);
  assert.ok(!nodes.hud.inert && nodes.hud.classList.contains("hidden"));
  assert.ok(arcs.every((a) => a.hidden));
  assert.equal(nodes.nearFire.style.opacity, 0);
  assert.equal(ui.damageTime, 0);
});

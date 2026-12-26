import test from "node:test";
import assert from "node:assert/strict";
import { Feedback } from "../src/feedback.js";

function fixture(t) {
  const nodes = {};
  const byId = (id) => (nodes[id] ??= element());
  function element() {
    const names = new Set();
    return {
      children: [],
      style: {
        setProperty(key, value) {
          this[key] = value;
        },
      },
      classList: {
        contains: (name) => names.has(name),
        toggle: (name, state) => (state ? names.add(name) : names.delete(name)),
      },
    };
  }
  const previous = globalThis.document;
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  globalThis.document = { getElementById: byId };
  byId("chainGauge").firstElementChild = element();
  byId("damageDirection").children = [element(), element(), element()];
  const feedback = new Feedback({ shake: 0 });
  const g = {
    time: 0,
    phase: "active",
    player: { dead: false },
    combat: { last: 0, chain: 0 },
  };
  function step(dt) {
    g.time += dt;
    feedback.step(dt, g);
  }
  return { feedback, step, g, nodes };
}

test("alternating contacts and splash effects keep the elimination number paired with its marker", (t) => {
  const { feedback: f, step, nodes: n } = fixture(t);
  const a = {},
    b = {};
  f.hit(false, false, "unit", 28, a);
  f.hit(false, false, "hull", 50, b);
  step(0.1);
  f.hit(true, true, "unit", 72, a);
  f.hit(false, false, "hull", 60, b);
  assert.equal(n.damageTally.textContent, "100");
  assert.ok(!n.damageTally.classList.contains("hull"));
  assert.ok(
    n.hitmarker.classList.contains("kill") &&
      n.hitmarker.classList.contains("precision"),
  );
  step(0.22);
  f.hit(false, false, "hull", 32, b);
  assert.equal(n.damageTally.textContent, "142");
  assert.ok(n.damageTally.classList.contains("hull"));
  assert.ok(!n.hitmarker.classList.contains("kill"));
  f.hit(false, false, "unit", 19, a);
  assert.equal(n.damageTally.textContent, "19");
  step(0.61);
  f.hit(false, false, "hull", 12, b);
  assert.equal(n.damageTally.textContent, "12");
  f.hit(true, false, "plate", 1, a);
  assert.equal(n.damageTally.textContent, "");
  f.reset();
  f.hit(false, false, "hull", 13, b);
  assert.equal(n.damageTally.textContent, "13");
});

test("damage segments use applied damage, stay paired with a penetrating kill, and freeze with zero shake", (t) => {
  const { feedback: f, step, nodes: n } = fixture(t);
  const a = {},
    b = { chassis: { health: 680 } };
  f.hit(false, false, "hull", 136, b);
  const tally = n.damageTally;
  assert.equal(tally.style["--damage"], "20.0%");
  f.hit(false, false, "unit", 21, a);
  step(0.11);
  f.hit(true, true, "unit", 79, a, true);
  f.hit(false, false, "hull", 136, b);
  step(0.05);
  assert.equal(tally.style["--previous"], "21.0%");
  assert.equal(tally.style["--damage"], "100.0%");
  assert.ok(
    tally.classList.contains("through") &&
      n.hitmarker.classList.contains("through"),
  );
  assert.equal(n.hitmarker.style["--release"], 1);
  const opacity = n.hitmarker.style["--echo"];
  step(0);
  assert.equal(n.hitmarker.style["--echo"], opacity);
  step(0.21);
  assert.equal(n.hitmarker.style["--echo"], 0);
  f.hit(false, false, "hull", 42, b);
  assert.equal(tally.style["--previous"], "40.0%");
  assert.ok(
    !tally.classList.contains("through") &&
      !n.hitmarker.classList.contains("through"),
  );
});

test("compass arcs merge near bearings, follow the view and expire on the match clock", (t) => {
  const { feedback: f, step, g, nodes: n } = fixture(t);
  const [left, right, spare] = n.damageDirection.children;
  f.incoming(1);
  f.incoming(1.1);
  f.incoming(-1.2);
  g.combat.chain = 2;
  step(0.3);
  f.project(-1.1, "0px 0px");
  assert.equal(left.style.transform, "rotate(0rad)");
  assert.ok(!left.hidden && !right.hidden && spare.hidden);
  assert.equal(n.chainGauge.firstElementChild.textContent, "×2");
  assert.ok(n.chainGauge.classList.contains("multi"));
  step(0);
  assert.equal(n.chainGauge.style["--remaining"], 1 - 0.3 / 4);
  step(0.6);
  assert.ok(left.hidden && right.hidden && !n.chainGauge.hidden);
  step(3.1);
  assert.ok(n.chainGauge.hidden);
});

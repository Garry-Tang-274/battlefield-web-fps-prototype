import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD } from "../src/config.js";
import {
  newRound,
  setupPoints,
  tickRound,
  HOLD_SECONDS,
} from "../src/modes.js";
import { startBlackout, REACH } from "../src/blackout.js";
import { MAPS } from "../src/maps.js";
import { assaultPoints } from "../src/theatre.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { maps, rainfall } = await import("../src/art.js?rev=" + BUILD);
const { HALYARD } = await import("../src/signal-mast.js?rev=" + BUILD);
const { objective, showObjective } = await import("../src/objectives.js");

test.before(() => {
  for (const key of ["patina", "patina-nr", "glow", "smoke"])
    maps.set(key, new T.Texture());
  const context = {
    fillRect() {},
    fillText() {},
    setLineDash() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
  };
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
});
test.after(() => {
  delete globalThis.document;
});

function match(mode, size = 6, side = 1) {
  const root = new T.Group(),
    map = MAPS.railhead;
  const points = (size === 6 ? map.points : assaultPoints(map)).map((p) =>
    objective(root, p, p.id === "D"),
  );
  const g = {
    ...newRound(mode, side, size, map),
    phase: "active",
    time: 0,
    world: { points },
    bots: [],
    player: { x: 0, y: 0, z: 78, dead: true },
    camera: new T.PerspectiveCamera(),
  };
  setupPoints(g, points);
  const paint = () => {
    for (const q of points) showObjective(g, q);
  };
  paint();
  const step = (dt) => {
    g.time += dt;
    const e = tickRound(g, dt);
    paint();
    return e;
  };
  const add = (point, team) =>
    g.bots.push({ x: point.x, y: 0, z: point.z, team, alive: true });
  return { g, paint, step, add, points };
}

test("close conquest lowers the old colours, holds in a tie, then confirms the new owner", () => {
  const {
    g,
    points: [, , q],
    step,
    add,
  } = match("conquest");
  const full = q.cloth.position.y,
    red = q.cloth.material.color.clone();
  add(q, 1);
  step(4.5);
  const halfway = q.cloth.position.y;
  assert.ok(halfway < full && q.cloth.material.color.equals(red));
  assert.equal(q.arc.geometry.drawRange.count, q.arc.geometry.index.count / 2);
  add(q, -1);
  step(2);
  assert.ok(q.contested && q.mast.lamps.material.color.g > red.g);
  assert.equal(q.cloth.position.y, halfway);
  g.bots.pop();
  step(4.5);
  assert.ok(!q.owner && q.cloth.position.y < halfway && !q.arc.visible);
  step(4.5);
  assert.equal(q.cloth.position.y, halfway);
  assert.ok(!q.owner && q.arc.visible);
  assert.equal(step(4.5).type, "capture");
  assert.equal(q.cloth.position.y, full);
  assert.ok(!q.arc.visible && q.cloth.material.color.g > red.g);
  const normal = q.ring.material.opacity;
  step(0.27);
  assert.ok(q.ring.material.opacity > normal);
  step(2);
  assert.equal(q.ring.material.opacity, normal);
});

test("the short front commits the new colours only after the whole push, on either side", () => {
  for (const team of [-1, 1]) {
    const {
      points: [a, b],
      add,
      step,
    } = match("breakthrough", 6, team);
    const high = a.cloth.position.y;
    add(a, team);
    step(5.5);
    const halfway = a.cloth.position.y;
    step(5.4);
    assert.ok(
      a.cloth.position.y < halfway && halfway < high && a.owner === -team,
    );
    assert.equal(step(0.11).type, "advance");
    assert.ok(
      a.flag.visible && !a.ring.visible && b.ring.visible && a.owner === team,
    );
    assert.ok(a.cloth.position.y < halfway);
    step(1.3);
    assert.equal(a.cloth.position.y, high);
  }
});

test("the shared clock replaces pressure and only taken posts signal behind the line", () => {
  const {
    points: [a, b, c, d],
    add,
    step,
  } = match("breakthrough", 32);
  add(a, 1);
  add(b, 1);
  step(15.1);
  assert.ok(a.owner === 1 && a.smoke.visible && !c.smoke.visible);
  step(HOLD_SECONDS / 2);
  assert.ok(a.arc.visible && b.arc.visible);
  assert.equal(a.arc.geometry.drawRange.count, a.arc.geometry.index.count / 2);
  assert.equal(step(HOLD_SECONDS / 2).type, "advance");
  assert.ok(a.flag.visible && !a.ring.visible && a.smoke.visible);
  assert.ok(!c.flag.visible && d.ring.visible);
  step(11);
  assert.ok(!a.smoke.visible && a.flag.visible);
});

test("a shared mast never replaces the blackout terminal or leaks a ring transform on replay", () => {
  const { g, paint, points } = match("breakthrough", 32);
  const [q] = points;
  q.socket = { x: q.x - 2, y: 0.11, z: q.z + 1.5 };
  startBlackout(g);
  q.panel.work = 0.5;
  paint();
  assert.ok(points.every((p) => !p.flag.visible));
  assert.deepEqual(q.ring.position.toArray(), [
    q.panel.x,
    q.panel.y + 0.058,
    q.panel.z,
  ]);
  assert.equal(q.ring.scale.x, REACH / q.radius);
  assert.equal(q.arc.geometry.drawRange.count, q.arc.geometry.index.count / 2);
  q.panel.state = "off";
  paint();
  assert.ok(!q.ring.visible && !q.flag.visible);
  g.blackout = null;
  setupPoints(g, points);
  paint();
  assert.ok(q.flag.visible && !q.smoke.visible && !q.arc.visible);
  assert.deepEqual(q.ring.position.toArray(), [q.x, 0.048, q.z]);
  assert.equal(q.ring.scale.x, 1);
  g.phase = "menu";
  paint();
  assert.ok(points.every((p) => !p.flag.visible && !p.ring.visible));
});

test("gusts keep the hoist on its line and clear of infantry and shed roofs", () => {
  const {
    g,
    points: [a, b, , d],
  } = match("conquest", 32);
  assert.equal(a.mast.near, b.mast.near);
  assert.notEqual(
    a.mast.lamps.geometry.drawRange,
    b.mast.lamps.geometry.drawRange,
  );
  for (const q of [a, d]) {
    const { geometry, scale, position } = q.cloth,
      v = geometry.attributes.position;
    const stride = geometry.parameters.widthSegments + 1;
    g.camera.position.copy(q.flag.position);
    for (let i = 0; i < 80; i++) {
      g.time += 0.177;
      q.progress = i % 2;
      rainfall.value = i % 3 === 0 ? 1 : 0;
      showObjective(g, q);
      for (let k = 0; k < v.count; k++) {
        const y = v.getY(k) * scale.y + position.y;
        assert.ok(y > 1.9 && y < q.glow.position.y);
        if (k % stride === 0) {
          assert.ok(
            Math.abs(v.getX(k) * scale.x + position.x - HALYARD) < 1e-6,
          );
          assert.equal(v.getZ(k), 0);
        }
      }
    }
    g.camera.position.x += 130;
    const version = v.version;
    showObjective(g, q);
    assert.equal(version, v.version);
    assert.equal(q.mast.frame.geometry, q.mast.far);
  }
  rainfall.value = 0;
});

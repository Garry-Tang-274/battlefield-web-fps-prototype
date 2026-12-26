import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { FLARE_BURN, releaseFlares, reactToCharge } from "../src/decoys.js";
import { FLEET } from "../src/vehicles.js";
import { box, surfaceHeight } from "../src/core.js";
import { WATER } from "../src/theatre.js";

globalThis.window = globalThis;
const { flareView } = await import("../src/flare-view.js");
function aircraft(id = "kite", pose = {}) {
  return {
    id,
    enabled: true,
    power: { decoys: null },
    chassis: FLEET[id],
    team: 1,
    x: 0,
    z: 0,
    y: 31,
    yaw: 0,
    altitude: 31,
    speed: 0,
    airDrift: 0,
    vertical: 0,
    ...pose,
  };
}
function fixture(fleet, colliders = []) {
  const scene = new THREE.Scene();
  const project = flareView(scene);
  const g = { world: { fleet, colliders }, phase: "active", bots: [], time: 0 };
  const mesh = scene.children[0];
  const geom = mesh.geometry;
  const { startPoint, endPoint, shape } = geom.attributes;
  function draw(t) {
    g.time = t;
    project(g);
    assert.equal(mesh.visible, geom.instanceCount > 0);
    assert.ok(geom.instanceCount <= shape.count);
    const heads = [];
    for (let i = 0; i < geom.instanceCount; i++) {
      for (const attr of [startPoint, endPoint]) {
        const p = new THREE.Vector3().fromBufferAttribute(attr, i);
        assert.ok(p.toArray().every(Number.isFinite));
        assert.ok(p.y >= Math.max(WATER, surfaceHeight(p.x, p.z)));
      }
      if (shape.getY(i) < 0)
        heads.push(new THREE.Vector3().fromBufferAttribute(endPoint, i));
    }
    return heads;
  }
  return { g, mesh, draw };
}

test("three audible beats open mirrored ports; flight paths survive turns, pause and a lost hull", () => {
  for (const id of ["petrel", "kite", "osprey", "peregrine"]) {
    const v = aircraft(id, { yaw: Math.PI / 2, speed: FLEET[id].top });
    const { g, mesh, draw } = fixture([v]);
    draw(0);
    assert.equal(mesh.visible, false);
    const { pack } = releaseFlares(g, v);
    Object.freeze(pack);
    const [left, right] = draw(0);
    assert.ok(left.x > 0 && left.z > 0 && left.z === -right.z);
    assert.equal(draw(0.154).length, 2);
    assert.equal(draw(0.156).length, 4);
    assert.equal(draw(0.319).length, 4);
    assert.equal(draw(0.321).length, 6);
    const mid = draw(0.65);
    assert.ok(mid[0].z > left.z && mid[0].x < left.x);
    v.x = 111;
    v.yaw = 0;
    v.destroyed = true;
    v.power.decoys = null;
    g.paused = true;
    assert.deepEqual(draw(0.65), mid);
    g.paused = false;
    assert.ok(draw(1.7)[0].y < mid[0].y);
    assert.equal(draw(FLARE_BURN + 0.01).length, 0);
    assert.ok(mesh.visible); // Smoke first, then a completely idle pass.
    draw(FLARE_BURN + 1.6);
    assert.equal(mesh.visible, false);
  }
});

test("the AI warning receiver and pilots share one bounded batch, cleared on return", () => {
  const fleet = ["petrel", "kite", "osprey", "peregrine", "kite", "kite"].map(
    (id, i) => aircraft(id, { ai: i > 3, speed: i * 6 }),
  );
  const { g, mesh, draw } = fixture(fleet);
  for (const v of fleet) {
    if (v.ai) {
      g.bots.push({ team: -1, alive: true, target: v, arc: 0.69 });
      assert.ok(reactToCharge(g, v));
    } else assert.ok(releaseFlares(g, v));
  }
  assert.equal(draw(1.55).length, 36);
  g.phase = "menu";
  draw(1.55);
  assert.equal(mesh.visible, false);
  for (const v of fleet) v.power.decoys = null;
  g.phase = "active";
  const version = mesh.geometry.attributes.shape.version;
  draw(0);
  draw(1);
  assert.equal(mesh.geometry.attributes.shape.version, version);
});

test("embers die at the first wall, shoreline or ridge, never resurfacing from below", () => {
  for (const [x, z] of [
    [0, 0],
    [133, 66],
    [245, -258],
  ]) {
    const y = Math.max(surfaceHeight(x, z), WATER) + 4;
    const v = aircraft("kite", { x, y, z, altitude: 4, vertical: -2 });
    const { g, mesh, draw } = fixture(
      [v],
      [box(x + 4, z + 4, 0.18, 30, 23, -2)],
    );
    releaseFlares(g, v);
    for (let t = 0; t < 3.8; t += 0.04)
      assert.ok(draw(t).every((p) => p.x < x + 4));
    assert.equal(mesh.visible, false);
  }
});

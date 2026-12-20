import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { sections } from "../src/breach.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { barrierBase, barrierHeight, markRun, roadShell } = await import(
  "../src/road-kit.js"
);
const { scar } = await import("../src/breach-view.js");
const { batchScenery } = await import("../src/scenery.js");

test("inventory paint stays on its bay, facing out on both ends, without touching collision data", () => {
  const caps = new Set();
  for (const along of [false, true]) {
    for (const width of [4.5, 7, 12]) {
      for (let x = -8; x <= 8; x++) {
        const pieces = sections(x, 4, width, along);
        const clean = structuredClone(pieces);
        markRun(pieces);
        const coats = pieces.map((s) => s.coat);
        caps.add(coats[0]);
        assert.equal(coats.at(-1), coats[0] + 4);
        const inside = coats.slice(1, -1);
        assert.ok(inside.every((k) => k >= 0 && k < 4));
        assert.ok(inside.filter((k) => k >= 2).length <= 1);
        markRun(pieces);
        assert.deepEqual(
          pieces.map((s) => s.coat),
          coats,
        );
        for (const piece of pieces) delete piece.coat;
        assert.deepEqual(pieces, clean);
      }
    }
  }
  assert.deepEqual(caps, new Set([4, 5, 6, 7]));
});

test("the far shell keeps the unit-box budget, sits on the pavement and tapers below the lifting eyes", () => {
  const g = roadShell();
  assert.equal(roadShell(), g);
  assert.equal(g.index.count, 12 * 3);
  const { position: p, uv, uv2, normal } = g.attributes;
  assert.equal(p.count, 24);
  assert.equal(uv2, uv);
  assert.ok(uv.array.every((v) => v > 0 && v < 1));
  let top = 0,
    base = 0;
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i);
    const n = new T.Vector3().fromBufferAttribute(normal, i);
    assert.ok(Math.abs(n.length() - 1) < 1e-6 && v.dot(n) > 0);
    assert.ok(Math.abs(v.x) <= 0.5 && Math.abs(v.z) <= 0.5);
    const h = barrierBase + (0.5 + v.y * 0.97) * barrierHeight;
    if (v.y > 0) {
      assert.ok(h > 0.97 && h < 1.04);
      top = Math.max(top, Math.abs(v.z));
    } else {
      assert.ok(h < 0 && h >= barrierBase);
      base = Math.max(base, Math.abs(v.z));
    }
  }
  assert.ok(top < base * 0.7);
  assert.equal(barrierBase + barrierHeight, 1.15);
});

test("compaction, damage and a subsequent reset update the same paint slot on each axis", (t) => {
  const original = globalThis.document;
  t.after(() => {
    if (original) globalThis.document = original;
    else delete globalThis.document;
  });
  const noop = () => {};
  const context = new Proxy(
    { createRadialGradient: () => ({ addColorStop: noop }) },
    { get: (target, key) => target[key] ?? noop },
  );
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
  for (const along of [false, true]) {
    const pieces = sections(0, 0, 7, along);
    markRun(pieces);
    const root = new T.Group(),
      camera = new T.PerspectiveCamera();
    const geometry = new T.BoxGeometry(),
      material = new T.MeshStandardMaterial();
    for (const [i, item] of pieces.entries()) {
      const mesh = new T.Mesh(geometry, material);
      mesh.position.copy(item);
      mesh.userData = { coverIndex: i, detail: "near" };
      root.add(mesh);
    }
    const select = batchScenery(root, pieces, true, scar);
    assert.equal(root.children.length, 1);
    const [batch] = root.children;
    assert.notEqual(batch.material, material);
    assert.equal(batch.geometry, geometry);
    select(camera, true, 0);
    const attr = batch.instanceColor;
    const initial = attr.array.slice();
    const sign = along ? -1 : 1;
    for (const [i, p] of pieces.entries())
      assert.equal(attr.getZ(i), sign * (p.coat + 1));
    pieces[0].collider.disabled = true;
    pieces[1].health = pieces[1].max * 0.5;
    pieces[1].hit = { x: 0.125, y: 0.75, z: 0.375 };
    select(camera, true, 1);
    assert.equal(batch.count, 2);
    assert.equal(attr.getX(0), along ? 0.375 : 0.125);
    assert.equal(attr.getY(0), 0.75);
    assert.equal(attr.getZ(0), initial[5] + sign * 0.25);
    assert.equal(attr.getZ(1), initial[8]);
    const version = attr.version;
    select(camera, true, 2);
    assert.equal(attr.version, version);
    pieces[0].collider.disabled = false;
    pieces[1].health = pieces[1].max;
    pieces[1].hit = null;
    select(camera, true, 3);
    assert.equal(batch.count, 3);
    assert.deepEqual(attr.array, initial);
  }
});

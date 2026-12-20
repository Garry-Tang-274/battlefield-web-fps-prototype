import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { firingRange } = await import("../src/range-view.js");
const { batchScenery } = await import("../src/scenery.js");

test("the range leaves the island airspace and firing lanes open, with markers and rails at surveyed positions", (t) => {
  const original = globalThis.document;
  t.after(() => {
    if (original) globalThis.document = original;
    else delete globalThis.document;
  });
  const labels = [];
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const context = new Proxy(
    {
      createRadialGradient: gradient,
      createLinearGradient: gradient,
      measureText: (s) => ({ width: s.length * 33 }),
      fillText: (s) => {
        if (s === "LINE" || / M$/.test(s)) labels.push(s);
      },
    },
    { get: (target, key) => target[key] ?? noop },
  );
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
  const root = new T.Group();
  firingRange(root, { value: 0 });
  root.updateMatrixWorld(true);
  const signs = [],
    rails = [],
    panels = new Set();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const { min, max } = new T.Box3().setFromObject(m);
    const side =
      min.x >= -74.46 && max.x <= -73.54 && min.z >= -26.1 && max.z <= 50.1;
    const rear =
      min.z >= -26.46 && max.z <= -25.54 && min.x >= -74.1 && max.x <= -55.9;
    if (!side && !rear) {
      // Nothing in the lanes can protrude into the feet of a sliding target.
      assert.ok(
        min.x >= -73 && max.x <= -57 && min.z >= -23.5 && max.z <= 49.5,
      );
      assert.ok(max.y < 0.0755);
      if (min.y > 0) rails.push({ min, max });
      return;
    }
    assert.ok(max.y <= (rear ? 4.065 : 2.865));
    if (m.geometry.type !== "PlaneGeometry") return;
    if (m.material.customProgramCacheKey() === "packed") panels.add(m.material);
    else if (side) signs.push((min.z + max.z) / 2);
  });
  assert.deepEqual(labels, [
    "LINE",
    "10 M",
    "20 M",
    "30 M",
    "40 M",
    "50 M",
    "60 M",
  ]);
  assert.deepEqual(signs, [44, 34, 24, 14, 4, -6, -16]);
  assert.equal(rails.length, 8);
  for (const [x, z, sweep] of [
    [-65, 25, 3.8],
    [-70, 10, 1.51],
    [-60, 0, 1.45],
    [-65, -16, 5.65],
  ]) {
    for (const side of [-1, 1]) {
      const row = z + side * 0.18;
      const rail = rails.find(({ min, max }) => row >= min.z && row <= max.z);
      assert.ok(
        rail && rail.min.x <= x - sweep - 0.3 && rail.max.x >= x + sweep + 0.3,
      );
    }
  }
  batchScenery(root, null, true);
  const liners = root.children.filter((m) => panels.has(m.material));
  assert.equal(liners.length, 1);
  assert.equal(liners[0].geometry.index.count, (30 + 8) * 6);
});

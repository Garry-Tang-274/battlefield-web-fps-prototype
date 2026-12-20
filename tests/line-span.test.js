import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD } from "../src/config.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { span, spanMaterial } = await import("../src/line-span.js?rev=" + BUILD);
const { batchScenery, cable, group } = await import("../src/scenery.js");
const { wires } = await import("../src/outpost.js");
const vertex = (attr, i) => new T.Vector3().fromBufferAttribute(attr, i);

test("four street conductors keep their insulators, sag and 46 mm diameter", () => {
  const root = new T.Group();
  wires(root, [-6.73, 43, 8.4], [7.4, 46.3, 8.9]);
  assert.equal(root.children.length, 4);
  for (const [j, mesh] of root.children.entries()) {
    const dx = [-1, 0, 1, -1][j],
      dy = j === 3 ? -0.88 : 0;
    const { position, normal, uv } = mesh.geometry.attributes;
    assert.equal(mesh.material, spanMaterial);
    assert.ok(mesh.geometry.index.count < 18 * 5 * 6);
    const near = (i, x, y, z) =>
      assert.ok(vertex(position, i).distanceTo(new T.Vector3(x, y, z)) < 1e-5);
    near(0, -6.73 + dx, 8.59 + dy, 43);
    near(position.count / 2 - 1, 0.595 + dx, 7.36 + dy + (j % 2) * 0.19, 44.65);
    near(position.count - 1, 7.4 + dx, 9.09 + dy, 46.3);
    for (let i = 0; i < position.count; i += 2) {
      assert.ok(vertex(position, i).equals(vertex(position, i + 1)));
      assert.ok(vertex(normal, i).equals(vertex(normal, i + 1)));
      assert.ok(Math.abs(vertex(normal, i).length() - 1) < 1e-6);
      assert.ok(Math.abs(uv.getX(i + 1) - uv.getX(i) - 0.046) < 1e-6);
    }
  }
});

test("one span draw preserves straight bridge anchors, parent rotations and the actual pass viewport", () => {
  const root = new T.Group();
  const leg = group(root, 18, 0, 8, Math.PI / 2);
  const ends = [
    [0, 21.7, 0],
    [10, 0.82, -0.82],
  ];
  span(leg, ends, 0.046, true);
  span(
    root,
    [
      [4, 5, 6],
      [4, 2, 10],
      [4, 5, 14],
    ],
    0.023,
  );
  const hose = cable(root, [
    [0, 0, 0],
    [1, 0.2, 1],
    [2, 0, 0],
  ]);
  assert.ok(!hose.material.transparent && hose.material !== spanMaterial);
  batchScenery(root, null, true);
  const spans = root.children.filter((m) => m.material === spanMaterial);
  assert.equal(spans.length, 1);
  const [mesh] = spans;
  const { position, normal, uv } = mesh.geometry.attributes;
  const [a, b] = ends.map((xyz) =>
    new T.Vector3(...xyz).applyMatrix4(leg.matrixWorld),
  );
  assert.ok(vertex(position, 0).distanceTo(a) < 1e-5);
  assert.ok(vertex(position, 3).distanceTo(b) < 1e-5);
  assert.ok(vertex(normal, 0).distanceTo(b.clone().sub(a).normalize()) < 1e-5);
  assert.equal(uv.getY(0), 1);
  assert.equal(uv.getY(4), 0);
  assert.ok(mesh.material.depthTest && !mesh.material.depthWrite);
  for (const [width, height] of [
    [1366, 768],
    [1920, 1080],
    [1536, 1536],
  ]) {
    mesh.onBeforeRender({
      getCurrentViewport: (v) => v.set(0, 0, width, height),
    });
    assert.deepEqual(mesh.material.uniforms.extent.value.toArray(), [
      0,
      0,
      width,
      height,
    ]);
  }
});

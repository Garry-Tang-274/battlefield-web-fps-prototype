import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD } from "../src/config.js";
import { stackAt, ROW, hitStack, settleStack } from "../src/cargo.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { maps } = await import("../src/art.js?rev=" + BUILD);
const { cube, batchScenery, finish, drawRegion } = await import(
  "../src/scenery.js"
);

test("cargo instances drop in their own batch; neighboring rows and shadows keep the same matrix", () => {
  const root = new T.Group();
  const camera = new T.PerspectiveCamera();
  const stacks = [stackAt(0, 1, 1.1, 3), stackAt(4, 1, 1.1, 3)];
  for (const [i, s] of stacks.entries())
    for (const [row, v] of s.rows.entries()) {
      const part = cube(root, s.x, v.base, s.z, 1, 0.525, 1, 0x592d14);
      part.userData = { detail: "fixed", coverIndex: i, row };
    }
  const select = batchScenery(root, stacks, true);
  const mesh = root.children[0];
  assert.ok(mesh.castShadow);
  select(camera, true, 0);
  assert.equal(mesh.count, 6);
  hitStack(stacks[0], 68, 0.25);
  for (let t = 1; t <= 40; t++) {
    settleStack(stacks[0], 1 / 120);
    select(camera, true, t);
    assert.equal(mesh.count, 5);
    const a = mesh.instanceMatrix.array;
    for (let j = 0; j < 5; j++) {
      const row = j < 2 ? stacks[0].rows[j + 1] : stacks[1].rows[j - 2];
      assert.ok(Math.abs(a[16 * j + 13] - row.minY) < 1e-6);
    }
  }
  assert.equal(stacks[0].collider.maxY, 2 * ROW);
});

test("a single shaded roof draw preserves both tints, packed normals, distinct texel densities and local transforms", () => {
  const root = new T.Group();
  root.position.set(30, 4, -12);
  root.rotation.y = 0.29;
  maps.set("oxide", new T.Texture());
  maps.set("oxide-nr", new T.Texture());
  const left = finish("oxide", 0x298aec, 2);
  const right = finish("oxide", 0xf9e198, 4);
  const a = cube(root, -3, 1, 0, 6, 2, 3, left);
  const b = cube(root, 3, 1, 0, 6, 2, 3, right);
  const uv = [
    ...a.geometry.attributes.uv.array,
    ...b.geometry.attributes.uv.array,
  ];
  batchScenery(root, null, true);
  assert.equal(root.children.length, 1);
  const [combined] = root.children;
  const { position, color, normal } = combined.geometry.attributes;
  assert.equal(combined.geometry.index.count, 72);
  assert.deepEqual([...combined.geometry.attributes.uv.array], uv);
  assert.ok(combined.castShadow && combined.receiveShadow);
  for (let i = 0; i < 48; i++) {
    const original = i < 24 ? a : b;
    const p = new T.Vector3()
      .fromBufferAttribute(original.geometry.attributes.position, i % 24)
      .add(original.position);
    assert.ok(
      p.distanceTo(new T.Vector3().fromBufferAttribute(position, i)) < 1e-6,
    );
    assert.ok(
      Math.abs(new T.Vector3().fromBufferAttribute(normal, i).length() - 1) <
        1e-6,
    );
    const rgb = new T.Vector3().fromBufferAttribute(color, i);
    assert.ok(
      rgb.distanceTo(new T.Vector3(...original.material.color.toArray())) <
        1e-6,
    );
  }
  assert.equal(combined.material.color.getHex(), 0xffffff);
  assert.equal(combined.material.normalMap, maps.get("oxide-nr"));
  assert.equal(combined.material.customProgramCacheKey(), "packed");
  assert.deepEqual(
    combined.material.normalScale.toArray(),
    left.normalScale.toArray(),
  );
  assert.equal(left.vertexColors, false);
});

test("shadow flags and different surfaces remain distinct", () => {
  const root = new T.Group();
  for (const type of ["oxide", "bunker"])
    for (const shadow of [true, false])
      for (const color of [0x456375, 0x745372])
        cube(root, 3, 1, 0, 6, 2, 3, finish(type, color), shadow);
  batchScenery(root, null, true);
  assert.equal(root.children.length, 4);
  assert.equal(root.children.filter((c) => c.castShadow).length, 2);
  assert.deepEqual(
    root.children.map((c) => c.material.metalness).sort(),
    [0, 0, 0.38, 0.38],
  );
});

test("small paint batches return to the exact original poses and colours after a turn and map survey", () => {
  const root = new T.Group();
  for (const side of [-1, 1])
    cube(
      root,
      0,
      2,
      side * 58,
      1,
      2,
      3,
      side === 1 ? 0x228bcd : 0xcc4787,
      false,
    );
  const select = batchScenery(root, null, true);
  const mesh = root.children[0];
  const poses = Array.from(mesh.instanceMatrix.array),
    colors = Array.from(mesh.instanceColor.array);
  const region = drawRegion(new T.Vector3(0, 1, 0));
  const camera = new T.PerspectiveCamera(65, 1, 0.1, 640);
  for (const angle of [0, Math.PI, 0]) {
    camera.rotation.y = angle;
    select(camera, true, 0, region(camera));
    assert.equal(mesh.count, 1);
    const n = Number(angle > 0);
    assert.deepEqual(
      Array.from(mesh.instanceMatrix.array.slice(0, 16)),
      poses.slice(16 * n, 16 * n + 16),
    );
    assert.deepEqual(
      Array.from(mesh.instanceColor.array.slice(0, 3)),
      colors.slice(n * 3, n * 3 + 3),
    );
  }
  select(camera, true);
  assert.equal(mesh.count, 2);
  assert.deepEqual(Array.from(mesh.instanceMatrix.array), poses);
  assert.deepEqual(Array.from(mesh.instanceColor.array), colors);
});

test("a merged draw skips the far side, survives an empty frame and restores the complete survey", () => {
  const root = new T.Group();
  for (const side of [-1, 1])
    for (let i = 0; i < 220; i++)
      cube(
        root,
        i % 3,
        2,
        side * (65 + (i % 7)),
        1,
        2,
        3,
        finish("oxide", 0x115994 + i),
        false,
      );
  const select = batchScenery(root, null, true);
  const mesh = root.children[0];
  const geom = mesh.geometry,
    indices = geom.index.array.slice();
  const region = drawRegion(new T.Vector3(0, 1, 0));
  const camera = new T.PerspectiveCamera(65, 1, 0.1, 640);
  for (const angle of [0, Math.PI / 2, Math.PI]) {
    camera.rotation.y = angle;
    select(camera, true, 0, region(camera));
    if (angle === Math.PI / 2) {
      assert.equal(mesh.visible, false);
      continue;
    }
    assert.ok(mesh.visible);
    const n = geom.drawRange.count;
    assert.equal(n, indices.length / 2);
    assert.deepEqual(
      geom.index.array.slice(0, n),
      indices.slice(angle ? n : 0, angle ? 2 * n : n),
    );
    const version = geom.index.version;
    camera.rotation.y += 0.03;
    select(camera, true, 0, region(camera));
    assert.equal(geom.index.version, version);
  }
  select(camera, true);
  assert.equal(geom.drawRange.count, indices.length);
  assert.deepEqual(geom.index.array, indices);
});

test("active machinery uses its entire swept volume and never overrides its collision state", () => {
  const root = new T.Group(),
    gate = new T.Group();
  root.add(gate);
  gate.position.set(0, 0, 55);
  gate.userData = { dynamic: true, sweep: 12 };
  cube(gate, 0, 3, 0, 8, 5, 0.68, 0x657566);
  const select = batchScenery(root, null, true);
  const region = drawRegion(new T.Vector3(0, 1, 0));
  const camera = new T.PerspectiveCamera(65, 1, 0.1, 640);
  select(camera, true, 0, region(camera));
  assert.equal(gate.visible, false);
  gate.position.y = 5.2;
  camera.rotation.y = Math.PI;
  select(camera, true, 0, region(camera));
  assert.equal(gate.visible, true);
  assert.equal(gate.position.y, 5.2);
});

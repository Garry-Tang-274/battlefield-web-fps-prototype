import { strict as assert } from "node:assert";
import test from "node:test";
import "../vendor/three.min.js";
import { terrainHeight } from "../src/core.js";
import { bedrock, fractureField } from "../src/bedrock.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { groundMeshHeight, trackCover, islandMesh } = await import(
  "../src/ground.js"
);
const { drawRegion } = await import("../src/scenery.js");
const { relayLand, fuelSites } = await import("../src/relay-land.js");

test("a scoped hill, a second map at the same revision, and the chart share unmodified terrain", () => {
  const { geometry, select } = islandMesh();
  const { position, normal } = geometry.attributes;
  const index = geometry.index;
  const original = index.array.slice();
  const full = [{ start: 0, count: index.count, materialIndex: 0 }];
  assert.deepEqual(geometry.groups, full);
  assert.equal(index.usage, T.StaticDrawUsage);
  const relay = relayLand(geometry, new T.Texture(), { value: 0 });
  const feed = new T.Layers();
  feed.set(3);
  const mirror = new T.Layers();
  mirror.set(1);
  relay.traverse((part) => {
    assert.ok(feed.test(part.layers));
    assert.ok(!mirror.test(part.layers) && !new T.Layers().test(part.layers));
  });
  assert.equal(relay.children.length, 1);
  assert.equal(relay.children[0].count, fuelSites.length);
  assert.equal(relay.geometry.attributes.position, position);
  assert.equal(relay.geometry.attributes.normal, normal);
  const distant = relay.geometry.index;
  assert.notEqual(distant, index);
  assert.ok(distant.count < index.count / 10);
  assert.equal(distant.array[0], 0);
  assert.equal(distant.array.at(-2), position.count - 1);
  const camera = new T.PerspectiveCamera(22, 1, 0.08, 1100);
  const sun = new T.Vector3(0, 1, 0);
  for (const side of [-1, 1]) {
    // Each theatre owns its own frustum, even when it enters at serial 1.
    const view = drawRegion(sun);
    const x = side * 266,
      z = 104;
    camera.position.set(x, 42, z);
    camera.lookAt(x, 0, z + 0.1);
    const region = view(camera);
    assert.equal(region.serial, 1);
    select(region);
    let count = 0,
      end = -1;
    const active = new Set();
    for (const group of geometry.groups) {
      assert.equal(group.materialIndex, 0);
      assert.ok(group.start > end && group.count > 0);
      assert.equal(group.start % 3, 0);
      assert.equal(group.count % 3, 0);
      end = group.start + group.count;
      assert.ok(end <= index.count);
      count += group.count;
      for (const i of index.array.subarray(group.start, end)) active.add(i);
    }
    assert.ok(count > 0 && count < index.count / 10);
    let near = 0;
    for (let i = 0; i < position.count; i++)
      if (Math.hypot(position.getX(i) - x, position.getZ(i) - z) < 4) {
        assert.ok(active.has(i));
        assert.ok(normal.getY(i) < 1);
        near++;
      }
    assert.ok(near > 1);
    const group = geometry.groups[0];
    select(view(camera));
    assert.equal(geometry.groups[0], group);
    assert.equal(index.version, 0);
  }
  select({ serial: 1, visible: () => false });
  assert.equal(geometry.groups.length, 0);
  assert.equal(distant.version, 0);
  assert.ok(relay.geometry.drawRange.count >= distant.count);
  select(null);
  assert.deepEqual(geometry.groups, full);
  assert.equal(index.version, 0);
  assert.deepEqual(index.array, original);
});

test("both off-road trails stay bare, with soft shoulders and no gap in the central district", () => {
  for (const side of [-1, 1]) {
    for (const z of [-260, -132, -98, 98, 152, 240]) {
      const centre = 55 * side + 8 * Math.sin(z * 0.071);
      assert.equal(trackCover(centre, z), 0);
      for (const dir of [-1, 1]) {
        assert.equal(trackCover(centre + dir * 1.23, z), 0);
        assert.ok(Math.abs(trackCover(centre + dir * 2.4, z) - 0.5) < 1e-12);
        assert.equal(trackCover(centre + dir * 3.5, z), 1);
      }
    }
    for (const z of [-78, -65, 0, 10, 78])
      assert.equal(trackCover(55 * side + 8 * Math.sin(z * 0.071), z), 1);
  }
  // Math.sign(0) would create a spurious third path on the centreline.
  assert.equal(trackCover(0, (4 * Math.PI) / 0.071), 1);
});

test("tussock roots remain on both triangles of the 2 m terrain mesh, including slopes", () => {
  const grade = new T.Vector2();
  let sloped = 0;
  const epsilon = 0.007;
  for (let x = -330; x <= 330; x += 14) {
    for (let z = -324; z <= 324; z += 18) {
      for (const side of [1, -1]) {
        const a = x + side * 0.41,
          b = z + side * 0.92;
        const h = terrainHeight(x, z);
        const dx = ((terrainHeight(x + side * 2, z) - h) * side) / 2;
        const dz = ((terrainHeight(x, z + side * 2) - h) * side) / 2;
        const height = groundMeshHeight(a, b, grade);
        assert.equal(height, groundMeshHeight(a, b));
        assert.ok(Math.abs(height - (h + (a - x) * dx + (b - z) * dz)) < 1e-10);
        assert.ok(
          Math.abs(grade.x - dx) < 1e-10 && Math.abs(grade.y - dz) < 1e-10,
        );
        assert.ok(
          Math.abs(
            groundMeshHeight(a + epsilon, b - epsilon) -
              height -
              epsilon * (dx - dz),
          ) < 1e-10,
        );
        if (grade.lengthSq() > 0.05) sloped++;
      }
    }
  }
  assert.ok(sloped > 50);
});

test("the shared fracture tile repeats, has unbiased tangent normals and survives reuse", () => {
  const tile = bedrock();
  assert.equal(tile, bedrock());
  assert.equal(tile.wrapT, T.RepeatWrapping);
  assert.equal(tile.wrapS, T.RepeatWrapping);
  assert.ok(tile.generateMipmaps);
  const { width, height, data } = tile.image;
  assert.equal(data.length, 4 * width * height);
  assert.deepEqual(data, fractureField());
  for (const channel of [0, 1]) {
    let sum = 0,
      relief = 0;
    for (let i = channel; i < data.length; i += 4) {
      const n = data[i] - 127.5;
      sum += n;
      relief += Math.abs(n);
    }
    assert.ok(Math.abs(sum) < width * height);
    assert.ok(relief > width * height);
  }
});

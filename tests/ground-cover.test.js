import { strict as assert } from "node:assert";
import test from "node:test";
import "../vendor/three.min.js";
import { terrainHeight } from "../src/core.js";
import { bedrock, fractureField } from "../src/bedrock.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { groundMeshHeight, trackCover } = await import("../src/ground.js");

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

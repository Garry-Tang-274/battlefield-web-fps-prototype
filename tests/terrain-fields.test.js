import test from "node:test";
import assert from "node:assert/strict";
import { WATER, relief } from "../src/theatre.js";
import {
  biomeSize,
  extent,
  grassCover,
  noise,
  rainSize,
  soilPatch,
  terrainFields,
} from "../src/terrain-fields.js";

test("terrain masks keep the source biomes, moisture and storm floor at their original texel centres", () => {
  const fields = terrainFields();
  assert.equal(terrainFields(), fields);
  const { biome, rain } = fields;
  assert.equal(biome.length, 1024 * 1024 * 4);
  assert.equal(rain.length, 1280 * 1280 * 4);
  for (let j = 0; j < biomeSize; j += 39) {
    for (let i = 0; i < biomeSize; i += 43) {
      const x = (i / biomeSize - 0.5) * extent;
      const z = (0.5 - j / biomeSize) * extent;
      const at = (i + j * biomeSize) * 4;
      const expected = Uint8Array.from(
        [
          grassCover(x, z),
          noise(x * 0.24 + 71, z * 0.24 + 28),
          noise(x * 0.045 + 9, z * 0.052 + 81),
          soilPatch(x, z),
        ],
        (value) => value * 255,
      );
      assert.deepEqual(biome.subarray(at, at + 4), expected);
    }
  }
  for (const [x, z] of [
    [0, 0],
    [134, 0],
    [134, -12],
    [-135, -160],
    [267, 108],
    [-265.5, 258],
    [319.5, -320],
  ]) {
    const i = (x + 320) * 2,
      j = (z + 320) * 2;
    assert.equal(
      rain[(j * rainSize + i) * 4],
      Math.round((Math.max(WATER, relief(x, z)) + 2) * 8),
    );
  }
});

test("a prefetched pair is reused without copying; the worker hands off once and terminates", async (t) => {
  const { prepareFields, terrainFields: read } = await import(
    "../src/terrain-fields.js?prefetch"
  );
  let worker,
    started = 0,
    stopped = 0;
  const original = globalThis.Worker;
  t.after(() => {
    if (original) globalThis.Worker = original;
    else delete globalThis.Worker;
  });
  globalThis.Worker = class {
    constructor(url, options) {
      assert.match(url.pathname, /terrain-worker\.js$/);
      assert.equal(url.search, "?prefetch");
      assert.equal(options.type, "module");
      worker = this;
      started++;
    }
    terminate() {
      stopped++;
    }
  };
  prepareFields();
  prepareFields();
  const pair = terrainFields();
  worker.onmessage({ data: pair });
  prepareFields();
  assert.equal(read(), pair);
  assert.equal(stopped, 1);
  assert.equal(started, 1);
});

import { strict as assert } from "node:assert";
import test from "node:test";
import "../vendor/three.min.js";
import { reefField, reefSize, reefSpan } from "../src/reef-field.js";
import { WATER, FULL_LIMIT } from "../src/theatre.js";

test("shallows surround emergent rock only, with shelter facing the translated island", () => {
  const positions = new globalThis.THREE.Float32BufferAttribute(
    [0, WATER + 0.2, 0, 0, WATER - 0.2, 136],
    3,
  );
  const chart = reefField([
    {
      position: { x: 500, z: -160 },
      geometry: { attributes: { position: positions } },
    },
  ]);
  const m = reefSpan / reefSize;
  function at(x, z, channel = 0) {
    const i = (z / m + reefSize / 2) * reefSize + x / m + reefSize / 2;
    return chart[4 * i + channel];
  }
  assert.equal(at(500, -160), 255);
  assert.equal(at(500, -24), 0);
  assert.ok(at(500, -160 + m * 4) > at(500, -160 + m * 8));
  assert.ok(at(500 - m * 4, -160, 1) > 128);
  assert.ok(at(500, -160 + m * 4, 2) < 128);
  assert.equal(at(500 - m * 13, -160), 0);
  for (let x = -FULL_LIMIT; x <= FULL_LIMIT; x += m)
    for (let z = -FULL_LIMIT; z <= FULL_LIMIT; z += m)
      assert.equal(at(x, z), 0);
});

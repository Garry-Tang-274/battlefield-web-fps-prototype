import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { canvasMap, stencilMap } from "../src/art.js";

test("only static stencils request pixel readback and share a texture between islands", (t) => {
  const contexts = [];
  const original = globalThis.document;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, "canvas");
      return {
        getContext(type, options) {
          assert.equal(type, "2d");
          contexts.push(options);
          return { canvas: this };
        },
      };
    },
  };
  t.after(() => {
    if (original) globalThis.document = original;
    else delete globalThis.document;
  });
  const paint = ({ canvas }, w, h) => {
    assert.equal(canvas.width, w);
    assert.equal(canvas.height, h);
  };
  const track = stencilMap("track-stencil", 1024, 384, paint);
  const pad = stencilMap("pad-stencil", 1024, 1024, paint);
  assert.notEqual(pad, track);
  assert.equal(stencilMap("track-stencil", 1024, 384, assert.fail), track);
  assert.equal(stencilMap("pad-stencil", 1024, 1024, assert.fail), pad);
  assert.equal(track.anisotropy, 4);
  assert.equal(track.image.height, 384);
  const moving = canvasMap(1024, 384, paint, true);
  assert.equal(moving.wrapS, THREE.RepeatWrapping);
  assert.notEqual(canvasMap(1024, 384, paint), moving);
  assert.deepEqual(contexts, [
    { willReadFrequently: true },
    { willReadFrequently: true },
    undefined,
    undefined,
  ]);
});

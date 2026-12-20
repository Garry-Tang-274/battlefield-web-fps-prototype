import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { placeGrip } from "../src/canopy-view.js";
import { clothNormals } from "../src/fabric.js";

const T = globalThis.THREE;
test("cloth normals match r128 on a curved, then collapsed wing without retaining the previous pose", () => {
  const g = new T.PlaneGeometry(8, 3, 78, 11);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (const gain of [0.61, 0, 0.072, 1]) {
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, gain * Math.sin(3 * p.getX(i) + p.getY(i)));
    }
    const reference = g.clone();
    reference.computeVertexNormals();
    const v = n.version;
    clothNormals(g);
    assert.equal(n.version, v + 1);
    assert.deepEqual(n.array, reference.attributes.normal.array);
  }
  p.array.fill(0);
  clothNormals(g);
  assert.ok(n.array.every((x) => x === 0));
});
const standard = new T.PerspectiveCamera(59, 1.6, 0.012, 6);
function pose(side, state = {}, camera = standard, shake = 0) {
  const frame = new T.Group(),
    grip = new T.Group(),
    web = new T.Group();
  frame.add(grip, web);
  placeGrip({ frame, grip, web, side }, Object.freeze(state), camera, shake);
  frame.updateMatrixWorld();
  return { frame, grip, web };
}

test("the inside hand pulls down, braking lowers both and diving raises both", () => {
  for (const side of [-1, 1]) {
    const level = pose(side).frame.position.y;
    const y = (state) => pose(side, state).frame.position.y;
    assert.ok(y({ canopyBank: side }) < level);
    assert.ok(y({ canopyBank: -side }) > level);
    assert.ok(y({ canopyDive: -1 }) < level);
    assert.ok(y({ canopyDive: 1 }) > level);
    assert.ok(y({ canopyAge: 0 }) < y({ canopyAge: 0.32 }));
    assert.equal(y({ canopyAge: 1 }), y({ canopyAge: 6 }));
  }
});

test("grips stay out of centre and their risers stay connected at both pitch limits", () => {
  for (const aspect of [0.72, 1, 1.33, 1.6, 16 / 9, 21 / 9]) {
    const camera = new T.PerspectiveCamera(59, aspect, 0.012, 6);
    for (const pitch of [-1.45, 1.45])
      for (const side of [-1, 1])
        for (const canopyBank of [-1, 0, 1])
          for (const canopyDive of [-1, 0, 1]) {
            const { frame, grip, web } = pose(
              side,
              { pitch, canopyBank, canopyDive },
              camera,
              1,
            );
            const center = frame.position.clone().project(camera);
            assert.ok(side * center.x > 0.49 && side * center.x < 0.83);
            assert.ok(Math.abs(center.y) < 0.84);
            const latch = grip.localToWorld(new T.Vector3(0, 0.098, 0));
            assert.ok(
              latch.distanceTo(web.getWorldPosition(new T.Vector3())) < 1e-8,
            );
          }
  }
});

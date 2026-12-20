import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD, FIXED_DT } from "../src/config.js";
import { WATER } from "../src/theatre.js";
import { box } from "../src/core.js";
import { stackAt, hitStack } from "../src/cargo.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { maps, rainfall } = await import("../src/art.js?rev=" + BUILD);
for (const key of ["smoke", "glow", "bark"]) maps.set(key, new T.Texture());
const { Effects } = await import("../src/effects.js");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera();
const fx = new Effects(scene, scene);
const strokes = scene.children.find((o) => o.isLineSegments).geometry;
const chips = scene.children.find((o) => o.isInstancedMesh);
const marks = scene.children.find((o) => o.geometry?.attributes.printData);
const { position, printData } = marks.geometry.attributes;
const at = Object.freeze(new T.Vector3(0, 1, -4));
const dir = Object.freeze({ x: 0, y: 0, z: -1 });
const normal = Object.freeze({ x: 0, y: 0, z: 1 });
const live = (pool) => pool.list.filter((p) => p.life > 0);
const draw = () => {
  fx.update(FIXED_DT, []);
  fx.project(camera);
};

beforeEach(() => {
  fx.reset();
  fx.lowDetail = false;
  rainfall.value = 0;
});

test("grazing sparks leave the face and travel with the incoming tangent", () => {
  for (const sign of [-1, 1]) {
    fx.reset();
    const incoming = Object.freeze({ x: sign * 0.8, y: 0, z: -0.6 });
    fx.impact(at, normal, "metal", false, incoming);
    draw();
    assert.equal(strokes.drawRange.count, 20);
    const p = strokes.attributes.position;
    for (let j = 1; j < strokes.drawRange.count; j += 2)
      assert.ok(p.getZ(j) > at.z);
    for (const j of [1, 3]) assert.ok(sign * p.getX(j) > 0.04);
    assert.equal(marks.visible, false);
  }
});

test("a steel target rings with sparks, a vest sheds fibres, neither leaves a floating hole", () => {
  for (const low of [true, false]) {
    fx.lowDetail = low;
    for (const [plate, head] of [
      [true, false],
      [false, false],
      [false, true],
    ]) {
      fx.reset();
      fx.hit(at, head, dir, plate);
      draw();
      assert.equal(
        strokes.drawRange.count / 2,
        plate ? (low ? 5 : 10) : Number(head),
      );
      assert.equal(chips.count, plate ? 0 : low ? 2 : 4);
      assert.equal(live(fx.flares).length, Number(plate));
      assert.equal(marks.visible, false);
    }
  }
  fx.reset();
  fx.hit(at); // Area blasts and melee do not carry a flight vector.
  draw();
  assert.ok(chips.instanceMatrix.array.every(Number.isFinite));
});

test("rain suppresses kicked-up sand and water spray starts above the submerged bed", () => {
  const dust = (wet) => {
    fx.reset();
    rainfall.value = wet;
    fx.impact(at, normal, "sand", true, dir);
    return Math.max(...live(fx.clouds).map((p) => p.alpha));
  };
  assert.ok(dust(1) < 0.5 * dust(0));
  fx.reset();
  fx.impact(
    { x: 132, y: WATER - 1.14, z: 42 },
    { x: 0, y: 1, z: 0 },
    "water",
    true,
    { x: 0.6, y: -0.8, z: 0 },
  );
  draw();
  assert.equal(live(fx.ripples).length, 1);
  assert.ok(
    live(fx.clouds).every((p) => p.mesh.position.y > WATER && p.lift < 0),
  );
  const p = strokes.attributes.position;
  for (let j = 1; j < strokes.drawRange.count; j += 2)
    assert.ok(p.getY(j) > WATER && p.getY(j) < WATER + 0.2);
  assert.equal(marks.visible, false);
});

test("irregular proxies and destructibles shed debris without printing a box face", () => {
  for (const surface of ["wood", "rock", "grass", "rubber"])
    fx.impact(at, normal, surface, true, dir);
  fx.impact(at, normal, "concrete", false, dir);
  fx.impact(at, { x: 0, y: 0, z: 0 }, "metal", true, dir);
  draw();
  assert.ok(chips.count > 0);
  assert.equal(marks.visible, false);
});

test("planks from a partial break on an outer island stay beside the actual pallet, not the close-map boundary", () => {
  const stack = stackAt(-217, 114, 1.55, 3);
  const boards = scene.children.find(
    (o) => o.isInstancedMesh && o.geometry.type === "ExtrudeGeometry",
  );
  fx.breakCrate(hitStack(stack, 58, 1.22), { x: -217, z: 146 }, [
    stack.collider,
  ]);
  draw();
  assert.equal(boards.count, 7);
  for (let k = 0; k < boards.count; k++) {
    const p = new T.Vector3().fromArray(
      boards.instanceMatrix.array,
      16 * k + 12,
    );
    assert.ok(Math.hypot(p.x - stack.x, p.z - stack.z) < 2);
    assert.ok(p.y > 1 && p.y < 1.65);
  }
});

test("all six entry faces clip at the edge without rescaling or mirroring a wound in the wall", () => {
  const wall = box(0, 0, 2, 2, 2, -1);
  for (const axis of ["x", "y", "z"])
    for (const side of [-1, 1]) {
      fx.reset();
      const n = new T.Vector3(),
        corner = new T.Vector3(1, 1, 1);
      n[axis] = corner[axis] = side;
      fx.impact(corner, n, "concrete", true, n.clone().negate(), wall);
      const points = Array.from({ length: 4 }, (_, i) =>
        new T.Vector3()
          .fromBufferAttribute(position, i)
          .addScaledVector(n, -0.005),
      );
      const index = points.findIndex((p) => p.distanceTo(corner) < 1e-5);
      assert.notEqual(index, -1);
      assert.equal(printData.getX(index), 0.5);
      assert.equal(printData.getY(index), 0.5);
      assert.ok(
        points.every((p) => p.toArray().every((x) => Math.abs(x) < 1.00001)),
      );
      assert.ok(
        points[1].sub(points[0]).cross(points[2].sub(points[0])).dot(n) > 0,
      );
    }
});

test("sustained fire and tank blasts share one bounded batch; fading never reuploads vertices", () => {
  const nodes = scene.children.length;
  for (let i = 0; i < 153; i++) fx.impact(at, normal, "metal", true, dir);
  fx.pulseImpact({ v: { id: "bison" }, side: -1 }, at, {
    radius: 7,
    strength: 130,
  });
  fx.explosion(at);
  assert.equal(scene.children.length, nodes);
  assert.equal(marks.geometry.drawRange.count, 60 * 6);
  assert.ok(
    position.array.every(Number.isFinite) &&
      printData.array.every(Number.isFinite),
  );
  const version = position.version;
  fx.decals.update(23);
  assert.equal(marks.visible, true);
  assert.equal(position.version, version);
  fx.decals.update(12);
  assert.equal(marks.visible, false);
  fx.impact(at, normal, "concrete", true, dir);
  assert.equal(marks.geometry.drawRange.count, 6);
  fx.reset();
  assert.equal(marks.geometry.drawRange.count, 0);
});

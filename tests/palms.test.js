import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { rng, terrainHeight } from "../src/core.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { palm, palmDetail, palmMaterials } = await import("../src/palms.js");
const { groundMeshHeight } = await import("../src/ground.js");
const buffer = () => ({ p: [], idx: [], rgb: [], uv: [] });

test("changing a crown cannot move the next tree or rock on either planting stream", () => {
  for (const [seed, simple] of [
    [9603, false],
    [15861, true],
  ]) {
    const map = rng(seed),
      legacy = rng(seed);
    for (let i = 0; i < 18; i++) {
      palm(buffer(), buffer(), 42, 71, 5.4 + i * 0.59, map, simple);
      // Two lean samples, one rotation, one count and five shape samples
      // per original frond preceded the next placement in the map format.
      legacy();
      legacy();
      legacy();
      const count = (simple ? 13 : 19) + Math.round(legacy() * 4);
      for (let n = 0; n < count * 5; n++) legacy();
      assert.equal(map(), legacy());
    }
  }
});

test("roots reach the downhill side of a ridge and the folded leaves clear the lane", () => {
  const r = rng(9603);
  for (const [x, z] of [
    [-39, 51],
    [281.31, -263.48],
    [-269.4, 285.88],
    [269.2, -235.4],
  ]) {
    for (const simple of [false, true]) {
      const stem = buffer(),
        leaves = buffer();
      palm(stem, leaves, x, z, 5.4, r, simple);
      for (let i = 0; i < (simple ? 7 : 10) * 3; i += 3)
        assert.ok(stem.p[i + 1] < groundMeshHeight(stem.p[i], stem.p[i + 2]));
      const { center, radius } = leaves.trees[0];
      const p = new T.Vector3();
      for (let i = 0; i < leaves.p.length; i += 3) {
        p.fromArray(leaves.p, i);
        assert.ok(p.y - terrainHeight(p.x, p.z) > 3.7);
        assert.ok(p.distanceTo(center) + 1.17 < radius);
      }
      for (const part of [stem, leaves]) {
        assert.equal(part.uv.length * 3, part.p.length * 2);
        assert.equal(part.rgb.length, part.p.length);
        assert.ok(part.idx.every((i) => i >= 0 && i < part.p.length / 3));
      }
    }
  }
});

test("a turn prunes invisible crowns and a scope restores the exact fronds without replanting", () => {
  const leaves = buffer(),
    r = rng(15861);
  for (const z of [-84, 84]) palm(buffer(), leaves, 0, z, 10, r, z > 0);
  const g = new T.BufferGeometry().setIndex(leaves.idx);
  const m = new T.Mesh(g);
  const choose = palmDetail(m, leaves.trees);
  const camera = new T.PerspectiveCamera(75, 1, 0.1, 400);
  const view = { visible: (sphere, shadow) => shadow && sphere.center.z < 0 };
  const end = leaves.trees[0].end;
  choose(camera, true, view);
  assert.equal(g.drawRange.count, end / 2);
  const version = g.index.version;
  choose(camera, true, view);
  assert.equal(version, g.index.version);
  for (let i = 0; i < end; i += 24) {
    const offset = i / 2;
    assert.equal(g.index.array[offset], leaves.idx[i]);
    assert.equal(g.index.array[offset + 11], leaves.idx[i + 23]);
  }
  choose(camera, true, { visible: () => false });
  assert.equal(m.visible, false);
  assert.equal(g.drawRange.count, 0);
  camera.fov = 22;
  camera.updateProjectionMatrix();
  choose(camera, true, null);
  assert.equal(m.visible, true);
  assert.equal(g.drawRange.count, leaves.idx.length);
  assert.deepEqual(Array.from(g.index.array), leaves.idx);
});

test("colour and shadow programs deform from the same clock and rain level", () => {
  const clock = { value: 2.3 };
  const { surface, depth } = palmMaterials(new T.Texture(), clock);
  const compile = (m, key) => {
    const { vertexShader, fragmentShader } = T.ShaderLib[key];
    const sh = { vertexShader, fragmentShader, uniforms: {} };
    m.onBeforeCompile(sh);
    const [before, after] = vertexShader.split("#include <begin_vertex>");
    const start = sh.vertexShader.indexOf(before) + before.length;
    sh.bend = sh.vertexShader.slice(
      start,
      sh.vertexShader.indexOf(after, start),
    );
    return sh;
  };
  const a = compile(surface, "lambert"),
    b = compile(depth, "depth");
  assert.equal(a.uniforms.clock, clock);
  assert.equal(b.uniforms.clock, clock);
  assert.equal(a.uniforms.rain, b.uniforms.rain);
  assert.match(a.bend, /clock/);
  assert.match(a.bend, /rain/);
  assert.equal(a.bend, b.bend);
});

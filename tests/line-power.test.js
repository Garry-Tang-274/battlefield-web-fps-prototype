import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
import { BUILD } from "../src/config.js";
import { MAPS } from "../src/maps.js";
import { assaultPoints } from "../src/theatre.js";
import { startBlackout } from "../src/blackout.js";

globalThis.window = globalThis;
const T = globalThis.THREE;
const { twilight } = await import("../src/daylight.js?rev=" + BUILD);
const { districtPower, powerUniforms, MAX_LINES } = await import(
  "../src/line-power.js?rev=" + BUILD
);
const { maps } = await import("../src/art.js?rev=" + BUILD);
const { lamp, watchGlass, batchScenery } = await import("../src/scenery.js");
const { portLights, practicalPass } = await import("../src/harbour-light.js");
const { lineCount, feeders } = powerUniforms;

function match(sites) {
  const points = sites.map((q) => ({ ...q }));
  const game = { phase: "active", time: 0, world: { points } };
  startBlackout(game);
  return game;
}

test("a cleared timer stays lit; the outage follows simulation time and keeps bypassed sites live", () => {
  twilight.value = 1;
  const update = districtPower();
  try {
    for (const map of Object.values(MAPS)) {
      for (const sites of [map.points, assaultPoints(map)]) {
        assert.ok(sites.length <= MAX_LINES);
        const g = match(sites);
        const [a, b, c] = g.world.points;
        a.panel.state = "armed";
        assert.equal(update(g)[0], 1);
        a.panel.state = "online";
        update(g);
        assert.equal(lineCount.value, 0);
        a.panel.state = "off";
        assert.equal(update(g)[0], 1);
        assert.equal(lineCount.value, sites.length);
        g.time = 0.1;
        const fading = update(g)[0];
        assert.ok(fading > 0 && fading < 1);
        assert.equal(update(g)[0], fading);
        g.time = 0.75;
        b.panel.state = "off";
        assert.deepEqual([...update(g).slice(0, 3)], [0, 1, 1]);
        g.time = 2;
        assert.deepEqual([...update(g).slice(0, 3)], [0, 0, 1]);
        // Even the bypassed site is in the nearest-supply calculation.
        const radius = sites.length === 3 ? 48 : 76;
        assert.deepEqual(
          [...feeders.value.slice(8, 12)],
          [c.x, c.z, radius ** 2, 0],
        );
        assert.equal(feeders.value[3], 1);
        assert.equal(feeders.value[7], 1);
      }
    }
  } finally {
    update();
    twilight.value = 0;
  }
});

test("daylight, a frozen final frame, replay and the menu all resolve the correct grid", () => {
  const update = districtPower(),
    g = match(MAPS.railhead.points);
  const [a, b] = g.world.points;
  try {
    a.panel.state = "off";
    assert.equal(update(g), null);
    assert.equal(lineCount.value, 0);
    g.time = 5;
    twilight.value = 1;
    assert.equal(update(g)[0], 0);
    b.panel.state = "off";
    g.phase = "ended";
    assert.equal(update(g)[1], 0);
    g.phase = "menu";
    assert.equal(update(g), null);
    assert.equal(lineCount.value, 0);
    g.time = 0;
    g.phase = "active";
    startBlackout(g);
    assert.deepEqual([...update(g).slice(0, 3)], [1, 1, 1]);
    assert.equal(lineCount.value, 0);
    g.blackout = null;
    assert.equal(update(g), null);
  } finally {
    update();
    twilight.value = 0;
  }
});

test("halos, lenses, windows and both spill presets share one feed without changing emergency lights", () => {
  maps.set("glow", new T.Texture());
  const root = new T.Group(),
    layer = new T.Group(),
    scene = new T.Scene();
  const g = match(MAPS.floodgate.points);
  const work = lamp(root, 0, 6, 0, 0xffbb79, 1.5);
  const inset = lamp(root, 1, 0.1, 0, 0xffbb79);
  const rail = lamp(root, 2, 3.4, 0, 0x8ffbc4);
  const beacon = lamp(root, 3, 19, 0, 0xff5420);
  const pump = lamp(root, 4, 4, 0, 0x85e2f1);
  const moving = new T.Group();
  moving.userData.dynamic = true;
  root.add(moving);
  const signal = lamp(moving, 0, 10, 2, 0xff4226);
  const update = portLights(root, layer, scene);
  const [wash] = layer.children;
  let volume, uniforms;
  const renderer = {
    autoClear: true,
    render(stage) {
      volume = stage.children[0].geometry;
      uniforms = stage.children[0].material.uniforms;
    },
  };
  const draw = practicalPass(renderer, {}, { value: 0 }, new T.Texture());
  try {
    twilight.value = 1;
    assert.equal(work.material, inset.material);
    for (const item of [inset, rail, beacon, signal])
      assert.equal(item.userData.gridFed, false);
    for (const item of [work, pump]) assert.equal(item.userData.gridFed, true);
    batchScenery(root, null, true);
    const halos = root.children.find((o) => o.geometry?.attributes.gridFed);
    const glass = root.children.find(
      (o) => o.instanceColor && !o.material.transparent,
    );
    assert.equal(glass.count, 2);
    assert.deepEqual(
      [...halos.geometry.attributes.gridFed.array],
      [1, 0, 0, 0, 1],
    );
    update(true);
    draw(scene, new T.PerspectiveCamera());
    assert.equal(volume.instanceCount, 4);
    assert.equal(wash.count, 4);
    for (const mat of [
      glass.material,
      halos.material,
      wash.material,
      watchGlass(),
    ]) {
      const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
      mat.onBeforeCompile(shader);
      assert.equal(shader.uniforms.feeders, uniforms.feeders);
      assert.equal(shader.uniforms.lineCount, uniforms.lineCount);
    }
    update.power(g);
    const source = volume.attributes.source;
    const version = source.version;
    assert.equal(volume.instanceCount, 7);
    assert.equal(wash.count, 7);
    for (const field of [volume, wash.geometry])
      assert.deepEqual(
        [...field.attributes.gridFed.array.slice(0, 7)],
        [1, 0, 0, 1, 1, 1, 1],
      );
    assert.equal(source.getX(4), g.world.points[0].panel.x);
    update(false);
    assert.ok(wash.visible);
    g.world.points[0].panel.state = "off";
    update.power(g);
    g.time = 2;
    update.power(g);
    assert.equal(lineCount.value, 3);
    assert.equal(source.version, version); // no buffer rebuild during a cut
    update.power();
    assert.equal(lineCount.value, 0);
    assert.equal(volume.instanceCount, 4);
    assert.equal(wash.count, 4);
  } finally {
    update.power();
    maps.delete("glow");
    twilight.value = 0;
  }
});

test("opposite airfields keep separate power centres when their custom glazing shares one material", () => {
  const root = new T.Group();
  const windows = watchGlass(0x1a3942, 20);
  for (const side of [-1, 1]) {
    const tower = new T.Group();
    tower.position.set(59 * side, 0, 212 * side);
    root.add(tower);
    const pane = new T.Mesh(
      new T.CylinderGeometry(4.7, 4.1, 2.36, 10),
      windows,
    );
    pane.position.y = 15.5;
    tower.add(pane);
  }
  batchScenery(root, null, true);
  root.updateMatrixWorld(true);
  const centres = [];
  root.traverse((mesh) => {
    if (mesh.material === windows)
      centres.push(
        new T.Vector3().setFromMatrixPosition(mesh.matrixWorld).toArray(),
      );
  });
  assert.deepEqual(centres, [
    [-59, 15.5, -212],
    [59, 15.5, 212],
  ]);
});

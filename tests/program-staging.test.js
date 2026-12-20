import test from "node:test";
import assert from "node:assert/strict";
import "../vendor/three.min.js";
globalThis.window = globalThis;
const { queuePrograms, warmScenes } = await import("../src/staging.js");

function mockPaint(t, onFrame = () => {}) {
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => {
    onFrame();
    setImmediate(cb);
  };
  t.after(() => {
    if (original) globalThis.requestAnimationFrame = original;
    else delete globalThis.requestAnimationFrame;
  });
}

test("link and uniform lookups finish in order without leaking the hook into another render", () => {
  const log = [];
  const renderer = {
    debug: {},
    getContext: () => ({ flush: () => log.push("submit") }),
  };
  const pending = new Set();
  const program = {};
  const finish = queuePrograms(
    renderer,
    () => {
      renderer.debug.deferLink(program, () => log.push("link"));
      renderer.debug.deferLink(program, () => log.push("uniforms"));
    },
    pending,
  );
  assert.deepEqual([...pending], [program]);
  assert.equal("deferLink" in renderer.debug, false);
  assert.deepEqual(log, ["submit"]);
  finish();
  finish();
  assert.deepEqual(log, ["submit", "link", "uniforms"]);
});

test("a failed material compile restores the normal draw path", () => {
  const renderer = { debug: {} };
  const broken = new Error("material setup failed");
  assert.throws(
    () =>
      queuePrograms(renderer, () => {
        throw broken;
      }),
    broken,
  );
  assert.equal("deferLink" in renderer.debug, false);
});

test("each rig keeps its lights but polls shared programs once, without moving the real meshes", async (t) => {
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial();
  const rigs = [1, 2, 3].map((count) => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    for (let i = 0; i < count; i++) scene.add(new THREE.DirectionalLight());
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    scene.add(mesh, mesh.clone());
    return { scene, camera };
  });
  const exhibit = new THREE.Group();
  const extra = new THREE.Mesh(geometry, material.clone());
  exhibit.add(extra, new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
  rigs[2].exhibits = [exhibit];
  const log = [];
  const gl = {
    getExtension: () => ({ COMPLETION_STATUS_KHR: 42 }),
    flush: () => log.push("flush"),
    isContextLost: () => false,
    getProgramParameter(program, status) {
      assert.equal(status, 42);
      log.push("poll:" + program);
      return true;
    },
  };
  const renderer = {
    debug: {},
    getContext: () => gl,
    compile(preview, camera) {
      const index = rigs.findIndex((r) => r.camera === camera);
      const lights = preview.children.filter((o) => o.isLight);
      const meshes = preview.children.filter((o) => o.isMesh);
      assert.equal(lights.length, index + 1);
      assert.notEqual(lights[0], rigs[index].scene.children[0]);
      assert.equal(meshes[0].geometry, geometry);
      assert.deepEqual(
        meshes.map((o) => o.material),
        index === 2 ? [material, extra.material] : [material],
      );
      for (const p of ["shared", index])
        this.debug.deferLink(p, () => {
          assert.equal("deferLink" in this.debug, false);
          log.push("finish:" + p);
        });
    },
  };
  mockPaint(t);
  t.mock.method(performance, "now", () => 0);
  await warmScenes(renderer, rigs, (n) => log.push("progress:" + n));
  assert.deepEqual(log, [
    "flush",
    "poll:shared",
    "poll:0",
    "poll:1",
    "poll:2",
    "progress:1",
    "finish:shared",
    "finish:0",
    "finish:shared",
    "finish:1",
    "finish:shared",
    "finish:2",
  ]);
  for (const { scene } of rigs) {
    const meshes = scene.children.filter((o) => o.isMesh);
    assert.equal(meshes.length, 2);
    for (const mesh of meshes) {
      assert.equal(mesh.parent, scene);
      assert.equal(mesh.visible, false);
      assert.equal(mesh.material, material);
    }
  }
  assert.equal(extra.parent, exhibit);
});

test("slow submissions yield between batches with no hook left installed", async (t) => {
  let elapsed = 0,
    frames = 0,
    polls = 0,
    submitted = 0,
    finished = 0;
  const gl = {
    getExtension: () => ({ COMPLETION_STATUS_KHR: 42 }),
    flush() {},
    isContextLost: () => false,
    getProgramParameter() {
      polls++;
      return true;
    },
  };
  const renderer = {
    debug: {},
    getContext: () => gl,
    compile(preview) {
      elapsed += 35;
      for (const mesh of preview.children) {
        submitted++;
        this.debug.deferLink("shared", () => finished++);
      }
    },
  };
  mockPaint(t, () => {
    assert.equal("deferLink" in renderer.debug, false);
    assert.equal(finished, 0);
    frames++;
  });
  t.mock.method(performance, "now", () => elapsed);
  const rigs = [1, 2].map(() => {
    const scene = new THREE.Scene();
    for (let i = 0; i < 24; i++) scene.add(new THREE.Mesh());
    return { scene, camera: new THREE.PerspectiveCamera() };
  });
  const progress = [];
  await warmScenes(renderer, rigs, (value) => progress.push(value));
  assert.ok(frames > 2);
  assert.equal(polls, 1);
  assert.equal(submitted, 48);
  assert.equal(finished, submitted);
  assert.equal(progress.at(-1), 1);
  assert.deepEqual(
    progress,
    [...progress].sort((a, b) => a - b),
  );
});

test("without parallel compilation, each material compiles against its own rig in isolation", async () => {
  const calls = [];
  const rigs = [1, 2].map((count) => {
    const scene = new THREE.Scene();
    for (let i = 0; i < count; i++) scene.add(new THREE.DirectionalLight());
    scene.add(new THREE.Mesh(), new THREE.Mesh());
    return { scene, camera: new THREE.PerspectiveCamera() };
  });
  const renderer = {
    debug: {},
    getContext: () => ({ getExtension: () => null }),
    compile(preview, camera) {
      assert.equal("deferLink" in this.debug, false);
      assert.equal(preview.children.filter((o) => o.isMesh).length, 1);
      calls.push([
        rigs.findIndex((r) => r.camera === camera),
        preview.children.filter((o) => o.isLight).length,
      ]);
    },
  };
  await warmScenes(renderer, rigs, () => {});
  assert.deepEqual(calls, [
    [0, 1],
    [0, 1],
    [1, 2],
    [1, 2],
  ]);
});

test("a Performance start only queues the backdrop; moving to a shadow preset primes the extra passes in the menu once", async () => {
  const { createCinema } = await import("../src/cinema.js");
  const queued = new Set();
  const compiled = [];
  let target = null;
  const renderer = {
    debug: {},
    capabilities: { isWebGL2: true },
    shadowMap: { enabled: false },
    getDrawingBufferSize: (size) => size.set(1440, 900),
    getContext: () => ({ flush() {} }),
    getRenderTarget: () => target,
    setRenderTarget(next) {
      target = next;
    },
    render(scene) {
      const pass = scene.children[0]?.material;
      if (pass) assert.ok(!queued.has(pass));
    },
    clearDepth() {},
    compile(scene) {
      for (const pass of [scene.children[0].material].flat()) {
        compiled.push([pass, target?.texture.encoding]);
        queued.add(pass);
        this.debug.deferLink(pass, () => queued.delete(pass));
      }
    },
  };
  const cinema = createCinema(renderer, { value: 0 });
  const scene = new THREE.Scene();
  cinema.resize();
  assert.equal(queued.size, 1);
  cinema.menu(scene, {}, { scene }, 0);
  assert.equal(queued.size, 0);
  renderer.shadowMap.enabled = true;
  cinema.resize();
  assert.equal(target, null);
  assert.equal(new Set(compiled.map(([p]) => p)).size, 5);
  assert.equal(
    compiled.filter(([, e]) => e === THREE.LinearEncoding).length,
    3,
  );
  cinema.menu(scene, {}, { scene }, 0.1);
  assert.equal(queued.size, 0);
  const count = compiled.length;
  for (const enabled of [true, false, true]) {
    renderer.shadowMap.enabled = enabled;
    cinema.resize();
  }
  assert.equal(compiled.length, count);
});

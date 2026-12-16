import { chartSpan, CROSSINGS } from "./theatre.js?rev=20261216-r8";
import { TRACKS } from "./maps.js?rev=20261216-r8";
// Finish initial shader compilation and static uploads while the progress
// screen is still visible. Cold WebGL drivers may take several seconds here.
const T = window.THREE;
// In r128, an invisible hierarchy still walks every bone and composes
// every transform. A newly visible rig refreshes on its first draw.
export function skipHidden(group) {
  const update = group.updateMatrixWorld;
  group.updateMatrixWorld = function (force) {
    if (this.visible) update.call(this, force);
  };
}
export const paint = () =>
  new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

const serialDrivers = new WeakSet();
export async function warmUp(renderer, scene, camera, progress, exhibits = []) {
  const preview = new T.Scene();
  preview.environment = scene.environment;
  preview.fog = scene.fog;
  const materials = new Set(),
    items = [];
  function collect(o) {
    if (!o.material) return;
    const key =
      o.material.id + ":" + !!o.isInstancedMesh + ":" + !!o.instanceColor;
    if (materials.has(key)) return;
    materials.add(key);
    items.push(o);
  }
  scene.traverse((o) => {
    if (o.isLight) preview.add(o.clone(false));
    collect(o);
  });
  for (const exhibit of exhibits)
    exhibit.traverse((o) => {
      if (o.material?.isMeshStandardMaterial) collect(o);
    });
  // Compile against the real fog, reflection probe and light counts. Keep
  // the original objects in their scene; only the material cache is shared.
  const gl = renderer.getContext();
  const ext = gl.getExtension("KHR_parallel_shader_compile");
  if (ext && !serialDrivers.has(gl)) {
    // The two small r128 hooks in vendor/three.min.js defer the queries
    // that otherwise synchronously block the CPU once per linked program.
    // Never leave the hook installed across a yield or a real draw.
    const pending = new Set(),
      jobs = [];
    for (const item of items) preview.add(item.clone(false));
    renderer.debug.deferLink = (program, finish) => {
      pending.add(program);
      jobs.push(finish);
    };
    try {
      renderer.compile(preview, camera);
    } finally {
      delete renderer.debug.deferLink;
    }
    const total = pending.size;
    gl.flush();
    // Some drivers never report completion. After a bounded poll, fall
    // through to the same blocking status checks used without the extension.
    let lastProgress = performance.now();
    while (pending.size) {
      await paint();
      if (gl.isContextLost()) throw new Error("Context lost while staging");
      const before = pending.size;
      for (const program of pending)
        if (gl.getProgramParameter(program, ext.COMPLETION_STATUS_KHR))
          pending.delete(program);
      if (before !== pending.size) {
        lastProgress = performance.now();
        progress(1 - pending.size / total);
      } else if (performance.now() - lastProgress > 5000) {
        serialDrivers.add(gl);
        break;
      }
    }
    for (const finish of jobs) finish();
    return;
  }
  let start = performance.now();
  for (let i = 0; i < items.length; i++) {
    const sample = items[i].clone(false);
    preview.add(sample);
    renderer.compile(preview, camera);
    preview.remove(sample);
    if (performance.now() - start > 60) {
      progress((i + 1) / items.length);
      await paint();
      start = performance.now();
    }
  }
}

// Compilation doesn't upload vertex/index buffers, compressed scans or
// cutouts. Submit the hidden poses and effect pools once, while the real
// framebuffer is still covered. Restore visibility before the first game tick.
export function primeGeometry(scene, draw) {
  const hidden = [],
    culled = [],
    empty = [];
  scene.traverse((o) => {
    if (!o.visible) {
      hidden.push(o);
      o.visible = true;
    }
    if (o.frustumCulled && o.geometry) {
      culled.push(o);
      o.frustumCulled = false;
    }
    if (o.isInstancedMesh && !o.count) {
      empty.push(o);
      o.count = 1;
    }
  });
  try {
    draw();
  } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    for (const o of empty) o.count = 0;
  }
}

// An actual orthographic survey of the island, cached once for both map
// scales. Do not bake transient icons, destructibles or the moving scout.
export function survey(renderer, scene, world) {
  const large = world.limit > 83;
  const n = large ? 1536 : 768,
    span = chartSpan(large);
  const camera = new T.OrthographicCamera(-span, span, span, -span, 1, 210);
  camera.position.set(0, 143, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const frame = new T.WebGLRenderTarget(n, n, { encoding: T.sRGBEncoding });
  const pixels = new Uint8Array(n * n * 4);
  const density = scene.fog.density;
  const transient = [
    world.pallets,
    ...world.fleet.flatMap((v) => [v.group, v.group.distant].filter(Boolean)),
  ].filter((o) => o.visible);
  scene.fog.density = 0;
  for (const o of transient) o.visible = false;
  renderer.setRenderTarget(frame);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(frame, 0, 0, n, n, pixels);
  renderer.setRenderTarget(null);
  frame.dispose();
  scene.fog.density = density;
  for (const o of transient) o.visible = true;
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = n;
  const c = sheet.getContext("2d");
  const image = c.createImageData(n, n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = 4 * ((n - y - 1) * n + x),
        b = 4 * (y * n + x);
      const luma =
        pixels[a] * 0.32 + pixels[a + 1] * 0.59 + pixels[a + 2] * 0.09;
      const k =
        Math.max(Math.abs(x - n / 2), Math.abs(y - n / 2)) >
        (world.limit * n) / (span * 2)
          ? 0.26
          : 0.56;
      image.data[b] = 10 + luma * k * 0.72;
      image.data[b + 1] = 27 + luma * k;
      image.data[b + 2] = 34 + luma * k * 0.9;
      image.data[b + 3] = 255;
    }
  c.putImageData(image, 0, 0);
  // A light cartographic overlay keeps solid cover and routes legible even
  // under palm shadows. It uses the same metres-to-pixels scale as the icons.
  c.save();
  c.translate(n / 2, n / 2);
  c.scale(n / (2 * span), n / (2 * span));
  c.strokeStyle = "#cee1ce77";
  c.lineWidth = 0.31;
  c.fillStyle = "#081b24a6";
  c.lineWidth = large ? 0.75 : 0.31;
  const road = (a, b, x, z) => {
    c.fillRect(a - 5.5, b - 5.5, x - a + 11, z - b + 11);
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(x, z);
    c.stroke();
  };
  c.setLineDash([2.5, 2]);
  if (large) {
    for (const x of [-220, 0, 220]) road(x, -277, x, 277);
    for (const z of CROSSINGS) road(-262, z, 262, z);
  } else {
    road(0, -84, 0, 84);
    road(-84, -12, 84, -12);
  }
  c.setLineDash([]);
  if (world.map.id === "railhead") {
    c.strokeStyle = "#efe2c374";
    for (const [x, a, b] of TRACKS)
      for (const d of [-0.75, 0.75]) {
        c.beginPath();
        c.moveTo(x + d, a);
        c.lineTo(x + d, b);
        c.stroke();
      }
  }
  for (const b of world.staticMap) {
    if (b.shutter || b.minY > 0 || b.maxY < 0.55) continue;
    const w = b.maxX - b.minX,
      d = b.maxZ - b.minZ;
    if (w * d < 0.56) continue;
    c.fillStyle = b.maxY > 2.25 ? "#b7cdc68a" : "#b8ae947a";
    c.fillRect(b.minX, b.minZ, w, d);
    c.strokeRect(b.minX, b.minZ, w, d);
  }
  c.restore();
  c.lineWidth = 1.5;
  c.strokeStyle = "#cdeae435";
  for (let i = 1; i < 8; i++) {
    c.beginPath();
    c.moveTo((i * n) / 8, 0);
    c.lineTo((i * n) / 8, n);
    c.moveTo(0, (i * n) / 8);
    c.lineTo(n, (i * n) / 8);
    c.stroke();
  }
  c.strokeStyle = "#ebd2a991";
  c.setLineDash([10, 9]);
  const limit = (world.limit * n) / (span * 2);
  c.strokeRect(n / 2 - limit, n / 2 - limit, limit * 2, limit * 2);
  return sheet;
}

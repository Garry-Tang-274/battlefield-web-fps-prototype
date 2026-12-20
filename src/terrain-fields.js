// The biome and rain floor depend only on seeded noise and island relief.
// Keep this module free of DOM and Three dependencies: both the warm-up
// worker and the synchronous fallback sample exactly the same grid.
import { rng, clamp, lerp, terrainHeight } from "./core.js?rev=20261220-r1";
import { WATER } from "./theatre.js?rev=20261220-r1";

export const extent = 704,
  biomeSize = 1024,
  rainSize = 1280;
// One deterministic biome function for grass placement, bare routes and ground colour.
const random = rng(1704),
  lattice = Float32Array.from({ length: 256 * 256 }, () => random());
function cell(x, y) {
  return lattice[(x & 255) + (y & 255) * 256];
}
export function smooth(f) {
  return f * f * (3 - 2 * f);
}
export function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = smooth(x - a),
    v = smooth(z - b);
  return lerp(
    lerp(cell(a, b), cell(a + 1, b), u),
    lerp(cell(a, b + 1), cell(a + 1, b + 1), u),
    v,
  );
}
export function grassCover(x, z) {
  const patches =
    noise(x * 0.071, z * 0.071) * 0.5 +
    noise(x * 0.22, z * 0.22) * 0.3 +
    noise(x * 0.63, z * 0.63) * 0.2;
  const edge = Math.hypot(x / 106, z / 114);
  if (edge > 0.9) {
    const coast = clamp(1 + terrainHeight(x, z) * 1.15, 0, 1);
    const patch = clamp(
      (patches - 0.33) * 3.51 + noise(x * 0.026, z * 0.033) * 0.62,
      0,
      1,
    );
    return patch * coast;
  }
  const wild = clamp((edge - 0.46) * 1.95, 0, 1);
  return (
    clamp((patches - 0.421) * 3.9 + wild * 0.52, 0, 1) *
    clamp((1.09 - edge) * 12, 0, 1)
  );
}

// A single metre-scale wash under the scans and the grass roots.
export function soilPatch(x, z) {
  return noise((x + z * 0.29) * 0.124, (z - x * 0.41) * 0.16);
}
function biomeField() {
  const n = biomeSize,
    a = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) / n - 0.5) * extent,
      z = (0.5 - Math.floor(i / n) / n) * extent;
    a[i * 4] = grassCover(x, z) * 255;
    a[i * 4 + 1] = noise(x * 0.24 + 71, z * 0.24 + 28) * 255;
    a[i * 4 + 2] = noise(x * 0.045 + 9, z * 0.052 + 81) * 255;
    // The fourth channel spans metres, not texels. It carries patches of
    // eroded soil across both the grass and the exposed coastal ridges.
    a[i * 4 + 3] = soilPatch(x, z) * 255;
  }
  return a;
}

function rainTerrain() {
  const n = rainSize,
    k = n / 640;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const h = Math.max(WATER, terrainHeight(x / k - 320, y / k - 320));
      data[(y * n + x) * 4] = Math.round((h + 2) * 8);
    }
  return data;
}

let fields, worker;
function stopWorker() {
  worker?.terminate();
  worker = undefined;
}

export function terrainFields() {
  // Never wait on a second script request. On a slow connection, or when
  // module workers are blocked, compute once locally at the original point.
  stopWorker();
  return (fields ??= { biome: biomeField(), rain: rainTerrain() });
}

export function prepareFields() {
  if (fields || worker || typeof Worker === "undefined") return;
  const url = new URL("./terrain-worker.js", import.meta.url);
  url.search = new URL(import.meta.url).search;
  try {
    worker = new Worker(url, { type: "module" });
  } catch (error) {
    if (error.name === "SecurityError") return;
    throw error;
  }
  worker.onmessage = ({ data }) => {
    fields ??= data;
    stopWorker();
  };
  worker.onerror = (event) => {
    event.preventDefault();
    stopWorker();
  };
}

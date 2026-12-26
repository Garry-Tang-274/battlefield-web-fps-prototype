// A seamless, weathered stone field for the existing island triangles.
// No extra mesh or collision displacement. R/G encode shallow tangent
// normals, B the open seams and A the tone of each fractured plate.
import { clamp, lerp, rng } from "./core.js?rev=20261226-r2";

const n = 256;
const edge = n - 1;
const cells = 16;
const index = (x, y) => (x & edge) + (y & edge) * n;
const wrap = (x, y) => (x & (cells - 1)) + (y & (cells - 1)) * cells;

export function fractureField() {
  const random = rng(2356);
  const centers = Float32Array.from({ length: cells * cells * 3 }, random);
  const plane = new Float32Array(n * n);
  const bytes = new Uint8Array(n * n * 4);
  function octave(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y);
    const u = x - a,
      v = y - b;
    return (
      lerp(
        lerp(centers[wrap(a, b) * 3], centers[wrap(a + 1, b) * 3], u),
        lerp(centers[wrap(a, b + 1) * 3], centers[wrap(a + 1, b + 1) * 3], u),
        v,
      ) - 0.5
    );
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const id = index(i, j);
      const x = (i * cells) / n,
        y = (j * cells) / n;
      const grit = random() - 0.5;
      const p =
        x +
        0.29 * octave(x * 2, y * 2) +
        0.106 * octave(y * 5, x * 5) +
        0.062 * grit;
      const q =
        y +
        0.47 * octave(y * 2 + 1, x * 2) +
        0.11 * octave(x * 6, y * 6) +
        0.082 * grit;
      const left = Math.floor(p),
        top = Math.floor(q);
      let first = 9,
        next = 9,
        shade = 0.5;
      for (let u = left - 1; u <= left + 1; u++)
        for (let v = top - 1; v <= top + 1; v++) {
          const k = wrap(u, v) * 3;
          const dx = p - u - 0.11 - centers[k] * 0.78;
          const dy = q - v - 0.11 - centers[k + 1] * 0.78;
          const distance = dx * dx + dy * dy;
          if (distance < first) {
            next = first;
            first = distance;
            shade = centers[k + 2];
          } else next = Math.min(next, distance);
        }
      const cut = clamp(1 - (Math.sqrt(next) - Math.sqrt(first)) * 3.91, 0, 1);
      const seam = cut * cut;
      plane[id] = shade * 0.61 - seam * 0.51 - first * 0.26 + grit * 0.12;
      bytes[4 * id + 2] = seam * 255;
      bytes[4 * id + 3] = shade * 255;
    }
  // Wrap the finite differences too: the relief and its lighting must
  // remain continuous at every repetition, including the base mip.
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = 4 * index(x, y);
      bytes[i] = clamp(
        128 + 137 * (plane[index(x - 1, y)] - plane[index(x + 1, y)]),
        0,
        255,
      );
      bytes[i + 1] = clamp(
        128 + 137 * (plane[index(x, y - 1)] - plane[index(x, y + 1)]),
        0,
        255,
      );
    }
  return bytes;
}

let tile;
export function bedrock() {
  if (!tile) {
    const T = window.THREE;
    tile = new T.DataTexture(fractureField(), n, n);
    tile.wrapS = tile.wrapT = T.RepeatWrapping;
    tile.generateMipmaps = true;
    tile.magFilter = T.LinearFilter;
    tile.minFilter = T.LinearMipmapLinearFilter;
    tile.anisotropy = 2;
    tile.needsUpdate = true;
  }
  return tile;
}

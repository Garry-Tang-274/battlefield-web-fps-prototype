// Bake soft contact shadows into vertex albedo only once during authoring.
// Rasterise the entire prop from a Fibonacci sphere and accumulate cosine-weighted
// local visibility. No extra draw or light map is needed by the runtime.
export function obscurance(batches, radius, passes) {
  const size = 768;
  let count = 0,
    indices = 0;
  for (const b of batches) {
    count += b.p.length / 3;
    indices += b.i.length;
  }
  const p = new Float32Array(3 * count),
    n = new Float32Array(3 * count),
    id = new Uint32Array(indices);
  const lo = [Infinity, Infinity, Infinity],
    hi = lo.map((v) => -v);
  let base = 0,
    k = 0;
  for (const b of batches) {
    p.set(b.p, base * 3);
    n.set(b.n, base * 3);
    for (const v of b.i) id[k++] = v + base;
    base += b.p.length / 3;
  }
  for (let j = 0; j < p.length; j++) {
    const a = j % 3;
    lo[a] = Math.min(lo[a], p[j]);
    hi[a] = Math.max(hi[a], p[j]);
  }
  const scale = (size - 5) / Math.hypot(...lo.map((v, i) => hi[i] - v));
  for (let j = 0; j < p.length; j++) p[j] = (p[j] - (lo[j % 3] + hi[j % 3]) * 0.5) * scale;
  const depth = new Float32Array(size * size),
    x = new Float32Array(count),
    y = new Float32Array(count),
    z = new Float32Array(count);
  const occ = new Float32Array(count),
    weight = new Float32Array(count);
  for (let s = 0; s < passes; s++) {
    depth.fill(-1e9);
    const az = s * 2.3999632297,
      up = ((s + 0.5) / passes) * 2 - 1,
      r = Math.sqrt(1 - up * up),
      a = Math.cos(az),
      b = Math.sin(az);
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const side = a * p[j] + b * p[j + 2];
      x[i] = b * p[j] - a * p[j + 2] + size / 2;
      y[i] = r * p[j + 1] - up * side + size / 2;
      z[i] = r * side + up * p[j + 1];
    }
    rasterize(size, x, y, z, id, depth);
    for (let i = 0, j = 0; i < count; i++, j += 3) {
      const cos = r * (a * n[j] + b * n[j + 2]) + up * n[j + 1];
      if (cos < 0.05) continue;
      weight[i] += cos;
      const dz = depth[Math.round(y[i]) * size + Math.round(x[i])] - z[i];
      if (dz > 0.9 / cos) occ[i] += cos / (1 + (dz / (radius * scale)) ** 2);
    }
  }
  let i = 0;
  for (const b of batches)
    for (let j = 0; j < b.c.length; j += 3, i++) {
      const gain = 1 - 0.88 * Math.pow(occ[i] / Math.max(weight[i], 0.001), 0.75);
      b.c[j] *= gain;
      b.c[j + 1] *= gain;
      b.c[j + 2] *= gain;
    }
}

// Shared triangle rasterizer. Callers fit all vertices inside the buffer.
export function rasterize(size, x, y, z, id, depth) {
  const indices = id.length;
  for (let j = 0; j < indices; j += 3) {
    const i = id[j],
      q = id[j + 1],
      h = id[j + 2];
    const X = x[i],
      Y = y[i],
      dx = x[q] - X,
      dy = y[q] - Y,
      ex = x[h] - X,
      ey = y[h] - Y;
    const area = dx * ey - ex * dy;
    if (Math.abs(area) < 0.001) continue;
    const l = Math.ceil(Math.min(X, x[q], x[h])),
      t = Math.ceil(Math.min(Y, y[q], y[h]));
    const w = Math.floor(Math.max(X, x[q], x[h])),
      v = Math.floor(Math.max(Y, y[q], y[h]));
    for (let row = t; row <= v; row++) {
      const xx = (row - Y) * ex,
        yy = (row - Y) * dx;
      for (let col = l; col <= w; col++) {
        const u = ((col - X) * ey - xx) / area;
        if (u < 0 || u > 1) continue;
        const f = (yy - (col - X) * dy) / area;
        if (f < 0 || u + f > 1) continue;
        const at = row * size + col,
          dist = z[i] + u * (z[q] - z[i]) + f * (z[h] - z[i]);
        if (dist > depth[at]) depth[at] = dist;
      }
    }
  }
}

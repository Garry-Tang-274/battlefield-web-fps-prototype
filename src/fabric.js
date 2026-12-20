// Both cloth rigs animate indexed, tightly packed float buffers, not
// arbitrary geometry. Keep r128's area-weighted normals and winding while
// avoiding millions of attribute getter calls over a three-person drop.
export function clothNormals(geometry) {
  const p = geometry.attributes.position.array;
  const normal = geometry.attributes.normal,
    n = normal.array;
  const faces = geometry.index.array;
  n.fill(0);
  for (let i = 0; i < faces.length; i += 3) {
    const a = 3 * faces[i],
      b = 3 * faces[i + 1],
      c = 3 * faces[i + 2];
    const ax = p[a] - p[b],
      ay = p[a + 1] - p[b + 1],
      az = p[a + 2] - p[b + 2];
    const cx = p[c] - p[b],
      cy = p[c + 1] - p[b + 1],
      cz = p[c + 2] - p[b + 2];
    const x = cy * az - cz * ay,
      y = cz * ax - cx * az,
      z = cx * ay - cy * ax;
    for (let j = i; j < i + 3; j++) {
      const k = faces[j] * 3;
      n[k] += x;
      n[k + 1] += y;
      n[k + 2] += z;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i],
      y = n[i + 1],
      z = n[i + 2];
    const inv = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    n[i] = x * inv;
    n[i + 1] = y * inv;
    n[i + 2] = z * inv;
  }
  normal.needsUpdate = true;
}

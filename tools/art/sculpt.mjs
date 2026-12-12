// Offline modelling primitives. All output uses metres, +Y up, forward -Z.
// Mesh transforms are baked into one indexed primitive per finish per moving part.
import T from "three";
import { Document, NodeIO, Logger, Verbosity } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, meshopt, prune, simplify } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { modelPath } from "./paths.mjs";
import { obscurance } from "./occlusion.mjs";

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
export const pi = Math.PI,
  tau = pi * 2,
  both = [-1, 1];
export const vec = (...p) => new T.Vector3(...p);
const yUp = vec(0, 1, 0);
const { sin, cos, abs } = Math;
export function stage(name = "root", parent = null, x = 0, y = 0, z = 0, rot = []) {
  const obj = new T.Group();
  obj.name = name;
  obj.position.set(x, y, z);
  obj.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0, "YXZ");
  if (parent) parent.add(obj);
  return obj;
}
export function add(parent, g, x, y, z, color, rot = [], finish = "alloy", uv = 1) {
  const m = new T.Mesh(g, null);
  m.userData = { color, finish, uv };
  m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0, "YXZ");
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
// The fillets have an extra inset row to keep longer flat faces from inheriting the bevel's specular normal.
export function block(p, x, y, z, w, h, d, c, b = 0, rot = [], mat, grain = 1) {
  const size = [w, h, d];
  const n = b ? 5 : 1,
    g = new T.BoxGeometry(w, h, d, n, n, n);
  const { position: a, normal: k, uv } = g.attributes;
  const r = Math.min(b, ...size.map((v) => v * 0.47));
  const wear = [];
  for (let i = 0; i < a.count; i++) {
    const face = (i / (n + 1) ** 2) | 0,
      u = face <= 1 ? 2 : 0,
      v = face >= 2 && face <= 3 ? 2 : 1;
    const at = [a.getX(i), a.getY(i), a.getZ(i)];
    if (b) {
      const outer = at.map((v, j) => abs(v) > size[j] * 0.41);
      const arc = outer.filter(Boolean).length;
      for (let j = 0; j < 3; j++) {
        const s = Math.sign(at[j]),
          cap = size[j] / 2;
        const edge = outer[j] ? 1 / Math.sqrt(arc) : 0;
        k.array[i * 3 + j] = edge * s;
        at[j] =
          s *
          (cap - r + edge * r - (abs(at[j]) < size[j] * 0.2 ? Math.min(r * 1.3, cap * 0.42, cap - r) : 0));
      }
      wear.push(arc > 1 ? 1 : 0);
      a.setXYZ(i, ...at);
    }
    uv.setXY(i, at[u], at[v]);
  }
  if (b) g.userData.wear = wear;
  return add(p, g, x, y, z, c, rot, mat, grain);
}
// Soft rectangular forms tensioned around a rounded core. The same continuous
// deformation on all six faces keeps the seams closed when a pouch is squashed.
export function padded(p, x, y, z, w, h, d, c, round = 0.017, rot = [], finish = "canvas") {
  const g = new T.BoxGeometry(w, h, d, 10, 10, 8),
    pos = g.attributes.position,
    uv = g.attributes.uv;
  const normal = g.attributes.normal;
  const r = Math.min(round, w * 0.42, h * 0.42, d * 0.42);
  const centre = vec(),
    v = vec(),
    q = vec();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const X = (2 * v.x) / w,
      Y = (2 * v.y) / h,
      Z = (2 * v.z) / d;
    centre.set(
      Math.sign(v.x) * Math.min(abs(v.x), w * 0.5 - r),
      Math.sign(v.y) * Math.min(abs(v.y), h * 0.5 - r),
      Math.sign(v.z) * Math.min(abs(v.z), d * 0.5 - r),
    );
    q.copy(v).sub(centre).normalize();
    const a = Math.max(0, 1 - X * X),
      b = Math.max(0, 1 - Y * Y),
      e = Math.max(0, 1 - Z * Z);
    const creases = 0.074 * sin(11 * X + 2 * Y) * abs(Y) ** 4 + 0.069 * sin(8 * Y + Z * 3) * abs(X) ** 3;
    v.copy(centre).addScaledVector(q, r);
    v.z += Z * r * (0.57 * a * b + creases + 0.081 * sin(Y * 7 + X * 3.7));
    v.x += X * r * (0.32 * b * e + 0.128 * sin(5 * Y + 2 * Z));
    v.y += r * (0.36 * Y * a * e + 0.128 * cos(X * 4 + Z * 3));
    pos.setXYZ(i, v.x, v.y, v.z);
    const ox = abs(normal.getX(i)) > 0.9,
      oy = abs(normal.getY(i)) > 0.9;
    uv.setXY(i, ox ? v.z : v.x, oy ? v.z : v.y);
  }
  g.computeVertexNormals();
  return add(p, g, x, y, z, c, rot, finish);
}

export function orb(p, x, y, z, rx, ry, rz, c, mat, n = 16, rot = []) {
  const g = new T.SphereGeometry(1, n, Math.round(n * 0.66));
  g.scale(rx, ry, rz);
  return add(p, g, x, y, z, c, rot, mat, Math.max(rx, ry, rz) * 4);
}
export function drum(p, x, y, z, r, h, c, axis = "y", n = 16, mat, r2 = r) {
  let g = new T.CylinderGeometry(r, r2, h, n);
  const t = g.attributes.uv;
  for (let i = 0; i < t.count; i++)
    t.setXY(i, t.getX(i) * r * 6, t.getY(i) * (i < (n + 1) * 2 ? h : 2 * r));
  return add(p, g, x, y, z, c, axis === "x" ? [0, 0, -pi / 2] : axis === "z" ? [pi / 2] : [], mat);
}
export function ring(p, x, y, z, r, s, c, axis = "z", n = 24, mat, radial = 6) {
  const g = new T.TorusGeometry(r, s, radial, n);
  return add(
    p,
    g,
    x,
    y,
    z,
    c,
    axis === "x" ? [0, pi / 2] : axis === "y" ? [pi / 2] : [],
    mat,
    (r + s) * tau,
  );
}
export function link(p, a, b, r, c, mat, n = 10, r2 = r) {
  const from = vec(...a),
    to = vec(...b),
    mid = from.clone().lerp(to, 0.5);
  let m = drum(p, ...mid.toArray(), r, from.distanceTo(to), c, "y", n, mat, r2);
  m.quaternion.setFromUnitVectors(yUp, to.sub(from).normalize());
  return m;
}
export function cord(p, points, r, c, mat, n = 7, s = points.length * 3, closed = false) {
  const curve = new T.CatmullRomCurve3(
    points.map((a) => vec(...a)),
    closed,
  );
  const g = new T.TubeGeometry(curve, s, r, n, closed);
  const t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, t.getX(i) * curve.getLength(), t.getY(i) * r * tau);
  return add(p, g, 0, 0, 0, c, [], mat);
}
// A shell lofted from elliptical cross sections [y, radius X, radius Z, offset X, offset Z, exponent].
// Optional perturbation models gathered cloth or ergonomic, non-circular surfaces.
export function loft(p, rings, c, mat, n = 20, modify, rot = []) {
  const v = [],
    uv = [],
    idx = [],
    g = new T.BufferGeometry();
  let len = 0;
  for (let j = 0; j < rings.length; j++) {
    const [y, rx, rz, x = 0, z = 0, e = 1] = rings[j];
    if (j > 0) len += Math.hypot(y - rings[j - 1][0], rx - rings[j - 1][1], rz - rings[j - 1][2]);
    for (let i = 0; i <= n; i++) {
      const a = (tau * i) / n,
        sp = (t) => Math.sign(t) * abs(t) ** e;
      const pt = vec(x + sp(sin(a)) * rx, y, z + sp(cos(a)) * rz);
      if (modify) modify(pt, a, j, rings[j]);
      v.push(...pt.toArray());
      uv.push(
        (i / n) * (rings[Math.floor(rings.length / 2)][1] + rings[Math.floor(rings.length / 2)][2]) * pi,
        len,
      );
      if (i < n && j > 0) {
        const d = j * (n + 1) + i,
          b = d - (n + 1);
        idx.push(b, b + 1, d, d, b + 1, d + 1);
      }
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const norm = g.attributes.normal;
  for (let j = 0; j < rings.length; j++) {
    const k = j * (n + 1),
      a = vec()
        .fromBufferAttribute(norm, k)
        .add(vec().fromBufferAttribute(norm, k + n))
        .normalize();
    norm.setXYZ(k, ...a.toArray());
    norm.setXYZ(k + n, ...a.toArray());
  }
  return add(p, g, 0, 0, 0, c, rot, mat);
}
// Solid silhouette in the local X/Y plane. Holes remain open through all bevel rings.
export function profile(p, outline, z, depth, c, r = 0, mat, holes = []) {
  const points = (list) => list.map((v) => new T.Vector2(...v));
  const shape = new T.Shape(points(outline));
  for (const h of holes) shape.holes.push(new T.Path(points(h)));
  const g = new T.ExtrudeGeometry(shape, {
    steps: 1,
    depth: depth - 2 * r,
    bevelEnabled: r > 0,
    bevelSegments: 2,
    bevelSize: r,
    bevelThickness: r,
  });
  const uv = g.attributes.uv,
    pos = g.attributes.position,
    norm = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    if (abs(norm.getZ(i)) < 0.5)
      uv.setXY(i, abs(norm.getX(i)) > 0.7 ? pos.getY(i) : pos.getX(i), pos.getZ(i));
  }
  return add(p, g, 0, 0, z - depth / 2 + r, c, [], mat);
}
export function side(p, outline, x, width, c, r, mat) {
  const m = profile(
    p,
    outline.map(([z, y]) => [-z, y]),
    x,
    width,
    c,
    r,
    mat,
  );
  m.rotation.y = pi / 2;
  m.position.set(m.position.z, 0, 0);
  return m;
}

const surface = {
  patch: [0.04, 0.69, 4],
  alloy: [0.55, 0.49, 3.9],
  paint: [0.27, 0.6, 2.5],
  polymer: [0.12, 0.64, 5.3],
  rubber: [0.01, 0.85, 4.8],
  canvas: [0.02, 0.9, 7.4],
  camo: [0, 0.9, 2.35],
  visor: [0.72, 0.12, 1],
  glint: [0.1, 0.36, 1],
  enamel: [0.38, 0.42, 0.8],
};
export async function writeModel(root, file, { distance = 0.13, ao = 64, lod = null } = {}) {
  const doc = new Document().setLogger(new Logger(Verbosity.WARN)),
    buf = doc.createBuffer();
  const scene = doc.createScene(file);
  doc.getRoot().setDefaultScene(scene);
  const mats = {},
    groups = new Map();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    let part = o.parent;
    while (part.parent && !part.name) part = part.parent;
    if (!groups.has(part)) groups.set(part, new Map());
    const { color, finish: source, uv: scale } = o.userData;
    const finish = file === "patrol" && source !== "patch" ? "canvas" : source;
    const bucket = groups.get(part);
    if (!bucket.has(finish)) bucket.set(finish, { p: [], n: [], uv: [], c: [], i: [] });
    const b = bucket.get(finish),
      start = b.p.length / 3;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const { position, normal, uv } = g.attributes;
    const base = new T.Color(color).convertSRGBToLinear();
    const bright = surface[finish][0] > 0.2 ? 0.054 : 0.009;
    const wear = o.geometry.userData.wear;
    for (let i = 0; i < position.count; i++) {
      b.p.push(position.getX(i), position.getY(i), position.getZ(i));
      b.n.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const rough =
        sin(x * 19 + y * 33 + sin(z * 23)) * 0.56 +
        sin(136 * y + 87 * x - 58 * z) * 0.26 +
        cos(z * 240 + x * 35 - y * 122) * 0.18;
      const edge = wear?.[i] ? bright * (0.93 + 0.83 * rough) : 0;
      const cloth = finish === "canvas" || finish === "camo";
      const dust =
        file === "patrol" || file === "operator" ? (1 - Math.min(1, Math.max(0, y) * 1.4)) ** 2 : 0;
      const tone = (1 + rough * (cloth ? 0.207 : 0.108)) * (1 - dust * 0.34);
      for (const f of [base.r, base.g, base.b]) b.c.push(Math.min(1, f * tone + edge));
      const tile = scale * surface[finish][2];
      b.uv.push(uv.getX(i) * tile, uv.getY(i) * tile);
      if (!g.index) b.i.push(start + i);
    }
    if (g.index) for (const j of g.index.array) b.i.push(j + start);
  });
  // A distant shell occupies the same space as the moving close-up assembly;
  // including it in the bake would shadow the interior and the rolling parts.
  const batches = Array.from(groups)
    .filter(([part]) => !part.name.startsWith("distant_"))
    .flatMap(([, g]) => Array.from(g.values()));
  if (ao) obscurance(batches, distance, ao);
  let total = 0;
  const attr = (type, data) => doc.createAccessor().setType(type).setArray(data).setBuffer(buf);
  for (const [part, bucket] of groups) {
    const origin = vec().setFromMatrixPosition(part.matrixWorld);
    const node = doc.createNode(part.name).setTranslation(origin.toArray());
    scene.addChild(node);
    const mesh = doc.createMesh(part.name + "_mesh");
    const payload = doc.createNode(part.name + "_shell").setMesh(mesh);
    node.addChild(payload);
    for (const [finish, b] of bucket) {
      const [metal, rough] = surface[finish];
      const material = (mats[finish] ??= doc
        .createMaterial(finish)
        .setMetallicFactor(metal)
        .setRoughnessFactor(rough));
      for (let i = 0; i < b.p.length; i += 3) {
        b.p[i] -= origin.x;
        b.p[i + 1] -= origin.y;
        b.p[i + 2] -= origin.z;
      }
      total += b.i.length / 3;
      const prim = doc
        .createPrimitive()
        .setMaterial(material)
        .setIndices(attr("SCALAR", new Uint32Array(b.i)))
        .setAttribute("POSITION", attr("VEC3", new Float32Array(b.p)))
        .setAttribute("NORMAL", attr("VEC3", new Float32Array(b.n)))
        .setAttribute("COLOR_0", attr("VEC3", new Float32Array(b.c)))
        .setAttribute("TEXCOORD_0", attr("VEC2", new Float32Array(b.uv)));
      mesh.addPrimitive(prim);
    }
  }
  await doc.transform(weld(), prune({ keepLeaves: true, keepAttributes: true }));
  if (lod) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: lod, error: 0.018 }));
  await doc.transform(
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium",
      quantizeNormal: 10,
      quantizePosition: 15,
      quantizeColor: 8,
    }),
  );
  const output = modelPath(file);
  await io.write(output, doc);
  console.log(file, total, "triangles before compression", batches.length, "close-up batches");
}

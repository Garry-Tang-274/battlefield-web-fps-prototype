// Render the actual moving pieces at rest. One alpha strip supplies all five
// menu tabs and can be tinted in CSS without a runtime WebGL readback.
import T from "three";
import path from "node:path";
import sharp from "sharp";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { loadout } from "../../src/art.js";
import { rasterize } from "./occlusion.mjs";
import { destination, modelPath } from "./paths.mjs";

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const size = 768,
  height = size / 2;
const atlas = Buffer.alloc(size * height * loadout.length * 4, 255);
for (const [i, id] of loadout.entries()) {
  const doc = await io.read(modelPath(id));
  const x = [],
    y = [],
    z = [],
    indices = [];
  const bounds = new T.Box2(),
    point = new T.Vector3(),
    v = new T.Vector2(),
    element = [0, 0, 0];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const transform = new T.Matrix4().fromArray(node.getWorldMatrix());
    for (const primitive of mesh.listPrimitives()) {
      const a = primitive.getAttribute("POSITION"),
        first = x.length;
      for (let j = 0; j < a.getCount(); j++) {
        point.fromArray(a.getElement(j, element)).applyMatrix4(transform);
        bounds.expandByPoint(v.set(-point.z, -point.y));
        x.push(v.x);
        y.push(v.y);
        z.push(point.x);
      }
      for (const index of primitive.getIndices().getArray()) indices.push(first + index);
    }
  }
  const extent = bounds.getSize(new T.Vector2());
  const center = bounds.getCenter(new T.Vector2());
  const scale = Math.min((size - 12) / extent.x, (height - 20) / extent.y);
  for (let j = 0; j < x.length; j++) {
    x[j] = size / 2 + (x[j] - center.x) * scale;
    y[j] = height / 2 + (y[j] - center.y) * scale;
  }
  const depth = new Float32Array(size * height).fill(-Infinity);
  rasterize(size, x, y, z, indices, depth);
  for (let j = 0; j < depth.length; j++)
    atlas[4 * (i * depth.length + j) + 3] = Number.isFinite(depth[j]) ? 255 : 0;
}
await sharp(atlas, { raw: { width: size, height: height * loadout.length, channels: 4 } })
  .resize(192)
  .webp({ lossless: true })
  .toFile(path.join(destination, "loadout.webp"));

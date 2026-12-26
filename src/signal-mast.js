// Weatherproof pilot mast. Bolted to a low foot, never to the point centre:
// that is a live route through the apron, not another piece of cover.
import { batchScenery, cube, finish, half } from "./scenery.js?rev=20261226-r2";

const T = window.THREE;
const kits = new Map();
const steel = 0x788889,
  alloy = 0xc6cac0,
  enamel = 0xe4ab42,
  tar = 0x293941;
export const HALYARD = 0.135;

function casting(h, detail) {
  const frame = new T.Group();
  const plate = (tone) => finish("patina", tone, 1.1);
  const block = (x, y, z, w, l, d, tone) =>
    cube(frame, x, y, z, w, l, d, plate(tone));
  function round(y, r, l, tone, n = 12, top = r, x = 0, z = 0) {
    const g = new T.CylinderGeometry(top, r, l, n, 1, l > 1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        uv.getX(i) * r * 5.72,
        uv.getY(i) * (i < 2 * (n + 1) ? l * 0.91 : r * 2),
      );
    const part = new T.Mesh(g, plate(tone));
    part.position.set(x, y, z);
    part.castShadow = part.receiveShadow = true;
    frame.add(part);
    return part;
  }

  // The two apertures between the collars carry the status light.
  const n = detail ? 16 : 8;
  round(0.104, 0.469, 0.25, tar, n, 0.431);
  round(0.315, 0.31, 0.18, steel, n, 0.29);
  round(0.51, 0.298, 0.051, tar, n);
  round(0.61, 0.254, 0.158, alloy, n, 0.108);
  round((h + 0.54) / 2, 0.078, h - 0.61, steel, n, 0.054);
  round(h - 0.106, 0.116, 0.104, tar, n);
  round(h + 0.077, 0.116, 0.036, tar, n, 0.091);
  for (const sign of [-1, 1])
    round(
      (h + 0.65) * 0.5,
      0.013,
      h - 0.96,
      alloy,
      detail ? 6 : 3,
      0.013,
      sign * HALYARD,
    );
  if (detail) {
    round(0.038, 0.476, 0.038, steel, 16);
    round(0.244, 0.36, 0.044, alloy, 16);
    round(0.393, 0.314, 0.041, tar, 16);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      round(
        0.25,
        0.032,
        0.077,
        tar,
        6,
        0.032,
        0.393 * Math.cos(a),
        0.393 * Math.sin(a),
      );
      const strap = block(
        0.303 * Math.sin(a),
        0.45,
        0.303 * Math.cos(a),
        0.024,
        0.119,
        0.026,
        tar,
      );
      strap.rotation.y = a;
    }
    for (const y of [0.73, 0.806, 1.28, h * 0.53, h - 0.32])
      round(y, 0.087, 0.042, alloy);
    for (const y of [0.895, 1.058, 1.221]) round(y, 0.081, 0.112, enamel);

    // The sheave, continuous halyard and drum are on the fly side. A
    // cleated return runs down the back of the pole, not across the fabric.
    for (const sign of [-1, 1]) {
      block(0, h - 0.157, sign * 0.038, 0.296, 0.09, 0.027, steel);
      block(0, 0.797, sign * 0.067, 0.315, 0.196, 0.033, tar);
      round(0.81, 0.112, 0.023, enamel, 12, 0.112, 0, 0.092 * sign).rotation.x =
        half;
      round(0.81, 0.046, 0.044, alloy, 8, 0.046, 0, 0.112 * sign).rotation.x =
        half;
      round(
        h - 0.151,
        0.047,
        0.037,
        enamel,
        8,
        0.047,
        0.103 * sign,
      ).rotation.x = half;
      round(h - 0.151, 0.02, 0.116, tar, 6, 0.02, 0.103 * sign).rotation.x =
        half;
      round(h, 0.012, 0.156, steel, 6, 0.012, 0.103 * sign);
    }
  }
  // The same packed, weathered plate as the rest of the port. The entire
  // casting, including the two lines, is one static draw.
  batchScenery(frame, null, true);
  return frame.children[0];
}

function lenses(h) {
  const group = new T.Group();
  const glass = new T.MeshBasicMaterial({ toneMapped: false });
  for (const [y, r, l] of [
    [h, 0.099, 0.14],
    [0.447, 0.283, 0.14],
    [0.288, 0.312, 0.016],
    [0.322, 0.309, 0.016],
    [0.356, 0.305, 0.016],
  ]) {
    const lens = new T.Mesh(
      new T.CylinderGeometry(r, r, l, 16, 1, true),
      glass,
    );
    lens.position.y = y;
    group.add(lens);
  }
  batchScenery(group);
  return group.children[0].geometry;
}

export function signalMast(flag, height) {
  if (!kits.has(height))
    kits.set(height, {
      near: casting(height, true),
      far: casting(height, false),
      glass: lenses(height),
    });
  const { near, far, glass } = kits.get(height);
  const frame = near.clone(false);
  // Same buffers but a separate draw range: the three inlaid strips on
  // the capstan fill in step with this site's hoist.
  const housing = new T.BufferGeometry();
  housing.setIndex(glass.index);
  for (const [key, attr] of Object.entries(glass.attributes))
    housing.setAttribute(key, attr);
  const lamps = new T.Mesh(
    housing,
    new T.MeshBasicMaterial({ toneMapped: false }),
  );
  flag.add(frame, lamps);
  return { frame, lamps, near: near.geometry, far: far.geometry };
}

export function signalHeight(mast, height) {
  mast.lamps.geometry.setDrawRange(0, (2 + Math.round(height * 3)) * 16 * 6);
}

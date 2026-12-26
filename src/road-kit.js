import { canvasMap } from "./art.js?rev=20261226-r1";
import { rng } from "./core.js?rev=20261226-r1";

const T = window.THREE;

// Bed the scan's uneven foot into the apron without raising the lifting eyes.
export const barrierBase = -0.085;
export const barrierHeight = 1.15 - barrierBase;

// A run has a matching pair of end caps and at most one inventory stencil.
// Their orientation is in street coordinates, independent of scan rotation,
// camera distance, or the removal of one of the adjacent blocks.
export function markRun(pieces) {
  const { x, z } = pieces[0];
  const r = rng(Math.round(x * 7919 + z * 11371));
  const cap = Math.floor(r() * 4);
  const stamp = 1 + Math.floor(r() * (pieces.length - 2));
  const label = [0, 2, 3, 0, 1][Math.floor(r() * 5)];
  for (const [i, piece] of pieces.entries()) {
    // First four slots are interior panels, then the left and right cap.
    if (!i) piece.coat = 4 + cap;
    else if (i === pieces.length - 1) piece.coat = 8 + cap;
    else piece.coat = i === stamp ? label : Math.floor(r() * 2);
  }
}

// Twelve triangles, like the other distant props. The asymmetric taper and
// six UV islands come from the decoded concrete_road_barrier_02 scan. Keep
// them inside the scan's borders so distant mips don't pull in a black seam.
let shell;
export function roadShell() {
  if (shell) return shell;
  const g = new T.BoxGeometry();
  const { position: p, uv, normal } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2,
      y = p.getY(i) * 2,
      z = p.getZ(i) * 2;
    const top = y > 0;
    p.setXYZ(
      i,
      top ? x * 0.483 + 0.011 : x * 0.496,
      top ? 0.399 : -0.49,
      top ? z * 0.185 + 0.128 : z * 0.484,
    );
    if (normal.getZ(i)) {
      if (z > 0)
        uv.setXY(i, 0.535 + 0.298 * x - 0.015 * y, 0.785 - 0.17 * y - 0.02 * x);
      else uv.setXY(i, 0.519 + 0.297 * x, 0.337 + 0.185 * y);
    } else if (normal.getX(i)) {
      if (x > 0)
        uv.setXY(i, 0.91 + (top ? 0.022 : 0.057) * z, 0.748 + 0.17 * y);
      else
        uv.setXY(
          i,
          0.925 + 0.03 * y - (top ? 0.018 : 0.044) * z,
          0.212 + 0.15 * y,
        );
    } else if (top) uv.setXY(i, 0.516 + 0.29 * x, 0.566 + 0.023 * z);
    else uv.setXY(i, 0.093 + 0.06 * z, 0.657 + 0.294 * x);
  }
  g.setAttribute("uv2", uv);
  g.computeVertexNormals();
  shell = g;
  return shell;
}

function reflector(c, x, y) {
  c.fillStyle = "#251d16ba";
  c.fillRect(x, y, 17, 7);
  c.fillStyle = "#ee6526";
  c.fillRect(x + 1, y + 1, 15, 4);
  c.fillStyle = "#ffd495";
  c.fillRect(x + 1, y + 1, 15, 1);
}

function endCap(c, style) {
  const [base, ink] = [
    ["#dca338", "#17191a"],
    ["#e3d9bf", "#af3520"],
    ["#222721", "#efb54b"],
    ["#ded8ba", "#244251"],
  ][style];
  c.fillStyle = base;
  if (style === 2) {
    c.fillRect(183, 22, 73, 23);
    c.fillStyle = ink;
    c.fillRect(186, 25, 70, 17);
    c.fillRect(186, 48, 70, 3);
    reflector(c, 163, 23);
    return;
  }
  // The far edge turns onto the end face. Keep the reflector on the flat.
  c.fillRect(160, 17, 96, 79);
  c.save();
  c.beginPath();
  c.rect(160, 17, 96, 79);
  c.clip();
  c.fillStyle = ink;
  if (style < 2) {
    c.transform(1, 0, -0.68, 1, 0, 0);
    for (let x = 156; x < 335; x += 46) c.fillRect(x, 17, 23, 79);
  } else {
    c.fillRect(160, 26, 96, 52);
    c.fillRect(160, 82, 96, 4);
    c.fillStyle = base;
    c.transform(1, 0, -0.54, 1, 0, 0);
    c.fillRect(205, 26, 6, 52);
    c.fillRect(216, 26, 3, 52);
  }
  c.restore();
  c.fillStyle = ink;
  c.fillRect(153, 17, 4, 79);
  reflector(c, 129, 20);
}

function stock(c, style) {
  c.fillStyle = "#202523dc";
  if (style === 2) {
    c.font = "bold 20px Arial";
    c.fillText("BK-28", 99, 69);
    c.fillRect(99, 73, 57, 1.5);
    c.clearRect(107, 47, 1, 29);
    c.clearRect(135, 47, 1, 29);
  } else if (style === 3) {
    c.font = "bold 17px Arial";
    c.fillText("07", 60, 64);
    c.fillRect(58, 42, 23, 2);
    c.fillRect(58, 69, 23, 2);
  }
  if (style % 2)
    for (const x of [47, 202]) {
      c.fillStyle = "#171f1edb";
      c.fillRect(x, 25, 9, 2);
      c.fillRect(x + 3, 17, 3, 9);
      c.fillRect(x + 1, 18, 7, 1);
    }
}

let signs;
export function roadPaint() {
  return (signs ??= canvasMap(1024, 256, (c) => {
    const r = rng(16802);
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate((i % 4) * 256, i < 4 ? 128 : 0);
      if (i < 4) stock(c, i);
      else endCap(c, i - 4);
      c.restore();
    }
    // Chipped enamel, fine chips and long scrapes from handling.
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 5600; i++) {
      c.globalAlpha = 0.2 + r() * 0.8;
      c.fillRect(
        r() * 1024,
        r() * 256,
        0.68 + 12 * r() ** 8,
        0.4 + 3 * r() ** 5,
      );
    }
  }));
}

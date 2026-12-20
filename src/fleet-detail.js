// Conservative reference half-span in metres.
// Measure the hull, not a single decorative blade, but keep aircraft with
// broad wings readable and protect the smaller open-frame bikes.
export function referenceSpan(chassis) {
  return Math.max(
    2.4,
    chassis.halfLength,
    chassis.halfWidth,
    chassis.roof * 0.84,
    (chassis.rotor ?? 0) * 0.78,
    chassis.wing ?? 0,
  );
}

// A sight looking down a road sees the width of a parked vehicle, not its
// length. Project its yaw-expanded bounds onto both camera axes.
// Keep the unaided view and aircraft span, with room for a traversing turret.
function extent(box, axis) {
  return (
    (Math.abs(axis.x) * (box.maxX - box.minX) +
      Math.abs(axis.z) * (box.maxZ - box.minZ) +
      Math.abs(axis.y) * (box.maxY - box.minY)) /
    2
  );
}
export function sightSpan(span, chassis, box, { right, up, focal }) {
  if (focal <= 1.4 || chassis.air) return span;
  return Math.min(
    span,
    Math.max(
      extent(box, right),
      extent(box, up),
      (span * 1.4) / focal,
      chassis.tracked ? span * 0.84 : 0,
    ),
  );
}

export function projectedSpan(halfSpan, depth, focal, density = 0) {
  // The full span in NDC divided by two gives a fraction of the view height.
  // Beyond 1.4 optical depths exponential-squared fog transmits <15%.
  // Let the silhouette carry that last sliver of contrast, even at 7x.
  const weight = Math.max(0, Math.min(1, (2.1 - depth * density) / 0.7));
  return (halfSpan * focal * weight) / Math.max(0.1, depth);
}

// Use the same dead band at every magnification. Contact darkening outlives
// the switch, then fades separately as the silhouette gets smaller still.
export const proxyHull = (span, wasProxy) => span < (wasProxy ? 0.05 : 0.042);
export function contactGain(span) {
  const t = Math.max(0, Math.min(1, (span - 0.019) / 0.021));
  return t * t * (3 - 2 * t);
}

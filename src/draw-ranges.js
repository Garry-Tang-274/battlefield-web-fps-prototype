// Keep the original vertices, normals and UVs even at cell boundaries.
// A turn that doesn't cross a cell needs neither an upload nor a regroup.
const T = window.THREE;

export function casterBounds(box) {
  const center = box.getCenter(new T.Vector3());
  // A 30 m wide bundle of pipes is not a 30 m tall tower. Its actual top
  // limits the cast shadow, particularly with the sun just above the sea.
  return { center, radius: center.distanceTo(box.max), top: box.max.y };
}

export function drawRanges(geometry, regions, shadow = false) {
  return selector(geometry, regions, shadow, false);
}

// Contiguous island rows form only a few spans. Reusing the immutable
// index avoids streaming most of a megabyte on every fast turn.
export function drawGroups(geometry, regions) {
  geometry.addGroup(0, geometry.index.count, 0);
  return selector(geometry, regions, false, true);
}

function selector(geometry, regions, shadow, grouped) {
  const index = geometry.index;
  const all = grouped ? index.array : index.array.slice();
  const position = geometry.attributes.position;
  const box = new T.Box3(),
    p = new T.Vector3();
  for (const region of regions) {
    if (!region.bounds) {
      box.makeEmpty();
      for (let i = region.start; i < region.end; i++)
        box.expandByPoint(p.fromBufferAttribute(position, all[i]));
      region.bounds = casterBounds(box);
    }
    region.visible = true;
  }
  if (!grouped) index.setUsage(T.DynamicDrawUsage);
  let lastView,
    revision,
    active = true;
  return (view) => {
    // All theatres share the island geometry, but their view counters are
    // independent. The uncropped menu / chart passes null.
    if (lastView === view && revision === view?.serial) return active;
    lastView = view;
    revision = view?.serial;
    let changed = false;
    for (const region of regions) {
      const visible = !view || view.visible(region.bounds, shadow);
      if (region.visible !== visible) changed = true;
      region.visible = visible;
    }
    if (!changed) return active;
    // Trees and pipes scatter into many disjoint runs: compact those
    // into one draw instead of adding a separate call per visible tree.
    if (grouped) geometry.clearGroups();
    let count = 0;
    for (let i = 0; i < regions.length; i++) {
      if (!regions[i].visible) continue;
      const start = regions[i].start;
      while (regions[i + 1]?.visible) i++;
      const end = regions[i].end;
      if (grouped) geometry.addGroup(start, end - start, 0);
      else index.array.set(all.subarray(start, end), count);
      count += end - start;
    }
    active = count > 0;
    if (grouped) return active;
    geometry.setDrawRange(0, count);
    if (active) {
      index.updateRange.count = count;
      index.needsUpdate = true;
    }
    return active;
  };
}

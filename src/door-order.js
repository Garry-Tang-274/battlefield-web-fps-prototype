// The door is the anchor for both phases. No enemy locations, actor
// references or damage events travel with the order or the public snapshot.
import { circleFree, distance } from "./core.js?rev=20261229-r1";
import { screened } from "./smoke.js?rev=20261229-r1";

export const STACK_REACH = 24;

export function canStack(g, hit, eye) {
  const p = g.player;
  return (
    hit?.item.kind === "seal" &&
    !hit.item.collider.disabled &&
    hit.range <= STACK_REACH &&
    !!g.bots.length &&
    g.mode !== "training" &&
    g.mode !== "challenge" &&
    !p.vehicle &&
    !p.dead &&
    !p.para &&
    !p.swimming &&
    !screened(g, eye, hit.at)
  );
}

export function doorOrder(g, hit) {
  const panel = g.world.barricades.indexOf(hit.item);
  if (panel < 0 || hit.item.kind !== "seal" || hit.item.collider.disabled)
    return null;
  const { x, z } = hit.item,
    { x: nx, z: nz } = hit.normal;
  return {
    kind: "stack",
    panel,
    x,
    z,
    nx,
    nz,
    heading: Math.atan2(nx, nz),
    until: g.time + (g.teamSize > 6 ? 36 : 22),
    ready: 0,
    count: g.teamSize > 6 ? 3 : 2,
  };
}

export function trackDoor(g, o) {
  const item = g.world.barricades[o.panel];
  if (!item || item.x !== o.x || item.z !== o.z || item.kind !== "seal")
    return false;
  if (o.kind === "clear") return !!item.collider.disabled;
  if (item.collider.disabled) {
    // A friendly or hostile explosion opens the same physical passage.
    // Only redirect the assigned fireteam; aid and evasions still win.
    o.kind = "clear";
    o.until = g.time + 12;
  }
  o.ready = 0;
  for (const b of g.bots) {
    if (b.team !== 1 || b.id >= o.count) continue;
    if (o.kind === "clear") {
      b.navTime = b.routeUntil = 0;
      continue;
    }
    if (
      !b.alive ||
      b.assisting ||
      b.evade ||
      b.passenger ||
      b.insertion ||
      g.player.medic === b ||
      !b.dest?.doorPost ||
      distance(b, b.dest) > 1.1
    )
      continue;
    const front = (b.x - o.x) * o.nx + (b.z - o.z) * o.nz;
    if (front > 0 && front < 5.5 && distance(b, o) < 6) o.ready++;
  }
  return true;
}

// Watch outward along the shopfront while waiting, then cover opposite
// corners. These idle sectors never outrank a contact or a movement target.
export function doorBearing(o, b, time) {
  const sway = 0.23 * Math.sin(time * 1.26 + b.id);
  const outside = o.kind === "stack";
  if (b.id === 2) return o.heading + (outside ? Math.PI : 0) + sway;
  const side = b.id === 0 ? 1 : -1;
  return o.heading - side * (outside ? 1.84 : 0.76) + sway;
}

// Keep the centreline empty for the player. If a stall blocks one jamb,
// work backwards on that shoulder rather than sending the soldier around
// the building to "wait" inside. Fan out beyond the threshold on release.
export function doorSlot(g, b, nav) {
  const o = g.order,
    enter = o.kind === "clear",
    reserve = b.id === 2;
  const sign = b.id === 1 ? -1 : 1;
  const point = (across, depth) => ({
    x: o.x + o.nz * across + o.nx * depth,
    z: o.z - o.nx * across + o.nz * depth,
    stop: enter ? 0.88 : 0.58,
    doorPost: true,
  });
  const layers = enter
    ? reserve
      ? [6.6, 5.8, 4.8, 3.65, 2.4]
      : [4.6, 3.4, 2.65, 1.8]
    : reserve
      ? [4.25, 5, 3.6, 2.75, 1.65]
      : [1.5, 2.2, 3.1, 4.1];
  const offsets = enter
    ? reserve
      ? [0, 1.1, -1.1]
      : [2.9, 2.1, 1.45, 0.91]
    : reserve
      ? [2, -2, 3.5, -3.5, 4.9, -4.9]
      : [2.64, 3.4, 2.17, 4.18, 1.57];
  const threshold = point(0, enter ? -0.86 : 0.86);
  let fallback;
  for (const depth of layers)
    for (const lateral of offsets) {
      const spot = point(sign * lateral, enter ? -depth : depth);
      if (!circleFree(spot.x, spot.z, 0.64, g.world.obstacles)) continue;
      if (nav) {
        const anchor = nav.anchor(spot, 2.4);
        if (!anchor || !nav.clear(anchor, spot, g.world.mobile, 0.43)) continue;
        // Skip isolated niches that would force a detour through a back door.
        if (!nav.clear(threshold, spot, g.world.mobile, 0.43)) continue;
      }
      fallback ??= spot;
      if (
        !g.bots.some(
          (m) =>
            m !== b &&
            m.team === b.team &&
            m.alive &&
            m.dest?.doorPost &&
            distance(m.dest, spot) < 1.7,
        )
      )
        return spot;
    }
  // A vehicle may occupy the whole shoulder. Stay outside and let ordinary
  // route planning retry rather than claiming a position through a wall.
  return fallback ?? { x: b.x, z: b.z, stop: 0.65 };
}

// The nav grid has only one centre cell in a 3.4 m doorway. Split the
// first pair onto separate tracks before it narrows. Vehicles, rubble or
// a late arrival on the other side leave the ordinary route in charge.
export function throughDoor(g, b, nav) {
  const o = g.order;
  if (
    !b.dest.doorPost ||
    o?.kind !== "clear" ||
    b.id > 1 ||
    (b.x - o.x) * o.nx + (b.z - o.z) * o.nz < 0.66 ||
    distance(o, b) > 6
  )
    return;
  const side = b.id === 0 ? 0.86 : -0.86;
  const gate = (depth) => ({
    x: o.x + o.nz * side + o.nx * depth,
    z: o.z - o.nx * side + o.nz * depth,
  });
  const near = gate(0.84),
    far = gate(-0.9);
  const free = (a, c) => nav.clear(a, c, g.world.mobile, 0.5);
  if (free(b, near) && free(near, far) && free(far, b.dest))
    return [near, far, b.dest];
}

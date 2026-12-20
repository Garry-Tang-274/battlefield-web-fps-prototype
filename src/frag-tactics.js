import {
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261220-r1";
import { sightPoint } from "./awareness.js?rev=20261220-r1";
import { screened } from "./smoke.js?rev=20261220-r1";
import { flooded } from "./theatre.js?rev=20261220-r1";
import { makeThrow, predictThrow } from "./throw.js?rev=20261220-r1";

export function fragStock() {
  return {
    next: 5,
    ready: { 1: 0, "-1": 0 },
    sites: [],
    seen: new WeakMap(),
  };
}

// A fresh, first-hand sighting only. No sound bearings, squad pings or
// reading the opponent's live coordinates to aim or lead the throw.
function observation(g, b) {
  const u = b.target,
    seen = b.recalled;
  if (
    !u ||
    u.chassis ||
    u.para ||
    u.vehicle ||
    u.ride ||
    u.passenger ||
    u.insertion ||
    u.invulnerable > 0 ||
    (u === g.player
      ? g.player.dead || b.team === 1
      : !u.alive || u.team === b.team) ||
    seen?.kind !== "sight" ||
    seen.hull ||
    !(seen.time <= g.time && g.time - seen.time <= 0.11 && seen.until > g.time)
  )
    return null;
  return seen;
}

function clear(g, b, seen) {
  const eye = sightPoint(g, b);
  return !screened(g, eye, seen) && lineOfSight(eye, seen, g.world.obstacles);
}

function crowded(g, b, at) {
  if (b.team === 1 && !g.player.dead && distance(g.player, at) < 13)
    return true;
  for (const mate of g.bots) {
    if (mate.team !== b.team || !mate.alive || mate === b) continue;
    if (distance(mate, at) < 11.5) return true;
  }
  // Do not turn a warning throw into a chain of instant secondary blasts.
  for (const barrel of g.world.destructibles || [])
    if (!barrel.exploded && distance(barrel, at) < 7.8) return true;
  return false;
}

// Check the actual swept path with bounces, then throw a fresh, unstepped
// grenade. The preview never consumes any of the 2.8 s reaction window.
export function fragThrow(g, plan) {
  const { b, at, threat, pitch } = plan;
  const seen = observation(g, b);
  if (
    !seen ||
    b.target !== plan.target ||
    distance(seen, threat) > 1.8 ||
    !clear(g, b, seen) ||
    (seen !== threat && !clear(g, b, threat))
  )
    return null;
  const d = distance(b, at);
  if (d < 14 || d > 26) return null;
  const scale = Math.cos(pitch) / d;
  const dir = {
    x: (at.x - b.x) * scale,
    y: Math.sin(pitch),
    z: (at.z - b.z) * scale,
  };
  const walls = g.world.obstacles;
  const prop = makeThrow(sightPoint(g, b), dir, { vx: 0, vz: 0 }, false, walls);
  const preview = { ...prop, at: { ...prop.at }, v: { ...prop.v } };
  const end = predictThrow(preview, walls, () => {});
  const gap = distance(end, seen);
  if (
    distance(end, b) < 14 ||
    distance(end, at) > 2 ||
    distance(end, threat) < 3.2 ||
    gap < 3.2 ||
    gap > 6.2 ||
    Math.abs(end.y - at.y) > 0.75 ||
    flooded(end.x, end.z) ||
    !lineOfSight(end, seen, walls) ||
    crowded(g, b, end)
  )
    return null;
  prop.source = b;
  return prop;
}

// One observation per squad decision, not one trajectory per bot per tick.
// Wait for a held firing position; a moving silhouette is a rifle problem.
export function planFrag(g, stock, available) {
  if (
    g.time < stock.next ||
    (stock.ready[1] > g.time && stock.ready[-1] > g.time)
  )
    return null;
  stock.sites = stock.sites.filter((s) => s.until > g.time);
  let best = null,
    high = -Infinity;
  for (const b of g.bots) {
    if (!b.alive || b.passenger || b.insertion || stock.ready[b.team] > g.time)
      continue;
    const seen = observation(g, b);
    if (!seen) {
      stock.seen.delete(b);
      continue;
    }
    const previous = stock.seen.get(b);
    if (
      !previous ||
      previous.target !== b.target ||
      previous.life !== b.lives ||
      seen.time - previous.last > 0.51 ||
      distance(previous.at, seen) > 1.2
    ) {
      stock.seen.set(b, {
        target: b.target,
        life: b.lives,
        at: seen,
        last: seen.time,
      });
      continue;
    }
    previous.last = seen.time;
    const held = seen.time - previous.at.time;
    const d = distance(b, seen);
    if (
      held < 0.58 ||
      d < 19 ||
      d > 29 ||
      !available(g, b, true) ||
      b.sightHold > 0 ||
      b.burst ||
      g.time - b.lastFired < 0.11 ||
      stock.sites.some((s) => distance(s, seen) < 18)
    )
      continue;
    const engaged = b.underFire > 0 || g.time - b.lastFired < 1.4;
    if (!engaged && held < 1.1) continue;
    const rank =
      Math.min(2, held) + (engaged ? 1 : 0) - Math.abs(d - 23) * 0.06;
    if (rank <= high) continue;

    // Land short and off the firing line, not under a stationary player's
    // boots. They can retreat from the lane or challenge the exposed arm.
    const ux = (seen.x - b.x) / d,
      uz = (seen.z - b.z) / d;
    const side = b.id % 2 ? 1.5 : -1.5;
    const x = seen.x - ux * 4.1 - uz * side;
    const z = seen.z - uz * 4.1 + ux * side;
    const at = { x, y: surfaceHeight(x, z) + 0.14, z };
    if (Math.abs(at.y - b.y) > 2 || flooded(x, z) || crowded(g, b, at))
      continue;
    const pitch = clamp(
      (distance(b, at) - 15.25) / 31 +
        (at.y - 0.14 - b.y + (b.duck || 0)) * 0.07,
      -0.1,
      0.36,
    );
    best = { b, target: b.target, at, pitch, threat: seen, began: g.time };
    high = rank;
  }
  return best;
}

export function spendFrag(g, stock, { b, at }) {
  b.fragLife = b.lives ?? 0;
  stock.next = g.time + 5;
  stock.ready[b.team] = g.time + (g.teamSize > 6 ? 18 : 26);
  stock.sites.push({ x: at.x, z: at.z, until: g.time + 28 });
}

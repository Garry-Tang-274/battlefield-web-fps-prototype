import {
  circleFree,
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r2";
import { STRIP } from "./theatre.js?rev=20261226-r2";
import { screened } from "./smoke.js?rev=20261226-r2";
import {
  LINK_TIME,
  carriedLink,
  linkSite,
} from "./broadside.js?rev=20261226-r2";

// Find open spaces on the actual navigation grid, not through roofed depots,
// and vary the approach after each exchange rather than camping one pad.
export function prepareLinks(g, nav) {
  const full = g.teamSize > 6;
  for (const q of g.broadside.lanes) {
    const center = q.lane * STRIP;
    q.sites = [];
    for (const offset of [0, -15, 16, -28, 28]) {
      let choice,
        best = -Infinity;
      for (const side of [-1, 1]) {
        for (const depth of [0, 2, 4]) {
          const p = nav.anchor({ x: center + offset, z: depth * side }, 5);
          if (!p || !circleFree(p.x, p.z, 1.18, g.world.colliders, 0.1, 2.6))
            continue;
          const score = -Math.abs(p.z) - Math.abs(p.x - center - offset);
          if (score > best) {
            choice = { ...p, y: surfaceHeight(p.x, p.z) };
            best = score;
          }
        }
      }
      if (choice && !q.sites.some((p) => distance(p, choice) < 6))
        q.sites.push(choice);
    }
    if (!q.sites.length) q.sites.push(q.home);
    q.home = q.sites[0];
    Object.assign(q, q.home);
    q.landing = [];
    for (const side of [1, -1]) {
      // Probe both shoulders for egress options, even under a bridge.
      for (const x of [-32, -21, -13, -7, 0, 7, 13, 21, 32]) {
        for (const depth of [2, 6, 11]) {
          const p = nav.anchor(
            { x: center + x, z: -side * (g.broadside.line + depth) },
            4,
          );
          if (
            !p ||
            -p.z * side < g.broadside.line + 1 ||
            !circleFree(p.x, p.z, 0.92, g.world.colliders, 0.08, 30)
          )
            continue;
          let shelter = 0;
          for (const slope of [-1, 0, 1]) {
            const from = {
              x: p.x + slope * 11,
              y: 1.6,
              z: p.z - side * (full ? 22 : 15),
            };
            const to = { x: p.x, y: 1.1, z: p.z };
            if (!lineOfSight(from, to, g.world.colliders)) shelter++;
          }
          q.landing.push({ ...p, y: surfaceHeight(p.x, p.z), side, shelter });
          break;
        }
      }
    }
  }
}

const objective = (g, bot) =>
  g.broadside.lanes.length === 1
    ? g.broadside.lanes[0]
    : g.broadside.lanes[bot.lane + 1];

// Both headquarters hear deployments and strikes. Use a short, fading
// memory of breaches instead of reading opponents behind cover. A reserve
// takes time to cross an island, so a defended loss still matters at reset.
export function lanePressure(g, q, team) {
  let pressure = 0;
  for (const side of [1, -1]) {
    const times = g.broadside.hits[side > 0 ? "blue" : "red"];
    for (let i = times.length - 1; i >= 0; i--) {
      const hit = times[i],
        age = g.time - hit.time;
      if (age > 78) break;
      if (hit.lane === q.lane)
        pressure += (side === team ? -0.75 : 1.92) * (1 - age / 78);
    }
  }
  if (q.phase === "link" || q.phase === "flight")
    pressure += q.side === team ? -0.48 : 2.28;
  else if (q.phase === "run") pressure += q.side === team ? 0.37 : 1.12;
  return Math.max(-1, Math.min(4, pressure));
}

export function navalPatrol(g, v, last) {
  let best,
    score = -Infinity;
  for (const q of g.broadside.lanes) {
    const value =
      lanePressure(g, q, v.team) +
      (q.contested ? 0.54 : 0) -
      distance(q, v) / 591 -
      (q === last ? 1.51 : 0);
    if (value > score) {
      score = value;
      best = q;
    }
  }
  return best;
}

// Prefer a sheltered shoulder, but don't cross an entire island to reach it.
function approach(g, q, u) {
  const side = u === g.player ? 1 : u.team;
  let nearest = null,
    best = Infinity;
  for (const dest of q.landing) {
    if (dest.side !== side || !linkSite(g, q, dest)) continue;
    const cost =
      distance(u, dest) +
      Math.abs(dest.x - u.x) * 0.48 -
      dest.shelter * (u === g.player ? 1 : 2.8) +
      (Math.sign(dest.x - q.lane * STRIP) === (q.cycle % 2 ? -1 : 1) ? 0 : 2);
    if (cost < best) {
      best = cost;
      nearest = dest;
    }
  }
  return nearest || { x: q.lane * STRIP, z: -side * (g.broadside.line + 4) };
}
export function linkDestination(g, q) {
  if (q.carrier !== g.player) return q;
  if (linkSite(g, q, g.player)) return null;
  if (
    !q.route ||
    !linkSite(g, q, q.route) ||
    distance(g.player, q.route) >
      Math.max(10, g.broadside.line + g.player.z + 5)
  ) {
    if (!q.route || q.routeCheck < g.time) {
      q.routeCheck = g.time + 0.4;
      q.route = {
        ...approach(g, q, g.player),
        id: q.id,
        line: true,
        radius: 1.2,
      };
    }
  }
  return q.route;
}
// Reserve one runner per side; otherwise a nearby rifleman in a sustained
// cover action can inadvertently keep everyone else off a loose transmitter.
export function planRunners(g) {
  const b = g.broadside;
  if (b.nextRun > g.time) return;
  b.nextRun = g.time + 0.53;
  for (const q of b.lanes) {
    for (const team of [1, -1]) {
      let runner,
        cost = Infinity;
      if (q.phase === "case")
        for (const u of g.bots) {
          if (
            !u.alive ||
            u.team !== team ||
            u.passenger ||
            u.insertion ||
            u.assisting ||
            u.evade ||
            u.rampGoal ||
            u === g.player.medic ||
            (team === 1 && g.order && u.id < (g.teamSize > 6 ? 3 : 2)) ||
            objective(g, u) !== q
          )
            continue;
          const d =
            distance(u, q) + (u.stalled > 0.7 ? 12 : 0) - (u.runner ? 2 : 0);
          if (d < cost) {
            cost = d;
            runner = u;
          }
        }
      for (const u of g.bots)
        if (u.team === team && objective(g, u) === q) {
          if (!u.runner && runner === u) {
            u.navTime = 0;
            u.coverTime = 0;
            u.coverDest = null;
          }
          u.runner = u === runner;
        }
    }
  }
}
export function broadsideGoal(g, b) {
  const q = carriedLink(g, b) || objective(g, b);
  if (q.carrier === b) {
    if (!q.route || !linkSite(g, q, q.route) || g.time > q.routeCheck) {
      q.route = approach(g, q, b);
      q.routeCheck = g.time + 3.6;
    }
    return { x: q.route.x, z: q.route.z, stop: 0.45 };
  }
  if (q.phase === "case" && b.runner) return { x: q.x, z: q.z, stop: 0.6 };
  // An echelon screen, point guard and two offset firing lines. A dropped
  // case recruits only the nearest free runner, not every surviving soldier.
  const slot = b.slot ?? b.role % 4,
    side = b.team;
  const rank = b.column?.rank ?? Math.floor(b.role / 4);
  const wing = (slot % 2 ? -1 : 1) * side;
  const waiting = q.phase === "flight" || q.phase === "reset";
  const at = waiting ? q.home : q;
  const same = q.side === side;
  let width = 5 + rank * 8 + (slot >= 2 ? 4 : 0);
  let depth = (slot >= 2 ? 9 : -1) + rank * 3;
  if (q.phase === "run") {
    width = 3.8 + rank * 5.5 + (slot >= 2 ? 3.5 : 0);
    depth = same ? (slot < 2 ? -7 : 4) : slot < 2 ? 6 : 14;
  } else if (q.phase === "link") {
    depth = same ? (slot < 2 ? -8 : 3) : slot < 2 ? 3 : 10;
    width = 3.5 + rank * 4.6 + (slot < 2 ? 1 : 4.5);
  }
  return {
    x: clamp(at.x + wing * width, q.lane * STRIP - 70, q.lane * STRIP + 70),
    z: clamp(at.z + side * (depth + (b.id % 3) * 1.75), -73, 73),
    stop: 1.45,
  };
}

// The radio advertises an installed link, not a firing solution. A shooter
// still needs a clear view; smoke and walls interrupt acquisition immediately.
export function linkThreat(g, b, from) {
  if (
    !g.broadside ||
    b.evade ||
    b.operating ||
    b.assisting ||
    b.screenCast ||
    b.pressure > 0.55
  )
    return null;
  const q = objective(g, b);
  if (
    q?.phase !== "link" ||
    q.side === b.team ||
    LINK_TIME - q.left < 0.65 + (b.id % 4) * 0.24
  )
    return null;
  const d = distance(q, b);
  if (
    d > (b.gun.id === "smg" ? 28 : b.gun.id === "dmr" ? 55 : 38) ||
    (b.target && distance(b, b.target) < 12 && q.left > 2 && b.slot !== 2)
  )
    return null;
  const at = { x: q.x, y: q.y + (d < 15 ? 0.62 : 2.15), z: q.z };
  return !screened(g, from, at) && lineOfSight(from, at, g.world.obstacles)
    ? at
    : null;
}

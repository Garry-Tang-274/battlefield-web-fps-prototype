import {
  clamp,
  distance,
  circleFree,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261216-r7";
import { carries } from "./modes.js?rev=20261216-r7";
import { following } from "./tactics.js?rev=20261216-r7";

// A column hears a contact at a position, not a live pointer to an enemy.
// An observation can turn teammates to look, but never bypass visibility.
export function notices(g, b, enemy, d) {
  if (d < 11 || b.target === enemy) return true;
  const dx = enemy.x - b.x,
    dz = enemy.z - b.z;
  const facing = (-Math.sin(b.yaw) * dx - Math.cos(b.yaw) * dz) / d;
  const report = b.column?.contact;
  if (report && report.until > g.time && distance(report, enemy) < 10)
    return true;
  const noisy =
    g.time - (enemy === g.player ? enemy.lastShot : enemy.lastFired) < 1.4;
  return (
    facing > -0.25 ||
    b.underFire > 0 ||
    (noisy && d < 43) ||
    (enemy.chassis && d < 46)
  );
}
export function shareContact(g, b, enemy) {
  if (!b.column || !enemy) return;
  const at = { x: enemy.x, z: enemy.z, until: g.time + 3.6 };
  b.recalled = at;
  const c = b.column;
  if (!c.contact || c.contact.until < g.time + 2.7) c.contact = at;
}

// A waypoint can fall inside a depot or on another squad member's slot.
// Nudge it to a walkable, unreserved patch before asking for a route.
export function openGoal(g, b, goal) {
  if (
    (!b.column && !following(g, b)) ||
    goal.cache ||
    b.assisting ||
    g.player.medic === b ||
    carries(g, b) ||
    b.runner
  )
    return goal;
  const walls = g.world.navigable;
  const edge = g.teamSize > 6 ? 295 : 78;
  function good(at) {
    if (
      Math.abs(at.x) > edge ||
      Math.abs(at.z) > edge ||
      !circleFree(at.x, at.z, 0.82, walls, surfaceHeight(at.x, at.z))
    )
      return false;
    for (const mate of g.bots) {
      if (!mate.alive || b === mate || !mate.dest || b.team !== mate.team)
        continue;
      if (Math.abs(at.x - mate.dest.x) < 2.7 && distance(at, mate.dest) < 2.7)
        return false;
    }
    return true;
  }
  if (good(goal)) return goal;
  for (const r of [3.2, 6.2, 9]) {
    for (let i = 0; i < 8; i++) {
      const a = b.id * 2.4 + (i * Math.PI) / 4;
      const alt = {
        x: goal.x + Math.sin(a) * r,
        z: goal.z + Math.cos(a) * r,
        stop: goal.stop,
      };
      if (good(alt)) return alt;
    }
  }
  return goal;
}

export function routeTo(g, nav, b, goal) {
  const old = b.dest;
  b.dest = openGoal(g, b, goal);
  // Long paths are not recomputed every second merely because another
  // member saw something. A changed destination or obstruction invalidates
  // the route. The close-in part is checked against mobile objects afresh.
  if (
    b.column &&
    b.path.length &&
    old &&
    b.stalled < 0.15 &&
    distance(b, old) > 32 &&
    distance(old, b.dest) < 0.65 &&
    g.time < b.routeUntil
  )
    return;
  b.path = nav.route(b, b.dest, g.world.mobile);
  b.routeUntil = g.time + 4.5;
}

export function walkRoute(g, b, next, walls, dt) {
  const length = b.dest ? distance(b, b.dest) : 0;
  if (
    !next ||
    length < b.dest.stop ||
    b.assistTime > 0 ||
    (g.player.medic === b && g.player.aid > 0)
  ) {
    b.stalled = 0;
    return;
  }
  const dx = next.x - b.x,
    dz = next.z - b.z;
  const d = Math.hypot(dx, dz) || 1,
    ux = dx / d,
    uz = dz / d;
  const join = g.order?.kind === "follow" && length > 6 && following(g, b);
  // A powered drone can outrun a walking escort. Catch up from behind,
  // without dragging the flank, ordered squads or rescuers along with it.
  const catchUp =
    g.escort &&
    b.post?.relay?.team === b.team &&
    b.post.owner === b.team &&
    (b.z - b.post.z) * b.team > 4 &&
    !following(g, b) &&
    !b.assisting &&
    g.player.medic !== b &&
    b.coverTime <= 0;
  const fast = (b.column && length > 36) || join;
  const inTransit =
    fast &&
    (b.duty === "relief" ||
      (g.front && b.team !== g.attack && b.z > b.post.z + 48));
  const pace =
    b.evade || inTransit || catchUp
      ? 5.9
      : carries(g, b)
        ? 4.8
        : b.target
          ? 2.95
          : fast
            ? 5.85
            : g.mode === "conquest"
              ? 3.65
              : 4.15;
  const speed = pace * (b.column ? 0.956 + 0.034 * b.slot : 1);
  let lateral = 0,
    brake = 0;
  // Lower-numbered members have priority at a narrow door. Steer far
  // enough ahead to prevent everybody taking the very same line.
  for (const other of g.bots) {
    if (other === b || !other.alive) continue;
    const x = other.x - b.x,
      z = other.z - b.z;
    if (Math.abs(x) > 3.5 || Math.abs(z) > 3.5) continue;
    const ahead = ux * x + uz * z;
    if (ahead < -0.4 || ahead > 3.5) continue;
    const side = -uz * x + ux * z;
    const space = b.team === other.team ? 2.35 : 1.45;
    if (Math.abs(side) > space) continue;
    const away =
      Math.abs(side) < 0.12 ? (b.id < other.id ? -1 : 1) : -Math.sign(side);
    const closing =
      (1 - Math.abs(side) / space) * (1 - Math.max(0, ahead) / 3.5);
    lateral += away * closing;
    if (b.id > other.id && ahead > 0) brake = Math.max(brake, closing);
  }
  const slide = clamp(lateral, -0.84, 0.84) * clamp(d * 1.6, 0.1, 1);
  const forward = Math.max(
    0.25,
    1 - Math.min(0.63, brake) - 0.34 * Math.abs(slide),
  );
  const travel = Math.min(d, speed * dt);
  const x = b.x,
    z = b.z;
  moveCircle(
    b,
    (ux * forward - uz * slide) * travel,
    (uz * forward + ux * slide) * travel,
    0.43,
    walls,
    b.y,
    1.8,
    g.world.limit - 3,
  );
  if ((b.x - x) * ux + (b.z - z) * uz < travel * 0.08) {
    b.stalled += dt;
    b.navTime = Math.min(b.navTime, 0.24);
    // A neighbour's steering suggestion may be blocked by a wall.
    if (b.stalled > 0.12 && Math.abs(slide) > 0.04)
      moveCircle(
        b,
        ux * travel * 0.75,
        uz * travel * 0.75,
        0.43,
        walls,
        b.y,
        1.8,
        g.world.limit - 3,
      );
  } else b.stalled = 0;
}

import {
  clamp,
  distance,
  circleFree,
  moveCircle,
  surfaceHeight,
} from "./core.js?rev=20261229-r4";
import { carries } from "./modes.js?rev=20261229-r4";
import { following } from "./tactics.js?rev=20261229-r4";
import { passingStep } from "./lane-clearance.js?rev=20261229-r4";
import { throughDoor } from "./door-order.js?rev=20261229-r4";
import { relayEscort, signalWing } from "./squads.js?rev=20261229-r4";
import { meeting } from "./signal-run.js?rev=20261229-r4";

// Movement draws peripheral vision. Even a full sprint directly behind
// the guard has to make a sound and turn them before it becomes a target.
export function notices(g, b, enemy, d) {
  if (b.target === enemy) return true;
  const dx = enemy.x - b.x,
    dz = enemy.z - b.z;
  const facing =
    (-Math.sin(b.yaw) * dx - Math.cos(b.yaw) * dz) /
    Math.max(0.01, Math.hypot(dx, dz));
  if (enemy.chassis) return d < 22 || facing > -0.15;
  const low = enemy.crouched || enemy.duck > 0.2;
  const running =
    enemy.sprint > 0.4 ||
    (enemy.moving && enemy.strideX ** 2 + enemy.strideZ ** 2 > 5.4 ** 2);
  const edge = enemy.prone ? 0.53 : low ? 0.31 : running ? -0.12 : 0.06;
  const near = 0.23 * clamp((7 - d) / 5.8, 0, 1);
  return (
    facing > edge - near + (d > 38 ? 0.12 : 0) - (b.underFire > 0 ? 0.14 : 0)
  );
}
export function shareContact(g, b, enemy, eye = enemy, kind = "sight") {
  if (!enemy) return;
  const at = {
    kind,
    x: eye.x,
    y: eye.y,
    z: eye.z,
    hull: !!enemy.chassis,
    time: g.time,
    until: g.time + 3.6,
  };
  b.recalled = at;
  const c = b.column;
  if (c && (!c.contact || c.contact.until < g.time + 2.7)) c.contact = at;
}

// A waypoint can fall inside a depot or on another squad member's slot.
// Nudge it to a walkable, unreserved patch before asking for a route.
export function openGoal(g, b, goal, nav) {
  if (
    goal.cache ||
    goal.doorPost ||
    b.assisting ||
    g.player.medic === b ||
    carries(g, b) ||
    b.runner
  )
    return goal;
  const walls = g.world.navigable;
  // Close escorts and guards have tight, moving formations rather than
  // column spacing. Keep a valid post unchanged. For a slot in a wall,
  // give the soldier a real destination, not just a path to a nearby cell.
  const compact = !b.column && !following(g, b);
  if (compact) {
    if (
      !nav ||
      !walls ||
      b.evade ||
      b.rampGoal ||
      b.coverTime > 0 ||
      circleFree(goal.x, goal.z, 0.43, walls, surfaceHeight(goal.x, goal.z))
    )
      return goal;
    const at = nav.anchor(goal, 9);
    if (
      at &&
      (!b.panelJob || distance(at, b.panelJob.q.panel) >= 4.6) &&
      nav.clear(at, at, g.world.mobile, 0.43)
    )
      return { ...goal, ...at };
  }
  const edge = g.teamSize > 6 ? 295 : 78;
  function good(at) {
    if (
      Math.abs(at.x) > edge ||
      Math.abs(at.z) > edge ||
      (b.panelJob &&
        !following(g, b) &&
        b.panelJob.role !== "operator" &&
        distance(at, b.panelJob.q.panel) < 4.6) ||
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
      if (!good(alt)) continue;
      if (compact) {
        const cell = nav.anchor(alt, 2.4);
        if (!cell || !nav.clear(cell, alt, g.world.mobile, 0.43)) continue;
      }
      return alt;
    }
  }
  return goal;
}

// A sidestep can leave a soldier in a gap narrower than the navigation
// grid. Walk along the seam until a cell is visible; don't jump to it.
// Only try one extra route, and only when the nearest cell is obstructed.
function rejoinGrid(nav, b, mobile) {
  const reach = 1.5 * nav.cell;
  const nearest = nav.anchor(b, reach);
  const clear = (a, to) => nav.clear(a, to, mobile, 0.429);
  if (nearest && clear(b, nearest)) return [];
  for (const step of [nav.cell / 2, nav.cell, nav.cell * 2]) {
    for (const [dx, dz] of [
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ]) {
      const turn = { x: b.x + dx, z: b.z + dz };
      if (!clear(b, turn)) continue;
      const cell = nav.anchor(turn, reach);
      if (!cell || !clear(turn, cell)) continue;
      const path = nav.route(turn, b.dest, mobile);
      return path.length ? [turn, ...path] : [];
    }
  }
  return [];
}

export function routeTo(g, nav, b, goal) {
  const old = b.dest;
  b.dest = openGoal(g, b, goal, nav);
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
  b.path = throughDoor(g, b, nav) ?? nav.route(b, b.dest, g.world.mobile);
  if (!b.path.length && distance(b, b.dest) > Math.max(1.5, b.dest.stop))
    b.path = rejoinGrid(nav, b, g.world.mobile);
  b.routeUntil = g.time + 4.5;
}

// A turning vehicle can leave a walker outside its rotated hull, but
// inside a corner of its larger navigation box. A path cannot start
// there. Step out along the hull normal; never cut through a real face.
function clearHullCorner(g, b, dt) {
  const radius = 0.43;
  for (const wall of g.world.mobile) {
    const v = wall.vehicle;
    if (!v?.obstacles || circleFree(b.x, b.z, radius, [wall], b.y)) continue;
    const { halfLength, halfWidth } = v.chassis;
    const c = Math.cos(v.yaw),
      s = Math.sin(v.yaw);
    const x = b.x - v.x,
      z = b.z - v.z;
    const u = c * x - s * z,
      w = s * x + c * z;
    const across = u - clamp(u, -halfWidth, halfWidth);
    const along = w - clamp(w, -halfLength, halfLength);
    const clearance = Math.hypot(across, along);
    if (clearance < radius - 1e-6) return;
    // Each component of the outward step increases separation. Keep
    // the normal collision sweep against every other vehicle and wall.
    const step = (2.8 * dt) / clearance;
    moveCircle(
      b,
      (c * across + s * along) * step,
      (-s * across + c * along) * step,
      radius,
      v.obstacles,
      b.y,
      1.8,
      g.world.limit - 3,
    );
    if (circleFree(b.x, b.z, radius, g.world.mobile, b.y)) b.navTime = 0;
    return;
  }
}

export function walkRoute(g, b, next, walls, dt, meet = meeting(g, b)) {
  const length = b.dest ? distance(b, b.dest) : 0;
  const action = b.coverTime > 0 && b.coverDest?.kind;
  const waiting =
    (action === "support" &&
      !b.evade &&
      !b.assisting &&
      g.player.medic !== b) ||
    b.assistTime > 0 ||
    (g.player.medic === b && g.player.aid > 0);
  const posted = b.dest && length < b.dest.stop;
  const step =
    b.team === 1 &&
    !waiting &&
    !action &&
    (posted || next) &&
    passingStep(g, b, posted ? null : next, walls);
  if (!step && (!next || posted || waiting)) {
    b.stalled = 0;
    b.strideX = b.strideZ = 0;
    if (
      !next &&
      !waiting &&
      b.column &&
      length > Math.max(1.5, b.dest?.stop ?? 0) &&
      g.world.mobile?.length
    )
      clearHullCorner(g, b, dt);
    return;
  }
  const toward = step || next;
  const dx = toward.x - b.x,
    dz = toward.z - b.z;
  const d = Math.hypot(dx, dz) || 1,
    ux = dx / d,
    uz = dz / d;
  const join =
    (g.order?.kind === "follow" || g.order?.panel != null || g.order?.cutoff) &&
    length > 6 &&
    following(g, b);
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
  // Don't drop to a jog below courier speed 36 m short of a moving signal.
  const chase =
    g.signal?.side &&
    (b.column?.rank === 0 || signalWing(b) || relayEscort(g, b)) &&
    length > 7 &&
    !b.assisting &&
    g.player.medic !== b &&
    !b.rampGoal &&
    !action &&
    !following(g, b);
  // Catch up only on a courier already targeted. Use the pause between
  // bursts and leave time to plant before firing again.
  const closeGap =
    chase &&
    g.signal.side === -b.team &&
    b.target === g.signal.carrier &&
    (b.z - g.signal.z) * b.team > 5 &&
    b.burstPause > 0.24 &&
    !b.underFire &&
    b.pressure < 0.22;
  const fast = (b.column && length > 36) || join || chase || meet;
  const inTransit =
    fast &&
    (b.duty === "relief" ||
      (g.front && b.team !== g.attack && b.z > b.post.z + 48));
  const pace =
    b.evade ||
    inTransit ||
    catchUp ||
    action === "shelter" ||
    action === "break" ||
    (b.panelJob?.role === "operator" && !following(g, b))
      ? 5.9
      : action === "bound"
        ? 5.25
        : carries(g, b) && (!g.signal || !b.target)
          ? 4.8
          : b.target && !closeGap && !meet
            ? 2.95 * (b.gun?.mobility ?? 1)
            : fast
              ? 5.85
              : g.mode === "conquest"
                ? 3.65
                : 4.15;
  const speed = posted ? 2.7 : pace * (b.column ? 0.956 + 0.034 * b.slot : 1);
  let lateral = 0,
    brake = 0;
  // Lower-numbered members have priority at a narrow door. Steer far
  // enough ahead to prevent everybody taking the very same line.
  for (const other of g.bots) {
    // A guard already chose a free spot within the post. A second
    // correction here can carry them over its edge.
    if (posted) break;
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
  // A change of plan isn't an instant 180-degree change of velocity.
  // Let the feet plant after a direct hit, but never stack this dip or
  // prevent a sprint away from a live grenade. Use the actual displacement
  // below, so leaning on a wall cannot store speed for the next corner.
  const stepX = b.strideX ?? 0,
    stepZ = b.strideZ ?? 0;
  const recovery = clamp((g.time - (b.strideHit ?? -10)) / 0.26, 0, 1);
  const acceleration = b.evade
    ? 48
    : (action === "shelter" || action === "break" ? 29 : 23) *
      (0.48 + 0.52 * recovery);
  const wantedX = (ux * forward - uz * slide) * speed;
  const wantedZ = (uz * forward + ux * slide) * speed;
  const dvX = wantedX - stepX,
    dvZ = wantedZ - stepZ;
  const delta2 = dvX * dvX + dvZ * dvZ;
  const amount = acceleration * dt;
  const blend = delta2 > amount * amount ? amount / Math.sqrt(delta2) : 1;
  const vx = stepX + dvX * blend,
    vz = stepZ + dvZ * blend;
  const limit = Math.min(d / dt, speed);
  const v2 = vx * vx + vz * vz;
  const slice = v2 > limit * limit ? (dt * limit) / Math.sqrt(v2) : dt;
  const travel = Math.min(d, speed * dt);
  const x = b.x,
    z = b.z;
  moveCircle(
    b,
    vx * slice,
    vz * slice,
    0.43,
    walls,
    b.y,
    1.8,
    g.world.limit - 3,
  );
  // Compare with this tick's intent, not top speed: on a blocked step
  // actual speed is zero, so every subsequent tick starts from rest.
  const forwardStep = (vx * ux + vz * uz) * slice;
  if (
    forwardStep > 1e-6 &&
    (b.x - x) * ux + (b.z - z) * uz < forwardStep * 0.08
  ) {
    b.stalled += dt;
    b.navTime = Math.min(b.navTime, 0.24);
    // A neighbour's steering suggestion may be blocked by a wall.
    if (b.stalled > 0.12 && Math.abs(slide) > 0.04)
      moveCircle(
        b,
        ux * Math.min(forwardStep, travel * 0.75),
        uz * Math.min(forwardStep, travel * 0.75),
        0.43,
        walls,
        b.y,
        1.8,
        g.world.limit - 3,
      );
  } else b.stalled = 0;
  b.strideX = (b.x - x) / dt;
  b.strideZ = (b.z - z) / dt;
}

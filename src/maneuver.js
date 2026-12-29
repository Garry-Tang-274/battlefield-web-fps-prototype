// Short, local manoeuvres. These reserve a patch and request a normal path;
// only walkRoute moves a soldier. A contact is always a dated observation.
import {
  circleFree,
  clamp,
  distance,
  lineOfSight,
  local,
  surfaceHeight,
} from "./core.js?rev=20261229-r4";
import { carries } from "./modes.js?rev=20261229-r4";
import { receiving } from "./signal-run.js?rev=20261229-r4";
import { screened } from "./smoke.js?rev=20261229-r4";
import { following } from "./tactics.js?rev=20261229-r4";
import { lowMagazine, OPTIC_MIN } from "./fireteams.js?rev=20261229-r4";

export function freePatch(g, b, c) {
  if (Math.max(Math.abs(c.x), Math.abs(c.z)) > g.world.limit - 5) return false;
  const ground = surfaceHeight(c.x, c.z);
  if (
    !circleFree(c.x, c.z, 0.62, g.world.navigable, ground) ||
    !circleFree(c.x, c.z, 0.53, g.world.mobile, ground) ||
    (!g.player.dead && distance(g.player, c) < 1.7)
  )
    return false;
  for (const u of g.bots) {
    if (!u.alive || u === b) continue;
    if (
      distance(u, c) < 1.76 ||
      (u.coverTime > 0 && u.coverDest && distance(u.coverDest, c) < 2.2)
    )
      return false;
  }
  return true;
}

function reachable(g, nav, b, c) {
  if (!freePatch(g, b, c)) return false;
  if (nav) return nav.clear(b, c, g.world.mobile, 0.45);
  // Standalone cover queries can run before the navigation grid is built.
  return lineOfSight(
    { x: b.x, y: b.y + 1.5 - (b.duck || 0), z: b.z },
    { ...c, y: surfaceHeight(c.x, c.z) + 1.18 },
    g.world.obstacles || g.world.colliders,
  );
}

function reserve(b, c, kind, seconds, cooldown) {
  b.coverDest = { x: c.x, z: c.z, kind, stop: 0.28, cache: true };
  b.coverTime = seconds;
  b.tacticTime = seconds + cooldown;
  b.navTime = 0;
}

// Diagonal corners leave a soldier exposed to fire perpendicular to a
// wall. Test the shadowed face itself at crouched eye height. Include the
// nearest point on long walls instead of walking all the way to an end.
export function shelterFrom(g, b, from, nav) {
  let best = null,
    cost = Infinity;
  const reach = following(g, b) ? 4.5 : 10;
  const onPost = b.post && distance(b, b.post) < b.post.radius;
  function test(x, z) {
    const c = { x, z };
    const d = distance(b, c);
    if (d > reach) return;
    const score = d + (onPost && distance(c, b.post) > b.post.radius ? 5 : 0);
    if (score >= cost || !reachable(g, nav, b, c)) return;
    if (
      lineOfSight(
        from,
        { x, y: surfaceHeight(x, z) + 1.12, z },
        g.world.colliders,
      )
    )
      return;
    best = c;
    cost = score;
  }
  // Nested line-of-sight queries reuse the spatial index's scratch list.
  const walls = new Set(
    local(g.world.colliders, b.x - 12, b.z - 12, b.x + 12, b.z + 12),
  );
  for (const wall of walls) {
    if (wall.disabled || wall.maxY - b.y < 1.1 || wall.minY - b.y > 0.64)
      continue;
    const { minX, maxX, minZ, maxZ } = wall;
    const ix = Math.min(0.68, (maxX - minX) * 0.5);
    const iz = Math.min(0.68, (maxZ - minZ) * 0.5);
    const x = from.x < (minX + maxX) * 0.5 ? maxX + 0.92 : minX - 0.92;
    const z = from.z < (minZ + maxZ) * 0.5 ? maxZ + 0.92 : minZ - 0.92;
    test(x, clamp(b.z, minZ + iz, maxZ - iz));
    test(clamp(b.x, minX + ix, maxX - ix), z);
    test(x, minZ + iz);
    test(x, maxZ - iz);
    test(minX + ix, z);
    test(maxX - ix, z);
  }
  return best;
}

function canLook(g, c, mark) {
  const from = { x: c.x, y: surfaceHeight(c.x, c.z) + 1.5, z: c.z };
  return !screened(g, from, mark) && lineOfSight(from, mark, g.world.obstacles);
}

// Walk across the reported bearing. Try the outward side of the formation
// first, then the other side, and never run through a crate to get there.
function angle(g, nav, b, mark, kind, cover = null) {
  const d = distance(b, mark);
  if (d < 1) return null;
  const x = (mark.x - b.x) / d,
    z = (mark.z - b.z) / d;
  // Measure the runner's side of the covering rifle, not their roster
  // number. The whole bound should stay on one side of that firing lane.
  const flank = cover
    ? (at) =>
        (mark.x - cover.x) * (at.z - cover.z) -
        (mark.z - cover.z) * (at.x - cover.x)
    : null;
  const side = (flank && Math.sign(flank(b))) || (b.id % 2 ? 1 : -1);
  const bound = kind === "bound";
  let span = [3.5, 2.2],
    push = 0;
  if (bound && b.gun?.id === "smg") {
    span = [5.2, 3.4];
    push = Math.min(9.5, d * 0.46);
  } else if (bound) {
    span = [8.5, 5.8];
    push = Math.min(5.4, d * 0.26);
  } else if (kind === "peek") span = [1.6, 3.1];
  else if (kind === "space") push = -3.6;
  for (const r of span) {
    for (const offset of [side * r, -side * r]) {
      const c = {
        x: b.x + x * push - z * offset,
        z: b.z + z * push + x * offset,
      };
      if (flank && flank(c) * side < 1.1 * distance(cover, mark)) continue;
      if (
        (bound || kind === "space") &&
        b.post &&
        distance(b, b.post) < b.post.radius &&
        distance(c, b.post) >= b.post.radius
      )
        continue;
      if (!reachable(g, nav, b, c)) continue;
      if (
        (bound || kind === "peek" || kind === "space") &&
        !canLook(g, c, mark)
      )
        continue;
      return c;
    }
  }
  return null;
}

function committed(g, b) {
  return (
    b.evade ||
    b.assisting ||
    g.player.medic === b ||
    b.rampGoal ||
    b.runner ||
    receiving(g, b) ||
    carries(g, b)
  );
}

export function sidestep(g, b, enemy, nav) {
  const braced = b.gun?.id === "dmr" && b.coverDest?.kind === "support";
  if (
    (b.coverTime > 0 && !braced) ||
    committed(g, b) ||
    b.panelJob?.role === "operator"
  )
    return;
  const c = angle(g, nav, b, enemy, "clear");
  if (c) reserve(b, c, "clear", 1.4, 0.45);
}

function available(g, b) {
  if (
    !b.alive ||
    b.insertion ||
    b.passenger ||
    b.screenCast ||
    b.coverTime > 0 ||
    b.tacticTime > 0 ||
    b.reloadTime > 0 ||
    b.underFire > 0 ||
    b.pressure > 0.22 ||
    b.mag < (b.gun?.id === "dmr" ? 2 : 5) ||
    b.arc > 0 ||
    b.health < 45 ||
    b.duty === "relief" ||
    b.operating ||
    (b.panelJob && b.panelJob.role !== "guard") ||
    committed(g, b) ||
    following(g, b)
  )
    return false;
  // Keep a runner on a neutral relay, and a moving escort up with the drone.
  return !g.escort || (b.slot !== 3 && Math.abs(b.post?.speed || 0) < 1.5);
}

function pairedBound(g, nav, cover, runner) {
  const mark = cover.recalled;
  const c = angle(g, nav, runner, mark, "bound", cover);
  if (!c) return false;
  // Reserve space and time only. Each soldier must still see a target
  // personally and stop firing if a friendly crosses or sight is lost.
  const seconds = distance(runner, c) / 5.1 + 0.48;
  reserve(cover, cover, "support", seconds, 5.5);
  reserve(runner, c, "bound", seconds, 5.5);
  return true;
}

function canCover(d) {
  return d >= 14 && d <= 47;
}

function fireAndMove(g, nav, b) {
  if (!b.target || b.target.chassis || !available(g, b)) return;
  const mark = b.recalled;
  const d = distance(b, mark);
  if (b.gun?.id === "dmr") {
    // Brace briefly, then rejoin the push. If rushed, try to back out
    // diagonally without stepping off a held flag.
    if (d >= OPTIC_MIN) reserve(b, b, "support", 3.1, 1.9);
    else {
      const c = angle(g, nav, b, mark, "space");
      if (c) reserve(b, c, "space", 1.92, 4.5);
    }
    return;
  }
  if (b.gun?.id === "smg") {
    if (d > 22) {
      // The human can occupy slot zero. A runner can still ask a nearby
      // rifle already engaging the same target to cover the crossing.
      const cover =
        b.column &&
        g.bots.find(
          (mate) =>
            mate.column === b.column &&
            mate.team === b.team &&
            mate.gun?.id === "ar" &&
            mate.target === b.target &&
            mate.recalled?.kind === "sight" &&
            distance(mate, b) <= 17 &&
            canCover(distance(mate, mate.recalled)) &&
            available(g, mate),
        );
      if (cover) {
        // A blocked flank is not permission to rush across the lane.
        pairedBound(g, nav, cover, b);
        return;
      }
      const c = angle(g, nav, b, mark, "bound");
      if (c) reserve(b, c, "bound", distance(b, c) / 5.1 + 0.38, 3.6);
    }
    return;
  }
  // The lead rifle covers the bound, leaving the runner free to close.
  const anchor = b.gun
    ? (b.slot ?? b.role) === 0
    : b.column
      ? b.slot === 1
      : b.role % 3 === 1;
  if (!anchor || !canCover(d)) return;
  for (const mate of g.bots) {
    if (
      mate === b ||
      mate.team !== b.team ||
      mate.column !== b.column ||
      mate.gun?.id === "dmr" ||
      (mate.target && mate.target !== b.target) ||
      distance(mate, b) > 17 ||
      !available(g, mate)
    )
      continue;
    if (pairedBound(g, nav, b, mate)) return;
  }
}

export function planManeuver(g, b, nav) {
  const old = b.coverDest?.kind;
  const pinned = b.pressure > 0.42;
  const armor =
    b.recalled?.kind === "armor" &&
    g.time - b.recalled.time < 0.8 &&
    b.panelJob?.role !== "operator" &&
    !b.operating;
  const danger = pinned || b.underFire > 0 || armor;
  const busy =
    committed(g, b) ||
    (!danger && (b.operating || b.panelJob?.role === "operator"));
  const protecting = old === "shelter" || old === "break";
  if (old) {
    const cancel = busy || (!protecting && (danger || following(g, b)));
    if (b.coverTime > 0 && !cancel) return;
    b.coverTime = b.navTime = 0;
    b.coverDest = null;
    if (cancel) b.tacticTime = 0;
    else if (
      old === "shelter" &&
      !danger &&
      b.recalled?.until > g.time &&
      b.reloadTime <= 0 &&
      !following(g, b)
    ) {
      const c = angle(g, nav, b, b.recalled, "peek");
      if (c) {
        reserve(b, c, "peek", 1.9, 1.8);
        return;
      }
    }
  }
  if (busy) return;
  if (danger && (pinned || b.tacticTime <= 0)) {
    const mark = b.recalled?.until > g.time ? b.recalled : null;
    if (mark) {
      const c = shelterFrom(g, b, mark, nav);
      if (c) {
        const dwell = lowMagazine(b)
          ? (b.gun?.reload ?? 2.4) + 0.3
          : 1.55 + 0.17 * (b.id % 4);
        reserve(b, c, "shelter", distance(b, c) / 5.5 + dwell, 2.4);
        return;
      }
    }
    // A near miss is a reason to move, not knowledge of who fired it.
    const direction = mark || {
      x: b.x - Math.sin(b.yaw) * 5,
      z: b.z - Math.cos(b.yaw) * 5,
    };
    const c = angle(g, nav, b, direction, "break");
    reserve(b, c || b, "break", 1.15 + (b.id % 3) * 0.16, 2.5);
    return;
  }
  if (!danger) fireAndMove(g, nav, b);
}

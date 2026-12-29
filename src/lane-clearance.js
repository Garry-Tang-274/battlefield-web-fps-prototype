// A passing step steers a single stride. Keep the assignment, path and hit
// volume intact, including when neither shoulder has room.
import {
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261229-r3";
import { firingLane } from "./fireteams.js?rev=20261229-r3";
import { activePoint, carries } from "./modes.js?rev=20261229-r3";
import { screened } from "./smoke.js?rev=20261229-r3";

const BODY = 1.15,
  BORE = 0.74;

function leavesZone(g, b, step) {
  const leaves = (q) => {
    const radius = q.radius ?? 8;
    return distance(b, q) < radius && distance(step, q) >= radius;
  };
  if (g.escort)
    return g.escort.lanes.some(
      (q) => !q.locked && (leaves(q) || (q.relay && leaves(q.relay))),
    );
  return g.world.points.some((q) => activePoint(g, q) && leaves(q));
}

function flank(g, b, walls, next, nx, nz, gap, space) {
  const length = next ? distance(b, next) : 0;
  // Finish a short turn (often a door jamb) before correcting the line.
  if (next && length < 0.86) return;
  const x = next ? (next.x - b.x) / length : 0,
    z = next ? (next.z - b.z) / length : 0;
  const across = nx * x + nz * z;
  // A fast crossing clears sooner if the soldier finishes it.
  if (space === BORE && gap * across < 0 && Math.abs(across) > 0.62) return;
  const side =
    Math.abs(gap) < 0.15 && Math.abs(across) > 0.2
      ? Math.sign(across)
      : Math.sign(gap) || (b.id % 2 ? -1 : 1);
  for (const sign of [side, -side]) {
    if (space === BODY && sign * gap < -0.19) continue;
    // Move the one-metre lookahead onto this shoulder, not backwards.
    const offset = sign * space - gap - across;
    if (next && 1 + offset * across <= 0.08) continue;
    const step = { x: b.x + x + offset * nx, z: b.z + z + offset * nz };
    if (!next) {
      // A posted guard may shift within the assigned patch, not abandon it.
      const d = distance(b.dest, step);
      if (d > b.dest.stop - 0.04) {
        const scale = (b.dest.stop - 0.04) / d;
        step.x = b.dest.x + (step.x - b.dest.x) * scale;
        step.z = b.dest.z + (step.z - b.dest.z) * scale;
      }
      if (
        Math.abs(gap + (step.x - b.x) * nx + (step.z - b.z) * nz) <
        space * 0.8
      )
        continue;
    }
    const y = surfaceHeight(step.x, step.z);
    if (
      Math.max(Math.abs(step.x), Math.abs(step.z)) > g.world.limit - 3 ||
      !circleFree(step.x, step.z, 0.49, walls, y) ||
      !circleFree((b.x + step.x) / 2, (b.z + step.z) / 2, 0.44, walls, b.y) ||
      (g.teamSize > 6 &&
        !circleFree(step.x, step.z, 0.46, g.world.navigable, y)) ||
      leavesZone(g, b, step) ||
      g.bots.some((u) => u !== b && u.alive && distance(u, step) < 0.91)
    )
      continue;
    return step;
  }
}

function clearance(g, b, walls, next, x, z) {
  const p = g.player;
  // Predict contact without this correction. A posted guard would stop
  // immediately: counting the previous sidestep as future travel can
  // cause a stop/start shuffle just as the leader runs past.
  const vx = (next ? b.strideX : 0) - p.vx,
    vz = (next ? b.strideZ : 0) - p.vz;
  const speed2 = vx * vx + vz * vz;
  if (speed2 > 1) {
    const t = -(vx * x + vz * z) / speed2;
    if (t > 0 && t < 0.55 && (x + t * vx) ** 2 + (z + t * vz) ** 2 < 1) {
      // Choose a side relative to travel, not the leader's camera.
      // If they stand still, step across our own approach instead.
      const walk = Math.hypot(p.vx, p.vz);
      const running = walk > 0.5;
      const speed = running ? walk : Math.sqrt(speed2);
      const nx = (running ? -p.vz : vz) / speed,
        nz = (running ? p.vx : -vx) / speed;
      const gap = x * nx + z * nz;
      const from = { x: p.x, y: p.y + 1, z: p.z },
        to = { x: b.x, y: b.y + 1, z: b.z };
      if (
        Math.abs(gap) < BODY &&
        !screened(g, from, to) &&
        lineOfSight(from, to, walls)
      )
        return flank(g, b, walls, next, nx, nz, gap, BODY);
    }
  }
  // lowCrossing already ducks under a shouldered rifle. That won't clear
  // a crouched or prone shooter, or a sight pointing down a slope.
  const lane = firingLane(g);
  if (!lane) return;
  x = b.x - lane.x;
  z = b.z - lane.z;
  const along = x * lane.dx + z * lane.dz;
  const gap = z * lane.dx - x * lane.dz;
  const height = lane.y + lane.slope * along - b.y;
  if (
    along < 0.55 ||
    along > 13 ||
    Math.abs(gap) > 0.58 ||
    height < 0.08 ||
    height > 1.31
  )
    return;
  const at = { x: b.x, y: b.y + height, z: b.z };
  if (screened(g, lane, at) || !lineOfSight(lane, at, walls)) return;
  return flank(g, b, walls, next, -lane.dz, lane.dx, gap, BORE);
}

export function passingStep(g, b, next, walls) {
  const p = g.player;
  const x = b.x - p.x,
    z = b.z - p.z;
  if (
    !p.grounded ||
    p.dead ||
    p.vehicle ||
    p.para ||
    p.swimming ||
    x * x + z * z > 14 ** 2 ||
    Math.abs(p.y - b.y) > 1.7 ||
    b.evade ||
    b.operating ||
    b.assisting ||
    p.medic === b ||
    b.screenCast ||
    b.rampGoal ||
    b.panelJob?.role === "operator" ||
    b.runner ||
    b.arc ||
    b.sightHold ||
    b.underFire > 0 ||
    b.pressure > 0.22 ||
    b.dest.cache ||
    b.dest.stop < 1 ||
    b.stalled > 0.08 ||
    carries(g, b)
  )
    return;
  // Observe on a short cadence, not 120 visibility tests per second.
  const key = next || b.dest,
    previous = b.passing;
  if (
    !previous ||
    previous.key !== key ||
    g.time < previous.time ||
    g.time >= previous.time + 0.09
  )
    b.passing = { time: g.time, key, step: clearance(g, b, walls, next, x, z) };
  const { step } = b.passing;
  if (step && distance(b, step) > 0.055) return step;
}

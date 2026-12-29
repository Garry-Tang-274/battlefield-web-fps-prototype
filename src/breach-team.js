import { distance } from "./core.js?rev=20261229-r3";
import { following } from "./tactics.js?rev=20261229-r3";
import {
  ARM,
  REACH,
  RECYCLE,
  newWedge,
  wedgePoint,
  openWedge,
} from "./wedge.js?rev=20261229-r3";

// One kit shared by each AI side. An explicit player order, a casualty
// or a firefight takes precedence. The operator has to survive the plant.
export function breachTeams(g) {
  if (
    (g.blackout && g.front) ||
    !["conquest", "breakthrough", "skirmish"].includes(g.mode)
  )
    return null;
  const doors = g.world.barricades.filter((b) => b.kind === "seal");
  if (!doors.length) return null;
  const kit = () => ({ ...newWedge(), task: null });
  return { doors, 1: kit(), [-1]: kit() };
}

function available(g, b) {
  // Guards can cut a shortcut on the way in. A promotion to operator or
  // reserve, or a running countdown, calls them back even during a plant.
  if (g.blackout) {
    const job = b.panelJob;
    if (job?.role !== "guard" || job.q.panel.state !== "online") return false;
  }
  return (
    b.alive &&
    !b.target &&
    !b.assisting &&
    g.player.medic !== b &&
    !b.passenger &&
    !b.insertion &&
    !b.evade &&
    !b.operating &&
    !b.screenCast &&
    !b.rampGoal &&
    !(b.coverTime > 0) &&
    !(b.pressure > 0.45) &&
    !(b.reloadTime > 0) &&
    !following(g, b)
  );
}

function playerFirst(g, item, team) {
  return (
    item === g.wedge.placed?.item ||
    (team === 1 &&
      g.order?.kind === "stack" &&
      item === g.world.barricades[g.order.panel]) ||
    (team === 1 &&
      !g.player.dead &&
      !g.player.vehicle &&
      distance(g.player, item) < 4)
  );
}

// Only a pair of flankers consider a shortcut. Score from the intended
// route and visible, reachable door faces, never from opponent positions.
export function approachDoor(g, nav, b) {
  const teams = g.sappers;
  const kit = teams[b.team];
  if (
    kit.task ||
    kit.ready > g.time ||
    (b.role !== 1 && b.role !== 3) ||
    !available(g, b) ||
    distance(b, b.dest) < 6
  )
    return;
  let last = b,
    length = 0;
  for (const next of b.path) {
    length += distance(last, next);
    last = next;
  }
  let limit = Math.max(length, distance(b, b.dest)) + 2.8;
  let choice = null;
  for (const item of teams.doors) {
    if (
      item.collider.disabled ||
      item === teams[-b.team].task?.item ||
      playerFirst(g, item, b.team)
    )
      continue;
    const d = distance(b, item);
    if (d > 17) continue;
    const axis = item.row.along ? "x" : "z";
    const side = Math.sign(b[axis] - item[axis]);
    if (
      side * (b.dest[axis] - item[axis]) > -2.6 ||
      Math.abs(b[axis] - item[axis]) < 0.6
    )
      continue;
    const at = { x: item.x, z: item.z, stop: 0.39 };
    at[axis] += side * 1.67;
    const cost = distance(b, at) + 1.67 + distance(item, b.dest);
    if (cost >= limit || !nav.clear(b, at, g.world.mobile, 0.51)) continue;
    limit = cost;
    choice = { item, at, operator: b, stage: g.stage, until: g.time + 6 };
  }
  if (!choice) return;
  kit.task = choice;
  b.dest = choice.at;
  b.path = [choice.at];
  b.navTime = 6;
}

function release(g, kit) {
  const b = kit.task.operator;
  if (b.dest === kit.task.at) {
    b.dest = null;
    b.path = [];
    b.navTime = 0;
  }
  if (kit.placed) kit.ready = g.time + RECYCLE;
  kit.placed = kit.task = null;
}

export function stepBreachTeam(g, kit, refresh) {
  if (kit.report && g.time - kit.report.time > 0.45) kit.report = null;
  if (!kit.task) return;
  const { operator: b, item, at, until, stage } = kit.task;
  if (
    item.collider.disabled ||
    b.dest !== at ||
    stage !== g.stage ||
    g.time >= until ||
    !available(g, b) ||
    playerFirst(g, item, b.team)
  ) {
    release(g, kit);
    return;
  }
  if (kit.placed) {
    const hit = kit.placed;
    if (g.time < hit.armed) return;
    hit.lit = true;
    if (g.time < hit.armed + 0.17) return;
    release(g, kit);
    return openWedge(g, kit, b, hit, refresh);
  }
  if (distance(b, at) > 0.5) return;
  const dx = item.x - b.x,
    dz = item.z - b.z;
  const d = Math.hypot(dx, dz);
  const dir = { x: dx / d, y: 0, z: dz / d };
  if (-Math.sin(b.yaw) * dir.x - Math.cos(b.yaw) * dir.z < 0.92) return;
  const eye = { x: b.x, y: b.y + 1.5 - b.duck, z: b.z };
  const hit = wedgePoint(g, eye, dir, REACH, b);
  if (hit?.item !== item) return;
  kit.placed = { ...hit, armed: g.time + ARM, lit: false };
  return "plant";
}

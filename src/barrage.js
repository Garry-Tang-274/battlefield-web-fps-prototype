// Squall. A mark is a world coordinate, not a target lock. The carrier has
// to stop, lower its spades and elevate a four-tube pod before release.
// No camera or render clock participates in scoring or collision.
import {
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r3";
import { WATER } from "./theatre.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";
import { sightProbe } from "./hit-volume.js?rev=20261226-r3";

export const BATTERY = {
  tubes: 4,
  radius: 7.3,
  min: 32,
  max: 310,
  deploy: 1.55,
  spacing: 0.23,
  settle: 0.34,
  pack: 0.8,
  reload: 18,
};
const tubes = [-0.92, 0.92, -0.32, 0.32];
const motorTime = (d) => 2.02 + d * 0.0093;
const ground = (x, z) => Math.max(WATER, surfaceHeight(x, z));
export function salvoPattern(line) {
  // R rotates the beaten zone from a compact box to a strip across a road.
  const spread = line
    ? [
        [-2.7, 0],
        [2.7, 0],
        [-8.1, 0],
        [8.1, 0],
      ]
    : [
        [0, 0],
        [-4.8, 4.4],
        [4.8, 4.4],
        [0, -5.9],
      ];
  return spread.map(([across, along], tube) => ({
    tube,
    across,
    along,
    delay: tube * BATTERY.spacing,
    strength: 129,
    radius: BATTERY.radius,
    arc: true,
  }));
}

export function direction(v, at) {
  const x = at.x - v.x,
    z = at.z - v.z;
  const metres = Math.hypot(x, z);
  return { x: x / metres, z: z / metres, metres };
}
export function plotBarrage(v, at) {
  if (!at || !Number.isFinite(at.x + at.z))
    return { reason: "选择落点 / MARK GROUND" };
  const { x, z, metres } = direction(v, at);
  if (metres < BATTERY.min) return { reason: "过近 / MIN 32 m" };
  if (metres > BATTERY.max) return { reason: "超程 / MAX 310 m" };
  const target = { x: at.x, z: at.z, y: ground(at.x, at.z) };
  const elevation = 1.06 - metres * 0.00132;
  const pivot = {
    x: v.x + Math.sin(v.yaw) * 1.72,
    y: v.y + 2.55,
    z: v.z + Math.cos(v.yaw) * 1.72,
  };
  const yaw = Math.atan2(-x, -z);
  const plan = {
    target,
    metres,
    pivot,
    yaw,
    elevation,
    bearing: { x, z },
    flight: motorTime(metres),
    line: !!v.power.line,
    last: -1,
    flashAt: -99,
    launched: false,
  };
  // Check the rise from the trunnion to clear the firing position. Further
  // downrange even a newly closed gate or a passing helicopter can intercept.
  for (const tube of [0, 1]) {
    const from = tubeAt(plan, tube, 0),
      end = tubeAt(plan, tube, 9);
    if (!lineOfSight(from, end, v.obstacles))
      return { reason: "上方受阻 / CLEAR OVERHEAD" };
  }
  return plan;
}

export function tubeAt(plan, tube, length = 2.56) {
  const {
    bearing: { x, z },
    pivot,
    elevation,
  } = plan;
  const forward = Math.cos(elevation) * length;
  return {
    x: pivot.x + x * forward - z * tubes[tube],
    y: pivot.y + Math.sin(elevation) * length,
    z: pivot.z + z * forward + x * tubes[tube],
  };
}

export function footprint(at, dir, beat) {
  const x = at.x + dir.x * beat.along - dir.z * beat.across;
  const z = at.z + dir.z * beat.along + dir.x * beat.across;
  return { x, y: ground(x, z), z };
}

// Draw even a rejected solution (e.g. too close) so the player can steer
// it back into range. Use precisely the offsets later flown by launchArc.
export function batteryPlot(v, at, plan = plotBarrage(v, at)) {
  const d = distance(v, at);
  const bearing = plan.bearing ?? (d ? direction(v, at) : { x: 0, z: -1 });
  const line = plan.line ?? !!v.power.line;
  return {
    centre: { x: at.x, z: at.z },
    metres: d,
    marks: salvoPattern(line).map((beat) => footprint(at, bearing, beat)),
    line,
    radius: BATTERY.radius,
    reason: plan.reason,
    eta: BATTERY.deploy + motorTime(d),
    yaw: plan.yaw,
  };
}

export function launchArc(g, cast, beat) {
  const plan = cast.v.barrage;
  const origin = tubeAt(plan, beat.tube);
  const end = footprint(plan.target, plan.bearing, beat);
  return trajectory(cast, beat, plan, origin, end, g.time);
}
export function trajectory(cast, beat, plan, origin, end, time) {
  // Choose the curve through the muzzle and ground with the exact starting
  // elevation. Time and arc length are fixed at launch, even if a vehicle
  // is destroyed or a moving marker changes islands.
  const rise =
    (distance(origin, end) * Math.tan(plan.elevation) + origin.y - end.y) / 4;
  return {
    cast,
    beat,
    origin,
    end,
    at: origin,
    plan,
    rise,
    duration: plan.flight,
    start: time + beat.delay,
    airborne: false,
  };
}

export function arcAt(shot, t, out = {}) {
  const { origin: a, end: b } = shot;
  out.x = a.x + (b.x - a.x) * t;
  out.z = a.z + (b.z - a.z) * t;
  out.y = a.y + (b.y - a.y) * t + 4 * shot.rise * t * (1 - t);
  return out;
}

// Sweep only the segment already flown. Never resolve all four impacts
// from a launch-time line trace or test the arc against a straight chord.
export function stepArc(g, r) {
  const t = clamp((g.time - r.start) / r.duration, 0, 1);
  const next = arcAt(r, t);
  const a = r.at;
  const d = Math.hypot(next.x - a.x, next.y - a.y, next.z - a.z);
  if (d > 1e-7) {
    const dir = {
      x: (next.x - a.x) / d,
      y: (next.y - a.y) / d,
      z: (next.z - a.z) / d,
    };
    const hit = sightProbe(g, a, dir, d, r.cast.actor, r.cast.v);
    if (hit.env || hit.target) {
      const l = Math.max(0, hit.length - 0.085);
      r.at = { x: a.x + dir.x * l, y: a.y + dir.y * l, z: a.z + dir.z * l };
      r.wall = hit.target ? null : hit.env;
      r.contact = hit.target;
      return true;
    }
    r.at = next;
  }
  return t >= 1;
}

export function batteryReady(v) {
  if (v.barrage || v.brace > 0) return "正在收架 / PACKING";
  if (Math.abs(v.speed) > 0.6 || Math.abs(v.drift) > 0.6)
    return "刹停后发射 / STOP TO FIRE";
  if (v.power.charge < 1)
    return (
      "装填 / RELOAD · " +
      Math.ceil((1 - v.power.charge) * BATTERY.reload) +
      " s"
    );
  return null;
}
export function deployBattery(g, v, at) {
  if (!v.enabled || v.destroyed) return false;
  const reason = batteryReady(v);
  if (reason) return reason;
  const plan = plotBarrage(v, at);
  if (plan.reason) return plan.reason;
  plan.ready = g.time + BATTERY.deploy;
  if (!v.ai) {
    // The spades retract before impact. Keep the camera's report attached
    // to this order, never to the next shot or to the current seat.
    plan.plot = batteryPlot(v, at, plan);
    plan.sent = g.time;
    plan.returnAt =
      plan.ready + plan.flight + (BATTERY.tubes - 1) * BATTERY.spacing + 2.4;
    plan.shots = [];
    plan.fired = plan.damage = plan.hits = 0;
    if (g.rainline) g.rainline.batteryOrder = { vehicle: v, order: plan };
  }
  v.barrage = plan;
  v.speed = v.drift = v.yawRate = v.throttle = v.steering = 0;
  return true;
}
export function cancelBattery(g, v) {
  const aim = v.barrage;
  if (!aim || aim.launched || aim.release != null) return false;
  aim.release = g.time;
  return true;
}
export function stepBattery(g, v, dt, fire, io) {
  const plan = v.barrage;
  if (!plan) return;
  if (!v.enabled || v.destroyed) {
    v.barrage = null;
    v.brace = 0;
    return;
  }
  if (!v.ai && (g.player.ride !== v || g.player.dead)) cancelBattery(g, v);
  if (plan.release != null && g.time >= plan.release) {
    v.brace = Math.max(0, v.brace - dt / BATTERY.pack);
    if (v.brace < 1e-6) {
      v.barrage = null;
      v.brace = 0;
    }
    return;
  }
  v.brace = clamp(1 - (plan.ready - g.time) / BATTERY.deploy, 0, 1);
  if (plan.launched || g.time < plan.ready - 1e-7) return;
  v.brace = 1;
  if (v.ai && !clearOfAllies(g, v, plan.target)) {
    cancelBattery(g, v);
    return;
  }
  const checked = plotBarrage(v, plan.target);
  if (checked.reason) {
    cancelBattery(g, v);
    io.abort?.(v, checked.reason);
    return;
  }
  io.brace?.(v);
  plan.launched = fire(v, plan.pivot, plan.target, plan.bearing, true);
  plan.release =
    g.time + (plan.launched ? 3 * BATTERY.spacing + BATTERY.settle : 0);
}

function clearOfAllies(g, v, at) {
  if (v.team === 1 && !g.player.dead && distance(g.player, at) < 14)
    return false;
  for (const b of g.bots)
    if (b.alive && b.team === v.team && !b.passenger && distance(at, b) < 13)
      return false;
  return !g.world.fleet.some(
    (u) =>
      u.enabled && !u.destroyed && u.team === v.team && distance(at, u) < 16,
  );
}

// A battery has no omniscient sensor. Only recent, distinct friendly eyes
// with a clear line may request fire. A single spotter can mark a tank.
// Shells are aimed at the last report and never correct toward a mover.
export function dispatchBattery(g, v) {
  if (v.barrage || v.power.charge < 1 || g.time < (v.nextReport ?? 14)) return;
  v.nextReport = g.time + 1.15;
  const reports = [];
  for (const b of g.bots) {
    const sight = b.recalled;
    if (
      !b.alive ||
      b.team !== v.team ||
      b.passenger ||
      !b.target ||
      sight?.kind !== "sight" ||
      !(g.time - sight.time < 0.24) ||
      b.target.chassis?.air ||
      (b.target === g.player && g.player.invulnerable > 0)
    )
      continue;
    const from = { x: b.x, z: b.z, y: b.y + 1.45 - (b.duck || 0) };
    if (
      screened(g, from, sight) ||
      !lineOfSight(from, sight, b.target.obstacles ?? g.world.obstacles)
    )
      continue;
    reports.push({ at: sight, carrier: !!b.target.chassis });
  }
  let best = 1,
    aim;
  for (const r of reports) {
    const range = distance(r.at, v);
    if (
      range < BATTERY.min ||
      range > BATTERY.max ||
      !clearOfAllies(g, v, r.at)
    )
      continue;
    const score =
      Number(r.carrier) +
      reports.filter((s) => distance(r.at, s.at) < 11).length;
    if (score > best) {
      best = score;
      aim = r.at;
    }
  }
  if (aim) deployBattery(g, v, aim);
}

export function warning(g, unit, team, seconds = 1.55) {
  let soon = Infinity,
    threat = null;
  for (const r of g.rockets ?? []) {
    if (!r.airborne || r.cast.side === team) continue;
    const left = r.start + r.duration - g.time;
    if (
      left > seconds ||
      left >= soon ||
      distance(unit, r.end) > r.beat.radius + 3
    )
      continue;
    soon = left;
    threat = r;
  }
  return threat;
}

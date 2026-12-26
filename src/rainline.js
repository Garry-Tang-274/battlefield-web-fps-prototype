// RL-12 Rainline. One field rack, one forward camera and one fire order.
// A point order blankets a small area; a drag sweeps from first to last.
// The drone never becomes a shooter or acquires a target on the ground.
import {
  circleFree,
  clamp,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import { flooded, WATER } from "./theatre.js?rev=20261226-r1";
import { trajectory } from "./barrage.js?rev=20261226-r1";
import { carries } from "./modes.js?rev=20261226-r1";

export const RAINLINE = {
  tubes: 12,
  spacing: 0.27,
  deploy: 0.96,
  align: 0.34,
  reload: 42,
  practice: 10,
  min: 30,
  max: 420,
  swath: 84,
  radius: 6.7,
  zoom: [1, 2, 4],
  label: "雷幕 / RL-12",
};
export function newRainline() {
  return { rack: null, sight: null, ready: 0, lastPlot: null };
}
const height = (x, z) => Math.max(WATER, surfaceHeight(x, z));
const outside = (g, x, z) => Math.max(Math.abs(x), Math.abs(z)) > g.world.limit;
const rad = Math.PI / 180;
function pad(g) {
  const { player: p, world: w } = g;
  for (const offset of [0, 36, -36, 77, -77, 135, -135, 180]) {
    const x = p.x - 1.5 * Math.sin(p.yaw + offset * rad),
      z = p.z - 1.5 * Math.cos(p.yaw + offset * rad);
    const y = surfaceHeight(x, z);
    if (
      outside(g, x, z) ||
      flooded(x, z) ||
      Math.abs(y - p.y) > 0.33 ||
      !circleFree(x, z, 0.78, w.obstacles, y, 4.4)
    )
      continue;
    const base = { x, y: y + 0.94, z };
    if (
      lineOfSight({ x: p.x, y: p.y + 0.68, z: p.z }, base, w.obstacles) &&
      lineOfSight(base, { x, z, y: y + 38 }, w.obstacles)
    )
      return { x, y, z };
  }
  return null;
}
export function deployRainline(g) {
  const { player: p, rainline: r } = g;
  if (g.mode === "challenge") return "限时挑战仅限枪械 / GUNS ONLY";
  if (
    p.dead ||
    p.vehicle ||
    p.para ||
    p.swimming ||
    !p.grounded ||
    p.slide ||
    p.vault ||
    p.dive ||
    p.rescuing ||
    p.operating ||
    p.using ||
    p.prepare ||
    p.meleeTime ||
    p.grenadeTime ||
    p.switchTime ||
    p.fieldTime ||
    p.reloadTime ||
    carries(g, p) ||
    r.sight
  )
    return "步兵停稳后架设 / DEPLOY ON FOOT";
  if (g.time < r.ready)
    return "雷幕装填 / RELOAD · " + Math.ceil(r.ready - g.time) + " s";
  const base = pad(g);
  if (!base) return "移到露天平地 / NEED OPEN GROUND";
  const pin = g.guide?.pin?.at;
  const reach = g.teamSize > 6 ? 96 : 53;
  const dummy =
    g.course?.rocket && g.world.fleet.find((v) => v.dummy && !v.destroyed);
  const aim =
    dummy ||
    (pin &&
    distance(pin, base) >= RAINLINE.min &&
    distance(pin, base) <= RAINLINE.max
      ? pin
      : { x: p.x - reach * Math.sin(p.yaw), z: p.z - reach * Math.cos(p.yaw) });
  const limit = g.world.limit;
  r.rack = {
    ...base,
    yaw: p.yaw,
    elevation: 0.84,
    placed: g.time,
    opened: 0,
    drone: null,
    fired: 0,
    flashAt: -Infinity,
    shots: null,
    hits: 0,
    damage: 0,
  };
  r.sight = {
    x: clamp(aim.x, -limit, limit),
    z: clamp(aim.z, -limit, limit),
    u: 0.5,
    v: 0.5,
    keys: new Set(),
    zoom: dummy ? 2 : 1,
    speed: 0,
    drag: null,
    anchor: { x: p.x, z: p.z },
    live: false,
  };
  p.invulnerable = 0;
  p.vx = p.vz = 0;
  return true;
}

export function recallRainline(g) {
  const r = g.rainline;
  if (!r.sight) return;
  r.sight = null;
  // After release the sequencer is autonomous; leaving does not stop
  // the remaining tubes in the middle of a fire order.
  if (!r.rack.shots || r.rack.fired === RAINLINE.tubes) r.rack = null;
  else r.rack.drone = null;
}

export function moveDrone(g, dt) {
  const { sight: s, rack: r } = g.rainline;
  if (!s) return;
  const elapsed = g.time - r.placed;
  r.opened = clamp(elapsed / (RAINLINE.deploy * 0.86), 0, 1);
  s.live = elapsed >= RAINLINE.deploy;
  if (!s.live) {
    const altitude = 1.62 + 11 * r.opened * r.opened;
    r.drone = { x: r.x, y: r.y + altitude, z: r.z, yaw: r.yaw };
    return;
  }
  r.drone = null;
  const k = s.keys;
  const key = (a, b) => Number(k.has(a) || k.has(b));
  const x = key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  const z = key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
  const speed = (key("ShiftLeft", "ShiftRight") ? 171 : 72) / Math.sqrt(s.zoom);
  const step = (speed * dt) / Math.max(1, Math.hypot(x, z));
  s.speed = x || z ? speed / 171 : 0;
  const limit = g.world.limit;
  s.x = clamp(s.x + x * step, -limit, limit);
  s.z = clamp(s.z + z * step, -limit, limit);
}

// Ranges are tested against the actually illuminated strip, not against
// the distance of the aircraft. A short click is centred on the reticle.
export function pattern(start, end = start) {
  const span = distance(start, end),
    sweep = span >= 5;
  const len = Math.min(span, RAINLINE.swath);
  const dx = sweep ? (end.x - start.x) / span : 0,
    dz = sweep ? (end.z - start.z) / span : -1;
  const marks = [];
  for (let i = 0; i < RAINLINE.tubes; i++) {
    // A woven sweep keeps succeeding impacts moving down the selected
    // lane. A tap distributes three rows over the same patch.
    const a = sweep
      ? (i * len) / (RAINLINE.tubes - 1)
      : (Math.floor(i / 4) - 1) * 5.1;
    const d = sweep
      ? (i % 2 ? 1 : -1) * Math.min(3.45, 2 + len * 0.025)
      : [-2.35, 2.35, -7.95, 7.95][i % 4];
    const x = start.x + a * dx - d * dz,
      z = start.z + a * dz + d * dx;
    marks.push({ x, z, y: height(x, z) });
  }
  return { sweep, marks, span: sweep ? len : 0 };
}

// Tube position in the raised pod. Use the same YXZ trunnion as the
// physical rack. The next elevation is laid before the next ignition.
export function muzzle(rack, plan, i, forward = 0.74) {
  const across = ((i % 4) - 1.5) * 0.154,
    up = (1 - Math.floor(i / 4)) * 0.154;
  const c = Math.cos(plan.yaw),
    s = Math.sin(plan.yaw);
  const h = Math.cos(plan.elevation),
    d = Math.sin(plan.elevation);
  const aft = up * d - forward * h;
  return {
    x: rack.x + across * c + aft * s,
    y: rack.y + 0.94 + up * h + forward * d,
    z: rack.z - across * s + aft * c,
  };
}

export function layRocket(rack, at) {
  const m = distance(rack, at);
  return {
    yaw: Math.atan2(rack.x - at.x, rack.z - at.z),
    elevation: 1.142 - 0.00109 * m,
    flight: 1.82 + m * 0.0076,
  };
}
export function aimRainline(g, start, end = start) {
  const r = g.rainline.rack;
  const plot = pattern(start, end);
  const centre = plot.marks.reduce(
    (c, m) => ({
      x: c.x + m.x / plot.marks.length,
      z: c.z + m.z / plot.marks.length,
    }),
    { x: 0, z: 0 },
  );
  // ETA before committing is time to the first planned arrival, not
  // the centre's flight time. Include the rack's initial slew.
  const eta = RAINLINE.align + layRocket(r, plot.marks[0]).flight;
  let reason;
  for (const m of plot.marks) {
    const d = distance(r, m);
    if (outside(g, m.x, m.z)) reason = "战区外 / OUTSIDE";
    else if (d < RAINLINE.min) reason = "过近 / MIN 30 m";
    else if (d > RAINLINE.max) reason = "超程 / MAX 420 m";
    if (reason) break;
  }
  return {
    ...plot,
    centre,
    metres: distance(r, centre),
    reason,
    eta,
    ...layRocket(r, centre),
  };
}

export function fireRainline(g, start, end = start) {
  const { rack, sight } = g.rainline;
  if (
    !sight?.live ||
    !rack ||
    g.paused ||
    g.player.dead ||
    rack.shots ||
    g.time < g.rainline.ready
  )
    return false;
  const plot = aimRainline(g, start, end);
  if (plot.reason) return plot.reason;
  const origin = { x: rack.x, y: rack.y + 0.94, z: rack.z };
  const cast = {
    actor: g.player,
    side: 1,
    rack,
    origin,
    state: {},
    label: RAINLINE.label,
    special: true,
    hit: false,
  };
  const shots = [];
  for (const [tube, end] of plot.marks.entries()) {
    const plan = layRocket(rack, end);
    const from = muzzle(rack, plan, tube);
    if (!lineOfSight(origin, muzzle(rack, plan, tube, 8), g.world.obstacles))
      return "上方受阻 / CLEAR OVERHEAD";
    const beat = {
      tube,
      radius: RAINLINE.radius,
      strength: 109,
      delay: RAINLINE.align + tube * RAINLINE.spacing,
    };
    const shot = trajectory(cast, beat, plan, from, end, g.time);
    shot.exhaust = muzzle(rack, plan, tube, -0.255);
    shots.push(shot);
  }
  rack.shots = shots;
  rack.plot = plot;
  // Remember only the plotted ground, never an actor or a moving target.
  g.rainline.lastPlot = plot;
  rack.sent = g.time;
  rack.returnAt = Math.max(...shots.map((t) => t.start + t.duration)) + 2.4;
  g.rockets.push(...shots);
  g.stats.shots++;
  g.rainline.ready =
    g.time + (g.mode === "training" ? RAINLINE.practice : RAINLINE.reload);
  g.player.invulnerable = 0;
  sight.drag = null;
  return true;
}

export function stepRainline(g, dt) {
  const r = g.rainline,
    rack = r.rack;
  if (!rack) return;
  moveDrone(g, dt);
  if (rack.shots) {
    const next = rack.shots[rack.fired];
    if (next) {
      const f = clamp(1 - (next.start - g.time) / 0.21, 0, 1);
      const a = next.plan.yaw - rack.yaw;
      rack.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * f;
      rack.elevation += (next.plan.elevation - rack.elevation) * f;
    } else if (!r.sight) r.rack = null;
  }
}

// One live, north-up sight for both launchers. Aim lives on the ground;
// the camera follows it, never the reverse. No mouse coordinates or pins.
import { clamp, distance, surfaceHeight } from "./core.js?rev=20261226-r3";
import { WATER } from "./theatre.js?rev=20261226-r3";
import {
  RAINLINE,
  aimRainline,
  fireRainline,
} from "./rainline.js?rev=20261226-r3";
import {
  batteryPlot,
  batteryReady,
  deployBattery,
} from "./barrage.js?rev=20261226-r3";

export const altitude = 108;
export const span = (s) => 112 / s.zoom;
const ground = (x, z) => Math.max(WATER, surfaceHeight(x, z));
const cancelled = (order) => order.release != null && !order.launched;

function ahead(g) {
  const p = g.player;
  const target =
    g.course?.rocket && g.world.fleet.find((u) => u.dummy && !u.destroyed);
  // Leave room for the trainee to move the pattern over the armor.
  if (target) return { x: target.x + 9, z: target.z };
  const edge = g.world.limit - 10;
  const reach = g.teamSize > 6 ? 96 : 53;
  // At the shoreline, start looking inland rather than at an unusable
  // sliver just outside the world. Never seek out a hostile actor.
  for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const q = {
      x: clamp(p.x - Math.sin(p.yaw + offset) * reach, -edge, edge),
      z: clamp(p.z - Math.cos(p.yaw + offset) * reach, -edge, edge),
    };
    if (distance(p, q) > 43) return q;
  }
  return { x: 0, z: 0 };
}

export function enterSight(g, aspect) {
  const { player: p, rainline: r } = g;
  const battery = p.ride?.chassis.artillery ? p.ride : null;
  if (
    r.sight ||
    g.paused ||
    p.dead ||
    g.showcase ||
    (battery ? !battery.enabled || battery.destroyed : !r.equipped || p.vehicle)
  )
    return false;
  const previous = r.batteryOrder;
  const order = battery
    ? previous?.vehicle === battery &&
      !cancelled(previous.order) &&
      g.time < previous.order.returnAt
      ? previous.order
      : null
    : r.rack.shots
      ? r.rack
      : null;
  const saved = battery
    ? r.parked?.vehicle === battery && distance(r.parked, battery) < 0.5
      ? r.parked
      : null
    : r.rack.saved;
  const at = order?.plot.centre ?? saved?.aim ?? ahead(g);
  const s = (r.sight = {
    battery,
    order,
    x: at.x,
    z: at.z,
    aim: { x: at.x, z: at.z },
    zoom: saved?.zoom ?? 2,
    keys: new Set(),
    speed: 0,
    held: 0,
    sweep: saved?.sweep ?? false,
    angle: saved?.angle ?? 0,
    length: saved?.length ?? 38,
  });
  if (order) focusOrder(g, aspect);
  else follow(s, aspect);
  return true;
}

export function lowerSight(g) {
  const r = g.rainline,
    s = r.sight;
  if (!s) return;
  const { aim, zoom, sweep, angle, length, battery } = s;
  if (battery)
    r.parked = {
      vehicle: battery,
      x: battery.x,
      z: battery.z,
      aim: { ...aim },
      zoom,
    };
  else r.rack.saved = { aim: { ...aim }, zoom, sweep, angle, length };
  r.sight = null;
}

function endpoints(s) {
  if (!s.sweep) return [s.aim];
  const x = (Math.cos(s.angle) * s.length) / 2,
    z = (Math.sin(s.angle) * s.length) / 2;
  return [
    { x: s.aim.x - x, z: s.aim.z - z },
    { x: s.aim.x + x, z: s.aim.z + z },
  ];
}

export function sightPlot(g) {
  const s = g.rainline.sight;
  if (s.order) return s.order.plot;
  if (!s.battery) return aimRainline(g, ...endpoints(s));
  const plot = batteryPlot(s.battery, s.aim);
  plot.reason = batteryReady(s.battery) || plot.reason;
  if (
    !plot.reason &&
    plot.marks.some(
      (m) => Math.max(Math.abs(m.x), Math.abs(m.z)) > g.world.limit,
    )
  )
    plot.reason = "战区外 / OUTSIDE";
  return plot;
}

export function commitSight(g) {
  const s = g.rainline.sight;
  if (!s || g.paused || g.player.dead || s.order) return false;
  const v = s.battery;
  if (!v) return fireRainline(g, ...endpoints(s));
  if (g.player.ride !== v) return false;
  const reason = sightPlot(g).reason;
  if (reason) return reason;
  const result = deployBattery(g, v, s.aim);
  if (result === true) s.order = v.barrage;
  return result;
}

// Let short taps move the whole footprint visibly across the scene. On
// long traverses bring the camera along before any mark can leave frame.
function follow(s, aspect) {
  const sweep = !s.battery && s.sweep;
  const ex = sweep ? (Math.abs(Math.cos(s.angle)) * s.length) / 2 + 3.5 : 8.5;
  const ez = sweep ? (Math.abs(Math.sin(s.angle)) * s.length) / 2 + 3.5 : 8.5;
  while (s.zoom > 1 && Math.max(ex / aspect, ez) > span(s) * 0.4) s.zoom /= 2;
  // At 4× a fixed five-metre margin would pin the reticle to the
  // centre vertically. Keep room to nudge before the camera follows.
  const room = (width, half) =>
    Math.max(
      0,
      Math.min(width * 0.155, width * 0.4 - half - Math.min(5, width * 0.06)),
    );
  const dx = room(span(s) * aspect, ex),
    dz = room(span(s), ez);
  s.x = clamp(s.x, s.aim.x - dx, s.aim.x + dx);
  s.z = clamp(s.z, s.aim.z - dz, s.aim.z + dz);
}

export function patternKey(g, code, aspect) {
  const s = g.rainline.sight;
  if (!s || s.order) return false;
  if (code === "KeyR") {
    if (s.battery) {
      if (s.battery.barrage) return false;
      s.battery.power.line = !s.battery.power.line;
    } else s.sweep = !s.sweep;
  } else if (s.sweep && (code === "BracketLeft" || code === "BracketRight")) {
    s.length = clamp(
      s.length + (code === "BracketRight" ? 4 : -4),
      RAINLINE.minSweep,
      RAINLINE.swath,
    );
  } else return false;
  s.errorUntil = 0;
  follow(s, aspect);
  return true;
}

// The first press is a small, zoom-scaled nudge. Even a tap released
// between animation frames moves the pattern; a held key then accelerates.
const arrows = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
function translate(g, dx, dz) {
  const s = g.rainline.sight;
  // Once committed, the same keys only pan the observer.
  const a = s.order ? s : s.aim;
  const limit = g.world.limit;
  a.x = clamp(a.x + dx, -limit, limit);
  a.z = clamp(a.z + dz, -limit, limit);
  if (s.order) s.panned = true;
  s.errorUntil = 0;
}
export function steerSight(g, code, aspect) {
  const s = g.rainline.sight;
  const move = arrows[code];
  if (!move && !["KeyQ", "KeyE", "ShiftLeft", "ShiftRight"].includes(code))
    return false;
  if (move && !s.keys.has(code)) {
    translate(g, (move[0] * 0.56) / s.zoom, (move[1] * 0.56) / s.zoom);
    if (!s.order) follow(s, aspect);
  }
  if (
    !s.order &&
    s.sweep &&
    !s.keys.has(code) &&
    (code === "KeyQ" || code === "KeyE")
  ) {
    s.angle += ((code === "KeyQ" ? -1 : 1) * Math.PI) / 90;
    s.errorUntil = 0;
    follow(s, aspect);
  }
  s.keys.add(code);
  return true;
}

export function stepSight(g, dt, aspect) {
  const s = g.rainline.sight;
  if (!s) return;
  if (s.battery && s.order && cancelled(s.order)) {
    s.aim = { ...s.order.plot.centre };
    s.order = null;
    s.error = "已取消 / CANCELLED";
    s.errorUntil = g.time + 0.8;
  }
  const key = (a, b) => Number(s.keys.has(a) || s.keys.has(b));
  const x = key("KeyD", "ArrowRight") - key("KeyA", "ArrowLeft");
  const z = key("KeyS", "ArrowDown") - key("KeyW", "ArrowUp");
  const len = Math.hypot(x, z);
  if (!s.order && s.sweep)
    s.angle +=
      (Number(s.keys.has("KeyE")) - Number(s.keys.has("KeyQ"))) * dt * 1.7;
  if (!len) s.speed = s.held = 0;
  else {
    s.held += dt;
    const rate = key("ShiftLeft", "ShiftRight")
      ? 164
      : 17 + 42 * clamp((s.held - 0.1) / 0.33, 0, 1);
    const step = (rate * dt) / (len * Math.sqrt(s.zoom));
    s.speed = rate / 164;
    translate(g, x * step, z * step);
  }
  if (!s.order) follow(s, aspect);
}

export function zoomDrone(g, aspect, direction) {
  const s = g.rainline.sight;
  if (!s || !direction) return;
  s.zoom = clamp(s.zoom * (direction > 0 ? 2 : 0.5), 1, 4);
  if (!s.panned || !s.order) {
    const q = s.order?.plot.centre ?? s.aim;
    s.x = q.x;
    s.z = q.z;
    if (!s.order) follow(s, aspect);
  }
}

export function focusOrder(g, aspect) {
  const r = g.rainline,
    s = r.sight;
  if (!s) return false;
  const prev = r.batteryOrder;
  const plot =
    s.order?.plot ??
    (s.battery
      ? prev?.vehicle === s.battery && prev.order.launched && prev.order.plot
      : r.lastPlot);
  if (!plot) return false;
  const { x, z } = plot.centre;
  s.x = x;
  s.z = z;
  s.panned = false;
  if (!s.order) s.aim = { x, z };
  for (const m of plot.marks) {
    const reach = Math.max(
      (Math.abs(m.x - x) + plot.radius) / aspect,
      Math.abs(m.z - z) + plot.radius,
    );
    while (s.zoom > 1 && reach > span(s) * 0.45 * (1 - m.y / altitude))
      s.zoom /= 2;
  }
  s.errorUntil = 0;
  return true;
}

export function flightCamera(g, camera) {
  const s = g.rainline.sight;
  camera.position.set(s.x, altitude, s.z);
  camera.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
  camera.fov = (Math.atan(span(s) / (2 * altitude)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export function reticlePoint(s) {
  return { x: s.aim.x, y: ground(s.aim.x, s.aim.z), z: s.aim.z };
}

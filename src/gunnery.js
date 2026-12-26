// Crew-served guns. The observer samples world positions, while the
// gunner slews the actual mount on the simulation clock. Never touch a
// player-controlled optic, or use the target's live coordinates between scans.
import { clamp } from "./core.js?rev=20261226-r3";
import { heavyHull } from "./armor.js?rev=20261226-r3";
import { layGun, FEED_TIME } from "./ordnance.js?rev=20261226-r3";

export const yawDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function identify(g, unit, distance, air = false) {
  if (unit.chassis) return (air ? 0.43 : 0.52) + distance * 0.003;
  if (unit.para) return air ? 1.04 : 1.22;
  const last = unit === g.player ? unit.lastShot : unit.lastFired;
  const obvious =
    unit.arc > 0 || (g.time - last < 1.25 && !unit.report?.hushed);
  // Silhouettes are harder to identify than armour. Prone/crouched units
  // at the far end of a road can move unseen until they give themselves away.
  const low = unit === g.player ? unit.eye < 1.32 : unit.duck > 0.34;
  if (air) {
    if (!obvious && distance > (low ? 69 : 94)) return Infinity;
    return (obvious ? 0.52 : low ? 0.91 : 0.71) + 0.005 * distance;
  }
  const reach = obvious ? 95 : low ? 52 : 73;
  if (distance > reach) return Infinity;
  return obvious
    ? 0.61 + distance * 0.006
    : 0.78 + Math.max(0, distance - 16) * 0.026 + (low ? 0.24 : 0);
}

function watch(now) {
  return {
    scan: now,
    target: null,
    at: null,
    ready: Infinity,
    stable: 0,
    glint: 0,
  };
}

export function trackGun(g, v, dt, observe, fire) {
  const s = v.power,
    now = g.time;
  const air = v.id === "kite";
  if (
    v.dummy ||
    (air && (v.altitude < 3 || v.returning)) ||
    (!v.chassis.combat && v.wait > 0 && !v.inbound)
  ) {
    v.watch = null;
    return;
  }
  const w = (v.watch ??= watch(now));
  if (s.next <= now) s.cycling = false;
  if (now >= w.scan) {
    const scan = observe(v, w.target);
    if (!scan) {
      w.target = null;
      w.at = null;
      w.glint = w.stable = 0;
      w.scan = now + 0.46;
      return;
    }
    if (w.target !== scan.unit || w.para !== !!scan.unit.para) {
      w.target = scan.unit;
      w.para = !!scan.unit.para;
      w.stable = 0;
      w.ready = now + scan.delay;
    }
    w.at = scan.point;
    w.scan = now + 0.135;
  }
  if (!w.at) return;
  // Load for the last positively identified target, not a hidden roster
  // entry. A change of mind still has to finish the first feed cycle.
  // Armoured walkers and catamarans resist HE too. Retain airburst
  // against aircraft, where a direct round is easy to evade.
  const ap =
    !air && !!w.target.chassis && !w.target.chassis.air && heavyHull(w.target);
  if (ap !== s.ap && !s.chamber) {
    s.ap = ap;
    s.chamber = FEED_TIME;
  }
  const remaining = Math.max(s.next - now, w.ready - now, s.chamber);
  const releasing = remaining <= 0 && w.stable >= 0.22;
  // Recheck sight, smoke, crossing allies, elevation and the current
  // target on the actual release tick, even between scheduled scans.
  let desired;
  if (releasing) {
    const clear = observe(v, w.target, true);
    if (!clear || w.para !== !!clear.unit.para) {
      v.watch = null;
      return;
    }
    w.at = clear.point;
    w.scan = now + 0.135;
    desired = clear.bore;
  } else desired = layGun(v, w.at);
  const a = (v.laid ??= { yaw: 0, pitch: 0 });
  const heavy = v.id === "orca";
  const turn = dt * (air ? 2.7 : heavy ? 0.94 : 1.51),
    lift = dt * (air ? 1.94 : heavy ? 0.47 : 0.72);
  const rotate = yawDelta(desired.yaw, a.yaw),
    rise = desired.pitch - a.pitch;
  a.yaw += clamp(rotate, -turn, turn);
  a.pitch += clamp(rise, -lift, lift);
  v.aimYaw = (v.yaw ?? 0) + a.yaw;
  v.aimPitch = a.pitch;
  const error = Math.max(Math.abs(rotate) - turn, Math.abs(rise) - lift);
  w.stable = error < 0.063 && !desired.limited ? w.stable + dt : 0;
  const p = g.player;
  w.glint =
    error < 0.15 &&
    !desired.limited &&
    remaining < (air ? 1.17 : 2.25) &&
    !p.dead &&
    w.target === (p.ride || p)
      ? clamp(1 - remaining * 0.31, 0.36, 1)
      : 0;
  if (!releasing || error > 0) return;
  fire(v, desired.origin, w.at, null);
  s.cycling = true;
  s.next = now + (air ? 3.4 : heavy ? 3.85 : 2.9);
  w.glint = 0;
  w.stable = 0;
}

// Only an actual enemy rangefinder looking at this body/seat raises the
// directional warning. No marker from another lane's duel or from a wreck.
export function ranging(g) {
  const p = g.player;
  if (p.dead) return null;
  let source = null;
  for (const v of g.world.fleet) {
    const w = v.watch;
    if (
      v.enabled &&
      !v.destroyed &&
      v.ai &&
      v.team === -1 &&
      w?.glint > 0 &&
      w.target === (p.ride || p) &&
      (!source || w.glint > source.watch.glint)
    )
      source = v;
  }
  return source;
}

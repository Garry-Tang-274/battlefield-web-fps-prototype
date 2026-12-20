// Damage belongs to hullLoss. Only a surviving vehicle can develop a fault,
// and both systems share the same immunity window, even after a field repair.
const DURATION = 3.6;
const LOCK = 10;
const FEED_LOSS = 0.31;

// The hull, not its independently turning turret, defines the aspect.
// Share the same 90-degree forward sector with the rangefinder and damage.
export function hullFace(v, from) {
  if (!from || !Number.isFinite(v.yaw)) return null;
  const x = from.x - v.x,
    z = from.z - v.z;
  const range = Math.hypot(x, z);
  if (!(range >= 0.01) || !Number.isFinite(range)) return null;
  const front = (-Math.sin(v.yaw) * x - Math.cos(v.yaw) * z) / range;
  return front >= Math.SQRT1_2 - 1e-9
    ? "front"
    : front <= -Math.SQRT1_2 + 1e-9
      ? "rear"
      : "side";
}

function strikeOrigin(g, vehicle, source, kind, cast) {
  const side = source === g.player ? 1 : source?.team;
  if (!source || (side !== 1 && side !== -1) || vehicle.team !== -side)
    return null;
  if (kind === "rift") return cast?.origin ?? source;
  // The cast is supplied for direct/centre impacts only. Use the launch
  // position and seat: the operator can move or dismount during flight.
  if (!cast || cast.actor !== source || cast.side !== side || cast.special)
    return null;
  const id = cast.v?.id;
  if (kind === "pulse" && id === "bison") return cast.origin;
  if (
    kind === "siege" &&
    (id === "orca" ||
      (id === "bison" && cast.ap) ||
      id === "bastion" ||
      id === "marlin" ||
      (id === "kite" && cast.forwardSeat))
  )
    return cast.origin;
  return null;
}

export function strikeSystem(g, v, source, kind, cast = null) {
  const s = v.power;
  if (
    g.mode === "training" ||
    g.mode === "challenge" ||
    !s ||
    !v.enabled ||
    v.dummy ||
    v.destroyed ||
    !(v.health > 0) ||
    v.chassis.air ||
    !(v.chassis.armored || v.chassis.combat) ||
    s.fault ||
    s.faultLock > 0
  )
    return null;
  const face = hullFace(v, strikeOrigin(g, v, source, kind, cast));
  if (!face) return null;
  const system = face === "front" ? "feed" : "drive";
  s.fault = { kind: system, left: DURATION, duration: DURATION };
  s.faultLock = LOCK;
  return system;
}

export function repairSystem(v) {
  if (!v.power?.fault) return false;
  v.power.fault = null;
  return true;
}

export function driveScale(v) {
  const fault = v.power?.fault;
  if (fault?.kind !== "drive") return 1;
  // Blend both edges of the torque dip. Existing gear, brake and speed
  // integrators remain responsible for inertia, including after a repair.
  const t = Math.min(1, (fault.duration - fault.left) / 0.38, fault.left / 0.6);
  return 1 - 0.39 * t * t * (3 - 2 * t);
}

// Convert remaining work into wall-clock seconds, including a possible
// return to normal rate before the breech or capacitor has finished.
export function feedSeconds(v, work) {
  const fault = v.power.fault;
  if (fault?.kind !== "feed") return work;
  return work + FEED_LOSS * Math.min(fault.left, work / (1 - FEED_LOSS));
}

// Advance once per live hull, not once per seat. Only the gun runs on
// reduced time; cooldown protection and all other circuits use real dt.
export function tickFault(v, dt, now) {
  const s = v.power,
    fault = s.fault;
  if (s.faultLock > 0)
    s.faultLock = s.faultLock - dt < 1e-8 ? 0 : s.faultLock - dt;
  if (!fault) return dt;
  const lost = fault.kind === "feed" ? Math.min(dt, fault.left) * FEED_LOSS : 0;
  // Crews keep their absolute firing deadline; the independent target
  // search timer is never stretched. A ready gun stays ready.
  if (lost && v.ai && s.cycling && s.next > now - dt) {
    const work = s.next - (now - dt);
    s.next += Math.min(lost, (FEED_LOSS * work) / (1 - FEED_LOSS));
  }
  fault.left -= dt;
  if (fault.left < 1e-8) s.fault = null;
  return dt - lost;
}

// The optic belongs to the observer. The shot starts at the trunnion,
// never at the camera or beyond cover at the visible end of the barrel.
import { clamp } from "./core.js?rev=20261226-r3";
import { mountAngles } from "./vehicle-pose.js?rev=20261226-r3";
import { launchRound } from "./ballistics.js?rev=20261226-r3";

export const GUNS = {
  orca: {
    ring: 1.987,
    pivot: 1.158,
    barrel: 3.82,
    low: -0.152,
    high: 0.66,
    weight: 1,
    apSpeed: 890,
    apDamage: 354,
    crewAP: 162,
  },
  bison: {
    ring: 2.46,
    pivot: 0.51,
    barrel: 2.09,
    low: -0.221,
    high: 0.74,
    weight: 0.72,
    apSpeed: 745,
    apDamage: 192,
    crewAP: 86,
  },
};

const HE_SPEED = 515;
export const BORE_RANGE = 245;
// Other chassis use timed charges, not a gun. A tracked gun's ladder
// is calibrated against the shell that is currently in the breech.
export const pulseTime = (metres) => clamp(metres / HE_SPEED, 0.05, 0.34);
export function shellTime(v, metres) {
  const gun = GUNS[v.id];
  return gun
    ? metres / (v.power.ap ? gun.apSpeed : HE_SPEED)
    : pulseTime(metres);
}

export const FEED_TIME = 0.74;
export function changeShell(v) {
  if (
    !v ||
    !GUNS[v.id] ||
    v.ai ||
    v.destroyed ||
    !v.enabled ||
    v.power.chamber > 0
  )
    return false;
  const s = v.power;
  s.ap = !s.ap;
  // Changing the feed during a cycle never shortens that cycle. The
  // independent MG stays live while the loader works.
  s.chamber = FEED_TIME;
  s.cooldown = Math.max(s.cooldown, s.chamber);
  return true;
}

// HE bursts at the programmed range or first contact. AP needs actual
// contact; if the target moves it can miss and strike something behind it.
export function loadShell(cast, aim, beat) {
  const { origin, v } = cast;
  const dx = aim.x - origin.x,
    dy = aim.y - origin.y,
    dz = aim.z - origin.z;
  const d = Math.hypot(dx, dy, dz);
  const dir =
    d > 1e-5 ? { x: dx / d, y: dy / d, z: dz / d } : { x: 0, y: 0, z: -1 };
  const gun = GUNS[v.id],
    ap = v.power.ap;
  const shot = launchRound(origin, dir, {
    velocity: ap ? gun.apSpeed : HE_SPEED,
    // A programmed HE burst can coincide with a ranged face. Leave 1 µm
    // beyond flyRound's 1 µm finish tolerance so contact still wins if
    // a tick ends just short of that face through rounding.
    range: ap ? BORE_RANGE : Math.min(d + 2e-6, BORE_RANGE),
    zero: ap ? 140 : Math.min(d, BORE_RANGE),
  });
  return Object.assign(shot, {
    cast,
    beat,
    ap,
    damage: v.ai ? gun.crewAP : gun.apDamage,
  });
}

// Apply the chassis' YXZ orientation to a local vector (the inverse of
// mountAngles). The suspension offset moves the ring, not the direction.
function transform(v, x, y, z) {
  const yaw = v.yaw ?? 0,
    pitch = v.pitch ?? 0,
    roll = v.roll ?? 0;
  const side = x * Math.cos(roll) - y * Math.sin(roll);
  const up = x * Math.sin(roll) + y * Math.cos(roll);
  const aft = up * Math.sin(pitch) + z * Math.cos(pitch);
  return {
    x: side * Math.cos(yaw) + aft * Math.sin(yaw),
    y: up * Math.cos(pitch) - z * Math.sin(pitch),
    z: aft * Math.cos(yaw) - side * Math.sin(yaw),
  };
}
// Centre of the KT-28's underslung optic. Keep the offset in one place
// for observation, delayed pulses and the visible launch, including bank.
export function podOrigin(v) {
  const o = transform(v, 0, 0.752, -3.195);
  o.x += v.x;
  o.y += v.y + (v.bump ?? 0);
  o.z += v.z;
  return o;
}
function layPod(v, at) {
  const origin = podOrigin(v);
  const x = at.x - origin.x,
    y = at.y - origin.y,
    z = at.z - origin.z;
  const { yaw, pitch } = mountAngles(
    v,
    Math.atan2(-x, -z),
    Math.atan2(y, Math.hypot(x, z)),
  );
  // The chin mount can follow a target underneath, but not through
  // the fuselage to a level contact aft or up through the rotor disc.
  const limited =
    pitch < -1.36 || pitch > 0.446 || (Math.abs(yaw) > 1.97 && pitch > -0.17);
  return { origin, yaw, pitch, limited };
}
export function layGun(v, at) {
  if (v.id === "kite") return layPod(v, at);
  const spec = GUNS[v.id];
  const rise = transform(v, 0, spec.ring, 0);
  const dx = at.x - v.x - rise.x,
    dy = at.y - v.y - (v.bump ?? 0) - rise.y,
    dz = at.z - v.z - rise.z;
  const range = Math.hypot(dx, dy, dz);
  const bearing = mountAngles(
    v,
    Math.atan2(-dx, -dz),
    Math.atan2(dy, Math.hypot(dx, dz)),
  );
  const yaw = bearing.yaw;
  const beyond = Math.cos(bearing.pitch) * range - spec.pivot;
  const requested = Math.atan2(
    Math.sin(bearing.pitch) * range,
    Math.max(0.001, beyond),
  );
  const pitch = clamp(requested, spec.low, spec.high);
  const sn = -Math.sin(yaw),
    cs = -Math.cos(yaw);
  const origin = transform(v, sn * spec.pivot, spec.ring, cs * spec.pivot);
  origin.x += v.x;
  origin.y += v.y + (v.bump ?? 0);
  origin.z += v.z;
  const dir = transform(
    v,
    sn * Math.cos(pitch),
    Math.sin(pitch),
    cs * Math.cos(pitch),
  );
  return {
    origin,
    dir,
    yaw,
    pitch,
    limited: beyond <= 0 || requested !== pitch,
  };
}
export function turretAngles(v) {
  return v.laid ?? mountAngles(v);
}

// Presentation only. Repeated nearby blasts never sum to a flash or a
// camera snap. The kick peaks after 45 ms, then the damper absorbs it.
export function recoilTravel(age) {
  if (age < 0 || age > 0.58) return 0;
  const t = age * 22;
  return t * Math.exp(1 - t);
}
export function shock(now, previous, strength, side = 1) {
  const held = previous
    ? previous.strength * recoilTravel(now - previous.time)
    : 0;
  if (strength <= held) return previous;
  return {
    time: now,
    strength: clamp(strength, 0, 1),
    side: side < 0 ? -1 : 1,
  };
}
export function travel(shock, now, shake) {
  return shock ? shock.strength * shake * recoilTravel(now - shock.time) : 0;
}

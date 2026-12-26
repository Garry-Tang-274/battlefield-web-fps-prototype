// A second fire circuit on four heavy hulls. The mount shares its heat
// across seats, but not its trigger, cooling or rounds with the pulse system.
import { feedSeconds } from "./hull-fault.js?rev=20261226-r3";
export const AUX = {
  orca: {
    code: "MG-33",
    damage: 32,
    head: 1.75,
    interval: 0.093,
    heat: 0.041,
    velocity: 820,
    zero: 110,
    range: 220,
    spread: 0.002,
    falloff: 88,
    at: [0.67, 2.84, -0.2],
  },
  bison: {
    code: "MG-15",
    damage: 25,
    head: 1.75,
    interval: 0.077,
    heat: 0.048,
    velocity: 720,
    zero: 85,
    range: 174,
    spread: 0.0034,
    falloff: 64,
    at: [0, 3.04, 0],
  },
  kite: {
    code: "MG-28",
    damage: 25,
    head: 1.75,
    interval: 0.067,
    heat: 0.04,
    velocity: 805,
    zero: 125,
    range: 247,
    spread: 0.0025,
    falloff: 102,
    at: [0.42, 0.72, -2.08],
  },
  bastion: {
    code: "MG-44",
    damage: 31,
    head: 1.75,
    interval: 0.086,
    heat: 0.051,
    velocity: 765,
    zero: 100,
    range: 195,
    spread: 0.0035,
    falloff: 76,
    at: [-0.84, 3.18, -0.51],
  },
};
export const HMG = {
  code: "HMG-50",
  damage: 36,
  head: 2,
  velocity: 840,
  range: 180,
  zero: 90,
};
export function mountHeight(v) {
  return AUX[v.id].at[1] - (v.id === "bastion" ? v.brace * 0.36 : 0);
}
export function withAux(v) {
  return !!v && !v.ai && !!AUX[v.id];
}
export function newAux() {
  return {
    selected: false,
    heat: 0,
    lock: false,
    cooldown: 0,
    delay: 0,
    swap: 0,
    shots: 0,
    flash: 0,
  };
}
export function selectAux(v) {
  if (!withAux(v) || !v.enabled || v.destroyed) return false;
  const a = v.power.aux;
  if (a.swap > 0) return false;
  a.selected = !a.selected;
  a.swap = 0.075;
  return true;
}
export function coolAux(a, dt) {
  a.flash = Math.max(0, a.flash - dt * 19);
  a.swap = Math.max(0, a.swap - dt);
  a.cooldown = Math.max(0, a.cooldown - dt);
  const free = Math.max(0, dt - a.delay);
  a.delay = Math.max(0, a.delay - dt);
  a.heat = Math.max(0, a.heat - free * (a.lock ? 0.26 : 0.33));
  if (a.heat <= 0.27) a.lock = false;
}
export function spreadAux(v) {
  const a = v.power.aux;
  const speed = Math.min(1, Math.hypot(v.speed, v.drift ?? 0) / v.chassis.top);
  const braced = v.id === "bastion" ? 1 - 0.59 * v.brace : 1;
  return (AUX[v.id].spread + speed * 0.0038 + a.heat * a.heat * 0.009) * braced;
}
export function fireAux(v) {
  if (!withAux(v) || !v.enabled || v.destroyed) return false;
  const spec = AUX[v.id],
    a = v.power.aux;
  if (!a.selected || a.swap > 0 || a.cooldown > 0 || a.lock) return false;
  a.shots++;
  a.flash = 1;
  a.cooldown = spec.interval;
  a.heat = Math.min(1, a.heat + spec.heat);
  a.delay = 0.19;
  if (a.heat >= 0.9999) a.lock = true;
  return true;
}
// The gauge and the actual capacitor must use the same surface / boost bonus.
export function rechargeRate(v, spec) {
  const bonus =
    (v.id === "ray" && v.afloat) ||
    (v.sport && (v.chassis.boost || v.chassis.jet));
  return spec.restore * (bonus ? 1.6 : 1);
}
// Remaining real seconds until the main gun can fire. Displaying a full
// bar while the breech is still cycling made a ready weapon feel unresponsive.
export function gunReadyIn(v, spec) {
  const s = v.power;
  // A switch to the Kite's heavier seat can make the charge insufficient
  // without putting the hull in a full lockout.
  const required = s.locked ? 0.56 : spec.cost;
  const wait =
    s.energy < required
      ? s.recovery + (required - s.energy) / rechargeRate(v, spec)
      : 0;
  return feedSeconds(v, Math.max(wait, s.cooldown));
}

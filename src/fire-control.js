import { launchRound } from "./ballistics.js?rev=20261226-r3";
import { AUX, HMG, gunReadyIn } from "./coaxial.js?rev=20261226-r3";
import { actionsOf } from "./drive-powers.js?rev=20261226-r3";
import { GUNS, shellTime } from "./ordnance.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";

export function mountRound(v, origin, dir, gun) {
  // The shot belongs to the firing mount even after a dismount or swap.
  return { ...launchRound(origin, dir, gun), mount: v, circuit: v.power };
}

export function setPower(p, direction) {
  if (!direction || !p.ride) return false;
  const power = direction > 0 ? 4 : 2;
  if (p.seatPower === power) return false;
  p.seatPower = power;
  return true;
}

// Aim aids derive exclusively from the visible ray, current gun and lens.
// The two horizontal marks assume a crossing speed of 8 and 16 m/s;
// there is no target velocity or target tracking in this calculation.
export function gunSight(g, { origin, at, length, range }) {
  const p = g.player,
    v = p.ride;
  const aux = v.power.aux,
    scout = v === g.world.jeep;
  const gun = aux.selected ? AUX[v.id] : scout ? HMG : null;
  const heat = aux.selected ? aux.heat : scout ? v.heat : null;
  const hot = aux.selected ? aux.lock : scout && v.overheated;
  const wait = gun ? 0 : gunReadyIn(v, actionsOf(v));
  const limited = !gun && !!v.laid?.limited;
  const masked = !!v.laid?.masked && !gun;
  const clear = length < range && !screened(g, origin, at);
  const time = clear
    ? gun
      ? length / gun.velocity
      : shellTime(v, length)
    : null;
  return {
    power: p.seatPower,
    metres: clear ? Math.round(length) : null,
    time,
    lead: time && !masked && !limited && length > 5 ? (8 * time) / length : 0,
    ammo: !gun && GUNS[v.id] ? (v.power.ap ? "AP" : "HE") : "",
    heat,
    hot,
    wait,
    limited,
    masked,
  };
}

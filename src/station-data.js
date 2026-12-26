import { clamp } from "./core.js?rev=20261226-r1";
import { actionsOf } from "./drive-powers.js?rev=20261226-r1";
import { gunReadyIn } from "./coaxial.js?rev=20261226-r1";

// Let the rider glance down at the gauges before tipping the viewmodel
// away from the sight line. A quad's high mirrors need extra clearance
// when the rider leans over either handlebar.
export function riderPitch(pitch, heading, quad) {
  const down = Math.min(pitch, 0);
  const side = Math.sin(heading) ** 2;
  return (
    down -
    0.045 * Math.tanh(down / 0.045) -
    (quad ? 0.21 * side * (2 - side) : 0)
  );
}

// Port and starboard track motion includes in-place pivots.
export function treadSpeeds(v) {
  const turn = v.yawRate * Math.abs(v.contactPatch[0].x);
  return [v.speed - turn, v.speed + turn].map((x) =>
    clamp(x / v.chassis.top, -1, 1),
  );
}

// The selected weapon owns the illuminated strip. Machine guns display
// remaining thermal margin, not the main gun's cycle timer.
export function annunciator(v, count) {
  const aux = v.power.aux;
  const scout = v.id === "scout";
  if (scout || aux.selected) {
    const heat = scout ? v.heat : aux.heat;
    if (scout ? v.overheated : aux.lock) return { mode: "alert", lit: count };
    return {
      mode: heat > 0.8 ? "cycle" : "aux",
      lit: Math.ceil((1 - heat) * count),
    };
  }
  const action = actionsOf(v);
  const wait = gunReadyIn(v, action);
  if (wait > 0) {
    const lit = Math.max(
      1,
      Math.floor(count * clamp(1 - wait / action.interval, 0, 1)),
    );
    return { mode: v.power.locked ? "alert" : "cycle", lit };
  }
  return {
    mode: v.laid?.masked || v.laid?.limited ? "alert" : "ready",
    lit: count,
  };
}

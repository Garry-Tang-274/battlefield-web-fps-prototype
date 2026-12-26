import { clamp, lerp } from "./core.js?rev=20261226-r3";

// Display the last completed step on the monitor's clock. At 144 Hz the
// 120 Hz walker otherwise freezes one frame in six, then jumps a full
// stride increment. Use the actual clipped path, never a prediction through
// a wall. Nothing here changes the simulation, or samples yaw or pitch.
export function footView() {
  let x,
    y,
    z,
    eye,
    gait,
    valid = false;
  function before(p) {
    valid = !p.dead && !p.vehicle;
    x = p.x;
    y = p.y;
    z = p.z;
    eye = p.eye;
    gait = p.gait;
  }
  function sample(p, fraction) {
    // A leaned sight must clear the same corner as the shot. Finish the
    // transition before the reticle becomes an optic. A seat swap, a revive
    // or a deployment is a cut, not a stride across the map.
    if (
      !valid ||
      p.dead ||
      p.vehicle ||
      p.ads >= 0.46 ||
      Math.abs(p.lean) > 0.003 ||
      (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 > 0.36 ||
      Math.abs(eye - p.eye) > 0.18
    )
      return p;
    const weight = (1 - clamp(fraction, 0, 1)) * (1 - p.ads / 0.46);
    return {
      x: lerp(p.x, x, weight),
      y: lerp(p.y, y, weight),
      z: lerp(p.z, z, weight),
      eye: lerp(p.eye, eye, weight),
      gait: lerp(p.gait, gait, weight),
    };
  }
  return {
    before,
    sample,
    reset() {
      valid = false;
    },
  };
}

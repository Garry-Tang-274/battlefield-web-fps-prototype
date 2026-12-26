// The stock strikes the shoulder before the muzzle peaks. Two damped
// modes let a fast-cycling VX settle very differently from a heavy M12.
// All distances are foreground metres, angles radians and times seconds.
// These impulses never enter the aim ray, simulation or mouse input.
const rigs = [
  //  [travel, rise, twist, axial peak, angular peak, return damping]
  [0.031, 0.038, 0.012, 0.022, 0.045, 0.72], // AR-4
  [0.021, 0.024, -0.012, 0.016, 0.029, 0.66], // VX-9
  [0.078, 0.124, 0.036, 0.035, 0.077, 0.81], // M12
  [0.066, 0.079, 0.017, 0.028, 0.062, 0.79], // S-82
  [0.044, 0.118, 0.038, 0.018, 0.04, 0.65], // P-17
  [0.033, 0.037, -0.059, 0.046, 0.076, 0.69], // RIFT
];

// Solve the impulse for a unit first peak at the specified time, not a
// per-frame nudge. Repeated shots add velocity to the moving receiver.
function spring(peak, ratio) {
  const w = Math.acos(ratio) / peak;
  const rate = w / Math.sqrt(1 - ratio * ratio);
  const drag = rate * ratio;
  const impulse = rate * Math.exp(peak * drag);
  let x = 0,
    v = 0;
  return {
    strike(scale) {
      v += impulse * scale;
    },
    advance(dt) {
      const decay = Math.exp(-drag * dt);
      const s = Math.sin(w * dt) / w,
        c = Math.cos(w * dt);
      const dx = decay * (v * c - (v * drag + x * rate * rate) * s);
      x = decay * (x * c + (v + x * drag) * s);
      v = dx;
      return x;
    },
  };
}

export function weaponMotion(slot) {
  const [travel, rise, twist, impactAt, riseAt, ratio] = rigs[slot];
  const stock = spring(impactAt, 0.79);
  const muzzle = spring(riseAt, ratio);
  const pose = { stroke: 0, pitch: 0, roll: 0 };
  return {
    strike(strength = 1) {
      stock.strike(strength);
      muzzle.strike(strength);
    },
    advance(dt) {
      const recoil = stock.advance(dt);
      const arc = muzzle.advance(dt);
      pose.stroke = travel * recoil;
      pose.pitch = rise * arc;
      pose.roll = twist * (arc - 0.38 * recoil);
      return pose;
    },
  };
}

function ease(t, a, b) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Age runs from the actual shot. Let the action dwell briefly at the
// back stop; on the last round only release it after seating a fresh mag.
const cycles = [
  [0.017, 0.03, 0.071],
  [0.011, 0.02, 0.052],
  null,
  [0.024, 0.061, 0.123],
  [0.014, 0.033, 0.079],
];
export function travelPhase(slot, age, reload, charged) {
  if (slot === 5) return 0;
  if (slot === 2) return ease(age, 0.166, 0.293) - ease(age, 0.329, 0.489);
  const [peak, back, close] = cycles[slot];
  return (
    ease(age, 0, peak) *
    (1 - (charged ? ease(age, back, close) : ease(reload, 0.799, 0.835)))
  );
}

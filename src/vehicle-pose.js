import { clamp, surfaceHeight } from "./core.js?rev=20261226-r1";

// The hull is drawn YXZ. Undo that rotation on the sight vector, not on
// its Euler angles: on a side slope, a traversed gun sees roll as pitch.
export function mountAngles(j, yaw = j.aimYaw, pitch = j.aimPitch) {
  const { yaw: heading0 = 0, pitch: slope = 0, roll: bank = 0 } = j;
  const heading = yaw - heading0;
  const x = -Math.sin(heading) * Math.cos(pitch),
    y = Math.sin(pitch),
    z = -Math.cos(heading) * Math.cos(pitch);
  const up = y * Math.cos(slope) + z * Math.sin(slope),
    aft = z * Math.cos(slope) - y * Math.sin(slope);
  const side = x * Math.cos(bank) + up * Math.sin(bank),
    height = up * Math.cos(bank) - x * Math.sin(bank);
  return {
    yaw: Math.atan2(-side, -aft),
    pitch: Math.atan2(height, Math.hypot(side, aft)),
  };
}

// Sample along both tracks, not just the hull's centre plane. Store local
// suspension travel so the wheels and the lower run share the same contour.
export function trackTravel(j, x, end, offsets) {
  const c = Math.cos(j.yaw),
    s = Math.sin(j.yaw),
    cp = Math.cos(j.pitch),
    sp = Math.sin(j.pitch);
  const side = x * Math.cos(j.roll),
    bank = x * Math.sin(j.roll),
    vertical = Math.max(0.7, cp * Math.cos(j.roll));
  for (let i = 0; i < offsets.length; ++i) {
    const z = end * ((2 * i) / (offsets.length - 1) - 1);
    const aft = bank * sp + z * cp;
    const ground = surfaceHeight(
      j.x + side * c + aft * s,
      j.z - side * s + aft * c,
    );
    const rise = ground - (j.y + j.bump + bank * cp - z * sp);
    offsets[i] = clamp(rise / vertical, -0.105, 0.12);
  }
}

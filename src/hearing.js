import { lineOfSight } from "./core.js?rev=20261229-r4";

// Audible reach in open air. A boot on the rail deck carries further than
// one on the dunes; the surface and muzzle build are frozen at emission.
const cues = {
  step: { radius: 7, weight: 0.24, hold: 0.94 },
  run: { radius: 14, weight: 0.36, hold: 1.18 },
  land: { radius: 18, weight: 0.54, hold: 1.18 },
  breach: { radius: 34, weight: 1, hold: 2.1 },
  shot: { radius: 38, weight: 0.85, hold: 1.8 },
  hush: { radius: 13, weight: 0.5, hold: 1.8 },
};
const floor = {
  grass: 0.72,
  sand: 0.82,
  wood: 1.12,
  water: 1.18,
  metal: 1.26,
};

// Run only on a perception tick without a clear target. A report is one
// contact, not a beacon. New impacts can refresh it; the same impact can't.
export function listen(g, b, ear) {
  const old = b.recalled;
  if (old && old.kind !== "sound" && g.time - old.time < 0.82) return null;
  let best = null;
  // Hold attention through a short burst rather than alternating between
  // opposite sounds at every scan. A strong, close threat can interrupt.
  let threshold =
    old?.kind === "sound"
      ? Math.max(0, old.strength - (g.time - old.heard) * 1.7)
      : 0;
  function sample(at, time, walls = g.world.obstacles) {
    // The longest scheduled interval between scans is 380 ms.
    if (
      !at ||
      !(time <= g.time && g.time - time < 0.43) ||
      (old && time <= old.time)
    )
      return;
    const cue = at.kind ?? "shot";
    const gun = cue === "shot";
    const profile = cues[gun && at.hushed ? "hush" : cue];
    const radius = gun
      ? profile.radius
      : profile.radius *
        (floor[at.surface] ?? 1) *
        (b.pressure > 0.42 ? 0.72 : b.moving ? 0.9 : 1);
    const dx = at.x - ear.x,
      dy = at.y - ear.y,
      dz = at.z - ear.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (!(d2 < radius * radius)) return;
    const reach = Math.sqrt(d2) / radius;
    let strength = profile.weight + 1 - reach - (g.time - time) * 0.45;
    if (strength <= threshold) return;
    // Solid cover muffles sound; smoke does not. Neither case grants sight.
    const muffled = !lineOfSight(ear, at, walls);
    if (muffled) {
      if (reach >= (gun ? 0.5 : 0.4)) return;
      strength -= 0.25;
      if (strength <= threshold) return;
    }
    threshold = strength;
    // A coarse cell near the listener could lie behind them instead of in
    // front. Reduce its size at arm's length, never pass on the actor.
    const cell = d2 < 16 ? 1 : muffled ? 6 : gun ? 4 : 2;
    best = {
      kind: "sound",
      cue,
      strength,
      time,
      heard: g.time,
      x: Math.round(at.x / cell) * cell,
      y: Math.round(at.y * 4) / 4,
      z: Math.round(at.z / cell) * cell,
      until: g.time + profile.hold,
    };
  }
  function infantry(u, fired) {
    sample(u.report, fired);
    if (u.stepReport) sample(u.stepReport, u.stepReport.time);
  }
  // A shooter can move, go prone, board or die before the next scan.
  // Only the reports and their original timestamps matter to the ear.
  if (b.team < 0) {
    infantry(g.player, g.player.lastShot);
    const opening = g.wedge?.report;
    if (opening) sample(opening, opening.time);
  }
  const cut = g.sappers?.[-b.team]?.report;
  if (cut) sample(cut, cut.time);
  for (const u of g.bots) if (u.team !== b.team) infantry(u, u.lastFired);
  for (const v of g.world.fleet)
    if (v.team !== b.team && v.report)
      sample(v.report, v.lastFired, v.obstacles);
  return best;
}

// First turn towards the last sound, then sweep either side. The search
// never looks up the source, alters the stored bearing or aims a weapon.
export function scanBearing(b, at, time) {
  const t = time - at.heard - 0.36;
  if (!(t > 0 && t < 0.8)) return at;
  const sweep = (b.id % 2 ? 0.28 : -0.28) * Math.sin(t * Math.PI * 2.5);
  return {
    x: at.x - (at.z - b.z) * sweep,
    z: at.z + (at.x - b.x) * sweep,
  };
}

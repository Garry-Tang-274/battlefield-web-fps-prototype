import { circleFree, distance, lineOfSight } from "./core.js?rev=20261213-r5";
import { carries } from "./modes.js?rev=20261213-r5";

export const AID_SECONDS = 1.65;
export const aidEnabled = (g) =>
  ["conquest", "breakthrough", "signal"].includes(g.mode);
export function aidState() {
  return { rescuing: null, aid: 0, revived: false, medic: null, aidUntil: 0 };
}
export function canRevive(b) {
  return (
    b.team === 1 && !b.alive && !b.revived && b.respawn > 0 && b.fallTime > 0.48
  );
}
function inReach(from, to, walls) {
  return (
    distance(from, to) < 2.85 &&
    Math.abs(from.y - to.y) < 1.22 &&
    circleFree(to.x, to.z, 0.4, walls, to.y, 1.82) &&
    lineOfSight(
      { x: from.x, y: from.y + 0.85, z: from.z },
      { x: to.x, y: to.y + 0.46, z: to.z },
      walls,
    )
  );
}
export function nearFallen(g, walls) {
  const p = g.player;
  if (
    !aidEnabled(g) ||
    p.dead ||
    p.vehicle ||
    p.vault ||
    p.slide ||
    !p.grounded
  )
    return null;
  let nearest = null;
  for (const b of g.bots) {
    if (!canRevive(b) || !inReach(p, b, walls)) continue;
    if (!nearest || distance(p, b) < distance(p, nearest)) nearest = b;
  }
  return nearest;
}

export function stopAid(p) {
  if (p.medic) {
    p.medic.navTime = 0;
    p.medic = null;
  }
  p.rescuing = null;
  p.aid = 0;
  p.aidUntil = 0;
}

export function tendAlly(g, walls, holding, dt) {
  const p = g.player,
    b = p.rescuing;
  if (!b) return null;
  if (
    !holding ||
    p.dead ||
    !canRevive(b) ||
    !inReach(p, b, walls) ||
    g.time - p.lastDamage < 0.22
  ) {
    stopAid(p);
    return null;
  }
  p.aid += dt;
  // Once the player starts helping, don't disappear under their hands.
  b.respawn = Math.max(0.2, b.respawn);
  if (p.aid < AID_SECONDS) return null;
  stopAid(p);
  Object.assign(b, {
    alive: true,
    revived: true,
    health: 64,
    respawn: 0,
    fallTime: 0,
    target: null,
    path: [],
    dest: null,
    navTime: 0,
    coverTime: 0,
    thinkTime: 0.12,
    lastDamage: g.time,
    underFire: 0,
    reaction: 0.22,
    burstPause: 0.3,
  });
  g.stats.revives++;
  g.stats.score += 120;
  return b;
}

// The player retains control of redeployment. An ally physically reaching the
// body opens an early return with the same inventory, never an automatic warp.
export function callForAid(g, grounded) {
  const p = g.player;
  stopAid(p);
  if (!aidEnabled(g) || p.revived || !grounded) return;
  let d = 16;
  for (const b of g.bots) {
    if (!b.alive || b.team !== 1 || carries(g, b) || distance(p, b) >= d)
      continue;
    p.medic = b;
    d = distance(p, b);
  }
  if (!p.medic) return;
  p.aidUntil = g.time + 8;
  p.medic.navTime = 0;
  p.medic.coverTime = 0;
}
export function tendPlayer(g, walls, dt) {
  const p = g.player,
    b = p.medic;
  if (!b || p.aid >= AID_SECONDS) return;
  if (!b.alive || carries(g, b) || g.time > p.aidUntil) {
    stopAid(p);
    return;
  }
  if (inReach(b, p, walls)) p.aid += dt;
  else p.aid = 0;
  if (p.aid >= AID_SECONDS) b.navTime = 0;
}
export const aided = (p) => p.dead && p.aid >= AID_SECONDS;
export function rescuingPlayer(p, b) {
  return p.dead && p.medic === b && !aided(p);
}

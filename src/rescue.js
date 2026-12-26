import {
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
  moveCircle,
} from "./core.js?rev=20261226-r3";
import { flooded } from "./theatre.js?rev=20261226-r3";
import { carries, saveTicket } from "./modes.js?rev=20261226-r3";
import { medicalBoost } from "./field-kit.js?rev=20261226-r3";

export const AID_SECONDS = 1.65;
export const PULL_SECONDS = 3.5;
export const aidEnabled = (g) =>
  ["conquest", "breakthrough", "signal", "escort", "broadside"].includes(
    g.mode,
  );
export function aidState() {
  return {
    rescuing: null,
    towing: false,
    aid: 0,
    revived: false,
    medic: null,
    aidUntil: 0,
  };
}
export function canRevive(b, team = 1) {
  return (
    b.team === team &&
    !b.alive &&
    !b.passenger &&
    !b.revived &&
    b.respawn > 0 &&
    b.fallTime > 0.48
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
    p.dive ||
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
  p.towing = false;
  p.aid = 0;
  p.aidUntil = 0;
}

// Hold E to treat. Backpedal while looking at a nearby casualty to pull
// them by the vest instead. The strap can only shorten by a few cm per
// tick. Never teleport a body across a corner, ledge, vehicle or channel.
export function canPull(p, b) {
  if (p.prone || p.swimming || p.aid > 0.82 || b.pullTime >= PULL_SECONDS)
    return false;
  const d = distance(p, b);
  if (d > (p.towing ? 2.42 : 2.13) || Math.abs(p.y - b.y) > 0.43) return false;
  return (
    d < 0.65 ||
    (p.x - b.x) * Math.sin(p.yaw) + (p.z - b.z) * Math.cos(p.yaw) >
      d * (p.towing ? 0.12 : 0.39)
  );
}

function bodyClear(at, yaw, offset, walls) {
  for (const d of [0.49, 0.76, -0.58])
    if (
      !circleFree(
        at.x + Math.sin(yaw + offset) * d,
        at.z + Math.cos(yaw + offset) * d,
        0.27,
        walls,
        at.y,
        0.56,
      )
    )
      return false;
  return true;
}

function pull(g, b, walls, dt) {
  const p = g.player;
  const d = distance(p, b);
  const step = Math.min(
    3.14 * dt,
    Math.max(0, d - 1.19) * (1 - Math.exp(-18 * dt)),
  );
  const at = { x: b.x, z: b.z };
  if (step > 0) {
    moveCircle(
      at,
      ((p.x - b.x) * step) / d,
      ((p.z - b.z) * step) / d,
      0.4,
      walls,
      b.y,
      1.82,
      g.world.limit,
    );
    at.y = surfaceHeight(at.x, at.z);
    if (
      flooded(at.x, at.z) ||
      Math.abs(at.y - b.y) > 0.18 ||
      !inReach(p, at, walls)
    )
      return false;
    // Pivot about the hips towards the tension in the harness. The fall
    // chose a safe direction at impact; preserve it in tight corners.
    const axis = b.downAxis ?? 0;
    const turn = Math.atan2(p.x - b.x, p.z - b.z) - axis - b.yaw;
    const yaw =
      b.yaw +
      Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-5.2 * dt));
    if (bodyClear(at, yaw, axis, walls)) b.yaw = yaw;
    else if (!bodyClear(at, b.yaw, axis, walls)) return false;
    b.pulled = (b.pulled || 0) + distance(b, at);
    Object.assign(b, at);
  }
  // Budget belongs to this casualty, not this key press. Waiting behind
  // cover or repeatedly grabbing the same vest cannot bank an extra life.
  b.pullTime = (b.pullTime || 0) + dt;
  return true;
}

export function tendAlly(g, walls, holding, dt, backwards = false) {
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
  // Once the player starts helping, don't disappear under their hands.
  b.respawn = Math.max(0.2, b.respawn);
  p.towing = backwards && canPull(p, b) && pull(g, b, walls, dt);
  if (p.towing) return null;
  p.aid += dt * (medicalBoost(g) ? 1.65 : 1);
  if (p.aid < AID_SECONDS) return null;
  stopAid(p);
  g.stats.revives++;
  g.stats.score += 120;
  return recover(g, b);
}

function recover(g, b) {
  saveTicket(g, b.team);
  releaseRescue(b);
  if (b.helper) releaseRescue(b.helper);
  Object.assign(b, {
    alive: true,
    revived: true,
    strideX: 0,
    strideZ: 0,
    strideHit: -99,
    stance: null,
    moving: false,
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
    playerHit: -99,
    tagUntil: -1,
    pressure: 0,
    pinnedUntil: -1,
    panelJob: null,
    operating: false,
    stressAt: -99,
    underFire: 0,
    reaction: 0.22,
    burstPause: 0.3,
    coverDest: null,
    recalled: null,
    duck: 0,
    stalled: 0,
    assisting: null,
    assistTime: 0,
  });
  return b;
}

export function releaseRescue(b) {
  if (!b.assisting) return;
  if (b.assisting.helper === b) b.assisting.helper = null;
  b.assisting = null;
  b.assistTime = 0;
  b.navTime = 0;
}

// Each casualty can have one helper. Look locally, favour the same
// squad and never take a player-assisted revival away from the player.
export function findRescues(g) {
  const staff = g.columns;
  if (!staff || !aidEnabled(g) || g.time < staff.aidAt) return;
  staff.aidAt = g.time + 0.62;
  const p = g.player;
  for (const fallen of g.bots) {
    if (
      fallen.helper ||
      fallen === p.rescuing ||
      !canRevive(fallen, fallen.team) ||
      fallen.respawn < 2 ||
      (fallen.team === 1 && !p.dead && distance(fallen, p) < 4.2)
    )
      continue;
    let best = null,
      cost = Infinity;
    for (const b of g.bots) {
      if (
        b.team !== fallen.team ||
        !b.alive ||
        b.evade ||
        b.screenCast ||
        b.assisting ||
        b === p.medic ||
        b.underFire > 0 ||
        (b.team === 1 && b.squad === 0 && g.order) ||
        carries(g, b)
      )
        continue;
      const d = distance(fallen, b);
      if (
        d > 13 ||
        d / 3.8 + AID_SECONDS > fallen.respawn ||
        (b.target && d > 4.5)
      )
        continue;
      const score = d + (b.squad === fallen.squad ? 0 : 5) + (b.target ? 8 : 0);
      if (score < cost) {
        best = b;
        cost = score;
      }
    }
    if (!best) continue;
    best.assisting = fallen;
    fallen.helper = best;
    best.assistTime = best.navTime = best.coverTime = 0;
    best.assistUntil = g.time + 5.5;
  }
}

export function tendSquad(g, b, walls, dt) {
  const down = b.assisting;
  if (!down) return null;
  const p = g.player;
  if (
    !b.alive ||
    b.evade ||
    !canRevive(down, b.team) ||
    g.time > b.assistUntil ||
    carries(g, b) ||
    down === p.rescuing ||
    b === p.medic ||
    b.underFire > 0 ||
    (b.team === 1 && b.squad === 0 && g.order)
  ) {
    releaseRescue(b);
    return null;
  }
  if (!inReach(b, down, walls)) {
    b.assistTime = 0;
    return null;
  }
  b.assistTime += dt;
  if (b.assistTime < AID_SECONDS) return null;
  g.columns.saves++;
  return recover(g, down);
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
  releaseRescue(p.medic);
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

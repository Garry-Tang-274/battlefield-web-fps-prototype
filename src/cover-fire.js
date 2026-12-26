// A short fire mission overlaid on a ground order. There is no target
// handle: the only aiming input is the point the player actually saw.
import {
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import { DIFFICULTIES } from "./config.js?rev=20261226-r1";
import { carries, isRange } from "./modes.js?rev=20261226-r1";
import { sightPoint } from "./awareness.js?rev=20261226-r1";
import { screened } from "./smoke.js?rev=20261226-r1";
import {
  infantryReach,
  readySight,
  volley,
} from "./fireteams.js?rev=20261226-r1";

const budget = { smg: 12, ar: 9, dmr: 2 };

function available(g, b) {
  if (
    b.team !== 1 ||
    (g.columns ? b.squad !== 0 : b.id >= 2) ||
    !b.alive ||
    b.passenger ||
    b.insertion ||
    b.vehicle ||
    b.ride ||
    b.para ||
    b.rampGoal ||
    b.evade ||
    b.assisting ||
    b === g.player.medic ||
    b.assistTime > 0 ||
    b.runner ||
    carries(g, b) ||
    b.operating ||
    (b.panelJob && b.panelJob.role !== "guard") ||
    b.screenCast ||
    b.arc > 0 ||
    b.reloadTime > 0 ||
    b.mag <= 0 ||
    b.underFire > 0 ||
    b.pressure > 0.22 ||
    b.health < 40 ||
    (b.coverTime > 0 && b.coverDest?.kind !== "support")
  )
    return false;
  // Self-defence and engaging armour take priority. Use the last personal
  // observation, never the current coordinates of an unseen opponent.
  const seen = b.recalled;
  return !(
    seen &&
    g.time - seen.time < 1 &&
    (seen.hull || (seen.kind === "sight" && distance(b, seen) < 14))
  );
}

function visible(g, from, to) {
  return !screened(g, from, to) && lineOfSight(from, to, g.world.obstacles);
}

// Covering an area needs more clearance than a single aimed round. Include
// the spread of the actual burst and the player's lean in the no-fire lane.
function clearLane(g, b, from, to, spread, margin = 0) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  if (
    d < 5 ||
    Math.hypot(d, to.y - from.y) > Math.min(b.gun.range, infantryReach(b)) ||
    !visible(g, from, to)
  )
    return false;
  function crosses(u, lean = false) {
    const x = u.x - from.x + (lean ? u.offsetX || 0 : 0);
    const z = u.z - from.z + (lean ? u.offsetZ || 0 : 0);
    const along = (x * dx + z * dz) / d;
    if (along <= 0 || along > d + 0.55) return false;
    const width = along * spread;
    if (Math.abs(x * dz - z * dx) / d > 0.55 + width * 1.5 + margin)
      return false;
    const y = from.y + (to.y - from.y) * (along / d) - u.y;
    const height = u === g.player ? u.eye + 0.25 : 1.92 - (u.duck || 0);
    return y > -width && y < height + width;
  }
  if (crosses(g.player) || crosses(g.player, true)) return false;
  for (const mate of g.bots)
    if (mate.team === 1 && mate !== b && mate.alive && crosses(mate))
      return false;
  return true;
}

// One short sidestep, not a detour around the block. Check actual walk
// clearance before offering the order, and leave movement to walkRoute.
function sidestep(g, b, point, nav) {
  if (!nav || b.coverTime > 0) return null;
  const d = distance(b, point);
  if (d < 5) return null;
  const x = (point.x - b.x) / d,
    z = (point.z - b.z) / d;
  for (const offset of [1.55, -1.55, 2.1, -2.1, 2.65, -2.65]) {
    const step = {
      x: b.x - z * offset,
      z: b.z + x * offset,
      stop: 0.22,
      cache: true,
    };
    if (
      Math.max(Math.abs(step.x), Math.abs(step.z)) > nav.size - 4 ||
      !nav.clear(b, step, g.world.mobile, 0.62) ||
      distance(g.player, step) < 1.6 ||
      g.bots.some(
        (u) => u.team === 1 && u !== b && u.alive && distance(u, step) < 1.6,
      )
    )
      continue;
    const eye = { ...step, y: surfaceHeight(step.x, step.z) + 1.5 };
    // The walker can stop short. Leave room for that and for the widest
    // round in a fresh standing burst, not just the first shot.
    const stance = { ...step, team: b.team, gun: b.gun, pressure: b.pressure };
    stance.burst = volley(g, stance, point, false).count - 1;
    const { spread } = volley(g, stance, point, false);
    if (clearLane(g, b, eye, point, spread, step.stop)) return step;
  }
  return null;
}

export function requestCoverFire(g, origin, dir, trace, nav) {
  const p = g.player;
  if (
    p.dead ||
    p.vehicle ||
    p.ride ||
    p.para ||
    p.swimming ||
    isRange(g.mode) ||
    g.coverFire?.until > g.time ||
    trace.length < 6 ||
    trace.length > 100 ||
    (trace.target
      ? trace.target.team !== -1
      : !trace.env || trace.env.collider.vehicle)
  )
    return null;
  const point = {
    x: origin.x + dir.x * trace.length,
    y: origin.y + dir.y * trace.length,
    z: origin.z + dir.z * trace.length,
  };
  if (!visible(g, origin, point)) return null;
  if (!trace.target && trace.env.collider.ground) {
    // Cover the crossing above the indicated ground, not the dirt itself.
    point.y += 1.12;
    if (!visible(g, origin, point)) return null;
  }
  const candidates = [];
  for (const b of g.bots) {
    if (
      !available(g, b) ||
      !budget[b.gun.id] ||
      b.mag < (b.gun.id === "dmr" ? 2 : 4)
    )
      continue;
    const gap = distance(b, p);
    if (gap > 42) continue;
    const eye = sightPoint(g, b);
    const { spread } = volley(g, b, point, false);
    const clear = clearLane(g, b, eye, point, spread);
    const move = clear ? null : sidestep(g, b, point, nav);
    if (!clear && !move) continue;
    const range = distance(b, point);
    const fit =
      b.gun.id === "ar" ? 0 : b.gun.id === "dmr" ? 12 : range > 26 ? 8 : 2;
    const cost =
      gap + fit + (move ? 16 : 0) + Math.max(0, b.burstPause || 0) * 6;
    candidates.push({ b, move, cost });
  }
  candidates.sort((a, b) => a.cost - b.cost);
  const shooters = [];
  for (const { b, move } of candidates) {
    if (move && shooters.some((s) => s.move && distance(s.move, move) < 1.6))
      continue;
    const handling = b.gun.id === "dmr" ? 1.12 : b.gun.id === "smg" ? 0.88 : 1;
    const reaction =
      DIFFICULTIES.regular.reaction * handling +
      (b.id % 4) * 0.027 +
      (b.pressure || 0) * 0.21;
    shooters.push({
      id: b.id,
      life: b.lives,
      point,
      move,
      ready: g.time + reaction + shooters.length * 0.32,
      moveUntil: g.time + 1.25,
      left: Math.min(b.mag, budget[b.gun.id]),
      burst: 0,
    });
    if (shooters.length === 2) break;
  }
  return shooters.length
    ? { ...point, until: g.time + 4.5, shots: 0, shooters }
    : null;
}

function release(g, s, b) {
  if (s.started && b && b.lives === s.life) {
    b.navTime = b.sightHold = b.burst = 0;
    if (s.stepped) {
      b.path = [];
      b.dest = null;
    }
  }
  const list = g.coverFire.shooters;
  list.splice(list.indexOf(s), 1);
  if (!list.length) g.coverFire = null;
  return null;
}

export function trimCoverFire(g) {
  const order = g.coverFire;
  if (!order) return;
  for (let i = order.shooters.length - 1; i >= 0; i--) {
    const s = order.shooters[i];
    const b = g.bots.find((u) => u.id === s.id);
    if (
      g.time >= order.until ||
      g.player.dead ||
      g.player.vehicle ||
      !s.left ||
      !b ||
      b.lives !== s.life ||
      !available(g, b)
    )
      release(g, s, b);
  }
}

export function coverDuty(g, b, nav) {
  if (!g.coverFire || b.team !== 1) return null;
  const s = g.coverFire.shooters.find((u) => u.id === b.id);
  if (!s) return null;
  if (!available(g, b) || b.lives !== s.life || g.time >= g.coverFire.until)
    return release(g, s, b);
  if (!s.started) {
    b.burst = b.sightHold = 0;
    s.started = true;
  }
  if (s.blocked != null && g.time - s.blocked > 0.28) {
    // The interrupted string is over. In particular a muzzle that climbed
    // against a lintel should settle, not keep retrying the same high shot.
    b.burst = s.burst = 0;
    const { spread } = volley(g, b, s.point, false);
    if (!clearLane(g, b, sightPoint(g, b), s.point, spread)) {
      if (s.stepped) return release(g, s, b);
      s.move = sidestep(g, b, s.point, nav);
      s.moveUntil = g.time + 1.25;
      if (!s.move) return release(g, s, b);
    }
    s.blocked = null;
  }
  if (s.move) {
    if (!s.stepped) {
      s.stepped = true;
      b.navTime = 0;
      b.path = [];
      b.dest = null;
    }
    if (distance(b, s.move) <= s.move.stop) s.move = null;
    else if (g.time >= s.moveUntil) return release(g, s, b);
  }
  return s;
}

// Called after movement and turning. Only authorize a round: the common
// infantry firing path owns the magazine, cadence, sound and projectile.
export function coverVolley(g, b, s, moving, delta, dt) {
  if (
    !s.left ||
    s.move ||
    moving ||
    g.time < s.ready ||
    g.time >= g.coverFire.until ||
    b.reaction > 0 ||
    b.shotTime > 0 ||
    b.burstPause > 0 ||
    b.reloadTime > 0 ||
    b.mag <= 0 ||
    Math.abs(delta) >= (b.gun.id === "dmr" ? 0.06 : 0.1)
  ) {
    b.sightHold = 0;
    return null;
  }
  // A fresh autonomous sighting must not reset our burst counter or steer
  // the shot. Recoil raises successive shots until the next pause.
  b.burst = s.burst;
  const rhythm = volley(g, b, s.point, false);
  const rise = b.gun.recoil * s.burst * distance(b, s.point) * 0.42;
  const to = { ...s.point, y: s.point.y + rise };
  const from = sightPoint(g, b);
  if (
    (rise && !visible(g, from, s.point)) ||
    !clearLane(g, b, from, to, rhythm.spread)
  ) {
    b.sightHold = 0;
    s.blocked ??= g.time;
    b.shotTime = 0.08;
    return null;
  }
  s.blocked = null;
  if (!readySight(b, s.point, false, dt)) return null;
  s.burst = s.burst + 1 < rhythm.count ? s.burst + 1 : 0;
  s.left--;
  g.coverFire.shots++;
  return { to, rhythm };
}

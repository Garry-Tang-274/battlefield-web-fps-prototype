import { clamp, distance, lineOfSight } from "./core.js?rev=20261229-r4";
import { canEngage, heavyHull, hullCenter } from "./armor.js?rev=20261229-r4";
import { DIFFICULTIES } from "./config.js?rev=20261229-r4";
import { carries } from "./modes.js?rev=20261229-r4";
import { signalWing } from "./squads.js?rev=20261229-r4";
import { notices, shareContact } from "./steering.js?rev=20261229-r4";
import { listen, scanBearing } from "./hearing.js?rev=20261229-r4";
import { screened } from "./smoke.js?rev=20261229-r4";
import { freePatch, shelterFrom } from "./maneuver.js?rev=20261229-r4";
import { engagement, infantryReach } from "./fireteams.js?rev=20261229-r4";
import { warning } from "./barrage.js?rev=20261229-r4";
export { volley } from "./fireteams.js?rev=20261229-r4";
export { planManeuver, sidestep } from "./maneuver.js?rev=20261229-r4";

export function sightPoint(g, u) {
  if (u.chassis) return hullCenter(u);
  if (u === g.player)
    return { x: u.x + u.offsetX, y: u.y + u.eye, z: u.z + u.offsetZ };
  return { x: u.x, y: (u.y || 0) + 1.5 - (u.duck || 0), z: u.z };
}
export function seekCover(g, b, enemy, nav) {
  return shelterFrom(g, b, sightPoint(g, enemy), nav);
}
function eligible(g, b, u) {
  if (u.chassis) return canEngage(g, u, b.team);
  return u === g.player ? !(u.dead || u.ride || u.invulnerable > 0) : u.alive;
}
export function visible(g, b, u) {
  if (!eligible(g, b, u)) return false;
  const from = sightPoint(g, b),
    to = sightPoint(g, u);
  return (
    !screened(g, from, to) &&
    lineOfSight(from, to, u.obstacles || g.world.obstacles)
  );
}

// Estimate horizontal drift from consecutive clear *positions*, never input
// keys or a target's private velocity. A gap breaks the track. A sudden
// reversal therefore fools the first round before the shooter readjusts.
function observe(g, b, u, to) {
  const last = b.recalled,
    dt = g.time - last?.time;
  const previous = b.track;
  if (!previous || last?.kind !== "sight" || !(dt >= 0 && dt < 0.14)) {
    b.track = { x: 0, z: 0, since: g.time };
  } else if (dt > 0.001) {
    const x = (to.x - last.x) / dt,
      z = (to.z - last.z) / dt;
    if (x * x + z * z > 14 * 14) b.track = { x: 0, z: 0, since: g.time };
    else {
      const k = 1 - Math.exp(-dt * 12);
      previous.x += (x - previous.x) * k;
      previous.z += (z - previous.z) * k;
    }
  }
  shareContact(g, b, u, to);
}

// Refresh a moving silhouette at 15 Hz, out of phase across the roster.
// Between samples the head follows the LAST CLEAR POINT, not the actor.
// Smoke and boarding cancel immediately. Every shot still tests visibility
// afresh, including a gate closing between consecutive observations.
export function trackContact(g, b) {
  const u = b.target;
  if (!u) {
    if (b.recalled?.until <= g.time) b.recalled = null;
    return;
  }
  if (eligible(g, b, u)) {
    const due = !b.recalled || g.time - b.recalled.time >= 1 / 15;
    if (!due && !g.smoke?.length) return;
    const from = sightPoint(g, b),
      to = sightPoint(g, u);
    if (!screened(g, from, to)) {
      if (!due) return;
      if (lineOfSight(from, to, u.obstacles || g.world.obstacles)) {
        observe(g, b, u, to);
        return;
      }
    }
  }
  b.target = null;
  b.track = null;
  b.arc = b.burst = b.sightHold = 0;
}

function designation(g, b) {
  const s = g.spot;
  if (!s || s.team !== b.team || s.until <= g.time) return null;
  const own = b.team === 1 && (b.squad === 0 || (!g.columns && b.id < 2));
  return distance(b, s) <= (own ? 95 : 33) ? s : null;
}

// A report is a bearing, not permission to fire. Even moving soldiers
// glance at a fresh call instead of looking down their route the entire way.
export function watchPoint(g, b, next) {
  const memory = b.recalled;
  if (memory?.until > g.time && g.time - memory.time < 1.25)
    return memory.kind === "sound" ? scanBearing(b, memory, g.time) : memory;
  const mark = designation(g, b);
  if (mark && (!next || mark.until > g.time + 2.8)) return mark;
  // In Last Light the repair gauge is a team-wide alarm. The reserve
  // checks the console, not the unseen technician's coordinates.
  if (
    g.blackout?.lastLight &&
    b.team === g.attack &&
    b.panelJob?.role === "reserve" &&
    b.panelJob.q.panel.work > 0 &&
    distance(b, b.panelJob.q.panel) < 16
  )
    return b.panelJob.q.panel;
  // At a cutoff, look back up the advertised route. The beacon only
  // directs the head; sight, smoke and reaction still gate the shot.
  if (
    g.signal?.side === -b.team &&
    (signalWing(b) ||
      (g.order?.cutoff && b.team === 1 && b.id < (g.columns ? 3 : 2))) &&
    distance(b, g.signal) < 42
  )
    return g.signal;
  const report = b.column?.contact;
  if (
    report?.until > g.time &&
    distance(b, report) < 55 &&
    (!next || g.time - report.time < 1.45)
  )
    return report;
  return next || (memory?.until > g.time ? memory : null);
}

// An empty vehicle is scenery. Once boarded, the hull replaces the
// vulnerable pedestrian instead of becoming a second, overlapping target.
export function acquire(g, b) {
  let best = null,
    score = Infinity,
    armor = null,
    armorRange = 38;
  const mark = designation(g, b);
  const reachOnFoot = infantryReach(b);
  function consider(u) {
    const fired = u === g.player ? u.lastShot : u.lastFired;
    const d2 = (b.x - u.x) ** 2 + (b.z - u.z) ** 2 + (b.y - u.y) ** 2;
    const enabled = b.specialist && g.time >= b.arcAt;
    const reach = u.chassis ? (enabled ? 91 : 49) : u.para ? 36 : reachOnFoot;
    if (d2 > reach * reach) return;
    const d = Math.sqrt(d2);
    if (u.chassis && heavyHull(u) && !enabled) {
      // A rifleman reports a firing tank to the squad and seeks cover.
      // This does not turn the hull into a valid small-arms target.
      if (
        !best &&
        d < armorRange &&
        g.time - fired < 1 &&
        notices(g, b, u, d) &&
        visible(g, b, u)
      ) {
        armor = u;
        armorRange = d;
      }
      return;
    }
    let priority =
      d *
      (b.target === u ? 0.79 : 1) *
      (g.time - fired < 0.9 ? 0.89 : 1) *
      (mark && !!u.chassis === mark.hull && distance(mark, u) < 5 ? 0.77 : 1) *
      (g.blackout?.lastLight && u.operating ? 0.64 : 1) *
      (g.signal?.uplink && g.signal.carrier === u ? 0.65 : 1) *
      (u.chassis
        ? enabled
          ? u.chassis.combat
            ? 0.42
            : 0.64
          : 1.42
        : u.para
          ? 1.95
          : carries(g, u)
            ? 0.71
            : 1);
    if (priority >= score || !notices(g, b, u, d) || !visible(g, b, u)) return;
    // Prefer a clean alternative when a friendly walks through a burst.
    // Keep the original target if it is the only one: sidestep can help.
    if (!u.chassis && obstructed(g, b, u)) priority *= 1.9;
    if (priority >= score) return;
    best = u;
    score = priority;
  }
  for (const u of g.bots) if (u.team !== b.team && u.alive) consider(u);
  const p = g.player;
  if (b.team < 0 && !p.dead && !p.vehicle && p.invulnerable <= 0) consider(p);
  for (const v of g.world.fleet) if (canEngage(g, v, b.team)) consider(v);
  if (best !== b.target) {
    b.track = null;
    const known =
      best &&
      b.recalled?.kind === "sight" &&
      g.time - b.recalled.time < 1.4 &&
      distance(best, b.recalled) < 5;
    const handling =
      b.gun?.id === "smg" ? 0.88 : b.gun?.id === "dmr" ? 1.12 : 1;
    // Compact kits start at role zero on both sides. A global ID would
    // charge the same rifleman a different delay depending on team size.
    // Full squads already line up modulo four after the human leader.
    const slot = g.teamSize === 6 ? (b.role ?? b.id) : b.id;
    b.reaction =
      DIFFICULTIES[engagement(g, b, best)].reaction *
        handling *
        (known ? 0.63 : 1) +
      (best?.para ? 0.35 : 0) +
      0.027 * (slot % 4) +
      0.21 * (b.pressure || 0);
    b.burst = 0;
    b.arc = 0;
    b.sightHold = 0;
  }
  b.target = best;
  if (best) observe(g, b, best, sightPoint(g, best));
  else if (armor) shareContact(g, b, armor, sightPoint(g, armor), "armor");
  else {
    const bearing = listen(g, b, sightPoint(g, b));
    if (bearing) b.recalled = bearing;
  }
  return best;
}

// Hold a burst if someone steps across it, then find a different patch.
// This also makes a human player moving through the formation feel present.
export function obstructed(
  g,
  b,
  u,
  from = sightPoint(g, b),
  to = sightPoint(g, u),
) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const length2 = dx * dx + dz * dz;
  if (length2 < 1) return false;
  function between(f) {
    const x = f.x - from.x,
      z = f.z - from.z;
    const t = (x * dx + z * dz) / length2;
    if (t <= 0 || t >= 1 || (x - dx * t) ** 2 + (z - dz * t) ** 2 > 0.31)
      return false;
    const y = from.y + (to.y - from.y) * t - f.y;
    return y > 0 && y < (f === g.player ? f.eye + 0.25 : 1.92 - (f.duck || 0));
  }
  if (b.team === 1 && !g.player.dead && !g.player.vehicle && between(g.player))
    return true;
  for (const f of g.bots)
    if (f !== b && f.team === b.team && f.alive && between(f)) return true;
  return false;
}
export function hazardEscape(g, b) {
  // Incoming rockets are radio-announced. Like a player, a squad has a
  // brief window to sprint clear, but gets no early look at planned marks.
  const rocket = warning(g, b, b.team, 1.62 - ((b.id ?? 0) % 5) * 0.119);
  if (rocket && Math.abs(rocket.end.y - b.y) < 4) {
    const a = rocket.end;
    const away = Math.atan2(b.x - a.x, b.z - a.z);
    for (const turn of [0, 0.6, -0.6, 1.25, -1.25]) {
      const x = b.x + 9 * Math.sin(away + turn),
        z = b.z + 9 * Math.cos(away + turn);
      if (
        !freePatch(g, b, { x, z }) ||
        !lineOfSight(sightPoint(g, b), { x, y: b.y + 1, z }, g.world.obstacles)
      )
        continue;
      return { x, z, until: rocket.start + rocket.duration + 0.58 };
    }
  }
  // React only to a nearby, visible in-game hazard; pick a free exit,
  // not its future landing point. The normal route and speed still apply.
  for (const hazard of g.grenades) {
    const source = hazard.source;
    const team = source === g.player ? 1 : source?.team;
    // Squadmates are immune, the thrower is not. Returning a grenade
    // changes its source and makes the original team vulnerable.
    if (hazard.smoke || (source !== b && team === b.team)) continue;
    const at = hazard.at || hazard.mesh.position,
      d = distance(b, at);
    // A thrower may resume a full-speed advance after release. Leave
    // room to stop before the next perception tick, not inside the blast.
    const approaching =
      source === b &&
      b.moving &&
      (at.x - b.x) * b.motionX + (at.z - b.z) * b.motionZ > 0;
    if (
      hazard.fuse > 1.85 ||
      d > (approaching ? 13 : 9.5) ||
      Math.abs(b.y - at.y) > 3.5 ||
      screened(g, sightPoint(g, b), at) ||
      !lineOfSight(sightPoint(g, b), at, g.world.obstacles)
    )
      continue;
    const theta = Math.atan2(b.x - at.x, b.z - at.z);
    // The walker stops one metre short. Give a fast, incoming bounce
    // more room than a resting grenade, using only its visible motion.
    const closing =
      hazard.v && (b.x - at.x) * hazard.v.x + (b.z - at.z) * hazard.v.z > 4 * d;
    const r = clamp((closing ? 14 : 12) - d, 4, 10);
    for (const turn of [0, -0.57, 0.57, -1.18, 1.18]) {
      const x = b.x + r * Math.sin(theta + turn),
        z = b.z + r * Math.cos(theta + turn);
      if (
        freePatch(g, b, { x, z }) &&
        lineOfSight(sightPoint(g, b), { x, y: b.y + 1, z }, g.world.obstacles)
      )
        return { x, z, until: g.time + hazard.fuse + 0.18 };
    }
  }
  return null;
}

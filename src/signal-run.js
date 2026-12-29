// One continuous possession, even when the beacon changes hands. A drop,
// delivery or return to centre starts a fresh link and clears its credits.
import { clamp, distance, lineOfSight } from "./core.js?rev=20261229-r4";

export const home = (team) => ({ x: 0, z: 46 * team });
export const HOME_RADIUS = 5;
export const PICKUP_RADIUS = 2.3;
export const UPLINK_TIME = 1.5;
export const HANDOFF_RANGE = 3.5;
export const HANDOFF_DELAY = 1.25;
// Shared by the world case and the foreground glove. This short travel
// time never gates firing or changes the instant transfer of ownership.
export const PASS_TRAVEL = 0.32;
export const passAge = (s, time) =>
  s?.passAt ? Math.max(0, time + HANDOFF_DELAY - s.passAt) : Infinity;
export const RECONNECT = 0.45;
export const DELIVERY_BONUS = 450;
export const RELAY_BONUS = 120;
export const DROP_SECONDS = 5;
export const RESET_SECONDS = 18;
const EPS = 1e-9;
const countdown = (left, dt) => (left <= dt + EPS ? 0 : left - dt);
export const inbound = (s) => s.delay > 0 && !s.resetIn;
export const dialProgress = (s) =>
  s.reconnect ? 1 - s.reconnect / RECONNECT : s.uplink / UPLINK_TIME;

export function dropLabel(s) {
  return s.x > 0 ? "东区 / EAST" : s.x < 0 ? "西区 / WEST" : "中区 / MID";
}

// The projection uses only the public beacon and the receiving station.
// It is an assignment, not a prediction of movement behind cover.
export function cutoff(s, lead, team = s.side) {
  const end = home(team);
  const t = Math.min(1, lead / Math.max(1, distance(s, end)));
  return {
    x: s.x * (1 - t),
    z: s.z + (end.z - s.z) * t,
  };
}

// The opening wing and drop order belong to the whole round, not just
// one possession. Squad setup draws them separately on large maps.
export function newSignal() {
  return { ...loose(0), flank: 1, westFirst: false };
}

function loose(delay) {
  return {
    x: 0,
    z: 0,
    carrier: null,
    side: 0,
    delay,
    resetIn: 0,
    uplink: 0,
    reconnect: 0,
    passAt: 0,
    receiver: null,
    shoulder: 0,
    meetAt: 0,
    meetUntil: 0,
    relayed: false,
    relayScored: false,
    credited: false,
  };
}

export function dropSignal(g, unit) {
  if (!g.signal || g.signal.carrier !== unit) return false;
  // Keep the case on the navigation grid and let the drop read before
  // another soldier can pick it up.
  const edge = g.teamSize > 6 ? 298 : 78;
  Object.assign(g.signal, loose(0.65), {
    x: clamp(unit.x, -edge, edge),
    z: clamp(unit.z, -edge, edge),
    resetIn: RESET_SECONDS,
  });
  return true;
}

function inRing(unit, team) {
  return distance(unit, home(team)) < HOME_RADIUS;
}

// Reserve at most one teammate for a running pass. Navigation only ever
// sees a slot beside the route; the player still has to aim and tap E.
export function canRelay(g, b) {
  return (
    b.team === 1 &&
    b.alive &&
    !b.passenger &&
    !b.insertion &&
    !b.rampGoal &&
    !b.assisting &&
    g.player.medic !== b &&
    !b.screenCast
  );
}

export function receiving(g, b) {
  return (
    g.signal?.receiver != null &&
    g.signal.receiver === b.id &&
    g.signal.carrier === g.player
  );
}

// The last few metres are run with the rifle lowered. Do not turn a
// close-range meeting into an extra sprint-firing escort.
export function meeting(g, b) {
  return (
    receiving(g, b) &&
    g.time < g.signal.meetUntil &&
    distance(b, g.player) < 7.5 &&
    !(b.target && distance(b, b.target) < 8)
  );
}

export function relaySlot(g) {
  const p = g.player;
  const { x, z } = cutoff(p, 3.04, 1);
  const slope = g.signal.shoulder * 0.25;
  return { x: x + (z - p.z) * slope, z: z - (x - p.x) * slope, stop: 0.4 };
}

// Aim at a visible, standing or crouching ally. A near miss over their
// shoulder is fine; a squadmate at your back or behind a wall isn't.
export function handoffTarget(g) {
  const { player: p, signal: s } = g;
  if (
    s?.side !== 1 ||
    !s.carrier ||
    g.time + EPS < s.passAt ||
    s.uplink ||
    s.reconnect ||
    inRing(s.carrier, 1) ||
    p.dead ||
    !p.grounded ||
    p.vehicle ||
    p.para ||
    p.swimming ||
    p.rescuing ||
    p.prepare ||
    p.meleeTime ||
    p.vault ||
    p.dive ||
    p.slide ||
    p.fieldTime > 0.16 ||
    g.rainline?.equipped
  )
    return null;
  const giving = s.carrier === p;
  const eye = {
    x: p.x + p.offsetX,
    y: p.y + p.eye,
    z: p.z + p.offsetZ,
  };
  const yaw = p.yaw + p.sideKick;
  const dx = -Math.sin(yaw),
    dz = -Math.cos(yaw),
    slope = Math.tan(p.pitch + p.recoil);
  let choice = null,
    best = Infinity;
  for (const b of g.bots) {
    if (
      (!giving && b !== s.carrier) ||
      !canRelay(g, b) ||
      (giving && b.evade) ||
      Math.abs(p.y - b.y) > 1.2 ||
      distance(p, b) > HANDOFF_RANGE
    )
      continue;
    const x = b.x - eye.x,
      z = b.z - eye.z;
    const forward = x * dx + z * dz;
    if (forward < 0.1) continue;
    const across = Math.abs(x * dz - z * dx);
    const top = b.y + 1.57 - b.duck;
    const height = eye.y + slope * forward;
    const dy = height - clamp(height, b.y + 0.52, top);
    const miss = Math.hypot(across, dy);
    // Include the outstretched arm while the volunteer signals for a pass.
    const reach = meeting(g, b) ? 0.62 : 0.42;
    if (miss > reach + 0.22 * forward) continue;
    const score = miss / forward + 0.06 * forward;
    if (score >= best) continue;
    const chest = { x: b.x, y: top - 0.35, z: b.z };
    // The camera can peek around a corner. The case still has to clear it.
    if (
      lineOfSight(eye, chest, g.world.obstacles) &&
      lineOfSight({ x: p.x, y: eye.y - 0.35, z: p.z }, chest, g.world.obstacles)
    ) {
      choice = b;
      best = score;
    }
  }
  return choice;
}

export function handoff(g) {
  // Recheck at key-down; a hint from the previous frame is not authority.
  const mate = handoffTarget(g);
  if (!mate) return null;
  const s = g.signal,
    taking = s.carrier === mate,
    next = taking ? g.player : mate;
  s.carrier = next;
  s.x = next.x;
  s.z = next.z;
  s.passAt = g.time + HANDOFF_DELAY;
  s.receiver = null;
  s.meetUntil = s.meetAt = 0;
  s.relayed = !taking;
  mate.navTime = 0;
  if (!taking) {
    mate.coverDest = null;
    mate.coverTime = 0;
  }
  if (g.order?.kind === "task") g.order.nextUpdate = 0;
  return { taking, mate };
}

// A real enemy hit can break an active transmission, not merely suppress
// a runner on the way in. A burst during the reconnect can't stack delays.
export function interruptSignal(g, unit, source) {
  const s = g.signal;
  if (
    !s?.uplink ||
    s.carrier !== unit ||
    (source === g.player ? 1 : source?.team) !== -s.side ||
    !inRing(unit, s.side)
  )
    return null;
  const progress = s.uplink / UPLINK_TIME;
  s.uplink = 0;
  s.reconnect = RECONNECT;
  const personal = source === g.player;
  const points = personal && !s.credited ? 50 : 0;
  if (personal) {
    g.stats.interrupts++;
    g.stats.score += points;
    s.credited = true;
  }
  return { progress, personal, points };
}

export function signalStep(g, dt, reachable) {
  const s = g.signal;
  if (s.resetIn) {
    // The brief pickup lock is part of the displayed return countdown.
    s.resetIn = countdown(s.resetIn, dt);
    if (!s.resetIn) {
      Object.assign(s, loose(0));
      return { type: "return" };
    }
  }
  if (s.delay > 0) {
    s.delay = countdown(s.delay, dt);
    if (!s.delay) s.relayScored = false;
    return null;
  }
  if (s.carrier) {
    const unit = s.carrier;
    if (unit === g.player ? unit.dead : !unit.alive) {
      dropSignal(g, unit);
      return { type: "drop" };
    }
    s.x = unit.x;
    s.z = unit.z;
    const team = s.side;
    // At 120 Hz the 54th reconnect tick has no transmission time left.
    // Do not let a floating point remainder count as a fresh upload.
    const active = countdown(dt, s.reconnect);
    s.reconnect = countdown(s.reconnect, dt);
    if (inRing(unit, team)) s.uplink += active;
    else s.uplink = 0;
    if (s.uplink + EPS < UPLINK_TIME) return null;
    g.tickets[team === 1 ? "blue" : "red"]++;
    const relay = team === 1 && s.relayed && unit !== g.player;
    if (unit === g.player) {
      g.stats.deliveries++;
      g.stats.score += DELIVERY_BONUS;
    } else if (
      relay ||
      (team === 1 && !g.player.dead && distance(g.player, unit) < 14)
    ) {
      // Passing to the eventual scorer earns the escort award even when
      // staying behind to cover them. Never award both for one uplink.
      if (relay) g.stats.relayAssists++;
      g.stats.assists++;
      g.stats.score += RELAY_BONUS;
    }
    // Activate a fresh site only AFTER scoring. A handoff, down or
    // abandonment must never move a live courier to another district.
    // Centre, one wing, centre, the opposite wing, centre. No side
    // gets its favoured drop twice and 2:2 always goes to midfield.
    const score = g.tickets.red + g.tickets.blue;
    const sites = g.world?.map?.signalDrops;
    const wing = score === 1 ? Number(s.westFirst) : Number(!s.westFirst);
    const site =
      g.teamSize > 6 && (score === 1 || score === 3) ? sites?.[wing] : null;
    Object.assign(s, loose(DROP_SECONDS), site);
    s.relayScored = relay;
    return { type: "delivery", team };
  }
  let nearest = null,
    min = PICKUP_RADIUS;
  for (let i = -1; i < g.bots.length; i++) {
    const unit = i < 0 ? g.player : g.bots[i];
    if (
      i < 0
        ? unit.dead || unit.vehicle || unit.para
        : !unit.alive || unit.passenger || unit.insertion
    )
      continue;
    const d = (unit.x - s.x) ** 2 + (unit.z - s.z) ** 2;
    if (d < min * min && (!reachable || reachable(unit, s))) {
      nearest = unit;
      min = Math.sqrt(d);
    }
  }
  if (!nearest) return null;
  s.carrier = nearest;
  s.side = nearest === g.player ? 1 : nearest.team;
  s.x = nearest.x;
  s.z = nearest.z;
  s.resetIn = 0;
  if (nearest === g.player) g.stats.pickups++;
  return { type: "pickup", team: s.side };
}

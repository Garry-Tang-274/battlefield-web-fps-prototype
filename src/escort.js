// A flight is a continuous tug of war. No actor is moved when a drone docks.
// Positive progress always points north (the allied delivery direction).
import { STRIP } from "./theatre.js?rev=20261226-r3";
import { clamp, distance } from "./core.js?rev=20261226-r3";

export const DOCK_HEIGHT = 4.06;
export const SPRINT_METRES = 100;
export const SURGE_TIME = 3;
export const SURGE_SPEED = 4.3;
export const RELAY_SECONDS = 30;
export const LINK_TIME = 2.5;
export const laneName = ["西路", "中路", "东路"];
export const laneCode = ["WEST", "MID", "EAST"];

// The middle flight swings clear of the relay mast. All maps share enough
// headroom for it below the central gantries and the Railhead shed.
export function flightX(lane, z) {
  if (lane) return lane * STRIP;
  return 4.15 * Math.max(0, 1 - ((z + 8) / 16) ** 2) ** 2;
}

// One walkable spur per island, off the main line and clear of the gantries.
// A relay only powers a push; it never substitutes for a player at the drone.
export function relaySite(lane, map) {
  const middle =
    map === "railhead" ? [44, 0] : map === "floodgate" ? [-26, 8] : [-34, 0];
  const [x, z] = lane ? [lane * 186, lane * 4] : middle;
  return { x, z };
}
function newRelay(lane, map) {
  return {
    ...relaySite(lane, map),
    radius: 5.5,
    team: 0,
    until: 0,
    progress: 0,
    present: false,
    contested: false,
  };
}

export function newEscort(size, map) {
  const full = size > 6;
  const lanes = (full ? [-1, 0, 1] : [0]).map((lane) => ({
    id: "WME"[lane + 1],
    lane,
    name: laneName[lane + 1] + "航标",
    en: laneCode[lane + 1] + " DRONE",
    x: flightX(lane, 0),
    z: 0,
    // The long centre and two shorter side runs have distinct timings.
    span: !full ? 38 : size === 32 ? (lane ? 72 : 78) : lane ? 64 : 74,
    radius: full ? 16 : 10,
    progress: 0,
    blue: 0,
    red: 0,
    owner: 0,
    locked: 0,
    contested: false,
    present: false,
    speed: 0,
    clear: 0,
    relay: full ? newRelay(lane, map) : null,
    dockedAt: null,
  }));
  return { lanes, nextCredit: 10, sprint: null, links: [] };
}

function relayStep(g, q, dt) {
  const r = q.relay,
    p = g.player;
  const entered = !r.present;
  r.present =
    !p.dead &&
    !p.para &&
    !p.ride?.chassis.air &&
    (p.vehicle || p.grounded) &&
    p.y < 3 &&
    distance(p, r) < r.radius;
  if (r.team && g.time < r.until) return;
  if (r.present && (entered || r.team))
    g.escort.links.push({ point: q, team: 0 });
  r.team = 0;
  let blue = r.present,
    red = false;
  for (const b of g.bots) {
    if (!b.alive || b.passenger || distance(b, r) >= r.radius) continue;
    if (b.team === 1) blue = true;
    else red = true;
  }
  r.contested = blue && red;
  if (r.contested) return;
  const side = blue ? 1 : red ? -1 : 0;
  // Leaving an unguarded circuit breaks the connection. A second squad
  // cannot shorten the link: extra people are more useful in the escort.
  if (!side || side * r.progress < 0) r.progress = 0;
  r.progress += (side * dt) / LINK_TIME;
  if (Math.abs(r.progress) < 1 - 1e-7) return;
  r.team = side;
  r.progress = 0;
  r.until = g.time + RELAY_SECONDS;
  g.escort.links.push({ point: q, team: side });
  if (r.present) {
    g.stats.relays++;
    g.stats.score += 100;
  }
}

export function escortPost(g, lane, rank = 0) {
  const lanes = g.escort.lanes;
  const assigned = lanes.length === 1 ? lanes[0] : lanes[lane + 1];
  if (!assigned.locked) return assigned;
  // A finished column walks to an unresolved route. Avoid sending everybody
  // down the same bridge when there is still a choice of destination.
  const open = lanes.filter((q) => !q.locked);
  return open[rank % open.length] ?? assigned;
}

export function escortGoal(g, bot) {
  const q = bot.post ?? escortPost(g, bot.lane);
  const rank = bot.column?.rank ?? Math.floor(bot.role / 3);
  const slot = bot.slot ?? bot.role % 3;
  // During a charge the runners rejoin the column. No new positions are
  // assigned to passengers, rescuers or members under a direct order.
  if (
    q.relay &&
    !q.relay.team &&
    slot === 3 &&
    rank < 2 &&
    bot.duty !== "relief"
  ) {
    return {
      x: q.relay.x + (rank ? -1.65 : 1.65),
      z: q.relay.z + bot.team * 1.4,
      stop: 1.1,
    };
  }
  const scout =
    slot === 3 || (slot === 0 && rank === 1 && q.owner === bot.team);
  const flank = (rank + slot) % 2 ? 1 : -1;
  const swing = Math.sin(g.time * 0.31 + bot.id * 2.4);
  // As the outer flights resolve, the extra squads take staggered screens
  // on both wings. Sending the whole reserve to the pip blocks the escort.
  if (g.escort.sprint && rank >= 2 && rank % 3 !== 1 && bot.duty !== "relief") {
    const side = rank % 2 ? -1 : 1;
    return {
      x: q.x + side * (17 + (rank % 3) * 5 + slot * 3.6 + swing * 2),
      z: q.z + bot.team * ((slot - 1.5) * 9 + 7 * swing + (rank > 4 ? 7 : -8)),
      stop: 2,
    };
  }
  const wide = scout ? 0.86 : 0.15 + 0.22 * ((rank + slot) % 3);
  // Lead the moving circle, so squads trade places instead of trailing it.
  return {
    x: q.x + flank * q.radius * (wide + swing * 0.11),
    z:
      q.z -
      1.05 * q.speed +
      bot.team * q.radius * (scout ? -0.94 : (slot - 1) * 0.4 + swing * 0.16),
    stop: 1.3,
  };
}

export function escortResult(g) {
  const deliveries = g.tickets.blue - g.tickets.red;
  if (deliveries)
    return {
      winner: Math.sign(deliveries),
      reason: "按送达数结算 / MOST DELIVERIES",
    };
  const sprint = g.escort.sprint;
  if (sprint && Math.abs(sprint.blue - sprint.red) > 0.05)
    return {
      winner: Math.sign(sprint.blue - sprint.red),
      reason: "决胜护航距离 / SPRINT DISTANCE",
    };
  const metres = g.escort.lanes.reduce((d, q) => d - q.z, 0);
  return {
    winner: Math.abs(metres) < 0.05 ? 0 : Math.sign(metres),
    reason: "净推进 / NET DISTANCE",
    net: metres,
  };
}

export function escortStep(g, dt) {
  const e = g.escort,
    p = g.player;
  let report = null,
    disputed = false;
  const sprint = e.sprint;
  e.links.length = 0;
  for (const q of e.lanes) {
    if (q.locked) continue;
    if (q.relay) relayStep(g, q, dt);
    q.blue = q.red = 0;
    for (const b of g.bots) {
      if (!b.alive || distance(q, b) >= q.radius) continue;
      if (b.team === 1) q.blue++;
      else q.red++;
    }
    q.present =
      !p.dead &&
      !p.para &&
      p.y < 3 &&
      (!p.ride?.chassis.air || p.ride.altitude < 0.3) &&
      distance(p, q) < q.radius;
    if (q.present) {
      g.stats.objectiveTime += dt;
      q.blue++;
    }
    q.contested = !!(q.blue && q.red);
    disputed ||= q.contested;
    const advantage = q.blue - q.red;
    const owner = Math.sign(advantage);
    if (q.contested || !owner || owner !== q.owner) q.clear = 0;
    if (g.teamSize > 6 && !q.contested && owner)
      q.clear = Math.min(SURGE_TIME, q.clear + dt);
    q.owner = owner;
    const pace = g.teamSize > 6 ? 2.15 : 1.32;
    // On a single short route one casualty used to move the drone as
    // fast as an uncontested push. Keep the majority moving, but make a
    // narrow fight slower than clearing the circle. Full lanes use relays.
    const margin = clamp(Math.abs(advantage) - 1, 0, 3);
    const weight = g.teamSize === 6 && q.contested ? 0.55 : 1;
    const speed = pace * (1 + 0.21 * margin) * weight;
    // An opponent in the ring cancels the uncontested surge. A separate
    // relay assists its owner and brakes a counter-push, never stops it.
    const cruise = q.clear >= SURGE_TIME ? SURGE_SPEED : speed;
    const power = q.relay?.team;
    q.speed =
      q.owner *
      (!power
        ? cruise
        : power === q.owner
          ? Math.min(5.4, cruise + 2.3)
          : cruise * 0.45);
    const previous = q.z;
    q.z = clamp(q.z - q.speed * dt, -q.span, q.span);
    q.x = flightX(q.lane, q.z);
    q.progress = -q.z / q.span;
    // Only metres actually moved after a 1:1 tie count. Opposing pushes
    // still reverse the aircraft in space; they don't erase a team's tally.
    if (sprint && previous !== q.z) {
      const key = q.owner > 0 ? "blue" : "red";
      sprint[key] = Math.min(
        SPRINT_METRES,
        sprint[key] + Math.abs(previous - q.z),
      );
    }
    if (q.present && previous > q.z) {
      g.stats.escorted += previous - q.z;
      if (g.stats.escorted >= e.nextCredit) {
        g.stats.score += 40;
        e.nextCredit += 10;
        if (report?.type !== "dock") report = { type: "escort", point: q };
      }
    }
    if (Math.abs(q.progress) < 1) {
      if (sprint && Math.max(sprint.blue, sprint.red) >= SPRINT_METRES)
        return { winner: q.owner, reason: "决胜护航达标 / SPRINT FINISH" };
      continue;
    }
    q.locked = q.owner;
    q.dockedAt = g.time;
    q.clear = 0;
    q.contested = false;
    q.speed = 0;
    const key = q.locked > 0 ? "blue" : "red";
    g.tickets[key]++;
    if (q.present && q.locked === 1) {
      g.stats.deliveries++;
      g.stats.score += 250;
    }
    if (g.tickets[key] >= g.goal)
      return {
        winner: q.locked,
        reason: "护航完成 / DELIVERY COMPLETE",
        type: "dock",
        team: q.locked,
        point: q,
        present: q.present,
      };
    report = { type: "dock", team: q.locked, point: q, present: q.present };
  }
  if (
    report?.type === "dock" &&
    !sprint &&
    g.tickets.blue === 1 &&
    g.tickets.red === 1
  ) {
    e.sprint = { blue: 0, red: 0 };
    report.sprint = true;
  }
  if (g.remaining > 0) return report;
  if (!g.overtime && disputed && g.tickets.blue === g.tickets.red) {
    g.overtime = true;
    g.remaining = 30;
    return { type: "overtime" };
  }
  return escortResult(g);
}

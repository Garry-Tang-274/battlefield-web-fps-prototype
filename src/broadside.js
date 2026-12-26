// A case carried into opposing territory becomes a destructible uplink.
// Only a completed launch can hurt the ships. All lanes share the same clock.
import {
  box,
  circleFree,
  distance,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r2";
import { STRIP, flooded } from "./theatre.js?rev=20261226-r2";

export const RIG_TIME = 1.4;
export const LINK_TIME = 7;
export const FLIGHT_TIME = 4.2;
export const LINK_HP = 280;
export const RECOVERY = 16;
export const SECTOR_WIDTH = 74;
const bank = (side) => (side === 1 ? "blue" : "red");
const spot = (x, z) => ({ x, z, y: surfaceHeight(x, z) });

function berth(lane) {
  const home = spot(STRIP * lane, 0);
  return {
    ...home,
    home,
    lane,
    id: ["W", "M", "E"][lane + 1],
    phase: "case",
    left: 0,
    side: 0,
    carrier: null,
    contested: false,
    dropped: 0,
    health: 0,
    work: 0,
    operator: null,
    timer: 0,
    bodies: null,
    route: null,
    former: null,
    cycle: 0,
  };
}
export function newBroadside(size) {
  return {
    lanes: (size > 6 ? [-1, 0, 1] : [0]).map(berth),
    line: size > 6 ? 24 : 14,
    closing: false,
    grace: 0,
    events: [],
    hits: { blue: [], red: [] },
  };
}
export function carriedLink(g, unit = g.player) {
  return g.broadside?.lanes.find((q) => q.carrier === unit);
}

function notice(g, q, kind, actor = q.operator) {
  // Snapshot before other events in the same tick can change the relay.
  g.broadside.events.push({
    kind,
    id: q.id,
    x: q.x,
    y: q.y,
    z: q.z,
    team: q.side,
    player: actor === g.player,
    lane: q.lane,
  });
}

function release(q) {
  const u = q.carrier;
  if (u) {
    u.operating = false;
    u.work = 0;
    if (u.using === q.id) u.using = null;
    u.navTime = 0;
  }
  q.work = q.timer = 0;
  q.carrier = q.route = null;
}

function recover(q, seconds) {
  release(q);
  q.phase = seconds ? "reset" : "case";
  q.side = q.health = q.dropped = 0;
  q.left = seconds;
  q.contested = false;
  q.bodies = q.operator = q.former = null;
  q.cycle++;
  if (q.sites) q.home = q.sites[q.cycle % q.sites.length];
  Object.assign(q, q.home);
}

export function dropLink(g, q) {
  const u = q.carrier;
  if (!u) return;
  if (Math.abs(u.x - q.lane * STRIP) > 82 || Math.abs(u.z) > 95) {
    notice(g, q, "drop", u);
    recover(q, 3);
    return;
  }
  const at = spot(u.x, u.z);
  let landing = at;
  // The fall axis is local to the soldier. Move the detached case
  // across the strap, never through the nearest wall or over deep water.
  if (u !== g.player && !u.alive && Number.isFinite(u.downAxis)) {
    const yaw = u.yaw + u.downAxis;
    for (const d of [1.06, -1.06]) {
      const b = spot(u.x + Math.cos(yaw) * d, u.z - Math.sin(yaw) * d);
      if (
        Math.max(Math.abs(b.x), Math.abs(b.z)) > g.world.limit ||
        flooded(b.x, b.z) ||
        Math.abs(b.y - at.y) > 0.25 ||
        !circleFree(b.x, b.z, 0.52, g.world.obstacles, b.y + 0.04, 1.52) ||
        !lineOfSight(
          { ...at, y: at.y + 0.4 },
          { ...b, y: b.y + 0.4 },
          g.world.obstacles,
        )
      )
        continue;
      landing = b;
      break;
    }
  }
  Object.assign(q, landing);
  notice(g, q, "drop", u);
  q.former = u;
  release(q);
  q.phase = "case";
  q.side = 0;
  q.dropped = RECOVERY;
  q.left = 0.55;
}

export function pastLine(g, q, unit) {
  return (
    Math.abs(unit.x - q.lane * STRIP) <= SECTOR_WIDTH &&
    -q.side * unit.z >= g.broadside.line
  );
}

// A mast needs open sky, not just enough headroom for the operator.
// Re-check moving blockers during the hold, not only on the initial keypress.
export function linkSite(g, q, u) {
  return (
    pastLine(g, q, u) &&
    Math.abs(u.y - surfaceHeight(u.x, u.z)) < 0.32 &&
    circleFree(u.x, u.z, 0.52, g.world.obstacles, u.y + 0.08, 30)
  );
}
export function linkPrompt(g) {
  const q = carriedLink(g);
  if (!q || !pastLine(g, q, g.player)) return "";
  const p = g.player;
  if (!linkSite(g, q, p)) return "移至开阔地 / CLEAR OVERHEAD";
  if (p.operating)
    return "架设火控器 / LINKING　" + Math.floor(q.work * 100) + "%";
  if (p.using && g.time - p.lastDamage < 0.42)
    return "受击中断 · 按住重试 / INTERRUPTED";
  return "按住架设火控器 / HOLD TO LINK";
}

function take(g, q, u) {
  q.carrier = u;
  q.side = u === g.player ? 1 : u.team;
  q.phase = "run";
  q.former = null;
  q.dropped = 0;
  q.timer = 0;
  u.navTime = 0;
  if (u === g.player) g.stats.pickups++;
  notice(g, q, "take", u);
}

function loose(g, q, dt, reachable) {
  if (q.dropped > 0) {
    q.dropped -= dt;
    if (q.dropped <= 0) {
      recover(q, 0);
      notice(g, q, "return");
      return;
    }
  }
  if (q.left > 0) {
    q.left = Math.max(0, q.left - dt);
    return;
  }
  let nearest,
    best = 2.3;
  for (let i = -1; i < g.bots.length; i++) {
    const u = i === -1 ? g.player : g.bots[i];
    if (
      (i < 0
        ? u.dead || u.vehicle || u.para || u.rescuing
        : !u.alive || u.passenger || u.insertion || u.assisting) ||
      u === g.player.medic ||
      (u === q.former && q.dropped > RECOVERY - 2) ||
      Math.abs(u.x - q.x) >= best ||
      Math.abs(u.z - q.z) >= best ||
      carriedLink(g, u)
    )
      continue;
    const d = distance(q, u);
    if (d < best && (!reachable || reachable(u, q))) {
      nearest = u;
      best = d;
    }
  }
  if (nearest) take(g, q, nearest);
}

function arm(g, q) {
  const u = q.carrier;
  // Unfold ahead of the operator so the raised mast never fills their
  // entire view or catches the first shot when they turn around to cover it.
  for (const dx of [0, 1.2, -1.2]) {
    const at = spot(u.x + dx, u.z - (dx ? 0.12 : 1.16) * q.side);
    if (
      linkSite(g, q, at) &&
      lineOfSight(
        { x: u.x, y: u.y + 0.65, z: u.z },
        { x: at.x, y: at.y + 0.62, z: at.z },
        g.world.obstacles,
      )
    ) {
      Object.assign(q, at);
      break;
    }
  }
  q.phase = "link";
  q.operator = u;
  q.left = LINK_TIME;
  q.health = LINK_HP;
  q.y = surfaceHeight(q.x, q.z);
  const metal = { uplink: q.id, surface: "metal" };
  q.bodies = [
    box(q.x, q.z, 0.94, 0.9, 0.94, q.y, metal),
    box(q.x, q.z, 0.36, 0.94, 0.36, q.y + 0.9, metal),
    box(q.x, q.z, 1.04, 0.62, 1.04, q.y + 1.84, metal),
  ];
  if (u === g.player) {
    g.stats.links++;
    g.stats.score += 125;
  }
  release(q);
  notice(g, q, "arm");
}

function move(g, q, dt) {
  const u = q.carrier;
  const human = u === g.player;
  if (human ? u.dead || u.vehicle : !u.alive || u.passenger) {
    dropLink(g, q);
    return;
  }
  q.x = u.x;
  q.z = u.z;
  q.y = u.y;
  q.timer += dt;
  if (
    q.timer >= 48 ||
    Math.abs(q.x - q.lane * STRIP) > 82 ||
    Math.abs(q.z) > 95
  ) {
    dropLink(g, q);
    return;
  }
  if (human) g.stats.objectiveTime += dt;
  const wants = human
    ? u.using === q.id &&
      u.grounded &&
      !u.slide &&
      !u.dive &&
      !u.vault &&
      !u.rescuing &&
      !u.prepare &&
      !u.para &&
      !u.swimming &&
      !u.reloadTime &&
      !u.switchTime &&
      !u.meleeTime &&
      !u.grenadeTime &&
      !(u.fieldTime > 0.16)
    : !u.evade && !u.assisting && !u.screenCast && !u.insertion;
  const ready =
    wants && g.time - (u.lastDamage ?? -99) >= 0.42 && linkSite(g, q, u);
  if (ready && !q.work) q.origin = { x: u.x, z: u.z };
  u.operating = !!(ready && distance(q.origin, u) < 0.62);
  q.work = u.work = u.operating ? Math.min(1, q.work + dt / RIG_TIME) : 0;
  if (q.work >= 1 - 1e-7) arm(g, q);
}

export function damageLink(g, q, amount, side, source) {
  if (q?.phase !== "link" || side !== -q.side || !(amount > 0)) return 0;
  const loss = Math.min(q.health, amount);
  q.health -= loss;
  if (!q.health) {
    if (source === g.player) {
      g.stats.intercepts++;
      g.stats.score += 225;
    }
    notice(g, q, "cut", source);
    recover(q, 5);
  }
  return loss;
}

export function blastLinks(g, pos, radius, damage, side, source) {
  let lost = 0;
  for (const q of g.broadside.lanes) {
    if (q.phase !== "link" || q.side === side) continue;
    const d = Math.hypot(pos.x - q.x, pos.z - q.z, pos.y - q.y - 1.1);
    if (
      d >= radius ||
      !lineOfSight(pos, { x: q.x, y: q.y + 1.1, z: q.z }, g.world.obstacles)
    )
      continue;
    lost += damageLink(g, q, damage * (1 - d / radius), side, source);
  }
  return lost;
}

function launch(g, q) {
  q.phase = "flight";
  q.left = FLIGHT_TIME;
  q.health = 0;
  q.bodies = null;
  if (q.operator === g.player) {
    g.stats.deliveries++;
    g.stats.score += 375;
  } else if (q.side === 1 && !g.player.dead && distance(q, g.player) < 18) {
    g.stats.assists++;
    g.stats.score += 125;
    notice(g, q, "cover", g.player);
  }
  notice(g, q, "launch");
}
function strike(g, q) {
  const team = bank(q.side);
  g.tickets[team]++;
  g.broadside.hits[team].push({ time: g.time, lane: q.lane });
  notice(g, q, "impact");
  recover(q, 6);
}

function contest(g, q) {
  let blue = q.side === 1,
    red = q.side === -1;
  for (let i = -1; i < g.bots.length && !(blue && red); i++) {
    const u = i < 0 ? g.player : g.bots[i];
    if (
      (i < 0 ? u.dead : !u.alive) ||
      Math.abs(u.x - q.x) > 12 ||
      distance(q, u) > 12
    )
      continue;
    if (i < 0 || u.team === 1) blue = true;
    else red = true;
  }
  q.contested = blue && red;
}

function finish(g, dt) {
  const b = g.broadside;
  const { blue, red } = g.tickets;
  const leader = Math.sign(blue - red);
  const sunk = Math.max(blue, red) >= g.goal;
  if (!sunk && !b.closing && g.remaining > 0) return null;
  if (!sunk && !leader && !g.overtime) {
    g.overtime = true;
    g.remaining = 40;
    return { type: "overtime" };
  }
  if (!b.closing) {
    b.closing = true;
    b.grace = LINK_TIME + RIG_TIME + FLIGHT_TIME + 0.5;
    g.remaining = 0;
  }
  // Finish all missiles already in the air, even after a lethal strike.
  // At timeout, also allow an equalising link already under construction.
  const live = b.lanes.some(
    (q) =>
      q.phase === "flight" ||
      (!sunk &&
        b.grace > 0 &&
        (q.side !== leader || !leader) &&
        (q.phase === "link" || q.work > 0)),
  );
  b.grace -= dt;
  if (live) {
    if (!g.overtime) {
      g.overtime = true;
      return { type: "overtime" };
    }
    return null;
  }
  return {
    winner: leader,
    reason: sunk
      ? leader
        ? "旗舰失去战力 / FLAGSHIP DISABLED"
        : "两舰同归 / MUTUAL LOSS"
      : "舰队交火结束 / CEASEFIRE",
  };
}

export function broadsideStep(g, dt, reachable) {
  const b = g.broadside;
  const sunk = b.closing && Math.max(g.tickets.blue, g.tickets.red) >= g.goal;
  for (const q of b.lanes) {
    if (q.phase === "flight") {
      q.left -= dt;
      if (q.left <= 1e-7) strike(g, q);
      continue;
    }
    if (sunk) continue;
    if (q.phase === "link") {
      q.left -= dt;
      if (q.side === 1 && !g.player.dead && distance(g.player, q) < 18)
        g.stats.objectiveTime += dt;
      if (q.left <= 1e-7) launch(g, q);
    } else if (q.phase === "run") {
      if (!b.closing || q.work > 0) move(g, q, dt);
    } else if (!b.closing) {
      if (q.phase === "case") loose(g, q, dt, reachable);
      else {
        q.left -= dt;
        if (q.left <= 1e-7) {
          q.left = 0;
          q.phase = "case";
        }
      }
    }
    if (q.phase !== "reset" && q.phase !== "flight") contest(g, q);
    else q.contested = false;
  }
  return finish(g, dt);
}

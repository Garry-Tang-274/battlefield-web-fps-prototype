// Pure match rules. game.js owns the live round and dispatches returned events.
import { MATCH_SECONDS, START_TICKETS } from "./config.js?rev=20261229-r3";
import { blackoutStep } from "./blackout.js?rev=20261229-r3";
import {
  newBroadside,
  broadsideStep,
  carriedLink,
} from "./broadside.js?rev=20261229-r3";
import { newEscort, escortStep } from "./escort.js?rev=20261229-r3";
import { newSalvage, salvageStep } from "./salvage.js?rev=20261229-r3";
import { newField } from "./field-kit.js?rev=20261229-r3";
import { newRadio } from "./radio-support.js?rev=20261229-r3";
import { combatLog } from "./commendations.js?rev=20261229-r3";
import {
  clamp,
  distance,
  ticketDrain,
  updateCapture,
} from "./core.js?rev=20261229-r3";

export const MODES = {
  broadside: {
    title: "舰队决战 / BROADSIDE",
    seconds: 300,
    goal: 3,
    copy: [
      "带火控器越线，按住 E 架设。守住 7 秒发射反舰导弹。",
      "Cross the line. Hold E to link. Defend 7 s to fire.",
    ],
    briefing:
      "越线长按 E · 可击毁敌方天线 / PUSH NORTH · HOLD E · SHOOT RED LINKS",
  },
  conquest: {
    title: "据点争夺 / CONQUEST",
    seconds: MATCH_SECONDS,
    copy: [
      "守住多数据点，消耗敌方增援。",
      "Hold the majority to drain enemy tickets.",
    ],
    briefing: "控制更多据点，消耗敌方增援 / HOLD MORE OBJECTIVES",
  },
  breakthrough: {
    title: "前线推进 / BREAKTHROUGH",
    seconds: 135,
    copy: [
      "按 A → B → C 推进，每突破一区增加 90 秒。",
      "Take A → B → C. Each sector adds 90 seconds.",
    ],
    defend: [
      "阻止敌军逐区突破，守到倒计时结束。",
      "Hold the line until the sector clock expires.",
    ],
  },
  escort: {
    title: "航标护送 / ESCORT",
    seconds: 210,
    goal: 1,
    copy: [
      "靠近航标，以人数优势护送至北端。",
      "Outnumber rivals at the drone. Push it north.",
    ],
    briefing: "进入光圈 · 护送航标北上 / OUTNUMBER RIVALS · PUSH NORTH",
  },
  salvage: {
    title: "黑匣回收 / SALVAGE",
    seconds: 300,
    goal: 18,
    copy: [
      "收集黑匣，带回蓝色回收站。",
      "Pick up cases and bank them at a blue station.",
    ],
    briefing: "徒步收集黑匣 · 带回蓝色回收站 / COLLECT ON FOOT · BANK AT BLUE",
  },
  signal: {
    title: "信标夺运 / SIGNAL RUN",
    seconds: 360,
    goal: 3,
    copy: [
      "徒步接近信标，运回己方接收区。先送达 3 次。",
      "Collect on foot. Bring it home three times to win.",
    ],
    briefing: "徒步拾取信标 · 运回蓝色接收区 / BRING THE BEACON HOME",
  },
  skirmish: {
    title: "团队交锋 / SKIRMISH",
    seconds: 300,
    goal: 36,
    copy: [
      "快速重部署。全队先取得 36 次击倒获胜。",
      "Fast respawns. First team to 36 wins.",
    ],
    briefing: "全队率先取得 36 次击倒 / FIRST TEAM TO 36",
  },
  challenge: {
    title: "限时挑战 / TIME TRIAL",
    seconds: 60,
    range: true,
    copy: [
      "60 秒移动靶。一击倒靶，连续命中加分。",
      "60 s · One hit per target. Chain hits for a bonus.",
    ],
    briefing: "连中加分 · 脱靶断连 / CHAIN HITS · MISSES BREAK THE STREAK",
  },
  training: {
    title: "自由靶场 / FREE RANGE",
    seconds: 0,
    range: true,
    copy: [
      "不限时间，靶标自动复位。可自由探索或驾驶。",
      "Resetting targets, free roaming and driving.",
    ],
    briefing: "右键瞄准 · 1–5 装备 · 6 反装甲 / RMB TO AIM · 6 ANTI-ARMOR",
  },
};
export const isRange = (mode) => !!MODES[mode].range;
export const teamKey = (team) => (team === 1 ? "blue" : "red");
export const home = (team) => ({ x: 0, z: 46 * team });
export const FRONT_BONUS = 90;
export const HOLD_SECONDS = 12;
export const LAST_PUSH = 60;
export const LINES = 3;
export const UPLINK_TIME = 1.5;
export const HOME_RADIUS = 5;
export const PICKUP_RADIUS = 2.3;

export function scoreLimit(mode, size) {
  if (size > 6) {
    if (mode === "broadside") return size === 32 ? 6 : 5;
    if (mode === "skirmish") return size === 32 ? 144 : 88;
    if (mode === "escort") return 2;
    if (mode === "salvage") return size === 32 ? 84 : 48;
  }
  return MODES[mode].goal;
}
export function newRound(mode, attack = 1, teamSize = 6, map) {
  const large = teamSize > 6;
  const bank =
    mode === "conquest"
      ? large
        ? teamSize === 32
          ? 620
          : 400
        : START_TICKETS
      : 0;
  const extended = {
    broadside: 420,
    conquest: 720,
    skirmish: 420,
    breakthrough: 180,
    escort: 360,
    salvage: 360,
  };
  return {
    mode,
    attack,
    teamSize,
    bank,
    goal: scoreLimit(mode, teamSize),
    stage: 0,
    blackout: null,
    broadside: mode === "broadside" ? newBroadside(teamSize) : null,
    splits:
      mode === "challenge"
        ? Array.from({ length: MODES.challenge.seconds / 10 }, () => ({
            targets: 0,
            score: 0,
          }))
        : null,
    axis: 0,
    front:
      large && mode === "breakthrough"
        ? { held: 0, hold: 0, lastAdvance: -99, extra: 0 }
        : null,
    remaining: (large && extended[mode]) || MODES[mode].seconds,
    overtime: false,
    grace: 0,
    tickets: { blue: bank, red: bank },
    signal: mode === "signal" ? newSignal(0) : null,
    escort: mode === "escort" ? newEscort(teamSize, map) : null,
    salvage: mode === "salvage" ? newSalvage(teamSize) : null,
    field: newField(),
    radio: isRange(mode) ? null : newRadio(),
    combat: combatLog(),
    order: null,
    intel: { blue: null, red: null },
    stats: {
      score: 0,
      kills: 0,
      deaths: 0,
      shots: 0,
      hits: 0,
      headshots: 0,
      captures: 0,
      deliveries: 0,
      escorted: 0,
      relays: 0,
      deployments: 0,
      requests: 0,
      serviced: 0,
      healed: 0,
      repaired: 0,
      support: 0,
      airlifts: 0,
      spotAssists: 0,
      spots: 0,
      suppressions: 0,
      hacks: 0,
      interrupts: 0,
      clears: 0,
      cuts: 0,
      pickups: 0,
      links: 0,
      intercepts: 0,
      salvoHits: 0,
      throughKills: 0,
      streak: 0,
      bestStreak: 0,
      bestChain: 0,
      longest: 0,
      assists: 0,
      revives: 0,
      vehicles: 0,
      disruptions: 0,
      vehicleHits: 0,
      armorHits: 0,
      crewKills: 0,
      crewHits: 0,
      objectiveTime: 0,
    },
  };
}
export function setupPoints(g, points) {
  const [allied, enemy] = points.length > 3 ? ["AB", "FG"] : ["A", "C"];
  for (const q of points) {
    const owner =
      g.mode === "breakthrough"
        ? -g.attack
        : g.mode !== "conquest"
          ? 0
          : allied.includes(q.id)
            ? 1
            : enemy.includes(q.id)
              ? -1
              : 0;
    Object.assign(q, {
      owner,
      progress: owner,
      panel: null,
      contested: false,
      pressure: 0,
      blue: 0,
      red: 0,
    });
  }
}
export function activePoint(g, q) {
  return (
    g.mode === "conquest" ||
    (g.mode === "breakthrough" &&
      (g.front ? q.band === g.stage : q === g.world.points[g.stage]))
  );
}

export function casualty(g, team) {
  const key = teamKey(team);
  if (g.mode === "conquest") g.tickets[key] = Math.max(0, g.tickets[key] - 1);
  if (g.mode === "skirmish") g.tickets[teamKey(-team)]++;
}

// Only a completed field recovery saves the replacement. An offered
// revive, a cancelled hold or a normal deployment never returns a ticket.
export function saveTicket(g, team) {
  if (g.mode !== "conquest") return;
  const key = teamKey(team);
  g.tickets[key] = Math.min(g.bank, g.tickets[key] + 1);
}

export function scorePlate(stats, head, time, splits) {
  stats.streak++;
  stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
  stats.kills++;
  if (head) stats.headshots++;
  const earned = 100 + (head ? 50 : 0) + Math.min(10, stats.streak - 1) * 10;
  stats.score += earned;
  if (splits) {
    const bin =
      splits[Math.min(splits.length - 1, Math.floor((time + 1e-6) / 10))];
    bin.targets++;
    bin.score += earned;
  }
  return earned;
}

export function countZone(g, q) {
  const radius = q.radius ?? 8;
  let blue = 0,
    red = 0;
  for (const b of g.bots)
    if (b.alive && distance(b, q) < radius) {
      if (b.team === 1) blue++;
      else red++;
    }
  const present =
    !g.player.dead &&
    g.player.y < 3 &&
    !g.player.para &&
    (!g.player.ride?.chassis?.air || g.player.ride.altitude < 0.3) &&
    distance(g.player, q) < radius;
  if (present) blue++;
  q.blue = blue;
  q.red = red;
  return present;
}

// Close operations: attackers need local superiority. A tie stalls progress;
// defenders can push it back, but never undo a completed sector.
function frontStep(g, dt) {
  const q = g.world.points[g.stage],
    present = countZone(g, q);
  if (present) g.stats.objectiveTime += dt;
  const advancing = g.attack === 1 ? q.blue : q.red;
  const holding = g.attack === 1 ? q.red : q.blue;
  const advantage = advancing - holding;
  q.contested = !!(advancing && holding);
  // A defending majority can undo the same push in the same time.
  // Even a full squad leaves nearly eight seconds to counter a rush.
  if (advantage !== 0) {
    const strength = Math.min(1.4, 1 + 0.1 * (Math.abs(advantage) - 1));
    q.pressure = clamp(
      q.pressure + (dt * Math.sign(advantage) * strength) / 11,
      0,
      1,
    );
  }
  q.progress = g.attack * (q.pressure * 2 - 1);
  if (q.pressure >= 1) {
    q.owner = g.attack;
    q.contested = false;
    g.stage++;
    if (present && g.attack === 1) {
      g.stats.captures++;
      g.stats.score += 250;
    }
    if (g.stage === g.world.points.length)
      return { winner: g.attack, reason: "全线突破 / ALL SECTORS TAKEN" };
    g.remaining = (g.overtime ? 0 : g.remaining) + FRONT_BONUS;
    g.grace = 0;
    g.overtime = false;
    return { type: "advance", point: q };
  }
  if (!g.overtime && g.remaining > 0) return null;
  // A live push can finish after zero. Four seconds to re-enter before the
  // last push collapses. There is no overtime for a deserted sector.
  if (!g.overtime && advancing) {
    g.overtime = true;
    g.remaining = LAST_PUSH;
    g.grace = 4;
    return { type: "overtime" };
  }
  g.grace = Math.min(g.remaining, advancing ? 4 : Math.max(0, g.grace - dt));
  if (g.grace <= 0)
    return {
      winner: -g.attack,
      reason: q.id + " 区守住了 / SECTOR " + q.id + " HELD",
    };
  return null;
}

// On a full map a single straggler should not freeze an entire district.
// Control moves by the *difference* in presence; stacking a crowd has a cap.
function pushZone(q, dt, attacker = 0) {
  const lead = q.blue - q.red;
  q.contested = !!(q.blue && q.red);
  if (!lead) return null;
  const side = Math.sign(lead);
  const rate = Math.min(1.65, 1 + (Math.abs(lead) - 1) * 0.22);
  const seconds = !attacker ? 9 : side === attacker ? 7.5 : 9.5;
  const old = q.owner;
  q.progress = clamp(
    q.progress + (side * dt * rate * (q.contested ? 0.72 : 1)) / seconds,
    -1,
    1,
  );
  if (side * q.progress >= 1 - 1e-7) q.progress = q.owner = side;
  else if (old === -side && q.progress * side >= 0) q.owner = 0;
  return old !== q.owner ? q.owner : null;
}

// A line is a band across all three islands. Taking one flag leaves it
// reversible until the attacking side has owned two for an unbroken hold.
// Only objective state changes here. Not even a completed line moves a unit.
function lineStep(g, dt) {
  const f = g.front,
    attack = g.attack;
  const previous = f.held;
  let held = 0,
    pushing = false,
    report = null;
  for (const q of g.world.points) {
    if (q.band !== g.stage) continue;
    const present = countZone(g, q);
    if (present) g.stats.objectiveTime += dt;
    const changed = pushZone(q, dt, attack);
    q.pressure = (1 + q.progress * attack) / 2;
    if (q.owner === attack) held++;
    else if (attack === 1 ? q.blue : q.red) pushing = true;
    if (changed) {
      if (changed === 1 && present) {
        g.stats.captures++;
        g.stats.score += 250;
      }
      if (present || !report)
        report = { type: "capture", point: q, team: changed, present };
    }
  }
  f.held = held;
  f.hold = held >= 2 && previous >= 2 ? f.hold + dt : 0;
  if (f.hold >= HOLD_SECONDS - 1e-7) {
    for (const q of g.world.points) {
      if (q.band !== g.stage) continue;
      q.contested = false;
      q.blue = q.red = 0;
    }
    g.stage++;
    f.lastAdvance = g.time;
    f.hold = f.held = f.extra = 0;
    g.grace = 0;
    g.overtime = false;
    if (g.stage === LINES)
      return { winner: attack, reason: "三线突破 / ALL LINES TAKEN" };
    g.remaining += FRONT_BONUS;
    return { type: "advance" };
  }
  if (g.remaining > 0) return report;
  // Owning just one quiet flag is not a push. Overtime needs a second
  // point in play or a running hold. Bound it even on a permanent tie.
  if (!g.overtime && (pushing || held >= 2)) {
    g.overtime = true;
    g.grace = 4;
    f.extra = LAST_PUSH;
    return { type: "overtime" };
  }
  f.extra = Math.max(0, f.extra - dt);
  g.grace = Math.min(
    f.extra,
    pushing || held >= 2 ? 4 : Math.max(0, g.grace - dt),
  );
  if (!g.grace) return { winner: -attack, reason: "防线守住了 / LINE HELD" };
  return report;
}

function newSignal(delay) {
  return { x: 0, z: 0, carrier: null, side: 0, delay, resetIn: 0, uplink: 0 };
}
export function carries(g, unit) {
  return (
    g.signal?.carrier === unit ||
    !!(g.salvage && unit?.haul > 0) ||
    !!carriedLink(g, unit)
  );
}
export function dropSignal(g, unit) {
  if (!g.signal || g.signal.carrier !== unit) return false;
  // Clamp the drop to the navigation grid. Newly dropped cases are locked
  // briefly so the drop is visible before a second player picks it up.
  const edge = g.teamSize > 6 ? 298 : 78;
  Object.assign(g.signal, newSignal(0.65), {
    x: clamp(unit.x, -edge, edge),
    z: clamp(unit.z, -edge, edge),
    resetIn: 18,
  });
  return true;
}
function signalStep(g, dt, reachable) {
  const s = g.signal;
  if (s.delay > 0) {
    s.delay = Math.max(0, s.delay - dt);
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
    if (Math.hypot(s.x, s.z - 46 * s.side) < HOME_RADIUS) s.uplink += dt;
    else s.uplink = 0;
    if (s.uplink >= UPLINK_TIME) {
      const team = s.side;
      g.tickets[teamKey(team)]++;
      if (unit === g.player) {
        g.stats.deliveries++;
        g.stats.score += 450;
      } else if (
        team === 1 &&
        !g.player.dead &&
        distance(g.player, unit) < 14
      ) {
        g.stats.assists++;
        g.stats.score += 120;
      }
      Object.assign(s, newSignal(5));
      return { type: "delivery", team };
    }
    return null;
  }
  if (s.resetIn > 0) {
    s.resetIn -= dt;
    if (s.resetIn <= 0) {
      Object.assign(s, newSignal(0));
      return { type: "return" };
    }
  }
  let nearest = null,
    min = PICKUP_RADIUS;
  for (let i = -1; i < g.bots.length; i++) {
    const unit = i < 0 ? g.player : g.bots[i];
    if (i < 0 ? unit.dead || unit.vehicle : !unit.alive) continue;
    const d = (unit.x - s.x) ** 2 + (unit.z - s.z) ** 2;
    if (d < min * min && (!reachable || reachable(unit, s))) {
      nearest = unit;
      min = Math.sqrt(d);
    }
  }
  if (!nearest) return null;
  s.carrier = nearest;
  s.side = nearest === g.player ? 1 : nearest.team;
  s.resetIn = 0;
  if (nearest === g.player) g.stats.pickups++;
  return { type: "pickup", team: s.side };
}

function race(g, dt, reachable) {
  const event = g.signal ? signalStep(g, dt, reachable) : null;
  const { blue, red } = g.tickets;
  const leader = Math.sign(blue - red);
  if (leader && Math.max(blue, red) >= g.goal)
    return {
      winner: leader,
      reason: g.signal
        ? "三次传输完成 / THREE UPLINKS"
        : "达到目标分数 / SCORE LIMIT",
    };
  if (g.overtime && leader && (!g.signal || event?.type === "delivery"))
    return { winner: leader, reason: "加时决胜 / OVERTIME FINISH" };
  if (g.remaining <= 0) {
    // A courier one delivery behind gets a final run. Ties are sudden death.
    if (
      !g.overtime &&
      (!leader || (g.signal?.side === -leader && Math.abs(blue - red) === 1))
    ) {
      g.overtime = true;
      g.remaining = 45;
      return { type: "overtime" };
    }
    return { winner: leader, reason: "时间结束 / TIME LIMIT" };
  }
  return event;
}

export function tickRound(g, dt, reachable) {
  if (g.mode === "training") return null;
  g.remaining = Math.max(0, g.remaining - dt);
  if (g.mode === "challenge")
    return g.remaining <= 0
      ? { winner: 0, reason: "60 秒移动靶 / 60-SECOND TRIAL" }
      : null;
  if (g.blackout)
    return blackoutStep(g, dt, reachable, countZone, FRONT_BONUS, LINES);
  if (g.mode === "breakthrough")
    return g.front ? lineStep(g, dt) : frontStep(g, dt);
  if (g.escort) return escortStep(g, dt);
  if (g.broadside) return broadsideStep(g, dt, reachable);
  if (g.salvage) return salvageStep(g, dt, reachable);
  if (g.mode !== "conquest") return race(g, dt, reachable);
  let blue = 0,
    red = 0,
    report = null;
  for (const q of g.world.points) {
    const present = countZone(g, q);
    if (present) g.stats.objectiveTime += dt;
    const changed =
      g.teamSize > 6 ? pushZone(q, dt) : updateCapture(q, q.blue, q.red, dt);
    if (changed) {
      if (changed === 1 && present) {
        g.stats.captures++;
        g.stats.score += 250;
      }
      report = { type: "capture", point: q, team: changed, present };
    }
    if (q.owner === 1) blue++;
    else if (q.owner === -1) red++;
  }
  const drain = ticketDrain(blue, red);
  for (const key of ["blue", "red"])
    g.tickets[key] = Math.max(0, g.tickets[key] - drain[key] * dt * 0.6);
  if (!g.remaining || !g.tickets.blue || !g.tickets.red) {
    const diff = g.tickets.blue - g.tickets.red;
    return {
      winner: Math.abs(diff) < 0.01 ? 0 : Math.sign(diff),
      reason: !g.remaining
        ? "作战时间结束 / TIME LIMIT REACHED"
        : "增援耗尽 / TICKETS EXHAUSTED",
    };
  }
  return report;
}

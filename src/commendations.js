// Gameplay scores are credited once here. The short combo and the life
// streak measure different things; no UI timer or audio callback changes XP.
import { distance } from "./core.js?rev=20261226-r1";

export const CHAIN_SECONDS = 4;
// Routes and objective radii use ground distance. A hit from the air or
// against a climbing aircraft needs the slant range from the shot, not
// the distance between the two shadows (possibly even zero).
export function strikeRange(origin, point) {
  const rise = origin.y == null || point.y == null ? 0 : point.y - origin.y;
  return Math.round(Math.hypot(point.x - origin.x, rise, point.z - origin.z));
}
export function combatLog() {
  return {
    last: -99,
    chain: 0,
    sum: 0,
    stamps: [],
    lastWeapon: null,
    switched: false,
    rival: null,
    action: null,
    actionUntil: -1,
  };
}

export function endLife(g, source) {
  const book = g.combat;
  book.rival =
    source?.team === -1 && Number.isInteger(source.id) ? source.id : null;
  book.last = -99;
  book.chain = book.sum = 0;
  book.stamps.length = 0;
  book.action = null;
  book.actionUntil = -1;
  g.stats.streak = 0;
}

function locationAward(g, u) {
  if (g.salvage && u.haul) return "截获 / INTERCEPT";
  if (g.signal?.carrier === u) return "拦截 / INTERCEPT";
  if (g.broadside) {
    for (const q of g.broadside.lanes) {
      if (q.carrier === u) return "夺回火控 / INTERDICT";
      if (q.phase === "link" && distance(q, u) < 12)
        return q.side === 1 ? "守护天线 / PROTECT" : "破阵 / BREACH";
    }
  }
  const points = g.escort?.lanes ?? g.world.points;
  for (const q of points) {
    if (
      g.escort
        ? q.locked
        : g.front
          ? q.band !== g.stage
          : g.mode === "breakthrough"
            ? q !== points[g.stage]
            : g.mode !== "conquest"
    )
      continue;
    if (distance(q, u) > (q.radius ?? 8)) continue;
    return q.owner === 1 ? "防守 / DEFENSE" : "突破 / PUSH";
  }
  return "";
}

function style(g, unit, weapon, revenge, d) {
  const { player: p, combat: book } = g;
  if (revenge) return "复仇 / PAYBACK";
  if (weapon.startsWith("击回")) return "反制 / COUNTER";
  if (weapon.startsWith("近战")) return "近战 / MELEE";
  if (!p.ride && !p.dead) {
    if (p.slide) return "滑铲 / SLIDE";
    if (book.action && book.actionUntil >= g.time) return book.action;
    if (p.health <= 20) return "绝境 / CLUTCH";
  }
  if (book.switched) return "切换 / SWAP";
  if (weapon === "S-82" && d >= 100) return "百米狙击 / LONGSHOT";
  const where = locationAward(g, unit);
  return where || (d >= 60 && !p.ride ? "远距 / DISTANCE" : "");
}

export function elimination(
  g,
  unit,
  weapon,
  head,
  shotFrom = null,
  impact = unit,
  through = false,
) {
  const book = g.combat,
    s = g.stats;
  const points = head ? 150 : 100;
  if (g.time - book.last > CHAIN_SECONDS || g.player.dead) {
    book.chain = book.sum = 0;
    book.stamps.length = 0;
    book.switched = false;
  }
  book.switched ||= book.chain > 0 && weapon !== book.lastWeapon;
  book.chain++;
  book.sum += points;
  book.stamps.push(head ? "precision" : "unit");
  if (book.stamps.length > 5) book.stamps.shift();
  book.lastWeapon = weapon;
  book.last = g.player.dead ? -99 : g.time;
  const revenge = book.rival === unit.id;
  if (revenge) book.rival = null;
  const metres = strikeRange(shotFrom ?? g.player, impact);
  s.kills++;
  if (through) s.throughKills++;
  if (!g.player.dead) s.streak++;
  if (head) s.headshots++;
  s.score += points;
  s.bestStreak = Math.max(s.streak, s.bestStreak);
  s.bestChain = Math.max(s.bestChain, book.chain);
  s.longest = Math.max(s.longest, metres);
  const chain = book.chain;
  return {
    kind: head ? "precision" : "unit",
    title:
      chain >= 5
        ? "连杀 ×" + chain + " / MULTI"
        : chain === 4
          ? "四杀 / QUAD"
          : chain === 3
            ? "三杀 / TRIPLE"
            : chain === 2
              ? "双杀 / DOUBLE"
              : head
                ? "精准击杀 / HEADSHOT"
                : "击杀 / ELIMINATION",
    note: through ? "穿透 / THROUGH" : style(g, unit, weapon, revenge, metres),
    distance: metres,
    weapon,
    stamps: book.stamps.slice(),
    total: book.sum,
    chain,
    points,
    victim: unit.name,
  };
}

// Assist credit is exclusive. Marking a unit that was also hit by the
// player does not pay twice. AI crew retain their own counters.
export function alliedCredit(g, unit, source) {
  const s = g.stats;
  if (unit.team !== -1) return null;
  if (source?.crew) {
    s.crewKills++;
    s.score += 60;
    return { title: "副驾击倒 / CREW", points: 60 };
  }
  if (g.time - unit.playerHit < 8) {
    s.assists++;
    s.score += 40;
    return { title: "协助击杀 / ASSIST", points: 40 };
  }
  if (unit.tagUntil > g.time && source?.team === 1) {
    s.spotAssists++;
    s.assists++;
    s.score += 30;
    s.support += 30;
    return { title: "侦察助攻 / SPOT ASSIST", points: 30 };
  }
  if (unit.pinnedUntil > g.time && source?.team === 1) {
    s.suppressions++;
    s.assists++;
    s.score += 20;
    s.support += 20;
    return { title: "压制助攻 / SUPPRESSION", points: 20 };
  }
  return null;
}

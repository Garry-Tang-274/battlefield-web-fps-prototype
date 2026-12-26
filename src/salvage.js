// Recover a cache on foot, then carry it back. Loose cargo is neutral:
// a risky extra pickup may hand the entire stack to the other team.
import { distance, surfaceHeight } from "./core.js?rev=20261226-r2";
import { STRIP, flooded } from "./theatre.js?rev=20261226-r2";
import { laneName, laneCode } from "./escort.js?rev=20261226-r2";

export const PACK_LIMIT = 4;
export const BANK_TIME = 1.25;
const PICKUP = 2.55;
const EXPIRE = 26;
const BONUS_INTERVAL = 22;

function cache(store, at, count, time) {
  // Bound the lifetime and number of visible boxes even in a dense match.
  const items = store.items;
  if (items.length === store.capacity) items.shift();
  const x = at.x,
    z = at.z;
  items.push({
    id: ++store.serial,
    x,
    z,
    y: surfaceHeight(x, z),
    count,
    unlock: time + 0.32,
    expires: time + EXPIRE,
  });
}

export function newSalvage(size) {
  const full = size > 6;
  const store = {
    lanes: [],
    items: [],
    depots: [],
    serial: 0,
    nextCheck: 0,
    capacity: 2 * size + 6,
  };
  for (const lane of full ? [-1, 0, 1] : [0]) {
    const x = STRIP * lane;
    const point = { x, z: 0, lane, id: "WME"[lane + 1], next: BONUS_INTERVAL };
    store.lanes.push(point);
    cache(store, point, 1, 0);
    for (const team of [1, -1]) {
      store.depots.push({
        x,
        z: team * (lane ? 45 : 38),
        lane,
        team,
        radius: 5.6,
        id: point.id,
        name: laneName[lane + 1] + "回收站",
        en: laneCode[lane + 1] + " BANK",
      });
    }
  }
  return store;
}

export function dropCargo(g, u, credited) {
  const amount = (u.haul || 0) + Number(credited);
  u.haul = u.transfer = 0;
  if (
    !amount ||
    Math.max(Math.abs(u.x), Math.abs(u.z)) > g.world.limit - 1 ||
    flooded(u.x, u.z)
  )
    return;
  cache(g.salvage, u, amount, g.time);
}

export function nearestBank(g, u) {
  const team = u === g.player ? 1 : u.team;
  let best,
    cost = Infinity;
  for (const dest of g.salvage.depots) {
    if (dest.team !== team) continue;
    const d = distance(u, dest);
    if (d < cost) {
      best = dest;
      cost = d;
    }
  }
  return best;
}

// A courier concentrates on delivery. Distribute the other jobs locally;
// an out-of-the-way box should not attract both armies across the strait.
export function salvageGoal(g, b) {
  if (b.haul > 0) return { ...nearestBank(g, b), stop: 2.4 };
  const strip = g.salvage.lanes[g.teamSize > 6 ? b.lane + 1 : 0];
  const role = b.slot ?? b.role % 4;
  const flank = (b.id + (b.squad ?? 0)) % 2 ? 1 : -1;
  const wing = (b.squad ?? 0) % 3;
  const t = g.time;
  let prize = null,
    best = role === 3 ? 13 : 59;
  for (const box of g.salvage.items) {
    if (Math.abs(box.x - strip.x) > 94) continue;
    const d = distance(b, box);
    if (d > 64) continue;
    let cost = d - 3 * (box.count - 1);
    for (const other of g.bots) {
      if (
        other !== b &&
        other.alive &&
        other.team === b.team &&
        !other.haul &&
        other.dest?.cache === box.id
      )
        cost += 31;
    }
    if (cost < best) {
      prize = box;
      best = cost;
    }
  }
  if (prize) return { x: prize.x, z: prize.z, stop: 1.15, cache: prize.id };
  const friend = g.bots.find(
    (u) => u.alive && u.team === b.team && u.haul > 0 && distance(b, u) < 29,
  );
  if (role === 1 && friend) {
    return { x: friend.x + 5 * flank, z: friend.z - 4 * b.team, stop: 2 };
  }
  // Outriders pass behind the collection area. Guard one side of a bank,
  // leaving the other side and the forward runners free to keep moving.
  const leg = Math.floor((t + b.id * 0.65) / 10);
  return {
    x: strip.x + flank * (6 + wing * 5 + 5 * Math.sin(leg + b.id)),
    z: b.team * (role === 3 ? 23 : [-15, -3, 8][(leg + role) % 3] + wing * 3),
    stop: 1.7,
  };
}

export function salvageTarget(g) {
  const p = g.player;
  if (p.haul > 0) return nearestBank(g, p);
  let closest = null,
    cost = Infinity;
  for (const item of g.salvage.items) {
    const d = distance(p, item);
    if (d < cost) {
      closest = item;
      cost = d;
    }
  }
  if (closest && cost < 85) return closest;
  return g.salvage.lanes[g.teamSize > 6 ? g.axis + 1 : 0];
}

function collect(g, reachable) {
  const store = g.salvage;
  let grabbed = 0;
  for (let i = store.items.length - 1; i >= 0; i--) {
    const item = store.items[i];
    if (g.time >= item.expires) {
      store.items.splice(i, 1);
      continue;
    }
    if (g.time < item.unlock) continue;
    let recipient = null,
      reach = PICKUP;
    for (let j = -1; j < g.bots.length; j++) {
      const u = j < 0 ? g.player : g.bots[j];
      if (j < 0 ? u.dead || u.vehicle || u.para || !u.grounded : !u.alive)
        continue;
      if (
        u.haul >= PACK_LIMIT ||
        Math.abs(u.x - item.x) > reach ||
        Math.abs(u.y - item.y) > 1.35
      )
        continue;
      const d = distance(u, item);
      if (d >= reach || (reachable && !reachable(u, item))) continue;
      recipient = u;
      reach = d;
    }
    if (!recipient) continue;
    const amount = Math.min(PACK_LIMIT - (recipient.haul || 0), item.count);
    recipient.haul = (recipient.haul || 0) + amount;
    if (recipient === g.player) {
      g.stats.pickups += amount;
      grabbed += amount;
    } else {
      recipient.coverTime = 0;
      recipient.navTime = 0;
    }
    item.count -= amount;
    if (item.count === 0) store.items.splice(i, 1);
  }
  for (const post of store.lanes) {
    if (g.time < post.next) continue;
    post.next = g.time + BONUS_INTERVAL;
    if (!store.items.some((c) => distance(c, post) < 8))
      cache(store, post, 1, g.time);
  }
  return grabbed;
}

export function salvageStep(g, dt, reachable) {
  const store = g.salvage;
  let report = null;
  if (g.time >= store.nextCheck) {
    store.nextCheck = g.time + 0.075;
    const count = collect(g, reachable);
    if (count) report = { type: "collect", count };
  }
  for (let i = -1; i < g.bots.length; i++) {
    const u = i < 0 ? g.player : g.bots[i];
    if (!(u.haul > 0) || (i < 0 ? u.dead : !u.alive)) continue;
    const bank = nearestBank(g, u);
    // A bank is the whole painted circle, not a point to aim at. Cover or
    // a parked vehicle in its centre must not lock everyone out of it.
    if (
      (i < 0 && (u.vehicle || u.para || !u.grounded)) ||
      Math.abs(u.y) > 1.35 ||
      distance(u, bank) >= bank.radius
    ) {
      u.transfer = 0;
      continue;
    }
    u.transfer = (u.transfer || 0) + dt;
    if (u.transfer < BANK_TIME - 1e-7) continue;
    const count = u.haul;
    const key = bank.team === 1 ? "blue" : "red";
    g.tickets[key] += count;
    if (i < 0) {
      g.stats.deliveries += count;
      g.stats.score += 150 * count;
      report = { type: "deposit", count };
    } else {
      u.banked = (u.banked || 0) + count;
      u.navTime = 0;
    }
    u.haul = u.transfer = 0;
  }
  const { blue, red } = g.tickets;
  const leader = Math.sign(blue - red);
  if (leader && (Math.max(blue, red) >= g.goal || g.overtime))
    return {
      ...report,
      winner: leader,
      reason: "黑匣回收完成 / CARGO SECURED",
    };
  if (g.remaining <= 0) {
    if (!g.overtime && !leader) {
      g.overtime = true;
      g.remaining = 45;
      return { type: "overtime" };
    }
    return { winner: leader, reason: "回收时间结束 / RECOVERY CLOSED" };
  }
  return report;
}

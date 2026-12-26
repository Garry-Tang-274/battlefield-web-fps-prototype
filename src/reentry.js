import { linePoint } from "./squads.js?rev=20261226-r3";
import { CLEAR_SECONDS } from "./blackout.js?rev=20261226-r3";

// Only what actually reached this player. Keep damage after armor/health
// clamping and freeze the bearing on impact: this is NOT a live killer cam.
const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
export const LOOKBACK = 6;
export function recordLoss(g, damage, source, weapon, origin, head) {
  const p = g.player;
  const past = (p.incoming ??= []);
  while (past.length && g.time - past[0].time > LOOKBACK) past.shift();
  const self = source === p;
  const name = self
    ? "自身 / SELF"
    : source?.name || source?.chassis?.code || "环境 / ENV";
  const dx = origin?.x - p.x,
    dz = origin?.z - p.z;
  const metres = Math.hypot(dx, dz);
  const arc =
    Number.isFinite(metres) && metres >= 1
      ? (Math.round((Math.atan2(dx, -dz) * 4) / Math.PI) + 8) % 8
      : null;
  past.push({
    name,
    weapon,
    head,
    time: g.time,
    damage,
    arc,
    distance: arc === null ? null : Math.round(metres),
    bearing: arc === null ? null : compass[arc],
  });
}

export function lastExchange(p) {
  const loss = p.incoming.at(-1);
  let hits = 0,
    lost = 0,
    other = 0;
  for (const h of p.incoming) {
    if (h.name === loss.name && h.weapon === loss.weapon) {
      hits++;
      lost += h.damage;
    } else other += h.damage;
  }
  return { ...loss, hits, lost: Math.round(lost), other: Math.round(other) };
}

// A shortcut to a visible objective, not another spawn type. The post
// still goes through the same live checks when the player redeploys.
export function reliefLane(g, counts) {
  if (!g.front && !g.escort) return null;
  const attack = g.attack === 1;
  let best = null;
  for (let i = 0; i < 3; i++) {
    const lane = i - 1;
    const q = g.escort ? g.escort.lanes[i] : linePoint(g, lane);
    if (!q || q.locked || (g.blackout && q.panel?.state === "off")) continue;
    let score = -counts[i],
      label;
    if (g.blackout) {
      if (q.panel.state === "armed") {
        // Don't ask for a defuse that cannot even fit in the countdown.
        if (!attack && q.panel.left <= g.player.respawn + CLEAR_SECONDS)
          continue;
        score += 60;
        label = attack ? "掩护终端 / COVER" : "排除入侵 / RESTORE";
      } else {
        score += Math.min(6, Math.abs(q.panel.work) * 3);
        label = attack ? "入侵终端 / HACK" : "保卫终端 / DEFEND";
      }
    } else if (g.escort) {
      if (q.owner < 0) {
        score += 18;
        label = "截停航标 / STOP";
      } else label = "护送航标 / ESCORT";
    } else if (q.owner < 0 || q.contested) {
      score += q.contested ? 24 : 14;
      label = attack ? "争夺据点 / PUSH" : "回防据点 / DEFEND";
    } else label = "守住据点 / HOLD";
    if (!best || score > best.score)
      best = { score, value: "lane:" + lane, label: q.id + " · " + label };
  }
  return best;
}

// Lay out in screen pixels. Walk out from the real post in short steps,
// preserving the nearest readable spot for each label. A leader line
// connects a displaced button to its real anchor. Earlier labels stay put.
export function spreadPosts(anchors, marks, size) {
  const placed = [];
  const fits = (x, y) =>
    x >= 26 &&
    y >= 20 &&
    x <= size - 26 &&
    y <= size - 20 &&
    placed.every((p) => Math.abs(x - p.x) >= 56 || Math.abs(y - p.y) >= 38) &&
    marks.every((m) => Math.abs(x - m.x) >= 38 || Math.abs(y - m.y) >= 29);
  for (const at of anchors) {
    let found = null;
    for (let r = 0; !found && r < size; r += 8) {
      const n = r ? Math.ceil(r * 0.55) : 1;
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n;
        const x = at.x + r * Math.cos(a),
          y = at.y + r * Math.sin(a);
        if (fits(x, y)) {
          found = { x, y };
          break;
        }
      }
    }
    placed.push(found ?? at);
  }
  return placed;
}

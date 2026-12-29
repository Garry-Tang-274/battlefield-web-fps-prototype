import { linePoint } from "./squads.js?rev=20261229-r2";
import {
  approachRoute,
  chooseSpawn,
  flankPost,
  frontAnchor,
} from "./tactics.js?rev=20261229-r2";
import { clamp, distance, rng } from "./core.js?rev=20261229-r2";
import { chartSpan } from "./theatre.js?rev=20261229-r2";
import { CLEAR_SECONDS } from "./blackout.js?rev=20261229-r2";

const compass = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const sectors = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
const octant = (dx, dz) =>
  (Math.round((Math.atan2(dx, -dz) * 4) / Math.PI) + 8) % 8;
function approachLabel(q, post) {
  const { x, z } = q.panel ?? q;
  const dx = post.x - x,
    dz = post.z - z;
  const i = octant(dx, dz);
  return (
    sectors[i] +
    " " +
    compass[i] +
    " · " +
    Math.round(Math.hypot(dx, dz)) +
    " m"
  );
}

// The map pins, buttons and keyboard dropdown describe the same areas.
// Bearings and direct distances are relative to the objective, not the body.
export function closePosts(g) {
  const flank = flankPost(g);
  if (!flank) return [];
  const q = g.world.points[g.stage];
  return [
    { point: frontAnchor(g, 1), value: "base", label: "主路", en: "MAIN" },
    { point: flank, value: flank.value, label: "侧路", en: "FLANK" },
  ].map((p, i) => ({
    ...p,
    key: String(i + 1),
    title: p.label + " / " + p.en,
    detail: approachLabel(q, p.point),
  }));
}

// The preview and confirmation sample the same ground each life. Only the
// real return tests occupancy, enemy sightlines and moving vehicles.
export function approachSpawn(g, nav, point) {
  const roll = rng(3 * g.stats.deaths + g.stage);
  return chooseSpawn(g, nav, 1, 0, false, point?.flank ? point : null, roll);
}

export function previewRoute(g, nav, point) {
  const { mode, teamSize, stage, attack, stats, world } = g;
  const terrain = {
    mode,
    teamSize,
    stage,
    attack,
    stats,
    player: { dead: true },
    bots: [],
    world: { points: world.points, obstacles: world.colliders, fleet: [] },
  };
  const start = approachSpawn(terrain, nav, point);
  if (!start) return null;
  const q = world.points[stage];
  const path = approachRoute(nav, start, q);
  if (!path.length) return null;
  const points = [start, ...path];
  let metres = distance(path.at(-1), q.panel ?? q);
  for (let i = 1; i < points.length; i++)
    metres += distance(points[i - 1], points[i]);
  return { points, metres: Math.round(metres) };
}

// Keep north up and the same framing while comparing routes. Include the
// last hit and all selectable posts, even a distant field radio.
export function approachLens(points) {
  const limit = chartSpan(false);
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const width = (a) => Math.max(...a) - Math.min(...a);
  const span = Math.min(
    limit,
    Math.max(44, 0.68 * Math.max(width(xs), width(zs))),
  );
  const center = (a) =>
    clamp((Math.max(...a) + Math.min(...a)) / 2, span - limit, limit - span);
  return { x: center(xs), z: center(zs), span };
}

// Only what actually reached this player. Keep damage after armor/health
// clamping and freeze the bearing on impact: this is NOT a live killer cam.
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
  const arc = Number.isFinite(metres) && metres >= 1 ? octant(dx, dz) : null;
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

import { chartSpan } from "./theatre.js?rev=20261213-r6";
import { clamp, distance } from "./core.js?rev=20261213-r6";
import { activePoint, home, isRange, LINES } from "./modes.js?rev=20261213-r6";
import { aidEnabled, canRevive } from "./rescue.js?rev=20261213-r6";
import { laneOf, spawnFocus } from "./tactics.js?rev=20261213-r6";
import {
  canDirect,
  supportPost,
  laneObjective,
  commandPoint,
} from "./squads.js?rev=20261213-r6";
import { hasLanes, missionTarget } from "./match-ui.js?rev=20261213-r6";
import { playerBase, mobilePost } from "./transport.js?rev=20261213-r6";

const side = 224,
  center = side / 2,
  turn = 2 * Math.PI;
const ally = "#9be4ca",
  squad = "#c2ff89",
  enemy = "#ff967c",
  gold = "#f4cf8c",
  ink = "#071a20";
const tint = (team) => (team === 1 ? ally : team === -1 ? enemy : gold);

function disk(c, x, z, r) {
  c.beginPath();
  c.arc(x, z, r, 0, turn);
}
function pointer(c, x, z, yaw, tone) {
  c.save();
  c.translate(x, z);
  c.rotate(-yaw);
  c.fillStyle = tone;
  c.beginPath();
  c.moveTo(0, -6);
  c.lineTo(-4, 4);
  c.lineTo(0, 2);
  c.lineTo(4, 4);
  c.closePath();
  c.lineWidth = 2;
  c.strokeStyle = ink;
  c.stroke();
  c.fill();
  c.restore();
}

function bearing(c, g, view) {
  const p = g.player;
  c.save();
  c.translate(view.x(p.x), view.z(p.z));
  c.rotate(-p.yaw);
  const arc = Math.atan(
    Math.tan((g.camera.fov * Math.PI) / 360) * g.camera.aspect,
  );
  const range = view.overview ? 31 : 62;
  const beam = c.createRadialGradient(0, 0, 0, 0, 0, range);
  beam.addColorStop(0, "#fff1caba");
  beam.addColorStop(1, "#e6e5bb00");
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, range, -Math.PI * 0.5 - arc, -Math.PI * 0.5 + arc);
  c.closePath();
  c.fillStyle = beam;
  c.fill();
  c.restore();
}

function laneHeadings(c, g, { x }) {
  // Count people where they are, not where their squad is heading.
  const count = [0, 0, 0];
  for (const b of g.bots) {
    if (b.team === 1 && (b.alive || b.passenger)) count[laneOf(b) + 1]++;
  }
  if (!g.player.dead) count[laneOf(g.player) + 1]++;
  for (let col = 0; col < 3; col++) {
    const chosen = col === g.axis + 1;
    const px = x((col - 1) * 220);
    c.fillStyle = "#0c1f29dd";
    c.fillRect(px - 19, 13, 38, 8);
    if (chosen) {
      c.fillStyle = gold;
      c.fillRect(px - 19, 13, 26, 8);
    }
    c.fillStyle = chosen ? ink : "#e9ede4";
    c.font = 'bold 5px Arial,"Microsoft YaHei",sans-serif';
    c.fillText(["西 WEST", "中 MID", "东 EAST"][col], px - 6, 18.8);
    c.fillStyle = ally;
    c.fillText(String(count[col]), px + 13, 18.8);
    if (canDirect(g)) {
      const lane = col - 1;
      const selected = g.columns.relief?.lane === lane;
      const q = supportPost(g, lane);
      c.fillStyle = selected ? "#ffad66" : "#193338ed";
      c.fillRect(px - 19, 21, 38, 7.3);
      c.fillStyle = selected ? ink : "#ffc784";
      c.fillText(col + 1 + "　→　" + q.id, px, 26.6);
    }
  }
}

// All three islands contest the same line. Each column is a geographic lane,
// not a letter sequence: the two theatres swap some east and west flags.
function lines(c, g, { x, z }) {
  const rows = Array.from({ length: LINES }, () => []);
  for (const q of g.world.points) rows[q.band][laneOf(q) + 1] = q;
  c.save();
  for (const [i, row] of rows.entries()) {
    const live = i === g.stage;
    const color = live ? gold : i < g.stage ? tint(g.attack) : "#becdd1";
    c.beginPath();
    c.moveTo(11, z(row[0].z));
    for (const q of row) c.lineTo(x(q.x), z(q.z));
    c.lineTo(side - 11, z(row[2].z));
    c.setLineDash(live ? [] : [3, 2]);
    if (live) {
      c.strokeStyle = color + "30";
      c.lineWidth = 17;
      c.stroke();
    }
    c.lineWidth = live ? 1 : 0.6;
    c.strokeStyle = color + (live ? "dc" : "62");
    c.stroke();
    c.fillStyle = color;
    c.font = "bold 5.5px Arial";
    c.fillText("I".repeat(i + 1), 13, z(row[0].z) - 3);
  }
  for (let col = 0; col < 3; col++) {
    const chosen = col === g.axis + 1;
    for (const [i, row] of rows.entries()) {
      const q = row[col];
      const before = rows[i - 1]?.[col];
      const sx = before ? x(before.x) : x(q.x);
      const sz = before ? z(before.z) : z(q.z) + 39;
      const dx = x(q.x) - sx,
        dz = z(q.z) - sz;
      const len = Math.hypot(dx, dz);
      c.save();
      c.translate(sx, sz);
      c.rotate(Math.atan2(dx, -dz));
      const live = i === g.stage;
      c.strokeStyle = (chosen ? gold : tint(g.attack)) + (live ? "ec" : "68");
      c.lineWidth = chosen ? 1.3 : 0.8;
      c.setLineDash([3, 2]);
      c.beginPath();
      c.moveTo(0, -7);
      c.lineTo(0, -len + 8);
      c.stroke();
      if (live && len > 32) {
        c.setLineDash([]);
        c.translate(0, -len * 0.4);
        c.beginPath();
        for (const y of [0, 4]) {
          c.moveTo(-3, y + 2);
          c.lineTo(0, y - 1);
          c.lineTo(3, y + 2);
        }
        c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}

function routes(c, g, view) {
  const { x, z, overview } = view;
  const points = g.world.points,
    front = !g.front && g.mode === "breakthrough" && g.stage < points.length;
  if (overview && hasLanes(g.mode, g.teamSize)) laneHeadings(c, g, view);
  if (overview && g.front) lines(c, g, view);
  if (front) {
    c.save();
    c.setLineDash([3, 2]);
    c.lineWidth = 0.8;
    c.strokeStyle = "#fcdda4af";
    c.beginPath();
    for (const q of points) c.lineTo(x(q.x), z(q.z));
    c.stroke();
    c.restore();
  }
  for (const team of [1, -1]) {
    c.fillStyle = c.strokeStyle = tint(team);
    if (g.teamSize > 6) {
      const pos = z(playerBase(g).z * team);
      c.fillRect(x(0) - 5, pos - 1, 10, 2);
      c.fillRect(x(0) - 1, pos - 3, 2, 6);
    }
    const b = front
      ? spawnFocus(g, team)
      : g.signal
        ? home(team)
        : g.mode === "conquest" && g.teamSize <= 6
          ? { x: 0, z: 74 * team }
          : null;
    if (!b) continue;
    if (g.signal) {
      disk(c, x(b.x), z(b.z), overview ? 3 : 6.5);
      c.lineWidth = 1;
      c.stroke();
    }
    c.fillRect(x(b.x) - 4, z(b.z) - 1, 8, 2);
  }
}

function objectives(c, g, { x, z, overview, local, scale }) {
  const compact = overview ? 6.2 : 9.3;
  const focus = laneObjective(g);
  for (const point of g.world.points) {
    const px = x(point.x),
      pz = z(point.z);
    const active = activePoint(g, point);
    if (g.front && local && !active) continue;
    const radius = (point.radius ?? 8) * scale;
    if (
      px < -radius ||
      px > side + radius ||
      pz < -radius ||
      pz > side + radius
    )
      continue;
    const passed = g.front && point.band < g.stage;
    const chosen = point === focus;
    const color =
      g.front && !active
        ? passed
          ? tint(g.attack)
          : "#c8d3cf"
        : tint(point.owner);
    if (local && active) {
      disk(c, px, pz, radius);
      c.fillStyle = color + "2b";
      c.fill();
      c.strokeStyle = color + "b0";
      c.lineWidth = 1.2;
      c.stroke();
    }
    if (chosen) {
      disk(c, px, pz, compact + 2.4);
      c.strokeStyle = gold;
      c.lineWidth = 1;
      c.stroke();
    }
    c.strokeStyle = color;
    c.lineWidth = g.mode === "breakthrough" && active ? 1.6 : 1;
    c.globalAlpha = active ? 1 : 0.72;
    disk(c, px, pz, compact);
    c.fillStyle = "#071a20de";
    c.fill();
    c.stroke();
    c.fillStyle = c.strokeStyle;
    c.font = overview ? "bold 7px Arial" : "bold 9px Arial";
    c.fillText(point.id, px, pz + (overview ? 2.4 : 3));
    if (overview && (!g.front || active || laneOf(point) === 0)) {
      const label =
        g.front && !active
          ? passed
            ? "已突破 / TAKEN"
            : "未开放 / LOCKED"
          : point.name + " / " + point.en;
      c.font = '500 4.6px Arial,"Microsoft YaHei",sans-serif';
      const w = c.measureText(label).width + 4;
      // Keep the approach clear for moving squads and the player's arrow.
      const above = g.front
        ? active &&
          g.attack === 1 &&
          (point.band < LINES - 1 || laneOf(point) !== 0)
        : chosen && g.player.z > point.z;
      const top = pz + (above ? -15.7 : 8.5);
      c.fillStyle = "#06171be0";
      c.fillRect(px - w * 0.5, top, w, 7.2);
      c.fillStyle = chosen ? gold : "#eef4e9";
      c.fillText(label, px, top + 5.3);
    }
    c.globalAlpha = 1;
  }
}

function contacts(c, g, { x, z, overview }) {
  const aid = aidEnabled(g);
  for (const b of g.bots) {
    const px = x(b.x),
      pz = z(b.z);
    if (px < -5 || px > side + 5 || pz < -5 || pz > side + 5) continue;
    if (aid && canRevive(b)) {
      c.fillStyle = "#a7ffd3";
      c.font = overview ? "bold 7px Arial" : "bold 12px Arial";
      c.fillText("+", px, pz + (overview ? 2 : 3));
    }
    if (!b.alive || (b.team === -1 && g.time - b.lastFired > 2.2)) continue;
    const wing = b.team === 1 && g.teamSize > 6 && b.squad === 0;
    const relief =
      b.team === 1 && g.columns?.relief && b.squad === g.columns.relief.squad;
    c.fillStyle = wing ? squad : relief ? "#ffad66" : tint(b.team);
    disk(
      c,
      px,
      pz,
      wing || relief
        ? overview
          ? 1.8
          : 3.4
        : overview
          ? 1.2
          : b.team === 1
            ? 2
            : 2.8,
    );
    if (wing || relief) {
      c.strokeStyle = ink;
      c.lineWidth = 1;
      c.stroke();
    }
    c.fill();
  }
}

function vehicles(c, g, { x, z, overview }) {
  const post = !isRange(g.mode) && mobilePost(g);
  for (const j of g.world.fleet) {
    if (j.destroyed || j.enabled === false) continue;
    const px = x(j.x),
      pz = z(j.z);
    if (px < -12 || px > side + 12 || pz < -12 || pz > side + 12) continue;
    if (
      j.ai &&
      !j.dummy &&
      j.team === -1 &&
      distance(g.player, j) > 55 &&
      g.time - (j.lastFired ?? -10) > 3
    )
      continue;
    c.save();
    c.translate(px, pz);
    c.rotate(-j.yaw);
    if (g.player.ride === j) {
      // The viewing cone follows the camera. Cyan marks the vehicle's nose.
      c.beginPath();
      c.moveTo(0, -13);
      c.lineTo(-4, -8);
      c.lineTo(4, -8);
      c.closePath();
      c.lineWidth = 1.4;
      c.strokeStyle = ink;
      c.stroke();
      c.fillStyle = ally;
      c.fill();
    } else {
      if (overview) c.scale(0.55, 0.55);
      c.fillStyle = j.ai ? tint(j.team) : j.returning ? "#a4aaa9" : gold;
      if (j.chassis.jet) {
        c.beginPath();
        c.moveTo(0, -8);
        c.lineTo(-7, 4);
        c.lineTo(0, 2);
        c.lineTo(7, 4);
        c.closePath();
        c.fill();
        c.fillRect(-3, 4, 6, 1.5);
      } else if (j.chassis.combat) {
        c.fillRect(-4, -3.4, 8, 6.8);
        if (j.chassis.air) {
          c.fillRect(-7, -1.3, 14, 2.6);
          c.fillRect(-1, 2, 2, 5.5);
        } else c.fillRect(-1, -8, 2, 8);
        c.fillStyle = ink;
      } else if (j.chassis.air) {
        c.fillRect(-5, -0.6, 10, 1.2);
        c.fillRect(-0.6, -4, 1.2, 10);
        c.fillRect(-2, 4, 4, 1);
      } else if (j.chassis.amphibious) {
        disk(c, 0, 0, 4);
        c.strokeStyle = c.fillStyle;
        c.lineWidth = 1;
        c.stroke();
      } else if (j.chassis.boost) {
        c.fillRect(-3, -2, 6, 1.4);
        c.fillRect(-3, 1, 6, 1.4);
      } else if (j.id === "bison") {
        c.fillRect(-3.5, -3, 1, 6);
        c.fillRect(2.5, -3, 1, 6);
      }
      c.fillRect(-2, -3, 4, 6);
      c.fillStyle = "#f3f7da";
      c.fillRect(-1.8, -4.5, 3.6, 1);
      if (j.id === "atlas") {
        c.fillStyle = ink;
        c.fillRect(-1.65, -0.55, 3.3, 1.1);
        c.fillRect(-0.55, -1.65, 1.1, 3.3);
      }
    }
    c.restore();
    if (j === post) {
      disk(c, px, pz, overview ? 4 : 7);
      c.lineWidth = 1;
      c.strokeStyle = ally;
      c.stroke();
    }
  }
}

function signals(c, g, { x, z, local }) {
  const s = g.signal;
  if (s && (!s.delay || s.resetIn)) {
    c.save();
    c.translate(x(s.x), z(s.z));
    c.rotate(Math.PI / 4);
    c.lineWidth = 1.4;
    c.strokeStyle = ink;
    c.fillStyle = "#ffc45d";
    c.fillRect(-3.5, -3.5, 7, 7);
    c.strokeRect(-3.5, -3.5, 7, 7);
    c.restore();
  }
  const mark = commandPoint(g);
  if (mark) {
    c.lineWidth = 1.5;
    c.strokeStyle = "#bcffae";
    disk(c, x(mark.x), z(mark.z), 4 + Math.sin(g.time * 4));
    c.stroke();
  }
  // On a cropped map the current task can be hundreds of metres away.
  // Intersect its bearing from the player with the visible square.
  if (!local) return;
  const q = missionTarget(g);
  if (!q) return;
  const px = x(g.player.x),
    pz = z(g.player.z),
    dx = x(q.x) - px,
    dz = z(q.z) - pz;
  const tx = dx === 0 ? Infinity : ((dx > 0 ? side - 8 : 8) - px) / dx;
  const tz = dz === 0 ? Infinity : ((dz > 0 ? side - 8 : 8) - pz) / dz;
  const t = Math.min(tx, tz);
  if (t < 1)
    pointer(
      c,
      px + dx * t,
      pz + dz * t,
      Math.atan2(-dx, -dz),
      q === mark ? "#bcffae" : gold,
    );
}

function supplies(c, g, { x, z, overview }) {
  if (!overview) {
    c.fillStyle = "#c8a879ba";
    for (const crate of g.world.crates)
      if (!crate.collider.disabled)
        c.fillRect(x(crate.x) - 1, z(crate.z) - 1, 2, 2);
    c.fillStyle = "#afcfab";
    c.font = "10px Arial";
    for (const supply of g.world.supplies)
      c.fillText("+", x(supply.x), z(supply.z) + 3);
  }
  for (const item of g.world.airdrop.drops) {
    if (!item.load.visible) continue;
    c.save();
    c.translate(x(item.load.position.x), z(item.load.position.z));
    if (overview) c.scale(0.67, 0.67);
    c.fillStyle = "#0c2529";
    c.fillRect(-4, -4, 8, 8);
    c.strokeStyle = "#ffc276";
    c.lineWidth = 0.9;
    c.strokeRect(-4, -4, 8, 8);
    c.fillStyle = "#ffc276";
    c.fillRect(-0.65, -2.7, 1.3, 5.4);
    c.fillRect(-2.7, -0.65, 5.4, 1.3);
    if (item.airborne) {
      c.beginPath();
      c.arc(0, -6, 5, Math.PI, turn);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
}

// The survey is in metres, north up. Clip the source image instead of
// resampling the entire theatre every frame just to show a local patrol.
export function drawChart(c, chart, g, expanded) {
  const p = g.player,
    large = g.world.limit > 83;
  const overview = large && expanded,
    local = large && !expanded;
  const mapSpan = chartSpan(large),
    span = local ? 108 : mapSpan;
  const scale = center / span,
    extent = mapSpan - span;
  const cx = clamp(p.x, -extent, extent),
    cz = clamp(p.z, -extent, extent);
  const view = {
    x: (v) => (v - cx) * scale + center,
    z: (v) => (v - cz) * scale + center,
    overview,
    local,
    scale,
  };
  const { x, z } = view,
    density = chart.width / (2 * mapSpan);
  c.drawImage(
    chart,
    (cx + extent) * density,
    (cz + extent) * density,
    2 * span * density,
    2 * span * density,
    0,
    0,
    side,
    side,
  );
  c.textAlign = "center";
  if (!local) {
    c.fillStyle = "#dae9d89c";
    c.font = "5.3px Arial";
    for (let i = 0; i < 8; i++) {
      c.fillText("ABCDEFGH"[i], 14 + 28 * i, 8);
      c.fillText(String(i + 1), 5, 16 + 28 * i);
    }
  }
  bearing(c, g, view);
  supplies(c, g, view);
  if (isRange(g.mode)) {
    for (const target of g.targets) {
      c.fillStyle = target.alive ? "#ffbc71" : "#c8c5ba";
      c.fillRect(x(target.x) - 1.8, z(target.z) - 1.8, 3.6, 3.6);
    }
  } else {
    routes(c, g, view);
    const flags = g.mode === "conquest" || g.mode === "breakthrough";
    if (flags && !overview) objectives(c, g, view);
    contacts(c, g, view);
    if (flags && overview) objectives(c, g, view);
    signals(c, g, view);
  }
  if (g.mode !== "challenge") vehicles(c, g, view);
  for (const grenade of g.grenades) {
    c.fillStyle = "#f6be71";
    disk(c, x(grenade.mesh.position.x), z(grenade.mesh.position.z), 2);
    c.fill();
  }
  pointer(c, x(p.x), z(p.z), p.yaw, p.dead ? "#c9b18c" : "#f3e3bc");
}

import { chartSpan } from "./theatre.js?rev=20261229-r4";
import { navalMap } from "./naval-map.js?rev=20261229-r4";
import {
  BATTERY,
  direction,
  footprint,
  salvoPattern,
} from "./barrage.js?rev=20261229-r4";
import { clamp, distance } from "./core.js?rev=20261229-r4";
import { activePoint, home, isRange, LINES } from "./modes.js?rev=20261229-r4";
import {
  DROP_SECONDS,
  inbound,
  UPLINK_TIME,
} from "./signal-run.js?rev=20261229-r4";
import { aidEnabled, canRevive } from "./rescue.js?rev=20261229-r4";
import { laneOf, spawnFocus } from "./tactics.js?rev=20261229-r4";
import {
  canDirect,
  supportPost,
  laneObjective,
  commandPoint,
} from "./squads.js?rev=20261229-r4";
import { hasLanes, missionTarget } from "./match-ui.js?rev=20261229-r4";
import { playerBase, mobilePost } from "./transport.js?rev=20261229-r4";
import { KITS } from "./field-kit.js?rev=20261229-r4";
import { flightX } from "./escort.js?rev=20261229-r4";
import { GATE_WIDTH } from "./gates.js?rev=20261229-r4";
import { screened } from "./smoke.js?rev=20261229-r4";
import {
  LINK_RADIUS,
  RELAY_RADIUS,
  RADIO,
} from "./radio-support.js?rev=20261229-r4";
import { REACH } from "./blackout.js?rev=20261229-r4";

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

export function laneCounts(g) {
  // Count people where they are, not where their squad is heading.
  const count = [0, 0, 0];
  for (const b of g.bots) {
    if (b.team === 1 && (b.alive || b.passenger || b.insertion))
      count[laneOf(b) + 1]++;
  }
  if (!g.player.dead) count[laneOf(g.player) + 1]++;
  return count;
}
function laneHeadings(c, g, { x }) {
  const count = laneCounts(g);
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
      c.fillStyle = q.locked ? tint(q.locked) : selected ? ink : "#ffc784";
      c.fillText(q.locked ? q.id + "  ✓" : col + 1 + "　→　" + q.id, px, 26.6);
    }
  }
}

// All three islands contest the same line. Each column is a geographic lane,
// not a letter sequence: theatres can swap the east and west flags.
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
  if (
    overview &&
    !view.enlarged &&
    !g.player.dead &&
    hasLanes(g.mode, g.teamSize)
  )
    laneHeadings(c, g, view);
  if (overview && !view.enlarged && g.front) lines(c, g, view);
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
    const b =
      front || (g.mode === "conquest" && g.teamSize <= 6)
        ? spawnFocus(g, team)
        : g.signal
          ? home(team)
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

function objectives(c, g, { x, z, overview, local, scale, enlarged }) {
  const compact = overview ? 6.2 : 9.3;
  const focus = laneObjective(g);
  for (const point of g.world.points) {
    const panel = point.panel;
    const px = x(panel?.x ?? point.x),
      pz = z(panel?.z ?? point.z);
    const active = activePoint(g, point);
    if (g.front && local && !active) continue;
    const radius = (panel ? REACH : (point.radius ?? 8)) * scale;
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
      panel?.state === "armed"
        ? gold
        : panel?.state === "off"
          ? "#819697"
          : g.front && !active
            ? passed
              ? tint(g.attack)
              : "#c8d3cf"
            : tint(point.owner);
    if ((local || enlarged) && active) {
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
    // On the close return map a casualty at the cabinet can cover the
    // letter entirely. Keep the circle in place; offset only its label.
    let labelZ = pz;
    if (
      enlarged &&
      !overview &&
      g.player.dead &&
      g.mode === "breakthrough" &&
      active &&
      distance(g.player, panel ?? point) * scale < 12
    ) {
      labelZ += z(g.player.z) >= pz ? -17 : 17;
      disk(c, px, labelZ, 6.4);
      c.fillStyle = ink;
      c.fill();
      c.lineWidth = 0.9;
      c.stroke();
    }
    c.fillStyle = c.strokeStyle;
    c.font = overview ? "bold 7px Arial" : "bold 9px Arial";
    c.fillText(
      panel?.state === "off" ? "×" : point.id,
      px,
      labelZ + (overview ? 2.4 : 3),
    );
    if (
      overview &&
      !g.player.dead &&
      (!g.front || active || laneOf(point) === 0)
    ) {
      const label =
        g.front && !active
          ? passed
            ? "已突破 / TAKEN"
            : "未开放 / LOCKED"
          : panel?.state === "armed"
            ? "断电 / CUT  " + Math.ceil(panel.left) + "s"
            : panel?.state === "off"
              ? "断电 / OFFLINE"
              : point.name + " / " + point.en;
      c.font = '500 4.6px Arial,"Microsoft YaHei",sans-serif';
      const w = c.measureText(label).width + 4;
      // Keep the approach clear for moving squads and the player's arrow.
      const above = g.front
        ? active &&
          g.attack === 1 &&
          (point.band < LINES - 1 || laneOf(point) !== 0)
        : chosen && g.player.z > point.z;
      const top = pz + ((above && pz > 20) || pz > side - 24 ? -15.7 : 8.5);
      const labelX = clamp(px, w * 0.5 + 2, side - w * 0.5 - 2);
      c.fillStyle = "#06171be0";
      c.fillRect(labelX - w * 0.5, top, w, 7.2);
      c.fillStyle = chosen ? gold : "#eef4e9";
      c.fillText(label, labelX, top + 5.3);
    }
    c.globalAlpha = 1;
  }
}

function contacts(c, g, { x, z, overview }) {
  const aid = aidEnabled(g);
  for (const b of g.bots) {
    const contact = b.team === 1 ? b : b.report;
    if (!contact || (b.team < 0 && screened(g, g.camera.position, contact)))
      continue;
    const px = x(contact.x),
      pz = z(contact.z);
    if (px < -5 || px > side + 5 || pz < -5 || pz > side + 5) continue;
    if (aid && canRevive(b)) {
      c.fillStyle = "#a7ffd3";
      c.font = overview ? "bold 7px Arial" : "bold 12px Arial";
      c.fillText("+", px, pz + (overview ? 2 : 3));
    }
    if (b.insertion) {
      const r = overview ? 2.4 : 4.4;
      c.fillStyle = squad;
      c.strokeStyle = ink;
      c.lineWidth = 0.85;
      c.beginPath();
      c.arc(px, pz - r * 0.2, r, Math.PI, Math.PI * 2);
      c.lineTo(px, pz + r);
      c.closePath();
      c.fill();
      c.stroke();
      continue;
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
    const remote = j.ai && !j.dummy && j.team < 0 && distance(g.player, j) > 55;
    const at = remote ? j.report : j;
    if (!at || (j.team < 0 && screened(g, g.camera.position, at))) continue;
    const px = x(at.x),
      pz = z(at.z);
    if (px < -12 || px > side + 12 || pz < -12 || pz > side + 12) continue;
    if (remote && g.time - (j.lastFired ?? -10) > 3) continue;
    c.save();
    c.translate(px, pz);
    c.rotate(remote ? 0 : -j.yaw);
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
      } else if (j.chassis.walker) {
        disk(c, 0, 0, 4);
        c.fill();
        for (const side of [-1, 1]) {
          c.fillRect(side * 5 - 1, -4.6, 2, 3.5);
          c.fillRect(side * 5 - 1, 1.1, 2, 3.5);
        }
        c.fillStyle = ink;
      } else if (j.chassis.foil) {
        c.fillRect(-4.8, -5.5, 2.3, 11);
        c.fillRect(2.5, -5.5, 2.3, 11);
        c.fillRect(-4, 1, 8, 2);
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

function flights(c, g, { x, z, scale, overview }) {
  c.save();
  for (const q of g.escort.lanes) {
    const px = x(q.x),
      pz = z(q.z);
    const relay = !q.locked && q.relay;
    if (relay) {
      const rx = x(relay.x),
        rz = z(relay.z);
      const color = tint(relay.team || Math.sign(relay.progress));
      c.globalAlpha = 1;
      if (relay.team) {
        c.beginPath();
        c.moveTo(rx, rz);
        c.lineTo(px, pz);
        c.strokeStyle = color + "be";
        c.lineWidth = 0.82;
        c.stroke();
      }
      c.save();
      c.translate(rx, rz);
      if (overview) c.scale(0.6, 0.6);
      disk(c, 0, 0, 5.5);
      c.fillStyle = ink;
      c.fill();
      c.strokeStyle = relay.contested ? "#ffffff" : color;
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-2.8, 0.8);
      c.lineTo(1, -4.1);
      c.lineTo(0, -0.7);
      c.lineTo(2.8, -0.7);
      c.lineTo(-1, 4.1);
      c.lineTo(0, 0.8);
      c.fill();
      c.restore();
    }
    if (px < -30 || px > side + 30) continue;
    const color = tint(q.owner);
    c.globalAlpha = q.locked ? 0.62 : 1;
    c.lineWidth = 1.2;
    c.strokeStyle = "#f5d49f99";
    c.setLineDash([2, 2]);
    c.beginPath();
    for (let v = -q.span; v < q.span; v += 4)
      c.lineTo(x(flightX(q.lane, v)), z(v));
    c.lineTo(x(flightX(q.lane, q.span)), z(q.span));
    c.stroke();
    c.setLineDash([]);
    for (const team of [1, -1]) {
      const end = z(-team * q.span);
      c.fillStyle = tint(team);
      c.fillRect(x(flightX(q.lane, -team * q.span)) - 6, end - 1.1, 12, 2.2);
    }
    if (!q.locked) {
      disk(c, px, pz, q.radius * scale);
      c.fillStyle = color + "33";
      c.fill();
      c.strokeStyle = q.contested ? "#fff3be" : color;
      c.stroke();
    }
    const r = overview ? 4.2 : 6;
    c.fillStyle = ink;
    c.fillRect(px - r, pz - r, 2 * r, 2 * r);
    c.strokeStyle = color;
    c.strokeRect(px - r, pz - r, 2 * r, 2 * r);
    c.fillStyle = color;
    c.font = overview ? "bold 6px Arial" : "bold 9px Arial";
    c.fillText(q.locked ? "✓" : q.id, px, pz + r * 0.55);
  }
  c.restore();
}

function recovery(c, g, { x, z, scale, overview }) {
  c.save();
  for (const d of g.salvage.depots) {
    const px = x(d.x),
      pz = z(d.z),
      r = Math.max(overview ? 3.6 : 6, d.radius * scale);
    c.lineWidth = 1.4;
    c.strokeStyle = tint(d.team);
    c.fillStyle = ink;
    disk(c, px, pz, r);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(px - r * 0.51, pz - r * 0.2);
    c.lineTo(px, pz + r * 0.35);
    c.lineTo(px + r * 0.51, pz - r * 0.2);
    c.stroke();
  }
  const focus = missionTarget(g);
  for (const packet of g.salvage.items) {
    const px = x(packet.x),
      pz = z(packet.z);
    if (px < -5 || pz < -5 || px > side + 5 || pz > side + 5) continue;
    const r = (overview ? 1.95 : 3.2) + (packet.count > 1 ? 0.8 : 0);
    c.fillStyle = gold;
    c.strokeStyle = ink;
    c.lineWidth = 1;
    c.save();
    c.translate(px, pz);
    c.rotate(Math.PI / 4);
    c.fillRect(-r, -r, r * 2, r * 2);
    c.strokeRect(-r, -r, r * 2, r * 2);
    c.restore();
    if (packet === focus) {
      disk(c, px, pz, r + 2.5 + 0.7 * Math.sin(g.time * 6));
      c.strokeStyle = gold;
      c.stroke();
    }
  }
  c.restore();
}

function station(c, g, { x, z, scale, overview }) {
  const at = g.field?.station;
  if (!at) return;
  const def = KITS[at.id],
    px = x(at.x),
    pz = z(at.z);
  const post = at.id === "post";
  const color = post
    ? at.jammed
      ? enemy
      : "#cebeff"
    : at.id === "medic"
      ? ally
      : at.id === "tech"
        ? gold
        : "#a6d5ff";
  c.save();
  const pulse = post
    ? ((g.time - at.placed) % 2.6) / 2.6
    : clamp((g.time - at.last) / def.interval, 0, 1);
  disk(c, px, pz, def.radius * scale);
  c.strokeStyle = color + "9e";
  c.fillStyle = color + "1e";
  c.lineWidth = 1;
  c.fill();
  c.stroke();
  if (pulse < 1) {
    disk(c, px, pz, pulse * def.radius * scale);
    c.strokeStyle = color;
    c.globalAlpha = 1 - pulse;
    c.stroke();
    c.globalAlpha = 1;
  }
  const r = overview ? 2.7 : 4.4;
  c.fillStyle = ink;
  c.fillRect(px - r, pz - r, r * 2, r * 2);
  c.strokeStyle = color;
  c.strokeRect(px - r, pz - r, r * 2, r * 2);
  c.fillStyle = color;
  if (post) {
    c.beginPath();
    c.moveTo(px - r * 0.65, pz + r * 0.65);
    c.lineTo(px, pz - r * 0.65);
    c.lineTo(px + r * 0.65, pz + r * 0.65);
    c.stroke();
  } else c.fillRect(px - 0.7 * r, pz - 0.9, r * 1.4, 1.8);
  if (at.id === "medic") c.fillRect(px - 0.9, pz - 0.7 * r, 1.8, 1.4 * r);
  for (const ping of g.field.pings) {
    if (g.time >= ping.until) continue;
    const size = overview ? 1.8 : 3.7;
    c.strokeStyle = enemy;
    c.globalAlpha = Math.min(1, (ping.until - g.time) * 2);
    disk(c, x(ping.x), z(ping.z), size + (ping.hull ? 1.7 : 0));
    c.stroke();
  }
  c.restore();
}

function itinerary(c, g, { x, z, overview }) {
  const { points, pin } = g.guide;
  if (!points.length) return;
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x(g.player.x), z(g.player.z));
  for (const q of points) c.lineTo(x(q.x), z(q.z));
  c.lineWidth = overview ? 2.75 : 4.4;
  c.strokeStyle = "#041920c9";
  c.stroke();
  c.lineWidth = overview ? 1.15 : 2.1;
  if (!pin) c.setLineDash(overview ? [3, 1.6] : [5, 3]);
  c.strokeStyle = pin ? "#ffdc8a" : "#8fe6ea";
  c.stroke();
  c.setLineDash([]);
  if (points.length > 1) {
    const at = points[0];
    disk(c, x(at.x), z(at.z), overview ? 1.5 : 2.7);
    c.fillStyle = "#fff8de";
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 0.62;
    c.stroke();
  }
  c.restore();
}
function landmark(c, g, { x, z, overview }) {
  const pin = g.guide.pin;
  if (!pin) return;
  const px = x(pin.at.x),
    pz = z(pin.at.z);
  c.save();
  const attached = pin.id !== "Pin";
  disk(c, px, pz, attached ? (overview ? 6.2 : 8.4) : overview ? 3.8 : 5);
  c.strokeStyle = ink;
  c.lineWidth = overview ? 2.5 : 3.5;
  c.stroke();
  c.strokeStyle = "#ffdc8a";
  c.lineWidth = overview ? 1.2 : 1.9;
  c.stroke();
  if (!attached) {
    c.fillStyle = ink;
    c.fill();
    disk(c, px, pz, overview ? 1.5 : 2.1);
    c.fillStyle = c.strokeStyle;
    c.fill();
  }
  c.restore();
}
function signals(c, g, { x, z, local }) {
  const s = g.signal;
  if (s) {
    c.save();
    const color = tint(s.side);
    if (s.side) {
      const rx = home(s.side);
      c.beginPath();
      c.setLineDash([2, 2]);
      c.moveTo(x(s.x), z(s.z));
      c.lineTo(x(rx.x), z(rx.z));
      c.lineWidth = 1.25;
      c.strokeStyle = color + "b3";
      c.stroke();
      c.setLineDash([]);
    }
    c.translate(x(s.x), z(s.z));
    if (inbound(s) || s.uplink) {
      const progress = s.uplink
        ? s.uplink / UPLINK_TIME
        : 1 - s.delay / DROP_SECONDS;
      c.beginPath();
      c.arc(0, 0, 8, -Math.PI / 2, turn * progress - Math.PI / 2);
      c.lineWidth = 1.7;
      c.strokeStyle = color;
      c.stroke();
    }
    c.rotate(Math.PI / 4);
    c.lineWidth = 1.4;
    c.strokeStyle = ink;
    c.fillStyle = s.reconnect ? "#ffc45d" : color;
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
  const q = g.guide.points[0] || g.guide.pin?.at || missionTarget(g);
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
      g.guide.pin ? gold : q === mark ? "#bcffae" : "#8fe6ea",
    );
}

function radioOverlay(c, g, { x, z, scale, overview }) {
  const r = g.radio;
  if (!r || (!r.flight && !r.preview)) return;
  c.save();
  if (r.preview) {
    // Paint the union once; overlapping squad relays must not hide the map.
    c.beginPath();
    for (const b of [g.player, ...g.bots]) {
      if (
        b !== g.player &&
        (b.team !== 1 ||
          !b.alive ||
          b.insertion ||
          distance(b, g.player) < LINK_RADIUS - RELAY_RADIUS)
      )
        continue;
      const u = x(b.x),
        v = z(b.z),
        rad = scale * (b === g.player ? LINK_RADIUS : RELAY_RADIUS);
      c.moveTo(u + rad, v);
      c.arc(u, v, rad, 0, turn);
    }
    c.fillStyle = "#5dffc815";
    c.fill();
    c.lineWidth = 0.8;
    c.strokeStyle = "#89f4ea83";
    disk(c, x(g.player.x), z(g.player.z), scale * LINK_RADIUS);
    c.stroke();
  }
  for (const at of [r.flight, r.preview]) {
    if (!at || at.reason || g.time >= at.end) continue;
    const supply = at.kind === "supply";
    if (at.arrived && !supply) continue;
    const color = at === r.preview ? "#ffd499" : "#89f4ea";
    c.strokeStyle = color;
    c.lineWidth = overview ? 0.81 : 1.3;
    if (at === r.preview) c.setLineDash([1.5, 1]);
    if (at.kind === "breach") {
      const first = at.sites[0],
        last = at.sites.at(-1);
      c.beginPath();
      c.moveTo(x(first.x), z(first.z));
      c.lineTo(x(last.x), z(last.z));
      c.stroke();
      pointer(
        c,
        x(last.x) + at.dx * 8,
        z(last.z) + at.dz * 8,
        Math.atan2(-at.dx, -at.dz),
        color,
      );
    }
    for (const point of at.sites) {
      const u = x(point.x),
        v = z(point.z);
      disk(c, u, v, Math.max(2.15, RADIO[at.kind].radius * scale));
      c.fillStyle = color + "29";
      c.fill();
      c.stroke();
      if (supply) {
        c.fillStyle = color;
        c.fillRect(u - 3.7, v - 0.72, 7.4, 1.44);
        c.fillRect(u - 0.72, v - 3.7, 1.44, 7.4);
      }
    }
  }
  c.restore();
}

function supplies(c, g, { x, z, overview, enlarged }) {
  c.fillStyle = "#e7c898a8";
  for (const item of g.world.barricades ?? []) {
    const b = item.collider;
    if (item.kind === "seal") {
      const half = Math.max(
        2.6,
        Math.abs(x(b.maxX) - x(b.minX) + z(b.maxZ) - z(b.minZ)) * 0.5,
      );
      c.save();
      c.translate(x(item.x), z(item.z));
      if (item.row.along) c.rotate(Math.PI / 2);
      c.fillStyle = b.disabled ? "#84ffe2" : "#ffc653";
      if (b.disabled) {
        for (const s of [-1, 1]) c.fillRect(s * half - 0.8, -1.65, 1.6, 3.3);
      } else c.fillRect(-half, -1.35, half * 2, 2.7);
      c.restore();
      continue;
    }
    if (b.disabled) continue;
    const x0 = x(b.minX),
      x1 = x(b.maxX),
      z0 = z(b.minZ),
      z1 = z(b.maxZ);
    c.fillRect(
      Math.min(x0, x1),
      Math.min(z0, z1),
      Math.max(1, Math.abs(x1 - x0)),
      Math.max(1, Math.abs(z1 - z0)),
    );
  }
  const wedge = g.wedge?.placed;
  if (wedge) {
    c.save();
    c.strokeStyle = wedge.lit ? "#78ffdf" : "#ffe4a7";
    c.lineWidth = 1.7;
    disk(c, x(wedge.at.x), z(wedge.at.z), 5.3);
    c.stroke();
    c.restore();
  }
  if (!overview || enlarged) {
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

function batteries(c, g, { x, z, scale }, expanded) {
  const v = g.player.ride;
  if (!(v?.chassis.artillery || g.rockets?.length)) return;
  c.save();
  const site = (at, radius, tone) => {
    disk(c, x(at.x), z(at.z), Math.max(1.6, scale * radius));
    c.fillStyle = tone + "30";
    c.fill();
    c.strokeStyle = tone;
    c.lineWidth = 0.68;
    c.stroke();
  };
  if (v?.chassis.artillery && expanded) {
    c.setLineDash([2.5, 2.5]);
    c.lineWidth = 0.76;
    c.strokeStyle = "#ffe3a7bb";
    for (const r of [BATTERY.min, BATTERY.max]) {
      disk(c, x(v.x), z(v.z), scale * r);
      c.stroke();
    }
    c.setLineDash([]);
    const at = v.barrage?.target ?? g.guide.pin?.at;
    if (at) {
      const dir = direction(v, at);
      if (dir.metres >= BATTERY.min && dir.metres <= BATTERY.max) {
        for (const b of salvoPattern(v.power.line))
          site(footprint(at, dir, b), b.radius, gold);
      } else site(at, 7.3, enemy);
    }
  }
  for (const r of g.rockets ?? []) {
    if (!r.airborne) continue;
    const hostile = r.cast.side === -1;
    const left = r.start + r.duration - g.time;
    if (hostile && left > 2.15) continue;
    const color = hostile ? enemy : ally;
    site(r.end, r.beat.radius, color);
    disk(c, x(r.at.x), z(r.at.z), 1.32);
    c.fillStyle = color;
    c.fill();
  }
  c.restore();
}

// The survey is in metres, north up. Clip the source image instead of
// resampling the entire theatre every frame just to show a local patrol.
export function drawChart(c, chart, g, expanded, lens = null) {
  const p = g.player,
    large = g.world.limit > 83;
  const overview = large && expanded,
    local = large && !expanded;
  const mapSpan = chartSpan(large),
    span = lens?.span ?? (local ? 108 : mapSpan);
  const scale = center / span,
    extent = mapSpan - span;
  const cx = lens?.x ?? clamp(p.x, -extent, extent),
    cz = lens?.z ?? clamp(p.z, -extent, extent);
  const view = {
    x: (v) => (v - cx) * scale + center,
    z: (v) => (v - cz) * scale + center,
    overview,
    enlarged: !!lens,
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
      const middle = ((i + 0.5) * 0.25 - 1) * mapSpan;
      c.fillText("ABCDEFGH"[i], x(middle), 8);
      c.fillText(String(i + 1), 5, z(middle) + 2);
    }
  }
  if (!p.dead) bearing(c, g, view);
  for (const gate of g.world.gates) {
    const px = x(gate.x),
      pz = z(gate.z),
      half = Math.max(2.4, (scale * GATE_WIDTH) / 2);
    c.fillStyle = ink;
    c.fillRect(px - half - 0.8, pz - 2, 2 * half + 1.6, 4);
    c.fillStyle = gate.moving
      ? Math.sin(g.time * 18) > 0
        ? "#fff"
        : gold
      : gate.open
        ? ally
        : enemy;
    const span = half * (1 - 0.7 * gate.progress);
    c.fillRect(px - half, pz - 1, span, 2);
    c.fillRect(px + half - span, pz - 1, span, 2);
  }
  supplies(c, g, view);
  station(c, g, view);
  if (!p.dead) itinerary(c, g, view);
  if (isRange(g.mode)) {
    for (const target of g.targets) {
      c.fillStyle = target.alive ? "#ffbc71" : "#c8c5ba";
      c.fillRect(x(target.x) - 1.8, z(target.z) - 1.8, 3.6, 3.6);
    }
  } else {
    routes(c, g, view);
    if (g.escort) flights(c, g, view);
    if (g.salvage) recovery(c, g, view);
    const flags = g.mode === "conquest" || g.mode === "breakthrough";
    if (flags && !overview) objectives(c, g, view);
    contacts(c, g, view);
    if (g.broadside) navalMap(c, g.broadside, x, z, scale, overview ? 0.72 : 1);
    if (flags && overview) objectives(c, g, view);
  }
  if (!p.dead || !isRange(g.mode)) signals(c, g, view);
  if (g.mode !== "challenge") vehicles(c, g, view);
  radioOverlay(c, g, view);
  batteries(c, g, view, expanded);
  if (!p.dead) landmark(c, g, view);
  const landing = p.para ? p.canopyLanding : p.ride?.airlift?.preview;
  if (landing) {
    const px = x(landing.x),
      pz = z(landing.z);
    c.save();
    c.strokeStyle = "#fff5dc";
    c.lineWidth = overview ? 0.9 : 1.45;
    c.beginPath();
    c.moveTo(x(p.x), z(p.z));
    c.lineTo(px, pz);
    c.setLineDash([2, 2]);
    c.stroke();
    c.setLineDash([]);
    disk(c, px, pz, overview ? 3.5 : 6);
    c.stroke();
    disk(c, px, pz, overview ? 1.3 : 2);
    c.fillStyle = gold;
    c.fill();
    c.restore();
  }
  for (const cloud of g.smoke) {
    c.save();
    disk(c, x(cloud.x), z(cloud.z), Math.max(2, cloud.radius * scale));
    c.fillStyle = "#dce4eb";
    c.globalAlpha = cloud.density * 0.57;
    c.fill();
    c.restore();
  }
  if (g.coverFire) {
    const fire = g.coverFire;
    c.save();
    c.strokeStyle = "#c4ffb5";
    c.lineWidth = 1.3;
    c.globalAlpha = Math.min(0.87, (fire.until - g.time) * 1.7);
    const tx = x(fire.x),
      tz = z(fire.z);
    disk(c, tx, tz, overview ? 6 : 9);
    c.stroke();
    c.setLineDash([3, 3]);
    c.beginPath();
    for (const { id } of fire.shooters) {
      const b = g.bots.find((b) => b.id === id);
      if (!b) continue;
      c.moveTo(x(b.x), z(b.z));
      c.lineTo(tx, tz);
    }
    c.stroke();
    c.restore();
  }
  if (g.spot) {
    const at = g.spot;
    c.save();
    c.translate(x(at.x), z(at.z));
    c.rotate(Math.PI / 4);
    const r = overview ? 2.9 : 4.9;
    c.globalAlpha = Math.min(1, (at.until - g.time) * 1.5);
    c.lineWidth = 1.35;
    c.fillStyle = "#452720a9";
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.strokeStyle = enemy;
    c.strokeRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  for (const grenade of g.grenades) {
    c.fillStyle = grenade.smoke ? "#abdaec" : "#f6be71";
    disk(c, x(grenade.mesh.position.x), z(grenade.mesh.position.z), 2);
    c.fill();
  }
  const playerX = x(p.x),
    playerZ = z(p.z);
  if (
    lens &&
    Math.max(Math.abs(playerX - center), Math.abs(playerZ - center)) > center
  ) {
    const dx = playerX - center,
      dz = playerZ - center;
    const t = (center - 9) / Math.max(Math.abs(dx), Math.abs(dz));
    pointer(
      c,
      center + dx * t,
      center + dz * t,
      Math.atan2(-dx, -dz),
      "#fff3ca",
    );
  } else pointer(c, playerX, playerZ, p.yaw, p.dead ? "#c9b18c" : "#f3e3bc");
}

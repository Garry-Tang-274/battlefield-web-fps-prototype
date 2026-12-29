// Tactical replay is a map of recorded positions, not a second simulation.
import { continuous } from "./battle-trace.js?rev=20261229-r4";
import { chartSpan } from "./theatre.js?rev=20261229-r4";
import { navalMap } from "./naval-map.js?rev=20261229-r4";
import { clamp } from "./core.js?rev=20261229-r4";
import { REACH } from "./blackout.js?rev=20261229-r4";

const gold = "#ffdb96",
  ink = "#10232a";
export const color = (team) =>
  team > 0 ? "#82f5e3" : team < 0 ? "#ff896c" : gold;

// Keep street edges sharp at high zoom. The same metre grid is used for
// cover, firing positions and the distance key, even while scrubbing back.
function streetLayer(c, tape, time, x, z, scale) {
  c.save();
  c.fillStyle = "#06192355";
  c.fillRect(0, 0, 640, 640);
  const metres = scale < 5 ? 20 : scale < 10 ? 10 : 5;
  const step = metres * scale;
  c.beginPath();
  for (let u = x({ x: 0 }) % step; u < 640; u += step) {
    c.moveTo(u, 0);
    c.lineTo(u, 640);
  }
  for (let v = z({ z: 0 }) % step; v < 640; v += step) {
    c.moveTo(0, v);
    c.lineTo(640, v);
  }
  c.lineWidth = 1;
  c.strokeStyle = "#adf2f018";
  c.stroke();
  for (const boxes of [tape.walls, tape.cover]) {
    for (const b of boxes) {
      const u = x(b),
        v = z(b),
        w = b.w * scale,
        d = b.d * scale;
      if (u > 640 || v > 640 || u + w < 0 || v + d < 0) continue;
      if (b.seal) {
        c.save();
        c.translate(u + w / 2, v + d / 2);
        if (w < d) c.rotate(Math.PI / 2);
        const half = Math.max(w, d) / 2;
        if (time < b.until) {
          c.fillStyle = "#ffc653";
          c.fillRect(-half, -2, half * 2, 4);
        } else {
          c.fillStyle = "#84ffe2";
          for (const side of [-1, 1]) c.fillRect(side * half - 1.3, -4, 2.6, 8);
        }
        c.restore();
        continue;
      }
      if (b.until <= time) continue;
      c.fillStyle = b.tall ? "#254854dc" : "#9b906357";
      c.strokeStyle = b.tall ? "#91bbbcc9" : "#ffe1a993";
      c.lineWidth = b.tall ? 1.6 : 1.1;
      c.fillRect(u, v, w, d);
      c.strokeRect(u, v, w, d);
    }
  }
  c.fillStyle = "#a8c7c7";
  c.font = "bold 14px Arial";
  c.textAlign = "left";
  c.fillText(metres + " m", 20, 30);
  c.fillRect(20, 38, step, 2);
  c.fillRect(20, 33, 2, 7);
  c.fillRect(18 + step, 33, 2, 7);
  c.restore();
}

export function drawTrace(
  c,
  chart,
  tape,
  state,
  follow,
  moment,
  time,
  paused,
  fullRoute = false,
  exchange = null,
) {
  const { frame: f, positions, index } = state,
    me = positions[0];
  const age = time - moment.time;
  const span = chartSpan(tape.size > 6);
  // Keep both ends of a selected highlight in frame, even at long range.
  const pair = !exchange && follow && paused && moment.personal && age < 0.05;
  // Keep the console and the player's approach together. At this scale
  // the ring shows the actual interaction distance, not a solid badge
  // that would hide the technician.
  const site =
    !exchange && tape.lastLight && follow && !pair ? f.flags[0] : null;
  const view = follow && exchange?.view;
  const reach = !follow
    ? span
    : view
      ? view.reach
      : site
        ? clamp(10 + Math.hypot(site.x - me.x, site.z - me.z) * 0.6, 24, span)
        : pair
          ? Math.min(
              span,
              Math.max(
                42,
                Math.hypot(
                  moment.personal.x - moment.x,
                  moment.personal.z - moment.z,
                ) *
                  0.63 +
                  12,
              ),
            )
          : tape.size > 6
            ? 90
            : 47;
  const edge = span - reach,
    scale = 320 / reach;
  const a = pair ? moment.personal : me;
  const b = pair ? moment : (site ?? me);
  const cx = view ? view.x : clamp((a.x + b.x) / 2, -edge, edge);
  const cz = view ? view.z : clamp((a.z + b.z) / 2, -edge, edge);
  const x = (u) => 320 + (u.x - cx) * scale,
    z = (u) => 320 + (u.z - cz) * scale;
  const density = chart.width / (2 * span);
  c.drawImage(
    chart,
    (cx + edge) * density,
    (cz + edge) * density,
    2 * reach * density,
    2 * reach * density,
    0,
    0,
    640,
    640,
  );
  if (follow && reach < 105) streetLayer(c, tape, time, x, z, scale);
  function disk(px, py, r, fill, border = ink, stroke = 1.6) {
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    c.strokeStyle = border;
    c.lineWidth = stroke;
    c.stroke();
  }
  function marker(q, label, team) {
    const px = x(q),
      py = z(q),
      tone = color(team);
    disk(px, py, 14, ink, tone, 2);
    c.fillStyle = tone;
    c.textAlign = "center";
    c.font = "bold 17px Arial";
    c.fillText(label, px, py + 6);
  }
  for (const q of f.flags) {
    if (!q.span) continue;
    if (q.relay) {
      const r = q.relay;
      if (r.team) {
        c.beginPath();
        c.moveTo(x(r), z(r));
        c.lineTo(x(q), z(q));
        c.strokeStyle = color(r.team);
        c.lineWidth = 1.4;
        c.stroke();
      }
      disk(x(r), z(r), 8, ink, color(r.team), 1.5);
      c.fillStyle = color(r.team);
      c.font = "bold 13px Arial";
      c.textAlign = "center";
      c.fillText("ϟ", x(r), z(r) + 4.2);
    }
    const px = x(q);
    c.fillStyle = "#fff2be42";
    c.fillRect(px - 2, z({ z: -q.span }), 4, 2 * q.span * scale);
    for (const sign of [1, -1]) {
      c.fillStyle = color(sign);
      c.fillRect(px - 11, z({ z: -q.span * sign }) - 2, 22, 4);
    }
  }
  if (f.smoke) {
    c.save();
    c.setLineDash([5, 4]);
    for (const cloud of f.smoke) {
      c.globalAlpha = cloud.density;
      disk(
        x(cloud),
        z(cloud),
        cloud.radius * scale,
        "#e1ecf03e",
        "#e1ecf0ca",
        1.6,
      );
    }
    c.restore();
  }
  if (site) {
    const cx = x(site),
      cz = z(site),
      r = REACH * scale;
    const active = site.state === "armed";
    const tone = active ? gold : color(site.owner);
    disk(cx, cz, r, "#0a1b2433", tone, 1.5);
    if (active && site.work) {
      c.beginPath();
      c.arc(cx, cz, r, -Math.PI / 2, (site.work * 2 - 0.5) * Math.PI);
      c.strokeStyle = color(-tape.attack);
      c.lineWidth = 5;
      c.stroke();
    }
    c.fillStyle = ink;
    c.fillRect(cx - 40, cz - r - 30, 80, 22);
    c.font = "bold 14px Arial";
    c.fillStyle = tone;
    c.textAlign = "center";
    c.fillText(
      active ? "C  " + site.left.toFixed(1) + " s" : "C",
      cx,
      cz - r - 14,
    );
  }
  for (const b of tape.bases) marker(b, "↑", b.team);
  for (const q of f.cases ?? []) {
    c.fillStyle = gold;
    c.fillRect(x(q) - 3, z(q) - 3, 6, 6);
  }
  for (const gate of f.gates) {
    c.fillStyle = gate.progress > 0.85 ? color(1) : color(-1);
    c.fillRect(x(gate) - 6, z(gate) - 1.5, 12, 3);
  }
  if (f.kit) marker(f.kit, "+", 1);
  // The summary shows all deployments up to this event; in motion show
  // just the latest eighteen seconds so the routes never bury the action.
  c.beginPath();
  c.moveTo(x(me), z(me));
  // In a death review the final cross still belongs to this approach,
  // but the next spawn never does.
  const tail = exchange && !me.type ? index - 1 : index;
  let next = tape.frames[tail];
  for (let i = tail; i >= 0; i--) {
    const item = tape.frames[i],
      a = item.positions;
    if (
      exchange
        ? item.time < exchange.start
        : !fullRoute && time - item.time > 18
    )
      break;
    const q = { x: a[0] / 10, z: a[1] / 10 };
    if (!continuous(a, next.positions, 0, next.time - item.time)) {
      if (!fullRoute) break;
      c.moveTo(x(q), z(q));
    } else c.lineTo(x(q), z(q));
    next = item;
  }
  if (fullRoute) {
    c.strokeStyle = "#281c13aa";
    c.lineWidth = 6;
    c.stroke();
  }
  c.strokeStyle = fullRoute ? "#ffd581" : "#ffddaaba";
  c.lineWidth = 3;
  c.stroke();
  for (let i = 1; i < positions.length; i++) {
    const u = positions[i],
      px = x(u),
      py = z(u),
      type = Math.abs(u.type),
      tone = color(u.type);
    if (px < -16 || px > 656 || py < -16 || py > 656) continue;
    if (type === 1 || type === 4) {
      disk(
        px,
        py,
        follow ? 5 : 4,
        tone,
        type === 4 ? gold : ink,
        type === 4 ? 2.4 : 1.4,
      );
    } else {
      c.fillStyle = tone;
      c.strokeStyle = ink;
      c.lineWidth = 2;
      c.beginPath();
      if (type === 3) {
        c.moveTo(px, py - 10);
        c.lineTo(px + 9, py + 7);
        c.lineTo(px, py + 3);
        c.lineTo(px - 9, py + 7);
        c.closePath();
      } else c.rect(px - 6, py - 6, 12, 12);
      c.fill();
      c.stroke();
    }
  }
  let timers = 0;
  for (const q of f.flags) {
    if (q === site) continue;
    marker(q, q.locked || q.state === "off" ? "✓" : q.id, q.owner);
    if (q.state === "armed") {
      disk(x(q), z(q), 18, null, gold, 3);
      if (q.work) {
        c.beginPath();
        c.arc(x(q), z(q), 22, -Math.PI / 2, (q.work * 2 - 0.5) * Math.PI);
        c.strokeStyle = color(-tape.attack);
        c.lineWidth = 5;
        c.stroke();
      }
      if (exchange) {
        // The shot and its origin often cross the terminal. Keep the
        // clock clear of the trajectory, even with several active sites.
        const top = 14 + timers++ * 30;
        c.fillStyle = "#0a1b24ed";
        c.fillRect(532, top, 94, 28);
        c.fillStyle = gold;
        c.font = "bold 16px Arial";
        c.fillText(q.id + "  " + q.left.toFixed(1) + " s", 579, top + 20);
      } else {
        c.fillStyle = gold;
        c.font = "bold 14px Arial";
        c.fillText(Math.ceil(q.left) + " s", x(q), z(q) - 29);
      }
    }
    if (q.contested) disk(x(q), z(q), 18, null, gold, 1.5);
  }
  if (f.signal) {
    const s = f.signal;
    marker(s, s.drop ? "↓" : s.jam ? "×" : "◆", s.team);
    if (s.work) {
      c.beginPath();
      c.arc(x(s), z(s), 19, -Math.PI / 2, (s.work * 2 - 0.5) * Math.PI);
      c.strokeStyle = color(s.team);
      c.lineWidth = 4;
      c.stroke();
    }
  }
  if (f.broadside)
    navalMap(
      c,
      f.broadside,
      (n) => x({ x: n }),
      (n) => z({ z: n }),
      scale,
      2.15,
    );
  c.save();
  c.translate(x(me), z(me));
  c.strokeStyle = ink;
  c.lineWidth = 3;
  c.fillStyle = me.type ? gold : "#85999e";
  if (me.type) {
    c.rotate(Math.PI / 4);
    c.fillRect(-7, -7, 14, 14);
    c.strokeRect(-7, -7, 14, 14);
  } else {
    c.strokeStyle = gold;
    c.beginPath();
    c.moveTo(-6, -6);
    c.lineTo(6, 6);
    c.moveTo(-6, 6);
    c.lineTo(6, -6);
    c.stroke();
  }
  c.restore();
  if (exchange) {
    // Post-match only. A blast's endpoint is the explosion, not the
    // remote operator. A fall has no direction and draws just a ring.
    const current = exchange.selected;
    const hits = exchange.hits;
    c.save();
    for (let i = 0; i <= current; i++) {
      const h = hits[i];
      const active = i === current;
      if (time - h.time > 1.5) continue;
      c.globalAlpha = active ? 1 : 0.23;
      const endX = x(h),
        endY = z(h);
      if (h.from) {
        const startX = x(h.from),
          startY = z(h.from);
        c.save();
        c.translate(startX, startY);
        c.rotate(Math.atan2(endY - startY, endX - startX));
        const d = Math.hypot(endX - startX, endY - startY);
        if (d > 24) {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(d - 11, 0);
          c.strokeStyle = ink;
          c.lineWidth = 5;
          c.stroke();
          c.strokeStyle = "#ff906b";
          c.lineWidth = 2.6;
          c.stroke();
          c.fillStyle = "#ffbf8e";
          c.beginPath();
          c.moveTo(d - 10, 0);
          c.lineTo(d - 22, -6);
          c.lineTo(d - 22, 6);
          c.fill();
        }
        c.restore();
        disk(startX, startY, 6, "#ff906b", ink, 2);
        disk(startX, startY, 10, null, "#ffbe98", 1.5);
      }
      disk(endX, endY, 10, null, "#ffbe98", 2.5);
    }
    c.restore();
    return;
  }
  if (moment.x != null && age >= 0 && age < 3) {
    c.globalAlpha = 1 - age / 3;
    if (moment.personal) {
      c.beginPath();
      c.moveTo(x(moment.personal), z(moment.personal));
      c.lineTo(x(moment), z(moment));
      c.setLineDash([7, 6]);
      c.lineWidth = 2;
      c.strokeStyle = gold;
      c.stroke();
      c.setLineDash([]);
      disk(x(moment), z(moment), 6, color(-1));
    }
    disk(
      x(moment),
      z(moment),
      21 + age * 7,
      null,
      moment.personal ? gold : color(moment.team),
      3,
    );
    c.globalAlpha = 1;
  }
}

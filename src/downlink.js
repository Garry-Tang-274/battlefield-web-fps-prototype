// Optical artillery sight. The live world is drawn once with the game's
// perspective camera looking down. The 2D layer contains instrumentation
// only: the world-space footprint, optical contacts and launch telemetry.
import { clamp, lineOfSight } from "./core.js?rev=20261226-r3";
import { RAINLINE } from "./rainline.js?rev=20261226-r3";
import { BATTERY } from "./barrage.js?rev=20261226-r3";
import {
  altitude,
  span,
  sightPlot,
  reticlePoint,
} from "./salvo-sight.js?rev=20261226-r3";
import { LINK_HP, LINK_TIME } from "./broadside.js?rev=20261226-r3";
import { laneCode, laneName } from "./escort.js?rev=20261226-r3";
import { screened } from "./smoke.js?rev=20261226-r3";

// Local image recognition only. Never mark an obscured body, reveal a
// hidden occupant, tag anyone for allies or attach a rocket to a mover.
export function opticalContact(g, u, aspect) {
  const v = u.chassis;
  if (
    v
      ? !u.enabled || u.destroyed || !u.ai
      : !u.alive || u.passenger || u.insertion
  )
    return null;
  const s = g.rainline.sight;
  const target = {
    x: u.x,
    z: u.z,
    y: u.y + (v ? v.roof + 0.02 : 1.46 - (u.duck || 0)),
  };
  const half = 0.5 * span(s) * (1 - target.y / altitude);
  if (Math.abs(u.x - s.x) > half * aspect || Math.abs(u.z - s.z) > half)
    return null;
  const eye = { x: s.x, y: altitude, z: s.z };
  if (
    screened(g, eye, target) ||
    !lineOfSight(eye, target, u.obstacles ?? g.world.obstacles)
  )
    return null;
  return target;
}

const ink = "#ecfffa",
  mint = "#79f5d7",
  amber = "#ffcc78",
  red = "#ff7756";
function rangeCircle(c, x, y, r, fill, outline) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (outline) {
    c.strokeStyle = outline;
    c.stroke();
  }
}
function stroke(c, x, y, X, Y, color) {
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
function boxCursor(c, x, y, tone, scale = 13) {
  c.save();
  c.translate(x, y);
  c.lineWidth = 2;
  c.strokeStyle = tone;
  c.shadowColor = "#00131b";
  c.shadowBlur = 3;
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(scale - 7, scale);
    c.lineTo(scale, scale);
    c.lineTo(scale, scale - 7);
    c.stroke();
    c.rotate(Math.PI / 2);
  }
  rangeCircle(c, 0, 0, 2, tone);
  c.restore();
}
function contacts(c, g, w, h, project, plot) {
  const s = g.rainline.sight;
  c.save();
  c.lineWidth = 1.7;
  c.shadowBlur = 2;
  c.shadowColor = "#06131b";
  const mark = (u) => {
    const pt = opticalContact(g, u, w / h);
    if (!pt) return;
    const loc = project(pt);
    const extent = u.chassis
      ? Math.abs(Math.cos(u.yaw)) * u.chassis.halfLength +
        Math.abs(Math.sin(u.yaw)) * u.chassis.halfWidth
      : 0.68;
    const d = Math.max(6, (extent * s.zoom * h) / 112);
    const x = loc.x,
      y = loc.y - d - 5;
    if (u.team === 1) {
      stroke(c, x - 4, y + 3, x, y - 1, "#69deff");
      stroke(c, x, y - 1, x + 4, y + 3, "#69deff");
    } else {
      c.fillStyle = "#ff8667";
      c.beginPath();
      c.moveTo(x - 6, y - 6);
      c.lineTo(x, y + 2);
      c.lineTo(x + 6, y - 6);
      c.fill();
      if (u.chassis) stroke(c, x - 7, y - 10, x + 7, y - 10, red);
      if (u.dummy && g.mode === "training") {
        const text = "装甲靶 / TARGET   " + Math.ceil(u.health);
        c.font = "bold 12px system-ui,sans-serif";
        const width = c.measureText(text).width + 18;
        // Keep the plate clear of the burst, including the inner two
        // circles in the top row when the tank is centred.
        const left = clamp(x - width / 2, 12, w - width - 12);
        let top = y - 42 - Math.min(95, (3.8 * h) / span(s));
        const dots = plot.marks.map(project);
        while (
          top > 45 &&
          dots.some(
            (p) =>
              p.x > left - 9 &&
              p.x < left + width + 9 &&
              p.y > top - 10 &&
              p.y < top + 33,
          )
        )
          top -= 32;
        if (top < 45) top = loc.y + d + 44;
        const above = top < y;
        stroke(
          c,
          x,
          above ? y - 13 : loc.y + d + 4,
          x,
          above ? top + 23 : top,
          red + "bc",
        );
        c.fillStyle = "#041a24de";
        c.fillRect(left, top, width, 23);
        c.fillStyle = ink;
        c.fillText(text, left + 9, top + 16);
        c.fillStyle = red;
        c.fillRect(left, top + 21, (width * u.health) / u.chassis.health, 2);
      }
    }
  };
  g.bots.forEach(mark);
  g.world.fleet.forEach(mark);
  // Active masts are broadcasting public objectives on the team map.
  // Aim is still manual; the deadline continues while the rockets fly.
  for (const q of g.broadside?.lanes ?? []) {
    if (q.phase !== "link") continue;
    const { x, y } = project(q);
    if (x < 0 || y < 0 || x > w || y > h) continue;
    const tone = q.side === 1 ? mint : red;
    const r = Math.max(15, ((s.zoom * h) / 112) * 0.86);
    boxCursor(c, x, y, tone, r);
    const text =
      q.id +
      " · " +
      (q.side === 1 ? "守 / DEF " : "断 / CUT ") +
      q.left.toFixed(1) +
      " s";
    c.font = "bold 12px system-ui,sans-serif";
    const width = c.measureText(text).width + 14;
    const l = clamp(x - width / 2, 5, w - width - 5),
      top = y - r - 32;
    c.fillStyle = "#041a24cb";
    c.fillRect(l, top, width, 23);
    c.fillStyle = tone;
    c.fillText(text, l + 7, top + 15);
    c.fillRect(l, top + 21, (width * q.health) / LINK_HP, 2);
  }
  c.restore();
}
// Outline the union of the projected blast circles. Thin streaks
// between widely spaced rockets are less effective than a tight cluster:
// do not fill them in with an oversized pill. This is pre-occlusion.
export function outlineArcs(a, discs) {
  const turn = Math.PI * 2;
  const cuts = [];
  for (const b of discs) {
    if (a === b) continue;
    const dx = b.x - a.x,
      dz = b.y - a.y,
      d = Math.hypot(dx, dz);
    if (d + a.r <= b.r) return [];
    if (d >= a.r + b.r || d + b.r <= a.r) continue;
    const axis = (Math.atan2(dz, dx) + turn) % turn;
    const delta = Math.acos(
      clamp((a.r * a.r + d * d - b.r * b.r) / (2 * d * a.r), -1, 1),
    );
    const lo = axis - delta,
      hi = axis + delta;
    if (lo < 0) cuts.push([lo + turn, turn]);
    if (hi > turn) cuts.push([0, hi - turn]);
    cuts.push([Math.max(0, lo), Math.min(hi, turn)]);
  }
  const arcs = [];
  let cursor = 0;
  for (const [lo, hi] of cuts.sort((a, b) => a[0] - b[0])) {
    if (cursor < lo) arcs.push([cursor, lo]);
    cursor = Math.max(cursor, hi);
  }
  if (cursor < turn) arcs.push([cursor, turn]);
  return arcs;
}
function swath(c, plot, project, px, tone, t) {
  const discs = plot.marks.map((m) => ({
    ...project(m),
    r: (plot.radius * px * altitude) / (altitude - m.y),
  }));
  c.save();
  c.beginPath();
  for (const { x, y, r } of discs) {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, 2 * Math.PI);
  }
  c.fillStyle = tone + "27";
  c.fill();
  c.beginPath();
  for (const a of discs)
    for (const [lo, hi] of outlineArcs(a, discs)) {
      c.moveTo(a.x + a.r * Math.cos(lo), a.y + a.r * Math.sin(lo));
      c.arc(a.x, a.y, a.r, lo, hi);
    }
  c.lineWidth = 4.2;
  c.strokeStyle = "#04171dc9";
  c.stroke();
  c.lineWidth = 2.1;
  c.strokeStyle = tone;
  c.stroke();
  if (plot.sweep) {
    const mid = (i, j) => ({
      x: (discs[i].x + discs[j].x) / 2,
      y: (discs[i].y + discs[j].y) / 2,
    });
    const a = mid(0, 1),
      b = mid(10, 11);
    const size = Math.hypot(b.x - a.x, b.y - a.y);
    c.translate(a.x, a.y);
    c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    c.setLineDash([]);
    c.shadowColor = "#071716";
    c.shadowBlur = 3;
    stroke(c, 0, 0, size, 0, tone + "d7");
    // Moving chevron indicates the order of impacts.
    const x = size * ((t * 0.78) % 1);
    c.lineWidth = 2.7;
    stroke(c, x - 9, -7, x, 0, tone);
    stroke(c, x - 9, 7, x, 0, tone);
  }
  c.restore();
}
function tape(c, w, h, s) {
  const unit = 10 / s.zoom,
    px = (h * unit) / span(s);
  c.save();
  c.translate(w * 0.5, 36);
  c.shadowColor = "#001920";
  c.shadowBlur = 3;
  c.font = "bold 12px Arial";
  c.textAlign = "center";
  for (let i = -4; i <= 4; i++) {
    stroke(c, i * px, -5, i * px, i ? 2 : 6, i ? ink + "a4" : mint);
    if (i !== 4) stroke(c, (i + 0.5) * px, -4, (i + 0.5) * px, -1, ink + "89");
  }
  c.fillStyle = mint;
  c.fillText("N", 0, -11);
  c.fillStyle = ink;
  c.fillText(unit + " m", px, -11);
  c.restore();
}

// A single bearing replaces the old clickable chart. Only public sites
// qualify; never use a bot, a carried case or a personal map pin.
function bearingCue(c, g, w, h) {
  const s = g.rainline.sight;
  let site = s.order?.plot.centre,
    best = Infinity;
  if (!site) {
    const flags = g.mode === "conquest" || g.mode === "breakthrough";
    const points =
      g.broadside?.lanes ?? g.escort?.lanes ?? (flags ? g.world.points : []);
    for (const q of points) {
      if (g.broadside && !["link", "case"].includes(q.phase)) continue;
      if (
        g.mode === "breakthrough" &&
        (g.front ? q.band !== g.stage : q !== points[g.stage])
      )
        continue;
      const d = Math.hypot(q.x - s.x, q.z - s.z);
      if (d < best) {
        site = q;
        best = d;
      }
    }
  }
  if (!site) return;
  const dx = site.x - s.x,
    dz = site.z - s.z;
  const metres = Math.hypot(dx, dz);
  const edge = Math.max((Math.abs(dx) * h) / w, Math.abs(dz)) / span(s);
  if (edge < 0.49 || w < 700 || h < 450) return;
  const scale = (h * 0.5) / (span(s) * edge);
  const y = clamp(h / 2 + dz * scale, 113, h - 140);
  const color = s.order
    ? amber
    : (site.owner ?? site.side) === -1
      ? red
      : (site.owner ?? site.side) === 1
        ? mint
        : ink;
  c.save();
  c.font = "bold 12px system-ui,sans-serif";
  // W / M / E are lane names, not the movement or map hotkeys.
  const label = s.order
    ? "F"
    : site.lane != null
      ? laneName[site.lane + 1] + " " + laneCode[site.lane + 1]
      : site.id;
  const text = label + "   " + Math.round(metres) + " m";
  const half = Math.ceil(c.measureText(text).width / 2) + 17;
  const x = clamp(w / 2 + dx * scale, half + 22, w - half - 22);
  c.translate(x, y);
  c.globalAlpha = clamp((edge - 0.49) * 9, 0, 1);
  c.fillStyle = "#041a24d9";
  c.fillRect(-half, -11, 2 * half, 22);
  c.fillStyle = color;
  c.fillText(text, 25 - half, 4);
  c.translate(12 - half, 0);
  c.rotate(Math.atan2(dz, dx));
  c.beginPath();
  c.moveTo(7, 0);
  c.lineTo(-6, 5);
  c.lineTo(-3, 0);
  c.lineTo(-6, -5);
  c.fill();
  c.restore();
}
function write(el, text) {
  if (el.textContent !== text) el.textContent = text;
}
export function downlinkDisplay(settings) {
  const hud = document.getElementById("hud"),
    canvas = document.getElementById("droneLens");
  const c = canvas.getContext("2d");
  const by = (id) => document.getElementById(id);
  const units = by("tubeRow");
  for (let i = 0; i < RAINLINE.tubes; i++)
    units.appendChild(document.createElement("i"));
  let current = false;
  return function draw(g) {
    const s = g.rainline.sight;
    const live = !!s;
    if (current !== live) {
      current = live;
      hud.classList.toggle("overwatch", live);
      document.body.classList.toggle("piloting", live);
      by("dronePanel").hidden = !live;
    }
    if (!live) return;
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio, 1.5);
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    c.clearRect(0, 0, w, h);
    const { battery, order } = s;
    const source = battery || g.rainline.rack;
    const weapon = battery ? BATTERY : RAINLINE;
    const plot = sightPlot(g);
    const t = g.time;
    const rejected = !order && (s.errorUntil > t || !!plot.reason);
    const tone = rejected ? red : order ? amber : mint;
    const px = h / span(s);
    const project = (q) => {
      const scale = (px * altitude) / (altitude - q.y);
      return { x: w / 2 + (q.x - s.x) * scale, y: h / 2 + (q.z - s.z) * scale };
    };
    // Draw coverage on top of the actual image, not in screen-space
    // distance units. Confirmed hits switch to their true collision points.
    c.save();
    c.lineWidth = 1.1;
    c.setLineDash([8, 7]);
    c.lineDashOffset = -t * 11;
    const home = project(source);
    for (const range of [weapon.min, weapon.max]) {
      rangeCircle(
        c,
        home.x,
        home.y,
        (range * px * altitude) / (altitude - source.y),
        null,
        red + "c8",
      );
    }
    const bracing = battery && order && !order.launched;
    const age = order ? t - (order.ready ?? order.sent) : 0;
    if (!order || age < 0.64) {
      c.globalAlpha = order ? clamp(1 - age / 0.64, 0, 1) : 1;
      swath(c, plot, project, px, tone, t);
      c.globalAlpha = 1;
    }
    c.setLineDash([]);
    let struck = 0,
      next = Infinity;
    for (const [i, m] of plot.marks.entries()) {
      const shot = order?.shots[i],
        done = shot?.impactAt != null;
      const q = project(done ? shot.at : m);
      if (done) {
        struck++;
        const age = t - shot.impactAt;
        const effective = shot.applied > 0;
        if (age < 0.78) {
          c.globalAlpha = 1 - age / 0.78;
          rangeCircle(
            c,
            q.x,
            q.y,
            (1 + age * 9) * px,
            null,
            effective ? mint : amber,
          );
        }
        c.globalAlpha = 1;
        // Leave a compact cross only at rockets that removed health.
        // It stays on the impact, never on the moving unit.
        if (effective) {
          const r = 4 + 5 * Math.max(0, 1 - age / 0.22);
          for (const [width, color] of [
            [3.5, "#042327ce"],
            [1.7, mint],
          ]) {
            c.lineWidth = width;
            stroke(c, q.x - r, q.y - r, q.x + r, q.y + r, color);
            stroke(c, q.x - r, q.y + r, q.x + r, q.y - r, color);
          }
          c.lineWidth = 1.1;
        } else rangeCircle(c, q.x, q.y, 2.5, amber + "a9");
      } else {
        const left = shot ? shot.start + shot.duration - t : Infinity;
        next = Math.min(next, left);
        const color = left < 0.58 ? red : shot?.airborne ? amber : tone;
        if (left < 0.72)
          rangeCircle(
            c,
            q.x,
            q.y,
            (plot.radius * px * altitude) / (altitude - m.y),
            color + "0c",
            color + "63",
          );
        c.lineWidth = 1.6;
        const dot = clamp(px * 0.4, 3.5, 6);
        rangeCircle(c, q.x, q.y, dot + 1.4, "#041b22dc");
        rangeCircle(
          c,
          q.x,
          q.y,
          dot,
          shot?.airborne ? color : "#091e22ba",
          color,
        );
        if (!shot && plot.sweep && i === 0)
          rangeCircle(c, q.x, q.y, dot + 4, null, tone);
        c.lineWidth = 1.1;
        if (left < 0.58)
          rangeCircle(c, q.x, q.y, Math.max(4, left * px * 9), null, red);
      }
    }
    if (!order) {
      const centre = project(reticlePoint(s));
      boxCursor(c, centre.x, centre.y, tone, 15);
    }
    c.restore();
    contacts(c, g, w, h, project, plot);
    tape(c, w, h, s);
    bearingCue(c, g, w, h);
    const count = weapon.tubes;
    const fired = order?.fired ?? (battery?.power.charge < 1 ? count : 0);
    const n = count - fired;
    const phase = bracing
      ? "架设 / BRACING　" + Math.round(battery.brace * 100) + "%"
      : order
        ? struck === count
          ? "覆盖完成 / COMPLETE"
          : struck
            ? "落弹 / IMPACTS　" + struck + " / " + count
            : n
              ? "连续发射 / FIRING"
              : "飞行中 / IN FLIGHT"
        : plot.sweep
          ? "扫射 / SWEEP　" + Math.round(plot.span) + " m"
          : plot.line
            ? "横列覆盖 / LINE"
            : "集中覆盖 / AREA";
    const status = by("droneStatus");
    write(status, phase);
    status.classList.toggle("invalid", rejected);
    status.classList.toggle("ready", !rejected && !order);
    write(by("droneWeapon"), battery ? "暴雨　SQUALL" : "雷幕　RL-12");
    write(by("droneCount"), String(n).padStart(2, "0"));
    write(by("droneCapacity"), "/ " + count);
    write(by("droneZoom"), s.zoom + "×");
    write(by("droneRange"), Math.round(plot.metres) + " m");
    const eta = bracing
      ? order.ready + order.flight - t
      : next !== Infinity
        ? next
        : order
          ? 0
          : plot.eta;
    write(by("droneETA"), rejected ? "—" : Math.max(0, eta).toFixed(1) + " s");
    const pos = plot.centre;
    write(
      by("droneCoord"),
      "X " + Math.round(pos.x) + "   Z " + Math.round(pos.z),
    );
    write(by("droneUnit"), battery ? "耐久 / HULL" : "生命 / HP");
    write(by("droneLife"), String(Math.ceil((battery || g.player).health)));
    for (let i = 0; i < units.children.length; i++) {
      const cell = units.children[i];
      cell.hidden = i >= count;
      cell.classList.toggle("spent", i < fired);
      cell.classList.toggle("effective", order?.shots[i]?.applied > 0);
    }
    const drill = !battery && g.course?.rocket && !!g.course.current;
    const warning = by("droneBlocked");
    warning.hidden = !rejected;
    if (rejected) write(warning, s.errorUntil > t ? s.error : plot.reason);
    by("droneFireHint").hidden = rejected || !!order || !!drill;
    by("droneDrillHint").hidden = rejected || !!order || !drill;
    by("dronePassed").hidden = !(
      !battery &&
      order &&
      g.course?.rocket &&
      !g.course.current &&
      !g.course.skipped &&
      g.course.changed >= order.sent
    );
    by("droneSweepHint").hidden = !!order || !s.sweep;
    by("droneBraceHint").hidden = !bracing;
    by("droneFlightHint").hidden = !order || !!bracing || struck > 0;
    by("droneLookHint").hidden = !order;
    by("droneAimHint").hidden = !!order;
    const hit = by("droneHitReport");
    hit.hidden = struck === 0;
    if (struck)
      write(
        hit,
        "有效命中 / HITS　" +
          order.hits +
          " / " +
          struck +
          (settings.hitValues
            ? "　·　总伤害 / TOTAL　" + Math.round(order.damage)
            : ""),
      );
  };
}

// Optical artillery sight. The live world is drawn once with the game's
// perspective camera looking down. The 2D layer contains instrumentation
// only: drag marks, timing, range rings and a north-up locator.
import {
  castWorld,
  clamp,
  lineOfSight,
  surfaceHeight,
} from "./core.js?rev=20261226-r1";
import { chartSpan, WATER } from "./theatre.js?rev=20261226-r1";
import { RAINLINE, aimRainline } from "./rainline.js?rev=20261226-r1";
import { LINK_HP, LINK_TIME } from "./broadside.js?rev=20261226-r1";

import { screened } from "./smoke.js?rev=20261226-r1";
const altitude = 108;
const span = (s) => 112 / s.zoom;
const floor = (x, z) => Math.max(WATER, surfaceHeight(x, z));
export function flightCamera(g, camera) {
  const s = g.rainline.sight;
  camera.position.set(s.x, altitude, s.z);
  camera.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
  camera.fov = (Math.atan(span(s) / (2 * altitude)) * 360) / Math.PI;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export function pointUnder(g, aspect) {
  const s = g.rainline.sight;
  const x = (s.u - 0.5) * span(s) * aspect,
    z = (s.v - 0.5) * span(s);
  const d = Math.hypot(x, z, altitude);
  const dir = { x: x / d, y: -altitude / d, z: z / d };
  const hit = castWorld(
    { x: s.x, y: altitude, z: s.z },
    dir,
    g.world.obstacles,
    d * 1.12,
    0,
    floor,
  );
  const t = (hit?.distance ?? d) / d;
  return { x: s.x + x * t, z: s.z + z * t, y: altitude * (1 - t) };
}
export function zoomDrone(g, aspect, direction) {
  const s = g.rainline.sight;
  if (!s?.live || !direction) return;
  const old = pointUnder(g, aspect);
  s.zoom = clamp(s.zoom * (direction > 0 ? 2 : 0.5), 1, 4);
  const t = span(s) * (1 - old.y / altitude),
    limit = g.world.limit;
  s.x = clamp(old.x - (s.u - 0.5) * t * aspect, -limit, limit);
  s.z = clamp(old.z - (s.v - 0.5) * t, -limit, limit);
}
// Recall the last order even after reloading. Zoom out only if needed
// to show both ends, with room for the blast edges.
export function focusOrder(g, aspect) {
  const { sight: s, lastPlot: plot } = g.rainline;
  if (!s?.live || s.drag || !plot) return false;
  const { x, z } = plot.centre;
  s.x = x;
  s.z = z;
  for (const m of plot.marks) {
    const reach = Math.max(
      (Math.abs(m.x - x) + RAINLINE.radius) / aspect,
      Math.abs(m.z - z) + RAINLINE.radius,
    );
    while (s.zoom > 1 && reach > span(s) * 0.45 * (1 - m.y / altitude))
      s.zoom *= 0.5;
  }
  s.errorUntil = 0;
  return true;
}
export function moveCursor(s, e, locked, w, h) {
  if (!s.live) return;
  if (locked) {
    if (e.type !== "mousemove") return;
    s.u = clamp(s.u + e.movementX / w, 0, 1);
    s.v = clamp(s.v + e.movementY / h, 0, 1);
  } else {
    s.u = clamp(e.clientX / w, 0, 1);
    s.v = clamp(e.clientY / h, 0, 1);
  }
}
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
function locator(g, w, h) {
  const size = Math.min(191, Math.floor(Math.min(w * 0.154, h * 0.22)));
  if (size < 88) return null;
  const scale = size / (2 * chartSpan(g.teamSize > 6));
  return { size, scale, cx: 31 + size * 0.5, cy: h - 31 - size * 0.5 };
}
// Reserve the inset for fast camera travel. An input over the map must
// never spend the salvo on terrain that is hidden beneath the inset.
export function mapTarget(g, w, h) {
  const s = g.rainline.sight,
    box = locator(g, w, h);
  if (!s?.live || !box) return null;
  const { size, scale, cx, cy } = box;
  const dx = s.u * w - cx,
    dz = s.v * h - cy;
  if (Math.max(Math.abs(dx), Math.abs(dz)) > size * 0.5 + 1) return null;
  const limit = g.world.limit;
  return {
    x: clamp(dx / scale, -limit, limit),
    z: clamp(dz / scale, -limit, limit),
  };
}
function locate(c, chart, g, s, rack, w, h, hover) {
  const box = locator(g, w, h);
  if (!box || !chart) return;
  const { size, scale, cx, cy } = box;
  c.save();
  c.translate(cx, cy);
  c.strokeStyle = hover ? mint : "#bfe7dfad";
  c.strokeRect(-size * 0.5 - 1, -size * 0.5 - 1, size + 2, size + 2);
  if (size >= 112) {
    c.font = "bold 11px system-ui,sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#041921d1";
    c.fillRect(-size * 0.5 - 1, -size * 0.5 - 22, size + 2, 20);
    c.fillStyle = hover ? mint : ink;
    c.fillText(
      s.drag ? "松开取消 / CANCEL" : "点击转场 / RELOCATE",
      0,
      -size * 0.5 - 8,
    );
    if (g.rainline.lastPlot && !s.drag) {
      c.fillStyle = "#041921d1";
      c.fillRect(-size * 0.5 - 1, size * 0.5 + 2, size + 2, 19);
      c.fillStyle = amber;
      c.fillText("F  回看落区 / FOCUS", 0, size * 0.5 + 15);
    }
  }
  c.beginPath();
  c.rect(-size * 0.5, -size * 0.5, size, size);
  c.clip();
  c.drawImage(chart, -size * 0.5, -size * 0.5, size, size);
  c.fillStyle = "#081c2388";
  c.fillRect(-size * 0.5, -size * 0.5, size, size);
  c.setLineDash([3, 4]);
  for (const radius of [RAINLINE.min, RAINLINE.max])
    rangeCircle(
      c,
      rack.x * scale,
      rack.z * scale,
      radius * scale,
      null,
      amber + "8a",
    );
  c.setLineDash([]);
  for (const q of g.broadside?.lanes ?? g.escort?.lanes ?? g.world.points) {
    if (
      g.mode === "training" ||
      (g.mode === "breakthrough" && g.teamSize > 6 && q.band !== g.stage)
    )
      continue;
    const color =
      (q.owner ?? q.side) === 1 ? mint : (q.owner ?? q.side) === -1 ? red : ink;
    rangeCircle(c, q.x * scale, q.z * scale, 3.2, color, "#083347");
    if (g.broadside && q.phase === "link") {
      c.beginPath();
      c.arc(
        q.x * scale,
        q.z * scale,
        7,
        -Math.PI * 0.5,
        ((q.left / LINK_TIME) * 2 - 0.5) * Math.PI,
      );
      c.lineWidth = 2;
      c.strokeStyle = color;
      c.stroke();
      c.lineWidth = 1;
    }
  }
  if (g.guide?.pin)
    rangeCircle(
      c,
      g.guide.pin.at.x * scale,
      g.guide.pin.at.z * scale,
      3,
      amber,
      ink,
    );
  if (rack.plot) {
    for (const m of rack.plot.marks)
      rangeCircle(c, m.x * scale, m.z * scale, 1.6, amber);
  } else if (g.rainline.lastPlot) {
    const p = g.rainline.lastPlot.centre;
    rangeCircle(c, p.x * scale, p.z * scale, 5, null, amber);
  }
  stroke(
    c,
    rack.x * scale,
    rack.z * scale,
    s.x * scale,
    s.z * scale,
    ink + "84",
  );
  rangeCircle(c, rack.x * scale, rack.z * scale, 4, mint, "#122125");
  const view = span(s) * scale;
  c.translate(s.x * scale, s.z * scale);
  c.fillStyle = amber + "16";
  c.strokeStyle = amber;
  c.fillRect(((-view * w) / h) * 0.5, -view * 0.5, (view * w) / h, view);
  c.strokeRect(((-view * w) / h) * 0.5, -view * 0.5, (view * w) / h, view);
  c.restore();
  if (hover) boxCursor(c, s.u * w, s.v * h, s.drag ? red : mint, 10);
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
function contacts(c, g, w, h, project) {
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
      if (u.dummy && g.course?.rocket) {
        const text = "装甲靶 / TARGET   " + Math.ceil(u.health);
        c.font = "bold 12px system-ui,sans-serif";
        const width = c.measureText(text).width + 18;
        c.fillStyle = "#041a24de";
        c.fillRect(x - width / 2, y - 41, width, 23);
        c.fillStyle = ink;
        c.fillText(text, x - width / 2 + 9, y - 25);
        c.fillStyle = red;
        c.fillRect(
          x - width / 2,
          y - 20,
          (width * u.health) / u.chassis.health,
          2,
        );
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
// Outline the union of the twelve projected blast circles. Thin streaks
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
    r: (RAINLINE.radius * px * altitude) / (altitude - m.y),
  }));
  c.save();
  c.beginPath();
  for (const { x, y, r } of discs) {
    c.moveTo(x + r, y);
    c.arc(x, y, r, 0, 2 * Math.PI);
  }
  c.fillStyle = tone + "17";
  c.fill();
  c.beginPath();
  for (const a of discs)
    for (const [lo, hi] of outlineArcs(a, discs)) {
      c.moveTo(a.x + a.r * Math.cos(lo), a.y + a.r * Math.sin(lo));
      c.arc(a.x, a.y, a.r, lo, hi);
    }
  c.lineWidth = 1.65;
  c.strokeStyle = tone + "db";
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
  return function draw(g, chart) {
    const { sight: s, rack } = g.rainline;
    const live = !!s?.live;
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
    const hover = chart && mapTarget(g, w, h);
    const at = pointUnder(g, w / h),
      t = g.time;
    const plot = rack.plot ?? aimRainline(g, s.drag ?? at, at);
    const tone = plot.reason ? red : rack.shots ? amber : mint;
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
    const home = project({ ...rack, y: rack.y });
    for (const range of [RAINLINE.min, RAINLINE.max]) {
      rangeCircle(
        c,
        home.x,
        home.y,
        (range * px * altitude) / (altitude - rack.y),
        null,
        red + "c8",
      );
    }
    if (!rack.shots && !hover) swath(c, plot, project, px, tone, t);
    c.setLineDash([]);
    let struck = 0,
      next = Infinity;
    for (const [i, m] of plot.marks.entries()) {
      if (hover && !rack.shots) break;
      const shot = rack.shots?.[i],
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
            RAINLINE.radius * px,
            color + "0c",
            color + "63",
          );
        c.lineWidth = 1.6;
        const dot = clamp(px * 0.4, 3.4, 6);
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
    if (!rack.shots && !hover) {
      if (s.drag) {
        const a = project(s.drag);
        boxCursor(c, a.x, a.y, ink, 9);
      }
      boxCursor(c, s.u * w, s.v * h, tone);
    }
    c.restore();
    contacts(c, g, w, h, project);
    tape(c, w, h, s);
    locate(c, chart, g, s, rack, w, h, hover);
    if (rack.shots && !hover) boxCursor(c, s.u * w, s.v * h, ink + "97", 8);
    const n = RAINLINE.tubes - rack.fired;
    const phase =
      hover && !rack.shots
        ? s.drag
          ? "取消 / CANCEL"
          : "移镜 / RELOCATE"
        : s.errorUntil > t
          ? s.error
          : plot.reason ||
            (rack.shots
              ? struck === RAINLINE.tubes
                ? "覆盖完成 / COMPLETE"
                : struck > 0
                  ? "落弹 / IMPACTS　" + struck + " / 12"
                  : n
                    ? "连续发射 / FIRING"
                    : "飞行中 / IN FLIGHT"
              : plot.sweep
                ? "沿线覆盖 / SWEEP　" + Math.round(plot.span) + " m"
                : "集中覆盖 / AREA");
    const status = by("droneStatus");
    write(status, phase);
    status.classList.toggle(
      "invalid",
      !hover && (!!plot.reason || s.errorUntil > t),
    );
    write(by("droneCount"), String(n).padStart(2, "0"));
    write(by("droneZoom"), s.zoom + "×");
    write(
      by("droneRange"),
      hover && !rack.shots ? "—" : Math.round(plot.metres) + " m",
    );
    write(
      by("droneETA"),
      !rack.shots && (hover || plot.reason)
        ? "—"
        : (next === Infinity
            ? rack.shots
              ? 0
              : plot.eta
            : Math.max(0, next)
          ).toFixed(1) + " s",
    );
    write(by("droneCoord"), "X " + Math.round(s.x) + "   Z " + Math.round(s.z));
    write(by("droneLife"), String(Math.ceil(g.player.health)));
    for (let i = 0; i < RAINLINE.tubes; i++) {
      units.children[i].classList.toggle("spent", i < rack.fired);
      units.children[i].classList.toggle(
        "effective",
        rack.shots?.[i].applied > 0,
      );
    }
    const drill = g.course?.rocket && !!g.course.current;
    by("droneFireHint").hidden = !!rack.shots || !!s.drag || !!drill;
    by("droneDrillHint").hidden = !!rack.shots || !!s.drag || !drill;
    by("dronePassed").hidden = !(
      rack.shots &&
      g.course?.rocket &&
      !g.course.current &&
      !g.course.skipped &&
      g.course.changed >= rack.sent
    );
    by("droneDragHint").hidden = !s.drag;
    by("droneFlightHint").hidden = !rack.shots || struck > 0;
    const hit = by("droneHitReport");
    hit.hidden = struck === 0;
    if (struck)
      write(
        hit,
        "有效命中 / HITS　" +
          rack.hits +
          " / " +
          struck +
          (settings.hitValues
            ? "　·　总伤害 / TOTAL　" + Math.round(rack.damage)
            : ""),
      );
  };
}

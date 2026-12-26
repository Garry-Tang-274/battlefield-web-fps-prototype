import {
  beforeTime,
  readTrace,
  continuous,
  featuredMoments,
} from "./battle-trace.js?rev=20261226-r2";
import { chartSpan } from "./theatre.js?rev=20261226-r2";
import { navalMap } from "./naval-map.js?rev=20261226-r2";
import { clamp } from "./core.js?rev=20261226-r2";
import { MODES } from "./modes.js?rev=20261226-r2";
import { BLACKOUT } from "./blackout.js?rev=20261226-r2";
import { formatTime } from "./match-ui.js?rev=20261226-r2";

const $ = (id) => document.getElementById(id);
const gold = "#ffdb96",
  ink = "#10232a";
const color = (team) => (team > 0 ? "#82f5e3" : team < 0 ? "#ff896c" : gold);
const elapsed = (t) => formatTime(Math.floor(t + 1e-5));

function draw(
  c,
  chart,
  tape,
  state,
  follow,
  moment,
  time,
  paused,
  fullRoute = false,
) {
  const { frame: f, positions, index } = state,
    me = positions[0];
  const age = time - moment.time;
  const span = chartSpan(tape.size > 6);
  // Keep both ends of a selected highlight in frame, even at long range.
  const pair = follow && paused && moment.personal && age < 0.05;
  const reach = !follow
    ? span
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
  const cx = clamp(
      pair ? (moment.personal.x + moment.x) / 2 : me.x,
      -edge,
      edge,
    ),
    cz = clamp(pair ? (moment.personal.z + moment.z) / 2 : me.z, -edge, edge);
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
  let next = f;
  for (let i = index; i >= 0; i--) {
    const item = tape.frames[i],
      a = item.positions;
    if (!fullRoute && time - item.time > 18) break;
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
  for (const q of f.flags) {
    marker(q, q.locked || q.state === "off" ? "✓" : q.id, q.owner);
    if (q.state === "armed") {
      disk(x(q), z(q), 18, null, gold, 3);
      c.fillStyle = gold;
      c.font = "bold 13px Arial";
      c.fillText(Math.ceil(q.left) + " s", x(q), z(q) - 23);
    }
    if (q.contested) disk(x(q), z(q), 18, null, gold, 1.5);
  }
  if (f.signal) marker(f.signal, "◆", f.signal.team);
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

export function createDebrief() {
  const root = $("reviewScreen"),
    open = $("reviewButton"),
    list = $("traceMoments"),
    seek = $("traceSeek"),
    play = $("tracePlay"),
    speed = $("traceSpeed"),
    focus = $("traceFollow"),
    clock = $("traceClock"),
    report = $("endScreen");
  const c = $("traceChart").getContext("2d");
  c.scale(2, 2);
  let tape,
    chart,
    playing = false,
    rate = 8,
    time = 0,
    selected = -1,
    follow = false;

  function pause(stop = true) {
    playing = !stop;
    play.textContent = playing ? "Ⅱ　暂停 / PAUSE" : "▶　播放 / PLAY";
  }
  function render(t, pick) {
    time = clamp(t, 0, tape.duration);
    if (time === tape.duration) pause();
    seek.value = time;
    clock.textContent = elapsed(time) + " / " + elapsed(tape.duration);
    const next = pick ?? beforeTime(tape.events, time);
    if (next !== selected) {
      list.children[selected]?.removeAttribute("aria-current");
      const row = list.children[next];
      row.setAttribute("aria-current", "true");
      if (!list.matches(":hover"))
        list.scrollTop =
          row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
      selected = next;
    }
    const state = readTrace(tape, time),
      f = state.frame;
    draw(c, chart, tape, state, follow, tape.events[selected], time, !playing);
    const total =
      tape.mode === "breakthrough"
        ? (tape.attack === 1
            ? "我方突破 / OUR LINES　"
            : "敌方突破 / THEIR LINES　") +
          f.stage +
          " / " +
          tape.lines
        : f.sprint && f.blue === f.red
          ? Math.floor(f.sprint.blue) +
            " m　:　" +
            Math.floor(f.sprint.red) +
            " m"
          : f.blue + "　:　" + f.red;
    const stats =
      "K / D　" +
      f.kills +
      " / " +
      f.deaths +
      "　　　 得分 / SCORE　" +
      f.score;
    if ($("traceTotals").textContent !== total) {
      const sides = total.split("　:　");
      if (sides.length === 2) {
        const left = document.createElement("span"),
          right = document.createElement("span");
        left.textContent = sides[0];
        right.textContent = sides[1];
        $("traceTotals").replaceChildren(left, "　:　", right);
      } else $("traceTotals").textContent = total;
    }
    if ($("tracePersonal").textContent !== stats)
      $("tracePersonal").textContent = stats;
  }
  function choose(t, index) {
    pause();
    render(t, index);
  }
  function toggle() {
    if (time >= tape.duration) render(0);
    pause(playing);
  }
  let returnTo = open;
  function close() {
    pause();
    root.classList.add("hidden");
    report.classList.remove("hidden");
    returnTo.focus({ preventScroll: true });
  }
  function zoom(value) {
    follow = value;
    focus.setAttribute("aria-pressed", String(follow));
    focus.textContent = follow ? "⊞　全图 / OVERVIEW" : "◎　跟随我 / FOLLOW";
  }
  function eventRow(m) {
    const row = document.createElement("button"),
      when = document.createElement("time"),
      title = document.createElement("span"),
      detail = document.createElement("b");
    when.textContent = elapsed(m.time);
    title.textContent = m.label;
    detail.textContent = m.detail;
    row.style.setProperty("--team", color(m.team));
    row.append(when, title, detail);
    return row;
  }
  function prepare(index) {
    const bar = $("traceMarks").getContext("2d");
    bar.clearRect(0, 0, 1600, 16);
    list.replaceChildren(
      ...tape.events.map((m, i) => {
        const row = eventRow(m);
        row.onclick = () => choose(m.time, i);
        bar.fillStyle = color(m.team);
        bar.fillRect(
          2 + (m.time / Math.max(tape.duration, 0.001)) * 1592,
          0,
          4,
          16,
        );
        return row;
      }),
    );
    $("traceMatch").textContent =
      tape.map +
      "　·　" +
      (tape.blackout ? BLACKOUT : MODES[tape.mode].title) +
      "　·　" +
      tape.size +
      " v " +
      tape.size;
    seek.max = tape.duration;
    selected = -1;
    rate = 8;
    speed.textContent = "8×";
    if (index == null) {
      zoom(false);
      render(0);
      pause(false);
    } else {
      const moment = tape.events[index];
      zoom(!!moment.personal || ["rescue", "down"].includes(moment.cue));
      choose(moment.time, index);
    }
  }
  function show(button, index) {
    returnTo = button;
    report.classList.add("hidden");
    root.classList.remove("hidden");
    prepare(index);
    play.focus({ preventScroll: true });
  }
  open.onclick = () => show(open);

  const stamps = $("resultMoments");
  let lastPreview;
  function preview(index) {
    if (!tape || lastPreview === index) return;
    lastPreview = index;
    const map = $("resultChart").getContext("2d");
    map.setTransform(1.5, 0, 0, 1.5, 0, 0);
    const event = tape.events[index ?? tape.events.length - 1];
    const t = event.time;
    $("resultClock").textContent =
      (index == null ? "终局 / END　" : "") + elapsed(t);
    draw(map, chart, tape, readTrace(tape, t), false, event, t, true, true);
  }
  function summary() {
    lastPreview = null;
    stamps.replaceChildren();
    $("resultReel").hidden = $("resultMap").hidden = !tape;
    if (!tape) return;
    $("resultArea").textContent = tape.map;
    for (const index of featuredMoments(tape.events)) {
      const row = eventRow(tape.events[index]);
      row.onclick = () => show(row, index);
      row.onfocus = row.onmousemove = () => preview(index);
      row.onblur = row.onmouseleave = () => preview();
      stamps.append(row);
    }
    preview();
  }
  $("traceClose").onclick = $("traceBack").onclick = close;
  seek.oninput = () => choose(Number(seek.value));
  focus.onclick = () => {
    zoom(!follow);
    render(time, selected);
  };
  play.onclick = toggle;
  speed.onclick = () => {
    rate = rate === 16 ? 1 : rate * 2;
    speed.textContent = rate + "×";
  };
  return {
    get active() {
      return !root.classList.contains("hidden");
    },
    bind(record, survey) {
      tape = record;
      chart = survey;
      open.hidden = !record;
      list.replaceChildren();
      returnTo = open;
      summary();
    },
    key(e) {
      if (e.code === "Escape" || e.code === "KeyP") close();
      else if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        choose(time + (e.code === "ArrowLeft" ? -5 : 5));
      }
    },
    update(dt) {
      if (playing && !document.hidden) render(time + dt * rate);
    },
  };
}

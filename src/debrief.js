import {
  beforeTime,
  readTrace,
  featuredMoments,
  exchangeView,
} from "./battle-trace.js?rev=20261229-r4";
import { chartSpan } from "./theatre.js?rev=20261229-r4";
import { drawTrace, color } from "./trace-chart.js?rev=20261229-r4";
import { clamp } from "./core.js?rev=20261229-r4";
import { MODES } from "./modes.js?rev=20261229-r4";
import { blackoutTitle, CLEAR_SECONDS } from "./blackout.js?rev=20261229-r4";
import { formatTime } from "./match-ui.js?rev=20261229-r4";

const $ = (id) => document.getElementById(id);
const elapsed = (t) => formatTime(Math.floor(t + 1e-5));

export function createDebrief() {
  const root = $("reviewScreen"),
    open = $("reviewButton"),
    list = $("traceMoments"),
    seek = $("traceSeek"),
    play = $("tracePlay"),
    speed = $("traceSpeed"),
    focus = $("traceFollow"),
    review = $("traceExchange"),
    clock = $("traceClock"),
    report = $("endScreen");
  const c = $("traceChart").getContext("2d");
  c.scale(2, 2);
  let tape,
    chart,
    exchange = null,
    playing = false,
    rate = 8,
    time = 0,
    selected = -1,
    follow = false;

  function pause(stop = true) {
    playing = !stop;
    play.textContent = playing ? "Ⅱ　暂停 / PAUSE" : "▶　播放 / PLAY";
  }
  function centreRow() {
    const row = list.children[selected];
    if (row)
      list.scrollTop =
        row.offsetTop - (list.clientHeight - row.offsetHeight) / 2;
  }
  new ResizeObserver(centreRow).observe(list);
  function render(t, pick) {
    const end = exchange?.end ?? tape.duration;
    time = clamp(t, exchange?.start ?? 0, end);
    if (time === end) pause();
    seek.value = time;
    clock.textContent = exchange
      ? (time - exchange.start).toFixed(2) +
        " / " +
        (end - exchange.start).toFixed(2) +
        " s"
      : tape.lastLight
        ? time.toFixed(2) + " / " + end.toFixed(2) + " s"
        : elapsed(time) + " / " + elapsed(end);
    const next = pick ?? beforeTime(exchange?.hits ?? tape.events, time);
    if (next !== selected) {
      list.children[selected]?.removeAttribute("aria-current");
      const row = list.children[next];
      row?.setAttribute("aria-current", "true");
      selected = next;
      if (!list.matches(":hover") || (exchange && !playing)) centreRow();
    }
    const state = readTrace(tape, time),
      f = state.frame;
    if (exchange) {
      exchange.selected = selected;
      drawTrace(
        c,
        chart,
        tape,
        state,
        follow,
        tape.events[exchange.index],
        time,
        !playing,
        false,
        exchange,
      );
      const last = exchange.hits[selected];
      const line = last
        ? last.name + "　·　" + last.weapon
        : "首次受击前 / BEFORE CONTACT";
      if ($("tracePersonal").textContent !== line)
        $("tracePersonal").textContent = line;
      return;
    }
    drawTrace(
      c,
      chart,
      tape,
      state,
      follow,
      tape.events[selected],
      time,
      !playing,
    );
    const total = tape.lastLight
      ? f.flags[0]?.state === "armed"
        ? "C · 断电 / CUT IN　" + f.flags[0].left.toFixed(1) + " s"
        : f.flags[0]?.state === "off"
          ? "C · 已断电 / OFFLINE"
          : "C · 恢复供电 / RESTORED"
      : tape.mode === "breakthrough"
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
      (tape.lastLight && f.flags[0].state === "armed"
        ? "抢修 / FIX　" + Math.floor(f.flags[0].work * 100 + 1e-7) + "%　　 "
        : "") +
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
    if (time >= (exchange?.end ?? tape.duration)) render(exchange?.start ?? 0);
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
    focus.textContent = follow
      ? "⊞　全图 / MAP"
      : exchange
        ? "◎　交火 / FOCUS"
        : "◎　跟随我 / FOLLOW";
  }
  function eventRow(m) {
    const row = document.createElement("button"),
      when = document.createElement("time"),
      title = document.createElement("span"),
      detail = document.createElement("b");
    when.textContent = tape.lastLight
      ? m.time.toFixed(2) + " s"
      : elapsed(m.time);
    title.textContent = m.exchange ? m.label + "　↗" : m.label;
    if (m.exchange)
      row.title = "查看阵亡前的受击记录 / Inspect incoming damage";
    detail.textContent = m.detail;
    row.style.setProperty("--team", color(m.team));
    row.append(when, title, detail);
    return row;
  }
  function reviewHits(index, autoplay) {
    const clip = tape.events[index].exchange;
    exchange = {
      ...clip,
      index,
      rate,
      follow,
      view: exchangeView(tape, clip, chartSpan(tape.size > 6)),
    };
    const { start, end, hits } = clip;
    root.classList.remove("last-light");
    root.classList.add("hit-review");
    review.textContent = "←　退出 / BACK";
    $("traceTotals").textContent = "受击回看 / HITS　" + hits.length;
    const strip = $("traceMarks");
    strip.height = 36;
    const bar = strip.getContext("2d");
    const scale = (strip.width - 5) / Math.max(end - start, 0.001);
    list.replaceChildren(
      ...hits.map((h, i) => {
        const row = document.createElement("button");
        const when = document.createElement("time");
        when.textContent = (h.time - end).toFixed(2) + " s";
        const title = document.createElement("span");
        const detail = document.createElement("small");
        const where = h.bearing ? h.bearing + " · " + h.distance + " m" : "";
        detail.textContent = [
          where,
          h.head ? "头部 / HEAD" : "",
          h.through ? "穿透 / PEN" : "",
        ]
          .filter(Boolean)
          .join("　");
        title.append(h.weapon, detail);
        const loss = document.createElement("b");
        loss.textContent = "−" + (h.hpLoss || "<1");
        const hp = document.createElement("small");
        hp.textContent = Math.ceil(h.health) + " HP";
        loss.append(hp);
        row.append(when, title, loss);
        row.title = h.name + " · " + h.weapon;
        row.onclick = () => choose(h.time, i);
        const height = 6 + Math.min(30, h.damage * 0.55);
        bar.fillStyle = h.health ? "#ffb18c" : "#ff785f";
        bar.fillRect((h.time - start) * scale, 36 - height, 5, height);
        return row;
      }),
    );
    selected = -1;
    rate = 1;
    speed.textContent = "1×";
    seek.min = start;
    seek.max = end;
    zoom(true);
    choose(autoplay ? start : end);
    if (autoplay && end > start) pause(false);
  }
  function returnToMatch() {
    const old = exchange;
    prepare(old.index);
    rate = old.rate;
    speed.textContent = rate + "×";
    zoom(old.follow);
    choose(time, old.index);
  }
  function prepare(index) {
    exchange = null;
    root.classList.remove("hit-review");
    review.hidden = !tape.events.some((m) => m.exchange);
    review.textContent = "▶　受击回看 / HITS";
    root.classList.toggle("last-light", tape.lastLight);
    const strip = $("traceMarks");
    strip.height = tape.lastLight ? 56 : 16;
    const bar = strip.getContext("2d");
    const width = strip.width / Math.max(tape.duration, 0.001);
    // Each slope lasts exactly as long as the corresponding hold. A lost
    // attempt ends vertically; two operators can never combine their work.
    if (tape.lastLight) {
      const tone = color(-tape.attack);
      bar.fillStyle = tone + "22";
      bar.fillRect(0, 0, strip.width, 40);
      for (const { end, work } of tape.repairs) {
        const start = (end - CLEAR_SECONDS * work) * width;
        bar.beginPath();
        bar.moveTo(start, 40);
        bar.lineTo(end * width, 40 * (1 - work));
        bar.lineTo(end * width, 40);
        bar.fillStyle = tone + "55";
        bar.fill();
        bar.strokeStyle = tone;
        bar.lineWidth = 2.8;
        bar.stroke();
      }
    }
    list.replaceChildren(
      ...tape.events.map((m, i) => {
        const row = eventRow(m);
        row.onclick = () =>
          m.exchange ? reviewHits(i, false) : choose(m.time, i);
        bar.fillStyle = color(m.team);
        bar.fillRect(
          clamp(m.time * width, 0, strip.width - 4),
          strip.height - 16,
          4,
          16,
        );
        return row;
      }),
    );
    $("traceMatch").textContent =
      tape.map +
      "　·　" +
      (tape.blackout ? blackoutTitle(tape) : MODES[tape.mode].title) +
      "　·　" +
      tape.size +
      " v " +
      tape.size;
    seek.min = 0;
    seek.max = tape.duration;
    selected = -1;
    rate = tape.lastLight ? 1 : 8;
    speed.textContent = rate + "×";
    if (index == null) {
      zoom(tape.lastLight);
      render(0);
      pause(false);
    } else {
      const moment = tape.events[index];
      zoom(
        tape.lastLight ||
          !!moment.personal ||
          ["rescue", "down"].includes(moment.cue),
      );
      choose(moment.time, index);
    }
  }
  function show(button, index) {
    returnTo = button;
    report.classList.add("hidden");
    root.classList.remove("hidden");
    prepare(index);
    if (tape.events[index]?.exchange) reviewHits(index, false);
    play.focus({ preventScroll: true });
  }
  open.onclick = () => show(open);
  review.onclick = () => {
    if (exchange) return returnToMatch();
    const last = tape.events.findLastIndex((m) => m.exchange && m.time <= time);
    reviewHits(
      last >= 0 ? last : tape.events.findIndex((m) => m.exchange),
      true,
    );
  };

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
      (index == null ? "终局 / END　" : "") +
      (tape.lastLight ? t.toFixed(2) + " s" : elapsed(t));
    drawTrace(
      map,
      chart,
      tape,
      readTrace(tape, t),
      tape.lastLight,
      event,
      t,
      true,
      true,
    );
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
  // Browsers round a range value to fewer decimals than the simulation
  // clock. Landing on the right edge must show the completed final tick.
  seek.oninput = () => {
    const at = Number(seek.value);
    const end = exchange?.end ?? tape.duration;
    choose(end - at < 1e-6 ? end : at);
  };
  $("traceMarks").onclick = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const start = exchange?.start ?? 0;
    const duration = (exchange?.end ?? tape.duration) - start;
    choose(start + (duration * (e.clientX - box.left)) / box.width);
  };
  focus.onclick = () => {
    zoom(!follow);
    render(time, selected);
  };
  play.onclick = toggle;
  speed.onclick = () => {
    rate = exchange
      ? rate === 2
        ? 0.5
        : rate * 2
      : rate === 16
        ? 1
        : rate * 2;
    speed.textContent = rate + "×";
  };
  return {
    get active() {
      return !root.classList.contains("hidden");
    },
    bind(record, survey) {
      exchange = null;
      tape = record;
      chart = survey;
      open.hidden = !record;
      list.replaceChildren();
      returnTo = open;
      summary();
    },
    key(e) {
      if (e.code === "Escape" && exchange) returnToMatch();
      else if (e.code === "Escape" || e.code === "KeyP") close();
      else if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (!e.repeat) toggle();
      } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        const jump = exchange ? 0.25 : tape.lastLight ? 1 : 5;
        choose(time + (e.code === "ArrowLeft" ? -jump : jump));
      }
    },
    update(dt) {
      if (playing && !document.hidden) render(time + dt * rate);
    },
  };
}

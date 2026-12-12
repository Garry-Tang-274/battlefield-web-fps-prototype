import {
  MODES,
  activePoint,
  home,
  carries,
  UPLINK_TIME,
  HOME_RADIUS,
  isRange,
  newRound,
  FRONT_BONUS,
} from "./modes.js?rev=20261213-r5";
import { clamp, distance } from "./core.js?rev=20261213-r5";
import { fieldLimit } from "./theatre.js?rev=20261213-r5";
import { mobilePost } from "./transport.js?rev=20261213-r5";

const $ = (id) => document.getElementById(id);
const visible = (id, v) => $(id).classList.toggle("hidden", !v);
const write = (id, v) => {
  const el = $(id);
  if (el.textContent !== String(v)) el.textContent = v;
};
const symbols = {
  conquest: '<path d="M5 22V3m0 1h13l-3 4 3 4H5M2 22h7"/>',
  breakthrough: '<path d="m3 10 9-6 9 6M3 17l9-6 9 6m-13 3 4-2.5 4 2.5"/>',
  signal:
    '<circle cx="12" cy="10" r="1.8"/><path d="M12 12v9m-4 0h8M8 6a6 6 0 0 0 0 8M16 6a6 6 0 0 1 0 8M5 3a10 10 0 0 0 0 14M19 3a10 10 0 0 1 0 14"/>',
  skirmish:
    '<path d="m3 4 4 1 12 13-1 1L4 8zM21 4l-4 1-4 5m4 1 3-3zM8 13l-4 5 2 1 5-4m-3 5-5-5m13 5 5-5"/>',
  challenge:
    '<circle cx="12" cy="14" r="7.8"/><path d="M9 2h6m-3 0v4m0 9 4-5m2-4 2-2"/>',
  training:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 0v6m0 12v6M0 12h6m12 0h6"/>',
};

export function modePicker(ui) {
  const root = document.querySelector(".mode-switch");
  const sizes = document.querySelector(".size-options");
  ui.attack = 1;
  root.innerHTML = Object.entries(MODES)
    .map(([key, m]) => {
      const [zh, en] = m.title.split(" / ");
      return `<button type="button" class="mode" data-mode="${key}"><svg viewBox="0 0 24 24" aria-hidden="true">${symbols[key]}</svg><b>${zh}</b><small>${en}</small></button>`;
    })
    .join("");
  function refresh() {
    const id = ui.mode,
      m = MODES[id];
    const trial = id === "challenge",
      solo = isRange(id),
      large = ui.fieldSize > 6;
    const length = 2 * fieldLimit(ui.fieldSize);
    const round = newRound(id, ui.attack, ui.fieldSize);
    root.inert = $("frontRole").inert = sizes.inert = $("startButton").disabled;
    sizes.classList.toggle("solo", solo);
    write("fieldExtent", length + " × " + length + " m");
    write("sizeLabel", solo ? "地图范围 / MAP" : "战场规模 / SCALE");
    for (const b of sizes.querySelectorAll("[data-size]")) {
      const n = Number(b.dataset.size);
      b.hidden = solo && n === 32;
      b.disabled = trial;
      b.textContent = solo
        ? n === 6
          ? "近距 / CLOSE"
          : "全域 / FULL"
        : n + " v " + n;
      b.setAttribute(
        "aria-pressed",
        String(solo ? n === (large ? 16 : 6) : n === ui.teamSize),
      );
    }
    for (const b of root.querySelectorAll("[data-mode]")) {
      const active = b.dataset.mode === id;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    }
    for (const b of document.querySelectorAll("[data-role]"))
      b.setAttribute(
        "aria-pressed",
        String((b.dataset.role === "attack") === (ui.attack === 1)),
      );
    visible("matchSize", id !== "breakthrough");
    visible("frontRole", id === "breakthrough");
    write(
      "matchSize",
      solo ? "单人 / SOLO" : ui.teamSize + " vs " + ui.teamSize + " · AI",
    );
    $("difficulty").disabled = solo;
    ui.refreshRide?.();
    let [zh, en] = ui.attack === -1 && m.defend ? m.defend : m.copy;
    if (id === "conquest") {
      const count = large ? 7 : 3;
      zh = "争夺 " + count + " 个据点，以占点优势消耗敌方增援。";
      en =
        "Hold more points · " +
        round.bank +
        " tickets · " +
        formatTime(round.remaining);
    } else if (id === "skirmish") {
      zh = "快速重部署。全队先取得 " + round.goal + " 次击倒获胜。";
      en =
        "Fast respawns · First team to " +
        round.goal +
        " · " +
        formatTime(round.remaining);
    } else if (id === "breakthrough" && ui.attack === 1) {
      const route = large ? "A → G" : "A → B → C";
      zh = "按 " + route + " 推进，每突破一区增加 " + FRONT_BONUS + " 秒。";
      en = "Take " + route + " · +" + FRONT_BONUS + " s per sector.";
    }
    const span = document.createElement("span");
    span.textContent = en;
    $("modeDescription").replaceChildren(zh, span);
  }
  for (const b of document.querySelectorAll(
    "[data-mode],[data-role],[data-size]",
  ))
    b.onclick = () => {
      if ($("startButton").disabled) return;
      const previous = ui.fieldSize;
      if (b.dataset.mode) ui.mode = b.dataset.mode;
      else if (b.dataset.size) {
        if (b.getAttribute("aria-pressed") === "true") return;
        ui.teamSize = Number(b.dataset.size);
        try {
          localStorage.setItem("frontline.size.v1", String(ui.teamSize));
        } catch {}
      } else ui.attack = b.dataset.role === "attack" ? 1 : -1;
      ui.callbacks.uiSound();
      if (ui.fieldSize !== previous)
        ui.callbacks.mapChanged(ui.region, ui.fieldSize);
      refresh();
    };
  ui.refreshMode = refresh;
  refresh();
}

export function formatTime(t) {
  const s = Math.max(0, Math.ceil(t));
  return (
    String(Math.floor(s / 60)).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
}

const base = home(1);
export function missionTarget(g) {
  if (g.signal) {
    if (carries(g, g.player)) return base;
    if (g.signal.delay <= 0 || g.signal.resetIn > 0) return g.signal;
  }
  return (
    g.order ?? (g.mode === "breakthrough" ? g.world.points[g.stage] : null)
  );
}

export function updateArrow(g) {
  const p = g.player,
    q = missionTarget(g);
  const d = q ? distance(p, q) : 0;
  const angle = q ? Math.atan2(q.x - p.x, p.z - q.z) + p.yaw : 0;
  const on =
    !!q &&
    !p.dead &&
    p.ads < 0.4 &&
    p.inspect < 0.1 &&
    d > 5 &&
    Math.cos(angle) < 0.8;
  visible("bearingHint", on);
  if (on) {
    $("bearingHint").firstElementChild.style.transform =
      "rotate(" + angle + "rad)";
    $("bearingHint").lastElementChild.textContent =
      (q === base
        ? "接收区 / HOME"
        : q === g.signal
          ? "信标 / LINK"
          : q === g.order
            ? "集结 / RALLY"
            : q.id) +
      " · " +
      Math.round(d) +
      " m";
  }
}

export function missionHeader(g) {
  const { player: p, mode, stats, signal: s } = g;
  const m = MODES[mode],
    front = mode === "breakthrough",
    trial = mode === "challenge";
  const points = front || mode === "conquest";
  const seconds = front && g.overtime ? g.grace : g.remaining;
  const header = document.querySelector(".match-header");
  header.classList.toggle("range", mode === "training");
  header.classList.toggle("extra-time", g.overtime);
  write(
    "matchTime",
    mode === "training" ? "∞" : (g.overtime ? "OT " : "") + formatTime(seconds),
  );
  write(
    "modeLabel",
    front ? (g.attack === 1 ? "进攻 / ATTACK" : "防守 / DEFEND") : m.title,
  );
  visible("pointBadges", points);
  visible("goalText", !points && mode !== "training");
  if (s)
    write(
      "goalText",
      s.uplink > 0
        ? "传输中 / SYNC"
        : s.delay > 0 && !s.resetIn
          ? "重置 / " + Math.ceil(s.delay) + " s"
          : s.resetIn > 0
            ? "掉落 / " + Math.ceil(s.resetIn) + " s"
            : carries(g, p)
              ? "运回 / RETURN"
              : s.side === 1
                ? "护送 / ESCORT"
                : s.side === -1
                  ? "拦截 / STOP"
                  : "争夺 / FIRST TO 3",
    );
  if (trial) write("goalText", "连击 / CHAIN ×" + stats.streak);
  if (mode === "skirmish") write("goalText", "目标 / FIRST TO " + g.goal);
  let blue = g.tickets.blue,
    red = g.tickets.red,
    limit = g.goal || g.bank || 1;
  let left = "联军 / ALLIED",
    right = "敌军 / HOSTILE";
  if (front) {
    const attack = g.attack === 1;
    limit = g.world.points.length;
    blue = attack ? g.stage : limit - g.stage;
    red = limit - blue;
    left = attack ? "突破 / TAKEN" : "守住 / LEFT";
    right = attack ? "防线 / LEFT" : "突破 / TAKEN";
  } else if (trial) {
    left = "得分 / SCORE";
    right = "倒靶 / HITS";
    blue = stats.score;
    red = stats.kills;
  }
  write("blueLabel", left);
  write("redLabel", right);
  write("blueTickets", Math.ceil(blue));
  write("redTickets", Math.ceil(red));
  $("blueTicketBar").style.width =
    (trial ? seconds / 60 : clamp(blue / limit, 0, 1)) * 100 + "%";
  $("redTicketBar").style.width =
    (trial ? stats.hits / Math.max(1, stats.shots) : clamp(red / limit, 0, 1)) *
      100 +
    "%";
  let label = "",
    progress = 0;
  if (points)
    for (const [i, q] of g.world.points.entries()) {
      const active = activePoint(g, q);
      const badge = $("badge" + q.id);
      const classes =
        "point-badge" +
        (q.owner === 1 ? " owned" : q.owner === -1 ? " enemy" : "") +
        (q.contested ? " contested" : "") +
        (front ? (active ? " current" : i > g.stage ? " locked" : "") : "");
      if (badge.className !== classes) badge.className = classes;
      const marker = $("marker" + q.id);
      marker.classList.toggle("owned", q.owner === 1);
      marker.classList.toggle("enemy", q.owner === -1);
      const inZone = distance(p, q) < 8 && p.y < 3 && !p.para;
      if (!active || (!inZone && !(front && q.pressure > 0))) continue;
      const state = q.contested
        ? "争夺中 / CONTESTED"
        : front
          ? g.attack === 1
            ? "推进 / ADVANCE"
            : "防守 / HOLD"
          : q.owner === 1 && q.progress >= 0.99
            ? "已控制 / SECURED"
            : "占领中 / CAPTURE";
      label = q.id + " · " + state + "　" + q.blue + " : " + q.red;
      progress = front ? q.pressure : (q.progress + 1) * 0.5;
    }
  if (s && carries(g, p) && distance(p, base) < HOME_RADIUS) {
    label = "信标传输 / UPLOADING";
    progress = s.uplink / UPLINK_TIME;
  }
  visible("captureStatus", !!label && !p.dead);
  if (label) {
    write("captureLabel", label);
    $("captureBar").style.width = clamp(progress, 0, 1) * 100 + "%";
  }
  visible("orderHint", !!g.order && !p.dead);
  if (g.order)
    write(
      "orderHint",
      "T　集结 / RALLY　" +
        Math.ceil(g.order.until - g.time) +
        " s　 X 取消 / CANCEL",
    );
}

export function deployment(g) {
  const available =
    g.mode === "conquest"
      ? g.world.points.filter((q) => q.owner === 1 && !q.contested)
      : [];
  const select = $("spawnSelect");
  const post = !isRange(g.mode) && mobilePost(g),
    front = g.teamSize > 6 && !isRange(g.mode);
  const signature =
    g.mode +
    g.teamSize +
    (post ? "bison" : "") +
    available.map((q) => q.id).join("");
  if (select.dataset.points !== signature) {
    const previous = select.dataset.points ? select.value : null;
    const label = isRange(g.mode)
      ? "靶场 / RANGE"
      : front
        ? "南停机坪 / AIRFIELD"
        : g.mode === "breakthrough"
          ? "前线 / FORWARD POST"
          : g.mode === "skirmish"
            ? "自动选点 / AUTO"
            : "联军基地 / ALLIED BASE";
    const choices = [];
    if (front) choices.push(new Option("前线 / FORWARD POST", "front"));
    if (post) choices.push(new Option("野牛 · 机动部署 / BISON", "bison"));
    choices.push(
      new Option(label, "base"),
      ...available.map(
        (q) => new Option(q.id + " · " + q.name + " / " + q.en, q.id),
      ),
    );
    select.replaceChildren(...choices);
    select.value = choices.some((option) => option.value === previous)
      ? previous
      : front
        ? "front"
        : "base";
    select.dataset.points = signature;
    select.disabled = choices.length === 1;
  }
}

export function scoreDetail(g) {
  const s = g.stats;
  if (g.mode === "signal") return [s.deliveries, "传输 / UPLINKS"];
  if (g.mode === "skirmish") return [s.assists, "助攻 / ASSISTS"];
  if (g.mode === "challenge") return [s.bestStreak, "最高连击 / BEST CHAIN"];
  if (g.mode === "training") return [s.kills, "倒靶 / TARGETS"];
  if (g.mode === "breakthrough")
    return [Math.floor(s.objectiveTime) + " s", "据点内 / IN ZONE"];
  return [s.captures, "占领 / CAPTURES"];
}
export function results(g) {
  const {
      stats,
      mode,
      outcome: { winner, reason },
    } = g,
    trial = mode === "challenge";
  const title = MODES[mode].title;
  write(
    "resultOverline",
    title +
      (isRange(mode) ? "" : " · " + g.teamSize + " v " + g.teamSize) +
      " · " +
      formatTime(g.time),
  );
  $("resultTitle").innerHTML = trial
    ? "挑战完成<span>TRIAL COMPLETE</span>"
    : !winner
      ? "战线僵持<span>STALEMATE</span>"
      : winner === 1
        ? "行动成功<span>VICTORY</span>"
        : "整备，再战<span>DEFEAT</span>";
  const score =
    mode === "breakthrough"
      ? g.stage + " / " + g.world.points.length
      : trial
        ? ""
        : Math.ceil(g.tickets.blue) + " : " + Math.ceil(g.tickets.red);
  write("resultReason", reason + (score ? "　 ·　" + score : ""));
  const accuracy = stats.shots
    ? Math.round((stats.hits / stats.shots) * 100)
    : 0;
  $("resultStats").innerHTML = [
    [stats.score, "得分 / SCORE"],
    trial
      ? [stats.kills, "倒靶 / TARGETS"]
      : [stats.kills + " / " + stats.deaths, "击杀 / 阵亡 · K / D"],
    [accuracy + "%", "命中率 / ACCURACY"],
    scoreDetail(g),
  ]
    .map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`)
    .join("");
  // Keep all pre-0.4 conquest scores on their original key.
  const key =
    "frontline.record.v2" +
    (mode === "conquest"
      ? ""
      : "." + mode + (mode === "breakthrough" ? "." + g.attack : "")) +
    (!isRange(mode) && g.teamSize > 6 ? ".v" + g.teamSize : "");
  let prev = {};
  try {
    prev = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  const field = (k) => (Number.isFinite(prev[k]) ? prev[k] : 0);
  const record = {
    matches: field("matches") + 1,
    wins: field("wins") + Number(winner === 1),
    bestScore: Math.max(field("bestScore"), stats.score),
  };
  try {
    localStorage.setItem(key, JSON.stringify(record));
    write(
      "bestRecord",
      "本机最佳 / PERSONAL BEST " +
        record.bestScore +
        (trial
          ? "　 ·　挑战 / RUNS " + record.matches
          : "　 ·　胜场 / WINS " + record.wins),
    );
  } catch {
    write(
      "bestRecord",
      "本次成绩未保存：浏览器存储不可用。 / Storage unavailable.",
    );
  }
}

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
  HOLD_SECONDS,
  LINES,
} from "./modes.js?rev=20261216-r8";
import { clamp, distance } from "./core.js?rev=20261216-r8";
import { fieldLimit } from "./theatre.js?rev=20261216-r8";
import {
  salvageTarget,
  BANK_TIME,
  PACK_LIMIT,
} from "./salvage.js?rev=20261216-r8";
import {
  SPRINT_METRES,
  SURGE_SPEED,
  RELAY_SECONDS,
} from "./escort.js?rev=20261216-r8";
import { orderName } from "./orders.js?rev=20261216-r8";
import {
  playerBase,
  mobilePost,
  combatBay,
} from "./transport.js?rev=20261216-r8";
import {
  linePoint,
  laneObjective,
  commandPoint,
} from "./squads.js?rev=20261216-r8";

const $ = (id) => document.getElementById(id);
const visible = (id, v) => $(id).classList.toggle("hidden", !v);
const write = (id, v) => {
  const el = $(id);
  if (el.textContent !== String(v)) el.textContent = v;
};
const symbols = {
  conquest: '<path d="M5 22V3m0 1h13l-3 4 3 4H5M2 22h7"/>',
  breakthrough: '<path d="m3 10 9-6 9 6M3 17l9-6 9 6m-13 3 4-2.5 4 2.5"/>',
  escort:
    '<path d="M12 7 3 14l9-2 9 2zM12 12v5m-4 2h8M2 6h5M17 6h5M4.5 6v5m15-5v5"/>',
  salvage: '<path d="M3 8h18v12H3zM8 8V4h8v4M3 12h7v2h4v-2h7M7 8v12M17 8v12"/>',
  signal:
    '<circle cx="12" cy="10" r="1.8"/><path d="M12 12v9m-4 0h8M8 6a6 6 0 0 0 0 8M16 6a6 6 0 0 1 0 8M5 3a10 10 0 0 0 0 14M19 3a10 10 0 0 1 0 14"/>',
  skirmish:
    '<path d="m3 4 4 1 12 13-1 1L4 8zM21 4l-4 1-4 5m4 1 3-3zM8 13l-4 5 2 1 5-4m-3 5-5-5m13 5 5-5"/>',
  challenge:
    '<circle cx="12" cy="14" r="7.8"/><path d="M9 2h6m-3 0v4m0 9 4-5m2-4 2-2"/>',
  training:
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 0v6m0 12v6M0 12h6m12 0h6"/>',
};

const lanes = ["西路 / WEST", "中路 / MID", "东路 / EAST"];
export const hasLanes = (mode, size) =>
  size > 6 &&
  ["breakthrough", "skirmish", "conquest", "escort", "salvage"].includes(mode);
const airfield = (g) =>
  playerBase(g).z < 0 ? "北停机坪 / NORTH APRON" : "南停机坪 / SOUTH APRON";

export function modePicker(ui) {
  const root = document.querySelector(".mode-switch");
  const sizes = document.querySelector(".size-options");
  ui.attack = 1;
  ui.axis = ui.assaultRide === "marlin" ? -1 : 0;
  root.innerHTML = Object.entries(MODES)
    .map(([key, m]) => {
      const [zh, en] = m.title.split(" / ");
      const short = key === "breakthrough" ? "BREAKTHRU" : en;
      return `<button type="button" class="mode" data-mode="${key}" aria-label="${m.title}"><svg viewBox="0 0 24 24" aria-hidden="true">${symbols[key]}</svg><b>${zh}</b><small>${short}</small></button>`;
    })
    .join("");
  function syncAxis() {
    const routes = hasLanes(ui.mode, ui.fieldSize);
    const ride = ui.startVehicle;
    const foot = !ride || ride === "foot";
    const enabled =
      routes || (ui.mode === "training" && ui.fieldSize > 6 && foot);
    ui.airborne = enabled && foot && ui.requestDrop;
    if (!$("startButton").disabled)
      $("startButton").firstElementChild.textContent = ui.airborne
        ? "伞降出击 / AIR DROP"
        : "部署出击 / DEPLOY";
    visible("deploymentAxis", enabled);
    if (!enabled) return;
    const front = ui.mode === "breakthrough";
    $("deploymentAxis").inert = $("startButton").disabled;
    visible("lanes", foot && routes);
    visible("airStart", foot);
    visible("axisHint", !foot);
    $("airStart").setAttribute("aria-pressed", String(ui.airborne));
    write(
      "axisLabel",
      foot
        ? ui.airborne
          ? "空降 / 42 M"
          : "徒步部署 / ON FOOT"
        : "载具部署 / VEHICLE",
    );
    write(
      "axisHint",
      foot
        ? "前线 / FRONT"
        : ride === "marlin"
          ? "西航道 / WEST CHANNEL"
          : ride === "bastion" ||
              (["orca", "kite"].includes(ride) &&
                (!front || ui.attack === -1)) ||
              (!front && ["scout", "mako", "petrel"].includes(ride))
            ? "前线车位 / FORWARD BAY"
            : airfield(ui),
    );
    for (const b of $("lanes").querySelectorAll("[data-axis]"))
      b.setAttribute(
        "aria-pressed",
        String(Number(b.dataset.axis) === ui.axis),
      );
  }
  $("airStart").onclick = () => {
    ui.requestDrop = !ui.airborne;
    ui.callbacks.uiSound();
    syncAxis();
  };
  $("airReturn").onclick = () => {
    const el = $("airReturn");
    el.setAttribute(
      "aria-pressed",
      String(el.getAttribute("aria-pressed") !== "true"),
    );
    ui.callbacks.uiSound();
  };
  $("kitVehicles").addEventListener("click", syncAxis);
  function refresh() {
    const id = ui.mode,
      m = MODES[id];
    const trial = id === "challenge",
      solo = isRange(id),
      large = ui.fieldSize > 6;
    const length = 2 * fieldLimit(ui.fieldSize);
    const round = newRound(id, ui.attack, ui.fieldSize);
    root.inert = $("frontRole").inert = sizes.inert = $("startButton").disabled;
    $("fieldSelect").inert = root.inert || ui.mode === "challenge";
    visible("fieldSelect", ui.mode !== "challenge");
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
    syncAxis();
    let [zh, en] = ui.attack === -1 && m.defend ? m.defend : m.copy;
    if (id === "conquest") {
      const count = large ? 7 : 3;
      zh = "争夺 " + count + " 个据点，以占点优势消耗敌方增援。";
      en =
        "Hold more points · " +
        round.bank +
        " tickets · " +
        formatTime(round.remaining);
    } else if (id === "escort") {
      zh = large
        ? "进圈北推，侧翼中继供能。先送达两台获胜。"
        : "进入光圈押送航标。人多的一方能逆转航向。";
      en = large
        ? "Boost at side relays · Deliver 2 of 3 north."
        : "Outnumber rivals to push the drone north.";
    } else if (id === "salvage") {
      zh = "徒步拾取黑匣，带回蓝站。先入库 " + round.goal + " 件获胜。";
      en =
        "Carry up to " +
        PACK_LIMIT +
        " · Bank at blue · First to " +
        round.goal +
        ".";
    } else if (id === "skirmish") {
      zh = "快速重部署。全队先取得 " + round.goal + " 次击倒获胜。";
      en =
        "Fast respawns · First team to " +
        round.goal +
        " · " +
        formatTime(round.remaining);
    } else if (id === "breakthrough" && large) {
      const attack = ui.attack === 1;
      zh = attack
        ? "突破三道防线，每线同时守住任意两点 " + HOLD_SECONDS + " 秒。"
        : "守住三道防线，别让敌军同时控制两点 " + HOLD_SECONDS + " 秒。";
      en = attack
        ? "Hold 2 of 3 for " +
          HOLD_SECONDS +
          " s · +" +
          FRONT_BONUS +
          " s per line."
        : "Retake a point to break the " + HOLD_SECONDS + " s hold.";
    }
    const span = document.createElement("span");
    span.textContent = en;
    $("modeDescription").replaceChildren(zh, span);
    return [m.title, zh, en];
  }
  for (const b of document.querySelectorAll(
    "[data-mode],[data-role],[data-size],[data-axis]",
  ))
    b.onclick = () => {
      if ($("startButton").disabled) return;
      const previous = ui.fieldSize;
      if (b.dataset.mode) ui.mode = b.dataset.mode;
      else if (b.dataset.axis) ui.axis = Number(b.dataset.axis);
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
  return refresh();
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
  const mark = commandPoint(g);
  if (g.player.ride?.crewSeat && mark) return mark;
  if (g.salvage && (g.player.haul || !mark)) return salvageTarget(g);
  if (g.signal) {
    if (carries(g, g.player)) return base;
    if (g.signal.delay <= 0 || g.signal.resetIn > 0) return g.signal;
  }
  if (mark) return mark;
  if (g.mode === "breakthrough" && !g.front) return g.world.points[g.stage];
  return laneObjective(g);
}

export function updateArrow(g) {
  const { pin, points } = g.guide;
  const turn = points.length > 1;
  const p = g.player,
    q = turn ? points[0] : pin?.at || missionTarget(g);
  const d = q ? distance(p, q) : 0;
  const angle = q ? Math.atan2(q.x - p.x, p.z - q.z) + p.yaw : 0;
  const on =
    !!q &&
    !p.dead &&
    p.ads < 0.4 &&
    p.inspect < 0.1 &&
    d > (turn ? 0.3 : (q.radius ?? 4)) &&
    Math.cos(angle) < 0.8;
  visible("bearingHint", on);
  if (on) {
    $("bearingHint").firstElementChild.style.transform =
      "rotate(" + angle + "rad)";
    $("bearingHint").lastElementChild.textContent =
      (turn
        ? "转向 / TURN"
        : pin
          ? "标记 / PIN"
          : q === base
            ? "接收区 / HOME"
            : q === g.signal
              ? "信标 / LINK"
              : q === p.ride?.orbit
                ? "盘旋 / ORBIT"
                : q === g.order
                  ? orderName(g.order)
                  : g.salvage
                    ? p.haul
                      ? "回收站 / BANK"
                      : q.count
                        ? "黑匣 / CASE"
                        : "空投区 / DROP"
                    : g.escort
                      ? q.id + " · 航标 / DRONE"
                      : hasLanes(g.mode, g.teamSize)
                        ? lanes[g.axis + 1] + " · " + q.id
                        : q.id) +
      " · " +
      Math.round(d) +
      " m";
  }
}

const lineCount = (g) => (g.front ? LINES : g.world.points.length);

// A hold belongs to one defensive line. Do not report a reset when the
// line advances, the match ends, or a new round starts.
function holdLabel(g, state) {
  const { hold, held } = g.front;
  const attack = g.attack === 1;
  if (state.stage !== g.stage) {
    state.stage = g.stage;
    state.resetUntil = 0;
  } else if (state.holding && held < 2) state.resetUntil = g.time + 2.5;
  state.holding = held >= 2;
  const label = $("modeLabel");
  label.style.setProperty(
    "--held",
    clamp(hold / HOLD_SECONDS, 0, 1) * 100 + "%",
  );
  label.classList.toggle("holding", state.holding);
  if (g.stage === lineCount(g)) return "全线突破 / LINE BROKEN";
  if (state.holding)
    return (
      (attack ? "守住 / HOLD　" : "夺回 / RETAKE　") +
      Math.ceil(HOLD_SECONDS - hold) +
      " s"
    );
  if (state.resetUntil > g.time)
    return attack ? "计时中断 / HOLD LOST" : "已中断 / HOLD BROKEN";
  return (
    (attack ? "控两点 / HOLD 2 · " : "阻止双控 / DENY 2 · ") +
    HOLD_SECONDS +
    " s"
  );
}

function captureText(g, q) {
  if (q.contested) return "争夺中 / CONTESTED";
  if (g.mode === "conquest")
    return q.owner === 1 && q.progress >= 0.99
      ? "已控制 / SECURED"
      : "占领中 / CAPTURE";
  if (g.front && q.owner === 1) return "坚守 / HOLD";
  if (g.attack === 1) return "推进 / ADVANCE";
  return g.front ? "夺回 / RETAKE" : "防守 / HOLD";
}

// A centre notch marks neutral ground. The moving pip is an absolute
// location, so a change in which side has more people cannot flip the bar.
function drawLanes(g, state) {
  const lanes = g.escort.lanes;
  if (state.lanes !== lanes) {
    state.lanes = lanes;
    const root = $("laneProgress");
    root.innerHTML = lanes
      .map((q) => "<div><b>" + q.id + "</b><span></span><i></i></div>")
      .join("");
    state.tracks = [...root.children];
  }
  for (const [i, q] of lanes.entries()) {
    const track = state.tracks[i];
    track.classList.toggle("focus", q.lane === g.axis);
    track.classList.toggle("locked", !!q.locked);
    track.classList.toggle("surging", Math.abs(q.speed) >= SURGE_SPEED);
    track.classList.toggle("contested", q.contested);
    track.classList.toggle("blue", q.owner > 0);
    track.classList.toggle("red", q.owner < 0);
    const power = track.children[1];
    const team = !q.locked && q.relay?.team;
    const seconds = team ? "ϟ" + Math.ceil(q.relay.until - g.time) : "";
    if (power.textContent !== seconds) power.textContent = seconds;
    power.classList.toggle("blue", team === 1);
    power.classList.toggle("red", team === -1);
    track.style.setProperty("--at", (50 + q.progress * 50).toFixed(1) + "%");
  }
}

export function missionHeader(g, state = {}) {
  const { player: p, mode, stats, signal: s } = g;
  const m = MODES[mode],
    front = mode === "breakthrough",
    trial = mode === "challenge";
  const points = front || mode === "conquest";
  const seconds =
    front && g.overtime
      ? g.front && g.grace >= 4
        ? g.front.extra
        : g.grace
      : g.remaining;
  const header = document.querySelector(".match-header");
  header.classList.toggle("range", mode === "training");
  header.classList.toggle("extra-time", g.overtime);
  header.classList.toggle("lines", !!g.front);
  write(
    "matchTime",
    mode === "training" ? "∞" : (g.overtime ? "OT " : "") + formatTime(seconds),
  );
  write(
    "modeLabel",
    g.front
      ? holdLabel(g, state)
      : front
        ? g.attack === 1
          ? "进攻 / ATTACK"
          : "防守 / DEFEND"
        : g.escort?.sprint
          ? "决胜 / SPRINT · " + SPRINT_METRES + " m"
          : g.escort
            ? "护送 / DELIVER · " + g.goal
            : g.salvage
              ? "回收 / FIRST TO " + g.goal
              : m.title,
  );
  visible("pointBadges", points);
  visible("goalText", !points && !g.escort && mode !== "training");
  visible("laneProgress", !!g.escort);
  if (g.escort) drawLanes(g, state);
  if (g.salvage)
    write(
      "goalText",
      p.haul
        ? "运回 / BANK " + p.haul + "/" + PACK_LIMIT
        : p.vehicle
          ? "掩护 / COVER"
          : "收集 / COLLECT",
    );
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
    limit = lineCount(g);
    blue = attack ? g.stage : limit - g.stage;
    red = limit - blue;
    left = attack ? "突破 / TAKEN" : "守住 / LEFT";
    right = attack ? "防线 / LEFT" : "突破 / TAKEN";
    if (g.front) {
      const held = g.front.held;
      const offense = "进攻 / ATK　" + held + "/3";
      const guarded = g.world.points.filter(
        (q) => activePoint(g, q) && q.owner === -g.attack,
      ).length;
      const defense = "防守 / DEF　" + guarded + "/3";
      write("blueHeld", attack ? offense : defense);
      write("redHeld", attack ? defense : offense);
    }
  } else if (g.escort?.sprint) {
    left = "我方 / ALLY · m";
    right = "敌方 / FOE · m";
    blue = Math.floor(g.escort.sprint.blue);
    red = Math.floor(g.escort.sprint.red);
    limit = SPRINT_METRES;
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
  const focus = laneObjective(g);
  if (points)
    for (const [i, q] of g.world.points.entries()) {
      const active = activePoint(g, q);
      const badge = $("badge" + q.id);
      let classes =
        "point-badge" +
        (q.owner === 1 ? " owned" : q.owner === -1 ? " enemy" : "") +
        (q.contested ? " contested" : "");
      if (g.front && !active) classes += " hidden";
      else if (front && active && (!g.front || q === focus))
        classes += " current";
      else if (front && !g.front && i > g.stage) classes += " locked";
      if (badge.className !== classes) badge.className = classes;
      const marker = $("marker" + q.id);
      marker.classList.toggle("owned", q.owner === 1);
      marker.classList.toggle("enemy", q.owner === -1);
      marker.classList.toggle("current", q === focus);
      const inZone = distance(p, q) < (q.radius ?? 8) && p.y < 3 && !p.para;
      const singlePush = front && !g.front && q.pressure > 0;
      if (!active || (!inZone && !singlePush)) continue;
      label = q.id + " · " + captureText(g, q) + "　" + q.blue + " : " + q.red;
      progress = front
        ? g.front && g.attack === -1
          ? 1 - q.pressure
          : q.pressure
        : (q.progress + 1) * 0.5;
    }
  if (g.escort) {
    const q = g.escort.lanes.find((q) => q.present && !q.locked);
    const spur = g.escort.lanes.find((q) => q.relay?.present && !q.locked);
    if (q) {
      const state =
        q.owner > 0 && q.relay?.team === 1
          ? "供能加速 / BOOST"
          : q.owner < 0 && q.relay?.team === -1
            ? "敌方加速 / RIVAL BOOST"
            : Math.abs(q.speed) >= SURGE_SPEED
              ? q.owner > 0
                ? "加速 / SURGE"
                : "敌方加速 / LOSING"
              : q.owner > 0
                ? "推进 / PUSH"
                : q.owner < 0
                  ? "后退 / LOSING"
                  : "对峙 / TIED";
      const left = g.escort.sprint
        ? Math.min(q.span + q.z, SPRINT_METRES - g.escort.sprint.blue)
        : q.span + q.z;
      label =
        q.id +
        " · " +
        state +
        "　" +
        q.blue +
        " : " +
        q.red +
        "　" +
        Math.ceil(left) +
        " m";
      progress = (1 + q.progress) / 2;
    } else if (spur) {
      const r = spur.relay,
        left = Math.ceil(r.until - g.time);
      label =
        spur.id +
        " · " +
        (r.team === 1
          ? "已供能 · 返回航标 / ESCORT　" + left + " s"
          : r.team === -1
            ? "敌方供能 / RIVAL BOOST　" + left + " s"
            : r.contested
              ? "中继争夺中 / CONTESTED"
              : "接通中继 / LINKING　" + Math.floor(r.progress * 100) + "%");
      progress = r.team
        ? (r.until - g.time) / RELAY_SECONDS
        : Math.abs(r.progress);
    }
  }
  if (g.salvage && p.transfer > 0) {
    label = "黑匣入库 / BANKING ×" + p.haul;
    progress = p.transfer / BANK_TIME;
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
  const rally = !!g.order && !p.dead && !p.ride?.crewSeat;
  visible("orderHint", rally);
  if (rally)
    write(
      "orderHint",
      "T　" +
        orderName(g.order) +
        "　" +
        Math.ceil(g.order.until - g.time) +
        " s　 X 取消 / CANCEL",
    );
}

export function deployment(g, opening = false, mates = []) {
  const bays = $("combatBays");
  const showBays = g.teamSize > 6 && !isRange(g.mode);
  if (opening || !showBays) bays.dataset.selected = "foot";
  const pick = bays.dataset.selected || "foot";
  visible("combatBays", showBays);
  visible("footSpawn", pick === "foot");
  visible("bayStatus", pick !== "foot");
  let ready = pick === "foot";
  if (showBays)
    for (const b of bays.children) {
      const id = b.dataset.bay;
      const bay = combatBay(g, id);
      const active = id === pick;
      const label = id === "foot" ? "INFANTRY" : (bay?.status ?? "—");
      if (b.lastElementChild.textContent !== label)
        b.lastElementChild.textContent = label;
      b.disabled = id !== "foot" && !bay?.vehicle;
      b.setAttribute("aria-pressed", String(active));
      if (active && !ready) {
        ready = !!bay?.vehicle;
        const v = bay?.vehicle;
        write(
          "bayStatus",
          ready
            ? v.chassis.name +
                "　·　G " +
                Math.floor(v.power.charge * 100) +
                "%"
            : "暂不可用 / UNAVAILABLE　·　" + label,
        );
      }
    }
  const available =
    g.mode === "conquest"
      ? g.world.points.filter((q) => q.owner === 1 && !q.contested)
      : [];
  const select = $("spawnSelect");
  const post = !isRange(g.mode) && mobilePost(g),
    front = g.teamSize > 6 && !isRange(g.mode),
    routes = hasLanes(g.mode, g.teamSize);
  const signature =
    g.mode +
    g.teamSize +
    (g.escort ? g.escort.lanes.map((q) => q.locked).join(":") : "") +
    (g.front ? ":" + g.stage : "") +
    (post ? "bison" : "") +
    available.map((q) => q.id).join("");
  if (opening && routes) select.dataset.points = "";
  if (select.dataset.points !== signature) {
    const previous = select.dataset.points ? select.value : null;
    const label = isRange(g.mode)
      ? "靶场 / RANGE"
      : front
        ? airfield(g)
        : g.mode === "breakthrough"
          ? "前线 / FORWARD POST"
          : g.mode === "skirmish"
            ? "自动选点 / AUTO"
            : "联军基地 / ALLIED BASE";
    const choices = [];
    if (routes) {
      for (const [i, name] of lanes.entries()) {
        const lane = i - 1;
        const q = g.front ? linePoint(g, lane) : g.escort?.lanes[i];
        if (q?.locked) continue;
        const dest = q ? q.id + " · " + q.name : "前线 / FRONT";
        choices.push(new Option(name + "　" + dest, "lane:" + lane));
      }
    } else if (front) choices.push(new Option("前线 / FORWARD POST", "front"));
    if (post) choices.push(new Option("野牛 · 机动部署 / BISON", "bison"));
    choices.push(
      new Option(label, "base"),
      ...available.map(
        (q) => new Option(q.id + " · " + q.name + " / " + q.en, q.id),
      ),
      ...mates.map((_, i) => new Option(g.bots[i].name, "squad:" + i)),
    );
    select.replaceChildren(...choices);
    const preferred = routes ? "lane:" + g.axis : front ? "front" : "base";
    select.value =
      previous && choices.some((option) => option.value === previous)
        ? previous
        : choices.some((option) => option.value === preferred)
          ? preferred
          : choices[0].value;
    select.dataset.points = signature;
    select.disabled = choices.length === 1;
  }
  for (const [id, post] of mates.entries()) {
    const opt = select.options[select.options.length - mates.length + id];
    const text = g.bots[id].name + " · " + post.status;
    if (opt.text !== text) opt.text = text;
    opt.disabled = !post.spot;
    if (pick === "foot" && opt.selected) ready = !!post.spot;
  }
  const drop = $("airReturn");
  drop.hidden = pick !== "foot" || !routes || !select.value.startsWith("lane:");
  if (opening || (drop.hidden && drop.getAttribute("aria-pressed") === "true"))
    drop.setAttribute("aria-pressed", "false");
  return ready;
}

export function redeployByAir() {
  const toggle = $("airReturn");
  return !toggle.hidden && toggle.getAttribute("aria-pressed") === "true";
}

export function scoreDetail(g) {
  const s = g.stats;
  if (g.escort) return [Math.floor(s.escorted) + " m", "护送 / ESCORT"];
  if (g.salvage) return [s.deliveries, "已入库 / BANKED"];
  if (g.mode === "signal") return [s.deliveries, "传输 / UPLINKS"];
  if (g.mode === "skirmish") return [s.assists, "助攻 / ASSISTS"];
  if (g.mode === "challenge") return [s.bestStreak, "最高连击 / BEST CHAIN"];
  if (g.mode === "training") return [s.kills, "倒靶 / TARGETS"];
  if (g.mode === "breakthrough")
    return [Math.floor(s.objectiveTime) + " s", "据点内 / IN ZONE"];
  return [s.captures, "占领 / CAPTURES"];
}
// One line on Tab and in the debrief, only for the actions this player used.
// Crew hits are credited separately from the player's personal accuracy.
export function vehicleReport(s) {
  return [
    [s.vehicles, "摧毁载具 / VEHICLES DOWN"],
    [s.vehicleHits, "车载命中 / MOUNTED HITS"],
    [s.armorHits, "裂甲命中 / RIFT HITS"],
    [s.crewHits, "副驾命中 / CREW HITS"],
    [s.airlifts, "空运 / AIRLIFTS"],
  ].filter(([value]) => value);
}
export function highlights(g) {
  const s = g.stats;
  if (isRange(g.mode)) return [];
  return [
    [s.bestChain > 1 ? "×" + s.bestChain : 0, "连杀 / CHAIN"],
    [s.relays, "接通中继 / RELAYS"],
    [s.revives, "救援 / REVIVES"],
    [s.support, "支援分 / SUPPORT"],
    [s.headshots, "精准 / HEADSHOTS"],
    [s.bestStreak > 1 ? s.bestStreak : 0, "单次出击 / STREAK"],
    [s.longest ? s.longest + " m" : 0, "最远击杀 / LONGEST"],
    [s.assists, "助攻 / ASSISTS"],
  ]
    .filter(([n]) => n)
    .slice(0, 3);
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
      formatTime(Math.floor(g.time + 1e-5)),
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
      ? g.stage + " / " + lineCount(g)
      : g.outcome.net != null
        ? (winner > 0 ? "+" : "") +
          (winner ? g.outcome.net.toFixed(1) : "0") +
          " m"
        : g.escort?.sprint && g.tickets.blue === g.tickets.red
          ? g.escort.sprint.blue.toFixed(2) +
            " m : " +
            g.escort.sprint.red.toFixed(2) +
            " m"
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
  const combat = vehicleReport(stats);
  const ribbons = highlights(g);
  visible("ribbons", ribbons.length > 0);
  $("ribbons").innerHTML = ribbons
    .map(([value, label]) => `<span><i></i>${label} <b>${value}</b></span>`)
    .join("");
  visible("combatStats", combat.length > 0);
  $("combatStats").innerHTML = combat
    .map(([value, label]) => `<span>${label} <b>${value}</b></span>`)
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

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
} from "./modes.js?rev=20261229-r4";
import { clamp, distance } from "./core.js?rev=20261229-r4";
import {
  dialProgress,
  dropLabel,
  inbound,
  RELAY_BONUS,
} from "./signal-run.js?rev=20261229-r4";
import {
  carriedLink,
  linkSite,
  LINK_TIME,
  LINK_HP,
  pastLine,
} from "./broadside.js?rev=20261229-r4";
import { linkDestination } from "./broadside-tactics.js?rev=20261229-r4";
import {
  BLACKOUT,
  blackoutTitle,
  ARM_SECONDS,
  CLEAR_SECONDS,
  CUT_SECONDS,
  repairTooLate,
} from "./blackout.js?rev=20261229-r4";
import { fieldLimit } from "./theatre.js?rev=20261229-r4";
import {
  salvageTarget,
  BANK_TIME,
  PACK_LIMIT,
} from "./salvage.js?rev=20261229-r4";
import {
  SPRINT_METRES,
  SURGE_SPEED,
  RELAY_SECONDS,
} from "./escort.js?rev=20261229-r4";
import { orderName } from "./orders.js?rev=20261229-r4";
import { radioPost } from "./reinforcement.js?rev=20261229-r4";
import {
  playerBase,
  mobilePost,
  combatBay,
} from "./transport.js?rev=20261229-r4";
import {
  linePoint,
  laneObjective,
  commandPoint,
} from "./squads.js?rev=20261229-r4";

const $ = (id) => document.getElementById(id);
const visible = (id, v) => $(id).classList.toggle("hidden", !v);
const write = (id, v) => {
  const el = $(id);
  if (el.textContent !== String(v)) el.textContent = v;
};
const symbols = {
  broadside:
    '<path d="M2 13h20l-4.4 5H6zm4 0 1-5h9l2 5M11 8V2m-2 3h6M1 21l4-1 4 1 4-1 4 1 5-1M18 8l3-5m-2 0h2v2"/>',
  blackout: '<path d="m14 2-10 12h7l-1 8 10-13h-7ZM4 5l2 1M20 19l-2-1"/>',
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
  [
    "breakthrough",
    "skirmish",
    "conquest",
    "escort",
    "salvage",
    "broadside",
  ].includes(mode);
const airfield = (g) =>
  playerBase(g).z < 0 ? "北停机坪 / NORTH APRON" : "南停机坪 / SOUTH APRON";

export function modePicker(ui) {
  const root = document.querySelector(".mode-switch");
  const sizes = document.querySelector(".size-options");
  ui.attack ??= 1;
  ui.axis ??= ui.assaultRide === "marlin" ? -1 : 0;
  // Hold and Blackout share the moving front but have different objectives.
  // Expose both before deployment, rather than hiding one behind a toggle.
  const choices = [
    "broadside",
    "conquest",
    "breakthrough",
    "blackout",
    "escort",
    "salvage",
    "signal",
    "skirmish",
    "challenge",
    "training",
  ];
  root.innerHTML = choices
    .map((key) => {
      const title = key === "blackout" ? BLACKOUT : MODES[key].title;
      const [zh, en] = title.split(" / ");
      const rule =
        key === "blackout"
          ? 'data-rule="blackout"'
          : key === "breakthrough"
            ? 'data-rule="hold"'
            : "";
      return `<button type="button" class="mode" data-mode="${key}" ${rule} aria-label="${title}"><svg viewBox="0 0 24 24" aria-hidden="true">${symbols[key]}</svg><b>${zh}</b><small>${key === "breakthrough" ? "PUSH" : en}</small></button>`;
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
        : ui.lastLight
          ? ui.attack === 1
            ? "阻止抢修 / INTERCEPT"
            : "紧急抢修 / RESTORE"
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
              ride === "squall" ||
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
    refresh();
  };
  $("airReturn").onclick = () => {
    const el = $("airReturn");
    el.setAttribute(
      "aria-pressed",
      String(el.getAttribute("aria-pressed") !== "true"),
    );
    ui.callbacks.uiSound();
  };
  $("kitVehicles").addEventListener("click", refresh);
  $("drillToggle").onclick = () => {
    ui.drill = !ui.drill;
    ui.rocketDrill = false;
    if (ui.drill) {
      ui.requestDrop = false;
      ui.assaultRide = "foot";
    }
    ui.callbacks.uiSound();
    refresh();
  };
  function refresh() {
    const id = ui.mode,
      m = MODES[id];
    const trial = id === "challenge",
      solo = isRange(id),
      large = ui.fieldSize > 6;
    const length = 2 * fieldLimit(ui.fieldSize);
    const round = newRound(id, ui.attack, ui.fieldSize);
    const short = id === "breakthrough" && ui.blackout && ui.fieldSize === 6;
    if (!short) ui.lastLight = false;
    visible("sortieTitle", !short);
    visible("blackoutStart", short);
    for (const b of $("blackoutStart").children)
      b.setAttribute(
        "aria-pressed",
        String((b.dataset.opening === "lastlight") === !!ui.lastLight),
      );
    root.inert =
      $("frontRole").inert =
      $("blackoutStart").inert =
      sizes.inert =
        $("startButton").disabled;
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
      const active =
        b.dataset.mode ===
        (id === "breakthrough" && ui.blackout ? "blackout" : id);
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    }
    for (const b of document.querySelectorAll("[data-role]"))
      b.setAttribute(
        "aria-pressed",
        String((b.dataset.role === "attack") === (ui.attack === 1)),
      );
    visible("matchSize", id !== "breakthrough" && id !== "training");
    visible("frontRole", id === "breakthrough");
    visible("drillToggle", id === "training");
    write(
      "sortieTitle",
      id === "breakthrough"
        ? ui.blackout
          ? BLACKOUT
          : m.title
        : "作战部署 / DEPLOYMENT",
    );
    write(
      "matchSize",
      solo ? "单人 / SOLO" : ui.teamSize + " vs " + ui.teamSize + " · AI",
    );
    $("difficulty").disabled = solo;
    ui.refreshRide?.();
    syncAxis();
    if (
      id === "training" &&
      (ui.airborne || (ui.startVehicle && ui.startVehicle !== "foot"))
    )
      ui.drill = false;
    if (!ui.drill || !large || id !== "training") ui.rocketDrill = false;
    $("drillToggle").setAttribute("aria-pressed", String(!!ui.drill));
    write(
      "drillToggle",
      ui.entryDrill
        ? "✓ 破门 / ENTRY"
        : ui.rocketDrill
          ? "✓ 雷幕 / RL-12"
          : ui.drill
            ? "✓  演练 / DRILLS"
            : ui.region === "bellmarket" && !large
              ? "+ 破门 / ENTRY"
              : "+  演练 / DRILLS",
    );
    let [zh, en] = ui.attack === -1 && m.defend ? m.defend : m.copy;
    if (ui.entryDrill) {
      zh = "按 8 装楔，绿灯再按 8。击倒四靶，冲出北门。";
      en = "Press 8, then 8 on green. Clear four plates and run.";
    } else if (id === "training" && ui.rocketDrill) {
      zh = "右键俯瞰，WASD 移动落区，左键连续覆盖。";
      en = "RMB overhead · WASD move zone · LMB fire.";
    } else if (id === "training" && ui.drill) {
      zh = large
        ? "跟随提示练习瞄准、投烟和反甲。"
        : "练习瞄准和投烟。全域另有反甲靶。";
      en = large
        ? "Follow the range course. Free play afterwards."
        : "Learn aiming and smoke. Full range adds armor.";
    } else if (ui.marketApproach) {
      zh = "从 131 号店破门，穿过南市，侧攻钟楼广场 B。";
      en = "Breach shop 131. Flank B through South Market.";
    } else if (id === "conquest") {
      zh = large
        ? "争夺 7 个据点，控制多数。救起队友可返还增援。"
        : "双方各守一点，争夺 B。救起队友可返还增援。";
      en =
        "Hold more points · " +
        round.bank +
        " tickets · " +
        formatTime(round.remaining);
    } else if (id === "broadside") {
      zh = "携火控器越线，长按 E 架设。守住 7 秒发射。";
      en =
        "Guard your link. Destroy theirs · First to " + round.goal + " hits.";
    } else if (id === "escort") {
      zh = large
        ? "进圈北推，侧翼中继供能。先送达两台获胜。"
        : "人多的一方推进。清空圈内敌军可提速。";
      en = large
        ? "Boost at side relays · Deliver 2 of 3 north."
        : "Push north. Clear the ring for full speed.";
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
    } else if (ui.lastLight) {
      const attack = ui.attack === 1;
      zh = attack
        ? "最后 18 秒。守住 C，击中抢修员就能打断。"
        : "按 Y 投烟。冲到 C，按住 E 抢修 3 秒。";
      en = attack
        ? "Guard C. Hit the technician to stop the repair."
        : "Y for smoke. Hold E at C for 3 s or cover a teammate.";
    } else if (id === "breakthrough" && ui.blackout) {
      const attack = ui.attack === 1;
      zh = attack
        ? "按住 E 入侵 " +
          ARM_SECONDS +
          " 秒，掩护 " +
          CUT_SECONDS +
          " 秒。" +
          (large ? "每线断两处。" : "逐点断电。")
        : "终端遇袭后 " +
          CUT_SECONDS +
          " 秒内，按住 E 修复 " +
          CLEAR_SECONDS +
          " 秒。";
      en = attack
        ? large
          ? "Hack and guard 2 of 3 terminals per line."
          : "Hack and guard A → B → C."
        : "Stop the hack on foot before power is cut.";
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
    return [
      id === "breakthrough" && ui.blackout ? blackoutTitle(ui) : m.title,
      zh,
      en,
    ];
  }
  for (const b of document.querySelectorAll(
    "[data-mode],[data-role],[data-size],[data-axis],[data-rule],[data-opening]",
  ))
    b.onclick = () => {
      if ($("startButton").disabled) return;
      const previous = ui.fieldSize;
      if (b.dataset.opening) ui.lastLight = b.dataset.opening === "lastlight";
      else if (b.dataset.rule) {
        ui.mode = "breakthrough";
        ui.blackout = b.dataset.rule === "blackout";
      } else if (b.dataset.mode) ui.mode = b.dataset.mode;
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
  if (g.broadside) {
    const mine = carriedLink(g);
    if (mine) return linkDestination(g, mine);
    const goal = mark ?? laneObjective(g);
    return goal?.phase === "flight" ||
      (goal?.phase === "reset" && goal.left > 2)
      ? null
      : goal;
  }
  if (g.player.ride?.crewSeat && mark) return mark;
  if (g.salvage && (g.player.haul || !mark)) return salvageTarget(g);
  if (g.signal) {
    if (carries(g, g.player)) return base;
    if (mark?.cutoff && g.signal.side === -1) return mark;
    return g.signal;
  }
  if (mark) return mark;
  if (g.blackout)
    return (g.front ? laneObjective(g) : g.world.points[g.stage])?.panel;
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
            : q.line
              ? "北线 / NORTH"
              : g.broadside && q.phase
                ? q.id + " · 火控器 / LINK"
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
                          : g.blackout
                            ? "终端 / LINK " + q.id
                            : hasLanes(g.mode, g.teamSize)
                              ? lanes[g.axis + 1] + " · " + q.id
                              : q.id) +
      " · " +
      Math.round(d) +
      " m";
  }
  return q && !p.dead && d > (turn ? 0.3 : (q.radius ?? 4)) ? angle : null;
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

// The ratio describes the local fight; the tickets and line timer above
// remain the strategic picture. A defender reads friendly control from
// left to right too, even on a single reversible pressure bar.
export function flagReading(g, q) {
  const front = g.mode === "breakthrough";
  const lead = q.blue - q.red;
  const tied = q.contested && (!lead || (!front && g.teamSize <= 6));
  const progress = front
    ? g.attack === 1
      ? q.pressure
      : 1 - q.pressure
    : (q.progress + 1) / 2;
  const tone = tied ? "alert" : lead < 0 ? "danger" : "ally";
  const label = tied
    ? "争夺 / TIED"
    : lead < 0
      ? "失势 / LOSING"
      : q.owner === 1 && progress >= 0.9999
        ? "控制 / HELD"
        : q.contested
          ? "压制 / GAINING"
          : !front
            ? "占领 / CAPTURE"
            : g.attack === 1
              ? "推进 / ADVANCE"
              : "防守 / DEFEND";
  return { label, progress, tone };
}

// The countdown belongs to the header. Locally, say what someone at
// this console is doing and whether to protect them or interrupt them.
export function terminalReading(g, t) {
  if (t.state === "off" || t.worker === "player") return null;
  const armed = t.state === "armed";
  const hostile = armed === (g.attack === 1);
  if (repairTooLate(t))
    return {
      label: "即将断电 / CUT IMMINENT",
      progress: null,
      tone: hostile ? "ally" : "danger",
    };
  if (t.work) {
    const action = hostile
      ? armed
        ? "阻止修复 / STOP REPAIR"
        : "阻止入侵 / STOP HACK"
      : armed
        ? "掩护修复 / REPAIR"
        : "掩护入侵 / HACK";
    return {
      label: action + " " + Math.floor(t.work * 100) + "%",
      progress: t.work,
      tone: hostile ? "danger" : "ally",
    };
  }
  const near = Math.round(distance(g.player, t));
  if (hostile || (near <= 3 && !g.player.vehicle)) return null;
  const action = armed ? "修复 / CLEAR" : "入侵 / HACK";
  return {
    label: action + "　" + near + " m",
    progress: null,
    tone: armed ? "danger" : "ally",
  };
}

export function alarmAction(attack, panel) {
  if (repairTooLate(panel)) return "断电 / CUT IN";
  if (attack === 1) return "掩护 / GUARD";
  return panel.worker != null && panel.worker !== "player"
    ? "掩护 / COVER"
    : "修复 / CLEAR";
}

// Both sides can see the circuit, not who is behind the console. Unlike
// sectors held (always 2:1), these two races can change on the same tick.
export function lastLightReading(g) {
  const t = g.world.points.at(-1).panel;
  const attack = g.attack === 1;
  const cut = t.state === "off";
  const fixed = t.state === "online";
  const progress = cut
    ? 1
    : fixed
      ? g.time / CUT_SECONDS
      : 1 - t.left / CUT_SECONDS;
  const repair = fixed ? 1 : t.work;
  const label = cut
    ? "已断电 / OFFLINE"
    : repairTooLate(t)
      ? "即将断电 / CUT IN"
      : fixed
        ? "供电恢复 / RESTORED"
        : attack
          ? repair
            ? "打断抢修 / STOP REPAIR"
            : "守住 C / GUARD C"
          : t.worker === "player"
            ? "按住 E / KEEP HOLDING"
            : repair
              ? "掩护队友 / COVER"
              : "C · 按住 E / HOLD 3 s";
  const left = fixed ? CUT_SECONDS - g.time : t.left;
  const tenths = Math.max(0, Math.ceil(left * 10 - 1e-7));
  return {
    time: (tenths / 10).toFixed(1) + " s",
    label,
    blue: attack ? progress : repair,
    red: attack ? repair : progress,
  };
}

export function gridLabel(g) {
  const atk = g.attack === 1,
    armed = [];
  let action = null;
  for (const q of g.world.points)
    if (q.panel.state === "armed") {
      const label = alarmAction(g.attack, q.panel);
      action = !action || action === label ? label : "倒计时 / TIMER";
      armed.push(q.id + " " + Math.ceil(q.panel.left) + "s");
    }
  if (armed.length) return action + "  " + armed.join("  ");
  if (g.front) return atk ? "切断两处 / CUT 2" : "保住两处 / KEEP 2";
  return atk ? "入侵 / HACK" : "守住 / DEFEND";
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

// The overhead marker measures *you to the case*. The header measures the
// other leg, from the carrier to the near edge of their receiving ring.
export function signalReading(g) {
  const s = g.signal;
  const tone = s.side === 1 ? "blue" : s.side === -1 ? "red" : "neutral";
  const task = carries(g, g.player)
    ? "运回信标 / RETURN"
    : s.side > 0
      ? "护送队友 / ESCORT"
      : "截击敌方 / INTERCEPT";
  if (s.reconnect)
    return [
      s.side === 1 ? "我方中断 / BLUE RESET" : "敌方中断 / RED RESET",
      "等待重连 / RECONNECT",
      "lost",
    ];
  if (s.uplink > 0) {
    const pct = Math.floor((100 * s.uplink) / UPLINK_TIME + 1e-9);
    return [
      (s.side === 1 ? "我方 / BLUE " : "敌方 / RED ") + pct + "%",
      "正在传输 / SYNC",
      tone,
    ];
  }
  if (s.side) {
    const left = Math.max(
      0,
      Math.ceil(distance(s, home(s.side)) - HOME_RADIUS),
    );
    return [
      (s.side === 1 ? "距蓝圈 / TO BLUE " : "距红圈 / TO RED ") + left + " m",
      task,
      tone,
    ];
  }
  if (inbound(s))
    return [
      dropLabel(s) + " " + Math.ceil(s.delay) + " s",
      "信标投送 / DROP",
      tone,
    ];
  if (s.resetIn)
    return [
      "归中 / RESET " + Math.ceil(s.resetIn) + " s",
      "信标掉落 / RECOVER",
      tone,
    ];
  return ["争夺 / FIRST TO 3", MODES.signal.title, tone];
}

export function missionHeader(g, state = {}) {
  const { player: p, mode, stats, signal: s } = g;
  const m = MODES[mode],
    front = mode === "breakthrough",
    trial = mode === "challenge";
  const points = front || mode === "conquest";
  const seconds =
    front && g.overtime
      ? !g.blackout && g.grace >= 4
        ? (g.front?.extra ?? g.remaining)
        : g.grace
      : g.remaining;
  const header = document.querySelector(".match-header");
  const race = g.course?.entry;
  const final = g.blackout?.lastLight && lastLightReading(g);
  const link = s && signalReading(g);
  header.classList.toggle("last-light", !!final);
  header.classList.toggle("range", mode === "training");
  header.classList.toggle("entry", !!race);
  header.classList.toggle("extra-time", g.overtime);
  header.classList.toggle("lines", !!g.front);
  header.classList.toggle("emergency", !!g.blackout?.armed);
  write(
    "matchTime",
    final
      ? final.time
      : race
        ? (
            race.elapsed ?? (race.start === null ? 0 : g.time - race.start)
          ).toFixed(2) + " s"
        : mode === "training"
          ? "∞"
          : g.broadside?.closing
            ? "OT"
            : (g.overtime ? "OT " : "") + formatTime(seconds),
  );
  write(
    "modeLabel",
    final
      ? final.label
      : race
        ? race.best === null
          ? "破门竞速 / ENTRY"
          : "最佳 / BEST · " + race.best.toFixed(2) + " s"
        : g.broadside
          ? "舰队决战 / FIRST TO " + g.goal
          : g.blackout
            ? gridLabel(g)
            : g.front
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
                      : link
                        ? link[1]
                        : m.title,
  );
  visible("pointBadges", points);
  visible("goalText", !points && !g.escort && mode !== "training");
  visible("laneProgress", !!g.escort);
  if (g.escort) drawLanes(g, state);
  if (g.broadside) {
    const q = carriedLink(g) || laneObjective(g);
    write(
      "goalText",
      q.phase === "flight"
        ? "导弹在途 / INBOUND"
        : q.phase === "reset"
          ? "重置 / " + Math.ceil(q.left) + " s"
          : q.carrier === p
            ? "越线 / PUSH"
            : q.side === 1
              ? "掩护 / GUARD"
              : q.side === -1
                ? q.phase === "link"
                  ? "摧毁 / DESTROY"
                  : "拦截 / STOP"
                : "徒步拾取 / PICK UP",
    );
  }
  if (g.salvage)
    write(
      "goalText",
      p.haul
        ? "运回 / BANK " + p.haul + "/" + PACK_LIMIT
        : p.vehicle
          ? "掩护 / COVER"
          : "收集 / COLLECT",
    );
  header.classList.toggle("signal-run", !!s);
  if (s) {
    const goal = $("goalText");
    const [label, , tone] = link;
    if (goal.dataset.link !== tone) goal.dataset.link = tone;
    goal.style.setProperty("--sync", (100 * dialProgress(s)).toFixed(1) + "%");
    write("goalText", label);
  }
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
    if (final) {
      limit = 1;
      blue = final.blue;
      red = final.red;
      left = attack ? "断电 / CUT" : "抢修 / FIX";
      right = attack ? "抢修 / FIX" : "断电 / CUT";
    } else if (g.blackout && !g.front) {
      left = attack ? "断电 / OFF" : "供电 / ON";
      right = attack ? "供电 / ON" : "断电 / OFF";
    }
    if (g.front) {
      const held = g.front.held;
      const offense =
        (g.blackout ? "断电 / OFF　" : "进攻 / ATK　") + held + "/3";
      const guarded = g.world.points.filter(
        (q) => activePoint(g, q) && q.owner === -g.attack,
      ).length;
      const defense =
        (g.blackout ? "供电 / ON　" : "防守 / DEF　") + guarded + "/3";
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
  write("blueTickets", final ? Math.floor(blue * 100) + "%" : Math.ceil(blue));
  write("redTickets", final ? Math.floor(red * 100) + "%" : Math.ceil(red));
  $("blueTicketBar").style.width =
    (trial ? seconds / 60 : clamp(blue / limit, 0, 1)) * 100 + "%";
  $("redTicketBar").style.width =
    (trial ? stats.hits / Math.max(1, stats.shots) : clamp(red / limit, 0, 1)) *
      100 +
    "%";
  let label = "",
    code = "",
    tone = "ally",
    presence = null,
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
      if (q.panel?.state === "armed") classes += " alarmed";
      if (q.panel?.state === "off") classes += " offline";
      if (badge.className !== classes) badge.className = classes;
      const marker = $("marker" + q.id);
      marker.classList.toggle("owned", q.owner === 1);
      marker.classList.toggle("enemy", q.owner === -1);
      marker.classList.toggle("current", q === focus);
      const inZone = distance(p, q) < (q.radius ?? 8) && p.y < 3 && !p.para;
      const singlePush = front && !g.front && !g.blackout && q.pressure > 0;
      if (!active || (!inZone && !singlePush)) continue;
      const local = g.blackout
        ? terminalReading(g, q.panel)
        : flagReading(g, q);
      if (!local) continue;
      code = q.id;
      ({ label, progress, tone } = local);
      if (!g.blackout) presence = q;
    }
  if (g.escort) {
    const q = g.escort.lanes.find((q) => q.present && !q.locked);
    const spur = g.escort.lanes.find((q) => q.relay?.present && !q.locked);
    if (q) {
      const slowed = !q.relay && q.contested && q.owner;
      const state = slowed
        ? q.owner > 0
          ? "缓推 / SLOW PUSH"
          : "缓退 / LOSING"
        : q.owner > 0 && q.relay?.team === 1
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
      code = q.id;
      presence = q;
      label = state + "　" + Math.ceil(left) + " m";
      tone = q.owner < 0 ? "danger" : q.owner ? "ally" : "alert";
      progress = (1 + q.progress) / 2;
    } else if (spur) {
      const r = spur.relay,
        left = Math.ceil(r.until - g.time);
      code = spur.id;
      tone = r.team < 0 ? "danger" : r.contested ? "alert" : "ally";
      label =
        r.team === 1
          ? "已供能 · 返回航标 / ESCORT　" + left + " s"
          : r.team === -1
            ? "敌方供能 / RIVAL BOOST　" + left + " s"
            : r.contested
              ? "中继争夺 / CONTESTED"
              : "接通中继 / LINK　" + Math.floor(r.progress * 100) + "%";
      progress = r.team
        ? (r.until - g.time) / RELAY_SECONDS
        : Math.abs(r.progress);
    }
  }
  if (g.broadside) {
    const q = carriedLink(g) || focus;
    if (q.carrier === p) {
      code = q.id;
      const left = Math.ceil(48 - q.timer);
      label = q.work
        ? "架设中 / LINKING"
        : linkSite(g, q, p)
          ? "长按 E 架设 / HOLD E"
          : pastLine(g, q, p)
            ? "寻找开阔地 / OPEN SKY"
            : "向北越线 / NORTH　" +
              Math.ceil(Math.max(0, p.z + g.broadside.line)) +
              " m";
      if (left < 12) label += " · " + left + " s";
      progress = q.work || null;
    } else if (q.phase === "link") {
      code = q.id;
      tone = q.side === 1 ? "ally" : "enemy";
      label =
        (q.side > 0 ? "掩护 / DEFEND" : "摧毁 / SHOOT") +
        "　" +
        q.left.toFixed(1) +
        " s　·　" +
        Math.ceil((q.health / LINK_HP) * 100) +
        "% HP";
      progress = 1 - q.left / LINK_TIME;
    }
  }
  if (g.salvage && p.transfer > 0) {
    label = "黑匣入库 / BANKING ×" + p.haul;
    progress = p.transfer / BANK_TIME;
  }
  if (s && (s.uplink || s.reconnect)) {
    code = "◆";
    tone = s.reconnect ? "alert" : s.side === 1 ? "ally" : "danger";
    label = s.reconnect
      ? "重连 / RECONNECT"
      : s.side < 0
        ? "击中持标者 / HIT CARRIER"
        : carries(g, p)
          ? "留在圈内 / HOLD"
          : "掩护队友 / COVER";
    progress = dialProgress(s);
  }
  visible("captureStatus", !!label && !p.dead);
  if (label) {
    write("captureCode", code);
    write("captureLabel", label);
    const root = $("captureStatus");
    if (root.dataset.tone !== tone) root.dataset.tone = tone;
    const counts = $("presence");
    if (counts.hidden === !!presence) counts.hidden = !presence;
    if (presence) {
      const a = counts.firstElementChild,
        b = counts.lastElementChild;
      if (a.textContent !== String(presence.blue))
        a.textContent = presence.blue;
      if (b.textContent !== String(presence.red)) b.textContent = presence.red;
    }
    const meter = $("captureBar");
    meter.parentElement.hidden = progress == null;
    if (progress != null) meter.style.width = clamp(progress, 0, 1) * 100 + "%";
  }
  const cover = g.coverFire && !p.dead && !p.vehicle;
  const rally = !!g.order && !p.dead && !p.ride?.crewSeat;
  visible("orderHint", !!cover || rally);
  if (cover) {
    const a = g.coverFire;
    write(
      "orderHint",
      (a.shots ? "掩护中 / COVER" : "就位中 / SETTING UP") +
        "  ×" +
        a.shooters.length +
        "　" +
        (a.until - g.time).toFixed(1) +
        " s　 X 停火 / STOP",
    );
  } else if (rally)
    write(
      "orderHint",
      "T　" +
        orderName(g.order) +
        (g.order.kind === "stack"
          ? " " + g.order.ready + "/" + g.order.count
          : "") +
        "　" +
        Math.ceil(g.order.until - g.time) +
        " s　 X 取消 / CANCEL",
    );
}

// Personal score popups are hidden on the spawn screen. Keep the result of
// a live handoff there until the next case touches down.
export function signalReport(g) {
  const s = g.signal;
  if (s.relayScored) return ["接力送达 / RELAY +" + RELAY_BONUS, "blue"];
  const [label, , tone] = signalReading(g);
  return [
    s.relayed && s.carrier?.name ? s.carrier.name + " · " + label : label,
    tone,
  ];
}
export function deployment(g, opening = false, mates = [], approaches = []) {
  visible("signalReturn", !!g.signal);
  if (g.signal) {
    const [label, tone] = signalReport(g);
    const root = $("signalReturn");
    if (root.dataset.tone !== tone) root.dataset.tone = tone;
    write("returnScore", g.tickets.blue + " : " + g.tickets.red);
    write("returnSignal", label);
  }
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
      const label = id === "foot" ? "FOOT" : (bay?.status ?? "—");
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
  const beacon = radioPost(g);
  const post = !isRange(g.mode) && mobilePost(g),
    front = g.teamSize > 6 && !isRange(g.mode),
    routes = hasLanes(g.mode, g.teamSize);
  const signature =
    g.mode +
    g.teamSize +
    (g.escort ? g.escort.lanes.map((q) => q.locked).join(":") : "") +
    (g.mode === "breakthrough" ? ":" + g.stage : "") +
    (post ? "bison" : "") +
    (beacon ? "post" : "") +
    available.map((q) => q.id).join("");
  if (opening) select.dataset.points = "";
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
    if (beacon) choices.push(new Option("前哨 / POST", "post"));
    choices.push(
      ...(approaches.length
        ? approaches.map(
            (p) =>
              new Option(p.key + "　" + p.title + "　" + p.detail, p.value),
          )
        : [new Option(label, "base")]),
      ...available.map(
        (q) => new Option(q.id + " · " + q.name + " / " + q.en, q.id),
      ),
      ...mates.map((_, i) => new Option(g.bots[i].name, "squad:" + i)),
    );
    const preferred = routes ? "lane:" + g.axis : front ? "front" : "base";
    // Losing a selected post while the map is open must not turn a
    // pending click or Space press into an unrelated spawn.
    if (previous !== null && !choices.some((o) => o.value === previous)) {
      const gone = new Option("落点失效 · 请改选 / POST LOST", "");
      gone.disabled = true;
      choices.unshift(gone);
    }
    select.replaceChildren(...choices);
    const wanted = previous ?? preferred;
    select.value = choices.some((o) => o.value === wanted)
      ? wanted
      : choices[0].value;
    select.dataset.points = signature;
    select.disabled = choices.length === 1;
  }
  if (beacon) {
    const opt = select.querySelector('option[value="post"]');
    const text =
      "前哨 / POST · " +
      beacon.status +
      " · " +
      Math.ceil(g.field.station.end - g.time) +
      " s";
    if (opt.text !== text) opt.text = text;
    opt.disabled = !beacon.spot;
    if (pick === "foot" && opt.selected) ready = !!beacon.spot;
  }
  for (const [id, post] of mates.entries()) {
    const opt = select.options[select.options.length - mates.length + id];
    const text = g.bots[id].name + " · " + post.status;
    if (opt.text !== text) opt.text = text;
    opt.disabled = !post.spot;
    if (pick === "foot" && opt.selected) ready = !!post.spot;
  }
  if (pick === "foot" && !select.value) ready = false;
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
  if (g.blackout?.lastLight && g.attack === 1)
    return [s.interrupts, "打断抢修 / STOPS"];
  if (g.blackout)
    return g.attack === 1
      ? [s.hacks, "入侵 / HACKS"]
      : [s.clears, "修复 / RESTORES"];
  if (g.broadside)
    return [s.deliveries + " / " + s.intercepts, "发射 / 拦截 · FIRE / DENY"];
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
    [s.disruptions, "部件干扰 / DISRUPTIONS"],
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
    [s.cuts, "终端断电 / CUTS"],
    [s.relayAssists, "接力助攻 / RELAY ASSISTS"],
    [
      g.blackout?.lastLight ? 0 : s.interrupts,
      g.signal ? "打断传输 / SYNC STOPS" : "打断操作 / INTERRUPTS",
    ],
    [s.revives, "救援 / REVIVES"],
    [s.requests, "呼叫支援 / CALLS"],
    [s.spotAssists, "侦察助攻 / SPOT ASSISTS"],
    [s.suppressions, "压制 / SUPPRESSION"],
    [s.support, "支援分 / SUPPORT"],
    [s.headshots, "精准 / HEADSHOTS"],
    [s.bestStreak > 1 ? s.bestStreak : 0, "单次出击 / STREAK"],
    [s.longest ? s.longest + " m" : 0, "最远击杀 / LONGEST"],
    [
      s.relayAssists ? s.assists - s.relayAssists : s.assists,
      s.relayAssists ? "其他助攻 / OTHER ASSISTS" : "助攻 / ASSISTS",
    ],
  ]
    .filter(([n]) => n)
    .slice(0, 3);
}
// A range trial has no team trace. Show where the run improved or lost
// pace without retaining or comparing the player's individual aim inputs.
function trialChart(g) {
  const bins = g.splits;
  $("trialChart").hidden = !bins;
  if (!bins) return;
  const peak = Math.max(...bins.map((bin) => bin.targets));
  const top = Math.max(...bins.map((bin) => bin.score));
  const interval = (i) => formatTime(i * 10) + " – " + formatTime((i + 1) * 10);
  $("trialSplits").innerHTML = bins
    .map(
      ({ score, targets }, i) =>
        `<div class="trial-split${top && score === top ? " peak" : ""}">
      <time>${interval(i)}</time>
      <div><i style="width:${(targets * 100) / Math.max(1, peak)}%"></i></div>
      <b>${targets}</b><span>${score} PT</span></div>`,
    )
    .join("");
  write(
    "trialBest",
    top
      ? "最高分段 / BEST SPLIT　" + top + " PT"
      : "击中移动靶得分 / HIT THE MOVING TARGETS",
  );
}

// Preserve historical keys. An 18-second rescue compares only against
// other runs on the same side of the same map, never against full rounds.
export function recordKey(g) {
  const root = "frontline.record.v2";
  if (g.blackout?.lastLight)
    return root + ".lastlight." + g.attack + "." + g.world.map.id;
  const mode = g.mode;
  return (
    root +
    (mode === "conquest"
      ? ""
      : "." +
        (g.blackout ? "blackout" : mode) +
        (mode === "breakthrough" ? "." + g.attack : "")) +
    (!isRange(mode) && g.teamSize > 6 ? ".v" + g.teamSize : "")
  );
}

export function results(g) {
  const {
      stats,
      mode,
      outcome: { winner, reason },
    } = g,
    trial = mode === "challenge";
  const last = g.blackout?.lastLight;
  const title = g.blackout ? blackoutTitle(g.blackout) : MODES[mode].title;
  $("switchSide").hidden = !last;
  $("playAgain").firstElementChild.textContent = last
    ? "K　重试 / RETRY"
    : "再次出击 / PLAY AGAIN";
  $("endScreen").dataset.outcome = trial
    ? "trial"
    : winner > 0
      ? "win"
      : winner < 0
        ? "loss"
        : "draw";
  trialChart(g);
  write(
    "resultOverline",
    title +
      (isRange(mode) ? "" : " · " + g.teamSize + " v " + g.teamSize) +
      (mode === "breakthrough"
        ? g.attack === 1
          ? " · 进攻 / ATK"
          : " · 防守 / DEF"
        : "") +
      " · " +
      formatTime(Math.floor(g.time + 1e-5)),
  );
  $("resultTitle").innerHTML = trial
    ? "挑战完成<span>TRIAL COMPLETE</span>"
    : !winner
      ? "战线僵持<span>STALEMATE</span>"
      : winner === 1
        ? "行动成功<span>VICTORY</span>"
        : "行动失利<span>DEFEAT</span>";
  const score = last
    ? g.time.toFixed(2) + " s"
    : mode === "breakthrough"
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
  write("resultTally", score);
  write(
    "resultReason",
    last
      ? winner === g.attack
        ? "C 断电 / GRID OFFLINE"
        : (stats.clears
            ? "你抢修成功 / YOU RESTORED C"
            : "C 恢复供电 / C RESTORED") +
          " · 余 " +
          Math.max(0, CUT_SECONDS - g.time).toFixed(2) +
          " s"
      : reason +
          (mode === "breakthrough"
            ? g.attack === 1
              ? " · 我方突破 / OUR ADVANCE"
              : " · 敌方突破 / THEIR ADVANCE"
            : ""),
  );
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
  const key = recordKey(g);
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
  if (last && g.attack === -1) {
    if (field("bestClear")) record.bestClear = prev.bestClear;
    if (stats.clears)
      record.bestClear = Math.min(record.bestClear || CUT_SECONDS, g.time);
  }
  try {
    localStorage.setItem(key, JSON.stringify(record));
    if (record.bestClear) {
      write(
        "bestRecord",
        "个人最快抢修 / BEST REPAIR　" +
          record.bestClear.toFixed(2) +
          " s　 ·　胜场 / WINS " +
          record.wins,
      );
      return;
    }
    write(
      "bestRecord",
      (stats.score > field("bestScore") && field("matches") > 0
        ? "刷新纪录 / NEW BEST "
        : "本机最佳 / PERSONAL BEST ") +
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

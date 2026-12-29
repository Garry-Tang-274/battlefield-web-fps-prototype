import { MAPS } from "./maps.js?rev=20261229-r4";
import { SHORTCUTS, WHEEL } from "./shortcuts.js?rev=20261229-r4";
import { nearbyFrag } from "./danger.js?rev=20261229-r4";
import { warning, BATTERY, plotBarrage } from "./barrage.js?rev=20261229-r4";
import { RAINLINE } from "./rainline.js?rev=20261229-r4";
import { captions } from "./reports.js?rev=20261229-r4";
import { isSquadCall } from "./dispatch.js?rev=20261229-r4";
import { ledge } from "./mantle.js?rev=20261229-r4";
import { flareWarning, landingTime } from "./canopy.js?rev=20261229-r4";
import { initialBriefing, selectSortie } from "./sorties.js?rev=20261229-r4";
import { displayCourse } from "./range-course.js?rev=20261229-r4";
import { Feedback } from "./feedback.js?rev=20261229-r4";
import { createFieldDisplay } from "./field-display.js?rev=20261229-r4";
import { SPEED, holdAngle } from "./ballistics.js?rev=20261229-r4";
import {
  armed,
  fireLabels,
  triggerMode,
  spreadOf,
  loadPhase,
} from "./gunplay.js?rev=20261229-r4";
import { vehicleBrief } from "./locker.js?rev=20261229-r4";
import { LIFT_HEIGHT } from "./airlift.js?rev=20261229-r4";
import { KITS } from "./field-kit.js?rev=20261229-r4";
import { salvageTarget } from "./salvage.js?rev=20261229-r4";
import { linkDestination } from "./broadside-tactics.js?rev=20261229-r4";
import { stance } from "./movement.js?rev=20261229-r4";
import { SIZES } from "./theatre.js?rev=20261229-r4";
import { mobilePost } from "./transport.js?rev=20261229-r4";
import { actionsOf } from "./drive-powers.js?rev=20261229-r4";
import {
  AUX,
  withAux,
  gunReadyIn,
  spreadAux,
} from "./coaxial.js?rev=20261229-r4";
import { GUNS } from "./ordnance.js?rev=20261229-r4";
import { heavyHull } from "./armor.js?rev=20261229-r4";
import {
  chargeSource,
  alarmHeading,
  SHROUD_DELAY,
  rack,
  rackTime,
} from "./shroud.js?rev=20261229-r4";
import {
  FLARE_HEIGHT,
  FLARE_DELAY,
  interference,
  flareCharge,
} from "./decoys.js?rev=20261229-r4";
import { ranging } from "./gunnery.js?rev=20261229-r4";
import {
  canDirect,
  commandPoint,
  crewFocus,
} from "./squads.js?rev=20261229-r4";
import { drawChart } from "./tactical-map.js?rev=20261229-r4";
import { createDeployMap } from "./deploy-map.js?rev=20261229-r4";
import {
  AID_SECONDS,
  aidEnabled,
  canRevive,
  aided,
} from "./rescue.js?rev=20261229-r4";
import {
  isRange,
  MODES,
  activePoint,
  home,
  carries,
} from "./modes.js?rev=20261229-r4";
import { blackoutTitle } from "./blackout.js?rev=20261229-r4";
import { inbound } from "./signal-run.js?rev=20261229-r4";
import {
  alarmAction,
  modePicker,
  missionHeader,
  updateArrow,
  redeployByAir,
  hasLanes,
  results,
  scoreDetail,
  vehicleReport,
} from "./match-ui.js?rev=20261229-r4";
import {
  WEAPONS,
  GEAR,
  RECOVER_AFTER,
  RIFT,
  DEFAULT_SETTINGS,
} from "./config.js?rev=20261229-r4";
import {
  clamp,
  distance,
  surfaceHeight,
  lineOfSight,
} from "./core.js?rev=20261229-r4";
import { screened } from "./smoke.js?rev=20261229-r4";
import { weatherName } from "./weather.js?rev=20261229-r4";
import { orderName, orderedMarker } from "./orders.js?rev=20261229-r4";

export const $ = (id) => document.getElementById(id);
export const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
const shortcuts = ["quickQ", "mouseBack", "mouseForward"];
// Only surface limited stock while holding the launcher. Keep the
// original pulse count and timer available even after the last cell.
function riftStock(source, limit) {
  return "　RIFT ×" + Math.max(0, limit - (source.rifts ?? 0));
}
const plateLabels = {
  front: "正面 / FRONT",
  side: "侧面 / SIDE",
  rear: "车尾 / REAR",
};
const tints = {
  issue: null,
  lime: "#b5ff25",
  aqua: "#54f8ff",
  gold: "#ffcb27",
  rose: "#ff52bd",
  white: "#fff",
};

function settingsPages() {
  for (const id of [...shortcuts, "wheelCycle"]) {
    const list = id === "wheelCycle" ? WHEEL : SHORTCUTS;
    for (const [action, label] of Object.entries(list)) {
      const key = action.replace(/^(?:Digit|Key)/, "");
      $(id).add(
        new Option((key.length === 1 ? key + " · " : "") + label, action),
      );
    }
  }
  const buttons = Array.from($("settingPages").children);
  for (const tab of buttons) {
    tab.onclick = () => {
      for (const button of buttons) {
        const active = button === tab;
        button.setAttribute("aria-pressed", String(active));
        $(button.getAttribute("aria-controls")).inert = !active;
      }
      $("settingsMenu").firstElementChild.scrollTop = 0;
    };
  }
}
export function readSettings() {
  let stored = {};
  try {
    stored =
      JSON.parse(localStorage.getItem("frontline.settings.v2") || "{}") || {};
  } catch {}
  const s = { ...DEFAULT_SETTINGS };
  for (const [key, min, max] of [
    ["volume", 0, 1],
    ["music", 0, 1],
    ["sensitivity", 0.2, 2.5],
    ["aimSensitivity", 0.4, 1.6],
    ["fov", 65, 105],
    ["shake", 0, 1],
    ["hudScale", 0.85, 1.2],
    ["sightSize", 0.75, 2],
  ])
    if (Number.isFinite(stored[key])) s[key] = clamp(stored[key], min, max);
  for (const key of [
    "invertY",
    "rawInput",
    "toggleAim",
    "toggleSprint",
    "toggleCrouch",
    "hitSound",
    "hitValues",
    "dispatchVoice",
    "showFps",
    "rain",
    "dynamicWeather",
    "dusk",
  ])
    if (typeof stored[key] === "boolean") s[key] = stored[key];
  if (["high", "balanced", "low"].includes(stored.quality))
    s.quality = stored.quality;
  if (["adaptive", "full", "focus"].includes(stored.hudStyle))
    s.hudStyle = stored.hudStyle;
  for (const id of shortcuts)
    if (typeof stored[id] === "string" && Object.hasOwn(SHORTCUTS, stored[id]))
      s[id] = stored[id];
  if (
    typeof stored.wheelCycle === "string" &&
    Object.hasOwn(WHEEL, stored.wheelCycle)
  )
    s.wheelCycle = stored.wheelCycle;
  if (["dynamic", "fixed", "dot"].includes(stored.sightShape))
    s.sightShape = stored.sightShape;
  if (
    typeof stored.sightTint === "string" &&
    Object.hasOwn(tints, stored.sightTint)
  )
    s.sightTint = stored.sightTint;
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches &&
    !("shake" in stored)
  )
    s.shake = 0;
  return s;
}
const stanceName = {
  canopy: "滑翔 / GLIDE",
  swim: "游泳 / SWIM",
  vault: "翻越 / VAULT",
  mantle: "攀爬 / MANTLE",
  slide: "滑铲 / SLIDING",
  dive: "飞扑 / DIVE",
  prone: "卧倒 / PRONE",
  air: "腾空 / AIRBORNE",
  crouch: "蹲伏 / CROUCHED",
  lean: "探身 / LEAN",
  sprint: "冲刺 / SPRINT",
  standing: "步兵 / INFANTRY",
};

function driveMeter(id, name, fraction, locked, hint = "") {
  const row = $(id);
  const label = row.children[1];
  if (label.textContent !== name) label.textContent = name;
  const charge = fraction >= 1 ? 100 : Math.min(99, Math.round(fraction * 100));
  const value =
    hint ||
    (locked ? "冷却 / CD" : charge === 100 ? "就绪 / RDY" : charge + "%");
  if (row.lastElementChild.textContent !== value)
    row.lastElementChild.textContent = value;
  row.style.setProperty("--charge", charge + "%");
  row.classList.toggle("ready", charge === 100 && !locked && !hint);
  row.classList.toggle("cooling", locked);
}

function vehicleGauges(g, j) {
  const type = j.chassis;
  const readout = {
    name: type.code,
    controls: "W/S 前后 · A/D 转向 · 空格制动 / BRAKE",
    alert: j.blocked,
    text: false,
  };
  if (type.artillery) {
    const plan = j.barrage;
    const pin = g.guide.pin?.at;
    const aimed = pin && !plan ? plotBarrage(j, pin) : null;
    const metres = plan?.metres ?? aimed?.metres;
    const release = plan?.release != null && g.time >= plan.release;
    return {
      ...readout,
      value: metres ? Math.round(metres) : Math.round(Math.abs(j.speed) * 3.6),
      unit: metres ? "m" : "km/h",
      label: j.power.line ? "横列 / LINE" : "集中 / BOX",
      status: release
        ? "收架 / PACKING"
        : plan
          ? plan.launched
            ? "齐射 / FIRING　" + (plan.last + 1) + " / 4"
            : "架设 / BRACING　" + Math.round(j.brace * 100) + "%"
          : aimed?.reason ||
            (metres
              ? "标点 / PIN　" + aimed.flight.toFixed(1) + " s"
              : "射程 / RANGE　32–310 m"),
      alert: !!aimed?.reason || j.blocked,
      controls: plan
        ? plan.launched
          ? "收架后可移动 / HOLD"
          : "G 取消 / CANCEL　·　松开方向键 / STAY STILL"
        : "右键俯瞰 / RMB　WASD 移落区　左键齐射 / LMB",
      bar: plan
        ? j.brace
        : metres
          ? metres / BATTERY.max
          : Math.abs(j.speed) / type.top,
    };
  }
  if (type.air) {
    const climb = (j.vertical > 0 ? "+" : "") + j.vertical.toFixed(1) + " m/s";
    if (type.jet) {
      const phase = j.jetPhase;
      return {
        ...readout,
        value: Math.round(j.altitude),
        unit: "m",
        label: "高度 / ALTITUDE",
        status: j.blocked
          ? "空间受阻 / BLOCKED"
          : phase === "parked"
            ? "准备起飞 / READY"
            : phase === "launch"
              ? "垂直起飞 / LAUNCH"
              : phase === "approach"
                ? "返航中 / RETURN"
                : phase === "landing"
                  ? "正在降落 / LANDING"
                  : j.jetTurn
                    ? "边界回转 / TURN ASSIST"
                    : j.sport
                      ? "加速 / BOOST"
                      : "巡航 / CRUISE　" + climb,
        bar: j.speed / type.top,
        controls:
          phase === "parked"
            ? "空格起飞 / SPACE TO LAUNCH"
            : j.autoLand
              ? "R 取消返航 / CANCEL RETURN"
              : "W/S 变速　A/D 转弯　空格 ↑　C ↓　R 返航",
      };
    }
    const cruise = type.tilt && j.cruise > 0.06;
    return {
      ...readout,
      value: Math.round(j.altitude),
      unit: "m",
      label: "高度 / ALTITUDE",
      status: j.blocked
        ? "空间受阻 / BLOCKED"
        : j.autoLand
          ? "自动降落 / LANDING"
          : j.rpm < 0.72
            ? "旋翼启动 / SPOOLING"
            : cruise
              ? "巡航 / CRUISE　" + climb
              : "升降 / VERTICAL　" + climb,
      bar: cruise ? j.cruise : j.rpm,
      controls: j.crewSeat
        ? "T 指定盘旋 / ORBIT　X 悬停 / HOLD　Z 驾驶 / PILOT"
        : "空格 ↑　C ↓　R 降落 / LAND　" +
          (type.tilt ? "⇧ + W 巡航 / CRUISE > 7 m" : "WASD 飞行 / FLY"),
    };
  }
  if (type.walker)
    return {
      ...readout,
      value: Math.floor(100 * j.brace),
      unit: "%",
      label: "锚定 / BRACE",
      status: j.blocked
        ? "前方水域 / WATER"
        : j.brace >= 1
          ? "强化就绪 / BRACED"
          : j.brace > 0
            ? "锚定切换 / SHIFTING"
            : Math.abs(j.drift) > 0.7
              ? "侧移 / STRAFE"
              : "步行 / WALK",
      bar: j.brace,
      controls: "WASD 平移 / STRAFE　按住空格锚定 / HOLD SPACE",
    };
  if (type.foil && g.teamSize <= 6)
    return {
      ...readout,
      value: Math.abs(Math.round(j.speed * 3.6)),
      unit: "km/h",
      label: "陆行 / WHEELS",
      status: "近距陆行 / LAND ONLY",
      bar: Math.abs(j.speed) / type.top,
      controls: "WASD 驾驶 / DRIVE　空格制动 / BRAKE",
    };
  if (type.foil)
    return {
      ...readout,
      value: Math.floor(j.battery * 100),
      unit: "%",
      label: "电量 / BATTERY",
      status: j.sport
        ? "水翼加速 / BOOST"
        : j.afloat
          ? "水面巡航 / CRUISE"
          : "陆地轮行 / WHEELS",
      bar: j.battery,
      alert: j.battery < 0.15,
      controls: "W + ⇧ 水上加速 / WATER BOOST　空格制动 / BRAKE",
    };
  if (
    j.id === "orca" ||
    (j.id === "bison" && (isRange(g.mode) || j.power.aux.selected))
  ) {
    const wait = gunReadyIn(j, actionsOf(j));
    const a = j.power.aux;
    if (a.selected)
      return {
        ...readout,
        label: "并列机枪 / COAX",
        name: AUX[j.id].code,
        value: Math.round(a.heat * 100),
        unit: "%",
        bar: a.heat,
        alert: a.heat > 0.8 || a.lock,
        status: a.lock ? "冷却 / COOLING" : "热量 / HEAT",
        controls: "W/S 前后 · A/D 转向 · 鼠标独立瞄准 / AIM",
      };
    return {
      ...readout,
      value: wait > 0 ? Math.max(0.1, wait).toFixed(1) : "就绪",
      unit: wait > 0 ? "s" : "RDY",
      text: wait <= 0,
      label: j.id === "orca" ? "独立炮塔 / TURRET" : "重击炮 / CRUSH",
      status: j.power.locked
        ? "回充 / RECHARGING"
        : wait > 0
          ? "重击冷却 / CYCLING"
          : j.id === "orca"
            ? "重甲 / HEAVY ARMOR"
            : "履带车 / BISON",
      bar: 1 - wait / actionsOf(j).interval,
      controls: "W/S 前后 · A/D 转向 · 鼠标独立瞄准 / AIM",
    };
  }
  if (type.boost)
    return {
      ...readout,
      value: Math.round(j.battery * 100),
      unit: "%",
      label: "电量 / BOOST",
      status: j.blocked
        ? "前方水域 / WATER"
        : j.sport
          ? "加速 / BOOST"
          : j.battery < 1 && Math.abs(j.throttle) < 0.2
            ? "回充 / REGEN"
            : "电驱 / ELECTRIC",
      bar: j.battery,
      alert: j.blocked || j.battery < 0.2,
      controls: "WASD · ⇧ 加速 / BOOST · 空格制动 / BRAKE",
    };
  if (j === g.world.jeep)
    return {
      ...readout,
      name: "HMG-50",
      value: Math.round((1 - j.heat) * 100),
      unit: "∞",
      label: "车载机枪 / TURRET",
      status: j.blocked
        ? "前方水域 / WATER"
        : j.overheated
          ? "机枪冷却 / COOLING"
          : "热容量 / HEAT CAPACITY",
      bar: j.heat,
      alert: j.blocked || j.heat > 0.8,
    };
  // Ground transports have no magazine. Surface and service state take its
  // place; the left dial continues to show actual speed and direction.
  const parked = Math.abs(j.speed) < 0.5;
  const active = type.tracked && !isRange(g.mode) && mobilePost(g, true) === j;
  const [label, value, unit, status] = type.amphibious
    ? [
        "水陆两栖 / AMPHIBIOUS",
        j.afloat ? "水面" : "陆地",
        j.afloat ? "WATER" : "LAND",
        "A / D 原地转向 / PIVOT",
      ]
    : type.tracked
      ? [
          "机动部署 / MOBILE POST",
          active ? "就绪" : parked ? "停驻" : "行驶",
          active ? "READY" : parked ? "PARKED" : "MOVING",
          isRange(g.mode)
            ? "A / D 原地转向 / PIVOT"
            : active
              ? "下车启用 / EXIT TO DEPLOY"
              : "远离基地与敌人停稳 / PARK IN A SAFE AREA",
        ]
      : [
          "补给卡车 / LOGISTICS",
          parked ? "停驻" : "行驶",
          parked ? "PARKED" : "MOVING",
          parked
            ? "步兵靠近自动补给 / AUTO RESUPPLY"
            : "停稳后补给 / PARK TO RESUPPLY",
        ];
  return {
    ...readout,
    label,
    value,
    unit,
    text: true,
    status: j.blocked ? "前方水域 / WATER" : status,
    bar: Math.abs(j.speed) / (j.afloat ? type.waterSpeed : type.top),
  };
}

export class Interface {
  constructor(settings, callbacks) {
    this.settings = settings;
    this.callbacks = callbacks;
    this.weapon = 0;
    this.builds = WEAPONS.map(() => 0);
    // A shared assault link preselects a sortie. Never start a match or
    // overwrite the player's saved scale and garage just by opening it.
    const query = new URLSearchParams(location.search);
    this.savedDusk = settings.dusk;
    const light = query.get("light");
    if (light === "day" || light === "dusk") settings.dusk = light === "dusk";
    const ride = query.get("assault");
    this.assaultRide = [
      "osprey",
      "orca",
      "kite",
      "peregrine",
      "bastion",
      "marlin",
      "squall",
    ].includes(ride)
      ? ride
      : null;
    const op = query.get("operation");
    this.blackout = op === "blackout";
    this.attack = query.get("role") === "defend" ? -1 : 1;
    this.mode = this.blackout
      ? "breakthrough"
      : Object.hasOwn(MODES, op)
        ? op
        : this.assaultRide
          ? "breakthrough"
          : "conquest";
    this.requestDrop =
      !this.assaultRide &&
      query.get("insertion") === "air" &&
      (hasLanes(this.mode, 32) || this.mode === "training");
    if (this.requestDrop) this.assaultRide = "foot";
    this.feedback = new Feedback(settings);
    this.messageTime = 0;
    this.scoreTime = 0;
    this.damageTime = 0;
    this.feed = [];
    this.map = $("minimap").getContext("2d");
    this.deployMap = createDeployMap(callbacks.uiSound, callbacks.approach);
    this.nova = [...$("novaMarks").children].map((el) => ({
      el,
      v: new window.THREE.Vector3(),
    }));
    this.map.scale(3, 3);
    this.landing = new window.THREE.Vector3();
    this.spot = new window.THREE.Vector3();
    $("loadoutOptions").innerHTML = WEAPONS.map(
      (w, i) =>
        `<button class="loadout ${i === 0 ? "active" : ""}" data-weapon="${i}" aria-label="${w.name} ${w.zh} / ${w.en}" aria-pressed="${i === 0}"><small>0${i + 1}</small><i style="--pose:${i * 25}%" aria-hidden="true"></i></button>`,
    ).join("");
    $("weaponSlots").innerHTML =
      GEAR.map(
        (w, i) =>
          `<div class="weapon-slot" data-slot="${i}"><small>${i + 1}</small>${i === RIFT ? "反甲" : w.name}</div>`,
      ).join("") +
      '<div id="rainSlot" class="weapon-slot"><small>7</small><span>雷幕</span></div>' +
      '<div id="wedgeSlot" class="weapon-slot"><small>8</small><span>破门楔</span></div>';
    this.instruments = createFieldDisplay();
    for (const button of document.querySelectorAll("[data-weapon]"))
      button.onclick = () => {
        this.selectWeapon(Number(button.dataset.weapon));
        callbacks.uiSound();
      };
    $("lightSwitch").onclick = () => {
      this.savedDusk = settings.dusk = !settings.dusk;
      this.saveSettings();
      callbacks.weatherChanged();
      callbacks.uiSound();
    };
    for (const button of document.querySelectorAll("[data-weather]")) {
      button.onclick = () => {
        settings.rain = button.dataset.weather === "squall";
        settings.dynamicWeather = button.dataset.weather === "dynamic";
        this.saveSettings();
        callbacks.weatherChanged();
        callbacks.uiSound();
      };
    }
    let size, field;
    try {
      size = Number(localStorage.getItem("frontline.size.v1"));
      field = localStorage.getItem("frontline.field.v1");
    } catch {}
    this.teamSize =
      this.assaultRide ||
      this.mode === "escort" ||
      this.mode === "salvage" ||
      this.mode === "broadside"
        ? 32
        : SIZES.includes(size)
          ? size
          : 16;
    // Share an exact matchup without changing the player's saved size.
    // Vehicle starts and airborne drops require their existing full map;
    // named sorties below also keep their own prescribed size.
    const matchup = Number(query.get("size"));
    if (!this.assaultRide && SIZES.includes(matchup)) this.teamSize = matchup;
    this.chooseField(Object.hasOwn(KITS, field) ? field : "medic");
    this.drill = this.mode === "training" && query.get("drill") === "1";
    if (this.drill) {
      this.assaultRide = "foot";
      this.requestDrop = false;
    }
    const brief = initialBriefing();
    if (brief.sortie) {
      selectSortie(this, brief.sortie);
      if (brief.intercept) this.attack = 1;
    } else this.lastLight = this.blackout && query.get("lastlight") === "1";
    this.bindMap(brief.map);
    for (const b of document.querySelectorAll("[data-map]"))
      b.onclick = () => {
        if ($("startButton").disabled) return;
        callbacks.uiSound();
        callbacks.mapChanged(b.dataset.map, this.fieldSize);
      };
    const objective = modePicker(this);
    const [topic, tip, detail] =
      brief.hint ??
      (this.airborne
        ? [
            "伞降 / AIR DROP",
            "W 滑翔，A / D 侧移，S 减速。按住 Shift 俯冲。",
            "W glide · A / D bank · S brake · Hold Shift to dive.",
          ]
        : this.mode !== "challenge" &&
            this.assaultRide &&
            this.assaultRide !== "foot"
          ? vehicleBrief(this.assaultRide)
          : objective);
    $("launchTitle").textContent = brief.title;
    $("launchEnglish").textContent = brief.en;
    $("launchTopic").textContent = topic;
    $("launchTip").textContent = tip;
    $("launchDetail").textContent = detail;
    settingsPages();
    for (const id of [
      ...shortcuts,
      "wheelCycle",
      "sightSize",
      "sightShape",
      "sightTint",
      "hitValues",
      "volume",
      "music",
      "sensitivity",
      "aimSensitivity",
      "fov",
      "shake",
      "hudScale",
      "quality",
      "hudStyle",
      "invertY",
      "rawInput",
      "toggleAim",
      "toggleSprint",
      "toggleCrouch",
      "hitSound",
      "dispatchVoice",
      "showFps",
    ]) {
      $(id).addEventListener("input", () => {
        settings[id] =
          $(id).type === "checkbox"
            ? $(id).checked
            : $(id).tagName === "SELECT"
              ? $(id).value
              : Number($(id).value);
        this.saveSettings();
        callbacks.settingsChanged();
      });
    }
    $("resetSettings").onclick = () => {
      Object.assign(settings, DEFAULT_SETTINGS);
      this.savedDusk = settings.dusk;
      this.saveSettings();
      callbacks.settingsChanged();
    };
    this.selectWeapon(0);
    this.syncSettings();
  }
  get marketApproach() {
    return (
      this.sortie === "market" &&
      this.mode === "conquest" &&
      this.region === "bellmarket" &&
      this.fieldSize === 6
    );
  }
  get entryDrill() {
    return (
      this.drill &&
      this.mode === "training" &&
      this.region === "bellmarket" &&
      this.fieldSize === 6
    );
  }
  get fieldSize() {
    return this.mode === "challenge" ? 6 : this.teamSize;
  }
  chooseField(initial) {
    const symbols = {
      medic: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
      tech: "M7 3l4 4-4 4-4-4a6 6 0 0 0 7 7l6.6 6.6a2.8 2.8 0 0 0 4-4L14 10a6 6 0 0 0-7-7Z",
      recon: "M6 6a8.5 8.5 0 1 0 12 0M9 9a4.2 4.2 0 1 0 6 0M12 12l8-9",
      post: "M6 21 12 5l6 16M9 15h6M8 19h8M8 3a5 5 0 0 0 0 6M16 3a5 5 0 0 1 0 6M4 1a9 9 0 0 0 0 10M20 1a9 9 0 0 1 0 10",
    };
    const buttons = [];
    const select = (id) => {
      this.fieldKit = id;
      for (const button of buttons)
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.field === id),
        );
      const [zh, en] = KITS[id].hint.split(" / ");
      const english = document.createElement("span");
      english.textContent = en;
      $("fieldHint").replaceChildren(zh, english);
    };
    for (const panel of document.querySelectorAll(".field-options")) {
      for (const [id, def] of Object.entries(KITS)) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.field = id;
        b.title = def.hint;
        const [zh, en] = def.name.split(" / ");
        b.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
          symbols[id] +
          '"/></svg>' +
          zh +
          "<small>" +
          en +
          "</small>";
        b.onclick = () => {
          select(id);
          this.callbacks.uiSound();
          try {
            localStorage.setItem("frontline.field.v1", id);
          } catch {}
        };
        panel.appendChild(b);
        buttons.push(b);
      }
    }
    select(initial);
  }
  saveSettings() {
    try {
      localStorage.setItem(
        "frontline.settings.v2",
        JSON.stringify({ ...this.settings, dusk: this.savedDusk }),
      );
    } catch {
      $("settingsMenu").querySelector(".settings-note").textContent =
        "仅本次会话生效 / Session only: browser storage is unavailable";
    }
    this.syncSettings();
  }
  syncSettings() {
    const dusk = this.settings.dusk;
    $("lightSwitch").setAttribute("aria-pressed", String(dusk));
    $("localTime").textContent = (dusk ? "18:50" : "17:40") + " LOCAL";
    $("menu").classList.toggle("dusk", dusk);
    for (const button of document.querySelectorAll("[data-weather]")) {
      button.setAttribute(
        "aria-pressed",
        String(weatherName(this.settings) === button.dataset.weather),
      );
    }
    for (const [key, value] of Object.entries(this.settings)) {
      if (!$(key)) continue;
      if ($(key).type === "checkbox") $(key).checked = value;
      else $(key).value = value;
      if ($(key + "Output"))
        $(key + "Output").textContent =
          key === "fov"
            ? `${value}°`
            : key === "sensitivity"
              ? `${value.toFixed(1)}×`
              : `${Math.round(value * 100)}%`;
    }
    document.documentElement.style.setProperty(
      "--hud-scale",
      this.settings.hudScale,
    );
    show("performance", this.settings.showFps);
    $("hud").dataset.style = this.settings.hudStyle;
    $("damageTally").hidden = !this.settings.hitValues;
    for (const target of [$("hud"), $("calibration")]) {
      const tone = tints[this.settings.sightTint];
      target.style.setProperty("--sight-size", this.settings.sightSize);
      target.style.setProperty("--sight-ink", tone ?? "");
      target.dataset.shape = this.settings.sightShape;
      target.classList.toggle("tinted", !!tone);
    }
  }
  selectWeapon(i) {
    this.weapon = i;
    this.onWeaponChanged?.();
    const w = WEAPONS[i];
    $("loadoutName").textContent = w.name;
    $("loadoutType").textContent = `${w.zh} / ${w.en}`;
    $("weaponIndex").dataset.name = w.name;
    $("weaponIndex").textContent = `0${i + 1} / 05`;
    const [zh, en] = w.description.split(" / ");
    const translation = document.createElement("span");
    translation.textContent = en;
    $("loadoutDescription").replaceChildren(zh, translation);
    // The last distance is where damage starts to fall, not where a
    // projectile despawns. Show pellet count rather than a guaranteed hit.
    const damage = w.pellets > 1 ? w.damage + "×" + w.pellets : w.damage;
    $("weaponBars").innerHTML = [
      ["伤害 / DMG", damage],
      ["射速 / RPM", Math.round(60 / w.interval)],
      ["满伤 / FULL", w.falloff + " m"],
    ]
      .map(
        ([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`,
      )
      .join("");
    for (const b of document.querySelectorAll("[data-weapon]")) {
      const active = Number(b.dataset.weapon) === i;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    }
  }
  bindMap(id, remember = false) {
    const m = MAPS[id];
    this.region = id;
    for (const b of document.querySelectorAll("[data-map]"))
      b.setAttribute("aria-pressed", String(b.dataset.map === id));
    $("opName").textContent = "战区 " + m.number + "　/　THEATRE " + m.number;
    $("opTitle").textContent = m.name;
    $("opMotto").textContent = m.en;
    const brief =
      this.fieldSize === 6 || (id !== "breakwater" && id !== "railhead")
        ? m.brief
        : id === "railhead"
          ? [
              "穿过转运棚，沿跨海桥驶向风场。",
              "Cross the rail yard to the wind farm.",
            ]
          : [
              "中继塔与干船坞，隔海相望。",
              "A strait divides the relay and dry dock.",
            ];
    $("opBrief").innerHTML = brief[0] + "<br><span>" + brief[1] + "</span>";
    $("mapCaption").textContent = m.name + " / " + m.en;
    $("theatreName").textContent = m.name + " / OPERATION " + m.en;
    if (!remember) return;
    try {
      localStorage.setItem("frontline.region.v1", id);
    } catch {}
  }
  bindPoints(points, mission = null) {
    $("hud").classList.toggle("wide-field", points.length > 3);
    const badges =
      points[0]?.band == null ? points : [...points].sort((a, b) => a.x - b.x);
    $("pointBadges").innerHTML = badges
      .map(
        (p) =>
          `<div class="point-badge" id="badge${p.id}"><span>${p.id}</span></div>`,
      )
      .join("");
    const labels = [
      ...points,
      { id: "Link", symbol: "◆", name: "信标", en: "BEACON" },
      { id: "Home", symbol: "⌂", name: "接收区", en: "UPLINK" },
      { id: "Order", symbol: "T", name: "集结", en: "RALLY" },
      { id: "Crossfire", symbol: "»", name: "火力掩护", en: "COVER" },
      { id: "Pin", symbol: "◆", name: "标记", en: "PIN" },
      { id: "Courier", symbol: "+", name: "补给机", en: "SUPPLY" },
      { id: "Breach", symbol: "»", name: "破障", en: "BREACH" },
      ...(mission?.broadside?.lanes ?? []).map((q) => ({
        id: "Ship" + q.id,
        symbol: q.id,
        name: "火控器",
        en: "LINK",
        link: q,
      })),
      ...(mission?.escort?.lanes ?? []).map((q) => ({
        id: "Flight" + q.id,
        symbol: q.id,
        name: q.name,
        en: q.en,
        flight: q,
      })),
      ...(mission?.escort?.lanes ?? [])
        .filter((q) => q.relay)
        .map((q) => ({
          id: "Relay" + q.id,
          symbol: "ϟ",
          name: "供能站",
          en: "RELAY",
          spur: q,
        })),
      ...(mission?.salvage
        ? [
            { id: "Cargo", symbol: "◆", name: "黑匣", en: "CASE" },
            { id: "Bank", symbol: "↑", name: "回收站", en: "BANK" },
          ]
        : []),
      ...Array.from({ length: this.fieldSize - 1 }, (_, i) => ({
        id: "Aid" + i,
        index: i,
        symbol: "+",
        name: "救援",
        en: "REVIVE",
      })),
    ];
    $("objectiveMarkers").innerHTML = labels
      .map(
        (p) =>
          `<div class="objective-marker" id="marker${p.id}"><b>${p.symbol || p.id}</b><small>${p.name} / ${p.en}</small><span></span></div>`,
      )
      .join("");
    $("markerHome").classList.add("owned");
    this.home = home(1);
    this.rival = home(-1);
    this.markers = labels.map((point) => ({
      point,
      el: $("marker" + point.id),
      v: new window.THREE.Vector3(),
    }));
  }
  start(g) {
    const [zh, en] = (
      g.blackout ? blackoutTitle(g.blackout) : MODES[g.mode].title
    ).split(" / ");
    $("reportTitle").innerHTML = zh + " <span>" + en + "</span>";
    const solo = isRange(g.mode),
      map = MAPS[this.region];
    $("reportMap").textContent =
      map.name +
      " / " +
      map.en +
      (solo ? "" : " · " + g.teamSize + " v " + g.teamSize + " · AI");
    $("scoreboard").classList.toggle("large", !solo && g.teamSize > 6);
    $("scoreboard").classList.toggle("battalion", !solo && g.teamSize === 32);
    this.reportAfter = 0;
    this.frontDisplay = {};
    $("modeLabel").classList.remove("holding");
    $("spawnSelect").dataset.points = "";
    $("hud").classList.toggle("trial", g.mode === "challenge");
    $("mapHint").textContent = g.radio ? "地图 · 支援 / MAP" : "全图 / MAP";
    this.update(0, g);
  }
  deployment(g, opening = true) {
    if (opening) this.deniedPost = null;
    return this.deployMap(g, this.chart, opening, true);
  }
  blockPost(g, choice) {
    this.deniedPost = { choice, until: g.time + 1.5 };
    this.deployment(g, false);
  }
  results(g) {
    results(g);
  }
  // Aim-sensitive graphics run at render cadence, not the roster's 30 Hz.
  project(g, sight = null) {
    const p = g.player;
    const reticle = $("crosshair");
    const h = innerHeight,
      w = innerWidth;
    if (
      sight ||
      !isRange(g.mode) ||
      g.guide.pin ||
      g.spot ||
      p.para ||
      g.course
    )
      g.camera.updateMatrixWorld();
    displayCourse(g, this.landing);
    const call = $("callFire"),
      held = g.call && g.time - g.call.started > 0.1;
    if (call.hidden === !!held) call.hidden = !held;
    if (held)
      call.firstElementChild.style.transform =
        "scaleX(" +
        clamp((g.time - g.call.started) / (g.call.due - g.call.started), 0, 1) +
        ")";
    const ping = $("spotMarker"),
      spot = g.spot;
    let display = false;
    if (spot && !p.dead && !screened(g, g.camera.position, spot)) {
      const at = this.spot.copy(spot);
      if (spot.hull) at.y += 1.65;
      if (lineOfSight(g.camera.position, at, g.world.colliders)) {
        at.project(g.camera);
        display =
          at.z >= -1 &&
          at.z < 1 &&
          Math.abs(at.x) < 0.94 &&
          at.y > -0.92 &&
          at.y < 0.75;
        if (display) {
          ping.style.translate =
            Math.round(at.x * w * 0.5) +
            "px " +
            Math.round(-at.y * h * 0.5) +
            "px";
          ping.style.opacity = Math.min(1, (spot.until - g.time) * 1.8);
          const label =
            (spot.hull ? "▰  " : "") + Math.round(distance(p, spot)) + " m";
          if (ping.firstElementChild.textContent !== label)
            ping.firstElementChild.textContent = label;
        }
      }
    }
    if (ping.hidden === display) ping.hidden = !display;
    const marker = $("landingPoint"),
      landing = p.canopyLanding;
    if (p.para && landing && p.canopyHeight > 3.5) {
      const v = this.landing
        .set(landing.x, landing.y + 0.2, landing.z)
        .project(g.camera);
      marker.hidden =
        v.z < -1 ||
        v.z > 1 ||
        Math.abs(v.x) > 0.86 ||
        v.y < -0.81 ||
        v.y > 0.61;
      if (!marker.hidden)
        marker.style.translate = `${((v.x * w) / 2).toFixed(1)}px ${((-v.y * h) / 2).toFixed(1)}px`;
    } else if (!marker.hidden) marker.hidden = true;
    const marks = p.ride?.chassis.jet && p.ride.power.marks;
    show("novaMarks", !!marks?.length);
    if (marks?.length)
      this.nova.forEach(({ el, v }, i) => {
        const at = marks[i];
        if (at) v.copy(at).project(g.camera);
        el.hidden =
          !at ||
          v.z < -1 ||
          v.z > 1 ||
          Math.abs(v.x) > 0.99 ||
          Math.abs(v.y) > 0.98;
        if (!el.hidden)
          el.style.translate = `${((v.x * w) / 2).toFixed(1)}px ${((-v.y * h) / 2).toFixed(1)}px`;
      });
    let aimX = 0,
      aimY = 0;
    if (sight) {
      sight.project(g.camera);
      aimX = 0.5 * w * sight.x;
      aimY = -0.5 * h * sight.y;
    }
    if (sight || this.offsetSight) {
      const offset = sight ? `${aimX.toFixed(1)}px ${aimY.toFixed(1)}px` : "";
      reticle.style.translate = offset;
      // Give a high bore and its label priority over the route ribbon.
      $("bearingHint").style.visibility =
        sight && Math.abs(aimX) < 200 && aimY + h * 0.5 < 255 ? "hidden" : "";
      this.offsetSight = !!sight;
    }
    this.feedback.project(p.yaw, reticle.style.translate);
    // Convert the actual angular spread into the current lens in pixels.
    const coax = !!p.ride?.power.aux.selected;
    const bore = $("boreReadout");
    const laid = p.ride?.laid;
    const blocked = laid?.masked || laid?.limited;
    const optic = p.sensor;
    const optics = !!optic && !p.dead;
    const lost =
      !!sight &&
      (sight.z > 1 ||
        sight.z < -1 ||
        Math.abs(sight.x) > 0.94 ||
        Math.abs(sight.y) > 0.85);
    const caution = laid?.masked ? "炮口遮挡 / BLOCKED" : "俯仰受限 / LIMIT";
    const limit = $("opticLimit");
    limit.hidden = !(lost && blocked && !p.dead);
    if (!limit.hidden && limit.textContent !== caution)
      limit.textContent = caution;
    bore.hidden = !laid || coax || p.dead || optics;
    if (!bore.hidden) {
      const wait = gunReadyIn(p.ride, actionsOf(p.ride));
      const line = laid.masked
        ? "遮挡 / BLOCKED"
        : laid.limited
          ? "俯仰受限 / LIMIT"
          : (p.ride.power.ap ? "AP" : "HE") +
            " · " +
            (laid.metres ?? "—") +
            " m";
      if (bore.textContent !== line) bore.textContent = line;
      bore.classList.toggle("warn", blocked);
      bore.classList.toggle("cycling", wait > 0);
      bore.style.setProperty(
        "--cycle",
        100 * clamp(1 - wait / actionsOf(p.ride).interval, 0, 1) + "%",
      );
    }
    const pixelsPerRad = h * 0.5 * g.camera.projectionMatrix.elements[5];
    const fcs = $("gunSight");
    $("opticMask").hidden = fcs.hidden = !optics;
    reticle.classList.toggle("observing", optics);
    if (optics) {
      const { power, metres, lead, wait, heat, hot, masked, limited } = optic;
      const mark = pixelsPerRad * lead;
      const ticks = $("fcsLead");
      ticks.hidden = mark < 4 || mark > 90;
      if (!ticks.hidden) {
        ticks.classList.toggle("inner", mark > 53);
        ticks.style.setProperty("--ahead", mark.toFixed(2) + "px");
        ticks.style.rotate = g.camera.rotation.z.toFixed(4) + "rad";
      }
      fcs.classList.toggle("alert", hot || masked || limited || heat > 0.8);
      fcs.classList.toggle("loading", wait > 0);
      const status = masked
        ? "遮挡 / STOP"
        : limited
          ? "受限 / LIMIT"
          : hot
            ? "冷却 / HOT"
            : heat != null
              ? "热 " + Math.round(heat * 100) + "%"
              : wait > 0
                ? Math.max(0.1, wait).toFixed(1) + " s"
                : "就绪 / RDY";
      const range =
        metres == null ? "— — —" : String(metres).padStart(3, "0") + " m";
      const mag = power + "×" + (optic.ammo ? " · " + optic.ammo : "");
      if ($("fcsPower").textContent !== mag) $("fcsPower").textContent = mag;
      if ($("fcsRange").textContent !== range)
        $("fcsRange").textContent = range;
      if ($("fcsState").textContent !== status)
        $("fcsState").textContent = status;
      const level = heat ?? clamp(1 - wait / actionsOf(p.ride).interval, 0, 1);
      $("fcsDrum").style.setProperty("--fill", Math.round(100 * level) + "%");
    }
    const spread = coax
      ? spreadAux(p.ride) * pixelsPerRad
      : p.vehicle
        ? 6
        : spreadOf(p) * pixelsPerRad;
    reticle.classList.toggle("coax", coax);
    reticle.classList.toggle("hot", coax && p.ride.power.aux.heat > 0.8);
    reticle.style.setProperty(
      "--gap",
      clamp(3 + spread, 4, 48).toFixed(1) + "px",
    );
    reticle.classList.toggle("ads", p.ads > 0.6);
    reticle.classList.toggle("resting", p.braced > 0.65);
    reticle.classList.toggle(
      "reflex",
      !p.vehicle && p.weapon < 2 && p.ads > 0.6,
    );
    reticle.classList.toggle("turret", p.vehicle);
    const rift = !p.vehicle && p.weapon === RIFT;
    reticle.classList.toggle("rift", rift);
    const hull = p.contact;
    const mark = !!(hull && !hull.destroyed && (p.vehicle || rift));
    const jam = rift && interference(g, hull);
    reticle.classList.toggle("on-hull", mark && !jam);
    show("hullTarget", mark);
    if (mark) {
      const percent = Math.ceil((100 * hull.health) / hull.chassis.health);
      const tag = $("hullTarget");
      const switchToAP =
        !rift &&
        !coax &&
        GUNS[p.ride?.id] &&
        heavyHull(hull) &&
        !p.ride.power.ap;
      const hint = jam
        ? "干扰 / FLARES　" + jam.toFixed(1) + " s"
        : (plateLabels[p.aspect] ?? (switchToAP ? "R　穿甲 / AP" : ""));
      if (tag.dataset.face !== hint) tag.dataset.face = hint;
      tag.classList.toggle("vulnerable", p.aspect === "rear");
      const fault = hull.power?.fault;
      const sub = fault
        ? (fault.kind === "feed" ? "供弹 / FEED" : "动力 / DRIVE") +
          " ↓ " +
          Math.ceil(fault.left) +
          " s"
        : "";
      if (tag.dataset.fault !== sub) tag.dataset.fault = sub;
      const label = hull.chassis.code + "　" + percent + "%";
      if (tag.firstElementChild.textContent !== label) {
        tag.firstElementChild.textContent = label;
        tag.lastElementChild.style.width = percent + "%";
      }
    }
    const scoped = p.weapon === 3 && p.ads > 0.85 && !p.vehicle;
    show("scope", !p.dead && scoped);
    if (scoped && !p.dead) {
      const pixels = h * 0.5 * g.camera.projectionMatrix.elements[5];
      const instant = g.mode === "challenge";
      const ruler = $("scopeRuler");
      ruler.style.display = instant ? "none" : "";
      if (!instant) {
        if (Number(ruler.dataset.zero) !== p.zero)
          ruler.dataset.zero = String(p.zero);
        ruler.style.setProperty(
          "--unit",
          (pixels * holdAngle(200, p.pitch + p.recoil)).toFixed(2) + "px",
        );
        ruler.style.setProperty(
          "--lead",
          ((pixels * 4) / SPEED).toFixed(2) + "px",
        );
        ruler.style.rotate = g.camera.rotation.z.toFixed(3) + "rad";
      }
      const dial = $("scopeReadout");
      const metres =
        p.reading == null ? "---" : String(p.reading).padStart(3, "0");
      const text = instant ? "TRIAL" : metres + " m";
      if (dial.textContent !== text) dial.textContent = text;
      const data = $("scopePower");
      const label = p.zoom + "× / " + (instant ? "S-82" : "Z " + p.zero + " ±");
      if (data.textContent !== label) data.textContent = label;
      const focus = $("scopeFocus");
      const hint =
        (p.braced > 0.65 ? "⊥　" : "") +
        (p.exhausted
          ? "恢复 / REST"
          : p.focus > 0.54
            ? "屏息 / STEADY"
            : "⇧ 屏息 / FOCUS");
      if (focus.textContent !== hint) focus.textContent = hint;
      focus.classList.toggle("held", p.focus > 0.54);
      focus.style.setProperty("--breath", p.stamina / 100);
    }
    show(
      "crosshair",
      !lost &&
        !p.para &&
        !p.dead &&
        !p.vault &&
        !p.dive &&
        !(p.fieldTime > 0.16) &&
        !p.rescuing &&
        !p.operating &&
        !p.prepare &&
        !scoped &&
        p.inspect < 0.16,
    );
    this.instruments.updateTape(p.yaw, updateArrow(g));
    const pin = g.guide.pin;
    const markers =
      (!isRange(g.mode) || !!pin) && !scoped && !p.dead && p.inspect < 0.32;
    show("objectiveMarkers", markers);
    if (!markers) return;
    const command = commandPoint(g);
    const assigned = orderedMarker(g, command);
    for (const item of this.markers) {
      const { point, v, el } = item;
      let target = point,
        height = 6.6;
      const pinned = pin?.id === point.id;
      if (point.id === "Pin") {
        target = pinned ? pin.at : null;
        if (target) height = surfaceHeight(target.x, target.z) + 2.6;
      } else if (point.id === "Crossfire") {
        target = g.coverFire;
        if (target) {
          height = target.y + 1.6;
          el.classList.add("owned");
        }
      } else if (point.id === "Breach") {
        const f = g.radio?.flight;
        target = f?.kind === "breach" && !f.arrived ? f : null;
        if (target) {
          height = f.y + 3.9;
          el.classList.add("owned");
          const label =
            "破障 / BREACH　" +
            Math.max(0, Math.ceil(f.arrival - g.time)) +
            " s";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
        }
      } else if (point.id === "Courier") {
        const f = g.radio?.flight;
        target = f?.kind === "supply" && g.time < f.end ? f : null;
        if (target) {
          height = f.y + 5.25;
          el.classList.add("owned");
          const label =
            (f.arrived ? "补给 / REFILL " : "补给机 / ETA ") +
            Math.ceil((f.arrived ? f.end : f.arrival) - g.time) +
            " s" +
            (rift && f.arrived ? riftStock(f, GEAR[RIFT].reserve) : "");
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
        }
      } else if (point.index != null) {
        const b = g.bots[point.index];
        target =
          b && aidEnabled(g) && canRevive(b) && distance(p, b) < 25 ? b : null;
        if (target) height = b.y + 1.45;
      } else if (point.link) {
        const q = point.link;
        target = q.phase === "flight" ? null : linkDestination(g, q);
        if (target) {
          const live = q.phase === "link";
          height =
            (target.y || 0) +
            Math.min(
              5.6,
              (live || q.carrier ? 3.25 : 2.22) + 0.032 * distance(p, target),
            );
          const label = target.line
            ? "越线 / NORTH"
            : q.phase === "reset"
              ? "重置 / RESET " + Math.ceil(q.left) + " s"
              : live
                ? (q.side === 1 ? "掩护 / GUARD " : "摧毁 / SHOOT ") +
                  Math.ceil(q.left) +
                  " s"
                : q.side === 1
                  ? "护送 / ESCORT"
                  : q.side === -1
                    ? "拦截 / STOP"
                    : q.dropped > 0
                      ? "拾取 / PICK UP " + Math.ceil(q.dropped) + " s"
                      : "火控器 / PICK UP";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
          el.classList.toggle("owned", q.side === 1);
          el.classList.toggle("enemy", q.side === -1);
          el.classList.toggle("current", g.axis === q.lane);
          el.classList.toggle("alarmed", live && q.side === -1);
        }
      } else if (point.flight) {
        target = point.flight.locked ? null : point.flight;
        if (target) {
          height = 6.3;
          el.classList.toggle("owned", target.owner > 0);
          el.classList.toggle("enemy", target.owner < 0);
          el.classList.toggle(
            "current",
            g.teamSize <= 6 || g.axis === target.lane,
          );
        }
      } else if (point.spur) {
        const q = point.spur,
          r = q.relay;
        const d = distance(p, r);
        target =
          !q.locked &&
          (pinned || point.id === assigned || d < 83) &&
          d > r.radius
            ? r
            : null;
        if (target) {
          height = 3.25;
          el.classList.toggle("owned", r.team === 1);
          el.classList.toggle("enemy", r.team === -1);
          const label = r.team
            ? (r.team === 1 ? "我方供能 / BOOST " : "敌方供能 / RIVAL ") +
              Math.ceil(r.until - g.time) +
              " s"
            : "供能站 / RELAY";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
        }
      } else if (point.id === "Cargo" || point.id === "Bank") {
        const desired = p.haul ? "Bank" : "Cargo";
        target = point.id === desired ? salvageTarget(g) : null;
        if (target) {
          const pickup = point.id === "Cargo";
          height = pickup ? (target.y || 0) + 2.04 : 3.45;
          el.classList.toggle("owned", !pickup);
          const label = pickup
            ? target.count
              ? "黑匣 / CASE ×" + target.count
              : "空投区 / DROP"
            : target.name + " / BANK";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
        }
      } else if (point.id === "Link") {
        target = g.signal && !carries(g, p) ? g.signal : null;
        if (target) {
          const drop = inbound(target);
          el.classList.toggle("owned", target.side === 1);
          el.classList.toggle("enemy", target.side === -1);
          const label = drop
            ? "落区 / DROP"
            : target.side < 0
              ? "拦截 / STOP"
              : target.side > 0
                ? "接应 / ESCORT"
                : "信标 / BEACON";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
          const icon = drop ? "↓" : "◆";
          if (el.children[0].textContent !== icon)
            el.children[0].textContent = icon;
          height = target.carrier
            ? target.carrier.y + 3.28
            : surfaceHeight(target.x, target.z) + (drop ? 2.8 : 6.2);
        }
      } else if (point.id === "Home") {
        const rival = g.signal?.side === -1;
        target = rival
          ? this.rival
          : g.signal && (p.z < 40 || g.signal.side === 1)
            ? this.home
            : null;
        if (target) {
          el.classList.toggle("enemy", rival);
          el.classList.toggle("owned", !rival);
          const label = rival ? "敌方接收区 / RED" : "接收区 / UPLINK";
          if (el.children[1].textContent !== label)
            el.children[1].textContent = label;
        }
        height = 4.25;
      } else if (point.id === "Order") {
        target = assigned ? null : command;
        if (target) {
          height = surfaceHeight(target.x, target.z) + 2.48;
          const label = p.ride?.crewSeat ? "盘旋 / ORBIT" : orderName(g.order);
          const caption = el.querySelector("small");
          if (caption.textContent !== label) caption.textContent = label;
        }
      } else if (!activePoint(g, point)) target = null;
      else if (g.blackout) {
        target = point.panel;
        if (target.state === "off") target = null;
        else {
          height = target.y + Math.min(4.9, 2.4 + 0.037 * distance(p, target));
          const armed = target.state === "armed";
          el.classList.toggle("alarmed", armed);
          const caption = armed
            ? alarmAction(g.attack, target) +
              " " +
              Math.ceil(target.left) +
              " s"
            : g.attack === 1
              ? "入侵 / HACK"
              : "保护 / GUARD";
          if (el.children[1].textContent !== caption)
            el.children[1].textContent = caption;
        }
      }
      if (!target) {
        item.visible = false;
        if (!el.hidden) el.hidden = true;
        continue;
      }
      v.set(target.x, height, target.z).project(g.camera);
      const d = distance(p, target);
      item.visible =
        v.z >= -1 &&
        v.z < 1 &&
        Math.abs(v.x) < 1 &&
        Math.abs(v.y) < 0.97 &&
        d >
          (point.symbol
            ? 1.7
            : point.panel
              ? 2.86
              : (point.radius ?? 8) - 0.15);
      if (el.hidden === item.visible) el.hidden = !item.visible;
      if (!item.visible) continue;
      item.x = clamp(w * 0.5 * (1 + v.x), 24, w - 24);
      item.y = h * 0.5 * (1 - v.y);
      // A nearer but unrelated flag should not hide the squad's next stop.
      el.classList.toggle("assigned", point.id === assigned);
      el.classList.toggle("pinned", pinned);
      item.priority =
        point.id === "Crossfire"
          ? 5
          : pinned
            ? 4
            : point.id === assigned
              ? 3
              : point.symbol
                ? 2
                : el.classList.contains("current")
                  ? 1
                  : 0;
      if (
        item.priority &&
        Math.abs(w * 0.5 - item.x) < 35 &&
        item.y > h * 0.5 - 56 &&
        item.y < h * 0.5 + 35
      )
        item.y = h * 0.5 - 62;
      item.dist = Math.round(d);
    }
    for (const item of this.markers) {
      if (!item.visible) continue;
      const { el, x, y, dist } = item;
      let crowded = false,
        occluded = false;
      for (const other of this.markers) {
        if (other === item || !other.visible || Math.abs(y - other.y) > 65)
          continue;
        const dx = Math.abs(x - other.x);
        if (dx < 152) crowded = true;
        if (
          dx < 40 &&
          (other.priority > item.priority ||
            (other.priority === item.priority && dist > other.dist))
        )
          occluded = true;
      }
      const center = Math.hypot(x - w * 0.5 - aimX, y - h * 0.5 - aimY);
      const short =
        crowded ||
        center < 105 ||
        p.ads > 0.25 ||
        w < 900 ||
        Math.min(x, w - x) < 92;
      const payout =
        (this.feedback.life > 0 || this.scoreTime > 0) &&
        Math.abs(x - w / 2) < 155 &&
        y > h / 2 + 24 &&
        y < h / 2 + (this.feedback.life > 0 ? 161 : 95);
      const tally =
        this.feedback.tallyLife > 0 &&
        Math.abs(x - w / 2 - aimX - 48) < 48 &&
        Math.abs(y - h / 2 - aimY) < 32;
      const dim = occluded || payout || tally || center < 29 || y < 128;
      el.classList.toggle("compact", short);
      el.style.opacity = dim
        ? "0"
        : p.ads > 0.25
          ? ".32"
          : center < 70
            ? ".52"
            : ".96";
      el.style.transform = `translate3d(${x | 0}px,${y | 0}px,0) translate(-50%,-70%)`;
      if (item.shown !== dist) {
        item.shown = dist;
        el.lastElementChild.textContent = dist + " m";
      }
    }
  }

  message(text, seconds = 2.4) {
    $("message").textContent = text;
    $("message").style.opacity = 1;
    this.messageTime = seconds;
  }
  score(text, seconds = 1.5) {
    $("scorePop").textContent = text;
    this.scoreTime = seconds;
  }
  hit(kill = false, head = false, kind, amount, target, through) {
    this.feedback.hit(kill, head, kind, amount, target, through);
  }
  damage(angle) {
    this.damageTime = 0.7;
    this.feedback.incoming(angle);
  }
  // The bearing and the audio alarm sample the same acquisition tick.
  updateLock(g) {
    const p = g.player,
      jeep = p.ride,
      air = jeep?.chassis.air;
    const arc = chargeSource(g);
    const lock = arc ?? ranging(g);
    show("arcAlarm", !!lock);
    if (lock) {
      const alert = $("arcAlarm");
      alert.firstElementChild.style.rotate = alarmHeading(p, lock) + "rad";
      const label = arc
        ? "裂甲蓄能 / RIFT LOCK"
        : lock.chassis.air
          ? "武直瞄准 / GUNSHIP"
          : lock.power.ap
            ? "穿甲弹瞄准 / AP AIMING"
            : "敌炮测距 / GUN AIMING";
      const title = alert.children[1];
      if (title.textContent !== label) title.textContent = label;
      const counter = alert.lastElementChild;
      const action = air ? "Y　干扰弹 / FLARES" : "Y　烟幕 / SMOKE";
      if (counter.textContent !== action) counter.textContent = action;
      counter.hidden = air
        ? !arc || jeep.altitude < FLARE_HEIGHT || flareCharge(g, jeep) > 0
        : p.ride
          ? !rack(p.ride) || rackTime(g, p.ride) > 0
          : !p.smokes ||
            !!(p.para || p.vault || p.dive || p.prepare || p.grenadeTime > 0);
    }
    return lock;
  }
  showCondition(g, dt) {
    const p = g.player,
      v = p.ride,
      health = v ? v.health : p.health;
    const percent = clamp(
      v ? (100 * health) / v.chassis.health : health,
      0,
      100,
    );
    const focus = v ?? p;
    if (focus !== this.vitalSubject || p.dead || percent > this.lastVital) {
      this.vitalSubject = focus;
      this.wound = percent;
    }
    if (percent < this.lastVital) this.woundAt = g.time;
    this.lastVital = percent;
    if (g.time - this.woundAt > 0.26)
      this.wound = Math.max(percent, this.wound - dt * 86);
    const critical = percent < 32 && !p.dead;
    const pulse = critical
      ? (0.54 + 0.46 * Math.cos(g.time * 9)) ** 3 * this.settings.shake
      : 0;
    $("damageVignette").style.opacity = p.dead
      ? 0
      : Math.max(
          this.damageTime * 0.77,
          critical ? 0.15 + 0.28 * (1 - percent / 32) + 0.15 * pulse : 0,
        );
    $("healthValue").textContent = Math.ceil(health);
    $("healthDelta").style.width = this.wound + "%";
    $("healthBar").style.width = percent + "%";
    const timer = RECOVER_AFTER - (g.time - p.lastDamage);
    const healing = !v && timer <= 0 && !p.dead && health < 100;
    const root = $("vitals");
    root.classList.toggle("critical", critical);
    root.classList.toggle("mending", healing);
    const fault = v?.power?.fault;
    const label = p.dead
      ? ""
      : fault
        ? (fault.kind === "feed" ? "主炮回充 / MAIN" : "驱动动力 / DRIVE") +
          " ↓　" +
          (Math.ceil(fault.left * 10) / 10).toFixed(1) +
          " s"
        : p.invulnerable > 0 && !isRange(g.mode)
          ? "保护 / SHIELD　" + Math.ceil(p.invulnerable) + " s"
          : v
            ? critical
              ? "装甲告急 / CRITICAL"
              : ""
            : healing
              ? "恢复中 / HEALING"
              : health < 100
                ? "恢复 / REGEN　" + Math.ceil(timer) + " s"
                : p.pressure > 0.52
                  ? "受压制 / PINNED"
                  : "";
    const hint = $("recovery");
    hint.hidden = !label;
    if (hint.textContent !== label) hint.textContent = label;
  }
  kill(killer, victim, team, weapon, head = false) {
    const el = document.createElement("div"),
      a = document.createElement("span"),
      b = document.createElement("span"),
      icon = document.createElement("span");
    a.textContent = killer;
    a.className = team === 1 ? "ally" : "enemy";
    b.textContent = victim;
    b.className = team === 1 ? "enemy" : "ally";
    icon.className = "kill-icon";
    icon.textContent = `[ ${weapon} ]`;
    el.append(a, icon, b);
    const personal = killer === "你 / YOU";
    if (personal) el.classList.add("personal");
    if (head) {
      const h = document.createElement("small");
      h.textContent = "◎";
      el.append(h);
    }
    $("killFeed").append(el);
    this.feed.push({ el, time: personal ? 5.5 : 4.2, personal });
    if (this.feed.length > 5) {
      const k = this.feed.findIndex((f) => !f.personal);
      this.feed.splice(k < 0 ? 0 : k, 1)[0].el.remove();
    }
  }
  // First-use raster pipelines for rings, clip paths and inset shadows can
  // stall the GPU on the first aim or hit. Draw both HUD states underneath
  // the loading screen before we allow input, without changing player state.
  async warmHud(game, paint) {
    const hud = $("hud");
    hud.inert = true;
    this.project(game);
    this.update(0, game);
    show("hud");
    await paint();
    await paint();
    $("crosshair").classList.add("ads", "reflex");
    this.hit();
    this.damage(Math.PI / 4);
    // The thin graze arc and pressure tint use separate raster pipelines.
    // Distinct bearings keep the active hit from swallowing the graze.
    this.feedback.graze(-Math.PI / 4);
    this.update(0, game);
    this.feedback.project(game.player.yaw, "");
    $("nearFire").style.opacity = 0.4;
    show("scope");
    await paint();
    await paint();
    show("hud", false);
    this.reset();
    this.project(game);
    this.update(0, game);
    hud.inert = false;
  }
  resetLife() {
    this.instruments?.reset();
    this.vitalSubject = null;
    this.woundAt = -1;
    this.lastVital = 0;
    this.scoreTime = this.damageTime = 0;
    this.feedback.reset();
    $("scorePop").textContent = "";
  }
  reset() {
    this.messageTime = 0;
    this.resetLife();
    show("arcAlarm", false);
    for (const f of this.feed) f.el.remove();
    this.feed = [];
    $("message").textContent = "";
  }
  update(dt, g) {
    const p = g.player;
    const voice = this.callbacks.transmission();
    const radio = $("dispatchCall");
    if (voice !== this.lastVoice) {
      this.lastVoice = voice;
      radio.hidden = !voice;
      if (voice) {
        const [zh, en] = captions[voice];
        const squad = isSquadCall(voice);
        radio.querySelector("b").textContent =
          voice === "inbound"
            ? "空中支援　/　AIR"
            : voice === "lock" && p.vehicle
              ? "座舱　/　CREW"
              : squad
                ? "小队　/　SQUAD"
                : "指挥台　/　CONTROL";
        radio.querySelector("span").textContent = zh;
        radio.lastElementChild.textContent = en;
      }
    }
    const fading = this.messageTime > 0;
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.scoreTime = Math.max(0, this.scoreTime - dt);
    this.feedback.step(dt, g);
    this.damageTime = Math.max(0, this.damageTime - dt);
    if (fading && this.messageTime < 0.34)
      $("message").style.opacity = this.messageTime / 0.34;
    if (fading && !this.messageTime) $("message").textContent = "";
    $("scorePop").style.opacity = this.scoreTime > 0 ? "1" : "0";
    for (let i = this.feed.length - 1; i >= 0; i--) {
      this.feed[i].time -= dt;
      if (this.feed[i].time <= 0) {
        this.feed[i].el.remove();
        this.feed.splice(i, 1);
      }
    }
    const w = GEAR[p.weapon],
      ammo = p.inventory[p.weapon],
      jeep = p.ride,
      air = !!jeep?.chassis.air,
      launcher = g.rainline?.equipped && g.rainline.rack,
      dial = p.vehicle
        ? vehicleGauges(g, jeep)
        : launcher
          ? {
              value: RAINLINE.tubes - launcher.fired,
              unit: String(RAINLINE.tubes),
              name: RAINLINE.label,
              label: "火箭齐射 / SALVO",
              status: launcher.shots
                ? "右键回看 / RMB VIEW"
                : "右键俯瞰 / RMB SIGHT",
              bar: 1 - launcher.fired / RAINLINE.tubes,
            }
          : null;
    const ready = $("rackReady");
    ready.hidden = !launcher || !!g.rainline.sight;
    if (!ready.hidden) {
      ready.firstElementChild.hidden = !!launcher.shots;
      ready.children[1].hidden = !launcher.shots;
      ready.lastElementChild.textContent = launcher.shots
        ? "已下令　·　X 收起 / SALVO LOCKED · X STOW"
        : "WASD 移动落区　·　左键齐射　·　X 收起";
    }
    this.showCondition(g, dt);
    $("staminaBar").style.width = `${p.stamina}%`;
    $("lifeState").textContent = p.vehicle
      ? jeep.chassis.name
      : p.dead
        ? "失去信号 / DOWN"
        : p.braced > 0.65
          ? p.focus > 0.5
            ? "依托屏息 / STEADY"
            : "依托 / BRACED"
          : p.focus > 0.5
            ? "屏息 / FOCUS"
            : stanceName[stance(p)];
    $("ammoValue").textContent = dial ? dial.value : ammo.mag;
    $("reserveValue").textContent = dial ? dial.unit : ammo.reserve;
    $("weaponName").textContent = dial
      ? dial.name
      : w.name + (armed(p).hushed ? " · HUSH" : "");
    $("fireMode").textContent = dial
      ? dial.label
      : w.id === "dmr"
        ? "N　" + p.zoom + "×　/　SEMI"
        : (w.auto ? "N　" : "") + fireLabels[triggerMode(p)];
    $("grenadeCount").textContent = p.grenades;
    $("smokeCount").textContent = p.smokes;
    const risk = nearbyFrag(g),
      badge = $("fragWarning");
    const shell = !p.dead && !risk && warning(g, p, 1, 2.15);
    badge.hidden = !risk && !shell;
    badge.classList.toggle("barrage", !!shell);
    if (shell) {
      badge.classList.toggle("ready", false);
      badge.firstElementChild.style.transform =
        "rotate(" +
        (Math.atan2(shell.end.x - p.x, p.z - shell.end.z) + p.yaw) +
        "rad)";
      badge.querySelector("b").textContent =
        Math.max(0, shell.start + shell.duration - g.time).toFixed(1) + " s";
      badge.lastElementChild.textContent = "炮击 · 快撤 / BARRAGE";
    } else if (risk) {
      badge.firstElementChild.style.transform = "rotate(" + risk.angle + "rad)";
      badge.classList.toggle("ready", risk.canReturn);
      badge.querySelector("b").textContent =
        (Math.ceil(risk.prop.fuse * 10) / 10).toFixed(1) + " s";
      badge.lastElementChild.textContent = risk.canReturn
        ? "V 击回 / RETURN"
        : "避开 / EVADE";
    }
    const guide = $("throwHint");
    guide.hidden = !(p.prepare && g.time - p.prepare.start >= 0.14);
    if (!guide.hidden)
      guide.textContent =
        (p.prepare.smoke ? "烟幕 / SMOKE" : "手雷 / FRAG") +
        "　·　松开投掷 / RELEASE　 X 取消 / CANCEL";
    $("nearFire").style.opacity = p.dead
      ? 0
      : Math.min(1, p.pressure * (0.4 + 0.6 * this.settings.shake));
    const ammoDisplay = document.querySelector(".ammunition");
    ammoDisplay.classList.toggle(
      "low",
      dial ? dial.alert : ammo.mag <= w.mag * 0.2,
    );
    ammoDisplay.classList.toggle("service", !!dial?.text);
    ammoDisplay.classList.toggle(
      "measure",
      air ||
        !!jeep?.chassis.boost ||
        !!jeep?.chassis.walker ||
        !!jeep?.chassis.foil,
    );
    this.instruments.update(g, w, ammo);
    const reload = loadPhase(p);
    const status = $("reloadStatus");
    status.querySelector("span").textContent = dial
      ? dial.status
      : p.reloadTime > 0
        ? p.weapon === RIFT
          ? "能量重置 / RECHARGING"
          : w.id === "sg"
            ? "逐发装填 / LOADING　" + ammo.mag + " / " + w.mag
            : p.tacticalLoad
              ? "战术换弹 / TACTICAL"
              : "换弹中 / RELOADING"
        : ammo.mag === 0
          ? ammo.reserve > 0
            ? "R 换弹 / RELOAD"
            : "E 补给 / RESUPPLY"
          : "";
    status.querySelector("i").style.width =
      clamp(dial ? dial.bar : reload, 0, 1) * 100 + "%";
    $("hud").classList.toggle("mounted", p.vehicle);
    $("hud").classList.toggle("down", p.dead);
    show("bottomHint", !p.vehicle && !p.para && (g.time < 16 || g.windowed));
    show("vehicleControls", p.vehicle);
    const field = g.field,
      at = field.station,
      cooldown = Math.max(0, field.ready - g.time);
    const readout = $("fieldReadout");
    const foot = !p.vehicle && !p.dead && !p.para && g.mode !== "challenge";
    show("fieldReadout", foot);
    show("nextKit", g.mode !== "challenge");
    if (foot) {
      const id = at?.id ?? field.kit,
        def = KITS[id];
      let status =
        at?.id === "post" && at.jammed
          ? at.overrun > 0
            ? "受袭 " + Math.round(at.overrun * 100) + "%"
            : "受扰 / JAM"
          : at
            ? Math.ceil(at.end - g.time) + " s · " + at.count
            : cooldown
              ? Math.ceil(cooldown) + " s"
              : "就绪 / RDY";
      if (at?.id === "tech" && p.weapon === RIFT && g.mode !== "training")
        status += riftStock(at, def.riftLimit);
      if (readout.dataset.kit !== id) {
        readout.dataset.kit = id;
        readout.children[1].textContent = def.label;
      }
      if (readout.children[2].textContent !== status)
        readout.children[2].textContent = status;
      readout.classList.toggle("charging", !at && !!cooldown);
      readout.classList.toggle("working", !!at);
      readout.style.setProperty(
        "--power",
        clamp(
          at ? (at.end - g.time) / def.life : 1 - cooldown / def.cooldown,
          0,
          1,
        ) *
          100 +
          "%",
      );
    }
    show("crewStation", jeep?.id === "kite" || !!jeep?.airlift);
    if (jeep?.airlift) {
      const a = jeep.airlift;
      const panel = $("crewStation");
      const state = a.boarding
        ? "Z 取消 / CANCEL"
        : a.unloading
          ? "出舱 / EXIT"
          : !a.count
            ? jeep.altitude > 0.17
              ? jeep.autoLand
                ? "降落中 / LANDING"
                : "R 降落 / LAND"
              : "Z 接人 / PICKUP"
            : a.ready
              ? a.preview
                ? "Z 空投 / DROP"
                : "Z 下客 / EXIT"
              : jeep.altitude < LIFT_HEIGHT
                ? "升至 / UP " + LIFT_HEIGHT + " m"
                : "受阻 / BLOCKED";
      panel.classList.toggle("confirmed", a.ready || a.boarding);
      const label = a.count + "/2　" + state;
      if (panel.textContent !== label) panel.textContent = label;
    } else if (jeep?.id === "kite") {
      const crew = jeep.power.crewAim;
      const active =
        !jeep.crewSeat && crew && g.time - crew.time < (crew.hit ? 1.3 : 0.8);
      const station = jeep.crewSeat
        ? crewFocus(g)
          ? "火控 · AI 盘旋 / ORBIT"
          : "火控 · AI 悬停 / HOVER"
        : active
          ? crew.hit
            ? "副驾命中 / CREW HIT"
            : "副驾开火 / FIRING"
          : "驾驶 · AI 火控 / GUNNER";
      const panel = $("crewStation");
      panel.classList.toggle("confirmed", !!active && crew.hit);
      if (panel.textContent !== "Z ⇄　" + station)
        panel.textContent = "Z ⇄　" + station;
    }
    show("flightTape", air && !p.dead);
    if (air) {
      $("flightTape").firstElementChild.style.transform =
        "rotate(" + -jeep.roll + "rad)";
      $("flightTape").querySelector("span").style.transform =
        "translateY(" +
        clamp(jeep.pitch * 102, -22, 22) +
        "px) rotate(" +
        jeep.roll +
        "rad)";
    }
    $("hud").classList.toggle("glide", p.para);
    $("hud").classList.toggle("showcase", !!g.showcase);
    if (p.para) {
      const warning = flareWarning(p);
      $("glideReadout").classList.toggle("flare", !!warning);
      $("glideAction").textContent = warning
        ? "下坠过快 / HIGH SINK RATE"
        : p.reefing
          ? "松开空格展翼 / RELEASE TO FLARE"
          : p.canopyFold > 0.13
            ? "展翼减速 / REOPENING"
            : p.canopyHeight >= 14
              ? "按住空格速降 / HOLD SPACE"
              : "准备着陆 / LANDING";
      $("glideMode").textContent = p.reefing
        ? "收翼 / DROP"
        : p.canopyFold > 0.13
          ? "展翼 / FLARE"
          : p.canopyDive > 0.45
            ? "俯冲 / DIVE"
            : p.canopyDive < -0.45
              ? "减速 / BRAKE"
              : "滑翔 / GLIDE";
      $("glideHeight").textContent = Math.ceil(p.canopyHeight);
      $("glideSink").textContent = Math.max(0, -p.vy).toFixed(1);
      const eta = landingTime(p);
      $("glideETA").textContent =
        eta !== null ? "约 " + eta.toFixed(1) + " s" : "";
      $("bankStrip").firstElementChild.style.left =
        50 + 48 * p.canopyBank + "%";
    }
    if (p.vehicle) {
      $("driveBearing").style.transform = `rotate(${p.yaw - jeep.yaw}rad)`;
      const walking = jeep.chassis.walker;
      const speed = Math.round(
        (walking ? Math.hypot(jeep.speed, jeep.drift) : jeep.speed) * 3.6,
      );
      $("groundSpeed").textContent = Math.abs(speed);
      $("driveGear").textContent =
        walking && Math.abs(jeep.drift) > Math.abs(jeep.speed)
          ? jeep.drift < 0
            ? "←"
            : "→"
          : jeep.speed < -0.15
            ? "R"
            : speed > 0
              ? "D"
              : "N";
      $("driveGear").classList.toggle("reverse", speed < 0);
      const approach = air && jeep.altitude > 0.17 && jeep.altitude < 9;
      $("exitRideKey").textContent = approach ? "R" : "E";
      $("exitRide").textContent = approach
        ? jeep.autoLand
          ? "取消 / CANCEL"
          : "降落 / LAND"
        : air && jeep.altitude >= 9
          ? "跳伞 / JUMP"
          : air
            ? "离机 / EXIT"
            : "下车 / EXIT";
      $("driveInput").textContent = g.showcase
        ? (g.windowed ? "右键拖动 / RMB DRAG" : "鼠标环绕 / ORBIT") +
          "　滚轮变焦 / ZOOM"
        : dial.controls;
      $("scoutView").textContent = g.showcase
        ? "I 退出 / EXIT　F 复位 / RESET　H 界面 / HUD"
        : jeep.chassis.artillery
          ? (g.windowed ? "⇧ + 右键拖动 / DRAG" : "⇧ + 右键 / AIM") +
            "　V 视角 / CAM　I 跟拍 / ORBIT"
          : p.sensor
            ? "滚轮 · + / −　变倍 / ZOOM　2× · 4×"
            : (p.chase
                ? g.windowed
                  ? "V 车内 / SEAT　Q 瞄准 / AIM"
                  : "V 车内 / SEAT　右键瞄准 / RMB AIM"
                : "V 车外视角 / CHASE CAM") + "　I 跟拍 / CAM";
      if (g.showcase)
        $("orbitStatus").textContent = g.showcase.reach
          ? "跟拍 / TRACKING　" + g.showcase.reach.toFixed(1) + " m"
          : "空间受阻 / BLOCKED";
      const actions = actionsOf(jeep),
        scout = jeep === g.world.jeep;
      const armed = withAux(jeep),
        a = jeep.power.aux;
      const hasRack = rack(jeep);
      $("driveSmoke").hidden = !hasRack && !air;
      if (air) {
        const burn = interference(g, jeep),
          wait = flareCharge(g, jeep);
        const prompt = burn
          ? "生效 " + burn.toFixed(1) + " s"
          : wait
            ? Math.ceil(wait) + " s"
            : jeep.altitude < FLARE_HEIGHT
              ? "↑ " + FLARE_HEIGHT + " m"
              : "";
        driveMeter(
          "driveSmoke",
          "干扰弹 / FLARES",
          1 - wait / FLARE_DELAY,
          false,
          prompt,
        );
      } else if (hasRack) {
        const remaining = rackTime(g, jeep);
        driveMeter(
          "driveSmoke",
          "烟幕 / SMOKE",
          1 - remaining / SHROUD_DELAY,
          false,
          remaining ? Math.ceil(remaining) + " s" : "",
        );
      }
      const wait = scout ? 0 : gunReadyIn(jeep, actions);
      const primary = $("drivePrimary"),
        side = $("driveAux");
      side.hidden = !armed;
      primary.classList.toggle("chosen", armed && !a.selected);
      primary.firstElementChild.textContent = a.selected ? "N" : "左键 / LMB";
      if (armed) {
        side.firstElementChild.textContent = a.selected ? "左键 / LMB" : "N";
        side.classList.toggle("chosen", a.selected);
        driveMeter(
          "driveAux",
          AUX[jeep.id].code + "　机枪 / COAX",
          a.heat,
          a.lock || a.heat > 0.8,
          a.lock ? "冷却 / CD" : "热 " + Math.round(a.heat * 100) + "%",
        );
      }
      driveMeter(
        "drivePrimary",
        GUNS[jeep.id]
          ? jeep.power.ap
            ? "穿甲 / AP　R 换弹"
            : "高爆 / HE　R 换弹"
          : actions.primary,
        scout ? 1 - jeep.heat : jeep.power.energy,
        scout ? jeep.overheated : jeep.power.locked || !!jeep.barrage,
        jeep.barrage
          ? "锁定 / HOLD"
          : wait > 0
            ? Math.max(0.1, wait).toFixed(1) + " s"
            : "",
      );
      const nova = jeep.chassis.jet && jeep.power.charge === 1;
      const count = jeep.power.marks?.length ?? 0;
      const note =
        jeep.chassis.artillery && jeep.power.charge < 1
          ? Math.ceil((1 - jeep.power.charge) * actions.recharge) + " s"
          : nova && !count
            ? jeep.altitude < 9
              ? "↑ 9 m"
              : "搜索 / SCAN"
            : "";
      $("driveSkill").firstElementChild.textContent = jeep.chassis.artillery
        ? "右键 / RMB"
        : "G";
      driveMeter(
        "driveSkill",
        actions.skill + (nova && count ? " ×" + count : ""),
        jeep.power.charge,
        false,
        note,
      );
    }
    show("weaponSlots", !p.vehicle);
    if (!p.vehicle && g.rainline) {
      const left = Math.max(0, Math.ceil(g.rainline.ready - g.time));
      const label = left ? left + " s" : "雷幕";
      const slot = $("rainSlot");
      slot.classList.toggle("active", !!launcher);
      slot.classList.toggle("reloading", left > 0);
      if (slot.lastElementChild.textContent !== label)
        slot.lastElementChild.textContent = label;
    }
    if (!p.vehicle && g.wedge) {
      const { placed, ready } = g.wedge;
      const left = Math.max(0, Math.ceil(ready - g.time));
      const slot = $("wedgeSlot");
      const label = placed
        ? placed.lit
          ? "破拆"
          : "待命"
        : left
          ? left + " s"
          : "破门楔";
      slot.classList.toggle("active", !!placed?.lit);
      slot.classList.toggle("reloading", left > 0);
      if (slot.lastElementChild.textContent !== label)
        slot.lastElementChild.textContent = label;
    }
    missionHeader(g, this.frontDisplay);
    const mantle =
      !g.interaction &&
      !p.dead &&
      !p.vehicle &&
      !p.para &&
      p.grounded &&
      !p.crouched &&
      !p.vault &&
      !p.prepare &&
      !p.rescuing &&
      !p.operating &&
      !p.reloadTime &&
      p.ads < 0.15 &&
      p.stamina >= 17 &&
      p.close > 0.1 &&
      ledge(p, g.world.obstacles, true);
    show("interaction", !!(g.interaction || mantle) && !p.dead);
    if (g.interaction || mantle) {
      const prompt = $("interaction");
      prompt.classList.toggle("handoff", !!g.interaction?.handoff);
      const key = mantle
        ? "W + SPACE"
        : p.towing
          ? "E + S"
          : (g.interaction.key ?? "E");
      const label = mantle
        ? "按住攀爬 / HOLD TO CLIMB"
        : (g.interaction.label ?? g.interaction);
      const [cap, text] = prompt.children;
      if (cap.textContent !== key) cap.textContent = key;
      if (text.textContent !== label) text.textContent = label;
    }
    if ($("scoreboard").classList.contains("hidden")) this.reportAfter = 0;
    else if (g.time >= this.reportAfter) {
      this.reportAfter = g.time + 0.2;
      this.roster(g);
    }
    if (!p.dead || $("deployMap").hidden) this.drawMap(g);
    if (p.dead) {
      const bayReady = this.deployMap(g, this.chart);
      const stopped =
        this.deniedPost?.until > g.time &&
        $("combatBays").dataset.selected === "foot" &&
        $("spawnSelect").value === this.deniedPost.choice;
      show("medicState", !!p.medic);
      show("aidReturn", aided(p));
      if (p.medic)
        $("medicState").textContent =
          p.medic.name +
          " · " +
          (aided(p)
            ? "救援完成 / REVIVED"
            : p.aid > 0
              ? "救援中 / REVIVING " +
                Math.round((100 * p.aid) / AID_SECONDS) +
                "%"
              : "赶来支援 / EN ROUTE " +
                Math.ceil(distance(p.medic, p)) +
                " m");
      $("respawnTimer").textContent =
        p.respawn > 0 ? Math.ceil(p.respawn) + " s" : "就绪 / READY";
      $("redeployButton").disabled = p.respawn > 0 || !bayReady || stopped;
      $("redeployButton").textContent =
        p.respawn > 0
          ? "等待增援 / AWAITING REINFORCEMENT"
          : stopped
            ? "部署区受阻 · 请改选 / POST BLOCKED"
            : !bayReady
              ? "暂不可用 · 请改选 / CHOOSE ANOTHER"
              : redeployByAir()
                ? "伞降增援 / AIR DROP ↗"
                : "空格 · 重新部署 / SPACE · REDEPLOY ↗";
    }
  }
  roster(g) {
    const solo = isRange(g.mode);
    const you = {
      name: "TIDE-01 · 你 / YOU",
      kills: g.stats.kills,
      deaths: g.stats.deaths,
      alive: !g.player.dead,
      insertion: g.player.para && !g.player.dead,
    };
    const teams = solo
      ? [[you], []]
      : [
          [you, ...g.bots.filter((b) => b.team === 1)],
          g.bots.filter((b) => b.team === -1),
        ];
    const wing = (b) => g.teamSize > 6 && b.team === 1 && b.squad === 0;
    for (const [i, units] of teams.entries()) {
      const root = $(i === 0 ? "blueRoster" : "redRoster");
      units.sort((a, b) => b.kills - a.kills);
      const signature = units
        .map((b) =>
          [
            b.name,
            b.kills,
            b.deaths,
            b.alive,
            !!b.passenger,
            !!b.insertion,
            wing(b),
          ].join(":"),
        )
        .join("/");
      if (root.dataset.signature === signature) continue;
      root.dataset.signature = signature;
      if (!units.length) {
        root.innerHTML = "<p>靶场无敌军 / NO HOSTILES IN RANGE</p>";
        continue;
      }
      root.innerHTML = units
        .map(
          (b) =>
            `<div class="roster-row${b === you ? " you" : b.passenger ? " boarded" : ""}${wing(b) ? " squad" : ""}"><span>${b.name}</span><b>${b.kills || 0}</b><b>${b.deaths || 0}</b><i>${b.insertion ? "↓" : b.passenger ? "⇄" : b.alive ? "●" : "−"}</i></div>`,
        )
        .join("");
    }
    const [value, label] = scoreDetail(g);
    const actions = vehicleReport(g.stats);
    $("scoreboardScore").textContent =
      "得分 / SCORE " +
      g.stats.score +
      " · " +
      label +
      " " +
      value +
      (aidEnabled(g) ? " · 救援 / REVIVES " + g.stats.revives : "") +
      (g.bots.some((b) => b.passenger) ? " · ⇄ 乘车 / IN TRANSIT" : "") +
      (g.player.para || g.bots.some((b) => b.insertion)
        ? " · ↓ 伞降 / DROP"
        : "") +
      (actions.length
        ? "\n" + actions.map(([v, k]) => k + " " + v).join(" · ")
        : "");
  }
  drawMap(g) {
    // The initial HUD pass precedes survey. Boot draws the real chart as
    // soon as it is available, before enabling deployment.
    if (g.phase === "menu" && !this.chart) return;
    const expanded = $("minimap").parentElement.classList.contains("expanded");
    if (expanded) {
      const { pin, metres } = g.guide;
      const span = $("chartDistance");
      const m = metres || (pin ? distance(g.player, pin.at) : 0);
      const caption = m ? Math.round(m) + " m" : "";
      if (span.textContent !== caption) span.textContent = caption;
      span.classList.toggle("pinned", !!pin);
    }
    const direct = expanded && canDirect(g) && !g.player.dead;
    show("mapCaption", !direct);
    show("dispatch", direct);
    if (direct) {
      const r = g.columns.relief;
      const field = $("dispatch");
      const text = r
        ? "0" +
          (r.squad + 1) +
          " 队 / SQ　→　" +
          r.post.id +
          "　·　" +
          (g.time < r.readyAt
            ? Math.ceil(r.readyAt - g.time) + " s"
            : "1 / 2 / 3 改令 / REDIRECT")
        : "1 / 2 / 3　增援 / SEND";
      if (field.textContent !== text) field.textContent = text;
    }
    if (expanded !== this.mapExpanded) {
      this.mapExpanded = expanded;
      $("mapHint").textContent = expanded ? "收起 / CLOSE" : "全图 / MAP";
    }
    drawChart(this.map, this.chart, g, expanded, this.callbacks.chartLens());
  }
}

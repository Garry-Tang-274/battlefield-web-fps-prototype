import { MAPS } from "./maps.js?rev=20261216-r8";
import { Feedback } from "./feedback.js?rev=20261216-r8";
import { vehicleBrief } from "./locker.js?rev=20261216-r8";
import { LIFT_HEIGHT } from "./airlift.js?rev=20261216-r8";
import { KITS } from "./field-kit.js?rev=20261216-r8";
import { salvageTarget } from "./salvage.js?rev=20261216-r8";
import { stance } from "./movement.js?rev=20261216-r8";
import { SIZES } from "./theatre.js?rev=20261216-r8";
import { mobilePost } from "./transport.js?rev=20261216-r8";
import { actionsOf } from "./drive-powers.js?rev=20261216-r8";
import {
  canDirect,
  commandPoint,
  crewFocus,
} from "./squads.js?rev=20261216-r8";
import { drawChart } from "./tactical-map.js?rev=20261216-r8";
import { createDeployMap } from "./deploy-map.js?rev=20261216-r8";
import {
  AID_SECONDS,
  aidEnabled,
  canRevive,
  aided,
} from "./rescue.js?rev=20261216-r8";
import {
  isRange,
  MODES,
  activePoint,
  home,
  carries,
} from "./modes.js?rev=20261216-r8";
import {
  modePicker,
  missionHeader,
  updateArrow,
  redeployByAir,
  hasLanes,
  results,
  scoreDetail,
  vehicleReport,
} from "./match-ui.js?rev=20261216-r8";
import {
  WEAPONS,
  GEAR,
  RIFT,
  DEFAULT_SETTINGS,
} from "./config.js?rev=20261216-r8";
import { clamp, distance, surfaceHeight } from "./core.js?rev=20261216-r8";
import { weatherName } from "./weather.js?rev=20261216-r8";
import { orderName, orderedMarker } from "./orders.js?rev=20261216-r8";

export const $ = (id) => document.getElementById(id);
export const show = (id, on = true) => $(id).classList.toggle("hidden", !on);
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
    ["fov", 65, 105],
    ["shake", 0, 1],
    ["hudScale", 0.85, 1.2],
  ])
    if (Number.isFinite(stored[key])) s[key] = clamp(stored[key], min, max);
  for (const key of [
    "invertY",
    "rawInput",
    "hitSound",
    "showFps",
    "rain",
    "dynamicWeather",
  ])
    if (typeof stored[key] === "boolean") s[key] = stored[key];
  if (["high", "balanced", "low"].includes(stored.quality))
    s.quality = stored.quality;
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
  if (j.id === "orca") {
    const wait = j.power.cooldown;
    return {
      ...readout,
      value: wait > 0 ? wait.toFixed(1) : "就绪",
      unit: wait > 0 ? "s" : "RDY",
      text: wait <= 0,
      label: "独立炮塔 / TURRET",
      status: j.power.locked
        ? "回充 / RECHARGING"
        : wait > 0
          ? "重击冷却 / CYCLING"
          : "重甲 / HEAVY ARMOR",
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
    // A shared assault link preselects a sortie. Never start a match or
    // overwrite the player's saved scale and garage just by opening it.
    const query = new URLSearchParams(location.search);
    const ride = query.get("assault");
    this.assaultRide = [
      "osprey",
      "orca",
      "kite",
      "peregrine",
      "bastion",
      "marlin",
    ].includes(ride)
      ? ride
      : null;
    const op = query.get("operation");
    this.mode = Object.hasOwn(MODES, op)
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
    this.deployMap = createDeployMap(callbacks.uiSound);
    this.nova = [...$("novaMarks").children].map((el) => ({
      el,
      v: new window.THREE.Vector3(),
    }));
    this.map.scale(3, 3);
    this.landing = new window.THREE.Vector3();
    $("loadoutOptions").innerHTML = WEAPONS.map(
      (w, i) =>
        `<button class="loadout ${i === 0 ? "active" : ""}" data-weapon="${i}" aria-label="${w.name} ${w.zh} / ${w.en}" aria-pressed="${i === 0}"><small>0${i + 1}</small><i style="--pose:${i * 25}%" aria-hidden="true"></i></button>`,
    ).join("");
    $("weaponSlots").innerHTML = GEAR.map(
      (w, i) =>
        `<div class="weapon-slot" data-slot="${i}"><small>${i + 1}</small>${i === RIFT ? "反甲" : w.name}</div>`,
    ).join("");
    for (const button of document.querySelectorAll("[data-weapon]"))
      button.onclick = () => {
        this.selectWeapon(Number(button.dataset.weapon));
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
    let region, size, field;
    try {
      region = localStorage.getItem("frontline.region.v1");
      size = Number(localStorage.getItem("frontline.size.v1"));
      field = localStorage.getItem("frontline.field.v1");
    } catch {}
    this.teamSize =
      this.assaultRide || this.mode === "escort" || this.mode === "salvage"
        ? 32
        : SIZES.includes(size)
          ? size
          : 16;
    this.chooseField(Object.hasOwn(KITS, field) ? field : "medic");
    const stage = query.get("map");
    this.bindMap(
      Object.hasOwn(MAPS, stage)
        ? stage
        : Object.hasOwn(MAPS, region)
          ? region
          : "breakwater",
    );
    for (const b of document.querySelectorAll("[data-map]"))
      b.onclick = () => {
        if ($("startButton").disabled) return;
        callbacks.uiSound();
        callbacks.mapChanged(b.dataset.map, this.fieldSize);
      };
    const objective = modePicker(this);
    const [topic, tip, detail] = this.airborne
      ? [
          "伞降 / AIR DROP",
          "W 滑翔，A / D 侧移，S 减速。按住 Shift 俯冲。",
          "W glide · A / D bank · S brake · Hold Shift to dive.",
        ]
      : this.mode !== "challenge" &&
          this.assaultRide &&
          this.assaultRide !== "foot"
        ? vehicleBrief(this.assaultRide)
        : objective;
    $("launchTopic").textContent = topic;
    $("launchTip").textContent = tip;
    $("launchDetail").textContent = detail;
    for (const id of [
      "volume",
      "music",
      "sensitivity",
      "fov",
      "shake",
      "hudScale",
      "quality",
      "invertY",
      "rawInput",
      "hitSound",
      "showFps",
    ]) {
      $(id).addEventListener("input", () => {
        settings[id] =
          $(id).type === "checkbox"
            ? $(id).checked
            : id === "quality"
              ? $(id).value
              : Number($(id).value);
        this.saveSettings();
        callbacks.settingsChanged();
      });
    }
    $("resetSettings").onclick = () => {
      Object.assign(settings, DEFAULT_SETTINGS);
      this.saveSettings();
      callbacks.settingsChanged();
    };
    this.selectWeapon(0);
    this.syncSettings();
  }
  get fieldSize() {
    return this.mode === "challenge" ? 6 : this.teamSize;
  }
  chooseField(initial) {
    const symbols = {
      medic: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z",
      tech: "M7 3l4 4-4 4-4-4a6 6 0 0 0 7 7l6.6 6.6a2.8 2.8 0 0 0 4-4L14 10a6 6 0 0 0-7-7Z",
      recon: "M6 6a8.5 8.5 0 1 0 12 0M9 9a4.2 4.2 0 1 0 6 0M12 12l8-9",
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
        JSON.stringify(this.settings),
      );
    } catch {
      $("settingsMenu").querySelector(".settings-note").textContent =
        "仅本次会话生效 / Session only: browser storage is unavailable";
    }
    this.syncSettings();
  }
  syncSettings() {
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
  }
  selectWeapon(i) {
    this.weapon = i;
    this.onWeaponChanged?.();
    const w = WEAPONS[i];
    $("loadoutName").textContent = w.name;
    $("loadoutType").textContent = `${w.zh} / ${w.en}`;
    $("weaponIndex").textContent = `0${i + 1} / 05`;
    const [zh, en] = w.description.split(" / ");
    const translation = document.createElement("span");
    translation.textContent = en;
    $("loadoutDescription").replaceChildren(zh, translation);
    $("weaponBars").innerHTML = ["威力 / DMG", "射速 / RPM", "射程 / RNG"]
      .map(
        (label, j) =>
          `<div><span>${label}</span><i><b style="width:${w.bars[j]}%"></b></i></div>`,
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
    $("opName").textContent = "OPERATION " + m.number + " / " + m.en;
    $("opTitle").innerHTML = m.title + '<span class="accent">。</span>';
    $("opMotto").textContent = m.tagline;
    const brief =
      this.fieldSize === 6 || id === "floodgate"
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
      { id: "Pin", symbol: "◆", name: "标记", en: "PIN" },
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
    this.markers = labels.map((point) => ({
      point,
      el: $("marker" + point.id),
      v: new window.THREE.Vector3(),
    }));
  }
  start(g) {
    const [zh, en] = MODES[g.mode].title.split(" / ");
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
    $("spawnSelect").dataset.points = "";
    $("hud").classList.toggle("trial", g.mode === "challenge");
    this.update(0, g);
  }
  deployment(g, opening = true) {
    return this.deployMap(g, this.chart, opening, true);
  }
  results(g) {
    results(g);
  }
  // Aim-sensitive graphics run at render cadence, not the roster's 30 Hz.
  project(g, sight = null) {
    const p = g.player;
    const heading = ((Math.round((-p.yaw * 180) / Math.PI) % 360) + 360) % 360;
    if (this.heading !== heading) {
      this.heading = heading;
      const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
      const index = Math.round(heading / 45);
      $("compass").innerHTML =
        `${dirs[(index + 7) % 8]}　╎　${(heading + 330) % 360}　╎　<b>${dirs[index % 8]}　${heading}°</b>　╎　${(heading + 30) % 360}　╎　${dirs[(index + 1) % 8]}`;
    }
    const reticle = $("crosshair");
    const h = innerHeight,
      w = innerWidth;
    if (sight || !isRange(g.mode) || g.guide.pin || p.para)
      g.camera.updateMatrixWorld();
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
      this.offsetSight = !!sight;
    }
    this.feedback.project(p.yaw, reticle.style.translate);
    reticle.style.setProperty(
      "--gap",
      `${4 + (1 - p.ads) * 5 + p.bloom * 450 + Math.hypot(p.vx, p.vz) * 0.6}px`,
    );
    reticle.classList.toggle("ads", p.ads > 0.6);
    reticle.classList.toggle(
      "reflex",
      !p.vehicle && p.weapon < 2 && p.ads > 0.6,
    );
    reticle.classList.toggle("turret", p.vehicle);
    const rift = !p.vehicle && p.weapon === RIFT;
    reticle.classList.toggle("rift", rift);
    const hull = p.contact;
    const mark = !!(hull && !hull.destroyed && (p.vehicle || rift));
    reticle.classList.toggle("on-hull", mark);
    show("hullTarget", mark);
    if (mark) {
      const percent = Math.ceil((100 * hull.health) / hull.chassis.health);
      const tag = $("hullTarget");
      const label = hull.chassis.code + "　" + percent + "%";
      if (tag.firstElementChild.textContent !== label) {
        tag.firstElementChild.textContent = label;
        tag.lastElementChild.style.width = percent + "%";
      }
    }
    const scoped = p.weapon === 3 && p.ads > 0.85 && !p.vehicle;
    show("scope", !p.dead && scoped);
    show(
      "crosshair",
      !p.para &&
        !p.dead &&
        !p.vault &&
        !p.dive &&
        !(p.fieldTime > 0.16) &&
        !p.rescuing &&
        !scoped &&
        p.inspect < 0.16,
    );
    updateArrow(g);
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
      } else if (point.index != null) {
        const b = g.bots[point.index];
        target =
          b && aidEnabled(g) && canRevive(b) && distance(p, b) < 25 ? b : null;
        if (target) height = b.y + 1.45;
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
        target =
          g.signal && (!g.signal.delay || g.signal.resetIn) && !carries(g, p)
            ? g.signal
            : null;
        if (target)
          height = target.carrier
            ? target.carrier.y + 3.28
            : surfaceHeight(target.x, target.z) + 6.2;
      } else if (point.id === "Home") {
        target =
          g.signal && (p.z < 40 || g.signal.side === 1) ? this.home : null;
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
        d > (point.symbol ? 1.7 : (point.radius ?? 8) - 0.15);
      if (el.hidden === item.visible) el.hidden = !item.visible;
      if (!item.visible) continue;
      item.x = clamp(w * 0.5 * (1 + v.x), 24, w - 24);
      item.y = h * 0.5 * (1 - v.y);
      // A nearer but unrelated flag should not hide the squad's next stop.
      el.classList.toggle("assigned", point.id === assigned);
      el.classList.toggle("pinned", pinned);
      item.priority = pinned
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
  hit(kill = false, head = false, kind, amount, target) {
    this.feedback.hit(kill, head, kind, amount, target);
  }
  damage(angle) {
    this.damageTime = 0.7;
    this.feedback.incoming(angle);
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
    if (killer === "你 / YOU") el.classList.add("personal");
    if (head) {
      const h = document.createElement("small");
      h.textContent = "◎";
      el.append(h);
    }
    $("killFeed").append(el);
    this.feed.push({ el, time: 5.5 });
    if (this.feed.length > 5) this.feed.shift().el.remove();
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
    this.update(0, game);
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
    this.scoreTime = this.damageTime = 0;
    this.feedback.reset();
    $("scorePop").textContent = "";
  }
  reset() {
    this.messageTime = 0;
    this.resetLife();
    for (const f of this.feed) f.el.remove();
    this.feed = [];
    $("message").textContent = "";
  }
  update(dt, g) {
    this.messageTime = Math.max(0, this.messageTime - dt);
    this.scoreTime = Math.max(0, this.scoreTime - dt);
    this.feedback.step(dt, g);
    this.damageTime = Math.max(0, this.damageTime - dt);
    if (this.messageTime < 0.34)
      $("message").style.opacity = this.messageTime / 0.34;
    if (!this.messageTime) $("message").textContent = "";
    $("scorePop").style.opacity = this.scoreTime > 0 ? "1" : "0";
    for (let i = this.feed.length - 1; i >= 0; i--) {
      this.feed[i].time -= dt;
      if (this.feed[i].time <= 0) {
        this.feed[i].el.remove();
        this.feed.splice(i, 1);
      }
    }
    const p = g.player,
      w = GEAR[p.weapon],
      ammo = p.inventory[p.weapon],
      jeep = p.ride,
      air = !!jeep?.chassis.air,
      dial = p.vehicle ? vehicleGauges(g, jeep) : null;
    $("damageVignette").style.opacity = Math.max(
      this.damageTime * 0.5,
      p.health < 35 && !p.dead ? (35 - p.health) / 70 : 0,
    );
    $("healthValue").textContent = Math.ceil(
      p.vehicle ? jeep.health : p.health,
    );
    $("healthBar").style.width =
      `${clamp(p.vehicle ? (jeep.health / jeep.chassis.health) * 100 : p.health, 0, 100)}%`;
    $("healthBar").style.background =
      p.health < 30 && !p.vehicle ? "#eaa28a" : "";
    $("staminaBar").style.width = `${p.stamina}%`;
    $("lifeState").textContent = p.vehicle
      ? jeep.chassis.name
      : p.dead
        ? "失去信号 / DOWN"
        : p.focus > 0.5
          ? "屏息 / FOCUS"
          : stanceName[stance(p)];
    $("ammoValue").textContent = dial ? dial.value : ammo.mag;
    $("reserveValue").textContent = dial ? dial.unit : ammo.reserve;
    $("weaponName").textContent = dial ? dial.name : w.name;
    $("fireMode").textContent = dial
      ? dial.label
      : p.weapon === RIFT
        ? "反装甲 / ANTI-ARMOR"
        : w.auto
          ? "全自动 / AUTO"
          : w.id === "sg"
            ? "泵动 / PUMP"
            : "半自动 / SEMI";
    $("grenadeCount").textContent = p.grenades;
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
    for (const slot of document.querySelectorAll("[data-slot]"))
      slot.classList.toggle(
        "active",
        Number(slot.dataset.slot) === p.weapon && !p.vehicle,
      );
    const reload = p.reloadTime > 0 ? 1 - p.reloadTime / w.reload : 0;
    const status = $("reloadStatus");
    status.querySelector("span").textContent = dial
      ? dial.status
      : p.reloadTime > 0
        ? p.weapon === RIFT
          ? "能量重置 / RECHARGING"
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
      const status = at
        ? Math.ceil(at.end - g.time) + " s · " + at.count
        : cooldown
          ? Math.ceil(cooldown) + " s"
          : "就绪 / RDY";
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
    show(
      "arcAlarm",
      p.vehicle &&
        g.bots.some((b) => b.alive && b.arc > 0 && b.target === jeep),
    );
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
      $("glideMode").textContent =
        p.canopyDive > 0.45
          ? "俯冲 / DIVE"
          : p.canopyDive < -0.45
            ? "减速 / BRAKE"
            : "滑翔 / GLIDE";
      $("glideHeight").textContent = Math.ceil(p.canopyHeight);
      $("glideSink").textContent = Math.max(0, -p.vy).toFixed(1);
      const eta = p.canopyLanding?.eta;
      $("glideETA").textContent = eta ? "约 " + eta.toFixed(1) + " s" : "";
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
      driveMeter(
        "drivePrimary",
        actions.primary,
        scout ? 1 - jeep.heat : jeep.power.energy,
        scout ? jeep.overheated : jeep.power.locked,
      );
      const nova = jeep.chassis.jet && jeep.power.charge === 1;
      const count = jeep.power.marks?.length ?? 0;
      const note =
        nova && !count ? (jeep.altitude < 9 ? "↑ 9 m" : "搜索 / SCAN") : "";
      driveMeter(
        "driveSkill",
        actions.skill + (nova && count ? " ×" + count : ""),
        jeep.power.charge,
        false,
        note,
      );
    }
    show("weaponSlots", !p.vehicle);
    missionHeader(g, this.frontDisplay);
    show("interaction", !!g.interaction && !p.dead);
    if (g.interaction)
      $("interaction").querySelector("span").textContent = g.interaction;
    if ($("scoreboard").classList.contains("hidden")) this.reportAfter = 0;
    else if (g.time >= this.reportAfter) {
      this.reportAfter = g.time + 0.2;
      this.roster(g);
    }
    if (!p.dead || g.teamSize <= 6 || isRange(g.mode)) this.drawMap(g);
    if (p.dead) {
      const bayReady = this.deployMap(g, this.chart);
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
      $("redeployButton").disabled = p.respawn > 0 || !bayReady;
      $("redeployButton").textContent =
        p.respawn > 0
          ? "等待增援 / AWAITING REINFORCEMENT"
          : !bayReady
            ? "暂不可用 · 请改选 / CHOOSE ANOTHER"
            : redeployByAir()
              ? "伞降增援 / AIR DROP ↗"
              : "重新部署 / REDEPLOY ↗";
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
    drawChart(this.map, this.chart, g, expanded);
  }
}

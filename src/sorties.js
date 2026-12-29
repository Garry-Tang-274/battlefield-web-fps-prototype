// A briefing fills the existing deployment controls. No mode bypass,
// auto-start, persistent settings writes or separate round simulation.
import { BUILD } from "./config.js?rev=20261229-r4";
import { MAPS } from "./maps.js?rev=20261229-r4";

export const SORTIES = {
  relay: {
    title: "信标接力",
    en: "CUT & RUN",
    map: "bellmarket",
    size: 16,
    mode: "signal",
    axis: 0,
    label: "钟楼街 · 信标夺运",
    type: "BELLMARKET · SIGNAL RUN",
    tip: "徒步捡信标，对准队友按 E 交接。回蓝圈守住 1.5 秒。",
    description:
      "Grab the beacon on foot. Face an ally and press E to pass. Hold blue for 1.5 s.",
  },
  lastlight: {
    title: "最后 18 秒",
    en: "LAST LIGHT",
    map: "shipbreak",
    size: 6,
    mode: "breakthrough",
    blackout: true,
    defend: true,
    axis: 0,
    label: "断舰湾 · 断电残局",
    type: "SHIPBREAK · OVERTIME",
    tip: "Y 投烟，靠近 C 按住 E 抢修 3 秒。换边后瞄准抢修员。",
    description:
      "Y for smoke. Hold E at C for 3 s. On attack, hit the technician to stop the repair.",
  },
  entry: {
    title: "破门竞速",
    en: "BREACH & CLEAR",
    map: "bellmarket",
    size: 6,
    mode: "training",
    axis: 0,
    label: "钟楼街 · 计时清房",
    type: "BELLMARKET · TIME ATTACK",
    tip: "按 8 装楔，亮绿灯再按 8 破门。击倒四靶，冲出北门。",
    description:
      "Press 8 to plant, then 8 on green. Clear four plates and sprint out.",
  },
  market: {
    title: "钟楼交锋",
    en: "HIGH NOON",
    map: "bellmarket",
    size: 6,
    mode: "conquest",
    axis: 0,
    label: "钟楼街 · 据点争夺",
    type: "BELLMARKET · CONQUEST",
    tip: "对准黄叉按 T，小队门侧待命。按 8 装楔，绿灯后再按 8。",
    description:
      "Tap T at a yellow X to stack up. Press 8 to plant, then 8 on green.",
  },
  tide: {
    title: "铁潮行动",
    en: "IRON TIDE",
    map: "shipbreak",
    size: 32,
    mode: "broadside",
    axis: 0,
    dusk: true,
    label: "断舰湾 · 舰队决战",
    type: "SHIPBREAK · BROADSIDE",
    tip: "穿过断舰，携火控器越线。按住 E 架设，守住 7 秒。",
    description:
      "Carry the case across the line. Hold E and defend the link for 7 s.",
  },
  rainline: {
    title: "俯瞰齐射",
    en: "RAINLINE",
    map: "shipbreak",
    size: 16,
    mode: "training",
    axis: 0,
    label: "十二管火箭炮 · 无人机",
    type: "RL-12 · DRONE",
    tip: "右键俯瞰，WASD 将落区移到靶车上，左键连射 12 枚火箭。",
    description:
      "Right-click for an overhead view. WASD moves the zone. Left-click fires all 12 rockets.",
  },
  ember: {
    title: "余烬海岸",
    en: "EMBER COAST",
    map: "floodgate",
    size: 32,
    mode: "breakthrough",
    blackout: true,
    dusk: true,
    drop: true,
    axis: 1,
    label: "高空投送 · 断电奇袭",
    type: "AIR DROP · BLACKOUT",
    tip: "滑翔至东路。落地投烟，掩护队友入侵终端。",
    description: "Glide east. Smoke the approach and cover the hack.",
  },
  steel: {
    title: "铁轨突围",
    en: "STEEL CROSSING",
    map: "railhead",
    size: 32,
    mode: "breakthrough",
    ride: "orca",
    axis: 0,
    label: "岩鲸坦克 · 前线推进",
    type: "ORCA · BREAKTHROUGH",
    tip: "沿跑道直进，主炮破障。装填时按 N 切机枪压制。",
    description: "Push up the runway. Blast cover, then press N for the coax.",
  },
  wind: {
    title: "掠海双翼",
    en: "CROSSWIND",
    map: "breakwater",
    size: 16,
    mode: "escort",
    ride: "kite",
    dusk: true,
    axis: 0,
    label: "双座直升机 · 航标护送",
    type: "KITE · ESCORT",
    tip: "按住空格升空，按 Z 转到火控座，掩护航标北上。",
    description:
      "Lift with Space. Switch to the gunner with Z and cover the drone.",
  },
  first: {
    title: "初次上岛",
    en: "FIRST LANDING",
    map: "breakwater",
    size: 16,
    mode: "training",
    axis: 0,
    label: "徒步 · 靶场演练",
    type: "ON FOOT · TRAINING",
    tip: "从第一块靶牌开始，练习射击、投烟和反甲。",
    description:
      "Take the range course: aim, screen and break an armored target.",
  },
};
const still = (file) =>
  new URL("../assets/" + file + "?rev=" + BUILD, import.meta.url);
const sortieImage = (key) => still("sorties/" + key + ".webp");

// The loading screen and deployment share one validated route. A named
// operation owns its theatre even when a link also supplies a different map.
export function launchBrief(query, saved) {
  const key = query.get("sortie");
  if (Object.hasOwn(SORTIES, key)) {
    const s = SORTIES[key];
    const intercept = key === "lastlight" && query.get("role") === "attack";
    return {
      sortie: key,
      intercept,
      map: s.map,
      title: s.title,
      en: s.en,
      image: sortieImage(key),
      hint: intercept
        ? [
            "断舰湾 · 阻止抢修 / SHIPBREAK · INTERCEPT",
            "守住 C。红色抢修条开始上涨时，击中抢修员就能打断。",
            "Guard C. When the red repair bar rises, hit the technician to reset it.",
          ]
        : [s.label + " / " + s.type, s.tip, s.description],
    };
  }
  const id = query.get("map");
  const map = Object.hasOwn(MAPS, id)
    ? MAPS[id]
    : Object.hasOwn(MAPS, saved)
      ? MAPS[saved]
      : MAPS.breakwater;
  return {
    map: map.id,
    title: map.name,
    en: map.en,
    image: still(
      map.id === "breakwater"
        ? "breakwater.jpg"
        : "briefings/" + map.id + ".webp",
    ),
  };
}

let initial;
export function initialBriefing() {
  if (initial) return initial;
  let stored;
  try {
    stored = localStorage.getItem("frontline.region.v1");
  } catch {}
  initial = launchBrief(new URLSearchParams(location.search), stored);
  return initial;
}

export function selectSortie(ui, id) {
  if (!Object.hasOwn(SORTIES, id)) return false;
  const plan = SORTIES[id];
  ui.sortie = id;
  ui.mode = plan.mode;
  ui.teamSize = plan.size;
  ui.blackout = !!plan.blackout;
  ui.lastLight = id === "lastlight";
  ui.attack = plan.defend ? -1 : 1;
  ui.axis = plan.axis;
  ui.requestDrop = !!plan.drop;
  ui.assaultRide = plan.ride ?? "foot";
  ui.settings.dusk = !!plan.dusk;
  ui.rocketDrill = id === "rainline";
  ui.drill = id === "first" || id === "entry" || ui.rocketDrill;
  return plan.map;
}
export function bindSorties(onPick) {
  const grid = document.getElementById("sortieGrid");
  for (const [key, s] of Object.entries(SORTIES)) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.sortie = key;
    const sky = s.dusk ? "暮海 / DUSK" : "白昼 / DAY";
    const scale = s.mode === "training" ? "SOLO" : s.size + " v " + s.size;
    const image = sortieImage(key);
    b.style.setProperty("--scene", "url(" + image.href + ")");
    b.innerHTML = `<span class="sortie-top"><span>${scale}　·　${sky}</span><i>↗</i></span>
      <span class="sortie-name">${s.title}<small>${s.en}</small></span>
      <strong>${s.label}<small>${s.type}</small></strong>
      <span class="sortie-tip">${s.tip}<small>${s.description}</small></span>`;
    b.onclick = () => onPick(key);
    grid.append(b);
  }
}

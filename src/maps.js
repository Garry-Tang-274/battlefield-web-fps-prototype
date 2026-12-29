import { POINTS } from "./config.js?rev=20261229-r4";

// Last Light keeps the player's starting block repeatable. The rest of
// the squad searches around two separate posts. No changes to respawns.
function formation(lead, main, wing) {
  const point = ([x, z]) => ({ x, z });
  return { lead: point(lead), main: point(main), wing: point(wing) };
}

// Beacon landing zones [east, west] have overhead clearance for a canopy
// and routes back to both receivers. The centre always opens the match.
function drops([ex, ez], [wx, wz]) {
  return [
    { x: ex, z: ez },
    { x: wx, z: wz },
  ];
}

// Close redeployment turns in degrees from the original approach road,
// clockwise on the chart, [attack, defence]. Zero rejoins the right file.
export const MAPS = {
  breakwater: {
    id: "breakwater",
    signalDrops: drops([68, 4], [-60, 2]),
    name: "潮线港",
    en: "BREAKWATER",
    lastLight: {
      attack: formation([18, -26], [21, -24], [19, -12]),
      defend: formation([34, -62], [43, -60], [19, -51]),
    },
    number: "01",
    flanks: { A: [50, -60], B: [70, -60], C: [-60, -60] },
    points: POINTS,
    brief: ["穿过潮汐站，夺回中继塔与机库。", "Retake the relay and hangar."],
    title: "潮线之上，<br/>寸土不让",
    tagline: "HOLD THE LINE.",
    camera: [15.02, 1.65, 40.51],
    look: [-19.46, 7.12, -3.7],
  },
  railhead: {
    id: "railhead",
    signalDrops: drops([52, -2], [-52, -4]),
    signalHoist: 5.64, // Transfer shed
    name: "岬角货场",
    en: "RAILHEAD",
    lastLight: {
      attack: formation([-24, -6], [-28, -9], [-14, -16]),
      defend: formation([-20, -48], [-21, -51], [-44, -46]),
    },
    number: "02",
    flanks: { A: [-50, 50], B: [-50, 50], C: [0, -60] },
    points: [
      { id: "A", name: "东月台", en: "EAST PLATFORM", x: 23, z: 17 },
      { id: "B", name: "转运棚", en: "TRANSFER SHED", x: 0, z: -3 },
      {
        id: "C",
        name: "西吊场",
        en: "WEST GANTRY",
        x: -28,
        z: -27,
        approach: { attack: true, x: -27, z: 3, relief: { x: -48, z: -4 } },
      },
    ],
    brief: [
      "沿铁路越过储罐列车，穿行转运棚。",
      "Cross the tracks to the transfer shed.",
    ],
    title: "列车已停，<br/>风暴未息",
    tagline: "CROSS THE YARD.",
    camera: [-4.5, 1.96, 51.4],
    look: [-12.4, 5.23, 15.2],
  },
  floodgate: {
    id: "floodgate",
    signalDrops: drops([56, 2], [-56, -2]),
    signalHoist: 7.2, // Intake bridge
    name: "潮门电站",
    en: "FLOODGATE",
    lastLight: {
      attack: formation([10, -14], [10, -11], [29, -5]),
      defend: formation([34, -50], [36, -49], [16, -44]),
    },
    number: "03",
    flanks: { A: [50, -70], B: [60, -60], C: [-50, 70] },
    points: [
      { id: "A", name: "泵站前庭", en: "PUMP YARD", x: -32, z: 23 },
      {
        id: "B",
        name: "主闸",
        en: "HEADGATE",
        x: 0,
        z: -3,
        panelOffset: [0, 4],
      },
      { id: "C", name: "调压池", en: "VALVE COURT", x: 31, z: -26 },
    ],
    brief: [
      "在闸门两侧按 E，开辟侧路或封锁追兵。",
      "Press E at a gate panel to open or seal a flank.",
    ],
    title: "潮门启闭，<br/>战局逆转",
    tagline: "TURN THE TIDE.",
    camera: [6, 2.6, 40],
    look: [-9, 9, 0],
  },
  shipbreak: {
    id: "shipbreak",
    signalDrops: drops([54, 4], [-56, -4]),
    name: "断舰湾",
    en: "SHIPBREAK",
    lastLight: {
      attack: formation([16, -32], [28, -32], [36, -22]),
      defend: formation([36, -62], [40, -60], [16, -55]),
    },
    number: "04",
    flanks: { A: [50, 0], B: [60, -60], C: [-50, -70] },
    points: [
      {
        id: "A",
        name: "绞盘场",
        en: "WINCH YARD",
        x: -29,
        z: 25,
        approach: { attack: false, x: -31, z: 0 },
      },
      { id: "B", name: "龙骨口", en: "KEEL CUT", x: 0, z: -8 },
      {
        id: "C",
        name: "分段台",
        en: "CUTTING BED",
        x: 32,
        z: -35,
        panelOffset: [-0.5, -0.25],
      },
    ],
    brief: [
      "沿公路直取龙骨口，或穿过底舱包抄。",
      "Push down the road or flank through the holds.",
    ],
    title: "巨轮断处，<br/>两军交锋",
    tagline: "FIGHT THROUGH THE HULL.",
    camera: [17, 3.1, 41],
    look: [-19, 8.8, -8],
  },
  bellmarket: {
    id: "bellmarket",
    signalDrops: drops([64, 4], [-60, -2]),
    name: "钟楼街",
    en: "BELLMARKET",
    lastLight: {
      attack: formation([14, -10], [15, -15], [27, -9]),
      defend: formation([28, -50], [31, -48], [49, -36]),
    },
    number: "05",
    flanks: { A: [50, -60], B: [60, -60], C: [-60, 60] },
    points: [
      { id: "A", name: "南市", en: "SOUTH MARKET", x: -28, z: 22 },
      { id: "B", name: "钟楼广场", en: "CLOCK SQUARE", x: 0, z: -3 },
      { id: "C", name: "北庭", en: "NORTH COURT", x: 28, z: -27 },
    ],
    brief: [
      "对准黄叉按 T 集合。近身按 8 装楔，绿灯后再按 8。",
      "Tap T at a yellow X. Press 8 to plant, then 8 on green.",
    ],
    title: "钟鸣之时，<br/>穿街破阵",
    tagline: "BREACH THE QUARTER.",
    camera: [-4, 2.3, 20],
    look: [11.7, 10, -3],
  },
};
// Shared shoreline, aircraft routes and apron. Each layout has a different
// interior road network, lanes, buildings, sight lines and capture positions.
export const TRACKS = [
  [-18.5, -70, 42],
  [-10, -72, 52],
  [11.5, -66, 40],
];
export const railSurface = (x, z) =>
  TRACKS.some(
    ([line, lo, hi]) => Math.abs(x - line) < 1.98 && z > lo && z < hi,
  );

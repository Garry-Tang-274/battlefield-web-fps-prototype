import { POINTS } from "./config.js?rev=20261220-r1";

export const MAPS = {
  breakwater: {
    id: "breakwater",
    name: "潮线港",
    en: "BREAKWATER",
    number: "01",
    points: POINTS,
    brief: ["穿过潮汐站，夺回中继塔与机库。", "Retake the relay and hangar."],
    title: "潮线之上，<br/>寸土不让",
    tagline: "HOLD THE LINE.",
    camera: [15.02, 1.65, 40.51],
    look: [-19.46, 7.12, -3.7],
  },
  railhead: {
    id: "railhead",
    name: "岬角货场",
    en: "RAILHEAD",
    number: "02",
    points: [
      { id: "A", name: "东月台", en: "EAST PLATFORM", x: 23, z: 17 },
      { id: "B", name: "转运棚", en: "TRANSFER SHED", x: 0, z: -3 },
      { id: "C", name: "西吊场", en: "WEST GANTRY", x: -28, z: -27 },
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
    name: "潮门电站",
    en: "FLOODGATE",
    number: "03",
    points: [
      { id: "A", name: "泵站前庭", en: "PUMP YARD", x: -32, z: 23 },
      { id: "B", name: "主闸", en: "HEADGATE", x: 0, z: -3 },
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

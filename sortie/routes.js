import { BUILD } from "../src/config.js";

export const routes = [
  {
    id: "air", photo: "airborne", title: "小队伞降", en: "Air drop",
    map: "floodgate", operation: "escort",
    tip: "先找落点标记，用 W 滑翔、A / D 侧移，快过头时按 S 减速。落地后跟队友走进航标光圈。",
    hint: "Watch the landing marker. Glide with W, bank with A / D and brake with S. Join your squad inside the drone’s ring.",
  },
  {
    id: "marlin", photo: "marlin", title: "旗鱼双体艇", en: "Marlin",
    map: "floodgate", operation: "salvage",
    tip: "从西航道出发，按住 W + Shift 让船体起翼。靠岸后下车捡黑匣，带回蓝色回收站。",
    hint: "Hold W + Shift to lift onto the foils. Go ashore, collect cases on foot and take them to a blue station.",
  },
  {
    id: "osprey", photo: "airlift", title: "鱼鹰倾转机", en: "Osprey",
    map: "floodgate", operation: "escort",
    tip: "按住空格升到 14 米以上，按 I 看后舱。看到 GO 再按 Z，送队友跳伞。",
    hint: "Hold Space to climb above 14 m. Press I for the ramp camera and Z when you see GO.",
  },
  {
    id: "bastion", photo: "bastion", title: "磐蟹机甲", en: "Bastion",
    map: "floodgate", operation: "escort",
    tip: "用 WASD 平移到航标旁。按住空格锚定，等翼板展开，再按 G 放出双脉冲。",
    hint: "Strafe alongside the drone with WASD. Hold Space to brace, then press G for a double pulse.",
  },
  {
    id: "kite", photo: "kite", title: "赤鸢双座武直", en: "Kite",
    map: "breakwater", operation: "breakthrough",
    tip: "按住空格起飞，按 Z 换到副驾，队友会接手驾驶。按 T 设定盘旋点，按 X 悬停。",
    hint: "Hold Space to climb. Press Z to let the AI fly while you take the second seat. T sets an orbit, X holds position.",
  },
  {
    id: "orca", photo: "orca", title: "岩鲸坦克", en: "Orca",
    map: "railhead", operation: "conquest",
    tip: "用 WASD 开车，移动鼠标独立转动炮塔。按 M 看三路人数，找一条队友少的路过去。",
    hint: "Drive with WASD and turn the turret independently with the mouse. Press M to find a lane short on allies.",
  },
  {
    id: "peregrine", photo: "peregrine", title: "游隼战机", en: "Peregrine",
    map: "breakwater", operation: "breakthrough",
    tip: "按空格起飞，W / S 调速，A / D 转弯。第一次飞过头也没关系，按 R 可以返航。",
    hint: "Launch with Space, control speed with W / S and bank with A / D. If you overshoot, press R to return.",
  },
];

export function deployment(route, page) {
  const url = new URL("../", page);
  url.searchParams.set("build", BUILD);
  url.searchParams.set("map", route.map);
  url.searchParams.set("operation", route.operation);
  if (route.id === "air") url.searchParams.set("insertion", "air");
  else url.searchParams.set("assault", route.id);
  return url.href;
}

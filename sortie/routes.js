import { BUILD } from "../src/config.js?rev=20261229-r4";

export const routes = [
  {
    id:"relay", preset:true, photo:"cutrun", title:"信标接力", en:"Cut & Run",
    map:"bellmarket", operation:"signal",
    tip:"先抢中路，第 2、4 枚信标分落两翼。徒步靠近拾取，对准 3.5 米内队友按 E 交接。回蓝圈守 1.5 秒，先传输 3 次获胜。敌方持标时长按 T，选右侧「截击」再松开。命中可打断传输。",
    hint:"Rush mid. Beacons 2 and 4 land on opposite flanks. Collect on foot. Face an ally within 3.5 m and press E to pass or receive. Hold blue for 1.5 s. First to 3 wins. To intercept, hold T, point right and release. Hit the carrier to stop an upload.",
  },
  {
    id:"lastlight", preset:true, photo:"lastlight", title:"最后 18 秒", en:"Last Light",
    map:"shipbreak", operation:"breakthrough",
    tip:"按住 Shift + W 冲向 C，起跑约 1 秒按 Y 投烟。贴近终端按住 E 抢修 3 秒，或掩护队友。结算后按 K 重试，或换边打断抢修。",
    hint:"Sprint to C with Shift + W. Press Y for smoke about a second in. Hold E for 3 s or cover a teammate. Press K to retry or switch sides to interrupt the repair.",
  },
  {
    id:"tide",preset:true,photo:"tide",title:"铁潮行动",en:"Iron Tide",
    map:"shipbreak",operation:"broadside",
    tip:"在中路或两翼拿起火控器，徒步越过标线。找一块露天平地长按 E，守住天线 7 秒。敌方架设时，打天线就能中断发射。",
    hint:"Carry a transmitter across the line. Hold E in the open and defend it for 7 seconds. Shoot a hostile mast to cut its link.",
  },
  {
    id:"rainline",preset:true,photo:"rainline",title:"雷幕十二管火箭炮",en:"RL-12 Rainline",
    map:"shipbreak",operation:"training",
    tip:"靶场已架炮，右键直接俯瞰。WASD 把落区移到靶车上，左键连续发射 12 枚火箭。实战先按 7 架炮。",
    hint:"Right-click for a live overhead view. Use WASD to cover the tank. Click LMB for all 12 rockets. In a match, press 7 first.",
  },
  {
    id:"squall",photo:"squall-mlrs",title:"暴雨履带炮车",en:"Squall",
    map:"shipbreak",operation:"conquest",
    tip:"右键俯瞰并自动制动。WASD 移动落区，R 切换集中或横列，左键齐射四枚重型火箭。退出俯瞰后左键是链炮。",
    hint:"RMB opens the overhead sight and brakes. WASD moves the zone, R changes the pattern and LMB fires four heavy rockets. Outside the sight LMB fires the chain gun.",
  },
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
  {
    id: "market", preset: true, photo: "bellmarket", title: "钟楼交锋", en: "High Noon",
    map: "bellmarket", operation: "conquest",
    tip: "对准黄叉轻点 T，让队友在门旁待命。贴近按 8 装楔，退开等绿灯，再按 8。跟小队穿过店铺，从侧面争夺 B 点。",
    hint: "Tap T at a yellow X to stack your squad. Press 8 up close, step back and press 8 again on green. Follow the squad through the shop to flank B.",
  },
  {
    id: "entry", preset: true, photo: "entry", title: "破门竞速", en: "Breach & Clear",
    map: "bellmarket", operation: "training",
    tip: "对准黄叉按 8，绿灯后再按 8，门开才计时。用枪击倒店内三靶和北门外一靶，冲进青色光圈。按 K 重试。",
    hint: "Press 8, then 8 again on green. The clock starts at the breach. Shoot three plates inside and one outside the north door. Run into the teal ring. K retries.",
  },
];

export function deployment(route, page) {
  const url = new URL("../", page);
  url.searchParams.set("build", BUILD);
  url.searchParams.set("map", route.map);
  url.searchParams.set("operation", route.operation);
  if (route.preset) url.searchParams.set("sortie",route.id);
  else if (route.id === "air") url.searchParams.set("insertion", "air");
  else url.searchParams.set("assault", route.id);
  return url.href;
}

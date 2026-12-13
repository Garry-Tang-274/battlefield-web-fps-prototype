# 群岛前线 · Archipelago Frontline

**v0.5.0 · 破浪攻势 / Breaking Tide** · [在线试玩 / Play now](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r6) · [35 秒实机 / Gameplay (MP4)](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.5.0/Archipelago-Frontline-v0.5.0.mp4) · [操作 / Controls](#操作--controls) · [实测 / Playtest](docs/PLAYTEST.md) · [更新 / Changelog](CHANGELOG.md)

三座岛，九个据点。你可以驾驶岩鲸坦克随地面小队推进，也可以跳进赤鸢武直，让 AI 驾驶，你接手火控。每道防线同时争夺三个据点，拿下哪两个由你决定。

Three islands, nine districts. Advance with your squad in an Orca tank, or take the gunner’s seat in a Kite and leave the flying to your AI crewmate. All three flags on each line are in play. You decide which two to hold.

![游隼与赤鸢在岬角货场上空交错 / Peregrine passes a Kite over Railhead](assets/screenshots/peregrine.jpg)

## 开始游戏 / Start playing

**直接选车 / Quick deployment**　[赤鸢双座武直 / Kite](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r6&assault=kite)　·　[岩鲸主战坦克 / Orca](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r6&assault=orca)　·　[游隼战机 / Peregrine](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r6&assault=peregrine)

点上面的车型即可预选 **32 对 32 前线推进**。加载完成后点「部署出击」。这些链接沿用你上次选择的地图，不改写已保存的规模和车库。

Pick a vehicle above to open **32v32 Breakthrough**. Click **Deploy** once loading finishes. These links use your last map and leave the saved team size and garage intact.

在开启硬件加速的桌面 Chrome 或 Edge 里选 **潮线港 → 前线推进 → 32 v 32 → 载具 → 双座武直**，完成整备，部署出击。按住 **空格** 升空。按 **Z** 换座，试试让 AI 盘旋。**左键** 主攻，**G** 发动座位专属技能，**V** 切换视角。

Use desktop Chrome or Edge with hardware acceleration. Select **Breakwater → Breakthrough → 32 v 32 → Vehicles → Kite**, then **Done → Deploy**. Hold **Space** to climb. Press **Z** to swap seats and let the AI fly. **LMB** fires the primary, **G** triggers your seat’s special, **V** switches views.

单人键鼠游戏。32 对 32 包含你、31 名友方 AI 和 32 名对方 AI。想先试车，选 **自由靶场 → 全域**：没有倒计时或交战队伍，另有自动复位的装甲靶。

Single-player, mouse and keyboard. In 32v32 you have 31 AI teammates and 32 AI opponents. **Free Range → Full** has no timer or rival teams, and includes a resetting armoured target.

### 本地运行 / Run locally

Windows 双击 `start_windows.bat`；macOS / Linux 运行 `sh start_mac_linux.sh`。这些启动器只需要 Python 3，不需要安装 Node.js 或下载游戏依赖。

On Windows, double-click `start_windows.bat`. On macOS/Linux, run `sh start_mac_linux.sh`. The launchers require only Python 3; Node.js and dependency downloads are not needed to play.

```bash
python scripts/start_server.py
```

浏览器会自动打开本地地址。不要直接以 `file://` 打开 `index.html`，因为浏览器会限制 ES 模块加载。下载整个仓库后，本地游戏不再依赖 CDN。

The launcher opens the local URL automatically. Do not open `index.html` through `file://`, which restricts ES modules. After downloading the repository, local play needs no CDN connection.

## 两张地图，三档规模 / Maps and scale

| 规模 / Teams              | 场地边界 / Extent | 争夺据点 / Conquest flags | 增援与时间 / Tickets & clock |
| ------------------------- | ----------------- | ------------------------- | ---------------------------- |
| 6 v 6                     | 166 × 166 m       | A–C                       | 180 · 8 min                  |
| 16 v 16（默认 / default） | 640 × 640 m       | A–G                       | 400 · 12 min                 |
| 32 v 32                   | 640 × 640 m       | A–G                       | 620 · 12 min                 |

**潮线港**以中继塔和机库为中心，**岬角货场**的三条铁轨从罐车、月台和转运棚间穿过。两张全域地图均有三座岛、两条航道、六座桥。表中尺寸包含水域。两档全域的范围相同，32 对 32 增加参战人数。

**Breakwater** centres on the relay and hangar. **Railhead** has three tracks flanked by tank cars, platforms and a transfer shed. Both full maps span three islands, two channels and six bridges. Dimensions include water. The two full sizes share a footprint; 32v32 doubles the roster.

## 三路推进 / Three-lane Breakthrough

全域推进依次开放 **A/B/C → D/E/F → G/H/I**。攻方同时控制任意两点满 **12 秒** 即可突破；不足两点，计时归零。前两次突破各增加 90 秒。新防线开放后，存活的步兵和载具从当前位置继续推进。

Full Breakthrough opens **A/B/C → D/E/F → G/H/I** in sequence. Attackers must hold any two flags for **12 consecutive seconds**. Dropping below two resets the timer. The first two advances add 90 seconds each. Surviving squads and vehicles continue from their current positions.

在全域推进和据点争夺中，按 **M** 查看全图与各路人数。地图展开时按 **1 / 2 / 3**，调一支小队支援西路、中路或东路。每次调动后需等 32 秒。收起地图后，数字键恢复切换装备。

In full Breakthrough and Conquest, press **M** to check each lane. With the map open, press **1 / 2 / 3** to send a squad west, centre or east. Orders have a 32-second cooldown. Close the map to use the number keys for gear again.

![赤鸢火控席调动西路增援 / Reinforcing the west from the Kite gunner seat](assets/screenshots/breakthrough.jpg)

## 六种玩法 / Six modes

| 玩法 / Mode             | 目标 / Objective                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 据点争夺 / Conquest     | 控制更多据点消耗对方增援。大图看圈内人数差，小图双方在场则冻结 / Hold more flags to drain tickets. Numbers decide full-map contests; close-map contests freeze. |
| 前线推进 / Breakthrough | 自选攻守。全域每线三取二；6 对 6 按 A → B → C 推进 / Attack or defend. Hold two of three on each full line; take A → B → C in 6v6.                              |
| 信标夺运 / Signal Run   | 徒步拿取信标，在己方接收区停留 1.5 秒，先送达 3 次获胜 / Carry the beacon home on foot and stay for 1.5 s. First to three wins.                                 |
| 团队交锋 / Skirmish     | 团队目标随人数增至 36、88、144 / Reach 36, 88 or 144 eliminations depending on team size.                                                                       |
| 限时挑战 / Time Trial   | 60 秒移动靶，连中加分 / Hit moving targets for 60 seconds. Chain hits for a bonus.                                                                              |
| 自由靶场 / Free Range   | 自选近距或全域，不限时 / Explore either extent without a timer.                                                                                                 |

## 十一款载具 / Eleven vehicles

全域推进、争夺和交锋有 **11 辆玩家载具 + 4 辆 AI 接驳车 + 双方各一辆 AI 坦克、一架 AI 武直**。乘客来自现有队伍。小图只有三个车位，可从整备间调入其他车型，游隼除外。

Full Breakthrough, Conquest and Skirmish field **11 player vehicles, 4 AI shuttles and an AI tank and gunship per side**. Passengers come from the existing roster. Compact maps swap the selected vehicle into one of three bays. The jet needs a full map.

![岩鲸主战坦克与整备间 / Orca in the locker](assets/screenshots/orca.jpg)

| 载具 / Vehicle             | 主攻 · G 特技 / Primary · Special  | 操作与特色 / Controls and abilities                                                                                                                                                 |
| -------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 岩鲸主战坦克 / Orca        | 崩雷 · 熔核 / Thunder · Meltdown   | 车身与炮塔独立转动，特技在同一落点震荡四次 / Free turret, four pulses at one spot                                                                                                   |
| 赤鸢双座武直 / Kite        | 双弧 · 蜂群 / Dual Arc · Swarm     | 驾驶时 AI 副驾独立参战 / An AI gunner fights alongside the pilot                                                                                                                    |
| ↳ 赤鸢火控席 / Kite gunner | 重弧 · 天幕 / Heavy Arc · Storm    | Z 换座，AI 驾驶。T 设盘旋点，X 悬停。两席共享充能 / Z swap seats, T orbit, X hold. Both seats share charge                                                                          |
| 游隼战机 / Peregrine       | 流光 · 星阵 / Streak · Nova        | 空格起飞，W/S 调速，A/D 转弯，R 返航或取消。升至 9 米后，G 同时响应最多四个金色标记 / Space launches, W/S speed, A/D bank, R return or cancel. Nova takes up to four marks from 9 m |
| 侦察车 / Scout             | 连发 · 回声 / Burst · Echo         | 留意热量；回声在同一处连续触发两次 / Watch heat; Echo pulses twice                                                                                                                  |
| 越野车 / Mako              | 双闪 · 连锁 / Twin · Chain         | W + Shift 加速，特技能连锁跳跃 / Boost, then arc between nearby targets                                                                                                             |
| 雨燕摩托 / Swift           | 闪击 · 电痕 / Flicker · Slipstream | 加速强化主攻，沿行驶路线留下电痕 / Speed increases power; leave a pulse trail                                                                                                       |
| 野牛履带车 / Bison         | 重击 · 裂地 / Crush · Quake        | 驶离车位 12 米且附近 18 米内无敌人，停稳下车可作为部署点 / Park 12 m from base and exit with no enemies within 18 m to enable spawning                                              |
| 阿特拉斯补给车 / Atlas     | 导流 · 回潮 / Siphon · Rebound     | 命中修复车身，回潮治疗友军，停车可补给 / Restore hull on hit, heal allies and resupply when parked                                                                                  |
| 飞鳐气垫船 / Ray           | 涟漪 · 潮涌 / Ripple · Surge       | 水上增强涟漪，加快回能，可原地转向 / Stronger ripples and quicker recharge on water; pivot in place                                                                                 |
| 海燕直升机 / Petrel        | 双星 · 星簇 / Twins · Cluster      | 松开悬停，R 降落，星簇释放四次冲击 / Release to hover, R to land, four-part Cluster                                                                                                 |
| 鱼鹰倾转机 / Osprey        | 彗星 · 星列 / Comet · Cascade      | 升至 7 米以上，W + Shift 巡航 / W + Shift to cruise above 7 m                                                                                                                       |

**驾驶 / Driving**：E 上下车，V 切换座舱与追尾，按住 F 跟随车头，B 鸣笛。地面空格制动；飞行时空格升高、C 下降，9 米以上 E 跳伞，WASD 滑翔。大图阵亡后可换乘空闲主力载具，保留当前耐久和充能。被毁、返航或正在交战的载具暂不可选。

E enter/exit, V cockpit/chase, hold F to align, B horn. Space brakes on land or climbs in flight. C descends. Above 9 m press E to jump and glide with WASD. On full maps, redeploy in an available tank, gunship or jet with its current health and charge. Destroyed, returning or contested vehicles are temporarily unavailable.

赤鸢的 AI 副驾会独立观察与开火。小地图上方会提示副驾命中。按住 **Tab** 或在结算页查看摧毁载具、车载命中、裂甲命中和副驾命中；副驾命中不计入个人命中率。

Kite’s AI gunner looks and fires independently. Confirmed crew hits appear above the minimap. Hold **Tab** or check the debrief for vehicles destroyed, mounted hits, Rift hits and crew hits. The gunner’s hits do not inflate your accuracy.

![赤鸢双座武直飞越潮线港 / A tandem Kite over Breakwater](assets/screenshots/kite.jpg)

## 步兵与小队 / Infantry and squad

**6 号位 · 裂甲 / Rift**：普通枪击不会削减岩鲸、野牛、赤鸢和游隼的耐久。徒步按 **6** 切换；只对有效敌方载具消耗充能。它是独立的反装甲装备，不替换首发武器，限时挑战保留五个原有装备位。

Small arms cannot wear down Orca, Bison, Kite or Peregrine. Press **6** on foot for Rift. It spends ammo only on valid hostile vehicles. This is a separate slot, not a starting weapon. Time Trial keeps its original five slots.

### 操作 / Controls

| 动作 / Action                                     | 按键 / Key         |
| ------------------------------------------------- | ------------------ |
| 移动、游泳 / Move, swim                           | W A S D            |
| 冲刺 / Sprint                                     | Shift              |
| 跳跃、前进翻越 / Jump, vault                      | Space              |
| 按住蹲伏 / Hold crouch                            | C / Ctrl           |
| 冲刺中滑铲 / Slide while sprinting                | Shift + C          |
| 卧倒或起身 / Toggle prone                         | Z                  |
| 探身 / Lean                                       | F + A / D          |
| 静止专注 / Focus when stationary                  | Shift + RMB        |
| 按住救援 / Hold to revive                         | E                  |
| 集结队友、取消 / Rally (3 full, 2 close), dismiss | T · X              |
| 射击 / Fire                                       | 鼠标左键 / LMB     |
| 按住瞄准 / Hold ADS                               | 鼠标右键 / RMB     |
| 换弹 / Reload                                     | R                  |
| 切换武器 / Switch weapon                          | 1–6 / 滚轮 / Wheel |
| 按住检视 / Hold to inspect                        | I                  |
| 隐藏或恢复界面 / Toggle HUD                       | H                  |
| 投掷手雷 / Throw grenade                          | G                  |
| 近战 / Melee                                      | V                  |
| 载具、补给 / Vehicle, resupply                    | E                  |
| 战术地图 / Tactical map                           | M                  |
| 按住查看战况 / Hold scoreboard                    | Tab                |
| 暂停 / Pause                                      | Esc / P            |

### 窗口操作 / Windowed controls

如果内嵌浏览器无法锁定鼠标，暂停界面会提供**窗口操作**：右键拖动观察、Q 切换瞄准，方向键也可调整视角。标准桌面操作仍以锁定鼠标为默认方式。

If an embedded browser cannot capture the pointer, the pause screen offers **windowed controls**: RMB-drag to look, Q to toggle ADS, or arrow keys to turn. Captured-pointer controls remain the desktop default.

## 整备与设置 / Locker and settings

整备间可旋转、缩放预览角色、六套装备和载具，分别保存涂装。原创配乐《北行》可在部署页试听。平常移动、交火、飞行和自由靶场只有环境声与音效；临近突破、推进受挫、决胜和结算时才会响起短乐句。音乐音量可单独设置。

Rotate and zoom the character, six pieces of gear and vehicles in the locker. Save a finish per item. Preview _Northbound_ on the deployment screen. Ordinary movement, contact, flight and Free Range use ambience and effects. Short cues mark breakthroughs, reversals, closing moments and results. Music has its own volume control.

默认“高”保留动态阴影、路面和海面反射。高分辨率屏幕上帧率不稳时先选“均衡”，保留光影并限制三维画面的像素数；“性能优先”关闭动态阴影和战场后处理。

High enables dynamic shadows, road reflections and coastal reflections. Try Balanced on dense displays to keep lighting while limiting the 3D pixel count. Performance disables dynamic shadows and battlefield post-processing.

如需重置，只清除本游戏的 `frontline.settings.v2`、`frontline.region.v1`、`frontline.size.v1`、`frontline.garage.v1`、`frontline.skins.v1` 以及 `frontline.record.v2` 和其分档键。原版 6 对 6 据点战沿用旧成绩。

Settings, map, size, locker and finishes are browser-local. Records use `frontline.record.v2` and suffixed variants by mode, side and scale. The base key preserves 6v6 Conquest scores. Reset only these game keys, not the whole shared origin.

## 开发与检查 / Development and checks

源代码为原生 ES 模块，游玩无需构建。仓库附带 Three.js 0.128.0、GLTFLoader、meshoptimizer 解码器和全部运行资源。[模型工作间](tools/art/)可以单独重新生成原创模型；[渲染和模拟架构](docs/ARCHITECTURE.md)说明各模块如何配合。

Native ES modules run without a build. Three.js 0.128.0, GLTFLoader, the meshoptimizer decoder and all game assets are bundled. The optional [model workshop](tools/art/) regenerates the original meshes. See [architecture](docs/ARCHITECTURE.md) for rendering and simulation.

开发检查需要 Node.js 22 或更新版本：

Development checks require Node.js 22 or newer:

```bash
npm test
npm run check
python -m py_compile scripts/start_server.py
```

测试覆盖地形通行、AI 接驳、驾驶、角色移动、对局规则和快速转向。资源检查包括 41 个 GLB、地图卡片和[配乐](tools/music/)。在地址后加 `?debug=1` 或从控制台读取 `window.frontline.snapshot()` 可查看本地诊断。

Tests cover terrain, shuttles, vehicles, movement, rules and fast turns. Checks include 41 GLBs, map previews and the [score](tools/music/). Use `?debug=1` or `window.frontline.snapshot()` in the console for local diagnostics.

## 实现边界 / Implementation scope

步兵与载具使用专用运动模型。可驾驶的四款飞行器与自动执行空投的运输机相互独立。部分掩体可破坏，建筑不能整体倒塌。暂不支持联网多人和触控。

Infantry and vehicles use purpose-built motion models. The four piloted aircraft are separate from the automatic supply flight. Some cover breaks, but entire buildings do not collapse. No online multiplayer or touch controls.

[路线图 / Roadmap](docs/ROADMAP.md) · [贡献 / Contributing](CONTRIBUTING.md) · [第三方许可 / Third-party notices](THIRD_PARTY_NOTICE.md) · [MIT License](LICENSE) · [v0.3.0 历史演示 / Previous gameplay (MP4)](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4)

# 群岛前线 · Archipelago Frontline

**v0.6.1 · 逆潮行动 / Countercurrent** · [伞降试玩 / Play now](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=escort&insertion=air) · [下载 / Download](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/tag/v0.6.1) · [操作 / Controls](#操作--controls) · [实测 / Playtest](docs/PLAYTEST.md) · [更新 / Changelog](CHANGELOG.md)

从 42 米高处和两名队友一起滑向潮门电站。三座岛各有一台移动航标：跟随小队把它送到终点，或转向侧翼，抢先接通供能站。

Glide into Floodgate with two squadmates from 42 metres up. Three islands, three moving drones. Stay with the squad to bring a drone home, or peel off and power up the lane at a side relay.

![穿过运输机的航线，三人伞降潮门电站 / A three-person drop above Floodgate](assets/screenshots/airborne.jpg)

**[出击手册 · 选一种开局 / Choose a start](https://garry-tang-274.github.io/battlefield-web-fps-prototype/sortie/)**

从伞降、开船、飞行和地面载具中选一种，看实机画面和第一组按键。手机上可以先挑好，再复制链接到电脑。手册只加载截图，进入部署后才加载游戏。

Browse seven starts with gameplay stills and the first controls to try. Pick one on a phone and copy the link to a desktop. The guide loads the game only when you open the deployment screen.

## 开始游戏 / Start playing

**桌面 Chrome 或 Edge，开启硬件加速。** 单人键鼠游戏，32 对 32 是你与 31 名友军 AI 对阵 32 名敌方 AI。下面的链接只预选出击方案，点击「伞降出击」或「部署出击」才会开局。想先试车可选「自由靶场 → 全域」。

**Use desktop Chrome or Edge with hardware acceleration.** This is a single-player mouse-and-keyboard game. In 32v32, you and 31 AI allies face 32 AI opponents. The links below preselect a sortie without overwriting your saved defaults. Click **Air Drop** or **Deploy** to start, or try **Free Range → Full** for an untimed drive.

| 快速出击 / Quick start                                                                                                                                                       | 第一件事 / First move                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| [小队伞降 · 航标护送 / Air Drop · Escort](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=escort&insertion=air)    | W 滑翔，A/D 侧移，S 减速，Shift 俯冲。留意预计落点。 / W glide, A/D bank, S brake, Shift dive. Watch the landing marker.                         |
| [鱼鹰接驳 · 航标护送 / Osprey · Escort](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=escort&assault=osprey)     | 按住空格升至 14 米以上，I 看后舱，出现 GO 时按 Z 空投队员。 / Hold Space to reach 14 m. Press I for the ramp view and Z on GO to drop the squad. |
| [潮门电站 · 航标护送 / Floodgate · Escort](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=escort)                 | 徒步长按 T 选「任务」，松开让队友支援航标。按 B 放支援站。 / On foot, hold T, choose Objective and release. B places your field kit.             |
| [磐蟹机甲 · 航标护送 / Bastion · Escort](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=escort&assault=bastion)   | WASD 平移，按住空格锚定，G 释放环震。 / Strafe with WASD, hold Space to brace, press G for Ringquake.                                            |
| [旗鱼双体艇 · 黑匣回收 / Marlin · Salvage](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&map=floodgate&operation=salvage&assault=marlin) | 在西航道按 W + Shift 起翼，登岸下车回收黑匣。 / Foil across the west channel with W + Shift. Go ashore and dismount to collect cases.            |
| [赤鸢双座武直 · 前线推进 / Kite · Breakthrough](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&assault=kite)                              | 按住空格升空，Z 与 AI 换座，V 切换视角。 / Hold Space to climb, Z to swap seats with AI, V to switch views.                                      |

[岩鲸坦克 / Orca](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&assault=orca) · [游隼战机 / Peregrine](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261216-r8&assault=peregrine) · [v0.5.0 一分钟宣传片 / Previous trailer](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.5.0/Archipelago-Frontline-Breaking-Tide-Trailer.mp4) · [v0.5.0 实机 / Gameplay](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.5.0/Archipelago-Frontline-v0.5.0.mp4)

### 本地运行 / Run locally

Windows 双击 `start_windows.bat`；macOS / Linux 运行 `sh start_mac_linux.sh`。这些启动器只需要 Python 3，不需要安装 Node.js 或下载游戏依赖。

On Windows, double-click `start_windows.bat`. On macOS/Linux, run `sh start_mac_linux.sh`. The launchers require only Python 3; Node.js and dependency downloads are not needed to play.

```bash
python scripts/start_server.py
```

浏览器会自动打开本地地址。不要直接以 `file://` 打开 `index.html`，因为浏览器会限制 ES 模块加载。下载整个仓库后，本地游戏不再依赖 CDN。

The launcher opens the local URL automatically. Do not open `index.html` through `file://`, which restricts ES modules. After downloading the repository, local play needs no CDN connection.

## 三张地图，三档规模 / Maps and scale

| 规模 / Teams              | 场地边界 / Extent | 争夺据点 / Conquest flags | 增援与时间 / Tickets & clock |
| ------------------------- | ----------------- | ------------------------- | ---------------------------- |
| 6 v 6                     | 166 × 166 m       | A–C                       | 180 · 8 min                  |
| 16 v 16（默认 / default） | 640 × 640 m       | A–G                       | 400 · 12 min                 |
| 32 v 32                   | 640 × 640 m       | A–G                       | 620 · 12 min                 |

**潮线港**以中继塔和机库为中心，**岬角货场**的三条铁轨从罐车、月台和转运棚间穿过。**潮门电站**的两道侧闸可在立柱控制箱旁按 **E** 开关。门下有单位时无法闭合，落闸途中遇阻会重新开启。三张全域地图均有三座岛、两条航道、六座桥。表中尺寸包含水域。两档全域的范围相同，32 对 32 增加参战人数。

**Breakwater** centres on the relay and hangar. **Railhead** has three tracks flanked by tank cars, platforms and a transfer shed. At **Floodgate**, press **E** at either control box to move a side gate. Occupied gates refuse to close and reopen if obstructed on the way down. All three full maps span three islands, two channels and six bridges. Dimensions include water. The two full sizes share a footprint; 32v32 doubles the roster.

## 三路推进 / Three-lane Breakthrough

全域推进依次开放 **A/B/C → D/E/F → G/H/I**。攻方同时控制任意两点满 **12 秒** 即可突破；不足两点，计时归零。前两次突破各增加 90 秒。新防线开放后，存活的步兵和载具从当前位置继续推进。

Full Breakthrough opens **A/B/C → D/E/F → G/H/I** in sequence. Attackers must hold any two flags for **12 consecutive seconds**. Dropping below two resets the timer. The first two advances add 90 seconds each. Surviving squads and vehicles continue from their current positions.

在全域推进、争夺和护送中，按 **M** 查看全图与各路人数。地图展开时按 **1 / 2 / 3**，调一支小队支援西路、中路或东路。每次调动后需等 32 秒。收起地图后，数字键恢复切换装备。

In full Breakthrough, Conquest and Escort, press **M** to check each lane. With the map open, press **1 / 2 / 3** to send a squad west, centre or east. Orders have a 32-second cooldown. Close the map to use the number keys for gear again.

**私人导航和小队指令相互独立。** 在地图上用鼠标或方向键移动光标，左键或回车标记，右键、Delete 或退格清除。可选一处空地、据点、供能站或移动航标。步兵路线会绕过障碍；徒步时按 **T** 才会让小队前往光标处。

**Your route is separate from squad orders.** Move the map cursor with the mouse or arrows. Click or press Enter to pin open ground, a flag, relay or moving drone. Right-click, Delete or Backspace clears the pin. Foot routes avoid obstacles. On foot, press **T** to send your squad to the cursor.

![赤鸢火控席调动西路增援 / Reinforcing the west from the Kite gunner seat](assets/screenshots/breakthrough.jpg)

## 八种玩法 / Eight modes

| 玩法 / Mode             | 目标 / Objective                                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 据点争夺 / Conquest     | 控制更多据点消耗对方增援。大图看圈内人数差，小图双方在场则冻结 / Hold more flags to drain tickets. Numbers decide full-map contests; close-map contests freeze.        |
| 前线推进 / Breakthrough | 自选攻守。全域每线三取二；6 对 6 按 A → B → C 推进 / Attack or defend. Hold two of three on each full line; take A → B → C in 6v6.                                     |
| 航标护送 / Escort       | 靠人数优势推进，平手悬停。近距送达一台，全域三台先送达两台 / Outnumber rivals at the drone. Ties stall it. Deliver one on close maps or two of three on full maps.     |
| 黑匣回收 / Salvage      | 最多携带四件，在蓝色回收站内停留 1.25 秒入库。目标为 18、48、84 件 / Carry up to four cases. Hold a blue bank for 1.25 s. The three scales require 18, 48 or 84 cases. |
| 信标夺运 / Signal Run   | 徒步拿取信标，在己方接收区停留 1.5 秒，先送达 3 次获胜 / Carry the beacon home on foot and stay for 1.5 s. First to three wins.                                        |
| 团队交锋 / Skirmish     | 团队目标随人数增至 36、88、144 / Reach 36, 88 or 144 eliminations depending on team size.                                                                              |
| 限时挑战 / Time Trial   | 60 秒移动靶，连中加分 / Hit moving targets for 60 seconds. Chain hits for a bonus.                                                                                     |
| 自由靶场 / Free Range   | 自选近距或全域，不限时 / Explore either extent without a timer.                                                                                                        |

全域护送中，独占光圈 3 秒就会加速。每路还有一座**供能站**：独占中立站 2.5 秒，接下来 30 秒本路推进加快，对方反推减慢。没有人护送，航标仍会悬停。双方各送达一台后，最后一台先累计推进 100 米或直接送达就赢。

A full-map escort accelerates after 3 uncontested seconds. Hold a neutral **relay** for 2.5 uncontested seconds to boost your lane and slow counter-pushes for 30 s. An unattended drone still hovers. At 1–1, the first side to push the last drone a cumulative 100 m or dock it wins.

黑匣回收则要权衡多捡一件还是尽早入库：携带时不能上车，阵亡时整包掉落，双方都能捡起。

In Salvage, carrying another case raises the stakes: you can’t board while carrying, and going down drops the entire stack for either team to recover.

## 十三款载具 / Thirteen vehicles

全域推进、争夺、交锋、护送和回收有 **13 辆玩家载具 + 4 辆 AI 接驳车 + 双方各一辆 AI 坦克、一架 AI 武直**。乘客来自现有队伍。小图只有三个车位，可从整备间调入其他车型，游隼除外。

Full Breakthrough, Conquest, Skirmish, Escort and Salvage field **13 player vehicles, 4 AI shuttles and an AI tank and gunship per side**. Passengers come from the existing roster. Compact maps swap the selected vehicle into one of three bays. The jet needs a full map.

![磐蟹机甲支援潮门电站中路 / Bastion joins the middle lane at Floodgate](assets/screenshots/bastion.jpg)

![旗鱼在西侧航道起翼 / Marlin foiling across the west channel](assets/screenshots/marlin.jpg)

| 载具 / Vehicle             | 主攻 · G 特技 / Primary · Special  | 操作与特色 / Controls and abilities                                                                                                                                                 |
| -------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 磐蟹机甲 / Bastion         | 斥力 · 环震 / Repulse · Ringquake  | 横移与转身分离。锚定后展开翼板，减伤并触发双脉冲 / Strafe independently of heading. Brace to unfold the wings, reduce damage and double the pulse.                                  |
| 旗鱼双体艇 / Marlin        | 浪切 · 合潮 / Shear · Pincer       | 水上加速起翼，靠岸展开轮组。近距仅陆行 / Boost onto foils, lower wheels ashore. Land only on close maps.                                                                            |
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
| 鱼鹰倾转机 / Osprey        | 彗星 · 星列 / Comet · Cascade      | 升至 7 米以上，W + Shift 巡航。全域分路战按 Z 接驳 / W + Shift to cruise above 7 m. Z operates the ramp in full lane battles.                                                       |

**驾驶 / Driving**：E 上下车，V 切换座舱与追尾，按住 F 跟随车头，B 鸣笛。轮式和履带载具按空格制动；飞行时空格升高、C 下降，9 米以上 E 跳伞，WASD 滑翔。大图阵亡后可换乘空闲主力载具，保留当前耐久和充能。被毁、返航或正在交战的载具暂不可选。

E enter/exit, V cockpit/chase, hold F to align, B horn. Space brakes wheeled and tracked vehicles or climbs in flight. C descends. Above 9 m press E to jump and glide with WASD. On full maps, redeploy in an available walker, catamaran, tank, gunship or jet with its current health and charge. Destroyed, returning or contested vehicles are temporarily unavailable.

**跟拍 / Tracking camera**　所有载具按 **I** 开启跟拍。鼠标环绕，滚轮变焦，F 复位，H 隐藏界面。仍可驾驶和操作后舱，不能开火。I 或 V 回到原来的视角。

Press **I** in any vehicle to orbit with the mouse. Wheel to zoom, F to reset, H to hide the HUD. You can drive and use the ramp but not fire. I or V restores the previous view.

### 鱼鹰接驳 / Osprey airlift

在全域分路战以鱼鹰开局，后舱坐着两名现役队员。停稳按 **Z** 下客，或者升至 **14 米**以上，看到 **GO** 时按 **Z**。两人会先后从后舱跃出、开伞、落地参战；受阻的队员会留在舱内。**E** 是驾驶员自己离机。

Start a full lane battle in Osprey to carry two members of your squad. Press **Z** while parked to disembark them, or climb to **14 m** and press **Z** on **GO** for staggered jumps. Blocked passengers stay aboard. **E** exits the pilot seat yourself.

空舱停稳后按 **Z** 呼叫 64 米内可用的队员，再按可取消。他们必须跑到后舱登机。每人本局首次转运至少 40 米并落地，获得 60 支援分。接驳不刷新生命、血量和库存。

Park with an empty bay and press **Z** to call available riders within 64 m. Tap again to cancel. They have to reach the ramp on foot. Each rider’s first transfer of at least 40 m this round pays 60 support points on landing. Transfers preserve lives, health and inventory.

![鱼鹰后舱开启，首名队员离机 / The first squad member clears the ramp](assets/screenshots/airlift.jpg)

赤鸢的 AI 副驾会独立观察与开火。小地图上方会提示副驾命中。按住 **Tab** 或在结算页查看摧毁载具、车载命中、裂甲命中和副驾命中；副驾命中不计入个人命中率。

Kite’s AI gunner looks and fires independently. Confirmed crew hits appear above the minimap. Hold **Tab** or check the debrief for vehicles destroyed, mounted hits, Rift hits and crew hits. The gunner’s hits do not inflate your accuracy.

![赤鸢双座武直飞越潮线港 / A tandem Kite over Breakwater](assets/screenshots/kite.jpg)

## 步兵与小队 / Infantry and squad

**伞降 / Air Drop**　全域分路战选徒步和路线，打开「伞降」从 42 米高处滑翔。开局最多两名队员同行，阵亡后在部署地图选路线伞降只部署自己。用鼠标转向，腕表显示离地高度，预计落点会随操控和风向变化。全域自由靶场也可练习。

Select a lane on foot and toggle **Air Drop** for a 42 m glide. Up to two squadmates join the first drop. Lane redeployments are solo. Steer with the mouse, read height on your watch and watch the landing marker respond to your controls and the wind. Practise in Full Free Range.

**6 号位 · 裂甲 / Rift**：普通枪击不会削减岩鲸、野牛、赤鸢、游隼、磐蟹和旗鱼的耐久。徒步按 **6** 切换；只对有效敌方载具消耗充能。它是独立的反装甲装备，不替换首发武器，限时挑战保留五个原有装备位。

Small arms cannot wear down Orca, Bison, Kite, Peregrine, Bastion or Marlin. Press **6** on foot for Rift. It spends ammo only on valid hostile vehicles. This is a separate slot, not a starting weapon. Time Trial keeps its original five slots.

**指令轮盘 / Squad wheel**　徒步轻按 **T** 集结；长按 **T** 后用鼠标、滚轮或方向键选择，松开下令。上方集结，右侧支援任务，向下随行 60 秒，向左驻守 45 秒。交锋模式的右侧为自由行动。**X** 撤令。

Tap **T** on foot to rally. Hold **T**, select with mouse, wheel or arrows and release: up to rally, right for the objective (release in Skirmish), down to follow for 60 s, left to hold for 45 s. **X** cancels.

![小队指令轮盘：随行 / Squad wheel: Follow](assets/screenshots/orders.jpg)

**战地支援 / Field kit**　徒步按 **B** 布设医疗站加快救援、维修站修复友车并补给，或侦察台标记可见敌人。阵亡后可换型，冷却不重置。全域战可在重部署地图选路、选车或加入脱离战斗的队友。若队友已将你救起，按 **E** 原地起身，保留原库存。

Press **B** on foot for a medic station that speeds rescues, a repair and resupply station or a scanner for visible contacts. Changing kits after a down preserves the cooldown. On full maps, select a route or vehicle, or rejoin an available squadmate. Once revived, **E** gets you up with your existing inventory.

### 操作 / Controls

| 动作 / Action                                                                    | 按键 / Key         |
| -------------------------------------------------------------------------------- | ------------------ |
| 移动、游泳 / Move, swim                                                          | W A S D            |
| 冲刺 / Sprint                                                                    | Shift              |
| 跳跃、前进翻越 / Jump, vault                                                     | Space              |
| 按住蹲伏 / Hold crouch                                                           | C / Ctrl           |
| 冲刺中滑铲 / Slide while sprinting                                               | Shift + C          |
| 冲刺中飞扑，落地卧倒 / Sprint dive to prone                                      | Shift + W + Z      |
| 部署支援站 / Deploy field kit                                                    | B                  |
| 卧倒或起身 / Toggle prone                                                        | Z                  |
| 探身 / Lean                                                                      | F + A / D          |
| 静止专注 / Focus when stationary                                                 | Shift + RMB        |
| 按住救援 / Hold to revive                                                        | E                  |
| 集结队友、取消 / Rally (3 full, 2 close), dismiss                                | T · X              |
| 射击 / Fire                                                                      | 鼠标左键 / LMB     |
| 按住瞄准 / Hold ADS                                                              | 鼠标右键 / RMB     |
| 换弹 / Reload                                                                    | R                  |
| 切换武器 / Switch weapon                                                         | 1–6 / 滚轮 / Wheel |
| 徒步按住检视，载具切换跟拍 / Inspect on foot (hold), toggle tracking in vehicles | I                  |
| 隐藏或恢复界面 / Toggle HUD                                                      | H                  |
| 投掷手雷 / Throw grenade                                                         | G                  |
| 近战 / Melee                                                                     | V                  |
| 载具、补给、侧闸 / Vehicle, supply, gate                                         | E                  |
| 战术地图 / Tactical map                                                          | M                  |
| 按住查看战况 / Hold scoreboard                                                   | Tab                |
| 暂停 / Pause                                                                     | Esc / P            |

### 窗口操作 / Windowed controls

如果内嵌浏览器无法锁定鼠标，暂停界面会提供**窗口操作**：右键拖动观察、Q 切换瞄准，方向键也可调整视角。标准桌面操作仍以锁定鼠标为默认方式。

If an embedded browser cannot capture the pointer, the pause screen offers **windowed controls**: RMB-drag to look, Q to toggle ADS, or arrow keys to turn. Captured-pointer controls remain the desktop default.

## 击杀、战报与回放 / Feedback and replay

同一目标的短时伤害会合计显示。相邻击杀间隔不超过 4 秒可累积连杀，右上角显示剩余时间。结算后点「战局回放」可跟随玩家或查看全图，点事件跳转，拖动时间线或按左右键跳 5 秒，最高 16 倍速。回放限六种团队玩法，开新局或回主菜单即清除。

Damage numbers combine successive hits on the same target. Chain eliminations within 4 s of each other; the upper-right bar shows the remaining window. After any of the six team modes, open **Tactical Replay** to follow the player or see the full map, jump to an event, scrub or skip 5 s with the arrow keys, at up to 16× speed. Starting another round or returning to the menu clears the replay.

## 整备与设置 / Locker and settings

单局护送 20 米或入库 3 件可解锁「逆流」；救援 1 人或获得 30 支援分解锁「曙光」；三杀或摧毁 2 辆载具解锁「余烬」。均可提前预览，靶场和限时挑战不计入。

Unlock **Riptide** by escorting 20 m or banking 3 cases, **Dawn** by reviving an ally or earning 30 support points, **Ember** by chaining 3 eliminations or destroying 2 vehicles. Meet either goal in one team match. Preview any finish before earning it.

整备间可旋转、缩放预览角色、六套装备和载具，分别保存涂装。原创配乐《北行》可在部署页试听。平常移动、交火、飞行和自由靶场只有环境声与音效；临近突破、推进受挫、决胜和结算时才会响起短乐句。音乐音量可单独设置。

Rotate and zoom the character, six pieces of gear and vehicles in the locker. Save a finish per item. Preview _Northbound_ on the deployment screen. Ordinary movement, contact, flight and Free Range use ambience and effects. Short cues mark breakthroughs, reversals, closing moments and results. Music has its own volume control.

出击前选「动态」，雨带会从西边移来，路面变滑，海浪变大，远雷过后天空逐渐放晴。暂停时天气停在当前阶段。

Select **Auto** for a squall that moves in from the west. Roads become slick, waves rise and distant thunder rolls before the sky clears. Pausing freezes the weather.

![骤雨中的旗鱼驾驶舱 / Marlin cockpit in a squall](assets/screenshots/squall-helm.jpg)

默认“高”保留动态阴影、路面和海面反射。高分辨率屏幕上帧率不稳时先选“均衡”，保留光影并限制三维画面的像素数；“性能优先”关闭动态阴影和战场后处理。

High enables dynamic shadows, road reflections and coastal reflections. Try Balanced on dense displays to keep lighting while limiting the 3D pixel count. Performance disables dynamic shadows and battlefield post-processing.

如需重置，只清除本游戏的 `frontline.settings.v2`、`frontline.region.v1`、`frontline.size.v1`、`frontline.garage.v1`、`frontline.skins.v1`、`frontline.field.v1`、`frontline.merits.v1` 以及 `frontline.record.v2` 和其分档键。原版 6 对 6 据点战沿用旧成绩。

Settings, map, size, locker, finishes, field kit and merit progress are browser-local. Records use `frontline.record.v2` and suffixed variants by mode, side and scale. The base key preserves 6v6 Conquest scores. Reset only these game keys, not the whole shared origin.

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

测试覆盖地形通行、AI 接驳、驾驶、角色移动、对局规则和快速转向。资源检查包括 43 个 GLB、地图卡片和[配乐](tools/music/)。在地址后加 `?debug=1` 或从控制台读取 `window.frontline.snapshot()` 可查看本地诊断。

Tests cover terrain, shuttles, vehicles, movement, rules and fast turns. Checks include 43 GLBs, map previews and the [score](tools/music/). Use `?debug=1` or `window.frontline.snapshot()` in the console for local diagnostics.

## 实现边界 / Implementation scope

步兵与载具使用专用运动模型。可驾驶的四款飞行器与自动执行空投的运输机相互独立。部分掩体可破坏，建筑不能整体倒塌。暂不支持联网多人和触控。

Infantry and vehicles use purpose-built motion models. The four piloted aircraft are separate from the automatic supply flight. Some cover breaks, but entire buildings do not collapse. No online multiplayer or touch controls.

[路线图 / Roadmap](docs/ROADMAP.md) · [贡献 / Contributing](CONTRIBUTING.md) · [第三方许可 / Third-party notices](THIRD_PARTY_NOTICE.md) · [MIT License](LICENSE) · [v0.3.0 历史演示 / Previous gameplay (MP4)](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4)

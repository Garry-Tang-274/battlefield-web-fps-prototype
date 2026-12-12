# 群岛前线 · Archipelago Frontline

**v0.4.0 · 全域行动 / All Islands** · [在线试玩 / Play now](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r5) · [操作 / Controls](#操作--controls) · [实测记录 / Playtest](docs/PLAYTEST.md) · [更新记录 / Changelog](CHANGELOG.md)

从南停机坪升空，能同时看到铁路货场、两条航道和对岸的风电场。可以飞过去，也可以换气垫船沿水道走，或开履带车过桥，把它停成机动部署点。

Lift off from the south apron to see the rail yard, shipping channels and wind farm. Fly across, skim the water in a hovercraft, or drive a crawler over a bridge and park it as a mobile spawn.

![鱼鹰在岬角货场上空，32 对 32 据点争夺 / Osprey over Railhead in 32v32 Conquest](assets/screenshots/all-islands.jpg)

## 开始游戏 / Start playing

推荐开启硬件加速的桌面 Chrome 或 Edge。首次加载需要一点时间。想看全景，选 **岬角货场 → 据点争夺 → 32 v 32 → 载具 → 倾转机（OSPREY）**，确认整备后部署。按住 **空格** 起飞，按 **M** 展开全图，按 **V** 换到座舱。

Use desktop Chrome or Edge with hardware acceleration. Allow time for first load. Choose **Railhead → Conquest → 32 v 32 → Vehicles → Osprey**, confirm and deploy. Hold **Space** to climb, **M** for the map and **V** to switch cameras.

这是键鼠操作的单人游戏。32 对 32 是你、31 名友方 AI 和 32 名对方 AI。想安静试车，选**自由靶场 → 全域**，不计时、没有交战双方。

This is single-player: 32v32 means you, 31 AI teammates and 32 AI opponents. For an unhurried test drive without combatants, choose **Free Range → Full**.

### 本地运行 / Run locally

Windows 双击 `start_windows.bat`；macOS / Linux 运行 `sh start_mac_linux.sh`。这些启动器只需要 Python 3，不需要安装 Node.js 或下载游戏依赖。

On Windows, double-click `start_windows.bat`. On macOS/Linux, run `sh start_mac_linux.sh`. The launchers require only Python 3; Node.js and dependency downloads are not needed to play.

```bash
python scripts/start_server.py
```

浏览器会自动打开本地地址。不要直接以 `file://` 打开 `index.html`，因为浏览器会限制 ES 模块加载。下载整个仓库后，本地游戏不再依赖 CDN。

The launcher opens the local URL automatically. Do not open `index.html` through `file://`, which restricts ES modules. After downloading the repository, local play needs no CDN connection.

## 两张地图，三档规模 / Maps and scale

| 规模 / Teams              | 场地边界 / Extent | 据点 / Flags | 据点争夺 / Conquest |
| ------------------------- | ----------------- | ------------ | ------------------- |
| 6 v 6                     | 166 × 166 m       | A–C          | 180 · 8 min         |
| 16 v 16（默认 / default） | 640 × 640 m       | A–G          | 400 · 12 min        |
| 32 v 32                   | 640 × 640 m       | A–G          | 620 · 12 min        |

**潮线港**围绕中继塔与机库展开；**岬角货场**用三条铁轨、罐车、月台和转运棚分隔中心区。全域版共用三岛地形，外围据点左右互换。六座桥分成北、中、南三条横贯路线。表中是边界尺寸，包含水域；两档全域的范围相同，32 对 32 增加参战人数。

**Breakwater** centres on the relay and hangar. **Railhead** divides the centre with tracks, rolling stock, platforms and a transfer shed. Both full layouts share three islands, with mirrored outer objectives. Six bridges span two channels along three roads. Dimensions include water. Both full sizes share a footprint; 32v32 doubles the roster.

![全域战术地图 / Full tactical map](assets/screenshots/theatre-map.jpg)

## 六种玩法 / Six modes

| 玩法 / Mode             | 目标 / Objective                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 据点争夺 / Conquest     | 在圈内占点，双方在场时冻结进度。控制更多据点消耗对方增援 / Capture uncontested rings. Hold more flags to drain tickets.         |
| 前线推进 / Breakthrough | 可选攻守。按顺序突破，每推进一区增加 90 秒 / Attack or defend in sequence. Each breakthrough adds 90 seconds.                   |
| 信标夺运 / Signal Run   | 徒步拿取信标，在己方接收区停留 1.5 秒，先送达 3 次获胜 / Carry the beacon home on foot and stay for 1.5 s. First to three wins. |
| 团队交锋 / Skirmish     | 团队目标随人数增至 36、88、144 / Reach 36, 88 or 144 eliminations depending on team size.                                       |
| 限时挑战 / Time Trial   | 60 秒移动靶，连中加分 / Hit moving targets for 60 seconds. Chain hits for a bonus.                                              |
| 自由靶场 / Free Range   | 自选近距或全域，不限时 / Explore either extent without a timer.                                                                 |

## 八种可驾驶载具 / Eight playable vehicles

全域地图上，侦察车、越野车和海燕在前沿，另外五种在南停机坪。也可以直接在整备间选车出发。近距场地只有三个车位，选择额外车型会替换一个车位。全域据点争夺和团队交锋另有 **4 辆 AI 运输车**，两队各两辆，往返两翼接送队员。乘客计入队伍人数。

On the full map, three vehicles start up front and five on the south apron. Pick one in the locker to start aboard. The close map swaps a selected extra vehicle into one of its three bays. Full Conquest and Skirmish add **four AI shuttles**, two per side. Passengers come from the existing roster.

| 载具 / Vehicle         | 特色 / Use                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 侦察车 / Scout         | 独立观察方向，右键切回车内 / Independent view, hold RMB for seat camera                                                              |
| 越野车 / Mako          | W + Shift 加速，滑行或制动回充 / Boost, coast or brake to recharge                                                                   |
| 雨燕越野摩托 / Swift   | 轻巧，转弯压车，支持加速 / Lean into turns and boost                                                                                 |
| 野牛履带车 / Bison     | 离开原车位 12 米，周围 18 米内无敌人，停稳下车后可用作部署点 / Park at least 12 m from its bay and exit, with no enemies within 18 m |
| 阿特拉斯补给车 / Atlas | 徒步靠近停稳的友方车辆，9 米内恢复生命和补给 / Approach a parked friendly truck on foot for health and supplies within 9 m           |
| 飞鳐气垫船 / Ray       | 从岸上直接驶入水道，A/D 可原地转向 / Cross the shoreline and pivot with A/D                                                          |
| 海燕直升机 / Petrel    | 松开方向键悬停，R 自动降落 / Release controls to hover, R to land                                                                    |
| 鱼鹰倾转机 / Osprey    | 升至 7 米以上，按 W + Shift 巡航 / Hold W + Shift above 7 m for cruise                                                               |

![飞鳐跨越航道 / Ray crossing the channel](assets/screenshots/ray-crossing.jpg)

**驾驶**：E 上下车，V 切换座舱与追尾，按住 F 跟随车头，B 鸣笛。W/S 前后，A/D 转向，地面按空格制动。飞行时空格升高、C 下降，9 米以上按 E 离机跳伞，用 WASD 滑翔。

**Driving**: E enter/exit, V seat/chase, hold F to align, B horn. W/S forward/reverse, A/D steer, Space brake. In flight use Space to climb and C to descend. Press E above 9 m to jump and steer the parachute with WASD.

## 步兵与小队 / Infantry and squad

### 操作 / Controls

| 动作 / Action                                  | 按键 / Key         |
| ---------------------------------------------- | ------------------ |
| 移动、游泳 / Move, swim                        | W A S D            |
| 冲刺 / Sprint                                  | Shift              |
| 跳跃、前进翻越 / Jump, vault                   | Space              |
| 按住蹲伏 / Hold crouch                         | C / Ctrl           |
| 冲刺中滑铲 / Slide while sprinting             | Shift + C          |
| 卧倒或起身 / Toggle prone                      | Z                  |
| 探身 / Lean                                    | F + A / D          |
| 静止专注 / Focus when stationary               | Shift + RMB        |
| 按住救援 / Hold to revive                      | E                  |
| 集结两名队友、取消 / Rally two allies, dismiss | T · X              |
| 射击 / Fire                                    | 鼠标左键 / LMB     |
| 按住瞄准 / Hold ADS                            | 鼠标右键 / RMB     |
| 换弹 / Reload                                  | R                  |
| 切换武器 / Switch weapon                       | 1–5 / 滚轮 / Wheel |
| 按住检视 / Hold to inspect                     | I                  |
| 隐藏或恢复界面 / Toggle HUD                    | H                  |
| 投掷手雷 / Throw grenade                       | G                  |
| 近战 / Melee                                   | V                  |
| 载具、补给 / Vehicle, resupply                 | E                  |
| 战术地图 / Tactical map                        | M                  |
| 按住查看战况 / Hold scoreboard                 | Tab                |
| 暂停 / Pause                                   | Esc / P            |

### 窗口操作 / Windowed controls

如果内嵌浏览器无法锁定鼠标，暂停界面会提供**窗口操作**：右键拖动观察、Q 切换瞄准，方向键也可调整视角。标准桌面操作仍以锁定鼠标为默认方式。

If an embedded browser cannot capture the pointer, the pause screen offers **windowed controls**: RMB-drag to look, Q to toggle ADS, or arrow keys to turn. Captured-pointer controls remain the desktop default.

## 整备与设置 / Locker and settings

整备间可旋转、缩放预览角色、装备与载具涂装。部署界面可试听原创配乐《北行》，对局中会随飞行、交火与倒计时切换声部，音乐音量可独立调节。

Rotate and zoom to preview character, equipment and vehicle finishes. Preview **Northbound** on the deployment screen. The music mix changes with flight, contact and the countdown, with its own volume control.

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

测试覆盖地形通行、AI 接驳、驾驶、角色移动、对局规则和快速转向。资源检查包括 37 个 GLB、地图卡片和[配乐](tools/music/)。在地址后加 `?debug=1` 或从控制台读取 `window.frontline.snapshot()` 可查看本地诊断。

Tests cover terrain, shuttles, vehicles, movement, rules and fast turns. Checks include 37 GLBs, map previews and the [score](tools/music/). Use `?debug=1` or `window.frontline.snapshot()` in the console for local diagnostics.

## 实现边界 / Implementation scope

步兵与载具使用专用运动模型。可驾驶的两款飞行器与自动执行空投的运输机相互独立。部分掩体可破坏，建筑不能整体倒塌。暂不支持联网多人和触控。

Infantry and vehicles use purpose-built motion models. The two piloted aircraft are separate from the automatic supply flight. Some cover breaks, but entire buildings do not collapse. No online multiplayer or touch controls.

[路线图 / Roadmap](docs/ROADMAP.md) · [贡献 / Contributing](CONTRIBUTING.md) · [第三方许可 / Third-party notices](THIRD_PARTY_NOTICE.md) · [MIT License](LICENSE) · [v0.3.0 历史演示 / Previous gameplay (MP4)](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4)

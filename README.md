# 群岛前线 · Archipelago Frontline

潮线行动：雨后港区 / Operation Breakwater: After the squall · `v0.3.0`

[在线试玩 / Play now](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261213-r4) · [实机演示 / Gameplay (MP4)](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4) · [操作 / Controls](#操作--controls) · [实测记录 / Playtest](docs/PLAYTEST.md) · [更新记录 / Changelog](CHANGELOG.md)

一架双旋翼运输机从港区上空掠过。你可以跟着橙色降落伞去停机坪拿补给，也可以开上侦察车，抢在守军前面占住中继塔。你和五名 AI 队友对抗六名守军；单局最多 8 分钟，另有不限时的自由靶场。

A twin-rotor transport flies over the port. Follow the orange canopy to the helipad for supplies, or take the scout to the relay. Fight alongside five AI allies against six defenders in an eight-minute solo match, or explore the untimed firing range.

![雨后从联军基地出发 / Leaving the allied base after the rain](assets/screenshots/breakwater.jpg)

## 先看模型，再出发 / Inspect before deploying

部署页的角色是实时三维模型。**拖动旋转，滚轮拉近，双击复位**。也可聚焦角色后用方向键、加减键和 Home。拉近看胸前的 TIDE-01 刺绣。切到骤雨，护目镜里的港区倒影也会随天色变暗。进入游戏后按住 **I** 检视，按 **H** 隐藏或恢复界面。

The operator is rendered live. **Drag to turn, scroll to zoom and double-click to reset.** Keyboard alternatives are the arrow keys, +/− and Home. Zoom in on the TIDE-01 stitching. Switch to a squall and watch the harbour reflection in the visor darken. In play, hold **I** to inspect and press **H** to toggle the HUD.

![实时部署模型与装备选择 / Live operator and loadout selection](assets/screenshots/deployment.jpg)

低头能看见自己的背心、护膝和靴子。脚步声、手臂起伏和全身投影跟着步幅走，湿路上的脚印和轮胎印会逐渐淡去。

Look down to see your vest, kneepads and boots. Footsteps, arm movement and your shadow follow each stride. On wet roads, boot prints and tyre tracks fade over time.

### 东边是货轮，西边是灯塔 / Read the coastline

雨后，路面积水会映出经过的队友。骤雨中，车轮卷起水雾，进了气象站或机库，雨声就被屋顶隔在外面。隔着海雾，东边搁浅的货轮和西边的岛礁灯塔能帮你辨认方向。

Puddles reflect passing teammates. In a squall, wheels kick up spray and the rain sounds muffled inside the weather station and hangar. A stranded freighter to the east and a lighthouse to the west stand out through the sea mist.

![骤雨和地表反射 / Squall and surface reflections](assets/screenshots/squall.jpg)

### 一局里会发生什么 / In a match

- **改变路线 / Open a route.** 木箱破碎后可以穿过，AI 也会重新寻路；油桶可以连锁爆炸。Broken crates open paths for both you and the AI. Drums can set off a chain reaction.
- **争夺补给 / Follow the drop.** 每 65 秒，运输机在东侧停机坪与西侧潮汐站之间轮换空投。看小地图的橙色十字，靠近落地的箱子按 E。Every 65 seconds the aircraft alternates between the helipad and tidal station. Find the orange cross on the map and press E beside the landed crate.
- **分辨方位 / Listen around you.** 运输机掠过时音调会变化。路面、混凝土和草地脚步声不同，室内回声更明显。Hear the transport change pitch as it passes, distinguish concrete, road and grass footsteps, and hear the stronger indoor reflections.

![停机坪补给 / Supply drop at the helipad](assets/screenshots/airdrop.jpg)

## 开始游戏 / Start playing

推荐使用带硬件加速的桌面 Chrome 或 Edge，配合键盘、鼠标和耳机。首次需加载约 20 MB 的美术资源并准备着色器。“部署出击”可用后点击，开启声音并请求锁定鼠标。

Use desktop Chrome or Edge with hardware acceleration, a keyboard, mouse and headphones. Allow the browser to load about 20 MB of art and prepare shaders. Deploying unlocks audio and requests pointer capture.

### 本地运行 / Run locally

Windows 双击 `start_windows.bat`；macOS / Linux 运行 `sh start_mac_linux.sh`。这些启动器只需要 Python 3，不需要安装 Node.js 或下载游戏依赖。

On Windows, double-click `start_windows.bat`. On macOS/Linux, run `sh start_mac_linux.sh`. The launchers require only Python 3; Node.js and dependency downloads are not needed to play.

```bash
python scripts/start_server.py
```

浏览器会自动打开本地地址。不要直接以 `file://` 打开 `index.html`，因为浏览器会限制 ES 模块加载。下载整个仓库后，本地游戏不再依赖 CDN。

The launcher opens the local URL automatically. Do not open `index.html` through `file://`, which restricts ES modules. After downloading the repository, local play needs no CDN connection.

### 操作 / Controls

| 动作 / Action                  | 按键 / Key         |
| ------------------------------ | ------------------ |
| 移动 / Move                    | W A S D            |
| 冲刺 / Sprint                  | Shift              |
| 跳跃 / Jump                    | Space              |
| 按住蹲伏 / Hold crouch         | C / Ctrl           |
| 射击 / Fire                    | 鼠标左键 / LMB     |
| 按住瞄准 / Hold ADS            | 鼠标右键 / RMB     |
| 换弹 / Reload                  | R                  |
| 切换武器 / Switch weapon       | 1–5 / 滚轮 / Wheel |
| 按住检视 / Hold to inspect     | I                  |
| 隐藏或恢复界面 / Toggle HUD    | H                  |
| 投掷手雷 / Throw grenade       | G                  |
| 近战 / Melee                   | V                  |
| 载具、补给 / Vehicle, resupply | E                  |
| 战术地图 / Tactical map        | M                  |
| 按住查看战况 / Hold scoreboard | Tab                |
| 暂停 / Pause                   | Esc / P            |

### 驾驶侦察车 / Drive the scout

出生点右前方就是侦察车，靠近按 **E** 上车。**V** 切换车外视角，按住右键临时回到车载视角。视角与车身独立，青色箭头指示车头朝向，按住 **F** 跟随车头。

W/S 加速或倒车、A/D 转向、Space 制动、左键射击、E 下车。左下角显示车速和方向。车载机枪过热后需要冷却。

Walk up to the scout on the right as you leave base and press **E**. Press **V** to toggle chase view. Hold RMB for the on-board view. Aim is independent of steering; the cyan arrow indicates the nose. Hold **F** to face forward.

Use W/S for throttle and reverse, A/D to steer, Space to brake, LMB for the turret and E to exit. Check speed and direction at bottom left. Allow an overheated turret to cool.

![骤雨中驾驶侦察车 / Driving the scout in a squall](assets/screenshots/scout.jpg)

### 窗口操作 / Windowed controls

如果内嵌浏览器无法锁定鼠标，暂停界面会提供**窗口操作**：右键拖动观察、Q 切换瞄准，方向键也可调整视角。标准桌面操作仍以锁定鼠标为默认方式。

If an embedded browser cannot capture the pointer, the pause screen offers **windowed controls**: RMB-drag to look, Q to toggle ADS, or arrow keys to turn. Captured-pointer controls remain the desktop default.

### 赢得据点战 / Win conquest

留在据点的地面标记圈内即可占领，双方同时在圈内时暂停进度。控制更多据点会消耗对方增援；击杀也消耗增援。阵亡后等待 5 秒，可选择基地或未受争夺的友方据点重新部署。危险或失守的据点会改用基地出生。

Stay inside an objective ring to capture it; opposing presence freezes progress. Holding the majority drains enemy tickets, and casualties also cost tickets. After death, wait five seconds and redeploy at base or a secured friendly point. Unsafe/lost spawn choices return you to base.

绿色补给箱恢复生命、备用弹药，手雷不足 2 枚时补至 2 枚。空投还补满体力，手雷补至 3 枚。两者都不自动换弹。步兵脱离受击 6 秒后，生命逐渐恢复。

Green crates restore health, reserve ammo and at least two grenades. Airdrops also refill stamina and bring grenades up to three. Neither reloads the magazine. Infantry health regenerates after six seconds without damage.

## 设置与本机成绩 / Settings and local records

默认“高”保留动态阴影、路面和海面反射。高分辨率屏幕上帧率不稳时先选“均衡”，保留光影并限制三维画面的像素数；“性能优先”关闭动态阴影和战场后处理。

High enables dynamic shadows, road reflections and coastal reflections. Try Balanced on dense displays to keep lighting while limiting the 3D pixel count. Performance disables dynamic shadows and battlefield post-processing.

画质、天气、视野、音量及最佳成绩保存在当前浏览器，不会随 GitHub 账号同步。发布更新不意味着重新开始一局或取得新的测试成绩。

Quality, weather, field of view, volume and personal records are stored in the current browser, not synced through a GitHub account. A published update is not a new play-test result.

需要重置时，只清除本游戏的 `frontline.settings.v2` 与 `frontline.record.v2`。同一 `github.io` 域名下可能还有其他工具；不要为重置游戏清空整个域名的存储。

To reset, remove only this game's `frontline.settings.v2` and `frontline.record.v2` entries. Other tools can share the same `github.io` origin; do not clear the entire origin just to reset this game.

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

测试覆盖碰撞防穿透、射线遮挡、弹药守恒、伤害衰减、据点规则、导航和快速鼠标输入。资源检查涵盖 28 个 GLB 模型的结构、贴图和动画节点。运行诊断可通过地址后加 `?debug=1` 或控制台 `window.frontline.snapshot()` 读取；诊断为只读，数据不上传。

Tests cover movement tunnelling, ray occlusion, ammo conservation, damage falloff, capture rules, navigation and fast mouse input. Asset checks validate the 28 GLB files, textures and animation pivots. Read diagnostics using `?debug=1` or `window.frontline.snapshot()` in the console. Diagnostics are read-only and stay on the device.

## 实现边界 / Implementation scope

这是 **桌面键鼠单人游戏**。角色、装备、车辆、运输机和货轮为项目原创模型，环境结合程序化几何与 CC0 扫描素材。射击用即时射线判定，投掷物模拟重力和碰撞，步兵与车辆使用专用移动模型。运输机自动飞行；建筑不可整体摧毁。没有联网多人或移动端触控操作。

This is a **single-player desktop game**. Original characters, equipment, vehicles and ship share the world with procedural geometry and CC0 scans. Shots use hitscan; throwables use gravity and collision. Infantry and vehicles have purpose-built movement, not general rigid-body simulation. Aircraft are automated. There is no whole-building destruction, online multiplayer or mobile touch scheme.

[路线图 / Roadmap](docs/ROADMAP.md) · [贡献 / Contributing](CONTRIBUTING.md) · [第三方许可 / Third-party notices](THIRD_PARTY_NOTICE.md) · [MIT License](LICENSE)

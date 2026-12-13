# 验证记录 / Playtest record

## v0.5.0 · 破浪攻势 / Breaking Tide

`20261213-r6` · Windows · Chrome 160.0.8195.19（无头 / headless）· ANGLE / Direct3D 11 · RTX 5070 Ti Laptop

### 浏览器实玩路径 / Browser input paths

以下使用自动化键鼠和游戏自带的窗口操作，经过正常菜单与部署流程。没有重新测试实体鼠标锁定。原始输入算法未变，早期实机反馈见 v0.2。

These runs used automated keyboard and mouse events, the normal menus and the game's windowed controls. Physical pointer capture was not retested. The raw-input algorithm is unchanged; see v0.2 for the player's earlier check.

- 潮线港 32 对 32 推进：63 名 AI、19 辆载具。岩鲸行进、制动、独立转塔、切换座舱，主攻和特技分别消耗充能。赤鸢驾驶席观察到 AI 副驾独立开火，换到火控席后 AI 维持飞行。设置盘旋点、调动西路增援、悬停、换回驾驶席，原步兵集结点始终保留。
- Breakwater 32v32: 63 bots and 19 vehicles. Drove and braked Orca, turned the turret independently, switched cameras and used both charge pools. Kite’s AI gunner fired independently and the AI took the controls on seat swap. Orbit, west-lane relief, hover and swapping back preserved the infantry rally.
- 从全域切到近距时，游隼暂时不可选，切回全域后恢复选择。测试起飞、巡航、星阵、倾转、返航与落地离机。另在自由靶场取消返航，触发边界回转、跳伞，确认无人战机自行返航。
- Peregrine became unavailable on the compact map and the selection returned on the full map. Checked launch, cruise, Nova, banking, return, landing and exit. In Free Range, cancelled a return, triggered a boundary turn and bailed out. The jet came back unoccupied.
- 全域靶场的岩鲸装甲靶：普通射击后耐久仍为 680，裂甲三次命中后依次为 434、188、0，靶车随后自动复位。更换裂甲涂装不影响首发装备。限时挑战仍为原有五个装备位。
- The full-range Orca target stayed at 680 after ordinary hits. Three Rift hits reduced it to 434, 188 and 0 before it reset. Changing the Rift finish left the selected starting gear intact. Time Trial kept five slots.
- 在赤鸢驾驶席未开火时，副驾已独立命中，个人射击与命中均为零。Tab 与结算页分列副驾、玩家车载和裂甲命中。用预设战绩检查个人 46 次出手、28 次命中和副驾 11 次命中时，个人命中率仍为 61%。重开清空战绩。
- With no pilot input, the Kite gunner registered a hit while personal shots and hits remained zero. Tab and the debrief separate crew, mounted and Rift hits. A staged report with 28 personal hits from 46 attempts and 11 crew hits still showed 61% personal accuracy. Replay cleared the round counters.

### 换线与 AI / Line transitions and AI

在本地加速运行固定步长模拟，不操纵玩家推进，也不强制占点。潮线港 32 对 32 的攻方在第 42.09、120.52、307.04 秒突破三道防线。逐次比较换线前后同一条生命的玩家和 AI，未出现单步超过 0.5 米的跳变。该局 AI 完成 69 次救援，双方 AI 坦克和武直均多次开火。岬角货场另测 16 对 16 防守，攻方于 196.18 秒获胜；32 对 32 据点争夺在 398.21 秒耗尽增援；近距 6 对 6 交锋以 34:36 结束。

Accelerated local runs used fixed steps, no player-led advance and no forced captures. In 32v32 Breakwater, the attackers broke the three lines at 42.09, 120.52 and 307.04 seconds. No player or bot alive on both sides of a transition moved more than 0.5 m in that step. AI completed 69 revives; both teams’ tanks and gunships fired repeatedly. In 16v16 Railhead defence, the attackers won at 196.18 s. Full 32v32 Conquest ran out of tickets at 398.21 s, and close 6v6 Skirmish ended 34–36.

单独预设阵亡、载具被毁状态，检查 1280 × 640 的重新部署界面。依次接管坦克、武直、战机，切回西路徒步。被毁载具禁用并显示倒计时，近距对局不出现大图快捷选车。

Separate staged death and destruction cases exercised the 1280 × 640 redeployment panel. Switched from tank to gunship to jet and back to infantry on the west lane. Destroyed vehicles showed a countdown and could not be selected. The compact map omitted the full-map shortcuts.

### 声音与帧时间 / Audio and frame times

在 Chrome 里验证六段乐曲按次播放、结束释放，静默时音乐声道为零。另对六局加速模拟按乐句时长估算，结算前的音乐覆盖率约为 4.9%–12.3%，不是固定比例。

Verified one-shot playback and release of all six cues in Chrome, with zero output from the idle music channel. Cue lengths in six separate accelerated rounds implied about 4.9%–12.3% music coverage before the results screen, depending on events.

下表为本地高画质、1440 × 900、潮线港 32 对 32 推进。每行按对局时刻列出三次诊断读数，未同时录屏。第 95 百分位取最近最多 120 个显示帧。这些不是整局平均值或最低帧率。

Local High, 1440 × 900, Breakwater 32v32 Breakthrough, without screen recording. Each row shows three snapshots in match-time order. The 95th percentile covers up to 120 recent display frames. These are neither whole-match averages nor minimum rates.

| 场景 / View                    | 对局秒数 / Match seconds | 帧率 / FPS   | 第 95 百分位帧耗时 / p95 (ms) |
| ------------------------------ | ------------------------ | ------------ | ----------------------------- |
| 地面 / On foot                 | 3.0 / 5.1 / 7.3          | 80 / 69 / 71 | 16.8 / 24.9 / 25.0            |
| 岩鲸 / Orca                    | 2.9 / 4.9 / 7.1          | 65 / 64 / 63 | 25.0 / 25.0 / 25.0            |
| 赤鸢，约 53 米 / Kite at ~53 m | 6.5 / 9.0 / 11.1         | 77 / 60 / 67 | 16.9 / 25.0 / 25.0            |

另在 1920 × 1080 下定位到赤鸢首次升空的一次停顿。旧版姿态仪用遮罩画线，首次移动时出现 225–275 毫秒的显示帧间隔。改用左右两段线条后，在一次 238 帧的起飞取样中最长约 25 毫秒；同一浏览器恢复旧样式对照后，停顿再次出现。

A separate 1920 × 1080 run isolated a stall on Kite’s first lift-off. The original masked attitude indicator gave a 225–275 ms frame interval on first motion. With two line segments instead, the longest interval in a 238-frame launch sample was about 25 ms. Reinstating the old styling in the same browser brought back the stall.

`npm test`：133 项通过。`npm run check`：模块引用、版本、页面标识与 71 项场景资源通过。Python 启动器通过编译检查。

`npm test`: 133 passed. `npm run check`: module references, revisions, page identifiers and 71 scene assets passed. The Python launcher compiled successfully.

## v0.4.0 · 全域行动 / All Islands

`20261213-r5` · Windows · Chrome 160（无头 / headless）· Direct3D 11 · RTX 5070 Ti Laptop · 1440 × 900 · 高画质 / High

### 全域对局与驾驶 / Full theatre and fleet

- 在潮线港从默认 16 对 16 切到 32 对 32，核实 63 名 AI 与 12 辆载具。四辆运输车第一程共载 12 名队员，约 15 秒时已全部下车；在岬角货场还观察到车辆返程和下一轮载客。切回近距及全域团队交锋后，AI 数量分别是 11、31。
- Switched Breakwater from default 16v16 to 32v32. Verified 63 bots and 12 vehicles. All 12 first-wave passengers disembarked by about 15 s. A separate Railhead run showed shuttles returning and picking up another passenger. Close play and full 16v16 Skirmish returned to 11 and 31 bots respectively.
- 从整备间分别选择八款载具，检查驾驶、视角切换及离车。野牛开出车位后停稳可作部署点。用预设状态检查阿特拉斯补给和飞鳐下水：生命从 67 回升到 74.5，备弹从 0 恢复至 180；气垫船从岸上开进航道，离车后切换到游泳。
- Picked each of the eight vehicles in the locker, drove or flew it, switched views and exited. Bison became a mobile spawn away from its bay. With staged starting conditions, Atlas raised health from 67 to 74.5 and replenished the reserve from 0 to 180. Ray drove off the bank into the channel; exiting switched to swimming.
- 从岬角货场南停机坪驾驶鱼鹰爬升至约 78 米，开关全图、切换座舱、离机跳伞。配乐状态依次为开场、飞行和平静；鼠标保持原始输入。此轮使用正常菜单和键鼠操作，未报告页面错误或 HTTP 错误。
- Flew Osprey from the south apron to about 78 m, toggled the map, switched to the cockpit and bailed out. Music changed from opening to flying to calm. Raw mouse input stayed active. This run used the normal menus and controls with no page or HTTP errors.

### 32 对 32 性能取样 / 32v32 performance samples

| 场景 / View                                   | 对局秒数 / Match seconds | 帧率 / FPS   | 第 95 百分位帧耗时 / p95 (ms) |
| --------------------------------------------- | ------------------------ | ------------ | ----------------------------- |
| 潮线港，地面 / Breakwater, on foot            | 2.2 / 6.9 / 15.0         | 70 / 77 / 83 | 24.9 / 25.0 / 16.8            |
| 岬角货场，停机坪 / Railhead, apron            | 2.2                      | 62           | 25.0                          |
| 岬角货场，46.7 / 77.6 米 / Railhead, airborne | 8.7 / 12.2               | 51 / 53      | 25.1 / 25.1                   |

以上为本地运行中几个时点的诊断读数，不是整局平均或最低帧率。高空同时可见三座岛，帧率低于地面。`npm test` 的 88 项自动测试全部通过，包含全域通行、车队、驾驶和视角输入。

These are local diagnostic samples, not match averages or minimums. The aerial view across all three islands was slower than ground play. All 88 tests passed, including theatre traversal, convoys, handling and look input.

## v0.3.0 · 雨后港区 / After the squall

版本 `20261213-r4`。本节是 Windows 上独立 Chrome 160.0.8195.19（无头模式）的自动化键鼠交互及画面、声音检查。v0.2 的玩家实机反馈单列在后面。

Build `20261213-r4`. This section describes automated input in standalone Chrome 160.0.8195.19 (headless) on Windows, with visual and audio checks. The player's physical mouse test of v0.2 is recorded separately below.

### 据点战与帧时间 / Conquest and frame times

- 从本地 HTTP 服务载入，高画质、1920 × 1080、原始鼠标输入。GPU 为 NVIDIA GeForce RTX 5070 Ti Laptop GPU，Chrome 通过 ANGLE / Direct3D 11 使用硬件加速。该次从导航到“部署出击”可用为 9.76 秒。
- Served locally over HTTP, High at 1920 × 1080 with raw mouse input. Chrome used hardware acceleration on an NVIDIA GeForce RTX 5070 Ti Laptop GPU via ANGLE / Direct3D 11. Navigation to an enabled Deploy button took 9.76 s in this run.
- 老兵难度据点战运行 246.1 秒，3 次阵亡后均能重新部署，联军增援耗尽（0 比 162）后进入败局结算。记录保存为 1 场，点击“再次出击”后对局时间和战绩重新开始，暂停可返回主菜单。该流程没有页面或控制台错误。
- Veteran conquest ran for 246.1 s. Redeployed after each of three deaths. The match ended in defeat at 0–162 tickets. One match was saved; Play Again reset the timer and stats. Pausing allowed a return to the menu. No page or console errors occurred on this path.
- 开局约第 2.1 秒开始，记录冲刺、投掷、瞄准与交火的 12.43 秒。1,492 个显示帧间隔，平均 120.0 帧/秒，第 95 百分位 8.4 毫秒，最长 8.6 毫秒。这一小段不含载入、首次打开音频设备和菜单切换。
- Starting about 2.1 s into the match, a 12.43 s sprint, throw, aim and combat sample contained 1,492 animation frame intervals. Mean 120.0 fps, 95th percentile 8.4 ms, maximum 8.6 ms. This sample excludes loading, first audio device activation and menu transitions.
- 另一次记录中，首次部署时有约 106 毫秒的长帧。进入对局后，首次瞄准和向海岸快速转身未再触发长帧或增加着色器程序。不同设备、浏览器和网络的表现会有差异。
- A separate trace recorded a roughly 106 ms long frame on initial deployment. Once in play, the first aim and fast turn toward the sea produced no further long frames or new shader programs. Device, browser and network conditions vary.

### 操作与交互 / Input and interaction

- 原始锁定模式，9 段快速往返、29 个输入事件。横纵位移和均归零；各段相对预期角度的最大误差小于 `1e-12` 弧度。另在当前测试页禁用指针锁定，验证手动切换窗口操作、右键拖动和 Q 瞄准。
- In raw capture mode, nine rapid sweeps delivered 29 events with zero net displacement on both axes. Maximum angular error at the checkpoints was below `1e-12` radians. With pointer capture disabled on the test page, manually selecting windowed controls, RMB drag and Q aiming worked.
- 骤雨和均衡档设置在刷新后保留。1600 × 900 窗口、像素比 1.25 下，三档绘图缓冲区分别为高 2000 × 1125、均衡 1600 × 900、性能优先 1365 × 768。暂停时对局时间不变，音频挂起；继续后音频恢复。
- Squall and Balanced persisted through a reload. With a 1600 × 900 viewport at device scale 1.25, the drawing buffers measured 2000 × 1125 on High, 1600 × 900 on Balanced and 1365 × 768 on Performance. Pausing stopped match time and suspended audio. Resuming restored audio.
- 部署页拖动、滚轮与复位；五件装备检视、瞄准中断检视、H 隐藏界面与 M 地图。靶场换弹中途切换装备，切回后余量保留，完整换弹只扣除实际补入的数量。
- Exercised portrait rotation, zoom and reset; inspected all five loadouts, interrupted inspection by aiming and tested H and M. Switching in the middle of a range reload preserved the partial magazine. Completing it deducted only the rounds transferred.
- 检查侦察车出入、独立转向、F 跟随、V 切换外视角、右键临时回到车载视角、制动与倒车。靠近电线杆时，跟随镜头距离从 7.87 米缩至 2.24 米，转离后回到 7.86 米。复测出车路线时，AI 避开行驶中的车辆。
- Exercised boarding, dismounting, independent steering, F alignment, V chase view, temporary RMB on-board view, braking and reverse. Near a utility pole the camera arm retracted from 7.87 m to 2.24 m, then returned to 7.86 m when clear. AI stepped out of the driving line on the revised route.
- 木箱从 32 组减为 31 组，破碎处可以穿过，重开恢复。东侧停机坪落伞后按 E，补给箱消失，手雷补至 3 枚；重开清空空投，初始手雷恢复为 2 枚。
- A broken crate stack changed the count from 32 to 31 and opened a passage. Restart restored it. Pressing E after the eastern drop landed removed the crate and brought grenades to three. Restart cleared the drop and restored the initial two.
- 目视检查角色与护目镜、第一人称身体和投影、鞋印与车辙、两种天气、室内外与海岸。回听游戏的立体声音轨，检查脚步、旋翼、雨声、引擎、交火和补给提示。[35 秒实机剪辑](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4)以 1080p、30 帧/秒导出，与上述实时性能采样分开录制。
- Inspected the portrait and visor, visible body and shadow, prints, tyre tracks, both weather presets, interiors and coast. Reviewed the stereo game mix for footsteps, rotors, rain, engine, combat and supply cues. The [35-second gameplay reel](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.3.0/Archipelago-Frontline-v0.3.0.mp4) is a separate capture exported at 1080p, 30 fps.

### 工程检查 / Engineering checks

- `npm test`：37 项通过，包括车身转向碰撞、前进与倒车让行、有半径的扫掠、可变障碍物寻路和鼠标输入。`npm run check` 检查运行模块、版本、页面引用和 50 项三维场景资源。
- `npm test`: 37 checks passed, including oriented collision, yielding to forward and reversing vehicles, swept radius, dynamic navigation and mouse input. `npm run check` validates modules, revisions, page references and 50 scene assets.
- 本地启动器通过 Python 编译检查，首页、模块、样式、全景和模型并发请求均成功并返回缓存重验证指令。离线工具已导出 12 件原创模型和菜单剪影。
- The local launcher passed Python compilation. Concurrent requests for the page, module, stylesheet, panorama and models succeeded with revalidation headers. The offline tools exported all 12 original models and the loadout silhouettes.

## v0.2.0 · 历史记录 / Previous validation

验收版本：`20261028-r3`。以下记录区分自动化规则检查、实际浏览器交互和玩家实机反馈。

Accepted build: `20261028-r3`. The evidence below distinguishes automated rule checks, browser interaction and physical player feedback.

### 规则与工程检查 / Rules and source checks

- `npm test`：29 项通过，覆盖高速防穿透、滑动碰撞、门楣高度、最近遮挡、视线、弹药守恒、伤害衰减、据点中立化与争夺、A\*、快速甩鼠与高频事件累积。
- `npm test`: 29 passed, covering movement tunnelling/sliding, lintel clearance, nearest occlusion, sight, ammo conservation, damage falloff, capture neutralization/contests, A\*, fast turns and high-rate mouse accumulation.
- `npm run check`：模块与资源可解析，DOM 标识无重复，运行资源和模块修订号一致。
- `npm run check`: resolvable modules/assets, unique DOM IDs and matching runtime release revisions.
- `python -m py_compile scripts/start_server.py`：通过。
- Python launcher compilation check: passed.

### 浏览器实际流程 / Exercised browser paths

- 靶场中五种武器均可切换和射击；自动步枪按住连射，霰弹枪与精确射手步枪按住只射击一次。
- All five weapons switched/fired in range. Automatic rifle held-fire repeats; shotgun and marksman rifle held-fire produce one shot per press.
- AR-4 射击后为 `21 / 180`；中途切枪取消换弹，随后完成换弹为 `30 / 171`，其余武器弹药独立保留。
- AR-4 changed to `21 / 180` after firing. Switching cancelled a reload; a completed reload produced `30 / 171`, retaining other weapon inventories independently.
- 四倍镜、爆头和靶标倒下/恢复、近战、手雷消耗/爆炸、冲刺体力、跳跃落地、墙体阻挡均已交互检查。
- Exercised optic, headshots, target knockdown/reset, melee, grenade consumption/explosion, sprint stamina, jump/landing and wall blocking.
- 侦察车登车、行驶、制动与机枪过热/冷却已检查。
- Exercised scout entry, driving, braking and turret overheating/cooling.
- 玩家完成一次据点占领，得到 `+250`；友方据点重部署恢复生命与弹药。
- A player capture awarded `+250`; redeploying at a friendly point restored health/ammunition.
- 暂停期间对局时间保持 `295.3 s`，音频挂起；恢复后继续模拟。
- Match time stayed at `295.3 s` and audio suspended while paused, then resumed.
- 自然运行至增援耗尽，出现败局结算、正确的零增援和本机最佳成绩记录；设置刷新后保留。
- A naturally completed match reached ticket exhaustion, defeat results, a correct zero-ticket HUD and saved personal record; settings survived reload.
- Web Audio 实测产生非零输出，枪声峰值约 `0.38`；实际检查路径未出现项目控制台错误。
- Web Audio produced non-zero output, with observed gunfire peaks around `0.38`; exercised paths produced no project console errors.

### 甩鼠问题的实机闭环 / Physical mouse issue resolution

玩家报告快速大幅转身时视角跳动或反弹。先前独立浏览器仍加载旧页面，缺少新增的原始输入设置。之后给入口、样式和所有运行模块加入一致修订号，并在界面标明实际构建版本。

The player reported angle jumps/reversals during fast large turns. Their standalone browser was still loading an older page without the raw-input setting. Entry, styles and runtime modules were subsequently revisioned consistently, with the actual build shown in the UI.

`r3` 使用逐帧完整位移累积、原始锁定输入、窗口坐标差和锁定切换清理，并移除了鼠标横移附加镜头侧倾。独立 Chrome 会话确认处于 `raw` 输入，观察到约 `120 FPS`、帧时间第 95 百分位约 `8.5 ms`。玩家再次大角度甩鼠后明确回复“不会了”。这些帧率数值来自该次会话，不是跨设备性能基准。

`r3` uses complete per-frame displacement accumulation, raw pointer capture, windowed coordinate differences and transition resets, without turn-induced camera roll. A standalone Chrome session confirmed `raw` mode at approximately `120 FPS` and an `8.5 ms` 95th-percentile frame interval. The player explicitly confirmed that large turns no longer jumped. These timings describe that session, not a cross-device benchmark.

### 支持范围 / Supported scope

桌面键鼠单人游戏；内嵌浏览器无法锁鼠时使用明确选择的窗口操作。手机触控、联网多人、飞行载具和通用刚体物理不在此版本范围内。

Desktop mouse/keyboard single-player game, with explicitly selected windowed controls when an embedded browser cannot capture the pointer. Mobile touch, online multiplayer, aircraft and general rigid-body physics are outside this build.

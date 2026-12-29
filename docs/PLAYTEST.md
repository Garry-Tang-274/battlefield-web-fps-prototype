# 验证记录 / Playtest record

## v0.11.0 · 信标接力 / Cut & Run

`20261229-r4` · Windows · Chrome（窗口操作 / windowed controls）· 878 项测试、112 项资源检查、入口与启动器检查通过。 / 878 tests, 112 asset checks, entry and launcher checks passed.

- **交棒。** [钟楼街 16 对 16](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r4&sortie=relay) 实机中，冲刺抢标、转身，约 17 点生命时按 E 交给 ALPHA-02。玩家倒下后队友送达，比分 1:0，玩家获得 120 分。另用受控站位检查接棒、截击、打断、两翼投送、增援和回放。未启用系统锁鼠。
- **Running pass.** In [Bellmarket](../assets/screenshots/running-pass.jpg), a sprint, turn and tap of E handed the case to ALPHA-02 at about 17 HP. The player went down before the teammate delivered: 1:0 and 120 points. Separate scripted positions checked taking the case, cutoff, interruption, both wing drops, deployment and replay. Native pointer capture stayed off.
- **岬角货场。** 北侧货柜原先距接收圈中心仅 0.5 米。移开两处货柜后，三种规模下两个半径 5 米的接收圈均无遮挡，中路和两翼都有路通向双方接收区。
- **Railhead.** A freight container came within 0.5 m of the north receiver centre. After moving two containers, both 5 m rings are clear in all three sizes, with paths from midfield and each wing to both receivers.

### 岬角货场同开局对照 / Paired starts on Railhead

标准难度，以 AI 代替玩家。每种规模两套布局各跑相同的 24 个种子，每秒模拟 120 步，更新 60 次寻路预算。表中是蓝方胜局及双方累计送达数。6 对 6 的差距明显收窄，16 对 16 在这批开局里仍偏红方。样本用于选布局，不代表玩家胜率。

Bots replaced the player on Regular. Both layouts used the same 24 seeds per size, with 120 simulation ticks and 60 path budget updates per second. The gap narrowed in 6v6; red still led in the 16v16 sample. These trials informed the layout choice, not a human win-rate estimate.

| 规模 / Size | 原布局蓝胜 / Blue wins before | 新布局蓝胜 / After | 送达 蓝:红 / Deliveries before | 送达 蓝:红 / After |
| --- | ---: | ---: | ---: | ---: |
| 6v6 | 3/24 | 11/24 | 32:69 | 49:52 |
| 16v16 | 7/24 | 8/24 | 39:62 | 44:59 |

## v0.10.0 · 最后 18 秒 / Last Light

`20261229-r3` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11 · 854 项自动测试、110 项资源检查、入口与启动器检查通过。 / 854 tests, 110 asset checks, entry checks and the Python launcher syntax check passed.

[守方抢修 / Restore C](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r3&sortie=lastlight) · [攻方拦截 / Intercept](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r3&sortie=lastlight&role=attack) · [受击回看 / Hit review](../assets/screenshots/hit-review.jpg)

### 实战与回看 / Play and replay

- **断舰湾，窗口操作。** 用键鼠输入冲刺、按 Y 投烟、在 C 按住 E，6.68 秒完成抢修，结算显示还剩 11.32 秒。暂停时终端倒计时冻结。K 可重试，换边后战绩分开，切回全程从 A 开始，切到 32 对 32 后为 63 名 AI 与 A/B/C 三点。另一局用一枪在第 4.24 秒打断 5% 的抢修，未击杀操作员；守方在第 14.29 秒重新修好。 / **Shipbreak, windowed controls.** Keyboard and mouse inputs sprinted, threw smoke with Y and held E at C. The repair finished in 6.68 s with 11.32 s left. Pause froze the clock. Checked K to retry, separate records after switching sides, Full at A and 32v32 with 63 bots and A/B/C open. In another run a single hit at 4.24 s stopped a 5% repair without killing the technician. Defenders recovered at 14.29 s.
- **受击回看。** 实战中一局连续八次受击，扣血合计 100。另一局最后 6 秒内先遭枪击，西南 6 米处爆炸使生命从 39 降到 6，最后一枪来自东北 9 米处。另在 32 对 32 钟楼街用受控伤害检查：西侧两击 17 + 12，东北两击 20 + 51。穿透、头部命中、再部署后坠落无方向、半速回放和 Esc 返回均符合预期。检查 835 × 481 至 1440 × 900 四种窗口。未启用系统锁鼠。 / **Hit review.** One live exchange showed eight hits totalling 100 HP. In another, a blast 6 m southwest took health from 39 to 6 before a final shot from 9 m northeast. Separate scripted damage on 32v32 Bellmarket tested two hits from the west (17 + 12) and two from the northeast (20 + 51), penetration, a headshot and a directionless fall after redeployment. Checked half-speed playback, Esc to return and four viewports from 835 × 481 to 1440 × 900. Native pointer capture stayed off.
- **增援估时。** 终局首发检查五图、两方各 16 个种子，160 次均有固定起点和可达路线。另在五图 × 推进及断电 × 攻守 × 三段防线 × 两路 × 三种机动系数（0.88、1、1.12）下，按实际移动逻辑跑完 360 条路线。与估时的绝对差中位数 0.008 秒，95% 在 0.033 秒以内，最大 0.050 秒。这是满体力、没有其他单位、自动沿路转向的基线。实战中，钟楼街进攻第 12 秒在南市倒地，切选主路、侧路并确认，第 17.9 秒从西南侧返回。 / **Return timing.** Sixteen seeds per map and side gave 160 repeatable Last Light starts with valid routes. The movement system ran 360 routes: five maps, two close pushes, both sides, three lines, two posts and three mobility factors. Absolute error was 0.008 s at the median, within 0.033 s for 95%, and at most 0.050 s. This baseline uses full stamina, automatic steering and no other units. In a live Bellmarket attack the player went down in South Market at 12 s, switched between both posts and returned from the southwest at 17.9 s.
- **载入与切换。** 检查九张精选简报、五图、攻方链接和预览缺失时的降级。独立手册的十三个开局支持键盘切换与触屏滑动。钟楼街实测小队破门并进入店内，随后切换八种团队玩法。 / **Launch and switching.** Checked nine Featured Ops, five map briefs, the attack link and missing previews. Tested keyboard and touch navigation across the guide’s thirteen starts. Breached and entered a Bellmarket shop with the squad and switched through all eight team modes.

### 终局的攻守机会 / Last Light balance

浏览器运行实际对局逻辑，标准难度，每秒 120 个模拟步、60 次寻路预算更新。测试中用第六名 AI 代替玩家。每图取 50 个新种子，每个种子各由蓝、红进攻一次。500 局攻方胜 247 局，守方胜 253 局。共记录 992 次抢修尝试，5 次部署不足 3 秒倒地。下表为 AI 对局结果，不是玩家胜率。

Browser runs used the game simulation on Regular, 120 ticks and 60 pathfinding budget updates per second. A sixth bot replaced the player in the test. For each of 50 fresh seeds per map, blue and red each attacked once. Attackers won 247 rounds and defenders 253. The sample includes 992 repair attempts and five downs within 3 s of deployment. These are AI outcomes, not human win rates.

| 每图 100 局 / 100 per map | 蓝攻胜 / Blue attack wins | 红攻胜 / Red attack wins | 攻胜合计 / Attack wins | 均时 / Mean (s) |
| --- | ---: | ---: | ---: | ---: |
| 潮线港 / Breakwater | 26 | 17 | 43 | 15.48 |
| 钟楼街 / Bellmarket | 29 | 18 | 47 | 14.17 |
| 断舰湾 / Shipbreak | 24 | 26 | 50 | 16.01 |
| 岬角货场 / Railhead | 25 | 26 | 51 | 15.18 |
| 潮门电站 / Floodgate | 27 | 29 | 56 | 14.78 |

**潮门电站单项对照。** 另取 120 个种子交换攻守，只改变终局防守队员的两个集结点，玩家位置不变。在各 240 局中，攻方胜局从 157 降到 119。只看进入终端 9 米内的守方部署，抵达用时中位数从 7.12 秒缩短到 6.37 秒。上表独立样本中潮门电站仍是进攻胜局最多的一图，钟楼街两种队色的差距最大。

**Floodgate in isolation.** A separate 120 seeds with both attacking colours changed only the two defensive squad posts. The player start stayed fixed. Attacker wins fell from 157 to 119 in 240 rounds per layout. Among defenders who reached the 9 m ring, median arrival fell from 7.12 to 6.37 s. In the separate table above, Floodgate still had the most attacking wins and Bellmarket had the largest gap between colours.

### 从 A 打到 C / Full Blackout

以解压后的 v0.9.1 为基线，每图另取 36 个种子，各交换攻守一次。下表为 6 对 6 整局中依次突破 A、B、C 的局数。两版使用同一组开局，局面分岔后随机数消耗可能不同。

The baseline used the extracted v0.9.1 package. Each map had 36 new seeds, with each colour attacking once per seed. Columns count 6v6 rounds that cleared each sector. Paired starts were identical, but random draws can diverge during play.

| 每版每图 72 局 / 72 per build and map | v0.9.1 · A / B / C | v0.10.0 · A / B / C | 全局均时 / Mean (s) |
| --- | ---: | ---: | ---: |
| 岬角货场 / Railhead | 57 / 50 / 21 | 57 / 47 / 35 | 245.26 → 213.55 |
| 断舰湾 / Shipbreak | 55 / 46 / 43 | 55 / 46 / 41 | 210.64 → 213.02 |

**岬角货场**让一路增援从车厢另一侧接近西侧龙门架。进入 C 线的对局中，攻方平均阵亡从 38.7 降至 23.3 次。**断舰湾**调整 C 柜周围的操作位置后，守方完成的修复从 55 次增到 87 次，但进入 C 线的 46 局仍有 41 局以断电结束。攻胜变化仅两局，不能据此判定整局偏攻的问题已经解决。

**Railhead** now sends one file around the far side of the wagons. In rounds reaching C, attacking deaths on that line averaged 23.3, down from 38.7. **Shipbreak** defenders completed 87 repairs at the adjusted C panel, up from 55. Attackers still won 41 of 46 rounds reaching C. A difference of two wins is not enough to conclude that the full round has lost its attacking bias.

## v0.9.1 · 断电突围 / Blackout Relief

`20261229-r2` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11 · 832 项自动测试、96 项资源检查及入口检查通过。 / 832 tests, 96 asset checks and entry-point checks passed.

[进攻 / Attack](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6) · [防守 / Defend](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6&role=defend) · [部署图 / Return map](../assets/screenshots/flank.jpg)

### 阵亡后选哪条路 / Choosing a way back

- **键鼠实战。** 窗口模式下从钟楼街的普通攻方开局出发，沿导航跑到南市，按住 E 完成入侵。第 16.4 秒倒地，按 2 选侧路、1 切回主路，再点击侧路并按空格。第 22.1 秒已在西南侧重新出发，保留 AR-4。另一局在 A 点受击中断，倒地标记与终端字母分开显示。未启用系统锁鼠。 / **Keyboard and mouse.** From a normal Bellmarket attack, followed navigation to South Market and held E to hack. Down at 16.4 s, selected Flank with 2, Main with 1, then clicked Flank and pressed Space. Back on the southwest approach at 22.1 s with the AR-4. A second run was interrupted at A, with the casualty marker and terminal letter drawn separately. Windowed controls, no native pointer capture.
- **选路。** 对五张图、两种近距推进、三段战线、攻守两侧分别检查主路和侧路。每项取 64 个阵亡序号。在无人员干扰的地图上，7,680 次预览和实际选点一致。另测 3,840 次侧路选点，均有至少 4 米直行空间，路径终点在操作或占领范围内。实际确认还要检查人员、视线和车辆，落点可能变动。受控场景覆盖敌军封锁、换线失效、900 × 490 与 835 × 481 窗口、切回全域选路及交锋自动重生。 / **Routes.** Five maps × two close rules × three sectors × two sides × two approaches × 64 death counts. All 7,680 previews agreed with the selected cells on unoccupied maps. A separate 3,840 flank samples had 4 m of forward clearance and routes ending in reach. Live occupancy, sightlines and vehicles may change the return. Controlled checks covered blocked or expired posts, two short viewports, full-map lane selection and automatic Skirmish posts.
- **交接。** 在潮线港 C、潮门电站 B 的受控站位，实测松开 E 取消、蹲姿入侵、站姿修复。守在队友身边按住 E 不清空队友进度；队友倒下后从零接手。若只剩原操作员能赶上，战场和暂停页都提示掩护。 / **Handover.** At controlled positions on Breakwater C and Floodgate B, tested release to cancel, crouched hacks and standing repairs. Holding E left the ally’s progress intact. The player started from zero after the ally fell. The HUD and pause report called for cover when only the original technician could finish.
- **载入。** 核对八个精选行动和五张地图的简报。模拟一次必需模块和一次模型请求返回 503 后，原开局仍能进入。持续失败时自动重载一次后转为手动重试。预览图片或预览脚本缺失不会挡住菜单，模型 404 不会反复请求。 / **Loading.** Checked eight Featured Ops and five map briefings. A single 503 on a required module and another on a model recovered to the selected start. Repeated module failure stopped at manual retry after one reload. Missing preview art or script did not block the menu. A missing model (404) did not retry automatically.

### 攻守整局对照 / Paired matches

以解压后的 v0.9.0 为基线，另取未参与调试的起始种子。每种组合 20 个种子、每个种子交换攻守，两个版本各 280 局。运行浏览器内的实际对局逻辑，标准难度，每秒模拟 120 步，按每秒 60 帧分配寻路预算。只在测试中用第六名 AI 替代玩家。配对开局相同，局面分岔后随机数消耗可能不同。下表是逐线突破的局数，过 C 即攻方胜利。

The baseline ran from the extracted v0.9.0 package. Each setup used 20 fresh seeds and swapped team colours on attack for each seed, giving 280 rounds per version. Browser runs used Regular difficulty, 120 ticks and 60 pathfinding budgets per second. The test harness replaced the player with a sixth bot. Each pair began alike but random draws could diverge later. Each column counts rounds that cleared A, B and C. Clearing C wins the attack.

| 6 对 6 · 每行 40 局 / 40 each | v0.9.0 · A / B / C | v0.9.1 · A / B / C | 新版攻胜：蓝 / 红 · Attack wins by colour |
| --- | ---: | ---: | ---: |
| 潮线港断电 / Breakwater Blackout | 31 / 30 / 0 | 27 / 24 / 22 | 11 / 11 |
| 钟楼街断电 / Bellmarket Blackout | 25 / 15 / 15 | 31 / 17 / 17 | 7 / 10 |
| 潮门电站断电 / Floodgate Blackout | 25 / 15 / 15 | 27 / 26 / 25 | 15 / 10 |
| 岬角货场断电 / Railhead Blackout | 34 / 27 / 8 | 33 / 28 / 17 | 9 / 8 |
| 断舰湾断电 / Shipbreak Blackout | 40 / 38 / 36 | 32 / 28 / 28 | 15 / 13 |
| 岬角货场推进 / Railhead Breakthrough | 37 / 24 / 11 | 35 / 23 / 21 | 12 / 9 |
| 断舰湾推进 / Shipbreak Breakthrough | 40 / 32 / 31 | 34 / 28 / 24 | 10 / 14 |

**潮线港的瓶颈在 C 柜，不是火力。** 旧版到达 C 线的 30 局里，攻方没有一次开始操作。机库终端从 (37, −34) 移到 (33.4, −34)；新版 24 局进入 C 线，完成 68 次入侵，其中 46 次被修复，22 次断电。五图共检查 60 个终端，柜体周围 960 个站位在站姿和蹲姿下均有交互视线。从距柜体约 17 米的方向采样，957 个有效起点均能导航到操作范围，另外 3 个方向附近没有可用起点。

**Breakwater C was obstructed.** In 30 baseline rounds that reached C, attackers never started a hack. The hangar terminal moved from (37, −34) to (33.4, −34). In the 24 new rounds reaching C, 68 hacks led to 46 repairs and 22 cuts. Across all 60 terminals, 960 near positions had both standing and crouched sightlines. All 957 valid starts sampled around the 17 m ring reached interaction range. Three directions had no nearby start.

**两版比较。** 五图断电攻方从 74/200 胜变为 109/200；两图普通推进从 42/80 变为 45/80。断舰湾断电从 36/40 降到 28/40，仍偏进攻；钟楼街和岬角货场断电各 17/40。全部 280 局平均时长 222.8 → 207.6 秒，部署后不足 3 秒倒地的记录为 3 → 2 次。另在五图各跑完争夺、交锋、夺运、回收、护送和舰队决战各一局。小样本用于发现卡点，不预测真人胜率。

**Across maps.** Blackout attacks won 74/200 before and 109/200 after. Regular pushes went from 42/80 to 45/80. Shipbreak Blackout still favoured attackers at 28/40, down from 36/40. Bellmarket and Railhead Blackout each finished at 17/40. Mean duration across the 280 rounds fell from 222.8 to 207.6 s. Downs less than 3 s after deployment numbered 3 and 2. Thirty additional runs completed the six other team rules on each map. These samples diagnose bottlenecks, not human win rates.

### 编号为什么会影响交火 / First-contact delay

旧版用全局编号对 4 取余后乘 27 毫秒。近距两队岗位从零起算，编号却连续分配，换边会改变同岗位的反应时间。单项对照固定已调整的路线和同一批 140 场开局，蓝、红各进攻 70 次。旧延迟规则两边分别赢 44、24 局；仅把红队放在每步处理顺序的前面是 46、34 局；仅按队内槽位算延迟是 41、40 局。采用后一项，不改处理顺序。上表的独立样本中，蓝攻 79/140、红攻 75/140。

The old delay added 27 ms times global ID modulo four. Close roles start at zero on both teams, but IDs run across the roster. Swapping colour could change a matching role’s delay. On the same revised routes and 140 diagnostic starts, blue and red each attacked 70 times. Blue/red attack wins were 44/24 under the old delay, 46/34 when only processing red first and 41/40 when only indexing delay by team slot. The release uses team slots and keeps the original update order. In the separate table sample blue attacks won 79/140 and red 75/140.

## v0.9.0 · 钟楼巷战 / Breach & Clear

`20261229-r1` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11 · 812 项自动测试、92 项资源检查及入口检查通过。 / 812 tests, 92 asset checks and entry-point checks passed.

### 钟楼街怎么打 / Playing Bellmarket

[实机演示，含按键提示 / Gameplay with input display](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.9.0/Archipelago-Frontline-Bellmarket.mp4) · [小队破门 / High Noon](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=market) · [四靶竞速 / Time attack](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=entry)

- **小队突入。** 在 131 号店外按 T，屏幕显示 2/2 就位后，走近按 8 安装、退开、亮绿灯再按 8。封板未开时两人停在门外。破门约 1.3 秒后，两人都越过了门槛。整局测试继续到增援耗尽，经过救援、重部署、结算和回看，再开局时 12 块封板全部复原。 / **Squad entry.** At shop 131, T brought both soldiers to the door. After 2/2 reported ready, the player planted with 8, stepped back and pressed 8 on green. Both waited outside until the panel gave way and crossed within about 1.3 s. The match ran through revives, redeployment and ticket exhaustion. After review and restart all twelve seals were intact.
- **破门竞速。** 连跑两次，用时 9.24 和 9.59 秒。第二次首靶快 0.26 秒，冲线慢 0.35 秒。按 K 重试保留了最快整局的分段。暂停时计时不走；退出后普通靶场恢复原靶位，限时挑战不能用破门楔。 / **Time attack.** Two runs took 9.24 and 9.59 s. Run two was 0.26 s ahead at the first plate and 0.35 s behind at the finish. K retained the fastest complete splits. Pause froze the clock. Leaving restored the standard range positions and Time Trial disabled the Wedge.
- **其他回归。** 检查 8 种窗口大小、手册 12 个入口、键盘和滑动切换、两种分享链接，以及瞄准、射击、换弹、切枪和设置重载。雷幕最短扫射的 12 枚全部落地，暴雨的 4 枚与落点预览一致。安装声、就绪声、破门声和钟声均有输出，静音后无输出。使用窗口键鼠，未启用系统级锁鼠。 / **Regression.** Checks covered eight viewport sizes, twelve guide routes, keyboard and swipe controls, both link types, aim, fire, reload, weapon switching and settings persistence. All twelve rockets landed on the shortest Rainline sweep. Squall's four destinations matched its preview. Plant, ready, breach and bell sounds registered at the output and respected mute. These were windowed keyboard and mouse runs, without native pointer capture.

### 进攻路线与友军让路 / Routes and friendly obstruction

整局模拟运行浏览器内的对局逻辑，标准难度，模拟每秒 120 步，寻路预算按每秒 60 帧分配。近距用 AI 替换玩家，双方各六名 AI。对照组使用同一地图、编制、攻守和起始随机种子。局面分岔后后续随机序列可能不同。结果用于检查路线和节奏，不代表玩家胜率。

Browser simulations used the game’s round logic on Regular, 120 simulation ticks and 60 routing budgets per second. Close matches replaced the player with an AI for six active soldiers per side. Pairs shared map, rosters, sides and starting seed. Later random draws can diverge. These runs test routes and pacing, not human win rates.

| 场景 / Setup | 观察项 / Measure | 调整前 / Before | 调整后 / After |
| --- | --- | ---: | ---: |
| 钟楼街争夺 · 56 对 / Bellmarket Conquest, 56 pairs | 蓝方侧翼在 B 点 8 米内的存活采样占比 / Blue flanker alive within 8 m of B | 5.10% | 0.89% |
| 同上 / Same | 蓝方侧翼在室内的占比 / Blue flanker indoors | 5.17% | 16.35% |
| 同上 / Same | 蓝方胜局 / Blue wins | 38 | 32 |
| 四张旧图近距推进 · 112 对 / Four older maps, 112 Breakthrough pairs | 攻方连破三线 / Attack wins | 78 | 56 |
| 同上 / Same | 不足 100 秒结束 / Finished under 100 s | 9 | 2 |
| 同上 / Same | 时长中位数 / Median duration | 185.92 s | 225.00 s |
| 友军让路 · 684 组走位 / Ally movement, 684 paired paths | 13 米内友军挡住中心射线 / Friendly first contact within 13 m | 4.78% | 2.05% |

- **钟楼街。** 对比调整店门和路障前后的街区，每 0.25 秒记录两队固定侧翼队员的位置。前 24 局蓝方胜 18 → 13 局，另 32 局为 20 → 19 局。红方侧翼进店占比从 10.46% 增至 12.80%。新版共跑完 272 局近距对战，其中普通推进攻方胜 52/112；断电奇袭攻方仅胜 19/64，仍偏向守方。另以玩家不参战、保留原编制的方式，跑完 8 局 16 对 16 或 32 对 32 的全域任务。 / **Bellmarket.** Compared street plans before and after moving doorways and cover, sampling each designated flanker every 0.25 s while alive. Blue wins went from 18 to 13 in the first 24 pairs and 20 to 19 in another 32. Red’s time indoors rose from 10.46% to 12.80%. The new map completed 272 close rounds. Attackers won 52/112 regular pushes but only 19/64 Blackout rounds: defenders still had the edge there. Eight additional full-map rounds used the standard 16v16 or 32v32 rosters with the player out of play.
- **旧图。** 对照 `cd1818a`，每图各 28 对，对调攻守。合并版攻方在潮线港、潮门电站、岬角货场、断舰湾分别获胜 13、14、9、20 局。单独换用新守位和警戒朝向时，112 局的胜方与合并版一致。 / **Older maps.** Compared with `cd1818a` over 28 pairs per map, swapping sides. Integrated attacker wins were 13 on Breakwater, 14 on Floodgate, 9 on Railhead and 20 on Shipbreak. Changing post selection and patrol bearing alone gave the same winners in all 112 rounds.
- **让路。** 单独测试 12 处门洞、巷道等位置，固定走位，无敌人交战。536,760 次瞄准采样中，友军遮挡从 25,658 次降至 11,013 次。159 条路线改善、459 条持平、66 条变差。 / **Passing.** Controlled movement at twelve locations without enemy fire. Of 536,760 aim samples, friendlies blocked 25,658 before and 11,013 after. Obstruction fell on 159 paths, stayed level on 459 and rose on 66.

## v0.8.2 · 战场平衡 / Field Balance

`20261226-r3` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11 · 模拟步长 / Simulation step 1/120 s

775 项自动测试、89 项资源检查及入口检查通过。 / 775 tests, 89 asset checks and entry-point checks passed.

### 交锋与任务 / Team matches

**怎么比。** 以 v0.8.1 为基线。用相同地图、规模、阵营、难度和起始随机种子配对，让浏览器跑实际对局逻辑，寻路预算按每秒 60 帧分配。39 对整局保持玩家不操作，另补测信标等任务。为分离玩家缺席和地图偏差，在近距诊断中用第六名 AI 替代玩家，双方各六名 AI。对局分岔后，行动和后续随机数消耗也会分岔。下表是这些场景的结果，不是玩家胜率预测。

**Method.** Browser simulations paired the same map, size, side, difficulty and starting seed against v0.8.1, with a 60 FPS pathfinding budget. In 39 paired rounds the player remained idle. Extra objective runs included Signal Run. Separate close-map diagnostics replaced the player slot with an AI for six active bots per side. After play diverges, random draws can diverge too. These samples measure specific scenarios, not human win rates.

| 场景 / Setup | 观测 / Measure | 原规则 / Before | 本版 / After |
| --- | --- | ---: | ---: |
| 交锋 · 5 个地图规模组合 × 3 档难度 / Skirmish, 15 pairs | 平均绝对分差 ÷ 各局目标分 / Mean absolute gap as % of each score limit | 50.0% | 14.4% |
| 据点 · 4 图各 6 对等编制 / Conquest, 24 equal-roster pairs | 两队首次进入 B 点的时间差中位数 / Median absolute first-arrival gap | 27.29 s | 3.23 s |
| 同上 / Same | 终局绝对票差均值 / Mean absolute ticket gap | 101.90 | 58.63 |
| 同上 / Same | 蓝方获胜局数 / Blue wins | 3/24 | 13/24 |
| 护送 · 16 对等编制 / Escort, 16 equal-roster pairs | 局长中位数 / Median duration | 118 s | 159 s |
| 护送 · 8 对玩家闲置 / Escort, 8 idle-player pairs | 不足 60 秒结束 / Finished under 60 s | 4/8 | 0/8 |

交锋的 15 对均达到目标分。新兵、标准和老兵的平均分差占比分别由 66.4%、20.4%、63.3% 变为 9.5%、15.6%、17.9%。护送中，玩家不动时蓝方少一名有效队员，8 对里新旧规则都是红方全胜。

All 15 Skirmish pairs reached the score limit. The mean relative gaps for Recruit, Regular and Veteran changed from 66.4%, 20.4% and 63.3% to 9.5%, 15.6% and 17.9%. With one idle player, red won all eight close Escort rounds in both versions.

### 单项对照 / Isolated comparisons

- **舰队决战。** 在其他改动相同的条件下，只切换单箱掩护。四张图各 12 对等编制，双方都没命中的局数从 5 降到 0，双方都命中的局数从 13 增到 19。前 16 对和后续 32 对中，零命中局分别从 3 和 2 降至 0。天线耐久、架设和发射时间未变。 / **Broadside.** Toggling just the single-link smoke response in 48 equal-roster pairs reduced scoreless rounds from 5 to 0 and raised rounds with hits by both sides from 13 to 19. Scoreless rounds fell from 3 to 0 in the first 16 pairs and 2 to 0 in 32 additional pairs. Mast HP and both timers stayed fixed.
- **近距推进。** 固定本版加时，单独对比守军回防和双向推回规则。四图、两队各六名 AI、对调攻守，共 48 对。攻方连破三线从 43 局变为 35 局，不到 100 秒结束的从 11 局变为 2 局。再换 24 组起始种子，新版攻方赢了 16 局，仍然占优。 / **Close Breakthrough.** Holding the new overtime constant, we compared guard response and reversible capture across four maps, swapping attackers with six bots per side. In 48 pairs, attackers took all three sectors in 35 rounds instead of 43; finishes under 100 s fell from 11 to 2. Attackers still had the edge, winning 16 of 24 additional rounds with fresh seeds.
- **信标夺运。** 在 v0.8.1 上只改持标与追击速度。16 对全域对局中，持标者回到本方半场 13 米后每半秒取样，24 米内有敌方步兵的比例从 160/997 增至 345/1381。后段掉标从 16/83 次持有变为 15/82，未显示掉标率提高。 / **Signal Run.** Isolating the pace change on v0.8.1 in 16 full-map pairs, samples with an enemy within 24 m rose from 160/997 to 345/1381. Samples were taken every 0.5 s beyond 13 m on the home side. Late drops went from 16/83 to 15/82 possessions: closer pursuit, no observed increase in drop rate.

### 步兵与装甲 / Weapons and armour

每格用 1,024 组配对散布，瞄准站立不动的 100 生命步兵胸口，按 120 Hz 计算后坐、飞行和实际命中，不手动压枪。腰射用横移速度计算散布，射线中心不随走位偏移。结果是限时内击倒的次数。

Each cell uses 1,024 paired spread samples against a stationary upright 100 HP target. Centre chest aim, no manual recoil correction. Recoil, flight and hit volumes run at 120 Hz. Hip-fire spread uses strafe speed without translating the shooter. Counts are eliminations within the specified window.

| 武器与条件 / Weapon and condition | v0.8.1 | v0.8.2 |
| --- | ---: | ---: |
| AR-4 · 15 m 腰射 / Hip · 350 ms | 894 | 706 |
| VX-9 · 15 m 腰射 / Hip · 350 ms | 347 | 847 |
| AR-4 · 45 m 开镜 / Aimed · 450 ms | 1,023 | 1,023 |
| VX-9 · 45 m 开镜 / Aimed · 450 ms | 442 | 549 |
| M12 稳固 · 6 m 腰射首发 / Anchor · Hip, first shell | 876 | 1,024 |
| M12 稳固 · 15 m 开镜首发 / Anchor · Aimed, first shell | 916 | 429 |

- **载具。** 60 米、无遮挡、满血岩鲸静止，不反击、不维修、不放烟。另一辆岩鲸正面高爆弹由 3 发变为 4 发；穿甲弹仍为正面 3 发、侧后 2 发。赤鸢驾驶员与 AI 炮手合击耗时从 2.07 增至 4.63 秒，暴雨链炮从 5.23 增至 9.25 秒。 / **Vehicles.** Against a stationary full-health Orca at 60 m with no return fire, repair, smoke or cover, another Orca needed four frontal HE hits instead of three. AP still took three from the front or two from the side or rear. Kite pilot plus AI gunner went from 2.07 to 4.63 s; Squall chain gun from 5.23 to 9.25 s.
- **雷幕。** 无遮挡、相同朝向，扫射中心横纵各偏移 −3、−1.5、0、1.5、3 米。用额外耐久记录整轮理论伤害。最短扫射从 6 米变为 22 米后，25 个位置中达到岩鲸 680 耐久的从 25 个降为 0 个，正中从 1,387 降到 528。 / **Rainline.** A clear, fixed-aspect hull with excess HP recorded uncapped salvo damage. Across a 5 × 5 grid of aim offsets from −3 to +3 m in 1.5 m steps, the shortest sweep reached 680 HP at 25/25 positions before and 0/25 after. Centred damage went from 1,387 to 528.

### 浏览器操作 / Browser checks

窗口键鼠验证了 800×600 至 1440×900 的部署页、五把枪的参数、瞄准射击、换弹、碰撞、暂停恢复和设置重载。60 秒限时挑战命中移动靶，正常结算并重新开始。32 对 32 舰队决战有 63 名 AI 士兵和 24 辆载具。雷幕演练完成 3/3，最短扫射的 12 个预览点在下令后保持不变，12 枚均落地。暴雨炮车的四枚弹道目标逐一对应预览点，退出后恢复链炮和驾驶。

Windowed controls covered deployment from 800×600 to 1440×900, five weapon readouts, aiming, firing, reloading, collision, pause/resume and settings persistence. A 60 s Time Trial registered a moving hit, ended and restarted. A 32v32 Broadside deployed 63 AI soldiers and 24 vehicles. The Rainline drill cleared 3/3. A separate minimum sweep retained its 12 marks through release and all 12 impacts. Squall’s four destinations matched its preview; the chain gun and driving worked on exit.

另在受控场景中用 E 验证绿箱受击后只补弹、冷却与治疗，救援中断不还票，成功原地救援返还一票，普通重部署不返还。还核对了维修站与补给机的裂甲余量，耗尽后仍补普通枪弹。未启用系统级鼠标锁定。

Staged encounters checked ammo-only crate use under fire, cooldown and healing, and one ticket returned on a completed revive but none for interrupted aid or a fresh spawn. The station and supply flight counted down remaining Rift rounds without cutting off standard ammo. Native pointer capture was off.

## v0.8.1 · 俯瞰齐射 / Overhead salvos

`20261226-r2` · Windows · Chrome · ANGLE / Direct3D 11

- **[33 秒实机 / Gameplay with input display](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.8.1/Archipelago-Frontline-Overhead.mp4)**。前 18.5 秒是 32 对 32 舰队决战。徒步按 7，点右键，按 A 和 Shift + W，放大到 4×。在 236 米处按下左键，12 枚全部落地，6 枚有效，摧毁敌方暴雨，结算 385 点伤害、320 分。后半段是暴雨靶场：右键俯瞰，移动落区，R 切横列，左键连发四枚。两段均未开地图。
- **Recording.** The first 18.5 seconds show Broadside with 63 bots. The player deploys Rainline, right-clicks, uses A and Shift + W, then zooms to 4×. At 236 m all twelve rockets land. Six deal damage, destroying an enemy Squall for 385 HP and 320 points. The second take shows Squall in Free Range switching to a four-rocket line. Neither take uses a map.
- **落点与操作。** 在断舰湾靶场用 WASD 移动全部 12 个落点，变焦及移动鼠标不改变落点，演练完成 3/3。暴雨的四个飞行目标与预览坐标逐一相等。验证了暂停、回看、重新开镜、退出后链炮与驾驶、首发前取消、装填中禁止重复发射。预先设置的地图标记不影响右键瞄准。
- **Controls.** Moved all twelve marks with WASD and cleared the drill 3/3. Mouse movement and zoom preserved the marks. Squall’s four rocket destinations matched the preview individually. Checked pause, refocus, re-entry, the chain gun and driving after exit, cancellation before launch and rejection during reload. A pre-existing map pin did not affect the sight.
- **受击与输入。** 靶场分别在下令前后施加 7 点测试伤害，均中断遥控。下令前没有冷却，下令后所有 12 枚照常升空。Chrome 实机采用窗口操作；另用模拟锁鼠状态检查右键按住与点按、Q / E 和切回步枪。未测试系统级原始鼠标输入。
- **Interruption and input.** A staged 7 HP hit interrupted the feed. Before release it cost no charge; after release all twelve rockets still launched. Chrome gameplay used windowed controls. A simulated pointer-capture state checked hold and tap, Q / E and returning to rifle aim. OS-level raw input was not exercised.

746 项自动测试、89 项资源检查及入口检查通过。 / 746 tests, 89 asset checks and entry-point checks passed.

## v0.8.0 · 铁潮行动 / Iron Tide

`20261226-r1` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11

本地候选版通过 740 项自动测试、89 项资源检查以及源码与入口检查。浏览器用自动化键鼠走窗口操作路径，未重测原生锁鼠。以下区分直接游玩、预设情境和加速模拟。

The local candidate passed 740 tests, checks on 89 assets, and source and entry-point checks. Browser runs used automated keyboard and mouse input in windowed mode, without native pointer capture. Gameplay runs, staged encounters and accelerated simulations are distinguished below.

### 连续覆盖 / Rocket salvos

- **32 对 32 实机。** [18 秒连续画面](https://github.com/Garry-Tang-274/battlefield-web-fps-prototype/releases/download/v0.8.0/Archipelago-Frontline-RL12.mp4)中，玩家卧倒架设雷幕，点小地图转场，放大到 4×，在约 226 米外划出 21.4 米的覆盖线。12 枚全部落地，4 枚造成伤害，扣除敌方暴雨炮车 385 点耐久。摧毁车辆得 320 分，整轮计一次出手、一次命中。
- **32v32 gameplay.** In the uncut clip, the player goes prone, deploys Rainline, clicks the inset map and draws a 21.4 m strip at 4× zoom, about 226 m out. Of twelve impacts, four dealt damage, taking 385 HP off a hostile Squall. One vehicle destroyed, 320 points, one shot and one hit on the scorecard.
- **空中划线演练。** 从 `?sortie=rainline` 启动，按 7 后变焦、划线、发射。暂停时已发数不变；点小地图移开，按 F 回看落区。800 × 600 下演练完成 3/3，五枚有效、合计 601 点：装甲靶损失约 501，邻近靶牌另计 100。返回地面后验证了冷却、瞄准、换弹和切枪。
- **Rainline drill.** Started with `?sortie=rainline`, pressed 7, zoomed and released a sweep. Pausing froze the tube count. Moved away via the inset and returned with F. At 800 × 600, all three steps cleared: five rockets dealt 601 total damage, about 501 to the armored target and 100 to a nearby plate. Checked cooldown, aim, reload and weapon switching back on foot.
- **离开遥控。** 舰队决战中右键取消划线，改用点选。首发后按 E 退出并切换 VX-9，仍观察到 12 枚同时在空中。另一次在 315 米外发射后，向玩家施加 7 点伤害，遥控和小窗立即关闭，剩余各管继续发射。
- **Leaving the feed.** In Broadside, cancelled a drag with RMB and issued a point order instead. Exited with E after the first launch, switched to the VX-9 and observed all twelve rockets airborne together. In a separate 315 m run, a staged 7 HP hit closed the feed and inset without stopping the rack.
- **暴雨。** 用出击手册进入断舰湾争夺，停稳后按 M 标点，R 切横列，G 架设，四枚火箭依次升空。全域靶场另测首发前取消、再次架设、链炮、上下车。集中齐射将装甲靶从 680 降至约 431。
- **Squall.** Deployed from the guide into Shipbreak Conquest. With the vehicle stopped, marked on M, switched pattern with R and braced with G. Four rockets launched in sequence. Also tested pre-launch cancellation, redeployment, the chain gun and reboarding in Free Range. A compact salvo brought the armored target from 680 to about 431 HP.

### 舰队与步兵 / Fleet and infantry

在预设的近距对局中，徒步拿箱越线，松开 E 中止架设，重新按住后守满 7 秒。小窗跟随导弹，命中后比分变为 1∶0。另置敌方天线，AR-4 的 13 发中有 10 发命中，切断引导。换用雷幕，五枚有效，摧毁天线只记 280 点伤害与一次拦截。恢复地面视角后，下一次敌舰发射仍有小窗。

In a staged close match, crossed the line with the case, released E to cancel, then redeployed and held for 7 s. The inset followed the missile through a 1–0 hit. Against a staged hostile mast, 10 of 13 AR-4 shots hit and cut the link. In a separate Rainline run, five damaging rockets destroyed the mast for 280 damage and one interception. The next enemy launch restored the naval inset after returning to ground view.

滑铲时按 S 刹停接瞄准，另测按 Z 衔接卧倒。P-17 两次点击间隔约 82 毫秒，弹匣从 15 降到 13；AR-4 三连发后归稳；S-82 切至 7× 并调到 300 米归零。用受控命中事件核对穿透、爆头、双杀和三杀反馈，木材厚度与穿透后的碰撞另由弹道测试验证。

Braked from a slide with S into aim and used Z to go prone on another slide. Two P-17 clicks about 82 ms apart consumed two rounds. Checked recovery after an AR-4 burst and 7× at 300 m zero on the S-82. Staged hit events exercised penetration, headshot, double and triple feedback. Ballistic tests separately checked timber depth and post-exit collisions.

### 加速模拟 / Accelerated simulations

玩家不操作，每秒 120 步。两局断舰湾 32 对 32 舰队决战分别在约 302 秒和 285 秒结束，蓝红比分 2∶6、3∶6，双方合计救起 56、53 人次。两侧 AI 炮车第一局各发射 15 轮，第二局各 14 轮；没有记录到炮车对同队目标的伤害。潮门电站 16 对 16 打到 5∶4，岬角货场 6 对 6 为 0∶3。样本用于检查是否能打到终局，不能估计胜率。

Player idle, 120 steps/s. Two Shipbreak 32v32 Broadside rounds ended after about 302 s and 285 s, blue–red 2–6 and 3–6, with 56 and 53 revives across both teams. Each AI battery fired 15 salvos in the first match and 14 in the second. No allied damage from those batteries was logged. Floodgate 16v16 ended 5–4 and Railhead 6v6 ended 0–3. These runs check completion, not win rates.

单独比较分路改动前后，起始种子相同，每半秒采样。信标夺运在原三张地图各跑一对 32 对 32，逐对截到较早的结束时间。每方以任一徒步 AI 为中心，10 米内有至少六人（含本人）的样本从 842/1,218 降至 357/1,218。这个变化不适用于所有玩法：另一对 180 秒的 32 对 32 推进反而从 100/720 增至 124/720。

Isolated squad changes with matched seeds, sampled every half-second. One 32v32 Signal Run pair per original map, each trimmed to the shorter duration. Side samples with at least six AI on foot within 10 m of a teammate, including that teammate, fell from 842/1,218 to 357/1,218. In a separate 180 s 32v32 Breakthrough pair the count rose from 100/720 to 124/720.

信标夺运再计入三对 16 对 16，使用六对完整对局。持有者越过中线向己方推进 13 米后，至少一名敌人以其为目标的样本从 164/383 增至 203/401，12 米内有队友的样本从 348/383 增至 380/401。两版均未在这个阶段采到 12 米内的敌人。瞄准变多，近身拦截仍少。

Including three 16v16 pairs and using full rounds for all six Signal Run pairs, sampled carriers more than 13 m past midfield toward home. Enemy targeting rose from 164/383 to 203/401 samples and escort presence within 12 m from 348/383 to 380/401. Neither version recorded an enemy within 12 m at this stage. More targeting did not translate to close interception.

### 渲染和声音 / Rendering and sound

1440 × 900 高画质、RTX 5070 Ti Laptop，固定三处机位转向，比较渲染改动前后角度相同的 285 帧。每帧平均三角形数从 2,238,838 降到 1,917,185，动态上传从 1,096,865 降到 948,153 字节。第 95 百分位 GPU 耗时从 7.65 降至 6.65 毫秒，CPU 耗时从 9.6 升至 10.4 毫秒。结果只描述这些画面。

At 1440 × 900 High on an RTX 5070 Ti Laptop, compared 285 matched angles across three fixed camera sweeps before and after rendering changes. Mean triangles/frame fell from 2,238,838 to 1,917,185 and dynamic uploads from 1,096,865 to 948,153 bytes/frame. The 95th-percentile GPU time fell from 7.65 to 6.65 ms while CPU time rose from 9.6 to 10.4 ms. These measurements apply to the sampled views.

单独录制从左向右的雷幕齐射，首段左声道高 6.9 dB，末段右声道高 6.5 dB。第五枚发射后退出遥控，其余七枚改由地面炮架传声。全部落地并淡出后未留下无人机或炮架声源。

An isolated left-to-right sweep started 6.9 dB louder on the left and finished 6.5 dB louder on the right. Leaving after rocket five switched the remaining seven launches to the physical rack. No drone or launcher voices remained after the impacts faded.

## v0.7.0 · 余烬海岸 / Ember Coast

`20261220-r1` · Windows · Chrome（无头 / headless）· ANGLE / Direct3D 11

本地候选版通过 661 项自动测试，以及 84 项资源和源码入口检查。1920 × 1080 下从精选行动进入全部四个方案，检查伞降、岩鲸主副武器、赤鸢换座和靶场检视。下文的前后对照来自开发过程中各自的固定场景。

The local release candidate passed 661 tests plus checks on 84 assets, code and entry points. All four featured starts ran at 1920 × 1080, including the drop, Orca’s primary and coax, changing seats in Kite and inspecting a weapon at the range. Paired comparisons below use the respective development builds for each change.

浏览器交互使用自动化键鼠和窗口操作（右键拖动、Q 瞄准）。本轮没有重测实体鼠标锁定，之前的玩家反馈见 v0.2。若快速转向时出现跳动，请记下部署页版本、地图和画质；在游戏中用 `window.frontline.snapshot()` 查看 `inputMode` 与 `graphics.frameP95Ms`，后者取最近最多 120 帧的第 95 百分位帧耗时。

Browser runs used automated input in windowed mode (RMB drag, Q to aim). Physical pointer capture was not retested; see v0.2 for the player's earlier check. If a fast turn jumps, note the menu build, map and quality setting. In play, `window.frontline.snapshot()` reports `inputMode` and `graphics.frameP95Ms`, the 95th-percentile frame time over up to 120 recent frames.

### 从演练到攻防 / From drills to the front

- **初次上岛。** 从 `?sortie=first` 出击，依次击倒靶牌、用裂甲摧毁装甲靶、投烟、滑铲、登上岩鲸，再按 N 切换到并列机枪点射。全域完成 6/6；近距用 K 跳过三项，关闭演练后重开为自由练习。
- **First Landing.** Deployed from `?sortie=first`, dropped a plate, destroyed the armored target with Rift, threw smoke, slid, boarded Orca and used N to fire a coaxial burst. Completed 6/6 on the full map. Skipped all three compact drills with K and restarted with drills disabled.
- **断电奇袭。** 在预设场景的终端旁按住 E，松手后进度归零。连续操作 2 秒启动 18 秒倒计时；测试中缩短剩余时间检查断电。另在防守局按住 E 约 3 秒排除入侵，进入回放，再切回普通推进，终端不再出现。
- **Blackout.** At a staged terminal, releasing E reset progress. A two-second hold started the 18-second countdown; the fixture shortened the remaining time to check the cut. In a separate defence, cleared an intrusion with a three-second hold, opened the replay and switched back to standard Breakthrough. The terminals were gone.
- **小队协作。** 长按 J 呼叫掩护，按 X 停火后原来的 T 集结点仍在。另在预设伤员旁按住 E + S 向后拖动，松开 S 继续救援，两次均救起队员；第三次拖动中救援者受伤，动作中断。
- **Squad support.** Held J for covering fire and cancelled with X without losing the T rally. With staged casualties, dragged twice using E + S and completed both revives by releasing S while holding E. Taking damage interrupted the third drag.
- **战术地图。** 预设开阔航线上依次按 M、6、R、回车，看到破障预览旋转，支援点扣除一次。6 秒后开始分批投放，五处落点依次完成。缩至 960 × 540，在终端入侵后再次请求，界面提示剩余冷却时间。
- **Tactical map.** Pressed M, 6, R and Enter over an open test corridor. The preview rotated and the request spent one charge. Five impacts began after 6 s in sequence. At 960 × 540, a repeat request after hacking a terminal showed the remaining cooldown.

### 固定场景对照 / Controlled encounters

- **弹道和换弹。** 自由靶场的五种枪对 50 米靶均在子弹飞抵后才计命中；AR-4 开火后移走靶牌，该发落空。限时挑战仍即时判定。AR-4 弹匣有余弹时换弹约 1.68 秒，打空后为 2.05 秒。
- **Ballistics and reloads.** All five guns registered hits only after flight to a 50 m target in Free Range. Moving the plate after the AR-4 fired made that shot miss. Time Trial retained instant hits. An AR-4 reload took about 1.68 s with rounds left versus 2.05 s from empty.
- **装甲与反制。** 团队交锋中固定一辆敌方岩鲸，每轮恢复到 680 点耐久。用另一辆岩鲸发射穿甲弹，正面、侧面和车尾各测一发，敌车分别剩下 375.56、290.60 和 233.96 点。步兵从车尾用裂甲两发击毁满耐久敌车；自由靶场的装甲靶固定需三发。另一次驾驶赤鸢时，按 Y 放干扰弹打断裂甲锁定，保住 360 点耐久；干扰结束后被命中，降至 286。
- **Armor and countermeasures.** In Skirmish, held an enemy Orca stationary and reset it to 680 HP before each test. Fired one armor-piercing round from another Orca. A frontal hit left 375.56 HP, a side hit 290.60 and a rear hit 233.96. Two rear Rift hits destroyed a fresh enemy tank; the Free Range dummy takes three. In a separate flight, pressing Y released flares, broke a Rift lock and kept Kite at 360 HP. A hit after the flares expired reduced it to 286.

### 小队行为对照 / Squad comparisons

本地固定步长模拟（每秒 120 步），每项单独比较改动前后，使用相同的起始随机种子。同一局会反复取样，以下比例不是玩家胜率。

Local simulations used 120 steps per second and matched starting seeds for each separate comparison. Repeated observations describe formations and firing lanes, not independent matches or player win rates.

- **开局伞降。** 争夺、护送、回收和交锋各测三图、三路、两组条件（32 对 32 晴天、16 对 16 雨天）。一直按 W，观察至落地两秒后。调整出发位置前后，空中受伤从 16/72 次降至 2/72 次，观察结束前阵亡从 32/72 次降至 1/72 次。新航路另加两组种子及断电奇袭，共 180 次，其中 1 次落地后阵亡，另 1 次被障碍挡住。没有延长无敌时间。
- **Opening drops.** In Conquest, Escort, Salvage and Skirmish, tested three maps, three lanes and two conditions (dry 32v32, wet 16v16). Held W until two seconds after landing. Changing release positions reduced airborne hits from 16/72 to 2/72 and deaths by the cutoff from 32/72 to 1/72. Including two further seeds and Blackout gave 180 starts on the revised routes. One player died just after landing and another ran into an obstacle. Invulnerability was unchanged.
- **友军避让火线。** 岬角货场 32 对 32 推进，用六组独立种子分别测试默认行动和随行，每次最多 32 秒。脚本控制玩家前进、瞄准和射击。近处友军横穿火线时压低身体，仍会挡住打向低处的子弹。12 组对照中，改动前 1,708 发里有 64 发被友军挡住，改动后 1,652 发里有 24 发。其中 14 米内从 47 发降至 4 发。
- **Clearing the firing lane.** In 32v32 Railhead Breakthrough, a scripted player advanced, aimed and fired for up to 32 s. Six new seeds were run both with and without a Follow order. Allies dipped when crossing the line of fire but still blocked low shots. Across 12 pairs, shots blocked by teammates fell from 64 of 1,708 shots to 24 of 1,652; those within 14 m fell from 47 to four.
- **终端周边。** 32 对 32 断电奇袭，玩家不移动的六组对照。第二、三道防线按阵营每秒取样一次。以任一步兵为中心，10 米内聚集至少六名己方步兵（含本人）的样本占比从 21.1% 降至 6.7%。按未断电的终端统计，双方同时在场的比例从 37.0% 变为 37.2%。
- **Terminal spacing.** Six paired 32v32 Blackout runs with the player idle. Sampled each side once a second on lines two and three. Samples with six or more allied infantry within 10 m of one member, including that member, fell from 21.1% to 6.7%. The share of active terminal samples with both sides present went from 37.0% to 37.2%.
- **信标夺运。** 三图各测 16 对 16 和 32 对 32，每种组合三组种子，玩家不移动。持有者越过中线向己方推进 13 米后，每半秒取样。12 米内有队友的样本占比从 78.8% 升至 88.1%，被敌军瞄准的占比从 39.2% 升至 49.0%。改动前后各有 17 次后程掉落。
- **Signal Run.** Three maps, 16v16 and 32v32, three seeds per combination, player idle. Sampled every half-second once the carrier was 13 m past midfield toward home. A teammate was within 12 m in 88.1% of samples, up from 78.8%. Enemies targeted the carrier in 49.0%, up from 39.2%. Late drops stayed at 17 per version.

### 画面与声音 / Rendering and sound

三张地图共 18 个固定机位，含白昼和暮海。1440 × 900、RTX 5070 Ti Laptop 下，静态场景优化前后绘制调用合计从 13,441 降至 10,558（减少 21.4%）。这是相同机位的绘制工作量，不是整局帧率增幅。

Across 18 matched views on three maps, including daylight and dusk, changes to static scenery reduced total draw calls from 13,441 to 10,558 (21.4%) at 1440 × 900 on an RTX 5070 Ti Laptop. This measures rendering work at those viewpoints, not a match-wide FPS gain.

靶场射击、M12 退壳与逐发装填时有动作音效，配乐保持静默。在断电奇袭中模拟临近突破又失手，配乐从静默转为起势，接上受挫乐句后恢复静默。另测最后一道防线，胜利乐句结束后音乐声源归零。

In Free Range, gunfire, M12 shell ejection and individual shell loads were audible without music. A staged Blackout push that nearly succeeded and then failed went from silence to surge to setback and back to silence. In a separate final-line sequence, no music sources remained after the victory cue.

## v0.6.1 · 出击准备 / Faster starts

`20261216-r8` · Windows · Chrome 160.0.8195.19（无头 / headless）· 1440 × 900

本地 HTTP/2，响应统一延迟 900 毫秒，共享传输限速设为 2,400 KiB/s。每次用新的浏览器上下文，从导航开始计时，交替运行顺序以减少显卡预热的影响。资源时间取最后一项美术资源的响应结束；菜单时间为首次确认可出击且已有运行状态。四次均从同一链接进入潮门电站 32 对 32 护送，开伞时有 63 名 AI。

Local HTTP/2, 900 ms response delay, shared rate limit set to 2,400 KiB/s. Each run used a fresh browser context. We reversed the order to vary which build ran on a warm GPU. Times start at navigation and end at the last art response or the first observation of an enabled deploy button with live telemetry. All four runs entered the same 32v32 Floodgate Escort drop with 63 bots.

| 顺序 / Order | 版本 / Build | 资源 / Art (s) | 菜单 / Ready (s) |
| ------------ | ------------ | -------------- | ---------------- |
| A1           | v0.6.0       | 19.77          | 25.17            |
| A2           | v0.6.1       | 13.93          | 17.17            |
| B1           | v0.6.1       | 13.93          | 19.22            |
| B2           | v0.6.0       | 19.89          | 22.99            |

两次平均资源时间从 19.83 秒降到 13.93 秒，缩短 29.8%。新版两次各请求 167 个文件，无重复请求。此对照使用模拟网络，公网等待取决于连接、缓存和硬件。

Mean time to the last art response fell from 19.83 to 13.93 s (29.8%). Both v0.6.1 runs requested 167 files with no duplicates. The network was simulated; live load time depends on connectivity, cache and hardware.

另在载入中模拟断网、模型缺失和脚本缺失。三次均禁止出击，恢复后点击「重新加载」即可用原链接进入窗口模式伞降。

Simulated a disconnect mid-load, a missing model and a missing module separately. Deployment remained disabled on each error. After restoring access, Reload preserved the sortie and reached the drop in windowed mode.

启动时在横竖屏尺寸间切换，最后恢复到 1440 × 900。修复前画面只占左侧一部分；修复后画布与窗口尺寸一致，角色恢复到部署面板之间。切换到岬角货场、6 对 6 黑匣回收后可正常出击。

Resized between landscape and portrait during startup, ending at 1440 × 900. The 3D view previously covered only the left part of the window. After the fix the canvas matched the viewport and the portrait returned between the panels. Switching to 6v6 Salvage at Railhead and deploying also worked.

## v0.6.0 · 逆潮行动 / Countercurrent

`20261216-r7` · Windows · Chrome 160.0.8195.19（无头 / headless）· ANGLE / Direct3D 11 · RTX 5070 Ti Laptop

### 从菜单打到结算 / From menu to debrief

以下用自动化键鼠操作普通游戏页面，选择窗口模式。未重新测试实体鼠标锁定。原始输入处理见 v0.2。

These runs used automated keyboard and mouse input on the normal game page in windowed mode. Physical pointer capture was not retested. See v0.2 for the earlier raw-input check.

- **潮门电站 · 32 对 32 护送。** 动态天气，带 31 名友军对阵 32 名敌方 AI。实走滑铲、部署医疗站、加入队友、护送、阵亡和重新部署。70.8 秒时以 1∶2 结束，记录 1 次击杀、1 次协助、60 支援分。回看事件后再开局，分数与击杀归零。
- **Floodgate · 32v32 Escort.** Played with dynamic weather, 31 AI allies and 32 opponents. Slid, placed an aid station, joined a squadmate, escorted a drone and redeployed. The round ended 1–2 at 70.8 s with one elimination, one assist and 60 support points. Reviewed events, then restarted with score and kills reset.
- **配乐。** 该局首次采样在 1.7 秒，配乐静默。29.7 秒起势，35.4 秒回到静默，66 秒出现危局提示，70.8 秒切至结算乐句。新局恢复静默。
- **Music.** In that match, the first sample at 1.7 s was silent. A surge cue appeared at 29.7 s, silence at 35.4 s, danger at 66 s and the loss cue at 70.8 s. The next match began without music.
- **伞降与动作。** 开局两名队员随行。侧移、刹车、俯冲、暂停与恢复改变或保持相应状态。空中按换装、换弹、瞄准和支援键，落地后未误执行。另在全域靶场持续按 W，一次预测与触地位置的水平误差为 0.17 米。地面测试冲刺飞扑、卧倒、起身、换装与部署支援站。
- **Drop and movement.** Two squadmates joined the opening glide. Checked banking, braking, diving, pause and resume. Attempts to change gear, reload, aim or deploy a station in the air did not carry over to touchdown. A constant-W glide in Full Free Range landed 0.17 m from its forecast in one run. Also tested sprint dive, prone, standing, switching gear and station placement.
- **鱼鹰接驳。** 停机下客再召回，升至约 35 米后按两次 Z，暂停再继续。两名乘员先后开伞，均落地后为 120 支援分。自动降落并召回，两名队员从约 55 米外跑回后舱；驾驶员离机后两人下客。全程 63 名 AI，两人均为本局第一条生命。
- **Osprey airlift.** Unloaded and recalled on the ground, climbed to about 35 m, pressed Z twice and paused mid-release. Two staggered jumps paid 120 support points once both landed. After auto-landing the same pair ran back from about 55 m away. Both disembarked when the pilot left. The roster stayed at 63 bots and both riders remained on their first life.
- **驾驶。** 磐蟹横移、锚定、环震和切换座舱；旗鱼起翼、合潮和切换驾驶视角。对每种车型检查跟拍环绕、缩放、复位、原视角恢复和暂停。跟拍时点击没有增加个人出手计数。
- **Driving.** Tested Bastion strafe, brace, Ringquake and cockpit switch; Marlin lift, Pincer and helm view. On all 13 vehicles, exercised orbit, zoom, reset, return and pause. Clicking in orbit did not increase the personal shot count.

### 本地预设和加速模拟 / Local fixtures and accelerated simulation

- 三张地图、三路、五个分路模式（推进攻防分测），共 54 个 32 对 32 开局。以 1/60 秒步长观察 108 名随行队员，全部落地，空中单步位移均未超过 0.18 米。另用固定起点和按键跟随私人路线，25.1 秒经西桥抵达供能站。
- Tested 54 openings in 32v32 across three maps, three lanes and five lane modes, covering both sides of Breakthrough. All 108 accompanying bots landed. No airborne step exceeded 0.18 m at a 1/60 s test step. In a separate fixed-start input run, the foot route reached the relay via the west bridge in 25.1 s.
- 以相同的 12 组随机种子比较 32 对 32 护送，玩家不移动。边路和中路单向距离从 64 / 74 米调整至 72 / 78 米后，60 秒内结束的对局从 3 场降至 1 场。调整后 12 场均送达结算，8 场进入 1∶1；最短 39 秒，中位数 135.5 秒。这不是玩家局时长预测。
- Compared the same 12 seeds with an idle player in 32v32 Escort. Increasing flank/centre distances from 64/74 m to 72/78 m reduced sub-minute matches from three to one. All 12 retests ended by delivery; eight reached 1–1. Minimum 39 s, median 135.5 s. These times describe the simulation, not expected player matches.
- 预设战局覆盖六种团队模式的回放、事件定位、倍率与局部跟随。另测地图选点、救援后按 E 起身、移动航标跟踪、争夺供能站、黑匣拾取和入库。对局外用旧版保存值检查预选链接、设置和返回菜单；在显卡不支持并行预热和不返回完成状态两种条件下均能出击。
- Staged rounds exercised replay, event seeking, speed and follow across all six team modes. Other fixtures covered spawn selection, accepting a revive with E, tracking a drone, linking a relay, collecting and banking cases. Checked sortie links against existing local settings and deployment without parallel compilation or with a stalled completion signal.

### 大幅转向 / Rapid turns

1440 × 900，全域潮门电站自由靶场，记录三组右键大幅拖动期间主场景相邻绘制的间隔。三组分别采到 369、386、390 帧，95 百分位为 14.2、13.1、12.3 毫秒，期间没有新增着色器程序。仅代表这台机器上三段转向的采样，不代表 32 对 32 全局帧率。

At 1440 × 900 in Full Free Range at Floodgate, three windows of large RMB drags captured 369, 386 and 390 main scene draw intervals. The 95th percentiles were 14.2, 13.1 and 12.3 ms, with no new shader programs during the turns. These are short turn samples on one machine, not a 32v32 frame-rate estimate.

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

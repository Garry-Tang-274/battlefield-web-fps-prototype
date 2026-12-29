# 架构说明 / Architecture

群岛前线 · v0.11.0 信标接力 / Archipelago Frontline · Cut & Run

[index.html](../index.html) 负责部署、战场界面、暂停、重部署和结算。[主循环 `game.js`](../src/game.js) 持有唯一的对局状态。五张地图共用边长 166 米的近距战区和边长 640 米的全域战区。6 对 6、16 对 16 和 32 对 32 是本机编制，最大规模为一名玩家和 63 名 AI 士兵，自动驾驶与炮手另算。没有联机服务器。

The page hosts deployment, the heads-up display (HUD), pause, re-entry and results. `game.js` owns the single match state. All five maps support 166 m and 640 m squares. The 6v6, 16v16 and 32v32 rosters run locally: at most one human and 63 AI soldiers, plus automated vehicle crews. There is no networked simulation.

## 一帧如何运行 / Frame lifecycle

| 节奏 / Cadence                  | 职责 / Responsibility                                                                                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 显示帧开始 / Frame start        | `look-input.js` 汇总鼠标位移，`game.js` 分配本帧寻路预算。 / Consume mouse displacement and set the frame’s routing budget.                                                                                |
| 固定步长 / Fixed tick           | `simulate` 每步 1/120 秒，依次处理时间与环境、玩家、AI、弹丸、投掷物、世界与载具、任务和特效。 / Advance time and environment, player, AI, rounds, grenades, world and vehicles, objectives, then effects. |
| 显示帧结束 / Frame presentation | `foot-view.js` 插值步行位置；相机、准星投影、方位带、锁定告警与命中确认逐帧更新。 / Interpolate foot travel; update camera, projected sights, heading tape, lock warnings and hit confirmation.            |
| 约 30 Hz / About 30 Hz          | `ui.js`、`match-ui.js`、`field-display.js` 更新弹药、状态和任务文字。 / Refresh ammunition, status and objective text.                                                                                     |

每个显示帧最多累计 0.1 秒，补算不超过 12 步。鼠标位移只在物理更新前读取一次，不乘帧时间、不按单个事件硬截断。步行镜头沿已通过碰撞检测的路径插值，不预测穿墙位置，也不插值鼠标朝向。暂停冻结对局时间，失焦、暂停和鼠标锁定切换会清空积压输入。

Each frame admits up to 0.1 s and runs at most 12 ticks. Mouse displacement is consumed once before physics, without delta-time scaling or a per-event cap. Foot interpolation follows the collision-resolved path, never extrapolating through a wall or smoothing mouse angles. Pausing freezes match time. Focus loss, pause and pointer-lock transitions clear pending input.

桌面优先请求 `unadjustedMovement`。只有浏览器明确报告不支持时才重试标准输入；锁定被拒时由玩家选择窗口操作，右键拖动按 `clientX/Y` 之差转向。地图、轮盘和独立跟拍分别处理输入。车外镜头遇墙缩短，跟拍空间不足时退回座舱。相机偏移、爆炸震动与枪械回弹都不会把视角拉回开火前的方向。

Desktop input requests `unadjustedMovement` first. Only an unsupported-option error retries standard input. If lock is denied, players may choose windowed right-drag using `clientX/Y` differences. The map, order wheel and orbit camera consume their own input. Exterior views retract at walls; the orbit camera falls back to the seat if enclosed. Camera offsets, blast shake and recoil recovery never restore a pre-shot heading.

## 动作与射击 / Movement and gunplay

`movement.js` 在模拟时钟上处理体力、站蹲卧、探身、滑铲、飞扑和游泳。窄掩体可翻越，`mantle.js` 允许攀上能承重的宽货台或箱垛；起身、越障与落地都检查净空。`gait.js`、`actors.js` 和 `body-motion.js` 将实际位移转成步幅、关节和投影。落脚与后轮采样写入 `tracks.js` 共用的 1,536 格印迹缓冲，深浅和淡出受地表、天气和对局时间影响。

The simulation owns stamina, stance, lean, slides, dives and swimming. Vaults cross narrow cover; mantles end on broad, load-bearing freight or stacks. Standing up, clearing an edge and landing require space. Actual displacement drives stride, joints and shadows. Boot contacts and rear tyre samples share a 1,536-entry ring buffer; surface, weather and match time control strength and fading.

`gunplay.js` 管理扳机、射击模式、连发节奏、散布、后坐和弹药。五把常规武器各有标准、轻捷、稳固、潜行四种配置。潜行减弱枪声与火光，不会隐身。`close-quarters.js` 在墙前收枪，稳定瞄准时可把长枪架在窗沿或墙角。M12 逐发装填，可中途开火；其余四把枪的非空换弹耗时为空仓的 82%，结束时才转移库存。`handling-view.js` 从同一时序驱动弹匣与手套，不靠动画事件发放弹药。

`gunplay.js` owns trigger modes, cadence, spread, recoil and ammunition. Each of five standard weapons supports Standard, Rush, Anchor and Hush. Hush reduces report and flash, not visibility to an observer. Long guns retract near walls and can brace on sills or corners under steady aim. The M12 loads interruptible single shells. The other four reload in 82% of empty-magazine time when a round remains, transferring ammunition only at completion. Foreground hands and magazines follow that clock rather than granting ammunition.

### 弹道与命中 / Flight and contact

1. **发射 / Launch.** [`ballistics.js`](../src/ballistics.js) 按初速、归零距离和重力（9.81 m/s²）生成弹丸。步兵枪弹从包含探身偏移的视点出发，不取前景模型的枪口位置。S-82 的 4× 和 7× 瞄具共用 460 m/s 初速和 100 / 200 / 300 米可调归零。 / Initial velocity, zero and gravity define the trajectory. Infantry fire starts at eye position including lean, not the cosmetic muzzle. Both S-82 magnifications use the same 460 m/s muzzle velocity and adjustable 100, 200 or 300 m zero.
2. **飞行 / Flight.** 玩家五把枪、AI 步兵枪、侦察车重机枪及四种载具副机枪每步都检查整段飞行路径，目标能在弹丸到达前移开。自由靶场也用弹道；60 秒限时挑战为保留一击倒靶与连击节奏，使用即时判定。 / Player and AI small arms, Scout’s heavy machine gun and four auxiliary guns sweep each tick’s flight segment. Targets can move before impact. Free Range uses ballistics; Time Trial keeps instant one-hit plates for its timed chains.
3. **命中 / Contact.** [`hit-volume.js`](../src/hit-volume.js) 的 `sightProbe` 先用地形和物体截短线段，再比较沿途士兵的头部球体和躯干、腿部胶囊体。姿态与步态改变命中体，显示精度不改变命中。友军挡弹；霰弹逐粒结算伤害，一次扣扳机至多记一次命中。 / Terrain and props bound the segment before head spheres and torso/leg capsules are tested. Posture and gait affect hits; visual detail does not. Allies stop rounds. Pellets deal separate damage but contribute at most one hit per trigger pull.
4. **穿透 / Penetration.** AR-4、S-82、VX-9 按实际穿过的木材厚度判断，极限分别为 0.42、0.64、0.17 米。出射后扣除路程和时间，用剩余步长继续扫掠；同一发不能穿第二层。 / The AR-4, S-82 and VX-9 allow 0.42, 0.64 and 0.17 m of timber along the shot direction. The exit consumes distance and time. Sweep the remaining tick at reduced speed and damage, without a second penetration.

### 物理掩体与烟幕 / Solid cover and smoke

`core.js` 用 16 米分区索引静态碰撞体，另查动态载具。步兵水平分段移动，用圆形碰撞和垂直支撑检测；墙与门楣分开。车身移动、转向用朝向矩形与墙做四轴分离检测。步兵和带半径的扫掠使用车身轴对齐外框；无半径射线还会转到车身局部坐标复测，斜停时外框的空角不再挡弹或触发测距。

A 16 m spatial index narrows static queries; moving hulls are tested separately. Infantry use horizontal circle substeps and vertical support. Separate walls and lintels leave open doorways. Vehicle translation and yaw test an oriented footprint against walls on four separating axes. Pedestrians and padded sweeps use the axis-aligned hull envelope. Unpadded rays refine it in hull yaw space, so empty corners around a diagonal vehicle cannot absorb a shot or return a range.

`throw.js` 的预览与实投共用重力、扫掠、反弹和摩擦；预览期间引信不计时。`danger.js` 击回的是原手雷，剩余引信不变。`blast.js` 先按头、肩、腿三条视线计算暴露比例（20%、55%、25%），结合距离结算，再处理可破坏物。同一次爆炸不会穿过自己刚开的缺口。`cargo.js` 按排破坏箱垛，上层下落时射线可穿过空隙；`breach.js` 分段破坏路障，碎屑不阻塞寻路。

Throw previews and live grenades share gravity, sweeps, rebounds and friction. Previewing does not start the fuse; batting a live grenade back does not reset it. Blast exposure samples head, shoulders and legs (20%, 55%, 25%) before destructible changes, so the same blast cannot pass through its own breach. Freight breaks by row, allowing rays through gaps as upper rows fall. Barricades break by section; fragments never become navigation blockers.

`smoke.js` 与 `smoke-view.js` 共用随时间扩散、消散的烟团。烟幕干扰识别、测距和锁定，不挡弹、不隔绝爆炸，也不消除声音。

Simulation and rendering share evolving smoke volumes. Smoke interferes with identification, ranging and locks, but does not stop rounds, block blast damage or silence movement.

### 钟楼街与破门 / Bellmarket and the Wedge

[`bellmarket-plan.js`](../src/bellmarket-plan.js) 统一给出店面、门楣、开口和货摊的位置。渲染、射线、步兵碰撞与导航共用这份布局。封板是一个可单独破坏的路障段。[`wedge.js`](../src/wedge.js) 用视线检测找出实际碰到的面，安装、就绪和冷却都按对局时间推进。开口后刷新局部导航，再从缺口检查视线并施加压制。破门声提供的是缺口位置，不是遥控者的位置。

The street plan supplies walls, lintels, openings and stalls to both rendering and simulation. Each seal is a single barricade section. The Wedge mounts on the face hit by a sight probe. Arming and cooldown use match time. Opening a panel refreshes nearby navigation before testing exposure to the short pressure pulse. The sound cue points to the breach, not the operator.

[`door-order.js`](../src/door-order.js) 根据封板编号和法线安排门侧站位。只有封板碰撞失效才从待命转为突入。前两人分别走门洞中线两侧，通道被载具堵住时回到普通寻路。[`breach-team.js`](../src/breach-team.js) 在据点争夺、普通推进、团队交锋和近距断电中为双方 AI 各分配一个独立装置；侧翼队员从当前路线选择捷径，必须能走到门边，遇敌、救援或接到命令时让出任务。断电模式只有近距警戒员可以破门；转为操作员、候补或终端开始倒计时就停止。

A stack order stores a panel index and face normal. The first pair splits across the threshold only after collision is disabled. A blocked passage falls back to ordinary routing. In Conquest, ordinary Breakthrough, Skirmish and close Blackout each AI side shares one independent kit. Flankers choose a shortcut from their route, walk up to the door and yield to contacts, rescue or explicit orders. In Blackout, only close-map guards can breach. A countdown or promotion to operator or reserve cancels the task.

[`entry-course.js`](../src/entry-course.js) 从 131 号店的平面推导出生位置、靶位和终点。破门竞速沿用靶场弹道，四靶仅接受玩家常规枪械的伤害。K 重试重建演练，保留当前输入方式和本次练习最快完整一局的分段。离开后不保存。

The time attack derives its spawn, targets and exit from shop 131. Plates use range ballistics and accept only the player's standard gun hits. A retry preserves the input mode and the splits from the fastest complete run, not a synthetic best for each segment. Leaving the session clears this record.

## 任务、指挥与 AI / Objectives, orders and AI

[`modes.js`](../src/modes.js) 的 `newRound` 建立每局状态，`tickRound` 更新任务并返回事件，`game.js` 据此处理奖励、提示和声音。菜单十个入口对应九个基础模式：断电奇袭沿用推进的攻守、地图和防线，改用 [`blackout.js`](../src/blackout.js) 的终端规则。[`sorties.js`](../src/sorties.js) 的 `sortie` 参数可选 `lastlight`、`market`、`entry`、`tide`、`rainline`、`ember`、`steel`、`wind` 或 `first`，只预填部署选项，不自动开局或覆盖偏好。

`newRound` creates match state. `tickRound` returns objective events for scoring, UI and audio. Ten menu entries expose nine base modes: Blackout reuses Breakthrough’s teams, layout and lines but replaces capture with terminal work. Nine sortie presets populate ordinary deployment controls without auto-starting or overwriting preferences.

| 任务 / Operation | 决胜条件与状态 / Rules and state |
| --- | --- |
| 舰队决战 / Broadside | `broadside.js` 管理火控箱、越线架设、7 秒引导、4.2 秒在途和重置。只有命中才计分，终场等待在途弹。 / Transmitters transition through carry, setup, a 7 s link, 4.2 s of flight and recovery. Score at impact. Wait for missiles in flight before declaring a winner. |
| 据点争夺 / Conquest | 占领值从红 −1 经中立到蓝 +1。近距双方同在点内即停，全域看人数差。每次倒地扣一票，原地救起返还。 / Progress passes through neutral. Contests freeze a close flag; the seven full-map flags move by local advantage. A flag lead drains tickets. A field revive refunds the one-ticket loss. |
| 前线推进 / Breakthrough | 近距依次攻 A、B、C；全域三线九区，当前线三点中连续控制两点 12 秒，失去双控清零。加时上限均为 60 秒。 / Take close sectors in order. On the full map hold any two of three flags continuously for 12 s per line; losing the second resets the hold. Overtime is capped at 60 s. |
| 断电奇袭 / Blackout | 徒步接入 2 秒，18 秒后断电；守方可用 3 秒排除。近距每区切一处，全域每线切两处。 / Arm in 2 s on foot, then wait 18 s for the cut. Defenders can clear in 3 s. Cut one per close sector or two per full line. |
| 航标护送 / Escort | `escort.js` 按人数差推进，近距争夺时速度为 55%。全域供能站不能独自推进。 / In 6v6, contested pushes move at 55% speed. A full-map relay can boost a push but cannot move an empty drone. |
| 黑匣回收、信标夺运、团队交锋 / Salvage, Signal Run, Skirmish | `salvage.js` 按入库黑匣计分；信标带回后上传 1.5 秒，先完成三次获胜；交锋累计全队击倒。 / Bank cases, complete three 1.5 s uplinks at home, or reach the team elimination target. |
| 自由靶场、限时挑战 / Free Range, Time Trial | `range-course.js` 以实际动作和命中推进可选演练；限时挑战按 10 秒分段统计。 / Optional drills advance on real actions and hits. Time Trial records 10 s splits. |

`signal-run.js` 管理一次连续持有。交接保留同一枚信标，不能重置拦截奖励。面向检查取射击视角，视线和胸口到胸口都必须畅通，按键时重新判定。掉落、归中或得分时清空本次持有的状态，保留本局侧翼顺序。全域得分后按中路、侧翼、中路、另一翼、中路轮换，移动的是下一枚信标，不是玩家或队友。

`signal-run.js` owns one possession. A pass keeps the same beacon and interruption credit. The key-down test checks aim, visibility and a second chest-level path so a lean cannot pass through a corner. Dropping, resetting or scoring clears possession data, preserving the match’s wing order. Full-map cases alternate centre, wing, centre, opposite wing, centre. Only the next case changes site.

`planHandoff` 最多派一名可用队友迎向玩家，近身时暂时放低枪口。按 E 当步交接，`signal-view.js` 和 `hand-motion.js` 同步表现 0.32 秒的递送动作。命中结算验证敌我和圈内上传状态，0.45 秒重连期间不能叠加中断。接收杆、地面环和手表共用模拟时钟。战报在接收区记送达，回放不把决胜分误画作下一次空投。

`planHandoff` assigns at most one available volunteer. A short approach lowers their rifle. Custody transfers immediately on E; `signal-view.js` and `hand-motion.js` share a 0.32 s visual transfer. Only opposing hits on an in-ring upload reset it, and further hits during the 0.45 s reconnect cannot extend it. The dial, poles and ground ring use the match clock. The tape records deliveries at the receiver and omits any next drop on a winning score.

`relayTurns` 只改变信标局的 AI 更新顺序，双方按成对、交替优先的顺序使用每帧寻路额度。名册顺序不动，交接、救援、命令和回放仍能按编号找人。16 对 16 的唯一预备队从本侧街口内收。32 对 32 的外线只随目标移动一部分距离，保留回防路线。

`relayTurns` interleaves AI updates in Signal Run, alternating which side leads each pair into the path budget. Roster indices stay fixed for handoffs, rescues, orders and replay. In 16v16 the lone reserve starts inside its wing. In 32v32 the outer files shadow only part of the beacon's travel, keeping a route back.

护送烟幕沿用救援投烟的观察、弹道和库存。持标者受压且距接收圈边缘超过 5 米时，投手检查预计落点能否遮挡追兵，又不挡返回接收区的直线。交棒或掉落会取消尚未出手的投掷。接应者不参与投掷。

Escort smoke uses the observations, throw simulation and stock of rescue smoke. If the carrier is under pressure and more than 5 m outside the ring, the thrower checks that the projected cloud screens pursuit but leaves the direct return line clear. A pass or drop cancels a pending throw. The volunteer does not throw grenades.

近距普通推进中，外圈守军在攻方取得进度时回到圈内不同位置。人数差为 1 时，以每秒 1/11 的速率推进或回退。每多一人再提速 10%，上限 40%。平手不动，已经突破的区域不会被夺回。

In close flag play, perimeter guards return to distinct positions in the circle once the attack gains ground. A one-player lead moves pressure in either direction at 1/11 per second. Each additional player adds 10%, up to 40%. Ties freeze progress and captured sectors stay captured.

两种推进每转入下一线增加 90 秒，只改任务，不挪动存活单位。各规模普通推进加时最多 60 秒，攻势中断有 4 秒宽限；断电加时仅在已开始的操作足以完成本线时成立，至多 20 秒。`terminal-tactics.js` 调度操作员和掩护者；被绕过的第三处终端不算断电。

Both Breakthrough variants add 90 s per non-final advance and retask survivors in place. Flag overtime on all map sizes lasts at most 60 s, with a 4 s grace period after a push stops. Blackout grants at most 20 s only if attempts already under way can finish the line. AI assigns operators and cover; a bypassed third terminal is not credited as a cut.

终端布局先检验交互圈是否完全在据点内，再检查柜体四周 1.82 米的地表净空。潮门电站近距 B 优先使用南侧入口，全域 D 按原顺序选址。玩家按住 E 不会挤掉正在工作的队友。接替者从零开始；修复和断电同一模拟步完成时，修复优先。剩余时间不足以重开一次修复时，仍保留可按时完成的操作。

A terminal needs its entire interaction ring inside the sector and 1.82 m of ground clearance. Close Headgate B favours the southern approach; full D keeps its own layout. Holding E leaves a working ally in place. A replacement starts at zero. A clear wins a same-tick tie. An operator can still finish after the window for starting a fresh repair closes.

**最后 18 秒**复用近距断电的加时规则。`startBlackout` 只在 6 对 6 终局把 A、B 设为断电，C 设为遭入侵、剩 18 秒，不结算虚构的前两段得分。首发用 `maps.js` 中的固定起点和两组 AI 集结点，之后沿用正常增援。精选行动默认守方，`sortie=lastlight&role=attack` 同时切换载入简报与部署阵营。

**Last Light** starts in ordinary close Blackout overtime. Only this 6v6 opening sets A and B offline and C armed for 18 s, awarding no points for earlier sectors. The initial foot position and two squad posts come from `maps.js`. Subsequent spawns use regular reinforcements. The preset defaults to defence. Adding `role=attack` changes both the loading brief and the deployment side.

入侵和修复共用 `interruptPanel`。先判定命中者、操作员和有效进度，再写入受击时间，避免同一轮连射多次计分。每个终端首次亲手打断奖励 50 分。终局预备队根据公开进度条转向终端，不读取烟幕后操作员的位置。AI 不开始来不及完成的抢修。

For both hacks and repairs, `interruptPanel` checks the source, worker and active progress before the damage timestamp is written. A burst counts once per hold. Only the player’s first interruption per terminal pays 50 points. Reserves in Last Light look toward a busy panel using the public meter, not a hidden operator’s coordinates. Bots skip repairs that can no longer finish.

### 舰队决战 / Broadside

`broadside-tactics.js` 在导航网格上为每条路线选取轮换拾取点及两侧可架设位置。步兵越线（近距 14 米，全域 24 米）后在空地连续操作 1.4 秒，受击、走开或松键会丢失进度。天线的 280 点耐久和三段命中体由枪弹与爆炸共用。携带者倒地会掉箱；正在施救的队员不接箱。预备队和巡航武直参考最近 78 秒内各路的失守情况重新选路。

Navigation anchors rotate case locations and select exposed installation sites. Cross 14 m on close maps or 24 m on full maps, then hold for 1.4 s. Damage, movement or release interrupts the action. Three hit volumes share one 280 HP mast. A downed carrier drops the case; rescuers leave it for another squad member. Reserve squads and patrolling gunships consider the last 78 s of lane losses.

近距单箱争夺中，持箱人在距标线 9 米内或越线后受压、架设，可请求附近队友掩护。投手使用 `squad-screen.js` 已有的观察、试投与冷却规则。0.48 秒出手前再确认持箱人、射线和落点。没有队友或已经丢箱就不会凭空起烟。

On a single lane, a carrier under pressure or rigging within 9 m of the line or beyond can call for a screen. `squad-screen.js` uses the same observations, arc prediction and limited stock as rescue smoke. After the 0.48 s wind-up the thrower rechecks the carrier, sightlines and landing. Dropping the case cancels an unreleased throw.

### 小队怎样作决定 / How squads decide

- **近距争夺 / Close Conquest.** `tactics.js` 以 B 的纵坐标为基准向南北各偏移 60 米，再按路障、视线和友军位置选出生格。A、C 分属双方。两名队员守中，一人守后，一人绕侧，其余根据旗点状态补位。 / Stage 60 m north and south of B before checking paths, sightlines and occupancy. A and C start on opposite sides. A central pair, a guard and a flanker leave reserves free to respond to flag pressure.
- **分路 / Lanes.** `squads.js` 将全域步兵分成四人小队。后续防线的进攻部署点按本路第二名地面成员的进度限速前移。`consolidation.js` 在全域争夺易手后可留下临时警戒组。 / Four-person squads take separate routes. On later lines, the attacking spawn advances at a bounded speed behind the second grounded arrival. Newly captured full-map Conquest flags can retain a rear guard.
- **感知 / Perception.** [`awareness.js`](../src/awareness.js) 错峰搜索，以约 15 Hz 刷新目视追踪。连续目视才估算部分提前量，失去视线后只保留短时位置记忆。`hearing.js` 记录声源发生处的粗略方位；开阔地枪声的可闻半径为 38 米，潜行配置缩至 13 米。遮挡降低可闻范围，静音设置不影响 AI。 / Staggered searches feed roughly 15 Hz visual tracks. Partial lead requires consecutive observations. Lost contacts leave short-lived positions; sounds leave coarse locations, not moving targets. Cover muffles the 38 m standard and 13 m Hush reports. Muting playback does not deafen AI.
- **难度 / Difficulty.** `engagement` 只在敌方步兵以玩家或其座驾为目标时应用所选档位。反应、提前量、散布和发射时保存的枪械伤害取同一档位。AI 互射和打击天线按标准档结算。 / Enemy infantry apply the selected level against the player or their vehicle. Reaction, lead, spread and the damage profile stored at launch use that level. AI duels and fire at links use Regular.
- **首次交火 / First contact.** 所有 6 对 6 玩法按队内槽位对 4 取余，分别增加 0、27、54 或 81 毫秒反应延迟。相同岗位不再因全局编号不同而有快慢之分。16 和 32 人编制已按四人组对齐，沿用原来的错峰顺序。 / All 6v6 modes stagger acquisition by 0, 27, 54 or 81 ms from the within-team slot modulo four. Matching roles no longer differ just because their global IDs differ. The already aligned full squads keep their original stagger.
- **交火 / Engagement.** `fireteams.js` 区分 AR-4、VX-9 和 S-82 的交战距离、连射与伤害。远距射手要停稳，受压或丢失目标会重新瞄准。定向射击前复核遮挡和友军。符合条件的近处队友在穿过玩家瞄准线前压低身体；头盔、枪口和命中体一起下降，仍有碰撞。 / Riflemen, close fighters and marksmen have distinct ranges, bursts and damage. Marksmen must settle at distance; pressure or lost sight interrupts aim. Directed fire rechecks cover and allies. Nearby allies can duck when crossing a clear player firing lane. Helmet, muzzle and hit volumes lower together; collision stays active.
- **追逐 / Pursuit.** `steering.js` 让瞄准中的 AI 持标者使用普通持枪速度。追兵只在已经盯住持标者、落后且没有受到压制时，利用点射间歇追赶。 / Aiming with the signal uses the normal AI weapon pace. Pursuers can close between bursts only when behind, tracking the carrier and free of pressure.
- **移动 / Routing.** `core.js` 的四邻接 A\* 在 2 米步兵网格上用二叉堆选点，检查完整连边。每显示帧近距最多处理一个步兵寻路任务，全域三个。障碍变化只刷新附近区域。`steering.js` 和 `maneuver.js` 负责让路、绕车与找掩体。 / Four-connected A\* uses a binary heap and checks whole edges on a 2 m infantry grid. Each frame budgets one close or three full-map infantry route jobs. Obstacle changes refresh nearby cells. Local steering handles yielding, vehicle avoidance and cover.

近距推进的守军依据上一条进攻路线分守两翼，受压时回到圈内。队形目标在墙内时，`steering.js` 为普通站位寻找邻近可走的格子，不挪动终端交互点。[`lane-clearance.js`](../src/lane-clearance.js) 按瞄准线和前进方向选择小幅侧移。人物仍有碰撞体，不能隔着队友射击。

In close Breakthrough, defenders watch the approach from opposite wings and move in under pressure. Close formations replace blocked posts with nearby walkable cells without moving interaction points. Allies take short sidesteps based on aim and travel direction. Their bodies still block shots.

近距两种推进的空闲警戒方向取对手实际集结点，和队色无关。岬角货场 C 的攻方与断舰湾 A 的守方分路部署，保留一路原有进场路线。存活单位不因换线改变位置。

In both close pushes, idle patrols face the actual opposing approach regardless of colour. Railhead C attackers and Shipbreak A defenders split their arrivals while keeping one file on the original road. Changing sectors never moves survivors.

### 指令、支援与重返战场 / Orders, support and re-entry

`orders.js` 的小队任务、`route-guide.js` 的个人路线、载具盘旋点相互独立。点按标记报告最后观察位置，长按 0.4 秒可请求至多两人提供 4.5 秒火力掩护。`cover-fire.js` 让他们瞄准固定区域，检查射界并消耗弹药。`squad-screen.js` 与 `frag-tactics.js` 让双方步兵投掷烟幕或破片弹，动作可打断。

Squad tasks, personal routes and aircraft orbit points are independent. A tap marks the last observation. A 0.4 s hold can assign up to two soldiers to cover a fixed area for 4.5 s, checking lanes and spending ammunition. Both teams throw real smoke or fragmentation grenades through interruptible actions.

[`radio-support.js`](../src/radio-support.js) 在战术地图上预览与确认时都检查支援点数、冷却、空域和友军范围（玩家 130 米或存活友军步兵 32 米）。补给、烟幕带、破障航线分别消耗 60 / 75 / 100 点，延迟 5 / 3 / 6 秒，共用 28 秒冷却。`breach-run.js` 按固定航线跳过受阻投放点，破拆指定掩体并压制暴露的敌军步兵和地面车组，不追踪目标或直接扣血。

Map support checks charge, cooldown, airspace and range both in preview and on confirmation (130 m from the player or 32 m from a live ally on foot). Supply, Screen and Breach cost 60/75/100 points, arrive after 5/3/6 s and share a 28 s cooldown. A breach run skips obstructed drops, opens designated cover and disrupts exposed enemy troops and ground crews without retargeting or direct damage.

`field-kit.js` 的医疗、工程、侦察和前哨共用一个跨重部署的冷却。`forward-post.js` 的前哨用 3 秒接通，预留玩家一次、小队两次增援。附近威胁会干扰它，敌军可在无人防守时占领 2.5 秒拆除。`reinforcement.js` 在确认时重新检查落脚点，成功部署才扣次数；选点被堵时要求重新选择。

Medic, Tech, Recon and Post share a cooldown across lives. A field post links in 3 s and reserves one return for the player and two for the squad. Nearby threats jam it; an uncontested 2.5 s overrun removes it. Re-entry rechecks space at confirmation, spends a use only on success and never silently substitutes another route.

`reentry.js`、`deploy-map.js` 与 `tactics.js` 共用主路和侧路坐标。侧路按地图、攻守和目标旋转原集结点，保持攻方 30 米、守方 25 米的集结半径。图上标的是区域，确认时再选落脚点：至少 4 米直行空间，有通往目标的路线，14 米内无敌兵，25 米内无直视的敌兵。选项绑定当前据点；受阻或已过线时不回退到基地。每次倒地，选路图和确认共用按阵亡次数、战线生成的选点序列。预览只按地形预估步程，选路时及每隔约 0.8 秒重算。不探测敌军、不读取移动车辆，也不消耗对局随机数。确认时以实际占位和威胁为准。

The re-entry map and spawn search share the same posts. Flanks rotate the approach by map, side and sector, preserving a 30 m attacking or 25 m defending radius. Pins denote areas. Confirmation checks for 4 m of forward clearance, a route to the objective, no hostile infantry within 14 m and no visible hostile infantry within 25 m. A blocked or expired flank cannot silently return the player to HQ. The preview and confirmation sample the same candidate cells for a given death count and sector. The map updates on selection and about every 0.8 s. It uses terrain only, without probing enemies, moving vehicles or the match random stream. Confirmation applies live occupancy and threats.

按钮上的距离是集结点到目标的直线距离。虚线步程沿导航路线算到目标，冲刺只算到首次进入交互圈。`sprintSeconds` 与实际移动共用步速、冲刺速度、体力消耗和恢复参数，假设满体力起跑、持当前武器、沿路无人阻挡。到点估时再加等待时间；抢修余量为断电倒计时减去到点估时和 3 秒操作。估时不锁定选项。

Post buttons show straight-line distances. The dashed route measures the walk to the objective, but the sprint estimate stops at first entry into its ring. `sprintSeconds` shares speed, drain and recovery constants with movement. It assumes full initial stamina, the current weapon and an unobstructed run. ETA adds the respawn wait. Repair margin subtracts ETA and a 3 s hold from the cut clock. These hints never block a choice.

`rescue.js` 在舰队决战、争夺、推进（含断电）、护送和夺运中开放救援。拖带逐步移动原伤员，不能穿墙；同一伤员只允许一人救治。队友到达并完成救援后，玩家可选择带着原有装备和弹药原地重返。`reentry.js` 展示过去 6 秒的实际损伤及受击时方向，不实时跟踪击倒者。

Broadside, Conquest, both Breakthrough rules, Escort and Signal Run support rescue. Dragging moves the original casualty against cover; only one helper can treat them. Once a teammate reaches and revives the player, returning in place with the same inventory is optional. The damage recap uses the last 6 s of actual losses and bearings at impact, not a live killer camera.

## 载具、空降与补给 / Vehicles, insertion and supply

[`resupply.js`](../src/resupply.js) 统一预览和领取判定。实战绿箱与阿特拉斯分别计时，间隔都是 12 秒。绿箱要求 2 秒未受击才治疗。橙烟空投一次领完。维修站和补给机每轮各补一匣普通弹，按实际补发数量分别限 2、3 发裂甲；离开范围或换弹不重置。自由靶场不限制绿箱和维修站。

The crate prompt and claim use one eligibility check. In team modes, green crates and Atlas have independent 12 s ammo clocks. Crates require 2 s without damage to heal. Orange drops are single-use. Stations and supply flights issue a standard magazine per slot per pulse, but only two or three Rift rounds respectively over their lifetime. Leaving or reloading does not restore the allowance. Free Range exempts crates and stations.

[`vehicles.js`](../src/vehicles.js) 定义 14 种底盘，`transport.js` 按规模、玩法和部署选择启用车辆。全域舰队决战、争夺、推进（含断电）、护送、回收和交锋中，每方有两辆 AI 接驳车、一辆坦克和一架武直。32 对 32 时各增加一辆暴雨火箭炮车。乘客来自步兵编制，乘车时不参与占点和救援。`formation-drive.js` 负责车组机动；`vehicle-pose.js` 与 `running-gear.js` 用车身姿态和履带接地点驱动车轮、履带和炮架。湿滑改变制动与侧滑，船身与海面共用 `swell.js` 的波场。

`vehicles.js` defines 14 chassis. Mode, scale and deployment determine availability. Full Broadside, Conquest, Breakthrough (including Blackout), Escort, Salvage and Skirmish run two AI shuttles, a tank and a gunship per side. At 32v32, each side gains a Squall rocket battery. Passengers leave the active infantry roster until disembarkation. Crew movement, suspension and running gear use hull orientation and track contacts. Wet surfaces affect braking and slip; hulls and water share a wave field.

每辆载具只有一份耐久、充能、热量和冷却状态。换座、重新上车、从车位重返都不刷新。赤鸢的驾驶席与火控席由玩家和 AI 分工；游隼的起飞、进场和离机返航共用 `jet-flight.js`。AI 炮手经 `gunnery.js` 分次观测、转动炮架，在发射时再检查射界。

Durability, charge, heat and cooldown belong to the hull and persist across seat changes, reboarding and bay re-entry. Kite hands the other seat to AI. Peregrine shares one flight model for take-off, approach and unoccupied return. AI gunners sample contacts, slew the mount and verify clearance at release.

### 火控与装甲 / Fire control and armour

- [`ordnance.js`](../src/ordnance.js) 将岩鲸、野牛的发射起点设在炮管转轴，按底盘姿态、俯仰限位和近处遮挡修正视差。高爆弹在首次接触或预设距离爆炸，穿甲弹必须实际撞击。`fire-control.js` 的 2× / 4× 瞄具按可见距离与弹种计算 8、16 m/s 横移刻线，不读取目标速度。 / Orca and Bison fire from the gun pivot, respecting tilt, elevation limits and obstructions. HE bursts on contact or at the set range; AP requires impact. The 2×/4× sight computes 8 and 16 m/s crossing marks from visible range and ammunition, not target velocity.
- `coaxial.js` 为岩鲸、野牛、赤鸢和磐蟹提供独立发热的副机枪。`pulse-field.js` 在延时脉冲抵达时复核距离和掩体。车毁后停止后续发射，已发射的弹药继续飞行。同一次多段技能至多记一次玩家命中，AI 机组另计。 / Four auxiliary guns have separate heat cycles. Delayed pulses resolve range and cover on arrival. Destruction cancels unlaunched beats, not shots already in flight. A multi-beat ability earns at most one player hit; AI crew credit is separate.
- `mountedLoss` 按开火时的武器、座位和目标装甲修正车载范围伤害。穿甲弹不走爆炸加成，雷幕与暴雨的火箭弹保留独立覆盖。裂甲直接瞄中车身优先；只有偏离时才用角度辅助，横向偏差上限 3.5 米。 / Mount and seat at release determine area damage against armor. AP skips the blast multiplier. Rainline and Squall rocket patterns are independent. A direct Rift silhouette hit takes priority; angular assistance is capped at 3.5 m of cross-track error.
- `armor.js` 的 `hullLoss` 排除友军伤害，重甲还会挡住普通枪弹。跳弹只产生声光。独立的 RIFT 裂甲仅对可见、有效的敌车耗弹；AI 专员需持续充能 1.18 秒。只有三款履带车按车身正、侧、后区修正穿甲弹与裂甲伤害，训练靶车除外。 / Friendly fire cannot damage hulls; small arms cannot chip heavy armour. Ricochets are cosmetic. RIFT spends a cell only on a valid visible hostile vehicle; AI specialists need a 1.18 s charge. Only the three tracked hulls apply front, side and rear modifiers to AP and RIFT, excluding the range dummy.
- `hull-fault.js` 处理地面与水面装甲的暂时故障：特定武器直接命中正面可减慢主炮回充，命中侧后方可削弱动力。`shroud.js` 施放车载烟幕，AI 会将 0.5 秒内的连续常规直击合并判断；`decoys.js` 允许四种飞行器在高度至少 4 米时释放干扰弹，阻断裂甲锁定 3.2 秒，不挡实体弹。`wreck-motion.js` 的残骸二次撞击不重复结算伤害和积分。 / On armoured land and water vehicles, qualifying frontal hits slow recharge; side and rear hits impair drive. AI armour counts direct hits from regular mounted fire over 0.5 s when deciding to screen. All four aircraft can release flares at 4 m or higher to interrupt RIFT for 3.2 s, not stop projectiles. Secondary wreck impacts do not repeat damage or score.

### 连续覆盖 / Rocket salvos

[俯瞰瞄具](../src/salvo-sight.js)由雷幕和暴雨共用。右键把主相机切到 108 米高、正北朝上的俯视位置。开火前 WASD 改变落区中心，短按先移动落点，长按镜头跟随；变焦不改变地面坐标。镜头不读取鼠标位置或战术地图标记。步兵停在炮架旁，炮车独立制动。左键按下时提交整组坐标。提交后 WASD 只移动观察镜头，F 回到原落区。

Both launchers use the same north-up sight. RMB puts the main camera 108 m above the scene. WASD nudges the impact zone before the camera follows. Zoom preserves the world points. Neither cursor position nor a map pin selects the destination. The soldier stays put and the vehicle brakes. LMB commits the group on press. WASD then moves only the camera; F reframes the strike.

[雷幕](../src/rainline.js)把集中或沿线覆盖转换为十二个世界坐标。扫射长 22–84 米，短线以中点为准扩展。整组通过射程和炮口净空检查后才开始装填、记一次出手。每枚独立计算发射时刻和弧线。提交后关闭视图不影响后续发射。[画面叠层](../src/downlink.js)把预计落点投影到实景上，虚线勾画爆炸圆的外缘。实际碰撞后改画真实爆点，屋顶遮挡或目标移动都会影响命中。

Rainline generates twelve world points for a cluster or a 22–84 m sweep. Short strips expand about their midpoint. A range or muzzle failure rejects the entire order before any charge or statistics change. Each rocket has its own clock and arc. A committed rack finishes firing autonomously. The overlay projects the planned points and outlines the union of blast circles. Actual collision points replace the estimates. Roofs and target movement affect the result.

暴雨的四枚重型火箭与雷幕共用 [barrage.js](../src/barrage.js) 和 [pulse-field.js](../src/pulse-field.js) 的分步碰撞及伤害结算。AI 需要两个新鲜目击报告或一份地面载具报告，发射前复查友军位置。每枚命中按实际扣减的步兵生命、车体或天线耐久计伤；同一枚击中多个目标只算一枚有效，整个指令最多增加一次个人命中。炮车在齐射中被毁只取消未发出的火箭。

Squall uses the same per-tick sweeps and blast resolution for its four heavy rockets. AI requires two recent sightings, or one of a ground vehicle, and rechecks allies before launch. The drone counts health and durability actually removed. A rocket that damages several targets counts once, and one order adds at most one personal hit. Destroying a battery cancels only its unfired tubes.

### 航路与落点 / Routes and landings

全域分路对局开局空降前，[`canopy.js`](../src/canopy.js) 的 `approachRun` 从所选路和目标反推离机点，考虑雨中偏移、自然滑翔至全速滑翔的落地区间和俯冲落点。候选航路会在实际地图上试飞，检查下降通路与落地后的行走空间。非推进模式还优先避开开局车道。起点在地面上方 42 米，离机后由玩家操纵。落点、剩余时间和松键展翼提示来自状态副本，预测不移动角色。高速接地消耗体力，非靶场还会受伤。

Before a full-map lane insertion, `approachRun` tests release positions against the selected objective, rain drift, the strip between idle and full glide, and the dive endpoint. Shortlisted runs test descent and walk-out clearance against the map. Outside Breakthrough, they also favour clearance from opening traffic. Players steer after release at 42 m above ground. A copy of the glide state predicts touchdown, time left and flare warnings. Hard landings cost stamina and, outside the range, health.

`air-section.js` 为随行队员单独预留落点，受阻时从当前位置改道。`airlift.js` 让鱼鹰乘客使用同一角色完成登机、乘舱、出舱和落地，离机前复查通路。另有独立的定时补给：`flight.js` 与 `airdrop.js` 每 65 秒交替飞向东、西投放点。未领补给不叠箱，落点有人或车辆时延后启用碰撞。

Squadmates reserve individual landings and can divert from their current position. Osprey keeps the same actor through boarding, transit, departure and touchdown, rechecking clearance at release. Scheduled supply flights are separate from radio calls: passes alternate east and west every 65 s. Unclaimed cargo never stacks; occupied landing sites defer collision.

## 从资源到画面 / From assets to pixels

[`art.js`](../src/art.js) 的 `artFiles()` 列出 66 项战场资源：44 个 GLB（28 个工作间模型、16 个扫描模型）、两张天空全景和十组双贴图。[`check-art.mjs`](../scripts/check-art.mjs) 还检查界面预览、手册截图、音乐和电台，合计 110 项；该数字不是首屏请求数。

The battlefield manifest contains 66 assets: 44 GLBs (28 workshop models and 16 scans), two sky panoramas and ten texture pairs. The art checker also covers previews, guide images, music and radio. Its 110 entries are not a launch request count.

[模型工作间 / Model workshop](../tools/art/) 将遮蔽烘入顶点色，按关节与材质合并网格。`lead.glb`、`operator.glb`、`patrol.glb` 分别含 137,454、29,766、3,171 个三角形。这里按文件内每个网格图元计一次，不含外挂装备，也不是每帧绘制量。

The offline workshop bakes occlusion into vertex colours and merges meshes by joint and material. The deployment, near and distant character files contain 137,454, 29,766 and 3,171 triangles respectively, counting mesh primitives once per file. These exclude separate equipment and are not per-frame draw totals.

### 加载与预热 / Loading and warm-up

`launch.js` 与部署菜单从 `sorties.js` 读取同一份简报。精选行动优先于地图参数和本地偏好。预览图或预览模块缺失时仍可出击。在线首次打开时，若必需模块未载入，1.1 秒后重载一次；重载失败显示手动重试。

The early preview and deployment menu share a briefing. A named sortie takes precedence over the map parameter and saved region. Missing preview art or its optional module does not block play. On an initial online navigation a failed game module triggers one reload after 1.1 s, then manual recovery.

入口预载四个依赖较深的模块，低优先级预取四个大模型。`asset-stream.js` 在 HTTP/2 或 HTTP/3 下最多同时处理 24 项，其他或未知协议为 6 项；响应按完成顺序解码，最多同时解码 6 项。模型或贴图遇到未指定等待时长的 502、503 或 504 时，仅该项在 750 毫秒后重试一次。首个未恢复的错误中止其余下载。`terrain-fields.js` 尝试在工作线程生成地表分布和降雨高度，来不及或不可用时用同一算法在本地生成。

The page preloads four deep modules and starts four large models at low priority. The asset queue handles 24 jobs over HTTP/2 or HTTP/3, six otherwise, with at most six decodes in response-completion order. A model or texture returning 502, 503 or 504 without a Retry-After header retries once after 750 ms. The first unrecovered error aborts outstanding downloads. Terrain and rain grids use a worker when ready, otherwise the same deterministic function on the main thread.

[`staging.js`](../src/staging.js) 在部署前预热世界、第一人称武器和整备特写三套场景，期间准备声音与界面图层。随后正射测绘战术地图，提交几何缓冲，并在实际视角绘制合成帧。访问过的地图保留静态场景，按战区大小缓存导航与底图。首次切换到未预热的阴影组合时保留画面、显示进度，避免直接进入未编译的场景。

Before deployment the client warms world, weapon and portrait scenes, prepares audio and HUD layers, surveys an orthographic map, uploads geometry and primes the composite at the spawn angle. Visited maps cache static layers, navigation and charts by extent. The first switch to an unwarmed shadow configuration keeps the last frame visible behind progress.

### 可见性、照明与天气 / Visibility, light and weather

`world.js` 按地图组织静态场景，植被与扫描道具按实例合批。裁剪静态物体、植被和载具时保留阴影可能进入画面的物体。`fleet-detail.js` 按车身投影、相机空间深度、焦距与雾估算画面占比；有远景替身的载具低于屏高 4.2% 时简化，回到 5% 才恢复。玩家座驾始终使用精细模型。显示裁剪不移除碰撞或 AI。海面镜像只遍历远岸子场景，近处反射另在屏幕空间补充。

Maps batch static geometry and instance foliage and scanned props. Visibility includes off-screen casters whose shadows can reach the view. Fleet detail uses projected hull bounds, view-space depth, focal length and fog. Vehicles with a proxy switch down below 4.2% of view height and back at 5%; the occupied rig stays detailed. Culling never removes simulation or collision. The sea mirror draws a coastal subscene, with nearby reflections added in screen space.

`daylight.js` 提供午后、日落两套光照，不是连续昼夜循环。`weather.js` 可固定晴雨或以对局时间循环 165 秒雨带。天空、雾、海面、降雨和环境声共享天气。黄昏时 `line-power.js` 按最近供电终端让街灯和窗灯逐段熄灭，保留独立的跑道、应急和车载灯。

Afternoon and sundown are selectable profiles, not a day-night cycle. Weather can stay clear or rainy, or run a 165 s front on match time. Sky, fog, sea, rain and ambience share weather state. At dusk, terminal cuts propagate to nearby mains-powered lights and windows while runway, emergency and vehicle lights remain independent.

[`cinema.js`](../src/cinema.js) 在 WebGL 2 高与均衡档使用多重采样颜色和深度，半分辨率计算环境遮蔽与光束，再合成反射、辉光、调色与检视景深。高档像素倍率上限 1.5，均衡、性能档分别按 1920×1080、1366×768 的像素预算缩放三维画面，文字和输入仍用 CSS 像素。性能档跳过动态阴影与战场后处理。

On WebGL 2, High and Balanced resolve multisampled colour and depth, compute ambient obscurance and shafts at half resolution, then composite reflections, glow, grading and inspection focus. High caps pixel ratio at 1.5. Balanced and Performance budget the 3D buffer at 1920×1080 and 1366×768 pixels, leaving text and input in CSS pixels. Performance bypasses dynamic shadows and battlefield post-processing.

第一人称武器和整备特写使用独立相机。`optic.js` 只在镜片边缘模拟反光，保留中心瞄准图像。`impact-view.js` 按材质和入射角生成飞屑，`strike-marks.js` 将弹痕裁到实际表面，避免贴花越过墙边。

Weapon and portrait views use separate cameras. Lens reflections stay clear of the optical centre. Surface and incidence angle shape impact debris; marks clip to the struck face instead of extending past wall edges.

[naval-view.js](../src/naval-view.js) 用独立相机和裁剪视口渲染舰射及炮架小窗。它与主视图共用海岸子场景和现有弹体。绘制后恢复阴影、视口与反射状态，不改变主相机、听音点或模拟时钟。

The director renders the launcher or ship feed using a second camera and a scissored viewport. It reuses the coastal subscene and live projectiles, restoring shadows, viewport and reflection state without moving the main camera, listener or match clock.

## 反馈、声音与战报 / Feedback, sound and debrief

`field-display.js` 按装备和瞄准状态精简提示。准星指向 50 米内无遮挡的友军至少 0.1 秒后才显示身份。`feedback.js` 按目标分别合并 0.58 秒内的连续伤害，同时保留最多三个来袭方向，转身时方位仍指向原处。`commendations.js` 以实际事件计分，短时连杀和单次出击战绩分开；同一显示帧只播放优先级最高的确认音。

The field display reduces prompts by equipment and aim state. Friendly identification requires 0.1 s of unobstructed aim within 50 m. Damage totals accumulate independently per target within 0.58 s. Up to three incoming bearings stay anchored in world space through turns. Awards distinguish timed chains from life streaks. Only the highest-priority confirmation sounds each frame.

`audio.js` 使用 Web Audio，用户操作后启用，暂停时挂起。`combat-audio.js`、`foley.js` 和 `motor-audio.js` 合成枪械、接触与动力声；本地枪声按现场墙面和材质取至多两道早期反射。`coast-audio.js` 按海岸位置、天气和交火状态调节背景。`dispatch.js` 从一条本地录音截取 16 条战况和 9 条小队语音，按优先级和冷却播报，不排队补播；`reports.js` 提供中英字幕。

Web Audio starts on a user gesture and suspends on pause. Combat, foley and motor modules synthesize effects. Local shots can produce two early reflections from nearby surfaces. Coastal ambience responds to location, weather and combat. Dispatch selects 16 operational and nine squad calls from one recording by priority and cooldown, never queueing stale reports. Captions are Chinese and English.

[`music.js`](../src/music.js) 的 `CueDirector` 只在关键推进、受挫、逆转、收官与胜负等变化时触发《北行》，自由靶场不播放配乐。六段本地 Ogg Opus 乐句不循环，常规触发间隔至少 27 秒；逆转可打断本次铺垫，结算优先。全域推进或断电奇袭进入最后一线才按需加载 `crest` 声部，赶不上起拍就不插入。

`CueDirector` reacts to pivotal pushes, setbacks, reversals, closing pressure and results. Free Range has no score. Six bundled _Northbound_ Ogg Opus phrases play once, with ordinary cues at least 27 s apart. A reversal can interrupt its build-up; results take priority. The optional `crest` layer loads only on the final line of full Breakthrough or Blackout and is skipped if late.

舰队决战按需载入 `undertow`。已命中、在途和 3.84 秒内可完成引导的数量足以决胜时才有机会触发。雷幕开火、尾啸、爆炸由各枚弹体驱动，退出遥控时只收掉无人机和终端声，不消除仍在场上的弹体声音。

Broadside loads `undertow` on demand. The decisive cue considers scored hits, missiles in flight and links due within 3.84 seconds. Individual projectiles drive launch, approach and impact audio. Exiting a feed closes the handset and rotor channels, not the world’s rockets.

终局不会因开局已是加时就播放配乐。剩余 9.15 秒才触发收官乐句，结算优先。打断终端操作的 `cutout` 提示音受命中音效开关控制。

Last Light bypasses the opening overtime cue. Its final phrase waits until 9.15 s remain. Results take priority. The `cutout` confirmation respects the hit sound setting.

### 战局与受击回看 / Match and hit replay

`pause-report.js` 只读当前任务和个人统计。[`battle-trace.js`](../src/battle-trace.js) 通常每 0.5 秒、终局每 0.1 秒及关键事件采样，用整数数组按分米存储位置。每次抢修按实际操作时长画斜坡，交接后从零开始。[`trace-chart.js`](../src/trace-chart.js) 按当时的烟幕、墙体和封板、路障、箱垛的移除时刻绘图。倒地、换乘和重部署之间不连线。战报只在内存中保存至重开或返回菜单，不重跑 AI，也不录屏。

The pause report reads existing objectives and counters. The trace samples every 0.5 s, every 0.1 s in Last Light, and at key events. Typed arrays store positions in decimetres. Each repair ramp covers the actual hold and resets on handover. The chart uses recorded smoke, wall footprints and opening times of seals, barriers and crates. It never interpolates through deaths, transfers or redeployments. Replay stays in memory until restart or return to menu, without capturing video or rerunning AI.

重部署只显示受击时的粗略方位。另一个来源相隔至少两个八分区、该方向合计伤害至少 8 点才画第二条弧线。精确射击点或爆心仅用于赛后受击回看。[`debrief.js`](../src/debrief.js) 仅回看本次生命最后 6 秒，按血条前后的整数差显示损失，保留实际伤害用于判断交叉火力。

Redeployment uses bearings at impact. A second arc needs another source at least two compass sectors away and at least 8 damage from that sector. Exact firing points or blasts appear only after the match. Hit review covers up to 6 s of the current life. Losses match the change on the integer health display. Crossfire checks use unrounded damage.

## 重置、保存与发布 / Reset, persistence and delivery

`startMatch` 重新布置车队并重置武器状态。`world.reset` 恢复闸门、箱垛、油桶和路障，清空空投、车辙和碎屑。弹丸、脉冲、手雷、烟幕和残骸不会跨局保留。

`startMatch` repositions the fleet and resets weapons. `world.reset` restores gates, stacks, drums and barriers and clears air drops, tracks and debris. Rounds, pulses, grenades, smoke and wrecks never carry into a new round.

`localStorage` 使用 `frontline.` 前缀。`settings.v2` 保存设置；`record.v2` 保留原 6 对 6 争夺纪录，其余按规则、攻守和规模追加适用后缀，例如 `record.v2.blackout.-1.v32`。`region.v1`、`size.v1`、`garage.v1`、`skins.v1`、`field.v1`、`merits.v1` 分别保存地图、规模、装备与配置、涂装、支援类型和单局功勋最佳值。存储不可用时，设置或结算界面会提示。

Browser keys share the `frontline.` prefix. `settings.v2` stores preferences. The unsuffixed `record.v2` preserves 6v6 Conquest; other records add rule, side and size where applicable. The v1 keys above store region, scale, loadout and builds, finishes, field kit and single-round merit bests. Settings and results report unavailable storage.

终局分地图和攻守保存，如 `frontline.record.v2.lastlight.-1.shipbreak`。守方亲手修复才更新 `bestClear`，单位为秒。 / Last Light records are separate for each map and side. Only a personal repair updates the defender’s `bestClear` time in seconds.

[实测记录](PLAYTEST.md)分开记录同一开局的模拟对照、受控地图检查和真实键鼠走位。模拟用第六名 AI 替换玩家，不写入正式对局逻辑或生涯记录。

The [playtest record](PLAYTEST.md) separates paired simulations, controlled map checks and keyboard/mouse play. The sixth AI replaces the player only in the close-map simulation harness, outside the shipped round and career logic.

GitHub Pages 从 `main` 根目录提供静态文件，无需构建或运行时 CDN。发布时同步 `src/config.js` 的 `VERSION`、`BUILD` 与入口、本地模块和资源 URL 的修订号。[本地启动器](../scripts/start_server.py) 使用 HTTP/1.1，要求浏览器重新验证缓存。

GitHub Pages serves the `main` root without a build or runtime CDN. Releases update `VERSION` and `BUILD` alongside revisions in entry, module and asset URLs. The local HTTP/1.1 launcher requests cache revalidation.

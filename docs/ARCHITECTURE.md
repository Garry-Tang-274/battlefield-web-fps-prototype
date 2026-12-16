# 架构说明 / Architecture

## 从输入到命中 / From input to impact

`index.html` 提供部署、HUD、暂停、设置、重部署和结算界面。`src/game.js` 拥有唯一的对局状态机、玩家状态与运行循环；没有服务端游戏逻辑。

`index.html` contains deployment, HUD, pause, settings, redeployment and results. `src/game.js` owns the match state machine, player state and loop. There is no server-side game simulation.

| 模块 / Module                                                                                       | 职责 / Responsibility                                                                                                 |
| --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `config.js`, `look-input.js`                                                                        | 发行标识、默认值、输入与视角 / Build ID, defaults, input and view angles                                              |
| `core.js`                                                                                           | 可独立测试的碰撞、射线、导航、库存和占领规则 / Testable collision, ray, routing, inventory and capture rules          |
| `world.js`, `scenery.js`, `outpost.js`, `interiors.js`                                              | 碰撞布局、静态合批、港区与室内陈设 / Colliders, batching, port and interiors                                          |
| `ground.js`, `nature.js`, `atmosphere.js`, `horizon.js`, `sea.js`, `squall.js`                      | 地貌、植被、天空与照明、远景、海面和降雨 / Terrain, vegetation, sky and lighting, coastal landmarks, water and rain   |
| `asset-stream.js`, `art.js`, `actors.js`, `weapon-view.js`                                          | GLB 与材质、角色骨架、部署特写、第一人称前景 / Asset loading and finishes, articulated rigs, portrait and view models |
| `staging.js`, `cinema.js`                                                                           | 预热、地图测绘、景深和后处理 / Warm-up, map survey, focus and compositing                                             |
| `flight.js`, `airdrop.js`                                                                           | 运输机航线、空投时序、伞面与落点 / Flight path, drop schedule, canopy and landing                                     |
| `tracks.js`                                                                                         | 鞋印、轮胎压痕与淡出 / Footprint and tyre-track geometry and fading                                                   |
| `effects.js`, `audio.js`                                                                            | 碎片、粒子、痕迹与空间声场 / Debris, particles, decals and spatial audio                                              |
| `maps.js`, `theatre.js`, `districts.js`, `breakwater.js`, `railhead.js`, `floodgate.js`, `gates.js` | 三图布局、路桥、侧闸与外围地标 / Layouts, roads, bridges, side gates and outer districts                              |
| `weather.js`, `swell.js`                                                                            | 雨带、风浪与船身共用的海面 / Squall timing and one wave field for the sea and hulls                                   |
| `fleet.js`, `vehicles.js`, `aviation.js`, `running-gear.js`, `windscreen.js`                        | 车辆与飞行、运动部件与驾驶视野 / Driving, flight, animated parts and cockpit views                                    |
| `command-view.js`, `peregrine-view.js`, `jet-flight.js`                                             | 双席视角、独立炮塔和战机飞行 / Tandem cockpits, independent turret and jet flight                                     |
| `walker.js`, `littoral-view.js`, `vehicle-camera.js`                                                | 机甲步态、水翼和避障跟拍 / Walker gait, foils and obstruction-aware orbit                                             |
| `canopy.js`, `air-section.js`, `airlift.js`                                                         | 滑翔、落点预测、编队进场与后舱接驳 / Glide, landing forecast, squad entry and ramp transfers                          |
| `drive-powers.js`, `pulse-field.js`, `armor.js`                                                     | 充能、延时技能与装甲判定 / Charge, timed effects and armour rules                                                     |
| `squads.js`, `awareness.js`, `steering.js`, `formation-drive.js`                                    | 分队调度、局部感知、步兵与载具路线 / Squad orders, local awareness, infantry and crew movement                        |
| `headworks.js`, `objectives.js`                                                                     | 据点设施、边界与旗帜 / District landmarks, boundaries and flags                                                       |
| `transport.js`, `tactics.js`, `modes.js`, `mission-props.js`                                        | 接驳、部署、战术、任务规则及道具 / Shuttles, spawns, tactics, rules and mission props                                 |
| `escort.js`, `salvage.js`, `operation-view.js`, `relay-view.js`                                     | 移动航标、供能站与携带物 / Moving drones, relays and cargo                                                            |
| `orders.js`, `order-wheel.js`, `route-guide.js`, `field-kit.js`                                     | 集结与任务、轮盘、个人路径和支援站 / Orders, command wheel, personal route and field kit                              |
| `reinforcement.js`, `deploy-map.js`, `rescue.js`                                                    | 重部署条件、选点和救援 / Spawn eligibility, live map and revival                                                      |
| `movement.js`, `body-motion.js`, `hand-motion.js`                                                   | 步兵移动、全身与手部姿态 / Locomotion, body and hand poses                                                            |
| `commendations.js`, `feedback.js`, `merits.js`                                                      | 战绩计分、命中反馈与解锁条件 / Awards, hit feedback and finish unlocks                                                |
| `battle-trace.js`, `debrief.js`                                                                     | 轨迹采样、事件索引与结算回放 / Tracks, event index and post-match replay                                              |
| `music.js`, `motor-audio.js`, `foley.js`                                                            | 事件配乐、引擎与拟音 / Event score, engines and foley                                                                 |
| `locker.js`, `finishes.js`, `ui.js`, `match-ui.js`, `tactical-map.js`                               | 整备、外观、HUD、战术地图、设置和成绩 / Locker, paints, HUD, map, settings and records                                |

## 120 Hz 模拟，按显示帧读取鼠标 / 120 Hz simulation, render-frame mouse input

物理以 `1/120 s` 固定步长运行，每个显示帧最多追赶 12 步。鼠标位移是距离，不乘帧时间、不按单个事件硬截断；显示帧在物理更新之前一次性消费全部输入。暂停、失焦和鼠标锁定切换会清除未消费的输入。

Physics runs at `1/120 s`, with at most twelve catch-up steps per display frame. Mouse input represents displacement: it is neither multiplied by frame time nor capped per event. Each display frame consumes the entire input batch before simulation. Pause, focus loss and lock transitions clear pending input.

桌面优先请求 `unadjustedMovement` 原始输入；仅在浏览器报告不支持该选项时改用标准输入并给出提示。拒绝锁定鼠标时显示可选的窗口操作，不自动改换控制方式。窗口拖动使用 `clientX/Y` 坐标差，避免相对位移的重定位跳变。镜头不随甩鼠额外侧倾。

Desktop input prefers `unadjustedMovement`. Only an unsupported-option error retries standard input, with a visible message. A denied lock offers explicit windowed controls rather than silently switching. Windowed dragging uses `clientX/Y` differences to avoid recenter deltas. Turning does not add camera roll.

侦察车的车外镜头从车载视点向后做带半径的碰撞检测，遇墙立即缩短，离开后平滑回到跟随距离。相机偏移不写回鼠标方向。准星与命中反馈投影到车载视点的视线交点，车外镜头不改变判定起点。

The scout chase camera sweeps a padded segment behind the on-board viewpoint. It retracts at walls and eases back out without changing mouse angles. The reticle and hit feedback project the point traced from the on-board viewpoint, not from the exterior camera.

跟拍镜头单独保存水平角、仰角和变焦。遇阻先缩短距离，再提高机位，空间不足则暂时回到座舱。地图光标、轮盘和跟拍各自消费鼠标位移，退出后不把积累的位移加到玩家视角。

The tracking camera stores its own azimuth, elevation and zoom. It shortens the boom, then looks for a higher eye point, reverting to the seat when enclosed. The chart cursor, command wheel and tracking camera consume their own mouse deltas without passing them back to the player view.

## 碰撞与战斗共用遮挡 / Collision and combat share occlusion

角色使用圆柱近似的水平圆形碰撞和垂直支撑检测；水平移动分段，避免高速穿过薄墙。建筑的墙与门楣分别建模，门洞是真正的通路。车身移动与旋转按朝向矩形的四条分离轴检测墙体；步兵与射线看到的是随车辆更新的轴对齐包围盒。地坪、停机坪和室内高度由 `surfaceHeight` 统一提供。

Characters use horizontal circle collision with vertical support checks. Horizontal substeps prevent tunnelling through thin cover. Walls and lintels have separate colliders, leaving real doorways. Scout translation and rotation use a four-axis separating-axis test against the walls. Infantry and rays see an updated axis-aligned vehicle box. The range, helipad and interior elevations share `surfaceHeight`.

射击先求最近环境交点，再比较头部和身体命中体，前方墙壁和友军会挡住射线。AI 的感知和射击也查询遮挡，不再用概率直接扣玩家生命。随机性用于枪口散布，而命中取决于实际射线。

Gunfire finds the nearest environment hit, then compares head/body hit volumes. Walls and friendly units stop the ray. AI perception and shooting also use occlusion; randomness changes aim spread rather than directly deducting player health.

手雷沿每个时间步的完整线段做带半径的碰撞检测，应用重力、法线反弹和地面摩擦。爆炸按距离与遮挡结算伤害，爆炸桶可连锁。视觉曳光不改变即时射线的命中规则。

Grenades sweep their radius along each step's complete segment, with gravity, normal-based bounce and ground friction. Explosions apply distance falloff and occlusion; barrels can chain. Visual tracers do not alter hitscan resolution.

## 载具状态与计分 / Vehicles and scoring

每辆车只有一份耐久、主攻能量、技能充能和冷却。换座或重新上车不会刷新这些数值。赤鸢的驾驶席与火控席各有动作表，切换时由 AI 接管另一席。火控席的盘旋点保存在载具上，不覆盖步兵集结点。游隼的起飞、巡航、进场、降落与离机后的自动返航共用同一套飞行更新。

A vehicle owns one health, energy, charge and cooldown state. Seat changes and re-entry retain it. Kite has two action sets and hands the other seat to AI. Its orbit marker belongs to the vehicle, separate from the infantry rally. Peregrine uses the same flight step for launch, cruise, approach, landing and unoccupied return.

玩家、队友和敌军的载具伤害统一经过 `hullLoss`。重甲忽略普通射击；裂甲需要有效的可见敌车。延时脉冲在生效时复核距离与遮挡。一次技能无论触发多少段，最多增加一次玩家命中；AI 副驾单独计数。载具被毁或重生时，已飞出的脉冲继续生效，该次技能余下未发出的脉冲取消。

All hull damage passes through `hullLoss`. Heavy armour ignores ordinary shots. Rift requires a valid, visible opponent. Delayed pulses resolve distance and cover when they arrive. A multi-beat ability contributes at most one player hit; AI crew hits are separate. Destroying or replacing a vehicle cancels the remaining beats but leaves pulses already in flight intact.

## AI 与据点 / AI and objectives

三张地图共用近距（边长 166 米）和全域（边长 640 米）边界。地形高度供渲染、移动和遮挡共用，16 米网格索引缩小碰撞查询范围。全域争夺、推进、护送、回收和交锋中，每方两辆接驳车、一辆坦克和一架武直。乘客来自步兵名单，在车上不参与占领与救援，卸载后才重新进入步兵模拟。

All three maps use a 166 m or 640 m square. Drawing, movement and occlusion share terrain heights. A 16 m spatial index narrows collision queries. Full Conquest, Breakthrough, Escort, Salvage and Skirmish run two shuttles, one tank and one gunship per side. Passengers belong to the infantry roster and rejoin infantry, capture and rescue logic only after disembarking.

鱼鹰用同一角色依次表现上坡道、乘舱、出舱、空中和落地状态。出舱前重新检查该成员的通路。空降队员预留各自的落点，地面被占用时从当前位置重新规划。玩家的落点预报在运动状态副本上执行滑翔步进，不触发动作、声音或积分。

Osprey uses the same actor through boarding, transit, release, glide and touchdown. The departing member’s corridor is rechecked at release. Each gliding rider reserves a landing and can divert from the current position if it becomes occupied. The player landing forecast steps a copy of the glide state without triggering action, audio or score events.

全域步兵以四人小队分路。指挥逻辑分配路线与任务，近处的接敌信息只在队内短时共享。改路和增援只更新任务，不移动角色。前沿部署点跟随本路第二名抵达的地面成员逐步前移；落单的先行者或飞越据点的飞机不能把整队出生点直接带到前线。

Full-map infantry split into squads of four. Each squad receives a route and task and briefly shares nearby sightings. Route changes and relief orders change goals, never positions. An attacking forward post follows the second grounded arrival on its lane at a bounded speed, so a lone scout or flyover cannot move a whole spawn wave.

AI 分批更新感知，使用四邻接 A\* 网格绕障碍。优先队列采用二叉堆；近距每个显示帧最多计算一条新路径，全域最多三条。双方会进攻据点、交火、换弹和重生；受压时可寻找附近能遮蔽来袭方向的掩体。

AI staggers perception and navigates a four-connected A\* grid. A binary-heap queue limits path-selection cost; each display frame computes at most one new path in close play or three in full play. Both teams attack objectives, engage, reload and respawn. Under fire they can seek nearby cover that occludes the attacker.

据点进度为 `[-1, 1]`，分别对应红、蓝两方，翻转前先中立化。近距争夺中双方在场时暂停，全域争夺的七个据点则按人数差推进，平手暂停，控制更多据点会消耗对手增援。全域推进改用九区布局，每次只更新当前防线的三个据点。双控连续满 12 秒才进入下一线；失去双控清零。换线只更新任务和时间，不重置存活单位或在途载具。

Capture progress spans `[-1, 1]`, red to blue, passing through neutral. In close Conquest a contested point freezes; on the seven-flag full map the local lead drives progress and ties stall. Holding more flags drains enemy tickets. Full Breakthrough uses nine districts and updates only three flags at a time. Holding two continuously for 12 s advances the line; losing the second resets the hold. Advancing updates tasks and time without resetting survivors or vehicles in transit.

寻路检查整段通路，而不只看网格节点。移动侦察车参与当前查询。两次寻路之间，AI 根据车身朝向、前进或倒车速度提前侧移，贴身时沿较浅的接触面分离。木箱破碎、油桶消失、空投落地或领取时，只刷新附近的节点和连边。脚步声和两条腿的摆动根据实际位移同步。

Routes check whole edges, not just endpoints. The scout participates in the current route query. Between path updates, AI agents sidestep based on the car's orientation and signed speed, then separate along the shallowest contact face if needed. Broken crates, destroyed drums and landed or claimed supplies invalidate only nearby nodes and edges. Footsteps and leg cycles advance by actual distance travelled.

第一人称身体和全身投影使用同一套步态。脚落地时读取靴子的世界坐标，后轮则连接相邻两次采样的轮胎边缘。脚印和车辙共享一个最多容纳 1,536 处印迹的循环缓冲，按地表、天气和对局时间控制深浅与消退。

The visible body and full shadow share a gait. Each step samples a boot transform at contact; each rear tyre joins successive tread edges. A single circular buffer stores up to 1,536 prints and tread segments. Surface, weather and match time control strength and fading.

## 空投与重置 / Supply and reset

运输机与补给箱共用对局时间和航线函数。每 65 秒换一次航向，在东侧停机坪和西侧潮汐站轮换投放。未领取时不在同一地点叠箱；有人或车辆占据落点时，暂不插入实体碰撞。重开时复原木箱、油桶和载具，清除空投、投掷物与碎片。

The aircraft and cargo share match time and the same flight curve. Passes alternate every 65 seconds between the eastern helipad and the western tidal station. Unclaimed cargo does not stack; collision is deferred while a player, bot or vehicle occupies the site. Restart restores cover, drums and vehicles, and clears supplies dropped from the air, throwables and debris.

## 从模型到一帧画面 / From asset to frame

[离线工具](../tools/art/)把多角度遮蔽烘焙进顶点色，按转轴、材质合并后输出压缩 GLB。运行时共享已解码的网格和贴图。部署角色、近景士兵、远景士兵分用三套网格，各自 GLB 文件中的三角形数为 136,422、28,778 和 3,171，不含另挂的装备。树叶、草与扫描道具使用实例批次，细节切换只更新有效实例。

The [offline workshop](../tools/art/) bakes multi-view occlusion into vertex colours, merges by pivot and material and exports compressed GLBs. The game shares decoded meshes and textures. The deployment, near and distant character GLBs contain 136,422, 28,778 and 3,171 triangles respectively, excluding separately attached equipment. Instanced scans and foliage compact active transforms as detail changes.

入口预取四个依赖较深的模块，并以低优先级请求首批中的四个大模型。`asset-stream.js` 在 HTTP/2 和 HTTP/3 下最多并行处理 24 项，其他或未知协议为 6 项。下载完成就可排队解码，不等清单里排在前面的慢文件。最多同时解码 6 项；首个错误会取消其余未完成的下载。脚本下载失败时，入口本身仍能显示重试按钮。

The entry preloads four deep modules and gives four large first-batch models a low-priority head start. `asset-stream.js` handles up to 24 items over HTTP/2 or HTTP/3 and six on other or unknown transports. Completed responses enter the decode queue in arrival order. No more than six assets decode at once. The first failure aborts outstanding downloads. The page can offer a retry even when a script fails to load.

首局部署前分批预热材质、提交模型缓冲、正射测绘战术地图，并让浏览器先绘制一遍瞄准和受击图层。高与均衡档在 WebGL 2 上用多重采样颜色和深度，半分辨率计算环境遮蔽和光束，再合成路面积水倒影、调色及检视景深。近海反射只绘制远景图层，与主场景共用相同数量的灯光，避免第一次看向海面时编译新着色器；护目镜在部署菜单按天气捕获一次立方体反射。性能档跳过动态阴影和战场后处理。第一人称前景和部署特写各有独立相机，不回写玩家朝向。

Before deployment, the client warms materials in batches, uploads geometry, surveys a top-down tactical map and paints the aim and damage overlays. On WebGL 2, High and Balanced resolve multisampled colour and depth, compute ambient obscurance and light shafts at half resolution, then composite road reflections, grading and inspection focus. Coastal reflections draw only the horizon layer but keep the same light counts as the main scene, avoiding shader variants on the first turn toward the sea. The portrait visor uses a cube capture refreshed on weather changes. Performance bypasses dynamic shadows and battlefield post-processing. Independent foreground and portrait cameras never write to player aim.

## 反馈与回放 / Feedback and replay

计分以模拟事件为准。同一目标在 0.58 秒内的连续命中合计显示，目标之间互不累加。同一显示帧保留优先级较高的确认音。连杀计时与单次出击战绩分开，暂停不消耗计时。

Simulation events award points. Successive hits within 0.58 s accumulate per target. One high-priority confirmation plays per rendered frame. The chain timer is independent of a life streak and freezes during pause.

战局轨迹每 0.5 秒及关键事件时采样，位置按分米存入定长整数数组。回放按时间查找相邻快照，不重跑 AI，也不录制屏幕。轨迹只存于内存；退出战报返回菜单或重新开始后清除。

The tactical trace samples every 0.5 s and at key events, storing decimetre positions in typed arrays. Playback looks up nearby snapshots by time rather than rerunning AI or recording the screen. The trace stays in memory only until the next round or return to the menu.

## 资源、保存与发布 / Resources, persistence and publishing

标牌共用图集，固定灯光、可破坏道具和士兵按材质或阵营合批。近景和远景角色保留各自的关节变换，手持裂甲的特殊姿态单独渲染。木箱和油桶的碰撞状态同时决定模型与投影是否进入批次。海面倒影只遍历远岸子场景，海面和陆地共用天气雾。特效池有固定容量。

Signs use a shared atlas. Fixed lamps, breakable props and troops batch by material or side. Near and distant soldiers retain individual joint transforms, with a separate pose for Rift. The same collider state removes a crate or drum and its shadow from active batches. Sea reflections traverse only the coastal subscene. Water and terrain share weather fog. Effect pools have fixed capacities.

`frontline.settings.v2` 保存设置，`frontline.record.v2` 兼容原 6 对 6 据点战纪录，其余按玩法、攻守和规模追加后缀。地图、规模、车库和涂装分别使用 `frontline.region.v1`、`frontline.size.v1`、`frontline.garage.v1`、`frontline.skins.v1`。存储不可用时，设置或结算界面会提示。

Settings use `frontline.settings.v2`. The unsuffixed `frontline.record.v2` retains old 6v6 Conquest records. Other records add mode, side or team size as applicable. Region, size, garage and skins use the four v1 keys above. Settings and results report unavailable storage.

支援类型与功勋单局最佳值分别保存到 `frontline.field.v1` 和 `frontline.merits.v1`。 / Field kit selection and single-match merit bests use `frontline.field.v1` and `frontline.merits.v1` respectively.

音效在浏览器合成，室内环境会滤去部分雨声和室外声音。《北行》从六段本地 Ogg Opus 音轨解码。`CueDirector` 观察局势变化而非持续状态：普通乐句至少间隔 27 秒，反转可以打断前奏，结算优先。每次只创建一次性音源，播完即释放。用户操作后启用音频，暂停时挂起。运行时无需 CDN。

Effects are synthesized in the browser. Indoor filtering changes rain and outdoor ambience. _Northbound_ decodes six bundled Ogg Opus tracks. `CueDirector` reacts to transitions, not sustained states. Routine cues have a 27 s spacing; a reversal can interrupt its own build-up and results take priority. Each source plays once and is released. Audio starts on a user gesture and suspends on pause. The game needs no runtime CDN.

GitHub Pages 直接从 `main` 根目录发布，无构建步骤。入口与模块使用发行修订号防止旧缓存混入；修改发行版本时需同步 `BUILD`、入口和本地模块 URL 的 `rev`。Python 启动器要求本地文件重新验证缓存。

GitHub Pages serves the `main` root without building. Entry and module URLs carry a release revision to avoid stale cache mixtures. A release revision updates `BUILD`, entry URLs and local module `rev` values together. The Python launcher revalidates local file caches.

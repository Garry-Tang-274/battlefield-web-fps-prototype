# 架构说明 / Architecture

## 从输入到命中 / From input to impact

`index.html` 提供部署、HUD、暂停、设置、重部署和结算界面。`src/game.js` 拥有唯一的对局状态机、玩家状态与运行循环；没有服务端游戏逻辑。

`index.html` contains deployment, HUD, pause, settings, redeployment and results. `src/game.js` owns the match state machine, player state and loop. There is no server-side game simulation.

| 模块 / Module                                                                  | 职责 / Responsibility                                                                                                 |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `config.js`, `look-input.js`                                                   | 发行标识、默认值、输入与视角 / Build ID, defaults, input and view angles                                              |
| `core.js`                                                                      | 可独立测试的碰撞、射线、导航、库存和占领规则 / Testable collision, ray, routing, inventory and capture rules          |
| `world.js`, `scenery.js`, `outpost.js`, `interiors.js`                         | 碰撞布局、静态合批、港区与室内陈设 / Colliders, batching, port and interiors                                          |
| `ground.js`, `nature.js`, `atmosphere.js`, `horizon.js`, `sea.js`, `squall.js` | 地貌、植被、天空与照明、远景、海面和降雨 / Terrain, vegetation, sky and lighting, coastal landmarks, water and rain   |
| `art.js`, `actors.js`, `weapon-view.js`                                        | GLB 与材质、角色骨架、部署特写、第一人称前景 / Asset loading and finishes, articulated rigs, portrait and view models |
| `staging.js`, `cinema.js`                                                      | 预热、地图测绘、景深和后处理 / Warm-up, map survey, focus and compositing                                             |
| `flight.js`, `airdrop.js`                                                      | 运输机航线、空投时序、伞面与落点 / Flight path, drop schedule, canopy and landing                                     |
| `tracks.js`                                                                    | 鞋印、轮胎压痕与淡出 / Footprint and tyre-track geometry and fading                                                   |
| `effects.js`, `audio.js`                                                       | 碎片、粒子、痕迹与空间声场 / Debris, particles, decals and spatial audio                                              |
| `ui.js`                                                                        | 部署、HUD、战术地图、设置和本机成绩 / Deployment, HUD, tactical map, settings and local records                       |

## 120 Hz 模拟，按显示帧读取鼠标 / 120 Hz simulation, render-frame mouse input

物理以 `1/120 s` 固定步长运行，每个显示帧最多追赶 12 步。鼠标位移是距离，不乘帧时间、不按单个事件硬截断；显示帧在物理更新之前一次性消费全部输入。暂停、失焦和鼠标锁定切换会清除未消费的输入。

Physics runs at `1/120 s`, with at most twelve catch-up steps per display frame. Mouse input represents displacement: it is neither multiplied by frame time nor capped per event. Each display frame consumes the entire input batch before simulation. Pause, focus loss and lock transitions clear pending input.

桌面优先请求 `unadjustedMovement` 原始输入；仅在浏览器报告不支持该选项时改用标准输入并给出提示。拒绝锁定鼠标时显示可选的窗口操作，不自动改换控制方式。窗口拖动使用 `clientX/Y` 坐标差，避免相对位移的重定位跳变。镜头不随甩鼠额外侧倾。

Desktop input prefers `unadjustedMovement`. Only an unsupported-option error retries standard input, with a visible message. A denied lock offers explicit windowed controls rather than silently switching. Windowed dragging uses `clientX/Y` differences to avoid recenter deltas. Turning does not add camera roll.

侦察车的车外镜头从车载视点向后做带半径的碰撞检测，遇墙立即缩短，离开后平滑回到跟随距离。相机偏移不写回鼠标方向。准星与命中反馈投影到车载视点的视线交点，车外镜头不改变判定起点。

The scout chase camera sweeps a padded segment behind the on-board viewpoint. It retracts at walls and eases back out without changing mouse angles. The reticle and hit feedback project the point traced from the on-board viewpoint, not from the exterior camera.

## 碰撞与战斗共用遮挡 / Collision and combat share occlusion

角色使用圆柱近似的水平圆形碰撞和垂直支撑检测；水平移动分段，避免高速穿过薄墙。建筑的墙与门楣分别建模，门洞是真正的通路。车身移动与旋转按朝向矩形的四条分离轴检测墙体；步兵与射线看到的是随车辆更新的轴对齐包围盒。地坪、停机坪和室内高度由 `surfaceHeight` 统一提供。

Characters use horizontal circle collision with vertical support checks. Horizontal substeps prevent tunnelling through thin cover. Walls and lintels have separate colliders, leaving real doorways. Scout translation and rotation use a four-axis separating-axis test against the walls. Infantry and rays see an updated axis-aligned vehicle box. The range, helipad and interior elevations share `surfaceHeight`.

射击先求最近环境交点，再比较头部和身体命中体，前方墙壁和友军会挡住射线。AI 的感知和射击也查询遮挡，不再用概率直接扣玩家生命。随机性用于枪口散布，而命中取决于实际射线。

Gunfire finds the nearest environment hit, then compares head/body hit volumes. Walls and friendly units stop the ray. AI perception and shooting also use occlusion; randomness changes aim spread rather than directly deducting player health.

手雷沿每个时间步的完整线段做带半径的碰撞检测，应用重力、法线反弹和地面摩擦。爆炸按距离与遮挡结算伤害，爆炸桶可连锁。视觉曳光不改变即时射线的命中规则。

Grenades sweep their radius along each step's complete segment, with gravity, normal-based bounce and ground friction. Explosions apply distance falloff and occlusion; barrels can chain. Visual tracers do not alter hitscan resolution.

## AI 与据点 / AI and objectives

AI 分批更新感知，使用四邻接 A\* 网格绕障碍。优先队列采用二叉堆；每个显示帧最多计算一条新路径。双方会进攻据点、交火、换弹和重生；受压时可寻找附近能遮蔽来袭方向的掩体。

AI staggers perception and navigates a four-connected A\* grid. A binary-heap queue limits path-selection cost; at most one new path is calculated per display frame. Both teams attack objectives, engage, reload and respawn. Under fire they can seek nearby cover that occludes the attacker.

据点进度为 `[-1, 1]`，分别对应守军与联军。双方同时在圈内时冻结。敌方据点需先中立化再完全占领。仅多数据点的一方使对方持续失去增援。

Capture progress spans `[-1, 1]`, from defenders to allies. Opposing presence freezes it. Enemy points must be neutralized before flipping; only a majority drains the other team's tickets.

寻路检查整段通路，而不只看网格节点。移动侦察车参与当前查询。两次寻路之间，AI 根据车身朝向、前进或倒车速度提前侧移，贴身时沿较浅的接触面分离。木箱破碎、油桶消失、空投落地或领取时，只刷新附近的节点和连边。脚步声和两条腿的摆动根据实际位移同步。

Routes check whole edges, not just endpoints. The scout participates in the current route query. Between path updates, AI agents sidestep based on the car's orientation and signed speed, then separate along the shallowest contact face if needed. Broken crates, destroyed drums and landed or claimed supplies invalidate only nearby nodes and edges. Footsteps and leg cycles advance by actual distance travelled.

第一人称身体和全身投影使用同一套步态。脚落地时读取靴子的世界坐标，后轮则连接相邻两次采样的轮胎边缘。脚印和车辙共享一个最多容纳 1,536 处印迹的循环缓冲，按地表、天气和对局时间控制深浅与消退。

The visible body and full shadow share a gait. Each step samples a boot transform at contact; each rear tyre joins successive tread edges. A single circular buffer stores up to 1,536 prints and tread segments. Surface, weather and match time control strength and fading.

## 空投与重置 / Supply and reset

运输机与补给箱共用对局时间和航线函数。每 65 秒换一次航向，在东侧停机坪和西侧潮汐站轮换投放。未领取时不在同一地点叠箱；有人或车辆占据落点时，暂不插入实体碰撞。重开时复原木箱、油桶和侦察车，清除空投、投掷物与碎片。

The aircraft and cargo share match time and the same flight curve. Passes alternate every 65 seconds between the eastern helipad and the western tidal station. Unclaimed cargo does not stack; collision is deferred while a player, bot or vehicle occupies the site. Restart restores cover, drums and the scout, and clears supplies dropped from the air, throwables and debris.

## 从模型到一帧画面 / From asset to frame

[离线工具](../tools/art/)把多角度遮蔽烘焙进顶点色，按转轴、材质合并后输出压缩 GLB。运行时最多并行载入 6 项资源，解码后共用网格和贴图。部署角色、近景士兵、远景士兵分用三套网格，各自 GLB 文件中的三角形数为 136,422、28,778 和 3,171，不含另挂的装备。树叶、草与扫描道具使用实例批次，细节切换只更新有效实例。

The [offline workshop](../tools/art/) bakes multi-view occlusion into vertex colours, merges by pivot and material and exports compressed GLBs. Up to six resources load concurrently. Decoded meshes and textures are shared. The deployment, near and distant character GLBs contain 136,422, 28,778 and 3,171 triangles respectively, excluding separately attached equipment. Instanced scans and foliage compact active transforms as detail changes.

首局部署前分批预热材质、提交模型缓冲、正射测绘战术地图，并让浏览器先绘制一遍瞄准和受击图层。高与均衡档在 WebGL 2 上用多重采样颜色和深度，半分辨率计算环境遮蔽和光束，再合成路面积水倒影、调色及检视景深。近海反射只绘制远景图层，与主场景共用相同数量的灯光，避免第一次看向海面时编译新着色器；护目镜在部署菜单按天气捕获一次立方体反射。性能档跳过动态阴影和战场后处理。第一人称前景和部署特写各有独立相机，不回写玩家朝向。

Before deployment, the client warms materials in batches, uploads geometry, surveys a top-down tactical map and paints the aim and damage overlays. On WebGL 2, High and Balanced resolve multisampled colour and depth, compute ambient obscurance and light shafts at half resolution, then composite road reflections, grading and inspection focus. Coastal reflections draw only the horizon layer but keep the same light counts as the main scene, avoiding shader variants on the first turn toward the sea. The portrait visor uses a cube capture refreshed on weather changes. Performance bypasses dynamic shadows and battlefield post-processing. Independent foreground and portrait cameras never write to player aim.

## 资源、保存与发布 / Resources, persistence and publishing

静态场景和士兵的刚性部分按材质合批；旗帜、肢体、雷达、爆炸桶和瞬时特效保留独立更新。特效池有固定容量，避免持续交火无限分配 GPU 资源。

Static scenery and rigid soldier parts are batched by material. Flags, limbs, radar, barrels and transient effects remain separately updated. Fixed-capacity effect pools prevent unbounded GPU allocation during sustained combat.

设置和最佳成绩分别保存在 `frontline.settings.v2`、`frontline.record.v2`。不支持浏览器存储时，在设置或结算处显示本次会话的保存状态。声音素材在载入时合成；用户操作后再打开音频设备，暂停时挂起。雨声和室外声音按室内状态滤波，战场声源共享立体声卷积混响。游戏运行时不访问 CDN。

Settings and records use `frontline.settings.v2` and `frontline.record.v2`. Unavailable storage is reported in settings/results. Sound buffers are synthesized during loading. The output device opens on a user gesture and suspends on pause. Indoor filtering changes rain and outdoor ambience; world events share a stereo convolution return. Runtime dependencies do not contact a CDN.

GitHub Pages 直接从 `main` 根目录发布，无构建步骤。入口与模块使用发行修订号防止旧缓存混入；修改发行版本时需同步 `BUILD`、入口和本地模块 URL 的 `rev`。Python 启动器要求本地文件重新验证缓存。

GitHub Pages serves the `main` root without building. Entry and module URLs carry a release revision to avoid stale cache mixtures. A release revision updates `BUILD`, entry URLs and local module `rev` values together. The Python launcher revalidates local file caches.

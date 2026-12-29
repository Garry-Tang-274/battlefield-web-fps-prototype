# 更新记录 / Changelog

## v0.11.0 · 信标接力 / Cut & Run

- **跑动中交棒。** 钟楼街新增 16 对 16 的精选开局。五张地图、三种规模都可以面向队友按 E 交接信标。队友跑来举手时会暂时放下枪。你也能接过他的信标，回蓝圈连续传输 1.5 秒。
- **Running passes.** Start 16v16 in Bellmarket or choose any map and size in Signal Run. A volunteer lowers their weapon and raises a hand. Face an ally and tap E to give or take the beacon, then hold blue for 1.5 seconds.
- **抢在前面。** 敌人持标时长按 T 向右派小队截击。命中即可打断上传。腕表、地面光环和接收杆显示进度，重连时变橙。交棒后倒下也能在增援界面追踪队友和送达的 120 分。
- **Cut them off.** Hold T and choose right to send the squad ahead of an enemy carrier. A hit resets an active upload. Watch the dial, ring and station lights turn amber on interruption. If downed after a pass, follow the runner and the 120-point award on the deployment screen.
- **换路不换人。** 全域的第 2、4 枚信标分别落在两翼。室外开伞，室内吊运。掉落的信标在原地争夺 18 秒。回放标记交接、截击、传输中断和送达。
- **New routes.** In 16v16 and 32v32, the second and fourth cases land on opposite sides. A hoist replaces the parachute under cover. Dropped beacons wait 18 seconds before a reset. Jump to passes, cutoffs, interruptions and deliveries in replay.
- **护送与反扑。** 双方交替规划路线，16 对 16 的预备队从各自侧翼内侧出发，32 对 32 的外围小队分守街口。持标者被追击时，附近队友可以投烟掩护，接棒者不兼任投手。
- **Escorts and counterplay.** Teams alternate route planning. The 16v16 reserve starts inside its wing, and outer squads in 32v32 cover separate streets. A nearby escort can screen a runner under fire without taking the volunteer off handoff duty.
- **岬角货场。** 调整两处货柜，留出 5 米宽的中路，北侧接收圈不再被挡。 / **Railhead.** Two freight containers now flank a 5 m centre lane, clearing the north receiver.

## v0.10.0 · 最后 18 秒 / Last Light

- **直接打终局。** 在五张图选 6 对 6 断电奇袭的「终局」，C 已遭入侵。守方抢修 3 秒，攻方命中抢修员即可打断。重试从固定位置起跑，队友分两路进场。结算后按 K 重试或换边，亲自抢修可刷新该图个人纪录。
- **Start at the last circuit.** Select **18 s** in 6v6 Blackout on any map. Hold E for 3 seconds to restore C. A single hit interrupts the technician. Start from the same block on each retry while the squad splits up. Press K after the round or switch sides. Your own repairs set a time per map.
- **打断也有回报。** 断电奇袭的手持机和柜体用琥珀色表示入侵，青色表示修复。亲手打断操作有独立提示音和计数，每座终端仅首次加 50 分。终局中的 AI 优先拦截视野内的抢修员。
- **Interruptions count.** The handset and cabinet use amber for hacks and teal for repairs. Stopping a hold triggers a distinct sound and increments your counter. Only your first stop per terminal pays 50 points. Last Light bots prioritise visible technicians.
- **看清胜负。** 上方同时显示抢修与断电进度。开场保留环境声，危机配乐留到最后约 9 秒。战术回放显示烟幕；终局默认原速，能定位到每次抢修中断的时刻和丢掉的进度。
- **Read the finish.** Two gauges track the repair and the cut. The opening stays quiet until the final musical cue at about 9 seconds left. Tactical Replay shows smoke. Last Light plays at 1× with a clickable repair graph and the progress lost at each interruption.
- **受击回看。** 八种团队玩法结算后，点「阵亡 ↗」回看倒地前最多 6 秒。逐次查看方向、距离、穿透、头部命中与剩余生命。地图按当时的掩体状态画线。左右键每次跳 0.25 秒，Esc 返回整局。重部署时，米色虚线弧提示另一方向的交叉火力。
- **Inspect a down.** In all eight team modes, select **Down ↗** to review the last 6 s or less, with bearings, ranges, penetrations, headshots and remaining HP. The map shows cover as it stood at the time. Step 0.25 s with the arrows and return with Esc. A dashed arc on the redeployment map indicates crossfire.
- **增援估时。** 近距推进和断电可比较主路、侧路的冲刺时间。到点时间包含重生等待，守方还能看到抢修余量。调整断舰湾 C 终端、岬角货场 C 攻方增援路线和潮门电站终局守方集结点。AI 不再发起赶不上的抢修。
- **Time the return.** Compare Main and Flank sprint times in close Breakthrough and Blackout. ETA includes the respawn wait. Defenders can see their repair margin. Adjusted the Shipbreak C terminal, the attackers’ return at Railhead C and the defensive formation at Floodgate in Last Light. Bots will not start an impossible repair.

## v0.9.1 · 断电突围 / Blackout Relief

- **阵亡后自己选路。** 五张地图的 6 对 6 推进和断电奇袭都能按 **1** 走主路、**2** 绕侧路，**空格**确认。橙色扇区标出最后受击方向，金色虚线预览步行路线。侧路被封锁或目标已变时，留在增援页重新选择。
- **Choose a return route.** In 6v6 Breakthrough and Blackout on all five maps, press **1** for Main or **2** for Flank, then **Space** to deploy. The orange arc marks the last hit. Gold dashes preview the walk. If a flank is blocked or its sector closes, choose again.
- **终端交接。** 在操作中的队友身旁按住 **E** 待命，不会清空对方的进度。队友中断才从零接手。最后 3 秒内，若只有原操作员来得及，界面会提示掩护。入侵仍需 2 秒，掩护 18 秒，修复 3 秒。
- **Back up an operator.** Hold **E** beside a working ally without taking over. If interrupted, they yield to you for a fresh attempt. Cover the original operator if there is no time to switch. Hacking still takes 2 s, guarding 18 s and clearing 3 s.
- **攻守路线和反应时间。** 潮线港与潮门电站的部分终端移到开阔处。岬角货场 C 攻方和断舰湾 A 守方分路增援。近距断电警戒员能在钟楼街破门，倒计时开始就回防。所有 6 对 6 玩法中，双方相同岗位的首次反应延迟不再受队色影响。
- **Routes and reaction time.** Moved obstructed terminals on Breakwater and Floodgate. Reinforcements split at Railhead C on attack and Shipbreak A on defence. Close Blackout guards can breach Bellmarket shops until the countdown begins. In every 6v6 mode, matching roles get the same first-contact delay on both teams.
- **开局简报。** 载入画面跟随地图或精选行动。网络短暂中断时，必要脚本或出错的模型与贴图可自动重试一次。预览缺失不妨碍进入游戏。
- **Briefing.** The loading scene follows the selected map or Featured Op. An initial script failure or transient model or texture error gets one automatic retry. A missing preview does not block deployment.

## v0.9.0 · 钟楼巷战 / Breach & Clear

- **钟楼街。** 第五张地图，支持三档规模。21 家店铺里有 16 家可以穿行或设防。两条主街留给装甲，步兵可以翻窗、绕过果摊，从侧巷抢点。钟楼广场易手时能听见钟声。
- **Bellmarket.** The fifth map supports all three scales. Move through 16 of 21 shops, vault sills and use stalls as cover. Two roads stay open for armour. Listen for the bell when Clock Square changes hands.
- **破门楔。** 靠近黄叉、可拆矮障或沙袋按 **8** 安装，腕表亮绿后再按 **8**。每次只拆一段。开口改变射界、碰撞、战术地图和寻路。近处会受压制，不扣生命。实战冷却 18 秒，靶场 4 秒，限时挑战禁用。
- **Wedge.** Press **8** up close to plant on a yellow X, breakable barrier or sandbags. Press **8** again on green. One section opens, changing sightlines, collision, the tactical map and navigation. The pulse applies pressure without damage. Cooldown is 18 s in battle and 4 s on the range. Disabled in Time Trial.
- **小队突入。** 对准黄叉轻按 **T**，看门侧待命人数。门真的打开后，队员才分两路突入；**X** 撤令。争夺、普通推进和团队交锋中，敌我侧翼都可能自行开辟捷径。
- **Stack and enter.** Tap **T** at a yellow X and watch the ready count. The first pair takes separate tracks when the doorway actually opens. **X** cancels. Both teams can cut shortcuts in Conquest, regular Breakthrough and Skirmish.
- **两种新开局。** [钟楼交锋](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=market)从 131 号店外开始，穿店侧攻 B。[破门竞速](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=entry)从同一家店开始计时挑战，打完四靶冲线，**K** 立即重试。八个精选行动，独立出击手册扩至十二种开局。
- **Two starts.** [High Noon](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=market) opens outside shop 131 for a flank on B. In [Breach & Clear](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r1&sortie=entry), shoot four plates and race to the exit. **K** retries with splits from your fastest run. There are eight Featured Ops and twelve starts in the separate guide.
- **步兵 AI。** 近距推进守军分守两翼并朝向来路；修正墙内站位、卡在窄缝后无法归队的问题。队友会为低姿瞄准和冲刺让路。见[分项对照与整局记录](docs/PLAYTEST.md)。
- **Infantry AI.** Close defenders watch the approach from both wings. Walkers recover from tight gaps, avoid blocked posts and make room for low aim or sprints. See the [controlled comparisons and match results](docs/PLAYTEST.md).

## v0.8.2 · 战场平衡 / Field Balance

- **步兵。** VX-9 更适合边移动边腰射，AR-4 保留开镜点射精度。M12 近身弹群更紧，超过 11 米开始衰减。P-17 近距三发躯干可击倒满血敌人，S-82 满伤距离延至 200 米。部署页改为显示实际基础伤害、理论射速和满伤距离。
- **Infantry.** The VX-9 favours mobile hip fire; the AR-4 retains its aimed precision. M12 pellets group more tightly up close but lose damage beyond 11 m. The P-17 needs three close torso hits against 100 HP. The S-82 deals full damage to 200 m. Deployment now shows base damage, cyclic rate and full-damage range.
- **装甲与反制。** 高爆弹清步兵，穿甲弹打重甲。削弱范围技能、赤鸢炮手与暴雨链炮对重甲的伤害。野牛满电可连打三发主炮。AI 会根据装甲选弹，连续直击也能触发烟幕。干扰弹延长到 3.2 秒。裂甲远距锁定辅助收窄，直接瞄中车身优先。
- **Armour and counters.** Use HE against infantry and AP against heavy hulls. Area abilities, Kite’s gunner and Squall’s chain gun do less damage to heavy armour. A full Bison charge buys three shots. AI crews select shells by armour and can screen against rapid hits. Flares last 3.2 s. Rift prioritises direct aim with less long-range assistance.
- **雷幕。** 沿线扫射改为 22–84 米，防止十二枚压在一个车位。默认集中覆盖、右键俯瞰、WASD 移动和左键连射均保留。
- **Rainline.** A sweep spans 22–84 m to prevent stacking twelve rockets on one parking spot. The default cluster and RMB → WASD → LMB controls stay the same.
- **难度与争夺。** 难度只改变敌方步兵面对玩家或其座驾时的表现。6 对 6 据点争夺从双方各守一端开始，争夺中立 B 点。倒地统一扣一张增援票，原地救起返还一张。悬空的飞行器不能占点。
- **Difficulty and Conquest.** Difficulty affects enemy infantry facing you or your vehicle, not remote AI duels. In 6v6 each side holds one home flag and B starts neutral. Going down costs one ticket; a field revive restores it. Aircraft must land to capture.
- **小队与节奏。** 近距舰队决战中，队友可用烟幕掩护持箱者越线架设。近距护送中，双方同圈时人多的一方以 55% 速度推进。近距推进中守军会回防，夺回进度与进攻同速。普通推进加时上限统一为 60 秒。信标夺运中 AI 持标者瞄准时减速，追兵会利用射击间歇跟进。
- **Squad play.** In 6v6, allies can screen a transmitter run with smoke and contested escorts move at 55% speed for the majority. Close Breakthrough defenders fall back to the flag and can roll back gains at the same rate as attackers. Flag overtime is capped at 60 s on all sizes. Signal carriers slow to aim; pursuing AI can close between bursts.
- **补给。** 实战绿箱共用 12 秒冷却，受击后 2 秒内只补弹。维修站和补给机每次部署分别最多补 2 发和 3 发裂甲。橙烟空投单独领取，自由靶场仍可反复补给。
- **Supplies.** Green crates share a 12 s cooldown in combat and only issue ammo for 2 s after a hit. Each repair station supplies at most two Rift rounds and each resupply flight three. Orange drops remain independent. Free Range practice remains unrestricted.

[6 对 6 抢 B / Race for B](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261226-r3&map=breakwater&operation=conquest&size=6) · [火控器攻防 / Single-link Broadside](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261226-r3&map=shipbreak&operation=broadside&size=6) · [实测方法与结果 / Playtests](docs/PLAYTEST.md)

## v0.8.1 · 俯瞰齐射 / Overhead salvos

- **右键直达战场上空。** 雷幕和暴雨都用实时 3D 俯视画面。WASD 或方向键移动整片落区，按下左键锁定并连续发射。无需打开 M 地图、标点或拖线。点右键切换视角，默认也可按住瞄准、松开返回。
- **Aim from above.** Both launchers now use a live 3D view. Right-click or hold RMB. Move the whole footprint with WASD or the arrows and press LMB to commit the salvo. No map, pin or mouse drag is required.
- **雷幕 RL-12。** 徒步按 7 架炮。「精选行动 → 俯瞰齐射」开局已就绪。12 枚火箭默认集中覆盖，按 R 切换沿线扫射，Q / E 转向，方括号键调长度。发射后 WASD 只移镜，F 回看落区，X 收炮。
- **Rainline.** Press 7 on foot or start the drill with the launcher ready. Press R to turn the twelve-point cluster into a sweep. Rotate with Q / E and resize with the bracket keys. After firing, WASD pans, F refocuses and X stows the launcher.
- **暴雨炮车。** 开镜自动刹车，R 换集中或横列。停稳后左键架炮连发四枚，首发前 G 取消。右键返回后左键恢复链炮，Shift + 右键瞄准链炮。地面视角保留 G 快捷齐射。
- **Squall.** The overhead sight brakes the vehicle. R toggles cluster or line. Once stopped, left-click to brace and fire four rockets. Cancel with G before ignition. Back in ground view, use LMB for the chain gun, Shift + RMB to aim it, or G for a quick salvo.

## v0.8.0 · 铁潮行动 / Iron Tide

- **雷幕 RL-12。** 步兵按 7 架起十二管火箭炮。从无人机实时俯视战场，点小地图转场，滚轮放大。左键点击集中覆盖，或拖出 5–84 米的线，在松手后连续扫过。能看到炮架逐管发射、实际落点、有效命中和伤害。「精选行动 → 空中划线」有三步演练。
- **RL-12 Rainline.** On foot, press 7 to deploy a twelve-tube launcher. Move its overhead camera via the inset map and zoom with the wheel. Click for a cluster or drag a 5–84 m sweep. Watch the live rack, impacts, damaging rockets and damage totals. Try the three-step Rainline drill in Featured Ops.
- **断舰湾与舰队决战。** 走船舱或绕两翼，携火控器越线。露天按住 E 架设，守住 7 秒，让护卫舰发射反舰导弹。全域三岛同时争夺。敌方天线可以被步枪、车炮或火箭摧毁。发射、飞行、命中有实时小窗，已离舰的导弹可在终场扳平。
- **Shipbreak and Broadside.** Run through a broken hull or flank it. Carry the transmitter past the line, hold E under open sky and defend the mast for 7 s. Fight across three islands in full battles. Rifles, vehicle guns and rockets can cut the link. Follow launches in a live inset; missiles already airborne still count at the whistle.
- **暴雨火箭炮车。** 用链炮近防，停稳后按 M 选远处落点、R 换覆盖形状、G 架设并连发四枚。32 对 32 分路战双方各增加一辆 AI 炮车，开火前核对最近目击和友军位置。
- **Squall.** Use the chain gun up close. Stop, mark a distant spot with M, switch pattern with R and press G to brace and fire four rockets. Both sides in 32v32 lane battles gain a battery that checks recent sightings and friendly positions.
- **步兵、小队与命中反馈。** 滑铲接急停或卧倒，枪口与枪托分段回正，半自动射击可提前输入。S-82 支持 100、200、300 米归零。木掩体按实际穿过的厚度减速减伤。小队分开过路、避开射线、换路增援；新动作包括背负火控器、跪姿操作和受击中断。
- **Infantry, squads and feedback.** Brake or go prone from a slide. Muzzle and stock recover separately, and early semi-auto taps are buffered. Zero the S-82 at 100, 200 or 300 m. Timber thickness affects penetration and energy loss. Squads space out, clear firing lanes and shift reserves. New poses cover carrying, kneeling and interrupted interactions.
- **画面与声音。** 更新六件手持装备、手套、海面、天空和植被。重做材质命中、动作与武器声音，加入无人机桨声、火箭尾啸和舰船受击声。决胜齐射才加入《暗流》。新增「铁潮」「电离层」两款功勋涂装。
- **Picture and sound.** Revised six hand-held models, gloves, sea, sky and foliage. New material impacts, movement, weapon reports, rotor wash, descending rockets and hull strikes. A decisive launch can bring in the new Undertow layer. Earn Iron Tide and Ion finishes.

## v0.7.0 · 余烬海岸 / Ember Coast

- **断电奇袭。** 从暮色中的潮门电站东路伞降。攻方按住 E 入侵终端 2 秒，保护它 18 秒；守方需要 3 秒排除入侵。每道全域防线切断两处即可继续推进，区域照明会逐片熄灭。生还者直接赶往下一道防线。
- **Blackout.** Glide down the east lane of Floodgate at dusk. Hack a terminal for 2 s and guard it for 18 s. Defenders can clear it in 3 s. Cut two terminals per full line. Local lights go dark and survivors push on from where they stand.
- **步兵手感。** 子弹有飞行时间和下坠，命中按身体部位和遮挡判断。五把枪可单独改装。AR-4、VX-9 可选三种射击模式，S-82 有 4× / 7×，M12 逐发装填。新增依托稳枪、战术换弹、枪口受阻提示、投掷预览和手雷击回。
- **Gunplay.** Rounds travel and drop, with hit zones and physical cover. Tune each of five firearms. Select fire on the AR-4 and VX-9, switch 4× / 7× on the S-82 or load the M12 shell by shell. Brace a weapon, reload early, check barrel clearance, preview a throw or knock back a grenade.
- **小队与支援。** 队员分工入侵、警戒和救援，能借烟幕转移，近距离横穿射界会俯身。长按 J 呼叫掩护；E + S 拖回伤员；B 可架设前哨。按 M 呼叫补给、烟幕带或破障机。开局空降会按风向与障碍调整出发位置。
- **Squads and support.** Bots split hacking, guard and rescue roles, screen movement with smoke and duck across nearby firing lanes. Hold J for cover, drag a casualty with E + S or place a Post with B. Open M to call supply, smoke or a breach run. Opening drops now account for wind and obstacles.
- **装甲与航空。** 岩鲸、野牛按 R 换高爆弹或穿甲弹，命中角度影响伤害。四款载具可用 N 切机枪。新增 2× / 4× 火控镜、部件故障、来袭预警、车载烟幕、机载干扰弹。AI 炮手会转炮、测距、重新确认射界。残骸按速度撞地或落水。
- **Armor and air.** Switch HE/AP on Orca or Bison with R. Hull facing matters. Four vehicles have switchable coaxial guns. New 2× / 4× optics, component faults, alarms, smoke launchers and flares. AI crews traverse, range and recheck their shot. Wrecks carry momentum into land or sea.
- **画面与声音。** 重制角色、枪械和载具模型，细化三张地图、夕照、风雨、碎片和材质命中。加入 25 句普通话通报，重编《北行》六段乐句和末线分轨。只有局势转折和结算才会触发配乐。
- **Picture and sound.** Rebuilt character, weapon and vehicle models, with finer scenery, dusk lighting, weather, debris and material impacts. Hear 25 Mandarin calls. Six reworked Northbound cues and a final-line layer score turning points and results only.
- **上手与复盘。** 四个精选出击方案、六步全域靶场演练、可搜索的双语手册、鼠标快捷键和界面密度设置。暂停可查看本局功勋，新增「极光」「碎浪」「夜巡」三套涂装。
- **Training and debrief.** Four featured starts, a six-step full range course, searchable bilingual manual, mouse bindings and HUD density controls. Check live merit progress during pause and earn Aurora, Shatter and Nightjar finishes.

## v0.6.1 · 出击准备 / Faster starts

- 首次加载时提前下载部分大模型，分开调度下载与解码。保留模型、贴图和光照精度。
- Large models start downloading earlier. Separate limits for downloads and decoding preserve the original meshes, textures and lighting.
- 启动画面显示当前阶段、进度和预选玩法的提示。脚本或模型缺失时可直接重试，保留链接中的出击方案。
- The loading screen shows the current stage, progress and a tip for the selected sortie. Retry a missing script or model without losing the sortie link.
- 修复启动中改变窗口大小后，角色偏移、画面只占窗口一角的问题。
- Resizing during startup no longer leaves the portrait off-centre or the 3D view stuck in one corner.

## v0.6.0 · 逆潮行动 / Countercurrent

- **潮门电站、航标护送与黑匣回收。** 两道侧闸可改变通路。全域护送中三路同时推进，双方各送达一台后争夺最后一台。回收时最多携带四件，阵亡掉落，在己方站内停留才能入库。
- **Floodgate, Escort and Salvage.** Two working gates reshape the flanks. Full Escort runs three simultaneous routes and breaks a 1–1 tie with a final sprint. Carry up to four cases, risk dropping the stack or stay in a friendly bank to secure it.
- **抢占侧翼。** 全域护送每路有独立供能站，独占 2.5 秒可换来 30 秒推进优势。展开 M 地图可标记私人路线、跟踪移动航标，或用 T 把小队派往光标位置。
- **Flank routes.** In full Escort, each lane has its own relay. Hold it uncontested for 2.5 s to boost that lane for 30 s. Pin a personal route, track a moving drone or send the squad to the cursor with T on the map.
- **步兵与小队。** 冲刺中按 Z 飞扑；翻越、着地、游泳、受击、倒地与施救使用分阶段动作。长按 T 发出小队指令，B 部署医疗、工程或侦察站。全域阵亡后在实时地图上选择部署点，或等队友脱离交战再加入。
- **Infantry and squads.** Sprint into a dive with Z. Vaults, landings, swimming, impacts, falls and rescues have distinct transitions. Hold T for orders, B for a medic, repair or recon station. Full-map redeployment lets you pick a post on the live map or rejoin a squadmate out of combat.
- **反馈与回放。** 短时伤害合计，4 秒连杀、精准、协助、反击与目标奖励分别反馈。三套可试穿的功勋涂装。六种团队模式可在战报内回看本局双方位置、任务变化和个人高光。
- **Feedback and replay.** See combined damage, 4 s elimination chains, precision, assists, payback and objective awards. Preview three earnable finishes. Replay positions, objectives and personal highlights after any team match.
- **磐蟹与旗鱼。** 可横移锚定的四足机甲和可起翼登岸的双体艇加入车库。全域五种分路玩法有 13 辆玩家载具和 8 辆 AI 载具。双方护送队独立分兵，预备队和空中支援根据战况改路。
- **Bastion and Marlin.** A strafing, bracing quadruped and an amphibious hydrofoil bring the fleet to 13 playable vehicles plus 8 AI vehicles in five full-map lane modes. Escort teams split independently and redirect reserves and air support as pressure shifts.
- **伞降与接驳。** 可选 42 米小队伞降、可操纵滑翔与预计落点。鱼鹰可接回或分批空投两名队员，新增后舱动作、绞盘、开伞和拉带声。所有载具按 I 自由跟拍，镜头不改变座位朝向。
- **Air Drop and airlift.** Glide in from 42 m with squadmates and a live landing estimate. Osprey can collect two squad members and drop them in sequence. New ramp animation, winch, canopy and riser sounds accompany the trip. Press I in any vehicle for a tracking camera independent of the seat view.
- **天气、声音和性能。** 可选动态雨带；海浪、船身和尾流同步。加入远雷、闸门、旋翼与分层命中音效，音乐仍只响应局势变化。支持的显卡并行预热着色器，减少首次看向海面时的卡顿。暂停与结算时停止重复绘制静止的三维画面。
- **Weather, sound and performance.** Optional moving squalls, shared wave motion for hulls and wakes, distant thunder, gate motors, drone rotors and layered confirmations. Music remains event-driven. Compatible drivers stage shaders in parallel; the first coastal turn reuses warmed programs. Paused and completed rounds stop redrawing static 3D frames.

## v0.5.0 · 破浪攻势 / Breaking Tide

- 新增岩鲸主战坦克、赤鸢双座武直与游隼战机。十一款载具各有主攻和专属技能。赤鸢可与 AI 换座，游隼能巡航、倾转和自动返航。大图阵亡后可换乘空闲主力载具，沿用原车耐久与充能。
- Orca, tandem Kite and Peregrine join the fleet. All eleven vehicles have primary and special actions. Swap seats with an AI crewmate in Kite or cruise, bank and return to base in Peregrine. On full maps, redeploy aboard an available combat vehicle with its existing health and charge.
- 新增三种主力载具的快捷试玩链接。驾驶赤鸢时可以看到副驾的独立开火与命中反馈。战况与结算页区分玩家和副驾命中。调整姿态仪绘制，消除测试中首次起飞时的停顿。
- Added quick deployment links for the three new vehicles. The Kite gunner has independent action and hit feedback. The scoreboard and debrief separate player and crew hits. Changing how the attitude indicator is drawn removed a first-lift stall in testing.
- 全域推进改为九个据点、三道防线。任取两点并保持 12 秒，下一线开放；步兵和车队继续沿原路线前进。全域争夺保留七点，6 对 6 保留近距玩法。
- Full Breakthrough now spans nine districts on three lines. Hold any two for 12 seconds to open the next line. Soldiers and vehicles advance from their current positions. Seven-flag Conquest and close 6v6 remain available.
- AI 分路部署、共享短时情报、互救和调动增援。全域推进、争夺和交锋中，每方各有 AI 坦克、武直和两辆接驳车。展开地图后可在推进和争夺中调动一支小队。
- Squads deploy across the islands, share recent sightings, revive teammates and reinforce other lanes. Each side fields an AI tank, gunship and two shuttles in full Breakthrough, Conquest and Skirmish. Send a relief squad from the full map in the first two modes.
- 重甲不再受普通射击伤害。新增独立的 6 号位「裂甲」、耐久提示、反装甲专员与全域靶场的复位装甲靶。三款新载具与裂甲均支持独立涂装。
- Heavy hulls ignore small arms. Added Rift in slot 6, hull feedback, AI specialists and a resetting armour target in Full Free Range. The three new vehicles and Rift have individual finishes.
- 《北行》改为六段非循环配乐，仅在推进、逆转和临近胜负等时刻触发。合并士兵、灯光和标牌绘制，优化海面倒影与雨雾。
- *Northbound* now uses six one-shot tracks for decisive pushes, reversals and results. Batched soldiers, lights and signs reduce rendering work. Water reflections and rain haze now match the coast.

## v0.4.0 · 全域行动 / All Islands

- 潮线港与新地图岬角货场均可选近距 6 对 6、全域 16 对 16 或 32 对 32。全域边界 640 × 640 米，三座岛、两条航道、六座桥、七个据点。32 对 32 是一名玩家与 63 名 AI。
- Play Breakwater or the new Railhead yard in close 6v6 or full 16v16 and 32v32. The 640 × 640 m theatre spans three islands, two channels, six bridges and seven flags. The largest roster includes one player and 63 bots.
- 八款可驾驶载具各有座舱、车外视角、音效与涂装。用飞鳐气垫船横渡海峡，停下野牛履带车建立机动部署点，或从鱼鹰倾转机跳伞。全域据点争夺和团队交锋还有四辆往返接送队员的 AI 运输车。
- Eight vehicles have cockpit and chase cameras, distinct sounds and selectable finishes. Cross the channels in Ray, park Bison as a mobile spawn or parachute from Osprey. Four AI shuttles carry reinforcements in full Conquest and Skirmish.
- 新增前线推进、信标夺运、团队交锋和限时挑战。加入队友集结、救援、滑铲、翻越、卧倒与游泳。全图和重部署界面显示当前战况。
- Breakthrough, Signal Run, Skirmish and Time Trial join Conquest and Free Range. Rally and revive teammates, slide, vault, go prone and swim. The map and redeployment screen track the match.
- 原创配乐《北行》随对局切换声部。远景建筑与士兵分级绘制，减少大场景开销。
- The original score *Northbound* shifts layers during play. Distant scenery and soldiers use cheaper rendering paths.

## v0.3.0 — 雨后港区 / After the squall

- 用三级细节的原创角色替换方块士兵。部署模型可旋转、缩放，护目镜反射实际港区。第一人称使用独立手套、走时腕表和五套装备，按住 I 检视，H 切换界面。
- Three character meshes replace the block soldiers. Rotate or zoom the deployment portrait and see the harbour reflected in the visor. The first-person view has gloves, a working watch and five loadouts. Hold I to inspect; H toggles the HUD.
- 加入 TIDE-01 刺绣与海岛肩章、低头可见的身体和随动作变化的全身投影。移动距离同步双腿、手持起伏、落脚声和脚印，车轮会留下连续车辙。
- TIDE-01 stitching and a wave patch identify the player. Look down to see your body and full shadow. Movement drives the stride, held gear, footfalls and fading prints. Wheels leave continuous tracks.
- 海岛加入可进入的气象站和机库、码头吊机、搁浅货轮、灯塔、山间海雾、风动植被、扫描道具、路面积水和近海倒影。部署前可选雨后或骤雨。高、均衡、性能优先三档画质分别控制渲染成本。
- Explore the weather station and hangar, cranes, stranded freighter, lighthouse, misty peaks, swaying foliage, scanned props, puddles and coastal reflections. Choose clear skies after rain or a squall before deploying. Three quality presets control rendering cost.
- SK-32 运输机交替向两处投放补给，加入开伞、落地、收伞、烟雾和领取。32 组木箱可破碎；碰撞和寻路随掩体变化。
- The SK-32 alternates between two drop zones. Cargo deploys a canopy, lands, sheds the chute and signals with smoke. Breaking any of 32 crate stacks changes collision and navigation.
- 侦察车加入朝向碰撞和湿地侧滑。转向不带动视角，按住 F 可平滑跟随车头。投掷物按半径扫掠，地坪高度与角色、落点和碎片对齐。
- Scout movement now checks an oriented footprint and models wet slip. Steering leaves aim independent; hold F to align. Throwable sweeps include radius. Actors, impacts and debris use shared floor elevations.
- 放宽出生点的出车弯道，AI 会给驶近的车辆让路。侦察车增加车顶编号、车尾行囊、刹车灯、倒车灯、速度和挡位显示。V 切换车外视角，镜头在墙前收近。修复部分步兵装备使车载射击无法连发的问题。
- Widened the turn out of base and taught AI to make way for approaching vehicles. Added roof numbers, stowage, brake and reverse lights, speed and gear displays. Toggle the wall-aware chase camera with V. Fixed the turret inheriting the infantry loadout's trigger mode.
- 重做原创音效。加入分材质脚步、室内混响、海浪、随位置变化的旋翼声、木板破裂声和空投提示。
- Rebuilt the synthesized soundscape with surface-specific footsteps, room reflections, surf, moving rotor audio, breaking boards and cargo cues.
- 统一海面反射和主场景的光源配置，预热瞄准和受击图层，减少转向海岸及首次交火时的长帧。保留 r3 的鼠标输入修复。随仓库附带压缩模型、材质、解码器、原创建模源码和素材来源。
- Matched lighting layouts across ocean and world passes and warmed up aim and damage overlays to reduce stalls on the first coastal turn and first contact. Kept the r3 input fix. The repository includes compressed meshes, textures, decoders, original modelling sources and asset credits.

## v0.2.0 — 潮线行动 / Operation Breakwater

### 战斗 / Combat

- 五类武器与独立库存；全自动、半自动和泵动扳机规则；按住瞄准、四倍镜、后坐力、散布、爆头和距离衰减。
- Five independent weapon inventories; automatic, semi-auto and pump trigger rules; ADS, 4× optic, recoil, spread, headshots and range falloff.
- 修复子弹无视掩体、AI 概率直接扣血的问题。双方射击共用遮挡与命中检测。
- Fixed shots ignoring cover and AI applying random direct health damage. Both sides now use shared occlusion and hit resolution.
- 新增重力弹跳手雷、爆炸遮挡、连锁爆炸桶、近战与补给。
- Added bouncing grenades, occluded explosions, chain-reaction barrels, melee and resupply.

### 手感与声音 / Feel and sound

- 枪口焰、弹痕、抛壳、曳光、命中与受击方向、武器与手臂动作。
- Muzzle flashes, impact marks, casings, tracers, hit/damage feedback, and animated weapons and hands.
- 原创 Web Audio 枪声、脚步、换弹、爆炸、空间声像与距离衰减。
- Original Web Audio gunfire, footsteps, reloads, explosions, directional panning and attenuation.
- 120 Hz 移动碰撞、冲刺体力、蹲伏、跳跃缓冲、落地反馈和脱战生命恢复。
- 120 Hz movement/collision, sprint stamina, crouch, buffered jumps, landing feedback and out-of-combat regeneration.
- 修正按鼠标事件截断快速位移的路径，加入逐显示帧完整累积、原始输入、窗口拖动坐标与锁定切换清理；移除甩鼠附加镜头侧倾。
- Replaced per-event mouse clipping with complete render-frame accumulation, raw input, windowed drag coordinates and lock-transition resets; removed turn-induced camera roll.
- 加入明确的发行修订号、资源版本 URL 和只读输入记录，便于区分旧缓存与当前输入问题。
- Added explicit release revisions, versioned asset URLs and read-only input traces to distinguish stale builds from live input issues.

### 对局与世界 / Match and world

- 6 对 6 单人据点战、三个据点、三档难度、增援消耗、阵亡部署与胜负结算。
- Solo 6-v-6 conquest, three objectives, three difficulties, ticket bleed, redeployment and match results.
- 双方 AI 使用二叉堆 A*，按显示帧分配寻路工作，并在受压时寻找掩体。
- AI teams use binary-heap A*, render-frame path budgets and cover seeking under fire.
- 海岸、机库、中继塔、补给站、集装箱、棕榈树、天空和动态海面组成原创低多边形场景。
- Original low-poly scenery with coast, hangar, relay tower, supply station, containers, palms, sky and animated sea.
- 侦察车支持碰撞、惯性、制动、独立瞄准、机枪热量、耐久、爆炸与重新生成。
- The scout supports collision, inertia, braking, independent aim, turret heat, health, destruction and respawn.

### 使用与维护 / Usability and maintenance

- 新部署界面、靶场、设置保存、暂停保护、战术地图、实时战况和本机最佳成绩。
- New deployment UI, firing range, persistent settings, safe pause, tactical map, live scoreboard and personal records.
- Three.js 随仓库附带；保留原 Windows、macOS / Linux 和 Python 启动方式。
- Bundled Three.js and retained Windows, macOS/Linux and Python launchers.
- 拆分运行模块，加入碰撞、战斗规则、导航和鼠标输入的自动化测试；更新说明与路线图。
- Modularized runtime, added automated collision/combat/navigation/mouse tests, and updated documentation and roadmap.

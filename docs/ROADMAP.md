# 路线图 / Roadmap

## v0.7.0 · 余烬海岸 / Ember Coast

第一次玩，选「精选行动 → 初次上岛」练习步兵和坦克。想打大规模攻防，选「余烬海岸」从东路伞降。32 对 32 是一名玩家和 63 名 AI。三张地图、十三款可驾驶载具，部署页有九个玩法入口。其中前线推进和断电奇袭共用防线，前者靠占点，后者要入侵并守住终端。详见[更新记录](../CHANGELOG.md)和[实测记录](PLAYTEST.md)。

Choose First Landing from Featured Ops to practise infantry and tank controls, or Ember Coast for an east-lane drop into a 32v32 battle with 63 bots. The game has three maps, thirteen playable vehicles and nine deployment choices. Breakthrough and Blackout share the same front: capture sectors in one, hack and defend terminals in the other. See the [changelog](../CHANGELOG.md) and [playtest record](PLAYTEST.md).

## 下一步 / Next

1. **追击与拦截 / Pursuit.** 信标夺运中队友跟得更紧，但后程近距离拦截仍少。比较两翼提早切入和留守路口的效果，记录持有者遇敌的距离和掉落位置。Signal escorts stay closer, but close-range interceptions late in a run are rare. Compare early flank runs with holding junctions, recording contact distances and where carriers drop the beacon.
2. **队友让路 / Squad movement.** 分开测试随行、驻守和任务指令，记录队友在闸口、狭巷和桥头停留多久、挡住多少次射击。Compare Follow, Hold and Objective orders at gates, alleys and bridgeheads. Track time spent waiting and shots blocked by teammates.
3. **大幅转向与高空视野 / Fast turns and aerial views.** 在更多中端显卡上分别测首次部署、快速转身和高空交火。对照帧耗时、输入模式和视角变化，区分画面停顿与输入跳变。Measure first deployment, fast turns and airborne combat on more midrange GPUs. Compare frame times, input mode and camera movement to distinguish stalls from input jumps.
4. **侧翼交通 / Flank traffic.** 对比三张地图接驳车的等待时间和下客位置，再判断哪些路段需要绕行。Compare shuttle delays and drop-off locations across the three maps to identify where a detour would help.

## 需要独立设计的项目 / Separate projects

联网多人需要权威服务器和同步架构。触屏设备需要新的控制方案。

Online multiplayer needs authoritative servers and synchronization. Touchscreens require a separate control scheme.

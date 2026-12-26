# 路线图 / Roadmap

## v0.8.2 · 战场平衡 / Field Balance

[6 对 6 据点争夺](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261226-r3&map=breakwater&operation=conquest&size=6)从两端各一面旗开始。救起队友能返还增援票；面对装甲车可以绕到侧后方；清空护送圈能加快推进。部署页列出武器实际参数。四张地图、十四款可驾驶载具、十种玩法；32 对 32 仍是一名玩家和 63 名 AI。详见[更新记录](../CHANGELOG.md)和[实测记录](PLAYTEST.md)。

[6v6 Conquest](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261226-r3&map=breakwater&operation=conquest&size=6) starts with a home flag on each side. Save tickets with revives, flank armour and clear escort zones for speed. Deployment shows weapon stats. Four maps, fourteen drivable vehicles and ten deployment choices are available. A 32v32 match includes the player and 63 bots. See the [changelog](../CHANGELOG.md) and [playtest record](PLAYTEST.md).

## 下一步 / Next

1. **近距攻防 / Close defence.** 普通推进在等编制模拟中仍偏向攻方；比较四图的侧翼接近时间和真人防守体验，再决定是否调整地形。Attackers still won more close flag pushes in equal-roster simulations. Compare flank travel times and human defence on each map before moving cover.
2. **追击与拦截 / Pursuit.** 信标夺运中追兵跟得更紧，但后程近距离拦截仍少。比较两翼提早切入和留守路口的效果，记录持有者遇敌的距离和掉落位置。Signal pursuers stay closer, but close-range interceptions late in a run are rare. Compare early flank runs with holding junctions, recording contact distances and where carriers drop the beacon.
3. **队友让路 / Squad movement.** 分开测试随行、驻守和任务指令，记录队友在闸口、狭巷和桥头停留多久、挡住多少次射击。Compare Follow, Hold and Objective orders at gates, alleys and bridgeheads. Track time spent waiting and shots blocked by teammates.
4. **大幅转向与高空视野 / Fast turns and aerial views.** 在更多中端显卡上分别测首次部署、快速转身和高空交火。对照帧耗时、输入模式和视角变化，区分画面停顿与输入跳变。Measure first deployment, fast turns and airborne combat on more midrange GPUs. Compare frame times, input mode and camera movement to distinguish stalls from input jumps.
5. **侧翼交通 / Flank traffic.** 对比四张地图接驳车的等待时间和下客位置，再判断哪些路段需要绕行。Compare shuttle delays and drop-off locations across all four maps to identify where a detour would help.

## 需要独立设计的项目 / Separate projects

联网多人需要权威服务器和同步架构。触屏设备需要新的控制方案。

Online multiplayer needs authoritative servers and synchronization. Touchscreens require a separate control scheme.

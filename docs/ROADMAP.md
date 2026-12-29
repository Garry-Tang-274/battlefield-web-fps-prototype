# 路线图 / Roadmap

## v0.9.1 · 断电突围 / Blackout Relief

[钟楼街攻方](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6)、[守方](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6&role=defend)都能从侧路返回，队友操作终端时按住 E 可候补。潮线港机库终端移出墙体，岬角货场与断舰湾的增援不再全走同一条路。

[Attack](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6) or [defend Bellmarket](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&map=bellmarket&operation=blackout&size=6&role=defend) with a choice of approaches. Hold E to back up a teammate at the panel. The Breakwater hangar terminal is clear of the wall, and reinforcements split on Railhead and Shipbreak.

[钟楼交锋](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&sortie=market)让你带小队穿过店铺侧攻 B。[破门竞速](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&sortie=entry)用同一地点练习破门、转火和冲线。五张地图、十四款可驾驶载具、十种玩法；32 对 32 为一名玩家和 63 名 AI。详见[更新记录](../CHANGELOG.md)和[实测记录](PLAYTEST.md)。

[High Noon](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&sortie=market) lets you lead a squad through a shop to flank B. [Breach & Clear](https://garry-tang-274.github.io/battlefield-web-fps-prototype/?build=20261229-r2&sortie=entry) turns the same shop into a time attack. Five maps, fourteen drivable vehicles and ten deployment choices are available. A 32v32 match includes the player and 63 bots. See the [changelog](../CHANGELOG.md) and [playtest record](PLAYTEST.md).

## 下一步 / Next

1. **近距攻防 / Close defence.** 对比实战中玩家走主路或绕侧路后到达目标的时间，以及能否赶上救援或修复。Compare player travel times from Main and Flank, including whether the squad can still rescue a casualty or restore the circuit on arrival.
2. **追击与拦截 / Pursuit.** 信标夺运中追兵跟得更紧，但后程近距离拦截仍少。比较两翼提早切入和留守路口的效果，记录持有者遇敌的距离和掉落位置。Signal pursuers stay closer, but close-range interceptions late in a run are rare. Compare early flank runs with holding junctions, recording contact distances and where carriers drop the beacon.
3. **队友让路 / Squad movement.** 复查低姿瞄准时遮挡反而变多的轨迹，区分狭窄通路与可用的门侧站位。Review the low-aim tracks with more obstruction, separating narrow passages from doorways with space to yield.
4. **大幅转向与高空视野 / Fast turns and aerial views.** 在更多中端显卡上分别测首次部署、快速转身和高空交火。对照帧耗时、输入模式和视角变化，区分画面停顿与输入跳变。Measure first deployment, fast turns and airborne combat on more midrange GPUs. Compare frame times, input mode and camera movement to distinguish stalls from input jumps.
5. **侧翼交通 / Flank traffic.** 对比五张地图接驳车的等待时间和下客位置，再判断哪些路段需要绕行。Compare shuttle delays and drop-off locations across all five maps to identify where a detour would help.

## 需要独立设计的项目 / Separate projects

联网多人需要权威服务器和同步架构。触屏设备需要新的控制方案。

Online multiplayer needs authoritative servers and synchronization. Touchscreens require a separate control scheme.

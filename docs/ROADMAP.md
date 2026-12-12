# 路线图 / Roadmap

## 已发布的玩法 / Playable now

v0.3 在 v0.2 的单人 6 对 6 据点战和自由靶场上，加入了可检视的三维装备、可进入的两处室内空间、两套天气、轮换空投、可破碎木箱、车身碰撞与空间声场。详见[更新记录](../CHANGELOG.md)和[实测记录](PLAYTEST.md)。

v0.3 builds on solo 6-v-6 conquest and the firing range with inspectable equipment, two furnished interiors, two weather presets, alternating supply drops, breakable crates, oriented vehicle collision and spatial audio. See the [changelog](../CHANGELOG.md) and [playtest record](PLAYTEST.md).

## 下一步 / Next

1. **先看帧时间 / Frame pacing.** 在更多中端显卡上记录第一次部署、大幅转向和首次交火时的长帧，区分加载停顿和输入跳变。Measure first deployment, fast turns and first contact on more midrange hardware. Separate frame stalls from jumps in camera angle.
2. **打磨动作和协同 / Animation and teamwork.** 改进近距离动作衔接、穿门和小队协同，让 AI 在据点进攻与防守间做出更有差异的选择。Improve close-up transitions, doorway movement and squad decisions about advancing or holding.
3. **扩展战场 / Another battlefield.** 用现有材质、建模工具与导航规则制作布局不同的第二张地图。Reuse the material library, modelling tools and route checks for a second map with a distinct layout.

## 需要独立设计的项目 / Separate projects

联网多人需要权威服务器和同步架构。可驾驶飞行载具需要飞行控制和更大的活动空间。触屏设备需要新的控制方案。现有运输机自动执行补给航线。

Online multiplayer needs authoritative servers and synchronization. Piloted aircraft would need flight controls and a larger play space. Touchscreens require another control scheme. The current aircraft flies an automated supply route.

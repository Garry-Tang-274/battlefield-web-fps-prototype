# 北行 / Northbound

《群岛前线》的原创配乐只在局势转折时出现。部署界面点「试听」可听一遍冲刺主题，点「停止」不会关闭局内音乐。普通移动、交火、飞行、倒地和自由靶场保留环境声与动作音效。音乐音量可单独调整。

The score plays at turning points. **Play** on the deployment screen auditions the rally theme once; **Stop** ends the preview without muting the match. Movement, contact, flight, going down and free practice keep their own sound effects and ambience. Music has its own volume control.

## 从冲刺到受挫 / From a surge to a setback

大图前线推进需要同时控制两点 12 秒。首线只在临近突破时响起两小节短句，次线换成三小节的对答，末线才在双控持续 3 秒后奏出完整主题。攻方听到圆号和急促的弦乐，守方听到渐密的鼓点。维持双控至少 3 秒后再被打断，攻方会听到低铜管的下行乐句，守方则听到短促的回应。

On a large breakthrough map, the attackers must hold two flags for twelve seconds. The first line gets a brief two-bar cue near the end of the hold, the second a three-bar call and response. On the last line the full theme comes in three seconds into the hold: horns and rapid strings for the attackers, a tightening drum pulse for the defenders. If a hold breaks after at least three seconds, low brass marks the setback for the attackers and a short answer signals relief for the defenders.

[配乐调度](../../src/music.js)还会识别决胜的信标回送、临近胜负的比分和最后倒计时。普通乐句之间至少间隔 27 秒才会再次触发；局势反转可打断自己的前奏，结算尾声优先。每段只播放一次。

The [director](../../src/music.js) also responds to a potential winning beacon return, near-winning scores and the final countdown. It spaces normal cue starts at least 27 seconds apart. A reversal can interrupt its own build-up, and results take priority. Each cue plays once.

| 文件 / Track                                            | 时长 / Seconds | 用途 / Cue                                                        |
| ------------------------------------------------------- | -------------: | ----------------------------------------------------------------- |
| [beacon.ogg](../../assets/music/beacon.ogg)             |           9.15 | 冲刺；后半段用于化险 / Rally; the closing bars also signal relief |
| [soundings.ogg](../../assets/music/soundings.ogg)       |           8.85 | 危局、加时 / Danger and overtime                                  |
| [crosscurrent.ogg](../../assets/music/crosscurrent.ogg) |           7.15 | 次线对答 / Second-line variation                                  |
| [wake.ogg](../../assets/music/wake.ogg)                 |           4.65 | 推进受阻、防线失守 / Broken push or lost line                     |
| [arrival.ogg](../../assets/music/arrival.ogg)           |           7.00 | 胜利，转入 D 大调 / Victory in D major                            |
| [adrift.ogg](../../assets/music/adrift.ogg)             |           6.15 | 失利，大提琴收尾 / Defeat, closing with cello                     |

## 重新渲染 / Render offline

游戏自带成品。仅重做配乐需要 Python 3.12、NumPy、curl 和支持 `libopus` 的 FFmpeg。在仓库根目录运行：

The game includes the finished tracks. To re-render them with Python 3.12, NumPy, curl and FFmpeg with `libopus`, run from the repository root:

```bash
python tools/music/samples.py
python tools/music/score.py
```

第一步将[清单](orchestra.json)中的 [CC0 管弦乐单音](../../THIRD_PARTY_NOTICE.md)缓存到 `.artwork/orchestra/`。第二步按每分钟 128 拍编排管弦乐与合成声部，混音后写入六个 48 kHz 立体声 Ogg Opus 文件。

The first command caches the [listed](orchestra.json) [CC0 instrument notes](../../THIRD_PARTY_NOTICE.md) in `.artwork/orchestra/`. The second arranges the orchestra and synthesizers at 128 BPM, then mixes and writes six stereo 48 kHz Ogg Opus files.

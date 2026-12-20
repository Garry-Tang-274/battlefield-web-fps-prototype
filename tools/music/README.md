# 北行 / Northbound

《群岛前线》的原创配乐只在局势转折时出现。部署界面点「试听」可听一遍冲刺主题，点「停止」不会关闭局内音乐。普通移动、交火、飞行、倒地和自由靶场保留环境声与动作音效。音乐音量可单独调整。

The score plays at turning points. **Play** on the deployment screen auditions the rally theme once; **Stop** ends the preview without muting the match. Movement, contact, flight, going down and free practice keep their own sound effects and ambience. Music has its own volume control.

圆号先奏出「下行四度、上行六度」的呼号。第二遍，左右两道钢索拨弦错开几毫秒应答，冲刺最后一拍前突然收住，再落到重鼓上。危局里，低音和闷奏逐步加密；受挫时，低音下坠，浮标钟声一层层退远。只有胜利尾声把小三度升成大三度。

The horn call drops a fourth and leaps up a sixth. Two slightly staggered plucked steel strings answer from opposite sides. The ensemble cuts away just before the last drum hit. Muted strokes tighten as the position becomes precarious. A setback leaves a falling bass note and receding buoy bells. Only the victory cadence raises the minor third to a major third.

## 从冲刺到受挫 / From a surge to a setback

大图前线推进需要同时控制两点 12 秒。首线只在临近突破时响起两小节短句，次线换成三小节的对答，末线才在双控持续 3 秒后奏出完整主题。攻方听到圆号和急促的弦乐，守方听到渐密的鼓点。维持双控至少 3 秒后再被打断，攻方会听到低铜管的下行乐句，守方则听到短促的回应。

On a large breakthrough map, the attackers must hold two flags for twelve seconds. The first line gets a brief two-bar cue near the end of the hold, the second a three-bar call and response. On the last line the full theme comes in three seconds into the hold: horns and rapid strings for the attackers, a tightening drum pulse for the defenders. If a hold breaks after at least three seconds, low brass marks the setback for the attackers and a short answer signals relief for the defenders.

断电奇袭按**防线最早可能失守的时间**配乐，启动单个终端不一定会触发。三道防线分别在倒计时剩 5.4、7.15、9.15 秒时进入乐句。剩余时间已进入 12 秒内、守军又成功解除危机时，攻守双方会听到不同的回应。终端最后五秒发出的定位音、拆除确认和断电声都是音效，音乐静音后仍可听到。

In a blackout assault the director follows **the time to a possible breach**, not the first terminal to be armed. The three lines enter with 5.4, 7.15 and 9.15 seconds left respectively. If defenders disarm a decisive countdown once it has reached the last twelve seconds, the two sides hear different responses. The terminal’s last five seconds of positional pips, disarm confirmation and power cut are effects, still audible with music muted.

[配乐调度](../../src/music.js)还会识别决胜的信标回送、临近胜负的比分和最后倒计时。普通乐句之间至少间隔 27 秒才会再次触发；局势反转可打断自己的前奏，结算尾声优先。每段只播放一次。

The [director](../../src/music.js) also responds to a potential winning beacon return, near-winning scores and the final countdown. It spaces normal cue starts at least 27 seconds apart. A reversal can interrupt its own build-up, and results take priority. Each cue plays once.

## 末线与终局 / The last line

只有最后一道防线真正接近突破时，才会听到《破浪》。这条分轨与攻方或守方的主题同步起奏：手鼓和短弓轮流填入弱拍，第四小节后的重音引出三拍追句。最后留下的纯五度没有定下大小调，胜负揭晓时由下一段接过。

Only a decisive push on the last line brings in *Crest*. This layer plays in sync with either side’s theme. Hand drums and short string strokes trade offbeats. The accent after bar four launches a three-beat answer that leaves the fifth open for either ending.

逆转或结算时，若上一句还在演奏，下一句对准最近可用的正拍或反拍，前一句留一点余响。战况提示和结算画面不等节拍。若胜负在逆转乐句进入前已定，尾声直接接替它。

During a reversal or a result, the next phrase enters on a beat or offbeat of the one still playing. A short tail crosses the new attack. Match feedback and the results screen stay immediate. If the result overtakes a reversal before its first note, the ending takes its place.

六段独立乐句在启用音乐后载入；进入末线才另取《破浪》。分轨未及时到达时，照常播放原主题，途中不补入。一段未能载入不影响其他段；错过的战场事件不补播。

The six independent cues load when music is enabled. *Crest* loads only on reaching the last line. If that layer is late, the original theme plays alone. No layer is spliced in mid-phrase and a missed event is not replayed.

| 文件 / Track                                            | 时长 / Seconds | 用途 / Cue                                                        |
| ------------------------------------------------------- | -------------: | ----------------------------------------------------------------- |
| [beacon.ogg](../../assets/music/beacon.ogg)             |           9.15 | 冲刺；后半段用于化险 / Rally; the closing bars also signal relief |
| [soundings.ogg](../../assets/music/soundings.ogg)       |           8.85 | 危局、加时 / Danger and overtime                                  |
| [crosscurrent.ogg](../../assets/music/crosscurrent.ogg) |           7.15 | 次线对答 / Second-line variation                                  |
| [wake.ogg](../../assets/music/wake.ogg)                 |           4.65 | 推进受阻、防线失守 / Broken push or lost line                     |
| [arrival.ogg](../../assets/music/arrival.ogg)           |           7.00 | 胜利，转入 D 大调 / Victory in D major                            |
| [adrift.ogg](../../assets/music/adrift.ogg)             |           6.15 | 失利，大提琴收尾 / Defeat, closing with cello                     |
| [crest.ogg](../../assets/music/crest.ogg)               |           9.89 | 末线分轨，与冲刺或危局同奏 / Final-line layer under either theme  |

## 重新渲染 / Render offline

游戏自带成品。仅重做配乐需要 Python 3.12、NumPy、curl 和支持 `libopus` 的 FFmpeg。在仓库根目录运行：

The game includes the finished tracks. To re-render them with Python 3.12, NumPy, curl and FFmpeg with `libopus`, run from the repository root:

```bash
python tools/music/samples.py
python tools/music/score.py
```

第一步将[清单](orchestra.json)中的 [CC0 管弦乐单音](../../THIRD_PARTY_NOTICE.md)缓存到 `.artwork/orchestra/`。第二步按每分钟 128 拍编排。钢索拨弦的泛音、失真与箱体共鸣，以及低音簧片、底鼓和浮标钟声均由脚本合成。混音后写入六段乐曲和一条末线分轨，均为 48 kHz 立体声 Ogg Opus。

The first command caches the [listed](orchestra.json) [CC0 instrument notes](../../THIRD_PARTY_NOTICE.md) in `.artwork/orchestra/`. The second arranges the score at 128 BPM. It synthesizes the steel-string partials, overdrive and cabinet response, low reeds, kick and buoy bell, then mixes the six cues and final-line layer to stereo 48 kHz Ogg Opus.

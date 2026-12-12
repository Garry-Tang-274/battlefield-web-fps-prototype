# 北行 / Northbound

游戏已包含[渲染好的配乐](../../assets/music/)，游玩无需下载采样或运行脚本。《北行》是为《群岛前线》创作的 D 小调乐曲，4/4 拍、每分钟 96 拍。三个声部从同一拍开始，每 24 小节（60 秒）循环。

The [finished tracks](../../assets/music/) ship with the game. No sample downloads or scripts are needed to play. The original score is in D minor, 4/4 at 96 BPM. Three synchronized layers loop every 24 bars (60 seconds).

- `soundings.ogg`：和声底层 / harmonic bed
- `beacon.ogg`：主题旋律 / main theme
- `wake.ogg`：节奏层 / rhythmic pulse
- `arrival.ogg`、`adrift.ogg`：两种 7 秒尾声 / two 7-second endings

[游戏中的混音器](../../src/music.js)在部署、飞行与地面行动之间调整各层音量，保持拍点连续。

The [in-game mixer](../../src/music.js) changes the balance for deployment, flight and ground action without restarting the beat.

## 重新渲染 / Render offline

准备 Python 3.12、NumPy、curl 和带 `libopus` 的 FFmpeg。在仓库根目录运行：

With Python 3.12, NumPy, curl and FFmpeg with `libopus` available, run from the repository root:

```bash
python tools/music/samples.py
python tools/music/score.py
```

第一步将[清单](orchestra.json)中的 [CC0 管弦乐单音](../../THIRD_PARTY_NOTICE.md)下载至本地 `.artwork/orchestra/`。第二步编排乐器、合成与混音，重新写入五个 48 kHz 立体声 Ogg Opus 文件。

The first step caches the [listed](orchestra.json) [CC0 instrument notes](../../THIRD_PARTY_NOTICE.md) in `.artwork/orchestra/`. The second arranges, synthesizes and mixes the score, replacing the five 48 kHz stereo Ogg Opus files.

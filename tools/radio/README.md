# 指挥台与小队 / Control and squad

游戏只加载一条[普通话音轨](../../assets/radio/dispatch.ogg)，含 16 句指挥台通报和 9 句小队、支援机与车内通话，不运行语音模型。两者共用电台开关；关闭电台或把音效音量调到零时不会发起新请求。

同一时间只播一句，不排队补播。队友确认命令和致谢合计最多每 7 秒一次。手雷预警和现场救援可以打断普通通报，但会给增援告急、终端警报和战线变化让路。

The [in-game reel](../../assets/radio/dispatch.ogg) contains 16 Mandarin calls from Control and nine squad, air support and cockpit lines. Both use the same radio switch. No speech model runs in the game. With radio disabled or effects muted, it makes no new requests. Only one line plays at a time; missed calls are never queued. Acknowledgments and thanks share a seven-second cooldown. Grenade and rescue calls can interrupt routine reports, but yield to critical alerts.

## 音色与许可 / Voice and license

* 原始模型：[MyShell.ai · MeloTTS-Chinese](https://huggingface.co/myshell-ai/MeloTTS-Chinese/blob/af5d207a364ea4208c6f589c89f57f88414bdd16/README.md)。模型卡标明 MIT，许可段明确允许商业和非商业使用。[原始配置](https://huggingface.co/myshell-ai/MeloTTS-Chinese/blob/af5d207a364ea4208c6f589c89f57f88414bdd16/config.json)仅列出一个内置音色 `ZH`。
* 本地使用的 [ONNX 转换](https://huggingface.co/csukuangfj/vits-melo-tts-zh_en/blob/a0d5c6a264c0ef92d70d8661d8cc502d79627cd6/README.md)注明只有一个中英双语女声，保留了 [MyShell.ai 的 MIT 许可](https://huggingface.co/csukuangfj/vits-melo-tts-zh_en/blob/a0d5c6a264c0ef92d70d8661d8cc502d79627cd6/LICENSE)。[许可全文](MELO-LICENSE.txt)。
* 原创台词使用上述单一内置音色离线合成、剪辑和处理。模型卡及许可没有另设输出分发限制。仓库仅收录合成的音频，不附模型、运行库、真人参考录音或第三方语音包。

The [original model card](https://huggingface.co/myshell-ai/MeloTTS-Chinese/blob/af5d207a364ea4208c6f589c89f57f88414bdd16/README.md) identifies the model as MIT-licensed and explicitly permits commercial and non-commercial use. Only the built-in `ZH` speaker listed in the original configuration was used. The ONNX conversion above retains the [MyShell.ai MIT notice](MELO-LICENSE.txt). Neither the model card nor the license adds a restriction on distributing synthesized audio. These are offline renders of original lines, not a voice clone or clips taken from a game. No model weights, reference recordings or inference software ship with the game.

## 重新混音 / Render offline

在仓库根目录运行 `python tools/radio/render.py`。需要 Python 3.12、NumPy、SciPy 和带 `libopus` 的 FFmpeg。[指挥台](dispatch.flac)与[小队](squad.flac)两条干声母带均为 16 kHz 单声道，已按下表顺序剪辑，无需下载语音模型。修改剪辑长度时，用脚本输出的起始位置和长度（毫秒）更新[播放索引](../../src/dispatch.js)。

Run `python tools/radio/render.py` from the repository root with Python 3.12, NumPy, SciPy and FFmpeg with `libopus`. The 16 kHz mono dry masters for [Control](dispatch.flac) and the [squad](squad.flac) contain the edited takes in the order below. No model is needed to render the effects. If a cut changes length, copy the printed offsets and lengths in milliseconds to the [playback index](../../src/dispatch.js).

原始语音在 CPU 上用 [sherpa-onnx 2.0.4](https://github.com/k2-fsa/sherpa-onnx) 合成，使用转换包的 `model.onnx`、`lexicon.txt`、`tokens.txt`。每句用不同语速试录，保留清楚的字头，分句剪接并微调音高和停顿。小队沿用同一音色，音调略低。混音在 48 kHz 下完成，输出单声道 Ogg Opus，各句之间留出 100 毫秒。

* 指挥台：近讲话筒、自动增益、按键、载波与静噪器，296–3520 Hz。
* 现场预警、救援、致谢：呼吸声和短反射，151–6120 Hz，无电台开关声。
* 命令回应：小队耳麦，230–4530 Hz，比指挥台更短的尾音。

The original 44.1 kHz takes were synthesized locally with sherpa-onnx 2.0.4 on CPU using the conversion’s `model.onnx`, `lexicon.txt` and `tokens.txt`. Phrases were selected for consonant clarity, cut together and adjusted for pitch and timing. The squad uses the same voice pitched slightly lower. At 48 kHz, Control gets a narrow 296–3520 Hz radio with gain control, relay contacts, carrier noise and squelch. Local warnings, rescue and thanks use breath and short reflections at 151–6120 Hz without relay clicks. Orders receive a shorter, clearer 230–4530 Hz headset reply. The mono Ogg Opus reel leaves 100 ms between clips.

| ID | 普通话录音 / Recorded line |
| --- | --- |
| drop | 进入投放区，准备离机。 |
| defend | 终端遇袭，立刻回防！ |
| linked | 终端已接入，守住它！ |
| cleared | 入侵已排除。 |
| advance | 防线突破，继续推进！ |
| retreat | 防线失守，撤向下一道防线！ |
| smoke | 烟幕就位，前进！ |
| supply | 补给到位。 |
| low | 增援即将耗尽。 |
| victory | 战区已控制。 |
| defeat | 行动中止，撤离！ |
| overtime | 最后一搏，坚持住！ |
| secure | 目标已控制。 |
| lost | 目标失守。 |
| sprint | 最后一个航标，集中掩护！ |
| extract | 带上黑匣，返回回收站！ |
| grenade | 有手雷！ |
| reviving | 撑住，我来！ |
| thanks | 多谢！ |
| follow | 我跟你走。 |
| hold | 我守这里。 |
| rally | 明白，正在靠拢。 |
| cover | 我来掩护，走！ |
| lock | 锁定警报！ |
| inbound | 收到，正在接近。 |

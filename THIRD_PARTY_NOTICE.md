# 第三方说明 / Third-party notices

## 运行库 / Runtime libraries

| 本地文件 / Files                              | 上游 / Upstream                                                         | 许可 / License                                        |
| --------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| `vendor/three.min.js`、`vendor/GLTFLoader.js` | [Three.js r128 (0.128.0)](https://github.com/mrdoob/three.js/tree/r128) | [MIT · three.js authors](vendor/THREE-LICENSE.txt)    |
| `vendor/meshopt_decoder.js`                   | [meshoptimizer 0.25](https://github.com/zeux/meshoptimizer/tree/v0.25)  | [MIT · Arseny Kapoulkine](vendor/MESHOPT-LICENSE.txt) |

浏览器端库随仓库分发。独立的离线建模工具使用的依赖版本见 [tools/art/package-lock.json](tools/art/package-lock.json)。

Browser libraries ship with the repository. The separate offline modelling tools pin their dependencies in [tools/art/package-lock.json](tools/art/package-lock.json).

本地 `vendor/three.min.js` 在原 r128 上加入两处可选的 `debug.deferLink` 回调：预热阶段延后检查程序链接结果和查询 uniform。未安装回调时保留原来的同步路径。上游许可和署名保留。

The bundled `vendor/three.min.js` modifies r128 with two optional `debug.deferLink` hooks. They defer program link checks and uniform lookup during warm-up. Without the hooks the original synchronous path runs. The upstream notice and licence are retained.

## Poly Haven · CC0

以下三维扫描、材质与天空照片来自 [Poly Haven](https://polyhaven.com/license)，素材按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。作者列按素材页列出；内部文件名仅表示游戏中的用途。

The following models, surfaces and sky photographs are [Poly Haven assets](https://polyhaven.com/license) released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Credits refer to the source artists. The local names describe in-game uses.

- `assets/models/`：下表中的 16 个扫描模型经缩放、网格简化和压缩，贴图已内嵌。部分模型包含两级细节；树冠由原树的纹理和叶簇重建。植被遮罩保留透明通道。
- The 16 scans listed below were resized, decimated and packed with embedded textures. Selected props have two detail levels. The island tree uses a rebuilt canopy; cutout foliage retains transparency.
- `assets/surfaces/*.webp`：每项包含色彩贴图和后缀为 `-nr` 的法线 XY／粗糙度贴图。织物、皮革和金属底色经中性化以便染色。
- Surfaces pair a colour map with a packed normal XY/roughness map (`-nr`). Fabric, leather and metal base colours were neutralized for tinting.
- `assets/cloudbreak.jpg`、`assets/squall.jpg`：两张天空全景由 HDR 源图转换。
- The two sky panoramas were converted from HDR originals.

| 游戏资源 / Game asset   | 原始素材 / Source                                                            | 作者 / Artists                       |
| ----------------------- | ---------------------------------------------------------------------------- | ------------------------------------ |
| `models/case.glb`       | [Old Military Crate](https://polyhaven.com/a/old_military_crate)             | Jack Mava                            |
| `models/cargo.glb`      | [Wooden Military Crate](https://polyhaven.com/a/wooden_military_crate)       | Prabhjinder Singh                    |
| `models/barrier.glb`    | [Concrete Road Barrier 02](https://polyhaven.com/a/concrete_road_barrier_02) | Amal Kumar                           |
| `models/basalt.glb`     | [Rock 07](https://polyhaven.com/a/rock_07)                                   | Jenelle van Heerden                  |
| `models/compressor.glb` | [Old Military Compressor](https://polyhaven.com/a/old_military_compressor)   | Brian Speight                        |
| `models/drum.glb`       | [Barrel 03](https://polyhaven.com/a/barrel_03)                               | Serhii Khromov                       |
| `models/ferns.glb`      | [Fern 02](https://polyhaven.com/a/fern_02)                                   | Rob Tuytel, Rico Cilliers            |
| `models/weeds.glb`      | [Weed Plant 02](https://polyhaven.com/a/weed_plant_02)                       | Rob Tuytel, Rico Cilliers            |
| `models/tufts.glb`      | [Grass Bermuda 01](https://polyhaven.com/a/grass_bermuda_01)                 | Rico Cilliers                        |
| `models/brush.glb`      | [Wild Rooibos Bush](https://polyhaven.com/a/wild_rooibos_bush)               | James Ray Cock, Jenelle van Heerden  |
| `models/tyre.glb`       | [Old Tyre](https://polyhaven.com/a/old_tyre)                                 | MP                                   |
| `models/utility.glb`    | [Utility Box 02](https://polyhaven.com/a/utility_box_02)                     | James Ray Cock                       |
| `models/sack.glb`       | [Cement Bag](https://polyhaven.com/a/cement_bag)                             | PierreB3D                            |
| `models/shingle.glb`    | [Sand Rocks Small 01](https://polyhaven.com/a/sand_rocks_small_01)           | Rob Tuytel, Rico Cilliers            |
| `models/reef.glb`       | [Coast Rocks 01](https://polyhaven.com/a/coast_rocks_01)                     | Rob Tuytel, Rico Cilliers            |
| `models/mangrove.glb`   | [Island Tree 02](https://polyhaven.com/a/island_tree_02)                     | Rob Tuytel, Rico Cilliers            |
| `surfaces/runway`       | [Road Damaged 2](https://polyhaven.com/a/road_damaged_2)                     | Dimitrios Savva                      |
| `surfaces/shale`        | [Coast Sand 03](https://polyhaven.com/a/coast_sand_03)                       | Rob Tuytel                           |
| `surfaces/scrub`        | [Sparse Grass](https://polyhaven.com/a/sparse_grass)                         | Amal Kumar                           |
| `surfaces/bunker`       | [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004)               | Dario Barresi, Charlotte Baglioni    |
| `surfaces/oxide`        | [Worn Corrugated Iron](https://polyhaven.com/a/worn_corrugated_iron)         | Jenelle van Heerden, Dimitrios Savva |
| `surfaces/bark`         | [Palm Tree Bark](https://polyhaven.com/a/palm_tree_bark)                     | Dimitrios Savva, Rico Cilliers       |
| `surfaces/slab`         | [Hangar Concrete Floor](https://polyhaven.com/a/hangar_concrete_floor)       | Dimitrios Savva                      |
| `surfaces/patina`       | [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04)                     | Amal Kumar                           |
| `surfaces/weave`        | [Denim Fabric 03](https://polyhaven.com/a/denim_fabric_03)                   | colormass, Rico Cilliers             |
| `surfaces/hide`         | [Fabric Leather 02](https://polyhaven.com/a/fabric_leather_02)               | Rob Tuytel                           |
| `cloudbreak.jpg`        | [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky)  | Greg Zaal, Jarod Guest               |
| `squall.jpg`            | [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky)    | Jarod Guest, Sergej Majboroda        |

## 管弦乐采样 / Orchestral samples

[《北行》](tools/music/)的作曲与编曲均为本项目原创。管弦乐部分使用 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) 的[乐器单音](tools/music/orchestra.json)。采样按 [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) 提供。录音：Sam Gossner、Simon Dalzell；采样剪辑：Elan Hickler（Soundemote）。

[*Northbound*](tools/music/) was composed and arranged for this project. Its orchestral parts use the [listed instrument notes](tools/music/orchestra.json) from VSCO 2 Community Edition (CC0 1.0), recorded by Sam Gossner and Simon Dalzell and cut by Elan Hickler (Soundemote).

[编曲脚本](tools/music/score.py)将采样与合成的钢索拨弦、低音簧片、底鼓和浮标钟声混合。`assets/music/` 收录六段独立乐句和两条分轨[《破浪》](assets/music/crest.ogg)与[《暗流》](assets/music/undertow.ogg)，不附原始采样库。

The [arrangement](tools/music/score.py) mixes these samples with synthesized steel strings, bass reeds, kick and buoy bells. The game ships six standalone cues and two layers, [*Crest*](assets/music/crest.ogg) and [*Undertow*](assets/music/undertow.ogg), without the source sample library.

## 普通话语音 / Mandarin voice lines

[游戏语音](assets/radio/dispatch.ogg)包含 16 句指挥台通报和 9 句小队、空中支援及车内通话。原创台词使用 [MyShell.ai · MeloTTS-Chinese](https://huggingface.co/myshell-ai/MeloTTS-Chinese/blob/af5d207a364ea4208c6f589c89f57f88414bdd16/README.md) 的内置音色 `ZH`，通过 [csukuangfj 的 ONNX 转换版](https://huggingface.co/csukuangfj/vits-melo-tts-zh_en/blob/a0d5c6a264c0ef92d70d8661d8cc502d79627cd6/README.md) 和 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 离线合成。原模型卡标明 MIT，转换版保留了 [MyShell.ai 的 MIT 许可](tools/radio/MELO-LICENSE.txt)。

The [in-game reel](assets/radio/dispatch.ogg) contains 16 Control calls and nine squad, air support and cockpit lines. The project synthesized its own dialogue offline using the built-in `ZH` voice of MyShell.ai’s MeloTTS-Chinese, csukuangfj’s ONNX conversion and sherpa-onnx. The original model card lists MIT; the conversion retains the [MyShell.ai MIT notice](tools/radio/MELO-LICENSE.txt).

[台词与混音工具](tools/radio/)附两条剪辑后的合成干声：[指挥台](tools/radio/dispatch.flac)和[小队](tools/radio/squad.flac)。仓库不包含模型权重、推理软件或真人参考录音。

The [script and mixing tools](tools/radio/) include two edited dry masters of the synthesized speech: [Control](tools/radio/dispatch.flac) and [squad](tools/radio/squad.flac). No model weights, inference software or human reference recordings ship with the repository.

## 项目原创 / Original work

[建模工作间](tools/art/)提供 28 个原创模型的源码，包括角色、手套与手表、六套手持装备、十四款可驾驶载具、铁路车辆、运输机和货轮。模型表面使用上表所列材质及程序化纹理。

The [model workshop](tools/art/) contains sources for 28 original models: characters, gloves and watch, six hand-held props, fourteen playable vehicles, rolling stock, supply aircraft and a coaster. Model finishes combine the credited materials above with procedural textures.

| 资源 / Assets | 来源 / Production |
| --- | --- |
| `assets/loadout.webp` | [从五件首发装备模型绘制的剪影 / Silhouettes rendered from the five starting weapons](tools/art/silhouettes.mjs) |
| `assets/briefings/` | 岬角货场、潮门电站、断舰湾与钟楼街四张载入图，取自游戏实景 / Four in-engine loading views of Railhead, Floodgate, Shipbreak and Bellmarket |
| `assets/sorties/` | 「精选行动」的八张简报图，取自游戏实景 / Eight Featured Ops briefing stills captured in-engine |
| `assets/bellmarket.webp` | 钟楼街地图预览，取自游戏实景 / Bellmarket map preview captured in-engine |
| `assets/sights/` | 靶场腰射和开镜画面，用于准星预览 / Hip-fire and aimed views captured at the range for the reticle preview |
| `assets/breakwater.jpg`、`assets/screenshots/` | 载入图和文档截图，取自游戏实景 / Loading image and documentation screenshots captured in-engine |

本项目在运行时生成海岛、棕榈、植被摆动、电站与闸门、钟楼街店铺与钟楼、破门楔、断舰、护卫舰、火控器、雷幕炮架与无人机、风机、架空线、靶场、护送航标、黑匣、支援站、降落伞、残骸特效和界面。交火、破拆、钟声、动作、载具和海岸环境音效由项目代码通过 Web Audio 合成。

The game generates the islands, palms, vegetation motion, power plant and gates, Bellmarket shops and clock tower, the Wedge, split hulls, frigates, relay masts, the Rainline rack and quadcopter, wind turbines, overhead cables, firing range, escort drones, black boxes, field stations, parachutes, wreck effects and interface at runtime. Project code synthesizes combat, breaching, bell, movement, vehicle and coastal sound effects with Web Audio.

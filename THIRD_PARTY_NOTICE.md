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

- `assets/models/*.glb`：重新确定比例、简化网格、压缩并内嵌贴图。部分模型包含两级细节；树冠由原树的纹理和叶簇重建。植被遮罩保留透明通道。
- Models were resized, decimated and packed with embedded textures. Selected props have two detail levels. The island tree uses a rebuilt canopy; cutout foliage retains transparency.
- `assets/surfaces/*.webp`：每项包含色彩贴图和后缀为 `-nr` 的法线 XY／粗糙度贴图。织物、皮革和金属底色经中性化以便染色。
- Surfaces pair a colour map with a packed normal XY/roughness map (`-nr`). Fabric, leather and metal base colours were neutralized for tinting.
- `assets/*.jpg`：两张环境全景由 HDR 源图转换。载入图和文档截图取自游戏引擎。
- The two sky panoramas were converted from HDR originals. The loading image and documentation screenshots are renders of the game.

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

《北行》使用 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) 中的单音采样，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。演奏采样库 / Sample library: Sam Gossner & Simon Dalzell. 采样剪辑 / Sample cutting: Elan Hickler (Soundemote).

*Northbound* uses the CC0 instrument notes listed in [orchestra.json](tools/music/orchestra.json). The game ships six rendered audio tracks, not the source sample library.

## 项目原创 / Original work

角色、手套与手表、六套手持装备、十三款可驾驶载具、铁路车辆、运输机和货轮的建模源码见 [tools/art](tools/art/)。电站与闸门、护送航标、黑匣、支援站、海岛、棕榈、降落伞、植被摆动、界面和 Web Audio 声音由本项目实现。模型表面使用上表所列材质及程序化纹理。

The [modelling sources](tools/art/) cover the characters, gloves and watch, six hand-held props, thirteen playable vehicles, rolling stock, supply aircraft and coaster. The game generates the plant and gates, escort drones, cases, field stations, island terrain, palms, parachute, vegetation motion, interface and Web Audio soundscape. Model finishes combine the credited materials above with procedural textures.

原创配乐与编曲 / Original score and arrangement: [Northbound · 北行](tools/music/).

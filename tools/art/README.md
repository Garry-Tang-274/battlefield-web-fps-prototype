# 模型工作间 / Model workshop

游戏直接读取已提交的 GLB 文件。只在修改项目原创模型或菜单剪影时使用这些工具。

The game reads the committed GLB files directly. Use this workshop only to change the project's original meshes or the menu silhouettes.

## 预览导出 / Preview an export

在仓库根目录运行，使用 Node.js 22.12+（本次使用 Node 24）。最后一个路径相对于 `tools/art`。下列命令写入本地预览目录，不替换游戏资源。

Run from the repository root with Node.js 22.12+ (tested with Node 24). The last argument is relative to `tools/art`. These commands write a local preview without replacing game assets.

```bash
npm ci --prefix tools/art
npm --prefix tools/art run build -- ../../.artwork/preview
```

去掉最后的 `-- ../../.artwork/preview`，会直接更新 `assets/models` 中的 21 个原创模型及 `assets/loadout.webp`。仅重绘剪影使用 `npm --prefix tools/art run icons`。导出后在仓库根目录运行 `npm run check`，再进入游戏检查姿势、光照和近远切换。

Omitting `-- ../../.artwork/preview` replaces the 21 original models under `assets/models` and the menu atlas at `assets/loadout.webp`. Use `npm --prefix tools/art run icons` to regenerate just the silhouettes. Run `npm run check` at the repository root, then inspect poses, lighting and distance transitions in the game.

## 资源约定 / Asset contract

| 源码 / Source                            | 输出 / Output                                                                            |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `operator.mjs`                           | `lead`（部署 / portrait）、`operator`（近景 / close）、`patrol`（远景 / distant）        |
| `loadout.mjs`, `gloves.mjs`              | `ar`, `vx`, `m12`, `s82`, `p17`, `gloves`                                                |
| `scout.mjs`, `mako.mjs`, `swift.mjs`     | `scout`、`mako`、`swift`：侦察车、越野车和摩托 / scout, quad and trail bike              |
| `bison.mjs`, `atlas.mjs`                 | `bison`、`atlas`：履带运输车和六轮补给车 / tracked shuttle and six-wheel supply lorry    |
| `ray.mjs`, `petrel.mjs`, `osprey.mjs`    | `ray`、`petrel`、`osprey`：气垫船、直升机和倾转机 / hovercraft, helicopter and tiltrotor |
| `skylark.mjs`, `coaster.mjs`, `rail.mjs` | `skylark`、`coaster`、`switcher`、`cistern`：场景交通工具 / scenery vehicles             |
| `silhouettes.mjs`                        | `loadout.webp`：从五件模型生成的透明遮罩 / alpha mask rasterized from all five meshes    |

采用米制、Y 轴向上、负 Z 轴向前。命名节点是动画转轴；改名时同时更新运行时和 [资源检查](../../scripts/check-art.mjs)。材质名由 [art.js](../../src/art.js) 映射到游戏材质。

Units are metres, +Y is up and −Z is forward. Named nodes are animation pivots. Rename them in the runtime and [asset checks](../../scripts/check-art.mjs) together. [art.js](../../src/art.js) maps finish names to in-game surfaces.

## 验收载具 / Reviewing vehicles

先在整备间旋转车体、试换涂装，再出发按 V 切换座舱，检查前方视野和仪表读数。驾驶眼点由 [vehicles.js](../../src/vehicles.js) 的 `eye` 和 `eyeZ` 定义；四款新封闭座舱共用 [transport.mjs](transport.mjs) 的建模基准。移动玻璃框架时，请同步检查 [windscreen.js](../../src/windscreen.js) 中的雨刷范围。

Rotate the body and switch finishes in the locker, then deploy and press V to check sightlines and instrument readings. The `eye` and `eyeZ` coordinates in [vehicles.js](../../src/vehicles.js) locate the driver. Four enclosed cabs share a modelling origin in [transport.mjs](transport.mjs). When moving a frame, check the wiper sweep in [windscreen.js](../../src/windscreen.js).

远景节点 `distant_<id>` 与近景同轴，单独绘制，不参与近景遮蔽烘焙。野牛的 128 块履带板、14 只路轮以及阿特拉斯的六只车轮在 [running-gear.js](../../src/running-gear.js) 内实例化；雨燕和越野车共用 `swift` 中的手套和袖口。验收时两种车把都应检查。

Each `distant_<id>` shell shares the close-up origin but renders separately and does not occlude the detailed mesh during baking. [running-gear.js](../../src/running-gear.js) instances Bison's 128 track shoes and 14 wheels and Atlas's six wheels. Swift and Mako share the glove and sleeve sockets from `swift`; inspect both grips after editing them.

`sculpt.mjs` 按转轴和材质合并几何体，`occlusion.mjs` 从多个方向烘焙顶点遮蔽。重复贴图的 UV 坐标超出 0–1，导出器跳过这部分坐标量化是预期行为。第三方扫描件和环境贴图已单独打包，不由此工具生成；来源见 [第三方说明](../../THIRD_PARTY_NOTICE.md)。

`sculpt.mjs` batches geometry per pivot and finish. `occlusion.mjs` bakes multi-directional vertex occlusion. Tiled UVs exceed 0–1; skipping their quantization is intentional. Separately packed scans and environment textures are not regenerated here. See [third-party notices](../../THIRD_PARTY_NOTICE.md).

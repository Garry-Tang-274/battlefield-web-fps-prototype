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

去掉最后的 `-- ../../.artwork/preview`，会直接更新 `assets/models` 中的 28 个原创模型及 `assets/loadout.webp`。仅重绘剪影使用 `npm --prefix tools/art run icons`。导出后在仓库根目录运行 `npm run check`，再进入游戏检查姿势、光照和近远切换。

Omitting `-- ../../.artwork/preview` replaces the 28 original models under `assets/models` and the menu atlas at `assets/loadout.webp`. Use `npm --prefix tools/art run icons` to regenerate just the silhouettes. Run `npm run check` at the repository root, then inspect poses, lighting and distance transitions in the game.

## 资源约定 / Asset contract

| 源码 / Source                            | 输出 / Output                                                                            |
| ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| `operator.mjs`                           | `lead`（部署 / portrait）、`operator`（近景 / close）、`patrol`（远景 / distant）        |
| `loadout.mjs`, `gloves.mjs`              | `ar`, `vx`, `m12`, `s82`, `p17`, `gloves`                                                |
| `rift.mjs`                               | `rift`：局内装备，不占用首发槽 / in-match equipment outside the starting loadout         |
| `scout.mjs`, `mako.mjs`, `swift.mjs`     | `scout`、`mako`、`swift`：侦察车、越野车和摩托 / scout, quad and trail bike              |
| `bison.mjs`, `atlas.mjs`                 | `bison`、`atlas`：履带运输车和六轮补给车 / tracked shuttle and six-wheel supply lorry    |
| `ray.mjs`, `petrel.mjs`, `osprey.mjs`    | `ray`、`petrel`、`osprey`：气垫船、直升机和倾转机 / hovercraft, helicopter and tiltrotor |
| `orca.mjs`, `kite.mjs`, `command.mjs`    | `orca`、`kite`：岩鲸坦克和赤鸢双座直升机 / tank and tandem helicopter                    |
| `squall.mjs`                             | `squall`：暴雨履带火箭炮车 / tracked rocket launcher                                     |
| `bastion.mjs`, `marlin.mjs`              | `bastion`、`marlin`：磐蟹机甲和旗鱼双体艇 / quadruped walker and amphibious catamaran    |
| `peregrine.mjs`                          | `peregrine`：游隼喷气战机 / Peregrine jet                                                |
| `skylark.mjs`, `coaster.mjs`, `rail.mjs` | `skylark`、`coaster`、`switcher`、`cistern`：场景交通工具 / scenery vehicles             |
| `silhouettes.mjs`                        | `loadout.webp`：从五件模型生成的透明遮罩 / alpha mask rasterized from all five meshes    |

采用米制、Y 轴向上、负 Z 轴向前。命名节点是动画转轴；改名时同时更新运行时和 [资源检查](../../scripts/check-art.mjs)。材质名由 [art.js](../../src/art.js) 映射到游戏材质。

Units are metres, +Y is up and −Z is forward. Named nodes are animation pivots. Rename them in the runtime and [asset checks](../../scripts/check-art.mjs) together. [art.js](../../src/art.js) maps finish names to in-game surfaces.

## 验收载具 / Reviewing vehicles

[暴雨](../../src/squall-view.js)用车身后部枢轴抬起四管发射架。停车标点，按 G 检查支撑臂、仰角、发射顺序和收架；再次试射，在首发前移动车体确认取消。步兵的[雷幕炮架与无人机](../../src/rainline-view.js)由运行时代码装配，不属于 GLB。

[Squall](../../src/squall-view.js) elevates its four-tube pod around a rear pivot. Mark a spot from rest, press G and check spades, elevation, tube order and retraction. Repeat and move before ignition to test cancellation. The infantry [Rainline rack and quad](../../src/rainline-view.js) are built at runtime, outside the GLB set.

先在整备间旋转车体、试换涂装，再出发按 V 切换座舱，检查前方视野和仪表读数。驾驶眼点由 [vehicles.js](../../src/vehicles.js) 的 `eye` 和 `eyeZ` 定义；在赤鸢上按 Z 切到前座，检查 `crewEye` 和 `crewEyeZ`。移动玻璃框架时，请同步检查 [windscreen.js](../../src/windscreen.js) 中的雨刷范围；游隼使用随速度变化的雨痕。

Rotate the body and switch finishes in the locker, then deploy and press V to check sightlines and instrument readings. The `eye` and `eyeZ` coordinates in [vehicles.js](../../src/vehicles.js) locate the driver. In Kite, press Z to check the forward seat at `crewEye` and `crewEyeZ`. When moving a frame, check the wiper sweep in [windscreen.js](../../src/windscreen.js); Peregrine uses speed-dependent rain streaks.

在 [littoral-view.js](../../src/littoral-view.js) 中，磐蟹的四条腿共用一组关节，旗鱼的四轮和两片水翼各共用一个原型。驾驶磐蟹横移后按住空格，检查对角落脚、机身下沉和背板展开。驾驶旗鱼沿西航道穿过桥面，检查水翼回收、车轮落地及重新下水时的眼高变化。两车眼高由 `stationHeight` 计算。

[littoral-view.js](../../src/littoral-view.js) reuses one leg assembly for Bastion and one wheel and one foil template for Marlin. Strafe in Bastion, then hold Space to check diagonal footfalls, kneeling and radiator deployment. Run Marlin up a western causeway to check foil retraction, wheel contact and sight height on re-entry. Both seats follow `stationHeight`.

鱼鹰后舱由 [airlift-view.js](../../src/airlift-view.js) 在运行时装配。选全域航标护送，以鱼鹰出击，按 I 看向后舱。检查 Z 下客、召回和离机时坡道边缘与角色脚步的衔接，同时核对座舱和后舱人数。

[airlift-view.js](../../src/airlift-view.js) assembles the Osprey bay at runtime. Deploy in Osprey in Full Escort and press I to frame the ramp. Use Z to check foot contact on disembarkation, pickup and jumps. Check the passenger count in both cockpit and rear displays.

远景节点 `distant_<id>` 与近景同轴，单独绘制，不参与近景遮蔽烘焙。远景岩鲸保留炮塔和炮管转轴，赤鸢保留机腹光电头和两层对转旋翼。验收时用车载 2×、4× 和 S-82 的 7× 观察同一目标，检查俯仰、后坐、测距光和旋翼相位。游隼的起落架在离地 3 至 9 米之间收放。野牛的 128 块履带板、14 只路轮，岩鲸的 152 块履带板、16 只路轮以及阿特拉斯的六只车轮在 [running-gear.js](../../src/running-gear.js) 内实例化；雨燕和越野车共用 `swift` 中的手套和袖口。验收时两种车把都应检查。

Each `distant_<id>` shell shares the close-up origin but renders separately and does not occlude the detailed mesh during baking. Distant Orcas retain a traversing turret and an elevating barrel. Distant Kites retain the chin pod and both counter-rotating hubs. Observe the same target through the 2× and 4× vehicle sights and the 7× S-82 to check elevation, recoil, sight glint and rotor phase. Peregrine folds its landing gear between 3 and 9 metres above ground. [running-gear.js](../../src/running-gear.js) instances Bison's 128 track shoes and 14 wheels, Orca's 152 track shoes and 16 wheels, and Atlas's six wheels. Swift and Mako share the glove and sleeve sockets from `swift`; inspect both grips after editing them.

`sculpt.mjs` 按转轴和材质合并几何体，`occlusion.mjs` 从多个方向烘焙顶点遮蔽。重复贴图的 UV 坐标超出 0–1，导出器跳过这部分坐标量化是预期行为。第三方扫描件和环境贴图已单独打包，不由此工具生成；来源见 [第三方说明](../../THIRD_PARTY_NOTICE.md)。

`sculpt.mjs` batches geometry per pivot and finish. `occlusion.mjs` bakes multi-directional vertex occlusion. Tiled UVs exceed 0–1; skipping their quantization is intentional. Separately packed scans and environment textures are not regenerated here. See [third-party notices](../../THIRD_PARTY_NOTICE.md).

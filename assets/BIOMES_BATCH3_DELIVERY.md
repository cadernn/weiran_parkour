# 第三批新景观素材交付（nightcity / space / ghost）

按 `ASSET_BRIEF.md` 与 `assets/BIOMES_BATCH3.md`（那份是剩余 10 套的 Brief，不是交付文档，文件名相近，别搞混）交付。三个场景各 6 个文件。

## 0. 通用约定

- 洋红：`#FA32AA`（RGB 250,50,170）。地形表 / 道具表 / 敌人表都生成在纯洋红上。
- 尺寸：`bg_sky` 2048×1152；`bg_mid` **4096×1152 左右镜像**；`tileset` 1536×1536；`props` / `enemies` 1536×1536。
- 构建脚本按 1/3 缩放，源图即 3 倍。
- 无文字 / 编号 / 边框 / UI / 投影。

## 1. 文件清单

```
assets/_previews/nightcity_preview.png   夜晚城市 16:9 预览（只看风格，不切片）
assets/_previews/space_preview.png       太空站 16:9 预览
assets/_previews/ghost_preview.png       幽灵城堡 16:9 预览

assets/biomes/nightcity/{bg_sky,bg_mid,tileset,tileset_transparent}.png
assets/props/nightcity_props.png
assets/enemies/nightcity_enemies.png

assets/biomes/space/{bg_sky,bg_mid,tileset,tileset_transparent}.png
assets/props/space_props.png
assets/enemies/space_enemies.png

assets/biomes/ghost/{bg_sky,bg_mid,tileset,tileset_transparent}.png
assets/props/ghost_props.png
assets/enemies/ghost_enemies.png
```

实机截图归档：`assets/_previews/shots/run_nightcity.png`、`run_space.png`、`run_ghost.png`。

## 2. 地形表顺序（4×4，从左到右、从上到下）

`tileKey(biome, i)` 的 i 就是下面的编号。**0 号恒为平地地面**，构建脚本会把它裁成 `ground_strip.png`；0 号是单独画的横向厚板（左右被图边裁断、无端头、顶边平直、主体延伸到图底），再贴回 0 号位。

**nightcity 夜晚城市**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（沥青顶面 + 砾石颗粒，横向可平铺） | 8 | 带通风口的屋顶平台块 |
| 1 | 混凝土填充块 | 9 | 矮石台块 |
| 2 | 紫砖砖块（brickTile） | 10 | 地漏格栅 |
| 3 | 霓虹广告牌浮空台（floatTile） | 11 | 蓝钢电箱块 |
| 4 | 霓虹门楣平台 | 12 | 发光拱窗 / 管道弯头 |
| 5 | 玻璃尖刺（危险） | 13 | 垃圾袋堆（装饰） |
| 6 | 霓虹灯箱墙块 | 14 | 砖墙背景块 |
| 7 | 空调外机（装饰） | 15 | 碎石堆 |

**space 太空站**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（金属格栅，横向可平铺） | 8 | 管道弯头 |
| 1 | 钢格栅填充块 | 9 | 台阶块 |
| 2 | 铆接钢板砖块（brickTile） | 10 | 全息投影台 |
| 3 | 太阳能板浮空台（floatTile） | 11 | 舱门面板墙块 |
| 4 | 管槽矮台 | 12 | 弧形舱壁块 |
| 5 | 冰晶尖刺（危险） | 13 | 绞盘 / 线轴（装饰） |
| 6 | 警示灯柱 | 14 | 舱壁板（背景） |
| 7 | 货箱块 | 15 | 碎片堆 |

**ghost 幽灵城堡**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（石砖顶面 + 苔藓缝，横向可平铺） | 8 | 石柱砖块 |
| 1 | 深紫石砖填充块 | 9 | 台阶块 |
| 2 | 灰石砖块（brickTile） | 10 | 铁栅格 |
| 3 | 破损石板浮空台（floatTile） | 11 | 苔藓石砖块 |
| 4 | 石块堆 | 12 | 圆角边石块 |
| 5 | 铁尖刺（危险） | 13 | 蜘蛛网（装饰） |
| 6 | 蜡烛（装饰） | 14 | 拱门（背景） |
| 7 | 塌陷石块 | 15 | 碎石堆 |

三套都满足 `biomes.ts` 里预留的 `floatTile: 3 / brickTile: 2`。

## 3. 道具（7 个 / 场景，切片后 00~06）

| # | nightcity | space | ghost |
|---|---|---|---|
| 00 | 广告牌（屏上有小夜景） | 控制台 | 三头烛台 |
| 01 | 垃圾桶 | 氧气瓶 | 木箱 / 宝箱 |
| 02 | 路灯 | 卫星 | 骑士盔甲 |
| 03 | 自动售货机 | 红色警示灯 | 落地镜 |
| 04 | 通信天线塔 | 打开的货箱 | 单支蜡烛 |
| 05 | 空调外机 | 密封货箱 | 铁链 |
| 06 | 屋顶水塔 | 软管卷 | 挂像 |

`biomes.ts` 的 decorations 用 `<id>_props_00/01/02`，与本表编号一致（每个场景取前三个做地面装饰）。

## 4. 敌人（5 个 / 场景，已按用途重排）

原图按「地面 / 地面 / 飞行 / 危险 / 危险」生成，`biomeEnemies.ts` 的约定是 **00 = 地面小怪、02 = 尖刺/危险物**，交付前按 `[0,1,3,2,4]` 重排：

| # | nightcity | space | ghost |
|---|---|---|---|
| 00 | 霓虹甲虫（地面） | 机器人甲虫（地面） | 幽灵（地面） |
| 01 | 老鼠（地面） | 机械蠕虫（地面） | 骷髅剑士（地面） |
| 02 | 玻璃尖刺（**危险**） | 能量尖刺（**危险**） | 铁尖刺（**危险**） |
| 03 | 夜鸽（飞行） | 无人机（飞行） | 蝙蝠（飞行） |
| 04 | 电箱（危险，带电弧） | 激光炮台（危险） | 烛火（危险） |

00 → `CRITTER_TEX`，02 → `SPIKE_TEX`，改代码不用动贴图。

## 5. 自检结果

- 三套均为 **16 tile / 7 props / 5 enemies**；`ground_strip` 尺寸 nightcity 89×46、space 71×37、ghost 89×45。
- 洋红为纯色 `#FA32AA`，无渐变、无投影、无文字。
- 物体之间 ≥60px 空隙，切片无粘连。
- 天空无地面、无角色；中景为透明 PNG，主体贴底。
- 中景主体高度占画布约一半：ghost 重画后内容在 y=527~1146（约 54%），nightcity / space 同量级。

验证命令：`python3 tools/build_assets.py` → `manifest.json` 里 `nightcity_tiles: 16 / nightcity_props: 7 / nightcity_enemies: 5`，space、ghost 同。

### 生成后修过的四处

1. **space 地形表切出 20 块**：生成图里有多格贴着格子边缘的细长条（20×216 竖条、228×16 横条），被 `components()` 当成独立图块。用与 `build_assets.py` 完全一致的参数（下采样 4、alpha≥24、min_area_ratio 0.0012、gap 10）复现出 20 个 box，定位后按「min(w,h)≤32 且面积不足主块 35%」逐格剔除，恢复 16 块。**没有**用更激进的重排规则——第二批那次过度 repack 把 ocean/volcano 的装饰格拆坏过，不能重犯。
2. **ghost 中景第一版全黑剪影**：第一次按「silhouette」描述生成，实机里整屏只剩黑紫色块，地面和平台看不清。重画为「月光下可见的灰石细节 + 只在底部薄雾」，亮度回到可玩区间，旧的 4096 中景整张替换。
3. **道具表内部洋红残留**：道具表是「flood 清背景 + fringe 清描边」后**再压回洋红底**，压回这一步会把物体内部的镂空（铁链的环缝、盔甲关节、天线桁架）重新填成洋红；而 `build_assets.py` 只从四边 flood，进不去内部。结果铁链变成一串洋红方块。修法：压回洋红底之后，再做一次「从四边可达的洋红保留、不可达的洋红置透明」的二次清理，三套道具表重出。
4. **中景镜像**：沿用第二批做法，中景一律 4096×1152 左右镜像，接缝两侧像素一致，没有硬线。

## 6. 代码接入

- 构建脚本自动发现，无需改代码；跑一次就进 `manifest.json`。
- 选景页按 `BIOME_ORDER` 分页，这五套的顺序是 space(第 4 页第 1 张) / nightcity(第 4 页第 2 张) / ghost(**第 6 页第 2 张**，中间隔着 mushroom、pirate、sakura、dino、clockwork 五套未做的场景)。`isBiomeReady()` 判定齐全后自动解锁。
- `src/world/biomes.ts` 三套配色**未改**，原估值和实机对得上：
  - space `0x3a4a6a/0x26334a/0x18202f`——格栅地面 + 冷蓝钢板成立。
  - nightcity `0x3a3550/0x26233a/0x171526`——沥青顶面偏暗，但不抢霓虹。
  - ghost `0x4a3a5a/0x33284a/0x201832`——和月光灰石、紫雾一致。

## 7. 实机验证

`npx vite --port 5178 --strictPort` + `?nointro=1` 跳过开场，三套都进跑酷实跑并截图：

- **nightcity**：夜空满月、城市剪影、霓虹招牌（抠图没伤到灯管）、屋顶沥青地面条，中景无接缝。
- **space**：星云天空 + 舱壁舷窗中景 + 金属格栅地面，管道和警示条纹都清晰。
- **ghost**：月光灰石柱廊 + 紫雾，蜡烛、铁链、盔甲道具正常，没有被洋红方块污染。

三张截图存在 `assets/_previews/shots/`。

复现：`http://localhost:5178/?nointro=1` → 开始冒险 → `→` 翻页（nightcity/space 第 4 页；ghost 第 6 页）→ 按 `1/2/3` 选景 → `1` 跑酷。

## 8. 还没做的

- 剩余 7 套：mushroom / pirate / sakura / dino / clockwork / rainbow / snowvillage，Brief 见 `assets/BIOMES_BATCH3.md` 第 4 节的统一描述表。
- 横版闯关（`PlatformerScene`）这三套只确认了能进关，没逐关验收平台取块；第一批只验过 candy、第二批只验过 crystal。
- 三套的专属环境（夜景变暗 + 雨线、低重力 + 星光、黑暗 + 紫色光圈）代码早已就绪，这一批只补美术，没做手感调参。
# 黄未宝大冒险 · 新景观素材制作 Brief

> 交给素材 Agent 的文件。目标不是“生成一张好看的场景图”，而是交付**能被现有切片脚本直接吃进去、并接入游戏**的一套源素材。
>
> **代码接入已就绪（2026-12-07）**：
> - 已注册 19 个景观：现有 3 个 + 预留 16 个新场景；
> - 选景页已改成每页 3 个、共 7 页；未就绪场景显示“素材制作中”并锁定；
> - 新场景只要放入 `assets/biomes/<id>/`（天空/中景/图块）以及 `assets/props/<id>_props.png`、`assets/enemies/<id>_enemies.png`，运行 `python3 tools/build_assets.py`，构建脚本会自动切片并写 manifest；
> - 游戏会读取 manifest，tiles/props/enemies 三项齐全时**自动解锁**该场景，无需再改代码；
> - **candy / toyfactory / sky 已经接入并可在选景第 2 页进入**；
> - **ocean / volcano / crystal 已在第二批接入，可在选景第 3 页进入**；
> - **第三批 nightcity / space / ghost、第四批 mushroom / pirate / sakura / dino 也已交付并接入**；
> - **16 个新场景的专属环境机制、敌人换皮、装饰映射、选景页、自动解锁逻辑都已写完**；目前 16 套已有源美术并上线，**只剩 clockwork / rainbow / snowvillage 3 套**；
> - **最后 3 套的专用 Brief 见 [`assets/BIOMES_BATCH5.md`](assets/BIOMES_BATCH5.md)**（含文件清单、场景内容、提示词、交付验证）。

## 0. 任务边界

### 素材 Agent 的工作

对每个场景：

1. 生成 1 张 16:9 场景预览图（用于确认风格，不直接切片）。
2. 按预览图的风格，生成 5 张源素材：
   - 天空 `bg_sky.png`
   - 中景 `bg_mid.png`
   - 地形图块 `tileset.png`
   - 道具 `props`
   - 敌人 `enemies`
3. 把源文件放到下面的固定路径。
4. 自检：洋红底、无文字、无遮挡、第一块地形是平地。
5. 交付源文件 + 预览图 + 一份简单说明（每张图对应哪些物体/图块）。

### 不要求素材 Agent 做的事

- 不要求改代码、不要求改 `tools/build_assets.py`。
- 不要直接拿整张场景预览图去切片；预览图只负责风格和构图。
- 不要覆盖现有 `forest / desert / snow` 的素材。

当前代码只硬编码了 3 个景观（`forest`、`desert`、`snow`）。新场景的素材接入需要另外做代码工作，见第 8 节。

---

## 1. 每个场景的交付路径

```
assets/_previews/<id>_preview.png          可选，16:9 场景预览
assets/biomes/<id>/bg_sky.png              天空
assets/biomes/<id>/bg_mid.png              中景（透明 PNG）
assets/biomes/<id>/tileset.png             地形图块表
assets/props/<id>_props.png                道具表
assets/enemies/<id>_enemies.png            敌人表
```

`<id>` 用英文小写，例如：

```
candy
toyfactory
sky
ocean
volcano
crystal
space
nightcity
mushroom
pirate
sakura
dino
clockwork
ghost
rainbow
snowvillage
```

### 尺寸与格式

| 文件 | 建议源尺寸 | 说明 |
|---|---|---|
| `bg_sky.png` | 2047×1152 或 2048×1152，16:9 | 不透明，横向无缝；不要文字/UI |
| `bg_mid.png` | **4096×1152（左右镜像）** | **透明背景**；主体贴底，上方透明；接缝两侧像素一致 |
| `tileset.png` | 1536×1536 或 2048×2048 | 4×4 网格，16 块；洋红底；第一块是平地地面 |
| `<id>_props.png` | 1536×1536 或 1773×1330 | 6~8 个道具；洋红底；一格一个；留宽空隙 |
| `<id>_enemies.png` | 1536×1536 或 1773×1330 | 4~6 个敌人；洋红底；一格一个；留宽空隙 |

现有源素材的尺寸参考：

```
assets/biomes/forest/bg_sky.png     2047×1152
assets/biomes/forest/bg_mid.png     2047×1152
assets/biomes/forest/tileset.png     1536×1536
assets/props/forest_props.png       1536×1536
assets/enemies/forest_enemies.png   1773×1330
```

构建脚本会统一按 **1/3** 缩放到 `public/assets/game/`。所以源图按目标尺寸的 3 倍做，不要用低分辨率放大。

---

## 2. 关键技术约束

### 2.1 洋红底

- 道具、敌人、地形图块必须放在**纯色洋红**背景上。
- 使用：`#FA32AA`（RGB 250, 50, 170）。
- 不要渐变、不要阴影、不要地面投影、不要棋盘格透明背景。
- **物体内部不要使用洋红/粉色**，否则会被抠掉。
- 每个物体之间留 **15~30px 洋红空隙**；不要重叠、不要贴边。
- 不要编号、文字、标签、边框、UI；这些会被当成素材切出来。

构建脚本 `tools/build_assets.py` 的抠底逻辑会从四边 flood fill 洋红，并把边缘残留的粉色描边 `despill` 掉。

### 2.2 地形图块

- 使用 **4×4 网格、16 块**，每格一个图块，格子之间留洋红空隙。
- **第一块（top-left）必须是平地地面**：
  - 顶部 60% 是草皮/沙面/雪面；
  - 左右可无缝拼接；
  - 不要悬崖边、台阶、装饰性左右边框；
  - 脚本会把第一块裁成 `ground_strip.png`，并左右各裁 10%、只保留上 58%。
- 建议 16 块的顺序：

```
1  平地地面（第一块必须）
2  土层 / 材质填充
3  砖块 / 石块
4  浮空平台
5  平台边缘 / 转角
6  尖刺 / 危险地形
7  装饰图块
8  可破坏砖
9  洞穴顶 / 天花板
10 斜坡或台阶
11 机关底板
12 特殊材质
13 边角装饰
14 苔藓 / 花纹
15 金属 / 齿轮
16 其他
```

- 切片脚本按“行中心再按 x”排序，所以 4×4 网格会按从左到右、从上到下的顺序编号。
- 代码里 `floatTile` / `brickTile` 的索引就是这个顺序。顺序不必和上表完全一致，但请在交付说明里标出：
  - 哪个索引是浮空平台；
  - 哪个索引是砖块；
  - 哪个索引是尖刺/危险物。

### 2.3 天空

- 不透明，无文字、无 UI。
- 左右无缝。构建脚本会把天空水平镜像一次，所以源图边缘不要有唯一的强特征。
- 不要把地面、平台、角色画进天空。

### 2.4 中景

- 必须是**透明 PNG**（上方透明，底部主体贴地）。
- 画布 **4096×1152**：左半和右半互为镜像，接缝两侧像素一致。2048 宽普通中景在游戏里按 1.41 倍铺两张会出现硬缝，第二/三批统一改用镜像宽图。
- 如果 AI 不能直出透明，请生成在纯洋红上，后期把洋红去掉再保存 RGBA。
- 构建脚本会自动给顶部 30% 做 alpha 渐变，并裁掉底部透明空白。
- 中景内容底部贴底，高度约占 45%~60%；不要在左右边缘放唯一的高塔/树。

### 2.5 道具 / 敌人

- 6~8 个道具，4~6 个敌人，分别做成网格表。
- 自动切片会按行中心排序；请保持一格一个物体，不要跨格。
- 敌人至少包含：1 个地面怪、1 个飞行怪、1 个危险物/尖刺。
- 敌人用侧视/3/4 侧视，不要俯视，不要带场景背景。
- 每个敌人和道具都完整留在自己的格子内。
- **代码约定**：
  - 敌人表第 0 个用作地面小怪，第 2 个用作尖刺/危险物；
  - 道具表第 0/1/2 个用作地面装饰；
  - 道具不足 3 个时游戏会自动跳过缺失装饰，不会报错；
  - 想让更多装饰出现，请按顺序补足 00、01、02……并在交付说明里标出。

---

## 3. 美术风格

现有游戏是**现代高清像素风**，不是极低分辨率 8-bit：

- 3/4 侧视、横版卷轴；
- 清晰的像素颗粒、硬边、有限色板；
- 背景有柔和渐变和大气透视；
- 角色和道具轮廓清楚，适合小尺寸阅读；
- 家庭友好、温暖、童话感；
- 原创，不复制 Kirby / Mario 等已有 IP 的角色和标志。

风格参考文件：

```
public/assets/game/biomes/forest/bg_sky.png
public/assets/game/biomes/forest/bg_mid.png
public/assets/game/biomes/forest/tile_00.png
assets/props/forest_props.png
assets/enemies/forest_enemies.png
```

生成时可以把森林或沙漠的截图作为**风格参考图**喂给生图 AI。所有场景必须保持同一套“高清像素 + 柔和光照 + 清晰轮廓”的语言。

---

## 4. 场景预览图提示词

### 4.1 固定风格前缀

每个场景都先用这段固定前缀，再填场景变量：

```text
A full 16:9 side-scrolling platformer scene preview for a cozy, family-friendly, original pixel-art adventure game. No text, no UI, no HUD, no logo, no watermark.

STYLE: modern high-resolution pixel art, 16-bit/32-bit inspired, hand-painted pixel clusters, crisp hard-edged pixels, rich but limited palette, soft atmospheric lighting, clear three-layer parallax depth, 3/4 side view, consistent chunky scale, designed for seamless horizontal scrolling. Match the polished indie pixel-platformer look of the reference image.

SCENE: {场景名} — {一句话氛围}.
Sky: {天空}.
Midground: {中景}.
Foreground: {地面、道路、可站立的平台}.
Floating platforms: {2~3 个浮台}.
Props: {4~6 个标志性道具}.
Enemies: {2~4 个敌人}.
Hazard / mechanic: {尖刺/岩浆/水流/传送带/风场等}.

COMPOSITION: wide panoramic shot, clear far/mid/foreground separation, a walkable ground strip across the bottom, 2–3 readable floating platforms, open playable space, no clutter blocking the path. Horizontally seamless side-scrolling feel. Optional tiny cute pixel baby adventurer on the left for scale.

PALETTE / LIGHT: {主色与点缀色}, {时间/光线}, {情绪}.

NEGATIVE: text, letters, numbers, UI, HUD, icons, watermark, logo, signature, frame, border, split screen, screenshot, blurry, low resolution, 3D render, photorealistic, duplicated objects, cropped, distorted anatomy, copyrighted characters.
```

### 4.2 示例：糖果王国

```text
A full 16:9 side-scrolling platformer scene preview for a cozy, family-friendly, original pixel-art adventure game. No text, no UI, no HUD, no logo, no watermark.

STYLE: modern high-resolution pixel art, 16-bit/32-bit inspired, hand-painted pixel clusters, crisp hard-edged pixels, rich but limited palette, soft atmospheric lighting, clear three-layer parallax depth, 3/4 side view, consistent chunky scale, designed for seamless horizontal scrolling.

SCENE: Candy Kingdom — a dreamy candy wonderland with a soft, warm storybook mood.
Sky: pastel mint and peach sky, cotton-candy clouds, soft pink sun.
Midground: chocolate hills, lollipop trees, gingerbread houses, candy-cane fences.
Foreground: pink frosting ground with sprinkles, candy-cane platforms, gumdrop rocks.
Floating platforms: wafer platforms and marshmallow islands.
Props: giant candy cane, jellybean bush, chocolate fountain, wrapped candy, gumdrop lamp.
Enemies: gummy beetle, candy snail, flying macaron.
Hazard / mechanic: sticky caramel puddles and bouncing gumdrop pads.

COMPOSITION: wide panoramic shot, clear far/mid/foreground separation, a walkable ground strip across the bottom, 2–3 readable floating platforms, open playable space, no clutter blocking the path. Horizontally seamless side-scrolling feel. Optional tiny cute pixel baby adventurer on the left for scale.

PALETTE / LIGHT: mint, peach, strawberry pink, cream; warm afternoon light; sweet and cozy.

NEGATIVE: text, letters, numbers, UI, HUD, icons, watermark, logo, signature, frame, border, split screen, screenshot, blurry, low resolution, 3D render, photorealistic, duplicated objects, cropped, distorted anatomy, copyrighted characters.
```

> 先生成预览图，确认构图和色板。**不要直接从这张预览图切片**。

---

## 5. 拆素材提示词

### 5.1 为什么不能直接拆预览图

完整场景图里有：

- 前后遮挡；
- 透视；
- 天空/中景/地面混在一起；
- 渐变和阴影；
- 角色和装饰互相压住。

现有 `build_assets.py` 期望的是**离散对象 + 纯洋红底**。所以真正要生成的是以下资产表。

### 5.2 地形 / 道具 / 敌人三栏素材板

```text
A single 2D platformer asset board on a perfectly flat solid magenta background #FA32AA. No text, no labels, no UI, no shadows, no gradients, no background scenery. Every object is fully isolated, with wide magenta gutters, no overlapping, no cropping.

The board is divided into three vertical panels with wide magenta gutters:

LEFT PANEL — TERRAIN TILES: a strict 4×4 grid of 16 isolated side-view terrain tiles. Tile 1 (top-left) is a flat walkable ground surface with a seamlessly tileable left-right top edge and the terrain body below. Then: dirt/fill, brick/stone block, floating platform, platform edge, spike/hazard, decorative tile, corner/edge pieces, breakable block, cave ceiling.

MIDDLE PANEL — PROPS: 6–8 isolated props in a grid, one per cell: {道具列表}.

RIGHT PANEL — ENEMIES: 4–6 isolated side-view enemies in a grid, each in a neutral idle pose: {敌人列表}.

STYLE: modern high-resolution pixel art, 16-bit/32-bit inspired, crisp pixel clusters, rich limited palette, 3/4 side view, matching the attached scene preview. Orthographic side view, no perspective. Do not use magenta or pink inside any object. No anti-aliased blur. No text or numbers.
```

如果 AI 不擅长三栏，拆成三张单独生成。

### 5.3 地形素材表

```text
A 2D platformer terrain tileset on flat magenta #FA32AA, 4×4 grid, 16 isolated tiles, one tile per cell, wide magenta gaps, no overlap, no text, no shadows.
Tile 1 top-left: flat ground surface, seamless left-right, top 60% surface and bottom 40% terrain body.
Then: dirt fill, brick/stone, floating platform, platform edge, spike, decoration, corners, breakable block.
Side view, 3/4 perspective, modern high-resolution pixel art, matching the attached preview, no magenta/pink inside tiles.
```

### 5.4 道具素材表

```text
A 2D platformer props sheet on flat magenta #FA32AA, 6–8 isolated objects in a grid, one per cell, wide magenta gaps, no overlap, no shadows, no text.
Props: {道具列表}.
Side view, modern high-resolution pixel art, matching the attached preview, no magenta/pink inside objects.
```

### 5.5 敌人素材表

```text
A 2D platformer enemies sheet on flat magenta #FA32AA, 4–6 isolated side-view enemies in a grid, one per cell, wide gaps, no overlap, no shadows, no text.
Enemies: {敌人列表}.
Each in a neutral idle pose, readable silhouette, modern high-resolution pixel art, matching the attached preview, no magenta/pink inside enemies.
```

### 5.6 天空

```text
A seamless side-scrolling sky background for a 2D pixel-art platformer, 2048×1152, 16:9, no text, no UI, no logo.
{天空描述}.
Modern high-resolution pixel art, soft atmospheric gradients, crisp pixel clusters, horizontally seamless, no foreground objects, no ground, no characters, no magenta background.
```

### 5.7 中景

```text
A seamless side-scrolling midground layer for a 2D pixel-art platformer, 4096×1152 with the left and right halves mirrored, transparent background after removal, no text, no UI.
Bottom 45–60%: {中景描述}.
Top: empty / transparent.
Modern high-resolution pixel art, horizontally tileable, no sky, no foreground ground, no characters. Generate on flat magenta #FA32AA so the background can be removed.
```

中景生成后，必须把洋红背景去掉，保存成 **透明 PNG**；天空不需要透明。

---

## 6. 16 个场景的统一描述

生成时把表格内容填进预览提示词。

| id | 场景 | 主色 | 地面 / 平台 | 中景 / 天空 | 道具 | 敌人 / 机关 |
|---|---|---|---|---|---|---|
| candy | 糖果王国 | 薄荷、桃粉、奶油 | 糖霜地面、拐杖糖平台 | 巧克力山、棒棒糖树、姜饼屋、棉花糖云 | 糖果棒、软糖丛、巧克力喷泉、糖纸灯 | 软糖甲虫、糖果蜗牛、马卡龙飞怪；焦糖黏地、软糖弹床 |
| toyfactory | 玩具工厂 | 黄铜、红、青 | 传送带地面、齿轮平台 | 管道、玩具箱、巨大弹簧、蒸汽 | 发条、积木、玩具箱、齿轮灯 | 发条甲虫、锡兵、气球无人机；蒸汽喷口 |
| sky | 云端天空 | 天蓝、白、金 | 云朵地面、浮空岛 | 云鲸、风车、彩虹、热气球 | 风向袋、云朵箱、风筝、鸟巢 | 云团怪、风筝鸟、雷云；风场 |
| ocean | 海底珊瑚 | 青绿、珊瑚、深蓝 | 沙地、珊瑚平台 | 珊瑚、海螺、海草、光束 | 贝壳、宝箱、气泡柱、锚 | 水母、螃蟹、河豚；洋流、气泡上升 |
| volcano | 火山熔岩 | 黑、红、橙 | 玄武岩地面、黑曜石平台 | 熔岩瀑布、骨架、火山口 | 火晶、石柱、骨堆、熔岩灯 | 岩浆甲虫、火星蝙蝠、熔岩蜗牛；岩浆、落石 |
| crystal | 水晶洞窟 | 紫、青、银 | 水晶地面、晶簇平台 | 发光水晶、钟乳石、地下湖 | 水晶灯、晶簇、矿车、宝箱 | 水晶虫、洞穴蝙蝠、晶石怪；光束、暗处 |
| space | 太空站 | 深蓝、白、霓虹 | 金属格栅、太阳能平台 | 舷窗、管道、卫星、星云 | 控制台、氧气瓶、卫星、警示灯 | 机器人甲虫、无人机、外星虫；低重力、激光门 |
| nightcity | 夜晚城市 | 深蓝、紫、霓虹 | 屋顶、空调外机 | 霓虹招牌、车流、天线、月亮 | 广告牌、垃圾桶、路灯、自动售货机 | 霓虹虫、夜鸽、无人机；车流、霓虹灯 |
| mushroom | 蘑菇丛林 | 绿、紫、红 | 苔藓地面、蘑菇伞平台 | 巨型蘑菇、孢子、萤火虫 | 蘑菇灯、孢子囊、树根、萤火虫瓶 | 蘑菇甲虫、孢子蜗牛、萤火虫；弹跳蘑菇、孢子云 |
| pirate | 海盗船 | 木色、海蓝、金 | 甲板、缆绳平台 | 桅杆、海浪、宝箱、海鸥 | 木桶、大炮、藏宝箱、罗盘 | 海盗蟹、鹦鹉、老鼠；炮弹、摇摆缆绳 |
| sakura | 樱花庭院 | 粉、米白、青 | 石板路、木平台 | 鸟居、灯笼、樱花树、远山 | 石灯、樱花枝、许愿牌、茶具 | 花瓣精灵、锦鲤鸟、神社猫；花瓣风、湿滑 |
| dino | 恐龙谷 | 丛林绿、土黄 | 泥地、岩石平台 | 蕨类、恐龙蛋、化石、瀑布 | 蛋、骨头、蕨叶、火把 | 小迅猛龙、翼龙、三角龙；焦油坑、落石 |
| clockwork | 机械齿轮城 | 黄铜、铜、蓝 | 金属板、齿轮平台 | 管道、时钟、活塞、蒸汽 | 齿轮、仪表、发条、油桶 | 齿轮甲虫、机械鸟、弹簧猫；定时压板、旋转齿轮 |
| ghost | 幽灵城堡 | 紫、黑、幽绿 | 石砖地面、破碎平台 | 蜡烛、画像、铁链、月亮 | 烛台、棺材、盔甲、镜子 | 幽灵、蝙蝠、骷髅；消失平台、烛火 |
| rainbow | 彩虹赛道 | 彩虹、粉彩 | 彩虹路面、云朵轨道 | 彩虹拱门、旗帜、气球 | 加速带、旗子、气球、检查点门 | 赛车甲虫、云团、星星；加速带、风 |
| snowvillage | 雪人村 | 白、冰蓝、暖黄 | 雪地、冰面平台 | 小木屋、雪人、雪橇、极光 | 雪人、木屋、礼物、路灯 | 雪人、企鹅、雪球；冰面打滑、雪球 |

### 第二批场景提示词补充（ocean / volcano / crystal）

直接把下面几行替换进第 4 节的预览提示词变量；三套的专属环境机制已经写进游戏：

**ocean / 海底珊瑚**
- 环境机制：低重力、移速/起跳降低，按住跳可缓慢上浮（游泳）
- Sky：深青到宝蓝的水下渐变，光束、气泡、远处鱼群
- Midground：珊瑚礁、海草、沉船剪影、贝壳
- Foreground：沙地 + 珊瑚平台、海星、贝壳
- Props：珊瑚扇、海螺、宝箱、海草、海星、气泡口
- Enemies：水母（飞行）、螃蟹（地面）、河豚（危险物）
- 视觉：要有“水下”的整体蓝青色调，留出光束和气泡

**volcano / 火山熔岩**
- 环境机制：周期性从上方落下的火山飞灰，碰到会受击
- Sky：暗红/灰烬天空、火山烟柱、远处火山口
- Midground：黑色岩壁、熔岩瀑布、骨架、烟
- Foreground：玄武岩地面 + 黑曜石平台、熔岩裂缝
- Props：火晶、石柱、骨堆、熔岩口
- Enemies：岩浆甲虫（地面）、火星蝙蝠（飞行）、熔岩尖刺（危险物）
- 视觉：高对比的橙红熔岩光 + 黑色岩体

**crystal / 水晶洞窟**
- 环境机制：洞窟变暗，玩家周围保留一圈光
- Sky：深紫/深蓝洞窟、发光晶簇、远处光柱
- Midground：巨大水晶、钟乳石、地下湖反光
- Foreground：石晶地面 + 晶簇平台、发光晶石
- Props：水晶灯、晶簇、矿车、宝箱
- Enemies：水晶虫（地面）、洞穴蝙蝠（飞行）、晶刺（危险物）
- 视觉：暗背景 + 青蓝/紫色发光水晶，别用大面积洋红/粉色

### 批次状态

- **第一批已完成并接入**：candy / toyfactory / sky，选景第 2 页可直接进入；props 已补到 7 个，中景已回填 4096 镜像。
- **第二批已完成并接入**：ocean / volcano / crystal，选景第 3 页可直接进入（见 `assets/BIOMES_BATCH2.md`）。
- **第三批已完成并接入**：nightcity / space / ghost，选景第 4 页（第 1、2 张）与第 6 页（第 2 张）可直接进入（见 `assets/BIOMES_BATCH3_DELIVERY.md`）。
- **第四批已完成并接入**：mushroom / pirate / sakura / dino，选景第 4 页第 3 张与第 5 页三张（见 `assets/BIOMES_BATCH4_DELIVERY.md`）。
- **最后 3 套专用 Brief**：[`assets/BIOMES_BATCH5.md`](assets/BIOMES_BATCH5.md)
  - clockwork / rainbow / snowvillage
  - 选景第 6、7 页锁定中，交付后自动解锁。
- 三套的代码/环境机制（蒸汽 / 顺风 / 落雪球）都已就绪。

> 中景层已改为「左右镜像 4096×1152」交付：按 2048 宽铺两张会在接缝处出现硬线，镜像后接缝两侧像素一致。第一批三套也已按此回填。

> 第一批 candy / sky / toyfactory 的 props 已补到 7 个；中景也已回填为 4096×1152 镜像。三套在选景第 2 页可正常使用。

---

## 7. 切片与验收流程

### 7.1 生成顺序

1. 生成预览图 `assets/_previews/<id>_preview.png`。
2. 人工确认风格、构图、色板。
3. 用预览图作为参考图，生成：
   - `bg_sky.png`
   - `bg_mid.png`（洋红底 → 去底 → 透明）
   - 地形 / 道具 / 敌人素材表（洋红底）
4. 检查素材表；不合格就重生成，不要带着文字/阴影/重叠进入切片。
5. 把源文件放到固定路径。

### 7.2 素材表验收

- [ ] 洋红是纯色 `#FA32AA`，没有渐变/阴影/棋盘格
- [ ] 没有文字、编号、标签、边框、UI
- [ ] 对象之间留出 15~30px 空隙，没有重叠/贴边
- [ ] 物体内部没有洋红/粉色
- [ ] 地形第一块是平地地面，左右可平铺
- [ ] 地形约 16 块
- [ ] 道具 6~8 个
- [ ] 敌人 4~6 个，至少地面/飞行/危险物各一
- [ ] 天空无文字、无地面、左右无缝
- [ ] 中景是透明 PNG，上方透明、主体贴底、左右可平铺
- [ ] 风格与现有 forest/desert/snow 一致
- [ ] 没有复制已有 IP 的角色/标志

### 7.3 切片验证

现有 `tools/build_assets.py` 目前只处理 `forest / desert / snow`。新场景的源文件交付后，需要接入脚本或手动用同一套逻辑切片：

```bash
python3 tools/build_assets.py
```

接入后检查：

```
assets/_slices/<prefix>_contact.png
public/assets/game/biomes/<id>/tile_00.png ...
public/assets/game/biomes/<id>/ground_strip.png
public/assets/game/manifest.json
```

如果切片把两个物体粘在一起，说明空隙太小；如果第一块不是地面，说明第一格放错了。

---

## 8. 代码接入状态

### 8.1 已完成：新场景自动接入

- `src/assets.ts`
  - 已注册 19 个 `BiomeId`；
  - `BIOME_TILE_COUNT`、`BIOME_IDS`、`CORE_BIOMES` 已就绪；
  - 新场景的 `props/enemies` 通过 manifest 自动按需加载：
    - `loadBiomeExtras` / `loadBiomeGame`
    - `isBiomeReady`：tiles + props + enemies 三项齐全才解锁。
- `src/world/biomes.ts`
  - 16 个新场景的 `BiomeDef` 已预置：名称、`floatTile=3`、`brickTile=2`、颜色、装饰；
  - `BIOME_ORDER` 已包含全部 19 个场景。
- `src/world/biomeEnemies.ts`
  - 新场景的地面小怪 / 尖刺映射已预置：
    - 敌人表 `_00` = 地面小怪；
    - 敌人表 `_02` = 尖刺/危险物。
- `tools/build_assets.py`
  - 自动发现 `assets/biomes/<id>/` 下的天空/中景/图块；
  - 自动发现 `assets/props/<id>_props.png`、`assets/enemies/<id>_enemies.png`；
  - 自动写 `<id>_tiles` / `<id>_props` / `<id>_enemies` 到 manifest。
- `src/scenes/SelectScene.ts`
  - 选景页改为 3 个/页、共 7 页；
  - 未就绪的显示“素材制作中”+锁；
  - 构建完成后自动变成可玩卡片。

### 8.2 每个新场景仍建议人工确认

- 地形图块顺序：默认 `3=浮空平台，2=砖块`；如果 Agent 的 4×4 顺序不同，需要改 `BIOMES.<id>.floatTile / brickTile`。
- 地面条高度：默认 `stripDisplayH=36`，按实际地面图微调。
- 地面/地下颜色：`colors.dirt / dirtDark / underground` 只影响地面断面色和部分 UI；按预览微调。
- 装饰：默认用道具表前 3 个；如果 Agent 只给了 1~2 个，游戏会自动跳过缺失的，不会报错。建议最终补到 6~8 个。
- 敌人：确认第 0 个是地面小怪、第 2 个是危险物；如果要更多敌人种类，再扩展 `biomeEnemies.ts`。
- 如果新场景的 tiles/props/enemies 数量与 manifest 不一致，重新跑 `build_assets.py`。

### 8.3 验证

- 新场景的 `bg_sky` / `bg_mid` 能在选择页显示；
- 进入关卡后地面条、浮台、砖块、尖刺、装饰正常；
- 新小怪/尖刺正确换皮；
- 横版 / 卡比 / 跑酷都不报错；
- 场景卡显示正确的名称、最佳星级、奖章。

> 素材 Agent 只需交付第 1~7 节的源素材；代码、构建自动化和选景分页已经由项目侧准备好。candy / toyfactory / sky 已通过这套流程自动接入。

---

## 9. 交付给素材 Agent 的一句话

```text
请按 ASSET_BRIEF.md 和 assets/BIOMES_BATCH5.md，制作最后 3 套场景素材：clockwork / rainbow / snowvillage。每套先出 16:9 预览图，再出 2048×1152 天空、4096×1152 左右镜像透明中景、4×4 地形表（0 号平地、3 号浮台、2 号砖块）、7 个道具、5 个敌人（00 地面、02 危险物）。地形/道具/敌人必须用纯洋红 #FA32AA，无文字、无阴影、无重叠。交付后跑 python3 tools/build_assets.py 和 npm run build。其余 16 套已完成，不需要重做。
```

---

## 10. 常见坑

1. **把整张场景预览直接切片**：不可行，前景/背景/遮挡混在一起。
2. **背景不是纯洋红**：切片会把渐变/阴影当素材。
3. **物体内部有粉色/洋红**：会被抠掉。
4. **物体间距太小**：自动切片的合并逻辑会把它们粘成一个。
5. **第一块不是平地**：`ground_strip` 会用错图。
6. **带文字/编号**：文字会被切成独立素材。
7. **中景没有透明**：会盖住天空。
8. **天空不无缝**：横版滚动会看到接缝。
9. **新场景只放素材不改代码**：游戏里不会出现。
10. **AI 生成的图块不可无缝**：需要人工修边，尤其是第一块和浮台。

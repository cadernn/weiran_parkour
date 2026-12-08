# 最后 3 套景观素材（clockwork / rainbow / snowvillage）

> 第三、四批（nightcity / space / ghost / mushroom / pirate / sakura / dino）已经交付并接入。现在只剩这 3 套。
>
> 完整通用规范见根目录 `ASSET_BRIEF.md`；第三/四批的交付样例见 `assets/BIOMES_BATCH3_DELIVERY.md`、`assets/BIOMES_BATCH4_DELIVERY.md`。

## 0. 交付文件（每套 6 个）

```
assets/_previews/<id>_preview.png   16:9 场景预览（只看风格，不切片）
assets/biomes/<id>/bg_sky.png       2048×1152，不透明，左右无缝
assets/biomes/<id>/bg_mid.png       4096×1152，左右镜像，透明 PNG
assets/biomes/<id>/tileset.png      1536×1536，4×4 / 16 块，洋红底
assets/props/<id>_props.png         1536×1536，7 个道具，洋红底
assets/enemies/<id>_enemies.png     1536×1536，5 个敌人，洋红底
```

## 1. 硬性约定

- 洋红：纯色 `#FA32AA`；网格表无渐变/投影/文字/编号/边框/UI。
- 物体内部避免大面积洋红/粉色；物体间距 ≥60px，不重叠、不贴边。
- 中景：**4096×1152 左右镜像**，透明 PNG；内容底部贴底，高度约 45%~60%。
- 地形表 4×4：
  - **0 号 = 平地地面**（横向可平铺，左右无端头，主体延伸到图底，构建脚本据此裁 `ground_strip.png`）
  - **3 号 = 浮空平台**（代码 `floatTile: 3`）
  - **2 号 = 砖块/石块**（代码 `brickTile: 2`）
  - 5 号建议尖刺/危险物
- 道具 7 个（00~06）；代码默认用 00/01/02 做地面装饰。
- 敌人 5 个，最终顺序：
  - 00 地面小怪（`CRITTER_TEX`）
  - 02 尖刺/危险物（`SPIKE_TEX`）
  - 01 第二地面怪、03 飞行怪、04 第二危险物
- 构建按 1/3 缩放；源图即 3 倍目标尺寸。
- 不要直接切整张场景预览图。

## 2. 三套内容

### clockwork 机械齿轮城

- 环境机制：**蒸汽喷口**，地面随机喷蒸汽把玩家弹起。
- 视觉：黄铜/铜/深蓝，工厂齿轮城。
- 天空：金属穹顶 + 蒸汽云雾 + 暖色窗光。
- 中景：巨大齿轮、管道、时钟塔、活塞。
- 地面/平台：金属地板、齿轮浮台、黄铜砖块。
- 道具（7）：齿轮、仪表、发条、油桶、拉杆、管道弯头、警示灯。
- 敌人（5）：齿轮甲虫（00 地面）、弹簧猫（01 地面）、活塞/齿轮尖刺（02 危险）、机械鸟（03 飞行）、旋转齿轮（04 危险）。
- 地形表建议：0 金属厚地板；1 铁板填充；2 黄铜砖；3 齿轮浮台；4 平台边缘；5 齿轮尖刺；6 时钟装饰；7 可破坏铆钉块；8 管道洞顶；9 台阶；10 压板；11 铜块；12 包边；13 小齿轮装饰；14 金属墙；15 废铁堆。

### rainbow 彩虹赛道

- 环境机制：**顺风加速**，周期性向前推玩家，屏幕出现风线。
- 视觉：彩虹、粉彩、云朵轨道，轻快竞速感。
- 天空：明亮蓝粉渐变 + 云海 + 彩虹弧。
- 中景：彩虹拱门、云朵看台、旗帜、气球。
- 地面/平台：彩虹路面、云朵轨道、起点/终点门。
- 道具（7）：加速带、旗子、气球、检查点门、奖杯、云朵箱、星星灯。
- 敌人（5）：赛车甲虫（00 地面）、云团怪（01 地面）、风灵/尖刺（02 危险）、星星飞怪（03 飞行）、旋风（04 危险）。
- 地形表建议：0 彩虹厚路面；1 云砖填充；2 糖果色砖；3 云朵浮台；4 平台边缘；5 尖刺/雷云；6 彩虹装饰；7 可破坏云块；8 云顶；9 台阶；10 加速带压板；11 粉彩块；12 包边；13 小旗装饰；14 云墙；15 云堆。

### snowvillage 雪人村

- 环境机制：**落雪球**，周期从上方落下雪球，碰到会受击。
- 视觉：白雪、冰蓝、暖黄窗光，温馨雪村。
- 天空：极光 + 雪山 + 飘雪。
- 中景：小木屋、雪人、雪橇、松树、路灯。
- 地面/平台：雪地、冰面平台、木屋台阶。
- 道具（7）：雪人、木屋、礼物盒、路灯、雪橇、冰晶、松树。
- 敌人（5）：雪人（00 地面）、企鹅（01 地面）、冰锥（02 危险）、雪球（03 飞行/滚落）、雪堆（04 危险）。
- 地形表建议：0 雪地厚板；1 雪填充；2 冰块砖；3 冰面浮台；4 平台边缘；5 冰锥；6 雪人装饰；7 可破坏雪块；8 木屋屋檐；9 台阶；10 压板；11 圆木块；12 包边；13 小礼物装饰；14 雪墙；15 雪堆。

## 3. 预览提示词

沿用 `ASSET_BRIEF.md` 第 4 节固定风格前缀，场景变量：

**clockwork**
```text
SCENE: Clockwork City — a warm brass factory-city of gears and steam.
Sky: metal dome and rising steam clouds, warm window light.
Midground: giant gears, pipes, clock towers, pistons.
Foreground: metal plate floor, gear platforms, brass brick blocks.
Props: gear, gauge, wind-up key, oil can, lever, pipe elbow, warning lamp.
Enemies: clockwork beetle (ground), spring cat (ground), piston/gear spike (hazard), mechanical bird (flying), rotating gear (hazard).
Hazard / mechanic: steam vents from the floor.
PALETTE / LIGHT: brass, copper, deep blue, warm gold; warm industrial light.
```

**rainbow**
```text
SCENE: Rainbow Raceway — a bright cloud-race track above a pastel sky.
Sky: pastel blue and pink gradient, cloud sea, rainbow arc.
Midground: rainbow arches, cloud stands, flags, balloons.
Foreground: rainbow road, cloud rails, start/finish gate.
Props: boost pad, flag, balloon, checkpoint gate, trophy, cloud crate, star lamp.
Enemies: race beetle (ground), cloud puff (ground), wind wisp/spike (hazard), star flyer (flying), whirlwind (hazard).
Hazard / mechanic: forward wind gusts and speed pads.
PALETTE / LIGHT: rainbow pastel, sky blue, cream; bright cheerful light.
```

**snowvillage**
```text
SCENE: Snowman Village — a cozy snow village under aurora light.
Sky: aurora, snowy mountains, falling snow.
Midground: wooden cabins, snowmen, sleds, pine trees, street lamps.
Foreground: snow ground, ice platforms, cabin steps.
Props: snowman, cabin, gift box, street lamp, sled, ice crystal, pine tree.
Enemies: snowman (ground), penguin (ground), icicle (hazard), snowball (flying/rolling), snow pile (hazard).
Hazard / mechanic: falling snowballs.
PALETTE / LIGHT: white, ice blue, warm window gold; soft winter light.
```

素材表提示词用 `ASSET_BRIEF.md` 第 5 节，生成 3 张洋红底表（地形 / 道具 / 敌人）。

## 4. 交付后

```bash
python3 tools/build_assets.py
npm run build
```

检查 `manifest.json`：

```
clockwork_tiles: 16 / clockwork_props: 7 / clockwork_enemies: 5
rainbow_tiles: 16 / rainbow_props: 7 / rainbow_enemies: 5
snowvillage_tiles: 16 / snowvillage_props: 7 / snowvillage_enemies: 5
```

三套会自动出现在选景第 6、7 页并解锁。

## 5. 给 Agent 的一句话

```text
请按 assets/BIOMES_BATCH5.md 和 ASSET_BRIEF.md 制作最后 3 套场景素材：clockwork / rainbow / snowvillage。每套：16:9 预览图、2048×1152 天空、4096×1152 左右镜像透明中景、1536×1536 的 4×4 地形表（0 号平地、3 号浮台、2 号砖块）、7 个道具、5 个敌人（00 地面、02 危险）。地形/道具/敌人用纯洋红 #FA32AA，无文字/阴影/重叠。交付后跑 build_assets.py + npm run build。
```

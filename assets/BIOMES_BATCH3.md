# 第三批 / 剩余新景观素材（10 套）

> 给图像 Agent 的补充 Brief。完整规范见根目录 `ASSET_BRIEF.md`；第二批的详细样例见 `assets/BIOMES_BATCH2.md`。
>
> 这 10 套的代码接入、环境机制、敌人换皮、装饰映射、选景页和自动解锁逻辑已经全部完成。只差源美术；交付后跑一次构建就会自动上线。

## 0. 优先级

1. **第三批**：nightcity / space / ghost
2. **第四批**：mushroom / pirate / sakura / dino
3. **第五批**：clockwork / rainbow / snowvillage

可以一次全做，也可以按批交付；每套独立解锁。

## 1. 统一文件与尺寸

每套 6 个文件：

```
assets/_previews/<id>_preview.png       16:9 场景预览（仅风格参考，不切片）
assets/biomes/<id>/bg_sky.png           2048×1152，不透明，左右无缝
assets/biomes/<id>/bg_mid.png           4096×1152，透明 PNG，左右镜像
assets/biomes/<id>/tileset.png          1536×1536，4×4 / 16 块，洋红底
assets/props/<id>_props.png             1536×1536，7 个道具，洋红底
assets/enemies/<id>_enemies.png         1536×1536，5 个敌人，洋红底
```

### 中景必须 4096×1152 左右镜像

`GameScene` / `PlatformerScene` 的中景按 1.41 倍铺两张，普通 2048 宽中景会在接缝处出现硬线。第二批已经用 **左右镜像的 4096×1152** 解决了这个问题，第一批三套也已回填。第三批请沿用：

- 中景画布 4096×1152；
- 内容底部贴底，上方透明；
- 左半和右半互为镜像，接缝两侧像素一致；
- 主体高度约占画布 45%~60%。

### 洋红与切片

- 洋红：`#FA32AA`（RGB 250,50,170）。
- 地形 / 道具 / 敌人表都放在纯色洋红上；无渐变、无阴影、无文字、无编号、无边框、无投影。
- 物体内部避免大面积洋红 / 粉色，否则抠底会误伤。
- 物体之间留 60px 以上空隙，不重叠、不贴边。
- 构建脚本按 1/3 缩放，源图即 3 倍目标尺寸。

## 2. 地形表顺序（4×4，从左到右、从上到下）

`tileKey(biome, i)` 的 i 就是编号。**0 号恒为平地地面**，会被裁成 `ground_strip.png`。

- 0 号：横向可平铺的厚地面，顶部是地表材质，主体延伸到图底，左右不要端头/圆角；
- 3 号：浮空平台（代码 `floatTile: 3`）；
- 2 号：砖块 / 石块（代码 `brickTile: 2`）；
- 5 号：尖刺 / 危险物；
- 其余：填充、边缘、装饰、洞顶、可破坏块等。

建议顺序：

```
0 地面厚板          1 材质填充        2 砖块/石块       3 浮空平台
4 平台边缘          5 尖刺/危险       6 装饰             7 可破坏块
8 洞顶/天花板       9 台阶            10 机关压板        11 特殊材质
12 圆角包边         13 小装饰         14 背景墙          15 碎石堆
```

## 3. 道具 / 敌人

- **道具 7 个**，切片后 00~06；代码默认用 00/01/02 做地面装饰，多出的可用于后续扩展。
- **敌人 5 个**，最终顺序必须是：

```
00 地面小怪（CRITTER_TEX）
01 第二地面怪
02 尖刺/危险物（SPIKE_TEX）
03 飞行怪
04 第二危险物
```

如果原图按「地面 / 地面 / 飞行 / 危险 / 危险」生成，交付前按 `[0,1,3,2,4]` 重排。

## 4. 10 套场景内容

| id | 场景 | 环境机制（已实现） | 视觉与素材重点 |
|---|---|---|---|
| nightcity | 夜晚城市 | 夜景变暗 + 雨线 | 霓虹屋顶、车流、广告牌、天线、空调外机、路灯；夜鸽、无人机、霓虹虫、火花、尖刺 |
| space | 太空站 | 低重力 + 星光滤镜 | 金属格栅、太阳能板、舷窗、管道、卫星、星云；机器人甲虫、无人机、外星虫、激光、漂浮地雷 |
| ghost | 幽灵城堡 | 黑暗 + 紫色光圈 | 石砖、破碎平台、蜡烛、画像、铁链、盔甲、棺材；幽灵、蝙蝠、骷髅、烛火、尖刺 |
| mushroom | 蘑菇丛林 | 蘑菇弹床 | 巨型蘑菇、孢子、萤火虫、树根、苔藓石；蘑菇甲虫、孢子蜗牛、萤火虫、孢子云、尖刺 |
| pirate | 海盗船 | 周期落炮弹 | 甲板、缆绳、木桶、大炮、宝箱、罗盘、船锚；海盗蟹、鹦鹉、老鼠、炮弹、尖刺 |
| sakura | 樱花庭院 | 花瓣风 | 鸟居、石灯、樱花树、许愿牌、茶具、远山；花瓣精灵、锦鲤鸟、神社猫、风灵、尖刺 |
| dino | 恐龙谷 | 周期落石 | 蕨类、恐龙蛋、化石、火把、巢、琥珀；小迅猛龙、翼龙、三角龙、焦油泡、落石 |
| clockwork | 机械齿轮城 | 蒸汽喷口 | 齿轮、管道、时钟、活塞、仪表、油桶、拉杆；齿轮甲虫、机械鸟、弹簧猫、活塞、尖刺 |
| rainbow | 彩虹赛道 | 顺风加速 | 彩虹路面、云朵轨道、加速带、旗帜、气球、终点门；赛车甲虫、云团、星星、风灵、尖刺 |
| snowvillage | 雪人村 | 落雪球 | 雪地、冰面、木屋、雪人、雪橇、礼物、路灯；雪人、企鹅、雪球、冰锥、雪堆 |

## 5. 预览与素材提示词

### 预览提示词

沿用 `ASSET_BRIEF.md` 第 4 节的固定风格前缀，把场景变量替换为下表内容。示例 (nightcity)：

```text
SCENE: Night City — a cozy neon rooftop adventure above a sleeping city.
Sky: deep navy night sky, soft moon, distant neon glow.
Midground: rooftop silhouettes, water tanks, antennas, neon signs, cable bridges.
Foreground: walkable rooftop with AC units and metal vents; 2-3 floating platforms made of signs and ducts.
Props: billboard, trash bin, street lamp, vending machine, antenna, AC unit, traffic cone.
Enemies: neon bug (ground), night pigeon (ground), delivery drone (flying), electric spark (hazard), broken sign spike (hazard).
Hazard / mechanic: rain streaks and dim neon lighting.
PALETTE / LIGHT: navy, magenta, cyan, warm window gold; cold night with warm accents.
```

其余 9 套把表格中的视觉重点填入同样的 Sky / Midground / Foreground / Props / Enemies / Hazard 结构。**不要**把已有 IP 的标志画进去。

### 地形 / 道具 / 敌人素材板

沿用 `ASSET_BRIEF.md` 第 5 节：

- 地形：4×4 / 16 块，洋红底，0 号平地；
- 道具：7 个，洋红底；
- 敌人：5 个，洋红底，最终顺序 00 地面 / 02 危险；
- 中景：4096×1152 左右镜像，透明；
- 天空：2048×1152，不透明，左右无缝。

不要直接切整张场景预览图。

## 6. 交付与验证

放入固定路径后运行：

```bash
python3 tools/build_assets.py
npm run build
```

检查：

- `manifest.json` 里 `<id>_tiles: 16`、`<id>_props: 7`、`<id>_enemies: 5`；
- `assets/_slices/` 的 contact 图没有粘连；
- 选景页对应卡片自动解锁；
- 游戏的跑酷 / 横版 / 卡比都能进入。

## 7. 给 Agent 的一句话

```text
请按 assets/BIOMES_BATCH3.md 和 ASSET_BRIEF.md 继续制作 nightcity / space / ghost / mushroom / pirate / sakura / dino / clockwork / rainbow / snowvillage 这 10 套场景素材。每套：16:9 预览图、2048×1152 天空、4096×1152 左右镜像透明中景、1536×1536 的 4×4 地形表（0 号平地、3 号浮台、2 号砖块）、7 个道具、5 个敌人（00 地面、02 危险）。地形/道具/敌人用纯洋红 #FA32AA，无文字/阴影/重叠。按批交付，交付后跑 build_assets.py + npm run build。
```

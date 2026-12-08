# 第一批新景观素材（candy / toyfactory / sky）

按 `ASSET_BRIEF.md` 第 1~7 节交付。三个场景各 6 个文件 + 1 张三层合成检查图。

## 0. 通用约定

- 洋红：`#FA32AA`（RGB 250,50,170），道具 / 敌人 / 地形表均为**不透明洋红底**。
- 物体内部镂空（钥匙孔、弹簧间隙、齿轮孔、云团缝隙）已置为透明，否则会残留洋红。构建脚本的抠底不受影响。
- 尺寸：`bg_*` 2048×1152；`tileset` 1536×1536；`props` / `enemies` 1536×1536。
- 构建脚本按 1/3 缩放，源图即 3 倍。
- 无文字 / 编号 / 边框 / UI / 投影。

## 1. 文件清单

```
assets/_previews/candy_preview.png            糖果王国 16:9 场景预览
assets/_previews/toyfactory_preview.png       玩具工厂 16:9 场景预览
assets/_previews/sky_preview.png              云端天空 16:9 场景预览
assets/_previews/<id>_ingame.png              三层合成检查图（sky+bg_mid+ground_strip）
assets/_previews/<id>_strip_test.png          地面条 6 次平铺测试

assets/biomes/candy/bg_sky.png                糖果天空（不透明，左右无缝）
assets/biomes/candy/bg_mid.png                糖果中景（透明 PNG，主体贴底）
assets/biomes/candy/tileset.png               4×4，16 块
assets/props/candy_props.png                  7 个道具
assets/enemies/candy_enemies.png              5 个敌人

assets/biomes/toyfactory/{bg_sky,bg_mid,tileset}.png
assets/props/toyfactory_props.png
assets/enemies/toyfactory_enemies.png

assets/biomes/sky/{bg_sky,bg_mid,tileset}.png
assets/props/sky_props.png
assets/enemies/sky_enemies.png
```

## 2. 地形表顺序（4×4，从左到右、从上到下）

`tileKey(biome, i)` 的 i 就是下面的编号。**0 号恒为平地地面**，脚本会把它裁成 `ground_strip.png`。

0 号是三套里唯一单独重绘的：原表里的“地面块”带圆角 + 竖向外描边，切片后按 10%~90% 裁中间再平铺会变成一段段断开的小方块，所以另外画了“左右被图边裁断、无端头、无侧描边、顶边平直、主体延伸到图底”的厚板，再把它贴回 4×4 的 0 号位。其余 15 格仍是原生成的图块。

**candy 糖果王国**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（奶白糖霜顶面 + 巧克力碎土体，横向可平铺） | 8 | 巧克力滴落天花板 |
| 1 | 巧克力蛋糕填充 | 9 | 蛋糕台阶 |
| 2 | 威化砖块（brickTile） | 10 | 薄荷糖机关压板 |
| 3 | 威化浮空平台（floatTile） | 11 | 棉花糖块 |
| 4 | 拐杖糖拱门（装饰） | 12 | 圆角包边 |
| 5 | 焦糖尖刺（危险） | 13 | 软糖丛装饰 |
| 6 | 奶油花装饰 | 14 | 姜饼格栅 |
| 7 | 曲奇砖（可破坏） | 15 | 草莓装饰 |

**toyfactory 玩具工厂**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（青色传送带 + 黄铜边轨 + 深钢底，横向可平铺） | 8 | 钢梁天花板 |
| 1 | 深钢填充 | 9 | 金属台阶 |
| 2 | 黄铜铆接板（brickTile） | 10 | 红色按钮压板 |
| 3 | 齿轮浮空平台（floatTile） | 11 | 青色金属块 |
| 4 | 传送带端辊 | 12 | 圆角包边 |
| 5 | 金属尖刺（危险） | 13 | 油渍螺栓装饰 |
| 6 | 黄铜管装饰 | 14 | 大齿轮墙 |
| 7 | 木箱砖（可破坏） | 15 | 绿色通风格栅 |

**sky 云端天空**

| # | 图块 | # | 图块 |
|---|---|---|---|
| 0 | 地面厚板（平顶积云，白色云面 + 蓝白云体，横向可平铺） | 8 | 云顶天花板 |
| 1 | 云团填充 | 9 | 石台阶 |
| 2 | 带草石砖（brickTile） | 10 | 金色风车压板 |
| 3 | 浮空草岛（floatTile） | 11 | 淡蓝晶体块 |
| 4 | 石台边缘 | 12 | 圆角包边 |
| 5 | 冰锥尖刺（危险） | 13 | 草丛碎石装饰 |
| 6 | 花丛装饰 | 14 | 白色大理石雕花 |
| 7 | 云砖（可破坏） | 15 | 小云朵装饰 |

三套都满足 `biomes.ts` 里预留的 `floatTile: 3 / brickTile: 2`。

## 3. 道具（7 个 / 场景，切片后编号 00~06）

- **candy**：拐杖糖 / 软糖丛 / 巧克力喷泉 / 糖纸灯 / 棒棒糖 / 马卡龙堆 / 威化箱
- **toyfactory**：发条钥匙 / 积木塔 / 玩具箱 / 齿轮灯 / 弹簧 / 铁皮机器人 / 胡桃夹子兵
- **sky**：风向袋 / 云朵箱 / 风筝 / 鸟巢 / 风向鸡 / 热气球 / 云灯

`biomes.ts` 的 decorations 用 `candy_props_00`、`candy_props_01` 这类 key，与本表编号一致。

## 4. 敌人（5 个 / 场景，切片后编号 00~04）

原图生成顺序是「地面 / 地面 / 飞行 / 危险 / 危险」。`biomeEnemies.ts` 的约定是 **00 = 地面小怪、02 = 尖刺/危险物**，所以我按下面的顺序把 5 个格子重排过，现在下标即用途：

| # | candy | toyfactory | sky |
|---|---|---|---|
| 00 | 软糖甲虫（地面） | 发条甲虫（地面） | 云团怪（地面低空） |
| 01 | 糖果蜗牛（地面） | 锡兵（地面） | 风筝鸟（飞行） |
| 02 | 条纹糖果刺球（**危险**） | 齿轮锯（**危险**） | 冰锥群（**危险**） |
| 03 | 马卡龙飞怪（飞行） | 气球无人机（飞行） | 雷云（飞行） |
| 04 | 焦糖黏地（危险） | 压模机（危险） | 龙卷风（危险） |

00 → `CRITTER_TEX`，02 → `SPIKE_TEX`，改代码不用动贴图。

## 5. 自检结果

- 洋红为纯色 `#FA32AA`，无渐变、无地面投影。
- 无文字 / 编号 / 标签 / 边框。
- 物体间距 40~80px，切片无粘连：三套均为 **16 tile / 7 props / 5 enemies**。
- 地形 0 号为平地，横向可平铺；`ground_strip` 平铺 6 次无接缝（见 `<id>_strip_test.png`）。
- 天空无地面、无角色，左右可镜像拼接。
- 中景为透明 PNG，主体贴底、上方透明；中景内容高度占画布比例为 candy 53%、toyfactory 48%、sky 66%（×1.41 后落到屏幕上是 204 / 264 / 255 px）。
- 中景、道具、敌人内部的被包围洋红（齿轮孔、钥匙孔、弹簧间隙）用非连通判定的第二遍清理（`r-g>60 且 b-g>50 且 g<120` → 透明），否则实机里会出现粉色斑块。这一点与「洋红必须纯色填充」的读法有偏差：洋红底仍是纯色、可正常抠底，只是被包围的孔洞提前挖空了。

阈值验证命令：`python3 tools/build_assets.py` → `manifest.json` 中 `candy_tiles: 16`、`candy_props: 7`、`candy_enemies: 5`，三个场景均如此。

## 6. 代码接入（已做）

- `SelectScene`：`BIOME_ORDER` 分页，第 2 页就是这三张卡；`isBiomeReady()` 判定后自动解锁，`1/2/3` 选景。
- `src/world/biomes.ts`：三个新 biome 的 `colors` 原本是估的（candy 土层是亮粉 0xd97a9a，和巧克力地面脱节），已改为 candy `0x7a4326/0x5a2f1a/0x3b1d10`、toyfactory `0x2f3b45/0x212c35/0x16202a`、sky `0xdcebf8/0xc2d8ea/0xa6c0d8`。
- `src/world/biomeEnemies.ts` 的 `SPIKE_TEX / CRITTER_TEX` 本来就有这三个 biome 的映射，靠上面的敌人表重排对齐，未改代码。

## 7. 实机验证

在 `vite` dev server（端口 5178，5173 是另一份旧 dist）用 `?nointro=1` 跳过开场视频，实机截图确认：

- 跑酷竞速（`GameScene`）：糖果王国 / 玩具工厂 / 云端天空 三个都能从选景页第 2 页进入并正确渲染，天空接缝、中景高度、地面条、洋红残留均正常。
- 横版闯关（`PlatformerScene`）：糖果王国 1-1 已实机跑通，浮空平台取到 cookie 板（`floatTile: 3`），砖块取到「?」块（`brickTile: 2`），地面是巧克力土层 + 饼干条。
- `tsc --noEmit` 无报错。

**已知限制**：中景在 1.41 倍下宽度 2888px，横向平铺时约每 3 屏会出现一次接缝（内容太密，日常跑动不易察觉，但静止看能看到）。要彻底消除需要把中景改成左右可无缝循环的绘制方式，属于素材侧改动，留到后续批次一起处理。

复现命令：`npx vite --port 5178 --strictPort` → 浏览器开 `http://localhost:5178/?nointro=1` → 开始冒险 → →（翻到第 2 页）→ `1/2/3` → `1` 跑酷 / `2` 横版 → `1` 进关。

## 8. 还没做的

- 三个新场景的**专属机关 / 能力**还只是“换皮可玩”：地面、浮空平台、尖刺、小怪都换了，但这三个 biome 没有自己的特殊交互（糖果的糖浆黏地、玩具工厂的传送带、天空的气流上升都还没做）。
- 关卡内容仍是按 forest 的关卡结构生成的，没有为这三个 biome 单独设计关卡节奏。

构建脚本的 biome 循环已自动发现新目录，切片这一步不需要再改代码。
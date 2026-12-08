# 黄未宝大冒险 · 可运行原型

按 `plan.md` 做的第一版「横版跳跃跑酷」可玩原型：保留**关卡随机拼接**与**特殊道具**，暂不做肉鸽三选一。

## 怎么跑

```bash
cd /Users/huangcanrong/MyCodes/weiran_parkour
npm install
npm run dev      # 打开 http://localhost:5173
```

## 操作

- **空格 / ↑ / W**：跳（空中可再按一次二段跳，松开键会截断跳跃高度）
- **↓ / S**：地面滑铲（跑更远）、空中速降
- **J / 触屏「技」或「吸」**：横版闯关旋转攻击；卡比模式按住吸入敌人，松手吐星
- **R** 或点击画面：结算后重开一局

## 已实现

- 开场视频：真人宝宝跑步转场 → 游戏世界 → 标题页 → 景观选择；默认带声音，浏览器拦截自动播放时点「点击开始（带声音）」，可跳过 / 静音
- 逻辑分辨率 960×540，`pixelArt` 关闭平滑，全屏自适应缩放
- 角色：idle / run / air / slide / stumble 五套姿态，统一画布底对齐，碰撞体随姿态重算
- 手感：跑速 260px/s（比首版 340 降 24%）、土狼时间 150ms、跳跃预输入 130ms、松手截断、一次二段跳、滑铲改碰撞体
- 镜头：主角固定站在画面横向 37% 处，前方常留有约 2.2 秒的预判视野
- 标题页：开场视频后进入标题；开始冒险 / 玩法帮助 / 设置（声音、闪烁特效、清除存档）；存钱罐与“选景观 → 选玩法”说明
- 暂停：Esc/P、右上 II、失焦自动暂停；继续 / 重开 / 关卡选择 / 声音 / 闪烁特效
- 景观选择：19 个景观注册，每页 3 个、共 7 页；已就绪 16 个（森林/沙漠/雪山 + 糖果/玩具工厂/云端/海底/火山/水晶 + 太空/夜城/幽灵/蘑菇/海盗/樱花/恐龙），只剩 clockwork / rainbow / snowvillage 三套显示“素材制作中”并锁定
- 16 个新场景全部完成代码接入与专属环境机制：糖果=软糖弹床；天空=风场；玩具工厂=蒸汽；海底=游泳；火山=飞灰；水晶=黑暗光圈；太空=低重力；夜城=夜景雨线；蘑菇=蘑菇弹床；海盗=落炮弹；樱花=花瓣风；恐龙=落石；齿轮城=蒸汽；幽灵=黑暗紫光；彩虹=顺风加速；雪人村=落雪球。可用 `?env=` 调试，取值见 `BIOME_ENVS`
- 玩法选择：先选大景观，再选玩法；2×2 卡片布局，跑酷竞速、横版闯关、卡比大冒险已开放，冒险打怪先占位（`src/modes/modes.ts` + `ModeSelectScene`）；横版与卡比都会进入第 3 步选关
- 横版闯关 **1-1 ~ 1-3**：自由左右移动、跳跃/滑铲、踩怪、金币/星星、检查点、金钥匙开门；问号砖、可破砖、弹簧、移动平台、蘑菇/火焰/无敌星、生命值；关底分别 3/4/5 血甲虫王、甲虫将军、甲虫大王
- 每关 **三枚奖章**：过关 / 全星 / 无伤；奖章和最佳星数、最佳星级、游玩次数都写进存档，并在横版/卡比选关卡片显示
- 卡比大冒险：按住 `J` / 触屏「吸」吸入敌人和玩具；吸普通敌人后松手吐星，吸六件玩具会变身并获得能力（乌龟护盾 / 纸板恐龙喷火 / 小猫磁铁+滑翔 / 绿恐龙飞行 / 蜜蜂多段跳 / 小猪弹跳），玩具在关卡里作为可吸收的敌人出现
- 卡比专属关 **K-1 玩具吸入屋**：10 层星墙必须吸小怪/捡星星蓄星后吐星打穿；260px 大坑要在崖边吸到对岸猫气球再滑翔；高台星星要蜜蜂/绿恐龙；关底 5 血玩具 BOSS「盒龙王」，打完进入星之门（不需要钥匙）
- 卡比 **K-2 吸吸齿轮谷**：4 个移动平台、弹簧高台、两道星墙、12 件玩具；关底 6 血「铁甲龟王」
- 卡比 **K-3 盒龙王的城堡**：两道更高星墙、5 个高速移动平台、14 件玩具；关底 8 血「盒龙王·终极」，半血进入暴走阶段（变红、速度提升）
- 卡比选关：模式选择后进入 **第 3 步选关**，可选 K-1 / K-2 / K-3；通关后按 `N` / 点「下一关」继续，K-3 通关显示「全部通关」
- 玩法：跑酷和小火车竞速；横版闯关找钥匙到终点，踩怪可反弹，掉坑回检查点
- 关卡：6 种 Chunk 模板按难度分层随机拼接（入口出口都贴地面基准线，保证可通），每局长度随机 16000~20000
- 开局选择大景观：神秘森林 / 金色沙漠 / 梦幻雪山，整局只使用所选景观的背景、地面、图块和小怪，不再混搭
- 素材按需加载：Boot 只加载共享素材 + 景观预览，真正进关时才加载所选景观的图块和地面条
- 存档 v2：小猪存钱罐 + 每个景观 / 每个模式的游玩次数与最佳星级 + 静音设置，自动迁移旧 v1 存档
- 长关卡回收：跑酷过程中定期清理身后 1600px 外的金币和小怪，避免越跑越重
- 肉鸽三选一：每段结束从卡池抽 3 张（每次至少 1 张玩具卡），能力卡永久生效，玩具卡限时变身
- 收集：星星 / 金币 / 苹果 / 钥匙
- 特殊道具（拾取生效 + 顶部道具槽倒计时）：冰霜靴、磁铁、小哨子、金币导弹、礼花
- 玩具 / 坐骑（三态素材，拾取或选卡后临时变身）：小乌龟（免伤，但速度 / 跳跃高度 -10%）、纸板恐龙（自动喷火清扫小怪和木箱）、小猫气球（滑翔 + 吸星）、绿恐龙气球（低空巡航 + 自动投弹）、小蜜蜂（三段跳 + 空中冲刺 / 滞空）、粉红小猪（空中出现软垫，落地自动弹跳，最多 3 次）
- 敌人：甲虫巡逻、鸽子悬浮、滚木、景观小怪（森林蜗牛 / 沙漠蜥蜴 / 雪山小雪人）；另有可撞碎的木箱堆，以及按 biome 换皮的地面尖刺（森林荆棘 / 沙漠仙人掌 / 雪山冰刺）
- 容错：受击摔倒扣 3 星 + 2.8s 无敌闪烁；掉坑热气球救援回最近安全点（零死亡）
- 终点拱门 + 方格旗 + 结算（按小火车实际位置评 3/2/1 星），小火车是场内真实追逐实体；结算可换景观
- 视差天空 / 中景树线 / 草皮地面，无缝横向平铺；小蜜蜂 / 玩具等坐骑有独立碰撞体
- 手机多点触控（跳跃 + 滑铲 + 选卡同时操作）、全屏按钮（Android 支持锁定横屏）

## 关卡随机怎么来的

选定景观后，每局生成一个种子（`Date.now()+随机数`），由它决定关卡长度（16000~20000）和地形顺序。拼接时不是按固定循环取模板，而是按当前进度加权抽签：

- 越往后，断崖 / 浮岛 / 连坎权重越高，平地 / 奖励区权重越低
- 同一种地形不会连续出现两次
- 开局第一片固定平地热身，前两片不出现高空浮岛和连坎

每个模板内部还有变体：平地有三种（纯跑 / 金币线 / 浮台），断崖有 1~2 道缺口，浮岛 2~4 块高低错落，连坎 2~4 个随机砖坎。

想复现某一局：控制台会打印 `[level] seed=xxx length=xxx`，把 seed 拼到地址栏即可，例如 `http://localhost:5173/?direct=runner&biome=forest&seed=alpha&debug=1`（只有带 `debug=1` 的调试直链才会跳过开场和两个选择界面）。`window.__scene.levelPlan` 能看到本局完整的地形序列。

## 调手感的地方

`src/config.ts` 里 `PHYS.moveSpeed` 是跑速，`PHYS.jumpVel / gravity` 决定跳跃弧线与滞空，`TRAIN_SPEED` 是小火车竞速速度（改跑速时记得同比调整，否则星级评价会失衡）。`GameScene` 里 `setFollowOffset(-190, 0)` 控制主角站位，数值越负前方视野越多。

## 素材流水线

美术源图在 `assets/`（洋红底原图 + `*_transparent.png`），由 `tools/build_assets.py` 统一抠底、切帧、缩放、生成无缝背景，输出到 `public/assets/game/`。

```bash
python3 tools/build_assets.py   # 依赖 Pillow
```

新场景的完整素材制作 Brief（尺寸、洋红、提示词、16 个场景描述、验收清单）见 **[ASSET_BRIEF.md](ASSET_BRIEF.md)**。

新增景观的素材约定：

```
assets/biomes/<id>/bg_sky.png     不透明、左右无缝
assets/biomes/<id>/bg_mid.png     透明底、主体贴底、左右无缝
assets/biomes/<id>/tileset.png    洋红底、图块互相分开，第 1 块作为地面条
assets/props/<id>_props.png       洋红底、6~8 个道具
assets/enemies/<id>_enemies.png   洋红底、4~6 个小怪
```

`build_assets.py` 现在会自动发现 `assets/biomes/<id>/`、`assets/props/<id>_props.png`、`assets/enemies/<id>_enemies.png`，自动切片并写 manifest。游戏读取 manifest 判断 tiles/props/enemies 是否齐全，齐全后选景页自动解锁该场景。目前 **16 套已接入**；只剩 **clockwork / rainbow / snowvillage** 3 套等待素材。中景统一按 4096×1152 左右镜像交付，接缝无硬线。

### 开场视频

```
public/assets/video/intro.mp4          H.264 / AAC，浏览器通用格式
public/assets/video/intro_poster.jpg   视频首帧海报
```

原始素材如果是 HEVC（iPhone/微信常见），需要先转成 H.264：

```bash
ffmpeg -i 源视频.mp4 -c:v libx264 -preset medium -crf 22 -pix_fmt yuv420p \
  -movflags +faststart -c:a aac -b:a 128k public/assets/video/intro.mp4
```

默认带声音播放；如果浏览器不允许带声音自动播放，会显示「▶ 点击开始（带声音）」，点一下即可。播放中右下角按钮可静音，右上角「跳过」直接进入景观选择。

## 目录

```
src/
  main.ts              入口（含运行时错误浮层 / 全屏按钮）
  config.ts            物理与关卡参数
  assets.ts            素材 key 与加载清单
  world/chunks.ts      Chunk 模板与随机拼接
  world/biomes.ts      19 个景观注册与边界工具（6 个已开放）
  world/biomeEnemies.ts 各景观地面小怪 / 尖刺换皮
  world/biomeEnvironment.ts 水域浮力 / 火山飞灰 / 水晶黑暗
  world/platformer.ts  横版闯关关卡数据
  entities/Player.ts   主角状态机、自由/自动移动、玩具形态与手感
  modes/modes.ts       模式注册表（跑酷 / 闯关 / 卡比 / 冒险）
  scenes/BootScene.ts  资源加载 + 动画注册 + 自动跑分流
  scenes/ModeSelectScene.ts 模式选择
  scenes/SelectScene.ts 分页景观选择（已就绪自动解锁 / 未就绪锁定）
  scenes/TitleScene.ts 标题页 / 帮助 / 设置
  scenes/KirbyLevelSelectScene.ts 卡比选关（K-1 / K-2 / K-3）
  scenes/PlatformerLevelSelectScene.ts 横版选关（1-1 / 1-2 / 1-3）
  scenes/PlatformerScene.ts 横版闯关 + 卡比模式（吸入 / 玩具变身 / 吐星 / 星墙 / 奖章 / 星之门）
  scenes/GameScene.ts  跑酷关卡生成、碰撞、道具、玩具、敌人、结算
  systems/cards.ts     肉鸽卡池（能力卡 + 玩具卡）
  systems/toys.ts      六件玩具的数值与三态素材映射
  systems/save.ts      v2 存档：存钱罐 / 模式进度 / 景观进度 / 设置
  audio/sound.ts       Web Audio 合成音效 / BGM
  ui/Hud.ts            金色复古 HUD
  ui/CardPicker.ts     三选一卡牌界面
tools/
  build_assets.py      素材加工流水线
  build_toy_pixels.py  六件玩具三态图加工
  slice_sheet.py       通用精灵表切片
  shot.mjs             截图 / 状态探针（puppeteer-core）
  test_states.mjs      摔倒 / 救援 / 滑铲自动化验证
```

## 调试入口

- 打开根路径会先播放开场视频，再到标题页，然后 **第 1 步：景观选择 → 第 2 步：模式选择 → 第 3 步：选关 → 关卡**
- 正常入口一律是 **开场 → 标题 → 选景观 → 选模式（横版/卡比再选关）**；`?biome` / `?mode` / `?auto` / `?direct` 单独出现都不会绕过选择
- `http://localhost:5173/?nointro=1` 跳过开场视频（仍然进入标题页，再选景观）
- `http://localhost:5173/?direct=runner&biome=forest&debug=1` 调试直链：直接跑酷
- `http://localhost:5173/?direct=runner&biome=candy&debug=1` 调试直链：糖果王国跑酷（同理 sky / toyfactory）
- `http://localhost:5173/?direct=platformer&biome=forest&env=water&debug=1` 调试直链：在现有景观上测试场景环境（全部取值见 `BIOME_ENVS`：candy / sky / toyfactory / water / volcano / crystal / space / nightcity / mushroom / pirate / sakura / dino / clockwork / ghost / rainbow / snowvillage）
- `http://localhost:5173/?direct=platformer&biome=forest&debug=1` 调试直链：直接横版 1-1
- `http://localhost:5173/?direct=platformer&biome=forest&level=2&debug=1` 调试直链：直接横版 1-2
- `http://localhost:5173/?direct=platformer&biome=forest&level=3&debug=1` 调试直链：直接横版 1-3
- `http://localhost:5173/?direct=kirby&biome=forest&debug=1` 调试直链：直接卡比 K-1
- `http://localhost:5173/?direct=kirby&biome=forest&level=2&debug=1` 调试直链：直接卡比 K-2
- `http://localhost:5173/?direct=kirby&biome=forest&level=3&debug=1` 调试直链：直接卡比 K-3
- `http://localhost:5173/?auto=1&debug=1`：跳过选择并开启自动跑（AI 自己跳坑躲敌人），用于验证关卡可通
- `window.__scene` 暴露游戏场景实例，可在控制台读 `player.x / stars / won / biomeId` 等
- `window.__modeScene` / `window.__selectScene` 分别暴露模式、景观选择场景

## 还没做

- 横版闯关已有 1-1~1-3（甲虫王 / 甲虫将军 / 甲虫大王），卡比大冒险有 3 个专属关 K-1~K-3；都还没有世界地图 / 每景观 6~10 关
- 奖章已经写入存档；玩具商店 / 用星星金币消费 / 成就系统还没做
- 卡比后续会继续做更多吸入关卡、吞大怪 / 中 Boss、复制能力升级
- 冒险打怪：模式入口和存档结构已就位，玩法待实现
- 19 个景观注册已完成，16 套已接入；只剩 clockwork / rainbow / snowvillage 3 套等待素材。放入素材 + 跑 `build_assets.py` 后自动解锁，不需要再改代码
- 最后 3 套的专用素材 Brief：`assets/BIOMES_BATCH5.md`；环境机制（蒸汽 / 顺风 / 落雪球）和敌人映射已就绪
- 景观选择已改成分页（3 个/页，共 7 页）；未就绪场景锁定
- candy 的道具表目前只切出 1 个有效对象，建议后续补到 6~8 个（游戏会自动跳过缺失装饰）
- 关卡切片仍是 TypeScript 模板，没有抽成 JSON 数据表；还没有自动可通性校验
- 小火车、动物跟班还是单帧贴图，没有逐帧动画
- 小猪存钱罐已持久化，但还没有扭蛋机 / 局外解锁
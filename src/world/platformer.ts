/**
 * 横版闯关关卡数据（垂直切片）。
 * 马里奥元素：问号砖、可破砖、弹簧、移动平台、蘑菇、无敌星、小 Boss。
 * 卡比元素：旋转攻击、火焰能力、浮空能力、生命值。
 * 后面关卡多了再抽成 JSON / Tiled 格式。
 */
import { GROUND_Y } from "../config";
import type { ToyId } from "../systems/toys";

export interface PPlatform {
  x: number;
  /** 平台顶部 y */
  y: number;
  w: number;
  h: number;
}

export type PEnemyKind = "beetle" | "critter" | "spike" | "pigeon";

export interface PEnemy {
  x: number;
  y: number;
  kind: PEnemyKind;
  range?: number;
}

export interface PPoint {
  x: number;
  y: number;
}

export type PowerKind = "mushroom" | "fire" | "star";
export type BlockContent = "coin" | PowerKind;

export interface QBlock {
  x: number;
  y: number;
  content: BlockContent;
}

export interface Brick {
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface SpringSpawn {
  x: number;
  y: number;
}

export interface MovingPlatformSpawn {
  x: number;
  y: number;
  w: number;
  axis: "x" | "y";
  range: number;
  speed: number;
}

export interface PLevel {
  name: string;
  width: number;
  spawn: PPoint;
  /** 地面段：从 x 开始，宽 w，顶部在 GROUND_Y */
  grounds: { x: number; w: number }[];
  platforms: PPlatform[];
  coins: PPoint[];
  stars: PPoint[];
  enemies: PEnemy[];
  checkpoints: PPoint[];
  qblocks: QBlock[];
  bricks: Brick[];
  springs: SpringSpawn[];
  movingPlatforms: MovingPlatformSpawn[];
  key?: PPoint;
  door: PPoint;
  boss?: BossSpawn;
  barrierX?: number;
  /** 卡比专属：可被吸入的玩具敌人 */
  toys?: ToySpawn[];
  /** 卡比专属：吐星才能破坏的星墙 */
  starBlocks?: StarBlock[];
  /** 不需要钥匙，走到门就过关 */
  noKey?: boolean;
  /** 关卡内的提示牌 */
  signs?: SignSpawn[];
}

export interface BossSpawn {
  x: number;
  y: number;
  /** 卡比模式：用某个玩具当 Boss 外观 */
  toy?: ToyId;
  name?: string;
  hp?: number;
}

export interface ToySpawn {
  x: number;
  y: number;
  toy: ToyId;
  float?: boolean;
}

/** 星墙：只有吐星能打碎，用来做卡比专属的吸入→吐星机关 */
export interface StarBlock {
  x: number;
  y: number;
  w?: number;
  h?: number;
}

export interface SignSpawn {
  x: number;
  y: number;
  text: string;
  color?: string;
}

export type KirbyLevelId = 1 | 2 | 3;
export type PlatformerLevelId = 1 | 2 | 3;

function coinLine(x: number, y: number, n: number, gap = 42): PPoint[] {
  return Array.from({ length: n }, (_, i) => ({ x: x + i * gap, y }));
}

/**
 * 卡比专属关卡：玩具吸入屋。
 * 设计目标：
 * - 前半段教学：吸玩具、吸小怪、吐星
 * - 星墙：必须吸两个小怪蓄星，再吐星打穿两层星砖
 * - 260px 宽坑：需要在崖边吸到对岸的猫气球，再滑翔过去
 * - 高处星星：蜜蜂多段跳 / 绿恐龙飞行
 * - 关底：5 血玩具 BOSS「盒龙王」+ 星之门（不需要钥匙）
 */
export function buildKirbyLevel(level: KirbyLevelId = 1): PLevel {
  if (level === 2) return buildKirbyLevel2();
  if (level === 3) return buildKirbyLevel3();
  return buildKirbyLevel1();
}

function buildKirbyLevel1(): PLevel {
  const G = GROUND_Y;

  const grounds = [
    { x: 0, w: 700 },
    { x: 850, w: 690 },
    { x: 1800, w: 800 },
    { x: 2700, w: 900 },
  ];

  const platforms: PPlatform[] = [
    { x: 220, y: G - 100, w: 140, h: 34 },
    { x: 470, y: G - 190, w: 130, h: 34 },
    { x: 900, y: G - 130, w: 150, h: 34 },
    { x: 1080, y: G - 220, w: 130, h: 34 },
    { x: 1470, y: G - 130, w: 110, h: 34 },
    // 坑中间的小落脚点：猫气球是推荐解法，但不至于用完能力后卡死
    { x: 1630, y: G - 80, w: 70, h: 34 },
    { x: 1660, y: G - 240, w: 120, h: 34 },
    { x: 1880, y: G - 110, w: 160, h: 34 },
    { x: 2120, y: G - 220, w: 150, h: 34 },
    { x: 2320, y: G - 300, w: 140, h: 34 },
    { x: 2740, y: G - 120, w: 160, h: 34 },
    { x: 2960, y: G - 230, w: 150, h: 34 },
    { x: 3180, y: G - 330, w: 140, h: 34 },
    { x: 3380, y: G - 170, w: 160, h: 34 },
  ];

  const coins: PPoint[] = [
    ...coinLine(240, G - 140, 3),
    ...coinLine(500, G - 230, 3),
    ...coinLine(600, G - 70, 3),
    ...coinLine(920, G - 170, 3),
    ...coinLine(1140, G - 260, 3),
    ...coinLine(1470, G - 90, 3),
    ...coinLine(1600, G - 70, 4),
    ...coinLine(1900, G - 150, 3),
    ...coinLine(2140, G - 260, 3),
    ...coinLine(2340, G - 340, 3),
    ...coinLine(2760, G - 160, 3),
    ...coinLine(2980, G - 270, 3),
    ...coinLine(3200, G - 370, 3),
    ...coinLine(3400, G - 210, 3),
  ];

  const stars: PPoint[] = [
    { x: 520, y: G - 260 },
    { x: 700, y: G - 80 },
    { x: 1170, y: G - 280 },
    { x: 1700, y: G - 270 },
    { x: 2400, y: G - 380 },
    { x: 3260, y: G - 380 },
    // 星墙前的应急弹药：即使把小怪踩掉了，也能靠捡星星蓄一颗吐星
    { x: 1160, y: G - 80 },
    { x: 1210, y: G - 110 },
  ];

  const enemies: PEnemy[] = [
    // 星墙前的小怪 = 两发星星弹药
    { x: 1000, y: G - 30, kind: "beetle", range: 130 },
    { x: 1150, y: G - 30, kind: "critter", range: 100 },
    { x: 1450, y: G - 18, kind: "spike" },
    { x: 1900, y: G - 30, kind: "beetle", range: 120 },
    { x: 2050, y: G - 30, kind: "critter", range: 100 },
    { x: 2350, y: G - 18, kind: "spike" },
    // Boss 前弹药
    { x: 2800, y: G - 30, kind: "beetle", range: 120 },
    { x: 2950, y: G - 30, kind: "critter", range: 100 },
    { x: 3100, y: G - 150, kind: "pigeon", range: 120 },
  ];

  const toys: ToySpawn[] = [
    { toy: "turtle", x: 400, y: G - 40 },
    { toy: "catBalloon", x: 1650, y: G - 100, float: true },
    { toy: "boxDino", x: 1900, y: G - 40 },
    { toy: "bee", x: 2200, y: G - 240, float: true },
    { toy: "pig", x: 2450, y: G - 40 },
    { toy: "dinoBalloon", x: 2900, y: G - 160, float: true },
    { toy: "catBalloon", x: 3050, y: G - 260, float: true },
    { toy: "turtle", x: 3150, y: G - 40 },
    { toy: "bee", x: 3300, y: G - 300, float: true },
  ];

  // 星墙做得足够高，避免从浮台上方直接跳过去；必须吐星打穿底部两层
  const starBlocks: StarBlock[] = Array.from({ length: 10 }, (_, row) => ({
    x: 1250,
    y: G - 25 - row * 42,
    w: 42,
    h: 34,
  }));

  return {
    name: "K-1 玩具吸入屋",
    width: 3600,
    spawn: { x: 100, y: G },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 1500, y: G },
      { x: 2600, y: G },
      { x: 2800, y: G },
    ],
    qblocks: [
      { x: 650, y: G - 150, content: "mushroom" },
      { x: 2090, y: G - 160, content: "star" },
    ],
    bricks: [],
    springs: [],
    movingPlatforms: [],
    toys,
    starBlocks,
    boss: { x: 3300, y: G - 50, toy: "boxDino", name: "盒龙王", hp: 5 },
    barrierX: 3450,
    door: { x: 3540, y: G },
    noKey: true,
    signs: [
      { x: 1090, y: G - 235, text: "吸小怪蓄星 → 松手吐星 → 打碎星墙", color: "#9fe6ff" },
      { x: 1500, y: G - 170, text: "在崖边吸对岸的猫气球 → 滑翔过坑", color: "#ffd1e6" },
    ],
  };
}

function makeKirbyStarWall(x: number): StarBlock[] {
  // 12 层，高过飞行/多段跳的极限，只能吐星打穿底部两层
  return Array.from({ length: 12 }, (_, row) => ({
    x,
    y: GROUND_Y - 25 - row * 42,
    w: 42,
    h: 34,
  }));
}

/** K-2 吸吸齿轮谷：移动平台 + 弹簧 + 两道星墙 + 铁甲龟王 */
function buildKirbyLevel2(): PLevel {
  const G = GROUND_Y;
  const grounds = [
    { x: 0, w: 650 },
    { x: 800, w: 650 },
    { x: 1600, w: 650 },
    { x: 2400, w: 650 },
    { x: 3200, w: 750 },
  ];
  const platforms: PPlatform[] = [
    { x: 220, y: G - 100, w: 140, h: 34 },
    { x: 450, y: G - 200, w: 130, h: 34 },
    { x: 850, y: G - 120, w: 150, h: 34 },
    { x: 1050, y: G - 230, w: 130, h: 34 },
    { x: 1250, y: G - 150, w: 120, h: 34 },
    { x: 1650, y: G - 110, w: 150, h: 34 },
    { x: 1850, y: G - 220, w: 130, h: 34 },
    { x: 2200, y: G - 160, w: 120, h: 34 },
    { x: 2450, y: G - 120, w: 150, h: 34 },
    { x: 2650, y: G - 250, w: 140, h: 34 },
    { x: 2900, y: G - 170, w: 120, h: 34 },
    { x: 3250, y: G - 100, w: 160, h: 34 },
    { x: 3450, y: G - 220, w: 150, h: 34 },
    { x: 3650, y: G - 140, w: 140, h: 34 },
  ];
  const coins: PPoint[] = [
    ...coinLine(240, G - 140, 3),
    ...coinLine(500, G - 230, 3),
    ...coinLine(850, G - 160, 3),
    ...coinLine(1080, G - 270, 3),
    ...coinLine(1650, G - 150, 3),
    ...coinLine(1850, G - 260, 3),
    ...coinLine(2450, G - 160, 3),
    ...coinLine(2650, G - 290, 3),
    ...coinLine(3250, G - 140, 3),
    ...coinLine(3450, G - 260, 3),
  ];
  const stars: PPoint[] = [
    { x: 520, y: G - 260 },
    { x: 700, y: G - 80 },
    { x: 1100, y: G - 280 },
    { x: 1700, y: G - 270 },
    { x: 2500, y: G - 350 },
    { x: 3400, y: G - 280 },
    // 星墙应急弹药
    { x: 2000, y: G - 80 },
    { x: 2030, y: G - 110 },
    { x: 2800, y: G - 80 },
    { x: 2830, y: G - 110 },
  ];
  const enemies: PEnemy[] = [
    { x: 500, y: G - 30, kind: "beetle", range: 100 },
    { x: 1100, y: G - 160, kind: "pigeon", range: 110 },
    { x: 1300, y: G - 18, kind: "spike" },
    // 星墙 A 弹药
    { x: 1750, y: G - 30, kind: "beetle", range: 100 },
    { x: 1850, y: G - 30, kind: "critter", range: 80 },
    { x: 2300, y: G - 150, kind: "pigeon", range: 110 },
    // 星墙 B 弹药
    { x: 2550, y: G - 30, kind: "beetle", range: 100 },
    { x: 2650, y: G - 30, kind: "critter", range: 80 },
    { x: 3000, y: G - 18, kind: "spike" },
    { x: 3300, y: G - 30, kind: "beetle", range: 110 },
    { x: 3500, y: G - 150, kind: "pigeon", range: 110 },
  ];
  const toys: ToySpawn[] = [
    { toy: "turtle", x: 350, y: G - 40 },
    { toy: "catBalloon", x: 720, y: G - 100, float: true },
    { toy: "boxDino", x: 900, y: G - 40 },
    { toy: "bee", x: 1100, y: G - 260, float: true },
    { toy: "pig", x: 1350, y: G - 40 },
    { toy: "dinoBalloon", x: 1700, y: G - 150, float: true },
    { toy: "turtle", x: 2000, y: G - 40 },
    { toy: "catBalloon", x: 2550, y: G - 120, float: true },
    { toy: "bee", x: 2700, y: G - 280, float: true },
    { toy: "pig", x: 2950, y: G - 40 },
    { toy: "dinoBalloon", x: 3300, y: G - 160, float: true },
    { toy: "catBalloon", x: 3600, y: G - 130, float: true },
  ];
  return {
    name: "K-2 吸吸齿轮谷",
    width: 3950,
    spawn: { x: 100, y: G },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 1600, y: G },
      { x: 2400, y: G },
      { x: 3200, y: G },
    ],
    qblocks: [
      { x: 500, y: G - 150, content: "mushroom" },
      { x: 2150, y: G - 200, content: "star" },
    ],
    bricks: [],
    springs: [
      { x: 1000, y: G },
      { x: 1900, y: G },
      { x: 2750, y: G },
      { x: 3550, y: G },
    ],
    movingPlatforms: [
      { x: 650, y: G - 70, w: 100, axis: "x", range: 80, speed: 1.4 },
      { x: 1450, y: G - 100, w: 100, axis: "y", range: 70, speed: 1.5 },
      { x: 2250, y: G - 80, w: 110, axis: "x", range: 90, speed: 1.6 },
      { x: 3050, y: G - 90, w: 100, axis: "y", range: 60, speed: 1.3 },
    ],
    toys,
    starBlocks: [...makeKirbyStarWall(2050), ...makeKirbyStarWall(2850)],
    boss: { x: 3650, y: G - 50, toy: "turtle", name: "铁甲龟王", hp: 6 },
    barrierX: 3800,
    door: { x: 3860, y: G },
    noKey: true,
    signs: [
      { x: 1890, y: G - 235, text: "星墙 A：吸小怪蓄星 → 松手吐星", color: "#9fe6ff" },
      { x: 2690, y: G - 235, text: "星墙 B：再来一次，打穿底部两层", color: "#9fe6ff" },
      { x: 2450, y: G - 180, text: "移动平台会载着你过坑", color: "#ffd166" },
    ],
  };
}

/** K-3 盒龙王的城堡：双星墙 + 高速移动平台 + 最终 Boss 两阶段 */
function buildKirbyLevel3(): PLevel {
  const G = GROUND_Y;
  const grounds = [
    { x: 0, w: 500 },
    { x: 700, w: 400 },
    { x: 1250, w: 550 },
    { x: 1950, w: 650 },
    { x: 2750, w: 650 },
    { x: 3550, w: 750 },
  ];
  const platforms: PPlatform[] = [
    { x: 220, y: G - 100, w: 140, h: 34 },
    { x: 420, y: G - 200, w: 130, h: 34 },
    { x: 750, y: G - 120, w: 150, h: 34 },
    { x: 950, y: G - 240, w: 130, h: 34 },
    { x: 1300, y: G - 110, w: 150, h: 34 },
    { x: 1500, y: G - 220, w: 130, h: 34 },
    { x: 1700, y: G - 150, w: 120, h: 34 },
    { x: 2000, y: G - 120, w: 150, h: 34 },
    { x: 2200, y: G - 250, w: 140, h: 34 },
    { x: 2400, y: G - 180, w: 120, h: 34 },
    { x: 2800, y: G - 110, w: 160, h: 34 },
    { x: 3000, y: G - 240, w: 150, h: 34 },
    { x: 3200, y: G - 160, w: 120, h: 34 },
    { x: 3600, y: G - 120, w: 160, h: 34 },
    { x: 3800, y: G - 240, w: 150, h: 34 },
    { x: 4000, y: G - 150, w: 140, h: 34 },
  ];
  const coins: PPoint[] = [
    ...coinLine(240, G - 140, 3),
    ...coinLine(450, G - 230, 3),
    ...coinLine(750, G - 160, 3),
    ...coinLine(980, G - 280, 3),
    ...coinLine(1300, G - 150, 3),
    ...coinLine(1500, G - 260, 3),
    ...coinLine(2000, G - 160, 3),
    ...coinLine(2200, G - 290, 3),
    ...coinLine(2800, G - 150, 3),
    ...coinLine(3000, G - 280, 3),
    ...coinLine(3600, G - 160, 3),
    ...coinLine(3800, G - 280, 3),
  ];
  const stars: PPoint[] = [
    { x: 520, y: G - 260 },
    { x: 650, y: G - 80 },
    { x: 1000, y: G - 280 },
    { x: 1750, y: G - 260 },
    { x: 2600, y: G - 350 },
    { x: 3400, y: G - 280 },
    { x: 3900, y: G - 330 },
    // 星墙应急弹药
    { x: 1500, y: G - 80 },
    { x: 1525, y: G - 110 },
    { x: 2300, y: G - 80 },
    { x: 2325, y: G - 110 },
  ];
  const enemies: PEnemy[] = [
    { x: 550, y: G - 30, kind: "beetle", range: 90 },
    { x: 850, y: G - 150, kind: "pigeon", range: 100 },
    // 星墙 A 弹药
    { x: 1350, y: G - 30, kind: "beetle", range: 90 },
    { x: 1450, y: G - 30, kind: "critter", range: 80 },
    { x: 1750, y: G - 18, kind: "spike" },
    // 星墙 B 弹药
    { x: 2150, y: G - 30, kind: "beetle", range: 90 },
    { x: 2250, y: G - 30, kind: "critter", range: 80 },
    { x: 2500, y: G - 160, kind: "pigeon", range: 110 },
    { x: 2800, y: G - 18, kind: "spike" },
    { x: 3000, y: G - 30, kind: "critter", range: 90 },
    { x: 3300, y: G - 30, kind: "beetle", range: 100 },
    { x: 3600, y: G - 160, kind: "pigeon", range: 110 },
    { x: 3750, y: G - 30, kind: "critter", range: 90 },
  ];
  const toys: ToySpawn[] = [
    { toy: "turtle", x: 300, y: G - 40 },
    { toy: "catBalloon", x: 650, y: G - 100, float: true },
    { toy: "boxDino", x: 800, y: G - 40 },
    { toy: "bee", x: 1000, y: G - 270, float: true },
    { toy: "pig", x: 1200, y: G - 40 },
    { toy: "dinoBalloon", x: 1400, y: G - 160, float: true },
    { toy: "turtle", x: 1650, y: G - 40 },
    { toy: "catBalloon", x: 1900, y: G - 120, float: true },
    { toy: "pig", x: 2050, y: G - 40 },
    { toy: "bee", x: 2250, y: G - 270, float: true },
    { toy: "dinoBalloon", x: 2850, y: G - 150, float: true },
    { toy: "catBalloon", x: 3100, y: G - 130, float: true },
    { toy: "turtle", x: 3600, y: G - 40 },
    { toy: "bee", x: 3800, y: G - 270, float: true },
  ];
  return {
    name: "K-3 盒龙王的城堡",
    width: 4300,
    spawn: { x: 100, y: G },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 1250, y: G },
      { x: 1950, y: G },
      { x: 2750, y: G },
      { x: 3550, y: G },
    ],
    qblocks: [
      { x: 450, y: G - 150, content: "mushroom" },
      { x: 2050, y: G - 180, content: "star" },
    ],
    bricks: [],
    springs: [
      { x: 900, y: G },
      { x: 1750, y: G },
      { x: 2500, y: G },
      { x: 3300, y: G },
      { x: 3900, y: G },
    ],
    movingPlatforms: [
      { x: 500, y: G - 80, w: 110, axis: "x", range: 90, speed: 1.6 },
      { x: 1100, y: G - 100, w: 100, axis: "y", range: 80, speed: 1.5 },
      { x: 1800, y: G - 90, w: 110, axis: "x", range: 100, speed: 1.8 },
      { x: 2600, y: G - 100, w: 100, axis: "y", range: 70, speed: 1.6 },
      { x: 3400, y: G - 80, w: 100, axis: "x", range: 80, speed: 1.7 },
    ],
    toys,
    starBlocks: [...makeKirbyStarWall(1550), ...makeKirbyStarWall(2350)],
    boss: { x: 3950, y: G - 50, toy: "boxDino", name: "盒龙王·终极", hp: 8 },
    barrierX: 4120,
    door: { x: 4220, y: G },
    noKey: true,
    signs: [
      { x: 1390, y: G - 235, text: "连续星墙：吸小怪 → 吐星 → 打穿底部", color: "#9fe6ff" },
      { x: 2190, y: G - 235, text: "最后一道星墙：Boss 就在前面", color: "#9fe6ff" },
      { x: 3600, y: G - 180, text: "最终 Boss：盒龙王·终极（半血暴走）", color: "#ff9d9d" },
    ],
  };
}

export function buildPlatformerLevel(level: PlatformerLevelId = 1): PLevel {
  if (level === 2) return buildPlatformerLevel2();
  if (level === 3) return buildPlatformerLevel3();
  return buildPlatformerLevel1();
}

function buildPlatformerLevel1(): PLevel {
  const grounds = [
    { x: 0, w: 800 },
    { x: 940, w: 760 },
    { x: 1850, w: 800 },
    { x: 2800, w: 1400 },
  ];

  const platforms: PPlatform[] = [
    { x: 380, y: GROUND_Y - 100, w: 180, h: 34 },
    { x: 650, y: GROUND_Y - 180, w: 150, h: 34 },
    { x: 980, y: GROUND_Y - 110, w: 170, h: 34 },
    { x: 1250, y: GROUND_Y - 200, w: 150, h: 34 },
    { x: 1520, y: GROUND_Y - 90, w: 160, h: 34 },
    { x: 1950, y: GROUND_Y - 120, w: 180, h: 34 },
    { x: 2220, y: GROUND_Y - 210, w: 150, h: 34 },
    { x: 2480, y: GROUND_Y - 100, w: 170, h: 34 },
    // 弹簧上方的秘密上层路线
    { x: 2320, y: GROUND_Y - 230, w: 140, h: 34 },
    { x: 2500, y: GROUND_Y - 320, w: 150, h: 34 },
    { x: 2680, y: GROUND_Y - 230, w: 140, h: 34 },
    { x: 2900, y: GROUND_Y - 130, w: 180, h: 34 },
    { x: 3200, y: GROUND_Y - 210, w: 160, h: 34 },
    { x: 3500, y: GROUND_Y - 100, w: 180, h: 34 },
    { x: 3800, y: GROUND_Y - 190, w: 150, h: 34 },
  ];

  const coins: PPoint[] = [
    ...coinLine(400, GROUND_Y - 140, 4),
    ...coinLine(670, GROUND_Y - 220, 3),
    ...coinLine(820, GROUND_Y - 70, 3), // 第一个坑上方
    ...coinLine(1000, GROUND_Y - 150, 4),
    ...coinLine(1270, GROUND_Y - 240, 3),
    ...coinLine(1540, GROUND_Y - 130, 3),
    ...coinLine(1720, GROUND_Y - 70, 3), // 第二个坑上方
    ...coinLine(1970, GROUND_Y - 160, 4),
    ...coinLine(2240, GROUND_Y - 250, 3),
    ...coinLine(2500, GROUND_Y - 140, 4),
    ...coinLine(2670, GROUND_Y - 70, 3), // 第三个坑上方
    ...coinLine(2920, GROUND_Y - 170, 4),
    ...coinLine(3220, GROUND_Y - 250, 3),
    ...coinLine(3520, GROUND_Y - 140, 4),
    ...coinLine(3820, GROUND_Y - 230, 3),
    // 上层秘密路线
    ...coinLine(2340, GROUND_Y - 280, 3),
    ...coinLine(2520, GROUND_Y - 370, 3),
    ...coinLine(2700, GROUND_Y - 280, 3),
  ];

  const stars: PPoint[] = [
    { x: 700, y: GROUND_Y - 240 },
    { x: 2280, y: GROUND_Y - 270 },
    { x: 3860, y: GROUND_Y - 260 },
    { x: 2570, y: GROUND_Y - 390 }, // 上层秘密
  ];

  const enemies: PEnemy[] = [
    { x: 460, y: GROUND_Y - 30, kind: "beetle", range: 130 },
    { x: 1080, y: GROUND_Y - 30, kind: "critter", range: 120 },
    { x: 1250, y: GROUND_Y - 150, kind: "pigeon", range: 130 },
    { x: 1320, y: GROUND_Y - 230, kind: "beetle", range: 80 },
    { x: 1480, y: GROUND_Y - 18, kind: "spike" },
    { x: 2050, y: GROUND_Y - 30, kind: "critter", range: 130 },
    { x: 2260, y: GROUND_Y - 170, kind: "pigeon", range: 140 },
    { x: 2550, y: GROUND_Y - 30, kind: "beetle", range: 110 },
    { x: 3000, y: GROUND_Y - 30, kind: "critter", range: 120 },
    { x: 3050, y: GROUND_Y - 150, kind: "pigeon", range: 120 },
    { x: 3300, y: GROUND_Y - 18, kind: "spike" },
    { x: 3600, y: GROUND_Y - 30, kind: "beetle", range: 100 },
  ];

  // 问号砖/砖块都放在没有浮台遮挡的开阔地面段，保证能从下方顶到
  const qblocks: QBlock[] = [
    { x: 250, y: GROUND_Y - 140, content: "coin" },
    { x: 295, y: GROUND_Y - 140, content: "mushroom" },
    { x: 340, y: GROUND_Y - 140, content: "coin" },
    { x: 1180, y: GROUND_Y - 140, content: "fire" },
    { x: 2160, y: GROUND_Y - 160, content: "star" },
    { x: 3120, y: GROUND_Y - 140, content: "mushroom" },
    { x: 3330, y: GROUND_Y - 140, content: "coin" },
  ];

  const bricks: Brick[] = [
    { x: 560, y: GROUND_Y - 140 },
    { x: 602, y: GROUND_Y - 140 },
    { x: 624, y: GROUND_Y - 140 },
    { x: 2440, y: GROUND_Y - 140 },
    { x: 2482, y: GROUND_Y - 140 },
    { x: 3380, y: GROUND_Y - 150 },
    { x: 3422, y: GROUND_Y - 150 },
  ];

  return {
    name: "1-1 林间小径",
    width: 4200,
    spawn: { x: 120, y: GROUND_Y },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 2000, y: GROUND_Y },
      { x: 3200, y: GROUND_Y },
    ],
    qblocks,
    bricks,
    springs: [
      { x: 2380, y: GROUND_Y },
      { x: 3540, y: GROUND_Y },
    ],
    movingPlatforms: [
      { x: 2660, y: GROUND_Y - 70, w: 112, axis: "x", range: 86, speed: 1.5 },
    ],
    key: { x: 1300, y: GROUND_Y - 300 },
    door: { x: 4020, y: GROUND_Y },
    boss: { x: 3650, y: GROUND_Y - 40 },
    barrierX: 3880,
  };
}

/** 1-2 齿轮回廊：移动平台 / 弹簧 / 连续坑 / 甲虫将军 */
function buildPlatformerLevel2(): PLevel {
  const G = GROUND_Y;
  const grounds = [
    { x: 0, w: 700 },
    { x: 850, w: 650 },
    { x: 1650, w: 650 },
    { x: 2450, w: 650 },
    { x: 3250, w: 650 },
    { x: 4050, w: 550 },
  ];
  const platforms: PPlatform[] = [
    { x: 200, y: G - 100, w: 140, h: 34 },
    { x: 430, y: G - 200, w: 130, h: 34 },
    { x: 900, y: G - 120, w: 150, h: 34 },
    { x: 1100, y: G - 240, w: 130, h: 34 },
    { x: 1300, y: G - 150, w: 120, h: 34 },
    { x: 1700, y: G - 100, w: 150, h: 34 },
    { x: 1950, y: G - 220, w: 140, h: 34 },
    { x: 2200, y: G - 140, w: 120, h: 34 },
    { x: 2500, y: G - 110, w: 160, h: 34 },
    { x: 2750, y: G - 250, w: 140, h: 34 },
    { x: 3000, y: G - 160, w: 120, h: 34 },
    { x: 3300, y: G - 100, w: 160, h: 34 },
    { x: 3550, y: G - 230, w: 150, h: 34 },
    { x: 3800, y: G - 140, w: 120, h: 34 },
    { x: 4150, y: G - 110, w: 160, h: 34 },
    { x: 4400, y: G - 220, w: 140, h: 34 },
  ];
  const coins: PPoint[] = [
    ...coinLine(230, G - 140, 3),
    ...coinLine(460, G - 240, 3),
    ...coinLine(930, G - 160, 3),
    ...coinLine(1130, G - 280, 3),
    ...coinLine(1730, G - 140, 3),
    ...coinLine(1980, G - 260, 3),
    ...coinLine(2530, G - 150, 3),
    ...coinLine(2780, G - 290, 3),
    ...coinLine(3330, G - 140, 3),
    ...coinLine(3580, G - 270, 3),
    ...coinLine(4180, G - 150, 3),
    ...coinLine(4430, G - 260, 3),
  ];
  const stars: PPoint[] = [
    { x: 520, y: G - 260 },
    { x: 720, y: G - 80 },
    { x: 1180, y: G - 290 },
    { x: 1880, y: G - 260 },
    { x: 2680, y: G - 300 },
    { x: 3500, y: G - 280 },
    { x: 4300, y: G - 260 },
  ];
  const enemies: PEnemy[] = [
    { x: 420, y: G - 30, kind: "beetle", range: 120 },
    { x: 1000, y: G - 30, kind: "critter", range: 120 },
    { x: 1250, y: G - 180, kind: "pigeon", range: 130 },
    { x: 1500, y: G - 18, kind: "spike" },
    { x: 1800, y: G - 30, kind: "beetle", range: 100 },
    { x: 2050, y: G - 30, kind: "critter", range: 120 },
    { x: 2350, y: G - 160, kind: "pigeon", range: 130 },
    { x: 2600, y: G - 30, kind: "beetle", range: 110 },
    { x: 2900, y: G - 18, kind: "spike" },
    { x: 3100, y: G - 30, kind: "critter", range: 120 },
    { x: 3400, y: G - 30, kind: "beetle", range: 110 },
    { x: 3650, y: G - 180, kind: "pigeon", range: 130 },
    { x: 4000, y: G - 18, kind: "spike" },
    { x: 4200, y: G - 30, kind: "beetle", range: 100 },
  ];
  const qblocks: QBlock[] = [
    { x: 300, y: G - 140, content: "coin" },
    { x: 345, y: G - 140, content: "mushroom" },
    { x: 1200, y: G - 160, content: "fire" },
    { x: 2100, y: G - 180, content: "star" },
    { x: 3150, y: G - 140, content: "coin" },
    { x: 3600, y: G - 150, content: "mushroom" },
    { x: 4200, y: G - 160, content: "coin" },
  ];
  const bricks: Brick[] = [
    { x: 600, y: G - 140 },
    { x: 642, y: G - 140 },
    { x: 684, y: G - 140 },
    { x: 1800, y: G - 150 },
    { x: 1842, y: G - 150 },
    { x: 2600, y: G - 160 },
    { x: 2642, y: G - 160 },
    { x: 3700, y: G - 150 },
    { x: 3742, y: G - 150 },
  ];
  return {
    name: "1-2 齿轮回廊",
    width: 4600,
    spawn: { x: 120, y: G },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 1600, y: G },
      { x: 3000, y: G },
      { x: 4000, y: G },
    ],
    qblocks,
    bricks,
    springs: [
      { x: 1000, y: G },
      { x: 1900, y: G },
      { x: 2800, y: G },
      { x: 3600, y: G },
      { x: 4300, y: G },
    ],
    movingPlatforms: [
      { x: 700, y: G - 70, w: 100, axis: "x", range: 80, speed: 1.4 },
      { x: 1500, y: G - 90, w: 100, axis: "y", range: 70, speed: 1.5 },
      { x: 2300, y: G - 80, w: 110, axis: "x", range: 90, speed: 1.6 },
      { x: 3100, y: G - 90, w: 100, axis: "y", range: 60, speed: 1.3 },
      { x: 3900, y: G - 80, w: 100, axis: "x", range: 80, speed: 1.5 },
    ],
    key: { x: 2400, y: G - 300 },
    door: { x: 4540, y: G },
    boss: { x: 4380, y: G - 40, name: "甲虫将军", hp: 4 },
    barrierX: 4470,
  };
}

/** 1-3 甲虫王的巢穴：最终横版关 / 甲虫大王 */
function buildPlatformerLevel3(): PLevel {
  const G = GROUND_Y;
  const grounds = [
    { x: 0, w: 600 },
    { x: 750, w: 650 },
    { x: 1550, w: 650 },
    { x: 2350, w: 650 },
    { x: 3150, w: 650 },
    { x: 3950, w: 1050 },
  ];
  const platforms: PPlatform[] = [
    { x: 180, y: G - 100, w: 140, h: 34 },
    { x: 430, y: G - 210, w: 130, h: 34 },
    { x: 780, y: G - 120, w: 150, h: 34 },
    { x: 1020, y: G - 250, w: 130, h: 34 },
    { x: 1280, y: G - 150, w: 120, h: 34 },
    { x: 1650, y: G - 110, w: 160, h: 34 },
    { x: 1920, y: G - 240, w: 140, h: 34 },
    { x: 2150, y: G - 160, w: 120, h: 34 },
    { x: 2480, y: G - 120, w: 160, h: 34 },
    { x: 2730, y: G - 260, w: 150, h: 34 },
    { x: 2960, y: G - 170, w: 120, h: 34 },
    { x: 3280, y: G - 110, w: 160, h: 34 },
    { x: 3520, y: G - 250, w: 150, h: 34 },
    { x: 3760, y: G - 160, w: 120, h: 34 },
    { x: 4080, y: G - 120, w: 160, h: 34 },
    { x: 4320, y: G - 240, w: 150, h: 34 },
    { x: 4560, y: G - 160, w: 130, h: 34 },
    { x: 4760, y: G - 260, w: 140, h: 34 },
  ];
  const coins: PPoint[] = [
    ...coinLine(210, G - 140, 3),
    ...coinLine(460, G - 250, 3),
    ...coinLine(810, G - 160, 3),
    ...coinLine(1050, G - 290, 3),
    ...coinLine(1680, G - 150, 3),
    ...coinLine(1950, G - 280, 3),
    ...coinLine(2510, G - 160, 3),
    ...coinLine(2760, G - 300, 3),
    ...coinLine(3310, G - 150, 3),
    ...coinLine(3550, G - 290, 3),
    ...coinLine(4110, G - 160, 3),
    ...coinLine(4350, G - 280, 3),
    ...coinLine(4590, G - 200, 3),
    ...coinLine(4790, G - 300, 3),
  ];
  const stars: PPoint[] = [
    { x: 520, y: G - 270 },
    { x: 720, y: G - 80 },
    { x: 1180, y: G - 300 },
    { x: 1880, y: G - 280 },
    { x: 2660, y: G - 320 },
    { x: 3460, y: G - 300 },
    { x: 4240, y: G - 280 },
    { x: 4700, y: G - 300 },
  ];
  const enemies: PEnemy[] = [
    { x: 350, y: G - 30, kind: "beetle", range: 100 },
    { x: 850, y: G - 30, kind: "critter", range: 100 },
    { x: 1100, y: G - 180, kind: "pigeon", range: 130 },
    { x: 1400, y: G - 18, kind: "spike" },
    { x: 1700, y: G - 30, kind: "beetle", range: 110 },
    { x: 2000, y: G - 30, kind: "critter", range: 120 },
    { x: 2250, y: G - 170, kind: "pigeon", range: 130 },
    { x: 2550, y: G - 30, kind: "beetle", range: 110 },
    { x: 2850, y: G - 18, kind: "spike" },
    { x: 3050, y: G - 30, kind: "critter", range: 120 },
    { x: 3350, y: G - 30, kind: "beetle", range: 110 },
    { x: 3650, y: G - 190, kind: "pigeon", range: 130 },
    { x: 3900, y: G - 30, kind: "critter", range: 120 },
    { x: 4100, y: G - 30, kind: "beetle", range: 110 },
    { x: 4400, y: G - 30, kind: "critter", range: 120 },
    { x: 4650, y: G - 30, kind: "beetle", range: 100 },
  ];
  const qblocks: QBlock[] = [
    { x: 260, y: G - 140, content: "coin" },
    { x: 305, y: G - 140, content: "mushroom" },
    { x: 1250, y: G - 160, content: "fire" },
    { x: 2400, y: G - 180, content: "star" },
    { x: 3300, y: G - 140, content: "mushroom" },
    { x: 3900, y: G - 150, content: "coin" },
    { x: 4500, y: G - 170, content: "coin" },
  ];
  const bricks: Brick[] = [
    { x: 600, y: G - 140 },
    { x: 642, y: G - 140 },
    { x: 1800, y: G - 160 },
    { x: 1842, y: G - 160 },
    { x: 2500, y: G - 160 },
    { x: 2542, y: G - 160 },
    { x: 3400, y: G - 150 },
    { x: 3442, y: G - 150 },
    { x: 4400, y: G - 160 },
    { x: 4442, y: G - 160 },
  ];
  return {
    name: "1-3 甲虫王的巢穴",
    width: 5000,
    spawn: { x: 100, y: G },
    grounds,
    platforms,
    coins,
    stars,
    enemies,
    checkpoints: [
      { x: 1500, y: G },
      { x: 2700, y: G },
      { x: 3900, y: G },
      { x: 4500, y: G },
    ],
    qblocks,
    bricks,
    springs: [
      { x: 900, y: G },
      { x: 1800, y: G },
      { x: 2700, y: G },
      { x: 3500, y: G },
      { x: 4200, y: G },
      { x: 4650, y: G },
    ],
    movingPlatforms: [
      { x: 600, y: G - 80, w: 100, axis: "x", range: 90, speed: 1.5 },
      { x: 1400, y: G - 100, w: 100, axis: "y", range: 80, speed: 1.5 },
      { x: 2200, y: G - 90, w: 110, axis: "x", range: 100, speed: 1.7 },
      { x: 3000, y: G - 100, w: 100, axis: "y", range: 70, speed: 1.4 },
      { x: 3800, y: G - 80, w: 100, axis: "x", range: 80, speed: 1.6 },
    ],
    key: { x: 2500, y: G - 320 },
    door: { x: 4950, y: G },
    boss: { x: 4780, y: G - 40, name: "甲虫大王", hp: 5 },
    barrierX: 4870,
  };
}

/**
 * 三段式大景观定义：森林 → 沙漠 → 雪山。
 * 只放“数据”，GameScene 负责按这些数据换背景 / 图块 / 地面装饰。
 */
import { LEVEL_LENGTH } from "../config";
import type { BiomeId } from "../assets";

export interface Decoration {
  key: string;
  minScale: number;
  maxScale: number;
}

export type BiomeEnv =
  | "normal"
  | "water"
  | "volcano"
  | "crystal"
  | "candy"
  | "sky"
  | "toyfactory"
  | "space"
  | "nightcity"
  | "mushroom"
  | "pirate"
  | "sakura"
  | "dino"
  | "clockwork"
  | "ghost"
  | "rainbow"
  | "snowvillage";

export const BIOME_ENVS: BiomeEnv[] = [
  "normal",
  "water",
  "volcano",
  "crystal",
  "candy",
  "sky",
  "toyfactory",
  "space",
  "nightcity",
  "mushroom",
  "pirate",
  "sakura",
  "dino",
  "clockwork",
  "ghost",
  "rainbow",
  "snowvillage",
];

/** 允许用 ?env=xxx 覆盖当前景观的环境机制（调试用） */
export function resolveBiomeEnv(env: BiomeEnv | undefined, raw: string | null): BiomeEnv {
  return raw && (BIOME_ENVS as string[]).includes(raw) ? (raw as BiomeEnv) : (env ?? "normal");
}

export interface BiomeDef {
  id: BiomeId;
  name: string;
  /** 场景专属环境机制：水域浮力 / 火山飞灰 / 水晶黑暗 */
  env?: BiomeEnv;
  /** 浮空平台使用的图块序号 */
  floatTile: number;
  /** 砖块 / 台阶使用的图块序号 */
  brickTile: number;
  /** 地表条的目标显示高度 */
  stripDisplayH: number;
  colors: {
    /** 地面主体（土层 / 沙层 / 冰层） */
    dirt: number;
    /** 土层上的暗色条纹 */
    dirtDark: number;
    /** 掉进坑里时看到的地层断面 */
    underground: number;
  };
  decorations: Decoration[];
}

export const BIOME_ORDER: BiomeId[] = [
  "forest",
  "desert",
  "snow",
  // 以下 16 套为预留场景：素材构建完成后自动解锁
  "candy",
  "toyfactory",
  "sky",
  "ocean",
  "volcano",
  "crystal",
  "space",
  "nightcity",
  "mushroom",
  "pirate",
  "sakura",
  "dino",
  "clockwork",
  "ghost",
  "rainbow",
  "snowvillage",
];

export const BIOMES: Record<BiomeId, BiomeDef> = {
  forest: {
    id: "forest",
    name: "神秘森林",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 37,
    colors: { dirt: 0x7a4f2c, dirtDark: 0x5c3a20, underground: 0x4a2f1e },
    decorations: [
      { key: "bush", minScale: 0.35, maxScale: 0.48 },
      { key: "flower", minScale: 0.25, maxScale: 0.34 },
    ],
  },
  desert: {
    id: "desert",
    name: "金色沙漠",
    floatTile: 4,
    brickTile: 2,
    stripDisplayH: 38,
    colors: { dirt: 0xc08b45, dirtDark: 0x9a6a30, underground: 0x7d5327 },
    decorations: [
      { key: "dp_00", minScale: 0.24, maxScale: 0.3 },
      { key: "dp_02", minScale: 0.22, maxScale: 0.28 },
      { key: "dp_03", minScale: 0.22, maxScale: 0.27 },
      { key: "dp_05", minScale: 0.16, maxScale: 0.22 },
    ],
  },
  snow: {
    id: "snow",
    name: "梦幻雪山",
    floatTile: 12,
    brickTile: 1,
    stripDisplayH: 30,
    colors: { dirt: 0x72829c, dirtDark: 0x4e5c74, underground: 0x3c4a61 },
    decorations: [
      { key: "sp_00", minScale: 0.24, maxScale: 0.3 },
      { key: "sp_02", minScale: 0.22, maxScale: 0.28 },
      { key: "sp_03", minScale: 0.24, maxScale: 0.3 },
    ],
  },

  // ===== 预留新场景 =====
  // 素材未就绪时在选择页锁定；构建出 tiles/props/enemies 后自动解锁。
  // 默认图块顺序按 ASSET_BRIEF.md：3=浮空平台，2=砖块；第一块是地面。
  candy: {
    id: "candy",
    name: "糖果王国",
    env: "candy",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x7a4326, dirtDark: 0x5a2f1a, underground: 0x3b1d10 },
    decorations: [
      { key: "candy_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "candy_props_01", minScale: 0.22, maxScale: 0.28 },
      { key: "candy_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  toyfactory: {
    id: "toyfactory",
    name: "玩具工厂",
    env: "toyfactory",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x2f3b45, dirtDark: 0x212c35, underground: 0x16202a },
    decorations: [
      { key: "toyfactory_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "toyfactory_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "toyfactory_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  sky: {
    id: "sky",
    name: "云端天空",
    env: "sky",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0xdcebf8, dirtDark: 0xc2d8ea, underground: 0xa6c0d8 },
    decorations: [
      { key: "sky_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "sky_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "sky_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  ocean: {
    id: "ocean",
    name: "海底珊瑚",
    env: "water",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x4a8a9a, dirtDark: 0x2f6a7a, underground: 0x1e4a58 },
    decorations: [
      { key: "ocean_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "ocean_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "ocean_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  volcano: {
    id: "volcano",
    name: "火山熔岩",
    env: "volcano",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x2a2022, dirtDark: 0x1d1618, underground: 0x14100f },
    decorations: [
      { key: "volcano_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "volcano_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "volcano_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  crystal: {
    id: "crystal",
    name: "水晶洞窟",
    env: "crystal",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x3a3150, dirtDark: 0x2a2340, underground: 0x1a1526 },
    decorations: [
      { key: "crystal_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "crystal_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "crystal_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  space: {
    id: "space",
    name: "太空站",
    env: "space",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x3a4a6a, dirtDark: 0x26334a, underground: 0x18202f },
    decorations: [
      { key: "space_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "space_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "space_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  nightcity: {
    id: "nightcity",
    name: "夜晚城市",
    env: "nightcity",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x3a3550, dirtDark: 0x26233a, underground: 0x171526 },
    decorations: [
      { key: "nightcity_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "nightcity_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "nightcity_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  mushroom: {
    id: "mushroom",
    name: "蘑菇丛林",
    env: "mushroom",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x4a3628, dirtDark: 0x33241c, underground: 0x201613 },
    decorations: [
      { key: "mushroom_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "mushroom_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "mushroom_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  pirate: {
    id: "pirate",
    name: "海盗船",
    env: "pirate",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x5a3f2a, dirtDark: 0x402c1e, underground: 0x281a12 },
    decorations: [
      { key: "pirate_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "pirate_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "pirate_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  sakura: {
    id: "sakura",
    name: "樱花庭院",
    env: "sakura",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x6a5a52, dirtDark: 0x4a3f3a, underground: 0x2e2622 },
    decorations: [
      { key: "sakura_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "sakura_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "sakura_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  dino: {
    id: "dino",
    name: "恐龙谷",
    env: "dino",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x554829, dirtDark: 0x3c3420, underground: 0x241f13 },
    decorations: [
      { key: "dino_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "dino_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "dino_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  clockwork: {
    id: "clockwork",
    name: "机械齿轮城",
    env: "clockwork",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x8a6a32, dirtDark: 0x6a4a22, underground: 0x4a3216 },
    decorations: [
      { key: "clockwork_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "clockwork_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "clockwork_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  ghost: {
    id: "ghost",
    name: "幽灵城堡",
    env: "ghost",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x4a3a5a, dirtDark: 0x33284a, underground: 0x201832 },
    decorations: [
      { key: "ghost_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "ghost_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "ghost_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  rainbow: {
    id: "rainbow",
    name: "彩虹赛道",
    env: "rainbow",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0xb39ccf, dirtDark: 0x8f78b0, underground: 0x6a558a },
    decorations: [
      { key: "rainbow_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "rainbow_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "rainbow_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
  snowvillage: {
    id: "snowvillage",
    name: "雪人村",
    env: "snowvillage",
    floatTile: 3,
    brickTile: 2,
    stripDisplayH: 36,
    colors: { dirt: 0x9aacbf, dirtDark: 0x76879c, underground: 0x5a6b80 },
    decorations: [
      { key: "snowvillage_props_00", minScale: 0.22, maxScale: 0.3 },
      { key: "snowvillage_props_01", minScale: 0.2, maxScale: 0.28 },
      { key: "snowvillage_props_02", minScale: 0.2, maxScale: 0.26 },
    ],
  },
};

/** 每段地形的边界：关卡长度三等分 */
export function segmentStart(index: number, levelLength = LEVEL_LENGTH): number {
  return (levelLength * index) / 3;
}

export function cardTriggerX(index: number, levelLength = LEVEL_LENGTH): number {
  return (levelLength * (index + 1)) / 3;
}

export function biomeIndexAt(x: number, levelLength = LEVEL_LENGTH): number {
  if (x < cardTriggerX(0, levelLength)) return 0;
  if (x < cardTriggerX(1, levelLength)) return 1;
  return 2;
}

export function biomeAt(x: number, levelLength = LEVEL_LENGTH): BiomeDef {
  return BIOMES[BIOME_ORDER[biomeIndexAt(x, levelLength)]];
}

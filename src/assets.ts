/** 素材清单与加载器。所有帧由 tools/build_assets.py 生成到 public/assets/game/。 */

type Group = { dir: string; prefix: string; count: number };

/** 非地形素材组 */
export const GROUPS: Record<string, Group> = {
  idle: { dir: "player", prefix: "idle", count: 4 },
  run: { dir: "player", prefix: "run", count: 6 },
  air: { dir: "player", prefix: "air", count: 4 },
  slide: { dir: "player", prefix: "slide", count: 1 },
  stumble: { dir: "player", prefix: "stumble", count: 1 },
  fp: { dir: "props", prefix: "fp", count: 8 },
  dp: { dir: "props", prefix: "dp", count: 6 },
  sp: { dir: "props", prefix: "sp", count: 5 },
  goal: { dir: "props", prefix: "goal", count: 5 },
  fx: { dir: "props", prefix: "fx", count: 8 },
  en: { dir: "enemies", prefix: "en", count: 5 },
  it: { dir: "items", prefix: "it", count: 8 },
  spit: { dir: "items", prefix: "spit", count: 6 },
  // 玩具道具三态：0=拾取图标，1=使用态，2=动作态
  toy_turtle: { dir: "toys", prefix: "toy_turtle_px", count: 3 },
  toy_box_dino: { dir: "toys", prefix: "toy_box_dino_px", count: 3 },
  toy_cat_balloon: { dir: "toys", prefix: "toy_cat_balloon_px", count: 3 },
  toy_dino_balloon: { dir: "toys", prefix: "toy_dino_balloon_px", count: 3 },
  toy_bee: { dir: "toys", prefix: "toy_bee_px", count: 3 },
  toy_pig: { dir: "toys", prefix: "toy_pig_px", count: 3 },
};

/**
 * 景观注册表：现有 3 套 + 预留 16 套新场景。
 * 新场景无素材时会在选景页显示“素材制作中”，
 * 构建脚本产出 tiles/props/enemies 后自动解锁。
 */
export const BIOME_TILE_COUNT = {
  forest: 12,
  desert: 12,
  snow: 20,
  candy: 16,
  toyfactory: 16,
  sky: 16,
  ocean: 16,
  volcano: 16,
  crystal: 16,
  space: 16,
  nightcity: 16,
  mushroom: 16,
  pirate: 16,
  sakura: 16,
  dino: 16,
  clockwork: 16,
  ghost: 16,
  rainbow: 16,
  snowvillage: 16,
} as const;
export type BiomeId = keyof typeof BIOME_TILE_COUNT;
export const BIOME_IDS: BiomeId[] = [
  "forest",
  "desert",
  "snow",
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
/** 已经随游戏内置的 3 套，用于 Boot 预加载预览 */
export const CORE_BIOMES: BiomeId[] = ["forest", "desert", "snow"];

export const key = (group: string, i: number) => `${group}_${i}`;
export const frames = (group: string) => GROUPS[group].count;
export const pad2 = (i: number) => String(i).padStart(2, "0");
export const tileKey = (biome: BiomeId, i: number) => `${biome}_tile_${pad2(i)}`;
export const skyKey = (biome: BiomeId) => `bg_sky_${biome}`;
export const midKey = (biome: BiomeId) => `bg_mid_${biome}`;
export const stripKey = (biome: BiomeId) => `ground_strip_${biome}`;

function ensureImage(scene: Phaser.Scene, key: string, path: string) {
  if (!scene.textures.exists(key)) scene.load.image(key, path);
}

/** 所有模式共用的素材：主角、道具、玩具、敌人、UI 图标 */
export function loadShared(scene: Phaser.Scene) {
  for (const [name, g] of Object.entries(GROUPS)) {
    for (let i = 0; i < g.count; i++) {
      scene.load.image(key(name, i), `assets/game/${g.dir}/${g.prefix}_${pad2(i)}.png`);
    }
  }
  scene.load.image("bush", "assets/game/props/fp_02.png");
  scene.load.image("flower", "assets/game/props/fp_07.png");
  scene.load.image("train", "assets/game/props/train_00.png");
  scene.load.image("fx_balloon", "assets/game/player/fx_balloon.png");
  scene.load.image("fx_cheer", "assets/game/player/fx_cheer.png");
}

/** 选景观界面只需要天空和中景预览 */
export function loadBiomePreview(scene: Phaser.Scene, biome: BiomeId) {
  ensureImage(scene, skyKey(biome), `assets/game/biomes/${biome}/bg_sky.png`);
  ensureImage(scene, midKey(biome), `assets/game/biomes/${biome}/bg_mid.png`);
}

/** 真正进入关卡时才加载图块、地面条、该景观专属道具/敌人 */
export function loadBiomeGame(scene: Phaser.Scene, biome: BiomeId) {
  loadBiomePreview(scene, biome);
  ensureImage(scene, stripKey(biome), `assets/game/biomes/${biome}/ground_strip.png`);
  const count = biomeTileCount(scene, biome);
  for (let i = 0; i < count; i++) {
    ensureImage(scene, tileKey(biome, i), `assets/game/biomes/${biome}/tile_${pad2(i)}.png`);
  }
  loadBiomeExtras(scene, biome);
}

/** 新场景的 props/enemies 表：按 manifest 里的数量按需加载 */
export function loadBiomeExtras(scene: Phaser.Scene, biome: BiomeId) {
  const manifest = scene.cache.json.get("asset-manifest") as Record<string, unknown> | undefined;
  const props = Number(manifest?.[`${biome}_props`] ?? 0);
  for (let i = 0; i < props; i++) {
    ensureImage(scene, `${biome}_props_${pad2(i)}`, `assets/game/props/${biome}_props_${pad2(i)}.png`);
  }
  const enemies = Number(manifest?.[`${biome}_enemies`] ?? 0);
  for (let i = 0; i < enemies; i++) {
    ensureImage(scene, `${biome}_enemies_${pad2(i)}`, `assets/game/enemies/${biome}_enemies_${pad2(i)}.png`);
  }
}

export const biomePropKey = (biome: BiomeId, i: number) => `${biome}_props_${pad2(i)}`;
export const biomeEnemyKey = (biome: BiomeId, i: number) => `${biome}_enemies_${pad2(i)}`;

/** 新场景是否已经具备完整素材（tiles + props + enemies） */
export function isBiomeReady(scene: Phaser.Scene, biome: BiomeId): boolean {
  if (CORE_BIOMES.includes(biome)) return true;
  const manifest = scene.cache.json.get("asset-manifest") as Record<string, unknown> | undefined;
  if (!manifest) return false;
  return (
    Number(manifest[`${biome}_tiles`] ?? 0) > 0 &&
    Number(manifest[`${biome}_props`] ?? 0) > 0 &&
    Number(manifest[`${biome}_enemies`] ?? 0) > 0
  );
}

/** 从 build_assets.py 产出的 manifest 读取图块数量 */
export function biomeTileCount(scene: Phaser.Scene, biome: BiomeId): number {
  const manifest = scene.cache.json.get("asset-manifest") as Record<string, unknown> | undefined;
  const n = Number(manifest?.[`${biome}_tiles`]);
  if (Number.isFinite(n) && n > 0) return n;
  return BIOME_TILE_COUNT[biome] ?? 12;
}

/** 兼容旧调用：加载全部共享 + 全部景观素材 */
export function loadAll(scene: Phaser.Scene) {
  loadShared(scene);
  for (const biome of BIOME_IDS) loadBiomeGame(scene, biome);
}

/** 主角动画表：帧序列由素材顺序决定 */
export const ANIMS = {
  idle: { frames: ["idle_0", "idle_1", "idle_2", "idle_3"], rate: 5, repeat: -1 },
  run: { frames: ["run_0", "run_1", "run_2", "run_3", "run_4", "run_5"], rate: 12, repeat: -1 },
  air: { frames: ["air_0", "air_1", "air_2", "air_3"], rate: 8, repeat: 0 },
};

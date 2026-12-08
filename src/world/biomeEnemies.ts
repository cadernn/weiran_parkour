import type { BiomeId } from "../assets";

/**
 * 各景观的地面小怪 / 尖刺换皮。
 * 新场景约定：敌人表第 0 个是地面小怪，第 2 个是尖刺/危险物。
 * 未特别说明时新场景使用 `<id>_enemies_00/02`。
 */
export const SPIKE_TEX: Record<BiomeId, { tex: string; scale: number }> = {
  forest: { tex: "en_3", scale: 0.34 },
  desert: { tex: "dp_0", scale: 0.3 },
  snow: { tex: "snow_tile_06", scale: 0.55 },
  candy: { tex: "candy_enemies_02", scale: 0.34 },
  toyfactory: { tex: "toyfactory_enemies_02", scale: 0.34 },
  sky: { tex: "sky_enemies_02", scale: 0.34 },
  ocean: { tex: "ocean_enemies_02", scale: 0.34 },
  volcano: { tex: "volcano_enemies_02", scale: 0.34 },
  crystal: { tex: "crystal_enemies_02", scale: 0.34 },
  space: { tex: "space_enemies_02", scale: 0.34 },
  nightcity: { tex: "nightcity_enemies_02", scale: 0.34 },
  mushroom: { tex: "mushroom_enemies_02", scale: 0.34 },
  pirate: { tex: "pirate_enemies_02", scale: 0.34 },
  sakura: { tex: "sakura_enemies_02", scale: 0.34 },
  dino: { tex: "dino_enemies_02", scale: 0.34 },
  clockwork: { tex: "clockwork_enemies_02", scale: 0.34 },
  ghost: { tex: "ghost_enemies_02", scale: 0.34 },
  rainbow: { tex: "rainbow_enemies_02", scale: 0.34 },
  snowvillage: { tex: "snowvillage_enemies_02", scale: 0.34 },
};

export const CRITTER_TEX: Record<BiomeId, { tex: string; scale: number; speed: number }> = {
  forest: { tex: "en_4", scale: 0.3, speed: 26 },
  desert: { tex: "dp_5", scale: 0.26, speed: 46 },
  snow: { tex: "sp_0", scale: 0.22, speed: 34 },
  candy: { tex: "candy_enemies_00", scale: 0.3, speed: 30 },
  toyfactory: { tex: "toyfactory_enemies_00", scale: 0.3, speed: 34 },
  sky: { tex: "sky_enemies_00", scale: 0.28, speed: 38 },
  ocean: { tex: "ocean_enemies_00", scale: 0.3, speed: 32 },
  volcano: { tex: "volcano_enemies_00", scale: 0.3, speed: 34 },
  crystal: { tex: "crystal_enemies_00", scale: 0.3, speed: 28 },
  space: { tex: "space_enemies_00", scale: 0.3, speed: 36 },
  nightcity: { tex: "nightcity_enemies_00", scale: 0.3, speed: 40 },
  mushroom: { tex: "mushroom_enemies_00", scale: 0.3, speed: 26 },
  pirate: { tex: "pirate_enemies_00", scale: 0.3, speed: 30 },
  sakura: { tex: "sakura_enemies_00", scale: 0.3, speed: 28 },
  dino: { tex: "dino_enemies_00", scale: 0.3, speed: 36 },
  clockwork: { tex: "clockwork_enemies_00", scale: 0.3, speed: 32 },
  ghost: { tex: "ghost_enemies_00", scale: 0.3, speed: 26 },
  rainbow: { tex: "rainbow_enemies_00", scale: 0.28, speed: 46 },
  snowvillage: { tex: "snowvillage_enemies_00", scale: 0.3, speed: 30 },
};

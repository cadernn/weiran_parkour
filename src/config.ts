/** 全局常量：逻辑分辨率、物理、手感参数，改这里就能调手感。 */

export const GAME_W = 960;
export const GAME_H = 540;

/** 地面基准线（世界坐标 y） */
export const GROUND_Y = 470;

export const PHYS = {
  gravity: 1800,
  moveSpeed: 260,
  jumpVel: -700,
  jumpCutFactor: 0.45,
  maxFall: 1100,
  airJumps: 1,
  coyoteMs: 150,
  bufferMs: 130,
  slideFactor: 1.45,
};

/** 单个地形块的显示尺寸 */
export const TILE_W = 50;
export const TILE_H = 34;

/** 关卡默认长度（像素）；实际每局在 7600~9600 之间随机，见 GameScene */
export const LEVEL_LENGTH = 8400;
/** 竞速对手速度（像素/秒），约玩家正常速度的 77%，留出翻车缓冲 */
export const TRAIN_SPEED = 200;

export const COLORS = {
  dirt: 0x7a4f2c,
  dirtDark: 0x5c3a20,
  grass: 0x5fb63c,
  uiPanel: 0x101a33,
  uiGold: 0xf5c542,
  uiText: "#ffffff",
};
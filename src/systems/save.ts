/**
 * 局外存档：小猪存钱罐 + 模式/景观进度 + 设置。
 * v2 存档会从旧的 v1 存钱罐自动迁移。
 */

export interface Piggy {
  stars: number;
  coins: number;
  plays: number;
  bestRank: number;
}

export interface Progress {
  plays: number;
  bestStars: number;
  bestRank: number;
  /** 奖章位：1=过关 2=全星 4=无伤 */
  medals: number;
}

export interface Settings {
  muted: boolean;
  /** 无障碍：关闭相机闪光/震动等强刺激效果 */
  reducedFx: boolean;
}

export interface SaveData {
  version: 2;
  piggy: Piggy;
  settings: Settings;
  /** 按景观 id 记录，例如 forest / desert / snow */
  scenes: Record<string, Progress>;
  /** 按模式 id 记录，例如 runner / platformer / adventure */
  modes: Record<string, Progress>;
}

const SAVE_KEY = "weiran_parkour_save_v2";
const LEGACY_KEY = "weiran_parkour_piggy_v1";

const EMPTY_PROGRESS: Progress = { plays: 0, bestStars: 0, bestRank: 0, medals: 0 };

function emptySave(): SaveData {
  return {
    version: 2,
    piggy: { stars: 0, coins: 0, plays: 0, bestRank: 0 },
    settings: { muted: false, reducedFx: false },
    scenes: {},
    modes: {},
  };
}

function normalizeProgress(v: Partial<Progress> | undefined): Progress {
  return {
    plays: Math.max(0, Number(v?.plays) || 0),
    bestStars: Math.max(0, Number(v?.bestStars) || 0),
    bestRank: Math.max(0, Math.min(3, Number(v?.bestRank) || 0)),
    medals: Math.max(0, Number(v?.medals) || 0) & 7,
  };
}

function normalizePiggy(v: Partial<Piggy> | undefined): Piggy {
  return {
    stars: Math.max(0, Number(v?.stars) || 0),
    coins: Math.max(0, Number(v?.coins) || 0),
    plays: Math.max(0, Number(v?.plays) || 0),
    bestRank: Math.max(0, Math.min(3, Number(v?.bestRank) || 0)),
  };
}

function migrateLegacy(save: SaveData) {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const old = JSON.parse(raw) as Partial<Piggy>;
    save.piggy = normalizePiggy(old);
    save.modes.runner = {
      plays: save.piggy.plays,
      bestStars: 0,
      bestRank: save.piggy.bestRank,
      medals: 0,
    };
  } catch {
    // 旧存档损坏：忽略
  }
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      const save = emptySave();
      migrateLegacy(save);
      return save;
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const save = emptySave();
    save.piggy = normalizePiggy(parsed.piggy);
    save.settings.muted = Boolean(parsed.settings?.muted);
    save.settings.reducedFx = Boolean(parsed.settings?.reducedFx);
    for (const [k, v] of Object.entries(parsed.scenes ?? {})) save.scenes[k] = normalizeProgress(v);
    for (const [k, v] of Object.entries(parsed.modes ?? {})) save.modes[k] = normalizeProgress(v);
    // 旧版的单关卡进度迁移到新的按关卡 key
    for (const k of Object.keys(save.scenes)) {
      if (/^platformer-(forest|desert|snow)$/.test(k) && !save.scenes[`${k}-p1`]) {
        save.scenes[`${k}-p1`] = { ...save.scenes[k] };
      }
      if (/^kirby-(forest|desert|snow)$/.test(k) && !save.scenes[`${k}-k1`]) {
        save.scenes[`${k}-k1`] = { ...save.scenes[k] };
      }
    }
    return save;
  } catch {
    return emptySave();
  }
}

function writeSave(save: SaveData): SaveData {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 隐私模式 / 存储已满：不阻塞游戏
  }
  return save;
}

export function patchSave(mutate: (save: SaveData) => void): SaveData {
  const save = loadSave();
  mutate(save);
  return writeSave(save);
}

export function setMuted(muted: boolean): SaveData {
  return patchSave((save) => {
    save.settings.muted = muted;
  });
}

export interface RunResult {
  mode: string;
  scene: string;
  stars: number;
  coins: number;
  rank: number;
  /** 1=过关 2=全星 4=无伤 */
  medals?: number;
}

/** 记录一局结果：存钱罐、模式进度、景观进度一起更新 */
export function recordRun(result: RunResult): SaveData {
  return patchSave((save) => {
    save.piggy.stars += Math.max(0, result.stars);
    save.piggy.coins += Math.max(0, result.coins);
    save.piggy.plays += 1;
    save.piggy.bestRank = Math.max(save.piggy.bestRank, result.rank);
    const earnedMedals = Math.max(0, result.medals ?? 0) & 7;

    const mode = save.modes[result.mode] ?? { ...EMPTY_PROGRESS };
    mode.plays += 1;
    mode.bestRank = Math.max(mode.bestRank, result.rank);
    mode.medals |= earnedMedals;
    save.modes[result.mode] = mode;

    const scene = save.scenes[result.scene] ?? { ...EMPTY_PROGRESS };
    scene.plays += 1;
    scene.bestRank = Math.max(scene.bestRank, result.rank);
    scene.bestStars = Math.max(scene.bestStars, result.stars);
    scene.medals |= earnedMedals;
    save.scenes[result.scene] = scene;
  });
}

/** 清空存档（设置页使用） */
export function clearSave(): SaveData {
  return writeSave(emptySave());
}

/** 兼容旧调用 */
export function loadPiggy(): Piggy {
  return loadSave().piggy;
}

/** 兼容旧调用 */
export function saveRun(stars: number, coins: number, rank: number): Piggy {
  return recordRun({ mode: "runner", scene: "forest", stars, coins, rank }).piggy;
}

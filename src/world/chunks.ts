/**
 * Chunk（地形片段）库。
 * 每个片段都是纯数据：入口与出口都在地面基准线上，内部变化在片内完成，
 * 保证任意两片拼接后都能跳得过去（不会出现死局）。
 *
 * 拼接规则在 buildChunk 里：按当前进度给不同类型加权抽签，
 * 并禁止同类连续出现两次，所以每一局的地形顺序都不一样。
 */
import { GROUND_Y } from "../config";
import { TOY_IDS, type ToyId } from "../systems/toys";

export type SolidKind = "ground" | "float" | "brick";

export interface Solid {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: SolidKind;
}

export type PickupKind =
  | "star"
  | "coin"
  | "apple"
  | "key"
  | "ice"
  | "magnet"
  | "whistle"
  | "missile"
  | "firework"
  | "toy";

export interface Pickup {
  x: number;
  y: number;
  kind: PickupKind;
  /** kind === "toy" 时指定是哪件玩具 */
  toy?: ToyId;
}

export type EnemyKind = "beetle" | "pigeon" | "log" | "crate" | "spike" | "critter";

export interface EnemySpawn {
  x: number;
  y: number;
  kind: EnemyKind;
  range?: number;
}

export interface ChunkData {
  width: number;
  solids: Solid[];
  pickups: Pickup[];
  enemies: EnemySpawn[];
}

export type ChunkKind = "flat" | "gap" | "stairs" | "sky" | "bumpy" | "reward";

/** 星星弧线：跳跃轨迹上的奖励 */
export function starArc(x: number, y: number, w: number, count = 5): Pickup[] {
  const out: Pickup[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    out.push({ x: x + t * w, y: y - Math.sin(t * Math.PI) * 110, kind: "star" });
  }
  return out;
}

function coinLine(x: number, y: number, count: number, gap = 46): Pickup[] {
  return Array.from({ length: count }, (_, i) => ({ x: x + i * gap, y, kind: "coin" as PickupKind }));
}

function floatPlat(x: number, y: number, w: number): Solid {
  return { x, y, w, h: 34, kind: "float" };
}

/** 随机撒 0~2 个特殊道具，另有概率撒一件玩具 */
function specials(rng: Phaser.Math.RandomDataGenerator, x: number): Pickup[] {
  const pool: PickupKind[] = ["ice", "magnet", "whistle", "missile", "firework"];
  const out: Pickup[] = [];
  const n = rng.between(0, 2);
  for (let i = 0; i < n; i++) {
    out.push({ x: x + i * 70, y: GROUND_Y - rng.between(90, 190), kind: rng.pick(pool) });
  }
  // 玩具比普通道具稀有：约 1/4 的片段带一件
  if (rng.frac() > 0.72) {
    out.push({
      x: x + rng.between(120, 200),
      y: GROUND_Y - rng.between(130, 210),
      kind: "toy",
      toy: rng.pick(TOY_IDS),
    });
  }
  return out;
}

/** 一摞木箱：平时是障碍，纸板恐龙/小乌龟可以撞碎 */
function crateStack(x: number, count: number): EnemySpawn[] {
  const out: EnemySpawn[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ x: x + i * 30, y: GROUND_Y - 20, kind: "crate" });
    if (i === 0) out.push({ x: x, y: GROUND_Y - 52, kind: "crate" });
  }
  return out;
}

/** 1. 平地：三种变体（纯跑 / 金币线 / 浮台），奖励组合也随机 */
function tplFlat(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const w = rng.between(760, 1040);
  const solids: Solid[] = [{ x: 0, y: GROUND_Y, w, h: 200, kind: "ground" }];
  const pickups: Pickup[] = [];
  const enemies: EnemySpawn[] = [];
  const v = rng.between(0, 2);

  if (v === 0) pickups.push(...starArc(200, GROUND_Y - 90, 300, 5));
  else if (v === 1) pickups.push(...coinLine(240, GROUND_Y - 70, 5));
  else {
    solids.push(floatPlat(rng.between(300, 420), GROUND_Y - rng.between(110, 160), rng.between(120, 170)));
    pickups.push(...starArc(340, GROUND_Y - 240, 200, 3));
  }

  pickups.push(...specials(rng, w - 280));

  if (rng.frac() > 0.3) {
    enemies.push({
      x: rng.between(420, 640),
      y: GROUND_Y - 40,
      kind: rng.frac() > 0.85 ? "pigeon" : "beetle",
      range: rng.between(120, 200),
    });
  }
  // 景观小怪：森林蜗牛 / 沙漠蜥蜴 / 雪山小雪人
  if (rng.frac() > 0.4) {
    enemies.push({
      x: rng.between(340, Math.max(360, w - 320)),
      y: GROUND_Y - 30,
      kind: "critter",
      range: rng.between(100, 170),
    });
  }
  if (rng.frac() > 0.65) pickups.push({ x: w - 150, y: GROUND_Y - 120, kind: "apple" });
  // 偶尔来一摞木箱，给纸板恐龙一个用武之地
  if (rng.frac() > 0.62) {
    enemies.push(...crateStack(rng.between(540, Math.max(560, w - 300)), rng.between(1, 3)));
  }
  // 地面尖刺 / 仙人掌 / 荆棘：气球坐骑可以直接飞过去
  if (rng.frac() > 0.68) {
    enemies.push({ x: rng.between(380, Math.max(400, w - 300)), y: GROUND_Y - 20, kind: "spike" });
  }
  return { width: w, solids, pickups, enemies };
}

/** 2. 断崖：随机 1~2 道缺口，可能带一块救命浮台 */
function tplGap(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const gap1X = rng.between(300, 380);
  const gap1W = rng.between(120, 155);
  const twoGaps = rng.frac() > 0.55;
  const gap2W = rng.between(110, 145);
  const w = gap1X + gap1W + (twoGaps ? 260 + gap2W : 0) + rng.between(300, 380);

  const solids: Solid[] = [];
  solids.push({ x: 0, y: GROUND_Y, w: gap1X, h: 200, kind: "ground" });
  let cur = gap1X + gap1W;
  if (twoGaps) {
    solids.push({ x: cur, y: GROUND_Y, w: 260, h: 200, kind: "ground" });
    cur += 260;
    solids.push({ x: cur + gap2W, y: GROUND_Y, w: w - cur - gap2W, h: 200, kind: "ground" });
  } else {
    solids.push({ x: cur, y: GROUND_Y, w: w - cur, h: 200, kind: "ground" });
  }

  if (rng.frac() > 0.45) solids.push(floatPlat(gap1X + 24, GROUND_Y - 70, 110));

  const pickups: Pickup[] = [
    ...starArc(gap1X - 40, GROUND_Y - 80, gap1W + 90, 5),
    ...specials(rng, gap1X + gap1W + 90),
  ];
  if (twoGaps) pickups.push(...starArc(gap1X + gap1W + 240, GROUND_Y - 80, gap2W + 80, 4));

  const enemies: EnemySpawn[] = [];
  if (rng.frac() > 0.45) {
    enemies.push({ x: w - 240, y: GROUND_Y - 40, kind: "beetle", range: rng.between(110, 170) });
  }
  if (rng.frac() > 0.6) {
    enemies.push({ x: w - 150, y: GROUND_Y - 20, kind: "spike" });
  }
  if (rng.frac() > 0.5) {
    enemies.push({ x: Math.max(gap1X + gap1W + 120, w - 360), y: GROUND_Y - 30, kind: "critter", range: 120 });
  }
  return { width: w, solids, pickups, enemies };
}

/** 3. 台阶：三级砖块，阶高随机，可上可下 */
function tplStairs(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const w = rng.between(940, 1060);
  const step = rng.between(58, 78);
  const base = rng.between(340, 400);
  const solids: Solid[] = [
    { x: 0, y: GROUND_Y, w, h: 200, kind: "ground" },
    { x: base, y: GROUND_Y - step, w: 150, h: step, kind: "brick" },
    { x: base + 150, y: GROUND_Y - step * 2, w: 150, h: step * 2, kind: "brick" },
  ];
  const up = rng.frac() > 0.5;
  if (up) {
    solids.push({ x: base + 300, y: GROUND_Y - step * 3, w: 140, h: step * 3, kind: "brick" });
    solids.push(floatPlat(Math.max(160, base - 90), GROUND_Y - step * 3 - 40, 140));
  } else {
    solids.push(floatPlat(base + 330, GROUND_Y - step * 3, 150));
  }

  const pickups: Pickup[] = [
    ...coinLine(base + 20, GROUND_Y - step - 50, 3, 44),
    ...coinLine(base + 170, GROUND_Y - step * 2 - 50, 3, 44),
    { x: base + 360, y: GROUND_Y - step * 3 - 60, kind: "star" },
    ...specials(rng, w - 240),
  ];
  return { width: w, solids, pickups, enemies: [] };
}

/** 4. 浮岛：2~4 块高低错落的浮台，逼二段跳 */
function tplSky(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const w = rng.between(980, 1120);
  const solids: Solid[] = [{ x: 0, y: GROUND_Y, w, h: 200, kind: "ground" }];
  const pickups: Pickup[] = [];
  const count = rng.between(2, 4);
  const heights = [120, 150, 190, 210];
  let x = rng.between(180, 240);
  for (let i = 0; i < count && x < w - 240; i++) {
    const pw = rng.between(130, 170);
    const y = GROUND_Y - heights[(i + rng.between(0, 1)) % heights.length];
    solids.push(floatPlat(x, y, pw));
    pickups.push(...starArc(x, y - 50, pw, 3));
    x += pw + rng.between(90, 150);
  }
  const enemies: EnemySpawn[] = [];
  if (rng.frac() > 0.4) {
    enemies.push({ x: rng.between(480, 720), y: GROUND_Y - 190, kind: "pigeon", range: rng.between(140, 200) });
  }
  if (rng.frac() > 0.5) {
    enemies.push({ x: rng.between(300, 760), y: GROUND_Y - 30, kind: "critter", range: 130 });
  }
  pickups.push(...specials(rng, w - 280));
  return { width: w, solids, pickups, enemies };
}

/** 5. 连坎：2~4 个随机砖坎配滚木，考验节奏 */
function tplBumpy(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const w = rng.between(940, 1080);
  const solids: Solid[] = [{ x: 0, y: GROUND_Y, w, h: 200, kind: "ground" }];
  const pickups: Pickup[] = [];
  const enemies: EnemySpawn[] = [];
  const count = rng.between(2, 4);
  const h = rng.between(50, 68);
  let x = rng.between(240, 300);
  for (let i = 0; i < count && x < w - 220; i++) {
    const bw = rng.between(80, 100);
    solids.push({ x, y: GROUND_Y - h, w: bw, h, kind: "brick" });
    pickups.push(...coinLine(x + 10, GROUND_Y - h - 50, 2, 40));
    x += bw + rng.between(140, 200);
  }
  if (rng.frac() > 0.4) enemies.push({ x: Math.max(320, x - 130), y: GROUND_Y - 46, kind: "log" });
  if (rng.frac() > 0.45) {
    enemies.push({ x: rng.between(300, Math.max(320, x - 60)), y: GROUND_Y - 30, kind: "critter", range: 120 });
  }
  pickups.push(...specials(rng, w - 260));
  return { width: w, solids, pickups, enemies };
}

/** 6. 奖励区：纯收集，跑完险段喘口气 */
function tplReward(rng: Phaser.Math.RandomDataGenerator): ChunkData {
  const w = rng.between(760, 900);
  const solids: Solid[] = [{ x: 0, y: GROUND_Y, w, h: 200, kind: "ground" }];
  const rows = rng.between(1, 3);
  const pickups: Pickup[] = [];
  for (let r = 0; r < rows; r++) {
    pickups.push(...coinLine(150, GROUND_Y - 60 - r * 66, rng.between(5, 8), 52));
  }
  pickups.push({ x: w - 220, y: GROUND_Y - 90, kind: rng.frac() > 0.5 ? "key" : "apple" });
  const enemies: EnemySpawn[] = [];
  if (rng.frac() > 0.5) enemies.push(...crateStack(w - 380, 2));
  if (rng.frac() > 0.45) {
    enemies.push({ x: rng.between(270, 400), y: GROUND_Y - 30, kind: "critter", range: 110 });
  }
  return { width: w, solids, pickups, enemies };
}

interface Tpl {
  kind: ChunkKind;
  build: (rng: Phaser.Math.RandomDataGenerator) => ChunkData;
}

const TEMPLATES: Tpl[] = [
  { kind: "flat", build: tplFlat },
  { kind: "gap", build: tplGap },
  { kind: "stairs", build: tplStairs },
  { kind: "sky", build: tplSky },
  { kind: "bumpy", build: tplBumpy },
  { kind: "reward", build: tplReward },
];

/** 进度 p（0→1）时各类型的相对权重，越往后越难 */
function weightOf(kind: ChunkKind, p: number): number {
  switch (kind) {
    case "flat":
      return 2.6 - 1.4 * p;
    case "reward":
      return 0.9 - 0.5 * p;
    case "gap":
      return 1.6 + 1.6 * p;
    case "stairs":
      return 1.3 + 0.9 * p;
    case "sky":
      return 0.9 + 1.3 * p;
    case "bumpy":
      return 1.1 + 1.3 * p;
  }
}

/**
 * 抽一个片段：按进度加权、不重复上一个类型，前两片强制平地热身。
 * segmentLen 用于估算当前进度，关卡长度不同时难度曲线也不会跑偏。
 */
export function buildChunk(
  index: number,
  rng: Phaser.Math.RandomDataGenerator,
  prevKind: ChunkKind | null,
  segmentLen = 8400,
): { chunk: ChunkData; kind: ChunkKind } {
  // 开局第一片固定平地热身（无怪），并保证早期就能捡到一件玩具
  if (index < 1) {
    const chunk = tplFlat(rng);
    chunk.enemies = [];
    // 第一件玩具放在跑动高度，玩家不用刻意找也能撞见
    chunk.pickups.push({ x: 520, y: GROUND_Y - 70, kind: "toy", toy: rng.pick(TOY_IDS) });
    return { chunk, kind: "flat" };
  }

  const p = Phaser.Math.Clamp((index * 900) / segmentLen, 0, 1);
  // 前两片不上高空浮台 / 连坎，避免一开局就劝退
  const pool = TEMPLATES.filter((t) => t.kind !== prevKind && !(index < 2 && (t.kind === "sky" || t.kind === "bumpy")));
  const total = pool.reduce((s, t) => s + weightOf(t.kind, p), 0);
  let r = rng.frac() * total;
  let picked = pool[pool.length - 1];
  for (const t of pool) {
    r -= weightOf(t.kind, p);
    if (r <= 0) {
      picked = t;
      break;
    }
  }

  return { chunk: picked.build(rng), kind: picked.kind };
}

/** 终点区：平地 + 拱门位置 */
export function buildGoalChunk(): ChunkData {
  return {
    width: 900,
    solids: [{ x: 0, y: GROUND_Y, w: 900, h: 200, kind: "ground" }],
    pickups: coinLine(120, GROUND_Y - 80, 6, 60),
    enemies: [],
  };
}
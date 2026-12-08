import Phaser from "phaser";
import { GAME_H, GAME_W, GROUND_Y, LEVEL_LENGTH, TRAIN_SPEED } from "../config";
import { loadBiomeGame, midKey, skyKey, stripKey, tileKey, type BiomeId } from "../assets";
import { Player, InputState } from "../entities/Player";
import { Hud } from "../ui/Hud";
import { buildChunk, buildGoalChunk, ChunkData, ChunkKind, EnemySpawn, Pickup, PickupKind, Solid } from "../world/chunks";
import { BIOME_ORDER, BIOMES, BiomeDef, cardTriggerX, resolveBiomeEnv } from "../world/biomes";
import { CRITTER_TEX, SPIKE_TEX } from "../world/biomeEnemies";
import { BiomeEnvironment } from "../world/biomeEnvironment";
import { BuildState, CardDef, cardById, rollCards } from "../systems/cards";
import { TOYS, toyTex, type ToyId } from "../systems/toys";
import { CardPicker } from "../ui/CardPicker";
import { PauseMenu } from "../ui/PauseMenu";
import { installReducedFx } from "../systems/accessibility";
import { sound } from "../audio/sound";
import { recordRun } from "../systems/save";
import {
  confettiBurst,
  createAtmosphere,
  dustBurst,
  flyToHud,
  hitstop,
  popNumber,
  ringWave,
  sparkBurst,
  spawnAfterimage,
  type AtmosphereHandle,
} from "../systems/juice";
import { drawGlassPanel, makeModernButton, UI_FONT, UI_PALETTE, uiText } from "../ui/theme";

const FONT = UI_FONT;

/** 预渲染地表条纹理的全局序号，保证每张 key 唯一 */
let GROUND_TEX_SEQ = 0;

const PICKUP_TEX: Record<PickupKind, { tex: string; scale: number }> = {
  star: { tex: "it_0", scale: 0.18 },
  coin: { tex: "it_1", scale: 0.15 },
  apple: { tex: "it_2", scale: 0.2 },
  key: { tex: "it_3", scale: 0.18 },
  ice: { tex: "spit_1", scale: 0.2 },
  magnet: { tex: "spit_2", scale: 0.2 },
  whistle: { tex: "spit_3", scale: 0.2 },
  missile: { tex: "spit_4", scale: 0.2 },
  firework: { tex: "spit_5", scale: 0.2 },
  toy: { tex: "toy_turtle_0", scale: 0.5 },
};

const ENEMY_TEX = {
  beetle: "en_0",
  pigeon: "en_1",
  log: "en_2",
  crate: "fp_6",
  spike: "en_3",
  critter: "en_4",
} as const;

/** 地面尖刺按 biome 换皮：森林荆棘 / 沙漠仙人掌 / 雪山冰刺 */
const FOLLOWER_TEX = ["en_4", "en_3", "en_0", "en_1"];

/** 视差背景用两张普通 Image 左右拼接，避免 Canvas 下 TileSprite 的高昂绘制开销 */
type BgPair = {
  sky: Phaser.GameObjects.Image[];
  mid: Phaser.GameObjects.Image[];
  skyW: number;
  midW: number;
};

export class GameScene extends Phaser.Scene {
  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private pickups!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bullets!: Phaser.Physics.Arcade.Group;

  /** 本局选择的单一景观 */
  private biomeId: BiomeId = "forest";
  private biome!: BiomeDef;
  private bg!: BgPair;
  private hud!: Hud;

  private stars = 0;
  private coins = 0;
  private startedAt = 0;
  private goalX = LEVEL_LENGTH + 420;
  /** 每局独立的随机源；?seed=xxx 可复现同一张地图 */
  private rng!: Phaser.Math.RandomDataGenerator;
  private levelLength = LEVEL_LENGTH;
  private prevKind: ChunkKind | null = null;
  /** 本局已生成的地形顺序，调试 / 验证用 */
  private levelPlan: { kind: ChunkKind; width: number }[] = [];
  private goalBuilt = false;
  private nextChunkX = 0;
  private chunkIndex = 0;
  private lastSafe = new Phaser.Math.Vector2(140, GROUND_Y);
  private goalHint?: Phaser.GameObjects.Text;
  private rescueLock = false;
  private won = false;
  private biomeEnv?: BiomeEnvironment;
  private atmosphere?: AtmosphereHandle;
  private paused = false;
  private pauseMenu?: PauseMenu;
  private pauseBtn?: Phaser.GameObjects.Container;
  private autoPause?: () => void;
  private visibilityPause?: () => void;
  /** 结算界面“换景观”按钮的可点击区域（屏幕坐标） */
  private selectZone?: Phaser.Geom.Rectangle;

  /** 2026 现代连击 & FEVER 彩虹狂热系统 */
  private combo = 0;
  private comboUntil = 0;
  private feverEnergy = 0;
  private feverUntil = 0;
  private ghostAt = 0;
  private camZoom = 1;

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  /** 记录是哪根手指按在跳跃 / 滑铲区，支持双指同时操作 */
  private jumpPointerId = -1;
  private slidePointerId = -1;
  /** 左半屏轻点也会给一小段滑铲，避免“点了没反应” */
  private slideTapUntil = 0;
  /** 选卡后短暂屏蔽触摸，避免点卡的那一下又被当成跳跃/滑铲 */
  private pointerLockUntil = 0;
  private prevJumpDown = false;
  private missileCd = 0;

  /** 肉鸽构筑 */
  private build: BuildState = { cards: [] };
  private picker?: CardPicker;
  private choosing = false;
  private nextCardIndex = 0;
  private coinsForCompanion = 0;
  private coinsForMissile = 0;

  private followers: Phaser.GameObjects.Image[] = [];

  /** 玩具坐骑的护盾光环 / 当前生效的玩具 */
  private toyShield?: Phaser.GameObjects.Arc;
  private lastToy: ToyId | null = null;
  /** 小猪弹簧：只在空中显示的软垫 */
  private pigPad?: Phaser.GameObjects.Image;
  /** 纸箱暴龙自动喷火 / 气球恐龙自动投弹的冷却 */
  private dinoFireAt = 0;
  private dinoBombAt = 0;
  /** 长关卡回收远处动态对象的计时 */
  private cullAt = 0;

  /** 小火车实体（场外追逐的竞速对手） */
  private train!: Phaser.GameObjects.Image;
  private trainOvertaken = false;
  private trainWarnAt = 0;
  private smokeAt = 0;

  /** 调试用：?auto=1 时自动向右跑，用来验证关卡可通 */
  private auto = false;
  private autoAirUsed = false;
  private autoHoldUntil = 0;
  private solidRects: Phaser.Geom.Rectangle[] = [];

  constructor() {
    super("Game");
  }

  /** 由 SelectScene 传入本局景观；?biome= 可手动指定 */
  init(data?: { biome?: BiomeId }) {
    const q = new URLSearchParams(location.search);
    const fromQuery = q.get("biome");
    const isBiome = (v: string | null | undefined): v is BiomeId =>
      !!v && (BIOME_ORDER as string[]).includes(v);
    const chosen = data?.biome ?? (isBiome(fromQuery) ? fromQuery : undefined) ?? this.biomeId;
    this.biomeId = isBiome(chosen) ? chosen : "forest";
  }

  preload() {
    // 图块和地面条按景观懒加载；天空/中景已经在 Boot 里准备好
    const id = this.biomeId;
    const missing = !this.textures.exists(stripKey(id)) || !this.textures.exists(tileKey(id, 0));
    if (!missing) return;

    const label = this.add
      .text(GAME_W / 2, GAME_H / 2 - 24, "加载景观…", {
        fontFamily: FONT,
        fontSize: "20px",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    const bar = this.add.graphics();
    this.load.on("progress", (v: number) => {
      bar.clear();
      bar.fillStyle(0xf5c542, 1).fillRoundedRect(GAME_W / 2 - 140, GAME_H / 2 + 8, 280 * v, 12, 6);
      bar.lineStyle(2, 0xffffff, 0.5).strokeRoundedRect(GAME_W / 2 - 140, GAME_H / 2 + 8, 280, 12, 6);
    });
    this.load.once("complete", () => {
      label.destroy();
      bar.destroy();
    });
    loadBiomeGame(this, id);
  }

  create() {
    installReducedFx(this);
    // 清掉上一局预渲染的地表条纹理
    this.textures
      .getTextureKeys()
      .filter((k) => k.startsWith("__gt_"))
      .forEach((k) => this.textures.remove(k));

    this.paused = false;
    this.pauseMenu = undefined;
    this.pauseBtn = undefined;
    this.stars = 0;
    this.coins = 0;
    this.won = false;
    this.selectZone = undefined;
    this.goalBuilt = false;
    this.nextChunkX = 0;
    this.chunkIndex = 0;
    this.startedAt = this.time.now;
    this.missileCd = 0;
    this.solidRects = [];
    this.autoAirUsed = false;
    this.build = { cards: [] };
    this.picker = undefined;
    this.choosing = false;
    this.nextCardIndex = 0;
    this.coinsForCompanion = 0;
    this.coinsForMissile = 0;
    this.followers = [];
    this.toyShield = undefined;
    this.lastToy = null;
    this.pigPad = undefined;
    this.dinoFireAt = 0;
    this.dinoBombAt = 0;
    this.cullAt = 0;
    this.biome = BIOMES[this.biomeId];
    this.trainOvertaken = false;
    this.trainWarnAt = 0;
    this.smokeAt = 0;
    this.jumpPointerId = -1;
    this.slidePointerId = -1;
    this.slideTapUntil = 0;
    this.pointerLockUntil = 0;
    this.prevJumpDown = false;
    this.rescueLock = false;
    this.combo = 0;
    this.comboUntil = 0;
    this.feverEnergy = 0;
    this.feverUntil = 0;
    this.ghostAt = 0;
    this.camZoom = 1;
    sound.setFever(false);
    this.cameras.main.setZoom(1);

    const q = new URLSearchParams(location.search);
    this.auto = q.has("auto");

    // 每局随机：地图长度 + 地形顺序 + 卡牌都由这个种子决定
    const seedParam = q.get("seed");
    const seed = seedParam ?? `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    this.rng = new Phaser.Math.RandomDataGenerator([seed]);
    // 长关卡：约 62~77 秒纯跑动，加两次选卡后接近 1.5 分钟
    this.levelLength = this.rng.between(16000, 20000);
    this.goalX = this.levelLength + 420;
    this.prevKind = null;
    this.levelPlan = [];
    console.info(`[level] seed=${seed} length=${this.levelLength}`);
    (window as any).__levelSeed = seed;
    (window as any).__levelPlan = this.levelPlan;

    this.physics.world.setBounds(0, -400, this.levelLength + 2400, GAME_H + 800);
    this.cameras.main.setBounds(0, 0, this.levelLength + 1600, GAME_H);
    this.cameras.main.setBackgroundColor("#8fd0f0");

    // ---- 本局景观的高清自适应视差背景 ----
    const skyTex = this.textures.get(skyKey(this.biomeId)).getSourceImage() as HTMLImageElement;
    const skyScale = Math.max(GAME_H / skyTex.height, (GAME_W * 1.4) / skyTex.width);
    const skyW = skyTex.width * skyScale;
    const sky = [0, 1].map((k) =>
      this.add
        .image(skyW * k, 0, skyKey(this.biomeId))
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(0)
        .setScale(skyScale),
    );
    const midTex = this.textures.get(midKey(this.biomeId)).getSourceImage() as HTMLImageElement;
    const midScale = 176 / Math.max(1, midTex.height);
    const midW = midTex.width * midScale;
    const mid = [0, 1].map((k) =>
      this.add
        .image(midW * k, GROUND_Y + 12, midKey(this.biomeId))
        .setOrigin(0, 1)
        .setScrollFactor(0)
        .setDepth(1)
        .setScale(midScale),
    );
    this.bg = { sky, mid, skyW, midW };
    this.atmosphere = createAtmosphere(this, this.biomeId);

    // ---- 组 ----
    this.solids = this.physics.add.staticGroup();
    this.pickups = this.physics.add.group({ allowGravity: false, immovable: true });
    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group({ allowGravity: false });

    // ---- 主角 ----
    this.player = new Player(this, 160, GROUND_Y);
    this.setupBiomeEnv();
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.enemies, this.solids);

    this.physics.add.overlap(this.player, this.pickups, (_p, obj) => {
      this.collect(obj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.enemies, (_p, obj) => {
      this.touchEnemy(obj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.bullets, this.enemies, (b, e) => {
      this.hitByMissile(b as Phaser.Physics.Arcade.Image, e as Phaser.Physics.Arcade.Image);
    });

    // ---- 小火车（场外的竞速对手，从身后追来；贴图水平翻转让车头朝右） ----
    this.train = this.add
      .image(this.player.x - 640, GROUND_Y + 4, "train")
      .setOrigin(1, 1)
      .setScale(0.42)
      .setFlipX(true)
      .setDepth(11);

    // 让主角偏左站位，前方多留出约 1.5 屏的预判距离
    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.setDeadzone(120, 200);
    this.cameras.main.setFollowOffset(-190, 0);

    // ---- 输入 ----
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys("W,A,S,D,SPACE,R,UP,DOWN,M,B,ESC,P") as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on("pointerdown", this.onPointerDown);
    this.input.on("pointerup", this.onPointerUp);
    kb.on("keydown-M", this.onMuteKey);

    // ---- 事件 ----
    this.events.on("player:jump", this.onJumpFx, this);
    this.events.on("player:doublejump", this.onDoubleJumpFx, this);
    this.events.on("player:land", this.onLandFx, this);
    this.events.on("player:step", this.onStepFx, this);
    this.events.on("player:dash", this.onDash, this);
    this.events.on("player:pigBounce", this.onPigBounce, this);
    this.events.on("player:stomp", this.onStomp, this);
    this.events.once("shutdown", this.onShutdown, this);

    // ---- HUD ----
    this.hud = new Hud(this);
    this.updateBackground();

    // ---- 首屏 ----
    this.buildNext();
    this.buildNext();
    this.setupPause();
    (window as any).__scene = this;
    this.showTip("空格 / 点右侧 跳跃（可踩怪） · 按住 ↓ / 左侧 滑铲 · 连收攒满触发 FEVER 彩虹冲刺！");

    this.time.delayedCall(3400, () => this.tipText?.destroy());
  }

  private onPointerDown = (p: Phaser.Input.Pointer) => {
    sound.unlock();
    if (this.paused || this.choosing || this.time.now < this.pointerLockUntil) return;
    if (this.won) {
      if (this.selectZone?.contains(p.x, p.y)) this.scene.start("Select");
      else this.scene.restart({ biome: this.biomeId });
      return;
    }
    // 每根手指只占一个操作区：右半屏跳跃、左半屏滑铲，互不抢占
    if (p.x > GAME_W / 2) {
      if (this.jumpPointerId < 0) this.jumpPointerId = p.id;
    } else if (this.slidePointerId < 0) {
      this.slidePointerId = p.id;
      // 轻点也至少滑 200ms，手感更像“按了就有反应”
      this.slideTapUntil = this.time.now + 200;
    }
  };

  private onPointerUp = (p: Phaser.Input.Pointer) => {
    if (p.id === this.jumpPointerId) this.jumpPointerId = -1;
    if (p.id === this.slidePointerId) this.slidePointerId = -1;
  };

  private setupBiomeEnv() {
    const q = new URLSearchParams(location.search);
    const env = resolveBiomeEnv(this.biome.env, q.get("env"));
    this.biomeEnv = new BiomeEnvironment(this, env, this.player, () => {
      if (this.player.stumble()) {
        sound.sfx("hit");
        this.cameras.main.shake(140, 0.006);
      }
    });
  }

  private setupPause() {
    this.pauseMenu = new PauseMenu(this, {
      help: "空格/↑/W 跳（空中再按一次二段跳）\n↓/S 滑铲 · M 静音\nR 重开本关",
      exitLabel: "换景观",
      onResume: () => this.setPaused(false),
      onRestart: () => {
        this.setPaused(false);
        this.scene.restart({ biome: this.biomeId });
      },
      onExit: () => {
        this.setPaused(false);
        this.scene.start("Select");
      },
    });

    const btn = this.add.container(GAME_W - 28, 30).setScrollFactor(0).setDepth(1300);
    const bg = this.add
      .circle(0, 0, 18, 0x0d1734, 0.82)
      .setStrokeStyle(1.5, 0xffffff, 0.3)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    const label = uiText(this, 0, -1, "II", { fontSize: "13px", color: "#ffe77a", fontStyle: "bold" }).setOrigin(0.5);
    bg.on("pointerover", () => bg.setStrokeStyle(1.8, 0xffd86b, 0.95));
    bg.on("pointerout", () => bg.setStrokeStyle(1.5, 0xffffff, 0.3));
    bg.on("pointerdown", () => this.togglePause());
    btn.add([bg, label]);
    this.pauseBtn = btn;

    this.autoPause = () => {
      if (!this.won && !this.choosing && !this.paused) this.setPaused(true);
    };
    this.visibilityPause = () => {
      if (document.hidden) this.autoPause?.();
    };
    window.addEventListener("blur", this.autoPause);
    document.addEventListener("visibilitychange", this.visibilityPause);
  }

  private togglePause() {
    if (this.won || this.choosing) return;
    this.setPaused(!this.paused);
  }

  private setPaused(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    if (on) {
      this.jumpPointerId = -1;
      this.slidePointerId = -1;
      this.physics.pause();
      this.time.paused = true;
      this.tweens.pauseAll();
      this.anims.pauseAll();
      this.pauseMenu?.show();
      sound.sfx("select");
    } else {
      this.physics.resume();
      this.time.paused = false;
      this.tweens.resumeAll();
      this.anims.resumeAll();
      this.pauseMenu?.hide();
    }
  }

  private onMuteKey = () => {
    sound.unlock();
    const muted = sound.toggleMute();
    this.popText(this.player.x, this.player.y - 120, muted ? "静音" : "声音开", "#cfe0ff");
  };

  private onJumpFx = (x: number, y: number) => {
    sound.sfx("jump");
    dustBurst(this, x, y, { count: 5, color: 0xf4f0e4, spreadX: 28, rise: 14, scale: 0.3 });
  };
  private onDoubleJumpFx = (x: number, y: number) => {
    sound.sfx("doubleJump");
    ringWave(this, x, y - 8, { color: 0x8ef5ff, startScale: 0.16, endScale: 0.72, scaleYRatio: 0.42, duration: 260 });
    sparkBurst(this, x, y - 10, { count: 6, colors: [0xffffff, 0x7fd8ff, 0xffe77a], speed: 46, scale: 0.3 });
  };
  private onLandFx = (x: number, y: number, impact: number) => {
    if (impact > 0.28) {
      sound.sfx("land");
      dustBurst(this, x, y, {
        count: Math.round(4 + impact * 4),
        color: 0xf0ece0,
        spreadX: 28 + impact * 24,
        rise: 12 + impact * 12,
        scale: 0.26 + impact * 0.14,
      });
    }
  };
  private onStepFx = (x: number, y: number, sliding: boolean) => {
    if (sliding) {
      dustBurst(this, x, y, {
        count: 2,
        color: this.player.iceOn ? 0xa8e8ff : 0xf0ece0,
        spreadX: 16,
        rise: 10,
        scale: 0.24,
      });
      if (this.player.iceOn) spawnAfterimage(this, this.player, 0x8fe8ff, 0.34);
    } else {
      dustBurst(this, x, y, { count: 1, color: 0xeee8d8, spreadX: 10, rise: 8, scale: 0.19 });
    }
  };
  private onDash = (x: number, y: number) => {
    ringWave(this, x, y - 48, { color: 0xffe066, startScale: 0.2, endScale: 0.95, duration: 280 });
    sparkBurst(this, x, y - 48, { count: 8, colors: [0xffe066, 0xffffff, 0xffb36b], speed: 62 });
    sound.sfx("dash");
  };

  private onPigBounce = (x: number, y: number, left: number) => {
    ringWave(this, x, y - 4, { color: 0xff9ecb, startScale: 0.2, endScale: 1.0, scaleYRatio: 0.45, duration: 300 });
    sparkBurst(this, x, y - 12, { count: 8, colors: [0xff9ecb, 0xffe77a, 0xffffff], speed: 56 });
    const pop = this.add.image(x, y + 12, toyTex("pig", 2)).setScale(0.42).setDepth(22);
    this.tweens.add({ targets: pop, y: y - 46, alpha: 0, duration: 420, onComplete: () => pop.destroy() });
    this.cameras.main.shake(110, 0.005);
    sound.sfx("power");
    this.popText(x, y - 112, left > 0 ? `弹簧弹跳！剩 ${left} 次` : "小猪用完了", "#ff9ecb");
  };

  private onShutdown() {
    sound.setFever(false);
    this.atmosphere?.destroy();
    this.atmosphere = undefined;
    this.picker?.destroy();
    this.picker = undefined;
    this.events.off("player:jump", this.onJumpFx, this);
    this.events.off("player:doublejump", this.onDoubleJumpFx, this);
    this.events.off("player:land", this.onLandFx, this);
    this.events.off("player:step", this.onStepFx, this);
    this.events.off("player:dash", this.onDash, this);
    this.events.off("player:pigBounce", this.onPigBounce, this);
    this.events.off("player:stomp", this.onStomp, this);
    this.input.off("pointerdown", this.onPointerDown);
    this.input.off("pointerup", this.onPointerUp);
    this.input.keyboard?.off("keydown-M", this.onMuteKey);
    if (this.autoPause) window.removeEventListener("blur", this.autoPause);
    if (this.visibilityPause) document.removeEventListener("visibilitychange", this.visibilityPause);
  }

  private tipText?: Phaser.GameObjects.Container;

  private showTip(text: string) {
    this.tipText?.destroy();
    const c = this.add.container(GAME_W / 2, GAME_H - 36).setScrollFactor(0).setDepth(1200);
    const label = uiText(this, 0, 0, text, { fontSize: "14px", fontStyle: "bold", color: "#f4f8ff" }).setOrigin(0.5);
    const w = Math.min(GAME_W - 40, Math.ceil(label.width) + 32);
    const g = this.add.graphics();
    g.fillStyle(0x0b1530, 0.78).fillRoundedRect(-w / 2, -17, w, 34, 17);
    g.lineStyle(1.2, 0xffffff, 0.22).strokeRoundedRect(-w / 2, -17, w, 34, 17);
    c.add([g, label]);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, y: GAME_H - 42, duration: 220, ease: "Cubic.out" });
    this.tipText = c;
  }

  // ================= 关卡拼装 =================
  private buildNext() {
    if (this.goalBuilt) return;
    const isGoal = this.nextChunkX >= this.levelLength;
    let chunk: ChunkData;
    if (isGoal) {
      chunk = buildGoalChunk();
      this.levelPlan.push({ kind: "reward", width: chunk.width });
    } else {
      const res = buildChunk(this.chunkIndex++, this.rng, this.prevKind, this.levelLength);
      this.prevKind = res.kind;
      chunk = res.chunk;
      this.levelPlan.push({ kind: res.kind, width: chunk.width });
    }
    const ox = this.nextChunkX;

    // 坑底的地层断面
    this.addUnderground(ox, ox + chunk.width);

    chunk.solids.forEach((s) => this.addSolid(s, ox));
    chunk.pickups.forEach((p) => this.addPickup(p, ox));
    chunk.enemies.forEach((e) => this.addEnemy(e, ox, this.biome));

    this.nextChunkX += chunk.width;
    if (isGoal) {
      this.goalBuilt = true;
      this.spawnGoal(ox + 640);
    }
  }

  private addSolid(s: Solid, ox: number) {
    const x = s.x + ox;
    const body = this.add.rectangle(x + s.w / 2, s.y + s.h / 2, s.w, s.h, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.solids.add(body);
    this.solidRects.push(new Phaser.Geom.Rectangle(x, s.y, s.w, s.h));

    if (s.kind === "ground") {
      this.drawGroundPiece(x, x + s.w, s.y, s.h, this.biome);
    } else {
      const biome = this.biome;
      if (s.kind === "float") {
        this.add
          .image(x, s.y + s.h, tileKey(biome.id, biome.floatTile))
          .setOrigin(0, 1)
          .setDepth(6)
          .setDisplaySize(s.w, s.h + 18);
      } else {
        // 砖块：单张图直接铺满台阶，比 TileSprite 便宜得多
        this.add
          .image(x, s.y, tileKey(biome.id, biome.brickTile))
          .setOrigin(0, 0)
          .setDepth(6)
          .setDisplaySize(s.w, s.h);
      }
    }
  }

  private addUnderground(x0: number, x1: number) {
    this.add
      .rectangle(x0, GROUND_Y + 2, x1 - x0 + 2, 420, this.biome.colors.underground)
      .setOrigin(0, 0)
      .setDepth(2);
  }

  private drawGroundPiece(x: number, right: number, y: number, h: number, biome: BiomeDef) {
    const w = right - x;
    // 多层景深土层主体（柔和层理 + 顶边阴影过渡，告别单调色块）
    this.add.rectangle(x + w / 2, y + h / 2, w, h, biome.colors.dirt).setDepth(3);
    this.add
      .rectangle(x + w / 2, y + 20, w, 14, biome.colors.dirtDark)
      .setDepth(3)
      .setAlpha(0.32);
    this.add
      .rectangle(x + w / 2, y + 66, w, 30, biome.colors.dirtDark)
      .setDepth(3)
      .setAlpha(0.24);
    this.add
      .rectangle(x + w / 2, y + 118, w, 58, biome.colors.underground)
      .setDepth(3)
      .setAlpha(0.45);
    // 顶部草皮边缘柔和投影
    this.add
      .rectangle(x + w / 2, y + 14, w, 6, 0x050914)
      .setDepth(4)
      .setAlpha(0.16);
    // 草皮 / 沙面 / 积雪条
    this.addGroundStrip(x, y - biome.stripDisplayH * 0.32, w, biome, biome.stripDisplayH);
    // 地面点缀
    for (let px = x + 90; px < right - 60; px += Phaser.Math.Between(210, 320)) {
      const decorations = biome.decorations.filter((d) => this.textures.exists(d.key));
      if (decorations.length > 0 && Math.random() > 0.25) {
        const deco = Phaser.Utils.Array.GetRandom(decorations);
        this.add
          .image(px, y + 6, deco.key)
          .setOrigin(0.5, 1)
          .setScale(Phaser.Math.FloatBetween(deco.minScale, deco.maxScale))
          .setDepth(7);
      }
    }
  }

  /** 把地表条重复绘制进一张与地面等宽的 CanvasTexture，然后当普通 Image 使用 */
  private addGroundStrip(x: number, y: number, w: number, biome: BiomeDef, displayH: number) {
    const src = this.textures.get(stripKey(biome.id)).getSourceImage() as HTMLImageElement;
    const scale = displayH / src.height;
    const tileW = Math.max(1, Math.round(src.width * scale));
    const key = `__gt_${biome.id}_${GROUND_TEX_SEQ++}`;
    const tex = this.textures.createCanvas(key, Math.ceil(w), Math.ceil(displayH));
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    for (let px = 0; px < w; px += tileW) {
      ctx.drawImage(src, px, 0, tileW, Math.ceil(displayH));
    }
    tex.refresh();
    this.add.image(x, y, key).setOrigin(0, 0).setDepth(5);
  }

  private addPickup(p: Pickup, ox: number) {
    const cfg = PICKUP_TEX[p.kind];
    const isToy = p.kind === "toy" && !!p.toy;
    const tex = isToy ? toyTex(p.toy!, 0) : cfg.tex;
    const img = this.physics.add.image(p.x + ox, p.y, tex).setScale(isToy ? 0.55 : cfg.scale).setDepth(14);
    const body = img.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(img.width * 0.4, img.width * 0.1, img.height * 0.1);
    img.setData("kind", p.kind);
    if (isToy) img.setData("toy", p.toy);
    this.pickups.add(img);
    this.tweens.add({
      targets: img,
      y: p.y - 8,
      duration: 900 + Math.random() * 300,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  private addEnemy(e: EnemySpawn, ox: number, biome: BiomeDef) {
    const isCrate = e.kind === "crate";
    const isSpike = e.kind === "spike";
    const isCritter = e.kind === "critter";
    const spike = isSpike ? SPIKE_TEX[biome.id] : null;
    const critter = isCritter ? CRITTER_TEX[biome.id] : null;
    const key = spike ? spike.tex : critter ? critter.tex : ENEMY_TEX[e.kind];
    const img = this.physics.add
      .image(e.x + ox, e.y, key)
      .setScale(
        spike ? spike.scale : critter ? critter.scale : isCrate ? 0.32 : e.kind === "pigeon" ? 0.3 : 0.28,
      )
      .setDepth(12);
    const body = img.body as Phaser.Physics.Arcade.Body;
    if (isSpike) {
      img.y = GROUND_Y - img.displayHeight / 2 + 2;
      body.setSize(img.width * 0.7, img.height * 0.5);
      body.setOffset(img.width * 0.15, img.height * 0.48);
      body.setAllowGravity(false);
    } else {
      body.setSize(img.width * (isCrate ? 0.9 : 0.7), img.height * (isCrate ? 0.9 : 0.6));
      body.setOffset(img.width * (isCrate ? 0.05 : 0.15), img.height * (isCrate ? 0.05 : 0.35));
      if (e.kind === "pigeon" || isCrate) {
        body.setAllowGravity(false);
      }
      if (critter) img.setData("speed", critter.speed);
    }
    img.setData("kind", e.kind);
    img.setData("dir", -1);
    img.setData("homeX", e.x + ox);
    img.setData("range", e.range ?? 120);
    img.setData("t", Math.random() * 6);
    this.enemies.add(img);
  }

  private spawnGoal(x: number) {
    this.goalX = x;
    // 终点后再留一点镜头余量，避免主角被挤到画面最右
    this.cameras.main.setBounds(0, 0, x + 700, GAME_H);
    // 终点之后补一段地面，别让镜头露出空洞
    this.addUnderground(x + 100, x + 1600);
    this.addSolid({ x: x + 100, y: GROUND_Y, w: 1500, h: 200, kind: "ground" }, 0);
    this.add.image(x - 60, GROUND_Y, "goal_0").setOrigin(0.5, 1).setScale(0.5).setDepth(8);
    const arch = this.add.image(x + 60, GROUND_Y, "goal_1").setOrigin(0.5, 1).setScale(0.55).setDepth(7);
    this.tweens.add({ targets: arch, scaleY: 0.58, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    this.goalHint = this.add
      .text(x + 60, GROUND_Y - 300, "终点就在前面！", {
        fontFamily: FONT,
        fontSize: "24px",
        color: "#ffe77a",
        stroke: "#3a2a00",
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(30);
  }

  /** 2026 现代连击与 FEVER 能量累积 */
  private addComboAndFever(energyGain: number, x: number, y: number) {
    const now = this.time.now;
    this.combo = now < this.comboUntil ? this.combo + 1 : 1;
    this.comboUntil = now + 2800;

    // 每 10 连击奖励一次额外星光爆发
    if (this.combo > 0 && this.combo % 10 === 0) {
      this.stars += 3;
      this.popText(x, y - 42, `${this.combo} 连击！★ +3`, "#7fd8ff", 1.25);
      sparkBurst(this, x, y - 20, { count: 10, colors: [0x7fd8ff, 0xffe77a, 0xff9ecb], speed: 82 });
    }

    if (now >= this.feverUntil) {
      this.feverEnergy = Math.min(100, this.feverEnergy + energyGain);
      if (this.feverEnergy >= 100) {
        this.triggerFever();
      }
    }
  }

  private triggerFever() {
    this.feverEnergy = 100;
    this.feverUntil = this.time.now + 4500;
    sound.setFever(true);
    sound.sfx("fever");
    ringWave(this, this.player.x, this.player.y - 45, { color: 0xff8ec6, startScale: 0.25, endScale: 2.2, duration: 480 });
    ringWave(this, this.player.x, this.player.y - 45, { color: 0xffe77a, startScale: 0.15, endScale: 1.65, duration: 380 });
    confettiBurst(this, this.player.x, this.player.y - 60, 18);
    this.cameras.main.flash(150, 255, 225, 245);
    this.cameras.main.shake(150, 0.006);
    this.popText(this.player.x, this.player.y - 125, "✨ FEVER 彩虹冲刺！", "#ffd1e6", 1.35);
  }

  // ================= 交互 =================
  private collect(obj: Phaser.Physics.Arcade.Image) {
    const kind = obj.getData("kind") as PickupKind;
    // destroy() 之后 data 可能被清掉，玩具 id 必须在销毁前取出
    const toyId = kind === "toy" ? (obj.getData("toy") as ToyId | undefined) : undefined;
    const px = obj.x;
    const py = obj.y;
    obj.destroy();

    switch (kind) {
      case "star":
        this.stars += 1;
        this.addComboAndFever(5, px, py);
        sparkBurst(this, px, py, { count: 6, colors: [0xffe77a, 0xffffff], speed: 48, scale: 0.32 });
        flyToHud(this, px, py, 36, 30, "it_0", 0.16);
        this.popText(px, py, "+1", "#ffe77a");
        sound.sfx("star", Math.min(7, Math.floor(this.combo / 2)));
        break;
      case "coin":
        this.coins += 1;
        this.stars += 1;
        this.addComboAndFever(4, px, py);
        sparkBurst(this, px, py, { count: 5, colors: [0xffd166, 0xfff3b0], speed: 42, scale: 0.28 });
        this.popText(px, py, "+1", "#ffd166");
        sound.sfx("coin", Math.min(7, Math.floor(this.combo / 2)));
        this.onCoinCollected();
        break;
      case "apple":
        this.stars += 3;
        this.addComboAndFever(10, px, py);
        sparkBurst(this, px, py, { count: 8, colors: [0xff8fa3, 0xffe77a], speed: 58 });
        flyToHud(this, px, py, 36, 30, "it_0", 0.19);
        this.popText(px, py, "+3", "#ff8fa3", 1.15);
        sound.sfx("star", 4);
        break;
      case "key":
        this.stars += 5;
        this.addComboAndFever(16, px, py);
        ringWave(this, px, py, { color: 0xffe77a, startScale: 0.18, endScale: 0.95 });
        sparkBurst(this, px, py, { count: 10, colors: [0xffe77a, 0xffffff], speed: 68 });
        this.popText(px, py, "金钥匙 +5", "#ffe77a", 1.2);
        sound.sfx("power");
        break;
      case "ice":
        this.player.iceSlide = this.time.now + 14000;
        ringWave(this, px, py, { color: 0xa8dcff, startScale: 0.2, endScale: 1.1 });
        this.popText(px, py, "冰霜滑铲！", "#a8dcff", 1.15);
        this.cameras.main.flash(80, 200, 240, 255);
        sound.sfx("power");
        break;
      case "magnet":
        this.player.magnet = this.time.now + 12000;
        ringWave(this, px, py, { color: 0x8ff5c8, startScale: 0.2, endScale: 1.1 });
        this.popText(px, py, "超级磁铁！", "#8ff5c8", 1.15);
        this.cameras.main.flash(80, 200, 255, 220);
        sound.sfx("power");
        break;
      case "whistle":
        this.spawnFollower();
        this.popText(px, py, "小哨子！", "#ffd166", 1.15);
        sound.sfx("power");
        break;
      case "missile":
        this.player.missile = this.time.now + 12000;
        ringWave(this, px, py, { color: 0xffcf6b, startScale: 0.2, endScale: 1.1 });
        this.popText(px, py, "金币导弹！", "#ffcf6b", 1.15);
        this.cameras.main.flash(80, 255, 240, 200);
        sound.sfx("power");
        break;
      case "firework":
        this.stars += 2;
        this.addComboAndFever(12, px, py);
        confettiBurst(this, px, py, 14);
        this.popText(px, py, "礼花！", "#ff9ecb", 1.15);
        sound.sfx("power");
        break;
      case "toy":
        if (toyId) this.pickupToy(toyId, px, py);
        break;
    }
  }

  /** 拾取玩具：切换主角形态 / 激活小猪弹床 */
  private pickupToy(id: ToyId, x: number, y: number) {
    this.clearToyFx();
    this.player.activateToy(id);
    this.player.triggerToyAction(520);
    this.lastToy = id;
    const def = TOYS[id];
    const color = `#${def.color.toString(16).padStart(6, "0")}`;
    this.popText(x, y - 54, `${def.name}！`, color);
    this.burst(x, y, id === "boxDino" ? "fx_1" : id === "turtle" ? "fx_7" : "fx_2");
    this.cameras.main.flash(120, 255, 240, 190);
    sound.sfx("card");
    this.showTip(`${def.name}：${def.desc}`);
    this.time.delayedCall(2600, () => this.tipText?.destroy());
  }

  private clearToyFx() {
    this.toyShield?.destroy();
    this.toyShield = undefined;
    this.pigPad?.destroy();
    this.pigPad = undefined;
  }

  private onCoinCollected() {
    // 小哨子：每 10 枚金币召唤一只跟班
    this.coinsForCompanion += 1;
    if (this.player.whistlePerm && this.coinsForCompanion >= 10) {
      this.coinsForCompanion -= 10;
      this.spawnFollower();
    }
    // 金币导弹：每 5 枚金币自动发射一枚追踪导弹
    this.coinsForMissile += 1;
    if (this.player.missilePerm && this.coinsForMissile >= 5) {
      this.coinsForMissile -= 5;
      if (this.fireMissile()) this.popText(this.player.x, this.player.y - 110, "导弹！", "#ffcf6b");
    }
  }

  private popText(x: number, y: number, text: string, color: string, scale = 1) {
    popNumber(this, x, y, text, color, scale);
  }

  private burst(x: number, y: number, tex: string) {
    const s = this.add.image(x, y, tex).setScale(0.28).setDepth(30);
    this.tweens.add({
      targets: s,
      scale: 0.62,
      alpha: 0,
      duration: 340,
      ease: "Cubic.out",
      onComplete: () => s.destroy(),
    });
    sparkBurst(this, x, y, { count: 7, colors: [0xffe77a, 0xffffff, 0xffb36b], speed: 62 });
  }

  private spawnLooseStars(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const s = this.add
        .image(x + Phaser.Math.Between(-40, 40), y + Phaser.Math.Between(-30, 20), "it_0")
        .setScale(0.16)
        .setDepth(16);
      this.tweens.add({
        targets: s,
        x: s.x + Phaser.Math.Between(-50, 50),
        y: s.y - Phaser.Math.Between(40, 90),
        duration: 260 + i * 40,
        ease: "Cubic.out",
        onComplete: () => {
          this.tweens.add({
            targets: s,
            x: () => this.player.x,
            y: () => this.player.y - 60,
            duration: 280,
            onComplete: () => {
              if (!s.active) return;
              s.destroy();
              this.stars += 1;
              sound.sfx("star");
            },
          });
        },
      });
    }
  }

  private touchEnemy(e: Phaser.Physics.Arcade.Image) {
    if (this.player.isStumbling || this.choosing || this.won) return;

    const now = this.time.now;
    const kind = e.getData("kind") as string;

    // FEVER 彩虹狂热无敌撞飞一切！
    if (now < this.feverUntil) {
      this.destroyEnemy(e);
      this.stars += 2;
      this.addComboAndFever(0, e.x, e.y);
      hitstop(this, 32);
      ringWave(this, e.x, e.y, { color: 0xff8ec6, startScale: 0.2, endScale: 1.15 });
      this.popText(e.x, e.y - 36, "彩虹撞飞 +2!", "#ffd1e6", 1.15);
      return;
    }

    // 玩具坐骑：龟壳护盾 / 纸板恐龙 / 气球恐龙都能直接撞碎障碍
    const toy = this.player.activeToy;
    if (toy === "turtle" || toy === "boxDino" || toy === "dinoBalloon") {
      this.player.triggerToyAction();
      this.destroyEnemy(e);
      hitstop(this, 36);
      if (toy === "turtle") ringWave(this, this.player.x, this.player.y - 55, { color: 0x7fd8ff, startScale: 0.25, endScale: 1.2 });
      if (toy === "boxDino") this.cameras.main.shake(130, 0.008);
      this.popText(this.player.x, this.player.y - 100, toy === "boxDino" ? "撞碎！" : "撞飞！", "#ffd166", 1.12);
      return;
    }

    // 2026 跑酷踩怪连跳：下落时踩中非尖刺小怪可踩扁弹起并加连击！
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    const eb = e.body as Phaser.Physics.Arcade.Body;
    const canStomp = kind !== "spike" && kind !== "crate" && pb.velocity.y > 40 && pb.bottom <= eb.top + 24;
    if (canStomp) {
      this.destroyEnemy(e);
      this.player.popBounce(-560);
      this.stars += 2;
      this.addComboAndFever(14, e.x, e.y);
      hitstop(this, 40);
      ringWave(this, e.x, e.y, { color: 0xffe77a, startScale: 0.2, endScale: 0.95, scaleYRatio: 0.5 });
      this.popText(e.x, e.y - 26, "踩扁！+2", "#ffe77a", 1.15);
      sound.sfx("stomp");
      return;
    }

    // 冰霜滑铲：直接撞碎
    if (this.player.iceOn && pb.velocity.x > 240) {
      this.destroyEnemy(e);
      hitstop(this, 34);
      return;
    }
    // 动物小火车：跟班够多时横冲直撞
    if (this.followers.length >= 4) {
      this.destroyEnemy(e);
      hitstop(this, 32);
      this.popText(this.player.x, this.player.y - 100, "动物小火车！", "#ffd166");
      return;
    }
    if (this.player.isShielded) return;

    if (this.player.stumble()) {
      this.combo = 0;
      this.stars = Math.max(0, this.stars - 3);
      hitstop(this, 48);
      this.cameras.main.shake(180, 0.009);
      ringWave(this, this.player.x, this.player.y - 50, { color: 0xff7b89, startScale: 0.2, endScale: 1.1 });
      sparkBurst(this, this.player.x, this.player.y - 55, { count: 9, colors: [0xff7b89, 0xffe066], speed: 70 });
      this.popText(this.player.x, this.player.y - 100, "-3", "#ff9d9d", 1.2);
      sound.sfx("hit");
      this.time.delayedCall(820, () => this.player.setAlpha(1));
    }
  }

  private destroyEnemy(e: Phaser.Physics.Arcade.Image) {
    if (!e.active) return;
    const isCrate = e.getData("kind") === "crate";
    const ex = e.x;
    const ey = e.y;
    const tex = e.texture.key;
    const sc = e.scaleX;
    this.burst(ex, ey, isCrate ? "fx_1" : "fx_0");
    // 弹飞旋转残骸演出（彻底告别瞬间消失）
    const ghost = this.add.image(ex, ey, tex).setScale(sc).setTintFill(0xffffff).setDepth(26);
    this.tweens.add({
      targets: ghost,
      x: ex + Phaser.Math.Between(45, 95),
      y: ey - Phaser.Math.Between(55, 105),
      angle: Phaser.Math.Between(140, 320),
      scale: sc * 0.35,
      alpha: 0,
      duration: 320,
      ease: "Cubic.out",
      onComplete: () => ghost.destroy(),
    });
    if (isCrate) {
      this.stars += 1;
      this.coins += 1;
      this.addComboAndFever(8, ex, ey);
      this.popText(ex, ey, "+1", "#ffd166");
      sound.sfx("break");
    } else {
      sound.sfx("power");
    }
    if (this.player.fireworkPerm) {
      confettiBurst(this, ex, ey, 12);
      this.spawnLooseStars(ex, ey, 3);
    }
    e.destroy();
    this.cameras.main.shake(80, 0.004);
  }

  private hitByMissile(b: Phaser.Physics.Arcade.Image, e: Phaser.Physics.Arcade.Image) {
    b.destroy();
    this.destroyEnemy(e);
  }

  private spawnFollower() {
    if (this.followers.length >= 8) return;
    const idx = this.followers.length;
    const img = this.add
      .image(this.player.x - 40 - idx * 34, this.player.y - 30, FOLLOWER_TEX[idx % FOLLOWER_TEX.length])
      .setScale(0.22)
      .setDepth(18);
    this.followers.push(img);
    this.popText(img.x, img.y - 30, "跟班 +1", "#ffd166");
    sound.sfx("power");
  }

  private updateFollowers(time: number) {
    this.followers.forEach((f, i) => {
      const targetX = this.player.x - 48 - i * 36;
      f.x += (targetX - f.x) * 0.12;
      f.y = this.player.y - 32 + Math.sin(time / 220 + i * 0.9) * 5;
      f.setFlipX(f.x > this.player.x);
    });
  }

  private onStomp(x: number, _y: number) {
    if (!this.player.stompPerm || this.won) return;
    this.cameras.main.shake(220, 0.012);
    this.burst(x, GROUND_Y - 20, "fx_6");
    this.burst(x - 90, GROUND_Y - 16, "fx_1");
    this.burst(x + 90, GROUND_Y - 16, "fx_1");
    sound.sfx("stomp");
    let kills = 0;
    const list = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
    for (const e of list) {
      if (e.active && Math.abs(e.x - x) < 200 && e.y > GROUND_Y - 220) {
        this.destroyEnemy(e);
        kills += 1;
      }
    }
    this.popText(x, GROUND_Y - 130, kills > 0 ? `震碎 ${kills} 个！` : "重踏！", "#ffb36b");
  }

  // ================= 主循环 =================
  update(time: number, delta: number) {
    if (this.won) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.scene.restart({ biome: this.biomeId });
      else if (Phaser.Input.Keyboard.JustDown(this.keys.B)) this.scene.start("Select");
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC) || Phaser.Input.Keyboard.JustDown(this.keys.P)) {
      if (!this.choosing) this.togglePause();
      return;
    }
    if (this.paused) return;
    if (this.choosing) return;

    const k = this.keys;
    const jumpDown = k.SPACE.isDown || k.W.isDown || k.UP.isDown || this.jumpPointerId >= 0;
    const jumpPressed = (jumpDown && !this.prevJumpDown) || Phaser.Input.Keyboard.JustDown(k.SPACE);
    const slideDown = k.S.isDown || k.DOWN.isDown || this.slidePointerId >= 0 || time < this.slideTapUntil;

    if (jumpDown || slideDown) sound.unlock();
    if (Phaser.Input.Keyboard.JustDown(k.M)) {
      const muted = sound.toggleMute();
      this.popText(this.player.x, this.player.y - 120, muted ? "静音" : "声音开", "#cfe0ff");
    }

    let useJumpDown = jumpDown;
    let useJumpPressed = jumpPressed;
    let useSlideDown = slideDown;

    if (this.auto) {
      const act = this.autoDecide();
      if (act) this.autoHoldUntil = time + 340;
      useJumpDown = time < this.autoHoldUntil;
      useJumpPressed = act;
      useSlideDown = false;
    }

    this.prevJumpDown = useJumpDown;

    // ---- 连击与 FEVER 狂热状态更新 ----
    if (this.combo > 0 && time > this.comboUntil) this.combo = 0;
    const feverActive = time < this.feverUntil;
    if (feverActive) {
      this.feverEnergy = Math.max(0, ((this.feverUntil - time) / 4500) * 100);
      this.player.feverSpeedScale = 1.32;
      if (time >= this.ghostAt) {
        this.ghostAt = time + 65;
        const rainbow = [0xff8ec6, 0xffe066, 0x7fd8ff, 0x7cf29c];
        spawnAfterimage(this, this.player, rainbow[Math.floor(time / 65) % rainbow.length], 0.44);
      }
    } else {
      if (this.player.feverSpeedScale > 1) {
        this.player.feverSpeedScale = 1;
        sound.setFever(false);
      }
    }

    // 微妙动态镜头缩放（Fever/高速略微拉远视野，更有速度感）
    const targetZoom = feverActive ? 0.96 : 1;
    this.camZoom = Phaser.Math.Linear(this.camZoom, targetZoom, Math.min(1, delta / 260));
    this.cameras.main.setZoom(this.camZoom);

    const input: InputState = { jumpPressed: useJumpPressed, jumpDown: useJumpDown, slideDown: useSlideDown };
    this.player.tick(delta, input);
    this.biomeEnv?.update(useJumpDown, delta);
    this.atmosphere?.update(delta, feverActive);

    // ---- 背景视差 ----
    this.updateBackground();

    // 关卡继续往前拼
    while (!this.goalBuilt && this.nextChunkX < this.player.x + 1800) this.buildNext();

    // 记录安全点
    if (this.player.onGround && !this.rescueLock) {
      this.lastSafe.set(this.player.x, GROUND_Y);
    }

    // 掉落救援
    if (this.player.y > GAME_H + 120 && !this.rescueLock) {
      this.rescue();
    }

    // 敌人 / 火车 / 能力
    this.updateEnemies(delta);
    this.updateTrain(time, delta);
    this.updateFollowers(time);
    this.updateToyFx(time);
    this.updatePigPad(time);
    this.updateBoxDinoFire(time);
    this.updateDinoBalloonBombs(time);
    const magnetRadius = feverActive
      ? 380
      : this.player.magnetOn
        ? this.player.magnetPerm
          ? 480
          : 300
        : this.player.activeToy === "catBalloon"
          ? 280
          : 0;
    if (magnetRadius > 0) this.attractPickups(magnetRadius);
    this.updateMissile(time);
    this.cullFarObjects(time);

    // ---- 段落结束：肉鸽三选一 ----
    if (
      this.nextCardIndex < 2 &&
      this.player.x >= cardTriggerX(this.nextCardIndex, this.levelLength) &&
      this.player.onGround &&
      !this.player.isStumbling
    ) {
      this.openCardPicker();
      return;
    }

    // HUD
    this.hud.update({
      stars: this.stars,
      coins: this.coins,
      progress: this.player.x / this.goalX,
      trainProgress: this.train.x / this.goalX,
      powerups: this.powerupChips(time),
      cards: this.build.cards.map((id) => {
        const c = cardById(id);
        return { icon: c.icon, color: c.color };
      }),
      stage:
        `${this.biome.name} · 能力 ${this.build.cards.length}/2` +
        (this.player.activeToy === "pig" ? ` · 小猪 ×${this.player.pigBouncesLeft}` : ""),
      combo: this.combo,
      feverRatio: this.feverEnergy / 100,
      feverActive,
    });

    // 通关判定
    if (this.player.x >= this.goalX) this.win(time);
  }

  private updateBackground() {
    const scrollX = this.cameras.main.scrollX;
    const wrap = (v: number, w: number) => ((v % w) + w) % w;
    const pair = this.bg;
    const skyOff = wrap(scrollX * 0.06, pair.skyW);
    const midOff = wrap(scrollX * 0.28, pair.midW);
    pair.sky[0].x = -skyOff;
    pair.sky[1].x = pair.skyW - skyOff;
    pair.mid[0].x = -midOff;
    pair.mid[1].x = pair.midW - midOff;
  }

  private openCardPicker() {
    const cards = rollCards(this.build.cards, this.rng);
    this.player.setVelocity(0, 0);
    this.player.setPose("idle");
    // 清掉按下的手指状态，避免选完卡立刻自动起跳/滑铲
    this.jumpPointerId = -1;
    this.slidePointerId = -1;
    this.slideTapUntil = 0;
    this.prevJumpDown = false;
    this.choosing = true;
    this.physics.pause();
    sound.sfx("card");
    this.cameras.main.flash(120, 255, 240, 180);
    if (cards.length === 0) {
      this.choosing = false;
      this.nextCardIndex += 1;
      this.physics.resume();
      return;
    }
    this.picker = new CardPicker(this, cards, (_index, card) => this.chooseCard(card), this.auto);
  }

  private chooseCard(card: CardDef) {
    this.picker = undefined;
    this.choosing = false;
    this.pointerLockUntil = this.time.now + 250;
    this.nextCardIndex += 1;
    this.physics.resume();
    sound.sfx("card");

    // 玩具卡：立即变身，但不进入永久能力构筑
    if (card.toy) {
      this.pickupToy(card.toy, this.player.x, this.player.y - 20);
      return;
    }

    this.build.cards.push(card.id);
    this.player.applyCard(card.id);
    this.cameras.main.flash(140, 255, 255, 255);
    this.popText(this.player.x, this.player.y - 130, `${card.name}！`, "#ffe77a");
    this.showTip(`${card.name}：${card.desc}`);
    this.time.delayedCall(2400, () => this.tipText?.destroy());
  }

  /** 自动跑测试用：判断当前要不要起跳 */
  private autoDecide(): boolean {
    const p = this.player;
    const feet = p.y;
    if (p.onGround) {
      this.autoAirUsed = false;
      const aheadX = p.x + 54;
      const noGround = !this.groundAt(aheadX, feet + 12) && !this.groundAt(aheadX + 48, feet + 12);
      const body = p.body as Phaser.Physics.Arcade.Body;
      const wallAhead =
        body.blocked.right ||
        this.solidRects.some((r) => r.x > p.x + 10 && r.x < p.x + 66 && r.top < feet - 12 && r.bottom > feet - 74);
      let enemyAhead = false;
      this.enemies.children.each((c) => {
        const e = c as Phaser.Physics.Arcade.Image;
        if (e.active && e.x - p.x > -20 && e.x - p.x < 130 && Math.abs(e.y - feet) < 110) enemyAhead = true;
        return true;
      });
      return noGround || wallAhead || enemyAhead;
    }
    const pb = p.body as Phaser.Physics.Arcade.Body;
    // 上升时撞墙：补二段跳翻上去
    if (!this.autoAirUsed && pb.blocked.right && pb.velocity.y > -80) {
      this.autoAirUsed = true;
      return true;
    }
    // 腾空后剩一步：快掉下去时补一次二段跳
    if (!this.autoAirUsed && pb.velocity.y > 120) {
      if (p.y > GROUND_Y - 130 && !this.groundAt(p.x + 40, GROUND_Y + 12)) {
        this.autoAirUsed = true;
        return true;
      }
    }
    return false;
  }

  private groundAt(x: number, y: number) {
    return this.solidRects.some((r) => x >= r.x && x <= r.right && y >= r.top - 10 && y <= r.bottom);
  }

  private updateEnemies(delta: number) {
    this.enemies.children.each((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (!e.active) return true;
      // 身后的怪不再需要巡逻计算
      if (e.x < this.player.x - 1400) return true;
      const kind = e.getData("kind") as string;
      const body = e.body as Phaser.Physics.Arcade.Body;
      const home = e.getData("homeX") as number;
      const range = e.getData("range") as number;

      if (kind === "beetle" || kind === "critter") {
        let dir = e.getData("dir") as number;
        if (e.x > home + range) dir = -1;
        if (e.x < home - range) dir = 1;
        if (body.blocked.left) dir = 1;
        if (body.blocked.right) dir = -1;
        e.setData("dir", dir);
        const speed = kind === "critter" ? ((e.getData("speed") as number) ?? 30) : 62;
        e.setVelocityX(dir * speed * (delta / 16.6));
        e.setFlipX(dir > 0);
      } else if (kind === "pigeon") {
        const t = (e.getData("t") as number) + delta / 500;
        e.setData("t", t);
        e.setVelocity(0, 0);
        e.setFlipX(true);
        e.x = home + Math.sin(t * 0.8) * range;
        e.y = e.getData("homeY") ?? (e.setData("homeY", e.y), e.y);
        e.y = (e.getData("homeY") as number) + Math.sin(t * 2) * 22;
      } else if (kind === "log") {
        e.setVelocityX(120 * (delta / 16.6));
        e.rotation += 0.06;
      }
      return true;
    });
  }

  private updateTrain(time: number, delta: number) {
    if (this.won) return;
    // 火车“车头”是右侧前沿（贴图已水平翻转）
    this.train.x = Math.min(this.train.x + (TRAIN_SPEED * delta) / 1000, this.goalX + 260);
    this.train.y = GROUND_Y + 4 + Math.sin(time / 190) * 1.5;

    if (time > this.smokeAt) {
      this.smokeAt = time + 200;
      const puff = this.add
        .image(this.train.x - 44, this.train.y - 112, "vfx_dust")
        .setTint(0xf5f8ff)
        .setScale(0.32)
        .setDepth(10)
        .setAlpha(0.75);
      this.tweens.add({
        targets: puff,
        x: puff.x - 24,
        y: puff.y - 36,
        alpha: 0,
        scale: 0.92,
        duration: 760,
        ease: "Sine.out",
        onComplete: () => puff.destroy(),
      });
    }

    if (this.train.x > this.player.x && !this.trainOvertaken && time > this.trainWarnAt && !this.player.isStumbling) {
      this.trainOvertaken = true;
      this.trainWarnAt = time + 3500;
      this.popText(this.player.x, this.player.y - 120, "小火车超过你啦！", "#ff9d9d");
      this.cameras.main.shake(180, 0.006);
      sound.sfx("hit");
    } else if (this.train.x < this.player.x - 140 && this.trainOvertaken) {
      this.trainOvertaken = false;
    }
  }

  /** 小乌龟护盾光环 / 玩具到期清理 */
  private updateToyFx(time: number) {
    const active = this.player.activeToy;
    if (this.lastToy && !active) {
      this.clearToyFx();
      this.lastToy = null;
    }
    if (active && active !== this.lastToy) {
      this.lastToy = active;
      this.clearToyFx();
    }
    if (active === "turtle") {
      if (!this.toyShield) {
        this.toyShield = this.add
          .circle(this.player.x, this.player.y - 55, 56, 0x7fd8ff, 0.1)
          .setStrokeStyle(3, 0x7fd8ff, 0.9)
          .setDepth(19);
      }
      this.toyShield.setPosition(this.player.x, this.player.y - 58);
      this.toyShield.setAlpha(0.55 + Math.sin(time / 140) * 0.25);
      this.toyShield.setScale(1 + Math.sin(time / 200) * 0.04);
    } else if (this.toyShield) {
      this.toyShield.destroy();
      this.toyShield = undefined;
    }
  }

  /** 小猪弹簧：只在空中出现，落地由 Player 自动弹跳 */
  private updatePigPad(time: number) {
    const active = this.player.activeToy === "pig";
    if (!active) {
      if (this.pigPad) {
        this.pigPad.destroy();
        this.pigPad = undefined;
      }
      return;
    }
    if (this.player.onGround) {
      this.pigPad?.setVisible(false);
      return;
    }
    if (!this.pigPad) {
      this.pigPad = this.add
        .image(this.player.x, this.player.y + 18, toyTex("pig", 0))
        .setScale(0.55)
        .setDepth(18);
    }
    this.pigPad
      .setVisible(true)
      .setPosition(this.player.x, this.player.y + 18)
      .setScale(0.55 + Math.sin(time / 120) * 0.02);
  }

  /** 纸箱暴龙：自动向身前的小怪 / 木箱 / 尖刺喷火 */
  private updateBoxDinoFire(time: number) {
    if (this.player.activeToy !== "boxDino" || time < this.dinoFireAt) return;

    let target: Phaser.Physics.Arcade.Image | null = null;
    let best = 330;
    this.enemies.children.each((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (!e.active) return true;
      const d = e.x - this.player.x;
      if (d > 20 && d < best && e.y > this.player.y - 230 && e.y < this.player.y + 40) {
        best = d;
        target = e;
      }
      return true;
    });
    if (!target) return;

    this.dinoFireAt = time + 850;
    this.player.triggerToyAction(320);
    const t = target as Phaser.Physics.Arcade.Image;
    const startX = this.player.x + 38;
    const startY = this.player.y - 62;

    // 枪口火焰：用圆形粒子，Canvas 渲染下颜色也稳定
    for (let i = 0; i < 5; i++) {
      const puff = this.add
        .circle(startX + i * 14, startY + i * 2, 6 + i * 1.6, i % 2 ? 0xffe066 : 0xff8a3d, 0.9)
        .setDepth(17);
      this.tweens.add({
        targets: puff,
        x: startX + 42 + i * 16,
        scale: 1.8,
        alpha: 0,
        duration: 240 + i * 30,
        onComplete: () => puff.destroy(),
      });
    }

    // 火球飞向目标，命中后击碎
    const flame = this.add
      .circle(startX, startY, 10, 0xff6b2b, 1)
      .setStrokeStyle(2, 0xffe066, 1)
      .setDepth(18);
    this.tweens.add({
      targets: flame,
      x: t.x,
      y: t.y,
      scale: 2.4,
      alpha: 0.3,
      duration: 240,
      onComplete: () => {
        if (flame.active) flame.destroy();
        if (t.active) {
          this.burst(t.x, t.y, "fx_2");
          this.destroyEnemy(t);
        }
      },
    });
    sound.sfx("missile");
  }

  /** 绿恐龙气球：低空巡航时自动投弹 */
  private updateDinoBalloonBombs(time: number) {
    if (this.player.activeToy !== "dinoBalloon" || time < this.dinoBombAt) return;
    this.dinoBombAt = time + 800;

    const dropX = this.player.x + 24;
    const dropY = this.player.y - 24;
    const bomb = this.add.circle(dropX, dropY, 7, 0xff8a3d, 1).setStrokeStyle(2, 0xffe066, 1).setDepth(18);
    const puff = this.add.circle(dropX, dropY, 4, 0xffe066, 0.75).setDepth(17);
    this.tweens.add({
      targets: [bomb, puff],
      y: GROUND_Y + 30,
      duration: 460,
      ease: "Quad.in",
      onComplete: () => {
        const bx = bomb.x;
        bomb.destroy();
        puff.destroy();
        this.explodeBomb(bx, GROUND_Y + 30);
      },
    });
    sound.sfx("missile");
  }

  private explodeBomb(x: number, y: number) {
    this.burst(x, y, "fx_2");
    this.burst(x - 30, y - 8, "fx_1");
    this.burst(x + 30, y - 8, "fx_1");
    this.cameras.main.shake(140, 0.008);
    sound.sfx("stomp");
    const list = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
    for (const e of list) {
      if (e.active && Math.abs(e.x - x) < 105 && Math.abs(e.y - y) < 150) this.destroyEnemy(e);
    }
    this.popText(x, y - 50, "轰！", "#ffb36b");
  }

  /** 跑酷只能向右，身后的金币/小怪可以安全回收，避免长关卡越跑越重 */
  private cullFarObjects(time: number) {
    if (time < this.cullAt) return;
    this.cullAt = time + 1000;
    const cutoff = this.player.x - 1600;
    this.enemies.getChildren().slice().forEach((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (e.active && e.x < cutoff) e.destroy();
    });
    this.pickups.getChildren().slice().forEach((child) => {
      const p = child as Phaser.Physics.Arcade.Image;
      if (p.active && p.x < cutoff) p.destroy();
    });
  }

  private attractPickups(radius = 300) {
    this.pickups.children.each((child) => {
      const p = child as Phaser.Physics.Arcade.Image;
      if (!p.active) return true;
      const d = Phaser.Math.Distance.Between(p.x, p.y, this.player.x, this.player.y - 50);
      if (d < radius) {
        const angle = Phaser.Math.Angle.Between(p.x, p.y, this.player.x, this.player.y - 50);
        p.x += Math.cos(angle) * 16;
        p.y += Math.sin(angle) * 16;
      }
      return true;
    });
  }

  private updateMissile(time: number) {
    // 临时道具导弹：自动锁敌连发；永久卡则由“每 5 金币”触发
    if (this.player.missile <= time) return;
    this.missileCd -= this.game.loop.delta;
    if (this.missileCd > 0) return;
    this.missileCd = 900;
    this.fireMissile();
  }

  private fireMissile(): boolean {
    let target: Phaser.Physics.Arcade.Image | null = null;
    let best = 900;
    this.enemies.children.each((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (!e.active) return true;
      const d = e.x - this.player.x;
      if (d > 0 && d < best) {
        best = d;
        target = e;
      }
      return true;
    });
    if (!target) return false;

    const t = target as Phaser.Physics.Arcade.Image;
    const m = this.physics.add.image(this.player.x + 30, this.player.y - 70, "spit_4").setScale(0.2).setDepth(16);
    (m.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    this.bullets.add(m);
    sound.sfx("missile");
    this.tweens.add({
      targets: m,
      x: t.x,
      y: t.y,
      duration: 380,
      onComplete: () => {
        if (m.active) m.destroy();
      },
    });
    return true;
  }

  private powerupChips(time: number) {
    const out: { icon: string; ratio: number }[] = [];
    const push = (v: number, total: number, icon: string) => {
      if (v > time) out.push({ icon, ratio: (v - time) / total });
    };
    // 玩具优先级最高，放在最左边
    if (this.player.toyActive && this.player.toy) {
      const def = TOYS[this.player.toy];
      out.push({ icon: toyTex(def.id, 0), ratio: (this.player.toyUntil - time) / def.duration });
    }
    push(this.player.iceSlide, 14000, "spit_1");
    push(this.player.magnet, 12000, "spit_2");
    push(this.player.missile, 12000, "spit_4");
    return out.slice(0, 5);
  }

  private rescue() {
    this.rescueLock = true;
    this.clearToyFx();
    this.lastToy = null;
    const balloon = this.add.image(this.player.x, this.player.y - 120, "fx_balloon").setDepth(50).setScale(0.7);
    this.player.rescue(this.lastSafe.x, this.lastSafe.y - 10);
    this.cameras.main.flash(180, 255, 255, 255);
    sound.sfx("rescue");
    this.tweens.add({
      targets: balloon,
      y: this.player.y - 200,
      alpha: 0,
      duration: 900,
      onComplete: () => balloon.destroy(),
    });
    this.time.delayedCall(700, () => (this.rescueLock = false));
    this.popText(this.player.x, this.player.y - 120, "气球救援！", "#8fe8ff");
  }

  private win(_time: number) {
    if (this.won) return;
    this.won = true;
    sound.setFever(false);
    this.cameras.main.setZoom(1);
    this.pauseBtn?.setVisible(false);
    this.pauseMenu?.hide();
    this.player.endToy();
    this.clearToyFx();
    this.player.setVelocity(0, 0);
    this.player.setPose("idle");
    this.add.image(this.player.x, this.player.y - 40, "fx_cheer").setDepth(25).setScale(0.85);
    this.goalHint?.destroy();

    // 按小火车实际位置评星：越早冲线星越多
    const trainRatio = Phaser.Math.Clamp(this.train.x / this.goalX, 0, 1);
    const rank = trainRatio < 0.82 ? 3 : trainRatio < 0.96 ? 2 : 1;
    const save = recordRun({
      mode: "runner",
      scene: this.biomeId,
      stars: this.stars,
      coins: this.coins,
      rank,
    });
    const piggy = save.piggy;
    sound.sfx("win");

    const cardNames = this.build.cards.map((id) => cardById(id).name).join(" · ") || "无";
    const c = this.add.container(GAME_W / 2, GAME_H / 2).setScrollFactor(0).setDepth(2000);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x050916, 0.62).setOrigin(0.5);
    const panelG = this.add.graphics();
    drawGlassPanel(panelG, 0, 0, 620, 396, { radius: 24, border: UI_PALETTE.gold, borderAlpha: 0.65, borderWidth: 2 });

    const title = uiText(this, 0, -148, "冲线通关！", {
      fontSize: "40px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#2d1c00",
      strokeThickness: 6,
    }).setOrigin(0.5);

    c.add([dim, panelG, title]);

    // 逐颗弹性点亮星级评价
    for (let i = 0; i < 3; i++) {
      const lit = i < rank;
      const star = uiText(this, (i - 1) * 62, -78, lit ? "★" : "☆", {
        fontSize: "50px",
        color: lit ? "#ffd86b" : "#3a4b70",
        stroke: lit ? "#5c3b00" : "#15203b",
        strokeThickness: 4,
      })
        .setOrigin(0.5)
        .setScale(0.2);
      c.add(star);
      this.tweens.add({
        targets: star,
        scale: 1,
        duration: 340,
        delay: 140 + i * 160,
        ease: "Back.out",
      });
    }

    const detail = uiText(
      this,
      0,
      -4,
      `星星 ${this.stars}    ·    金币 ${this.coins}    ·    小火车 ${Math.min(100, Math.round(trainRatio * 100))}%`,
      { fontSize: "18px", fontStyle: "bold", color: "#f5f8ff" },
    ).setOrigin(0.5);

    const buildText = uiText(this, 0, 36, `本局构筑：${cardNames}`, {
      fontSize: "15px",
      color: "#9fd6ff",
    }).setOrigin(0.5);

    const piggyText = uiText(this, 0, 68, `存钱罐：★ ${piggy.stars}  ·  金币 ${piggy.coins}  ·  第 ${piggy.plays} 局`, {
      fontSize: "14px",
      color: "#ffd86b",
    }).setOrigin(0.5);

    const hint = uiText(this, 0, 102, "按 R 再来一局 · 按 B 换景观", {
      fontSize: "13px",
      color: UI_PALETTE.textMuted,
    }).setOrigin(0.5);

    const replayBtn = makeModernButton(this, -108, 152, {
      w: 186,
      h: 44,
      label: "再来一局",
      fill: 0x224b3a,
      hoverFill: 0x2b624b,
      accent: UI_PALETTE.mint,
      onClick: () => this.scene.restart({ biome: this.biomeId }),
    });
    const selectBtn = makeModernButton(this, 108, 152, {
      w: 186,
      h: 44,
      label: "换景观 →",
      fill: 0x1d2d57,
      hoverFill: 0x293f76,
      accent: UI_PALETTE.gold,
      onClick: () => this.scene.start("Select"),
    });

    c.add([detail, buildText, piggyText, hint, replayBtn.container, selectBtn.container]);
    c.setScale(0.92).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 240, ease: "Back.out" });

    // 兼容屏幕命中区域
    this.selectZone = new Phaser.Geom.Rectangle(GAME_W / 2 + 15, GAME_H / 2 + 130, 186, 44);

    for (let i = 0; i < 6; i++) {
      this.time.delayedCall(i * 180, () => {
        confettiBurst(
          this,
          this.player.x + Phaser.Math.Between(-220, 220),
          this.player.y - Phaser.Math.Between(90, 230),
          14,
        );
      });
    }
  }
}

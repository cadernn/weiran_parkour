import Phaser from "phaser";
import { GAME_H, GAME_W, GROUND_Y, PHYS } from "../config";
import { loadBiomeGame, midKey, skyKey, stripKey, tileKey, type BiomeId } from "../assets";
import { BIOME_ORDER, BIOMES, resolveBiomeEnv, type BiomeDef } from "../world/biomes";
import { CRITTER_TEX, SPIKE_TEX } from "../world/biomeEnemies";
import { BiomeEnvironment } from "../world/biomeEnvironment";
import {
  buildKirbyLevel,
  buildPlatformerLevel,
  type BlockContent,
  type Brick,
  type MovingPlatformSpawn,
  type PEnemy,
  type PLevel,
  type PPlatform,
  type PowerKind,
  type PlatformerLevelId,
  type QBlock,
  type KirbyLevelId,
  type StarBlock,
  type ToySpawn,
} from "../world/platformer";
import { Player, type InputState } from "../entities/Player";
import { Hud } from "../ui/Hud";
import { PauseMenu } from "../ui/PauseMenu";
import { installReducedFx } from "../systems/accessibility";
import { sound } from "../audio/sound";
import { recordRun } from "../systems/save";
import { TOYS, toyTex, type ToyId } from "../systems/toys";
import {
  confettiBurst,
  createAtmosphere,
  dustBurst,
  flashWhite,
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

const TOY_HINT: Record<ToyId, string> = {
  turtle: "龟壳护盾",
  boxDino: "自动喷火",
  catBalloon: "磁铁+滑翔",
  dinoBalloon: "低空飞行",
  bee: "多段跳",
  pig: "落地弹跳",
};

type BgPair = {
  sky: Phaser.GameObjects.Image[];
  mid: Phaser.GameObjects.Image[];
  skyW: number;
  midW: number;
};

type PickupKind = "coin" | "star" | "key" | "mushroom" | "fire" | "superstar";

const PICKUP_CFG: Record<PickupKind, { tex: string; scale: number }> = {
  coin: { tex: "it_1", scale: 0.15 },
  star: { tex: "it_0", scale: 0.18 },
  key: { tex: "it_3", scale: 0.2 },
  mushroom: { tex: "fp_7", scale: 0.32 },
  fire: { tex: "spit_5", scale: 0.22 },
  superstar: { tex: "it_0", scale: 0.24 },
};

/**
 * 横版闯关垂直切片：
 * 自由左右移动 + 跳跃 / 滑铲 + 踩怪 + 金币星星 + 检查点 + 钥匙门 + 3 星评价。
 */
export class PlatformerScene extends Phaser.Scene {
  private biomeId: BiomeId = "forest";
  private biome!: BiomeDef;
  private level!: PLevel;

  private player!: Player;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private pickups!: Phaser.Physics.Arcade.Group;
  private enemies!: Phaser.Physics.Arcade.Group;
  private bg!: BgPair;
  private hud!: Hud;

  private coins = 0;
  private coinsCollected = 0;
  private totalCoins = 0;
  private stars = 0;
  private totalStars = 0;
  private hasKey = false;
  private won = false;
  private hearts = 3;
  private maxHearts = 5;
  private respawn = new Phaser.Math.Vector2(120, GROUND_Y);
  private checkpoints: { x: number; y: number; flag: Phaser.GameObjects.Image; taken: boolean }[] = [];
  private doorHint?: Phaser.GameObjects.Text;
  private doorHintAt = 0;

  /** 方块与机关 */
  private blocks!: Phaser.Physics.Arcade.StaticGroup;
  private springs!: Phaser.Physics.Arcade.StaticGroup;
  private springCdAt = 0;
  private movingPlatforms: {
    spawn: MovingPlatformSpawn;
    image: Phaser.GameObjects.Image;
    body: Phaser.Physics.Arcade.StaticBody;
    prevX: number;
    prevY: number;
  }[] = [];
  private boss?: Phaser.Physics.Arcade.Image;
  private bossHp = 0;
  private bossMaxHp = 3;
  private bossName = "甲虫王";
  private bossHpText?: Phaser.GameObjects.Text;
  private bossBarrier?: Phaser.GameObjects.Rectangle;
  private bossBarrierBody?: Phaser.Physics.Arcade.StaticBody;
  private bossBarrierText?: Phaser.GameObjects.Text;

  /** 卡比能力 */
  private fireUntil = 0;
  private fireCdAt = 0;
  private floatUntil = 0;
  private starUntil = 0;
  private spinCdAt = 0;
  private fireballs: { obj: Phaser.GameObjects.Arc; dir: number; until: number }[] = [];

  /** 卡比模式：吸入 / 吐星 / 玩具变身 */
  private kirby = false;
  private kirbyLevel: KirbyLevelId = 1;
  private platformerLevel: PlatformerLevelId = 1;
  private tookDamage = false;
  private bossPhase = false;
  private paused = false;
  private biomeEnv?: BiomeEnvironment;
  private atmosphere?: AtmosphereHandle;
  private pauseMenu?: PauseMenu;
  private pauseBtn?: Phaser.GameObjects.Container;
  private autoPause?: () => void;
  private visibilityPause?: () => void;
  private inhaling = false;
  private spitCharge = 0;
  private suction?: Phaser.GameObjects.Graphics;
  private starShots: { obj: Phaser.GameObjects.Image; until: number }[] = [];
  private boxFireAt = 0;
  private toyAura?: Phaser.GameObjects.Arc;
  private combo = 0;
  private comboUntil = 0;
  private dashGhostAt = 0;

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private prevJumpDown = false;
  private prevActionDown = false;
  private prevDashDown = false;
  private touchLeft = false;
  private touchRight = false;
  private touchJump = false;
  private touchDown = false;
  private touchAction = false;
  private touchDash = false;
  private touchButtons: Phaser.GameObjects.Container[] = [];

  private tipText?: Phaser.GameObjects.Container;

  constructor() {
    super("Platformer");
  }

  init(data?: { biome?: BiomeId; kirby?: boolean; kirbyLevel?: number; platformerLevel?: number }) {
    const q = new URLSearchParams(location.search);
    const raw = data?.biome ?? q.get("biome");
    this.biomeId = raw && (BIOME_ORDER as string[]).includes(raw) ? (raw as BiomeId) : "forest";
    this.kirby = data?.kirby === true || q.get("mode") === "kirby";
    const rawLevel = Number(data?.kirbyLevel ?? data?.platformerLevel ?? q.get("level") ?? 1);
    const lvl: 1 | 2 | 3 = rawLevel === 2 || rawLevel === 3 ? rawLevel : 1;
    this.kirbyLevel = lvl;
    this.platformerLevel = lvl;
  }

  preload() {
    const id = this.biomeId;
    const missing = !this.textures.exists(stripKey(id)) || !this.textures.exists(tileKey(id, 0));
    if (!missing) return;

    const label = this.add
      .text(GAME_W / 2, GAME_H / 2 - 24, "加载关卡…", { fontFamily: FONT, fontSize: "20px", color: "#fff" })
      .setOrigin(0.5);
    const bar = this.add.graphics();
    this.load.on("progress", (v: number) => {
      bar.clear();
      bar.fillStyle(0x7fd8ff, 1).fillRoundedRect(GAME_W / 2 - 140, GAME_H / 2 + 8, 280 * v, 12, 6);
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
    this.biome = BIOMES[this.biomeId];
    this.level = this.kirby ? buildKirbyLevel(this.kirbyLevel) : buildPlatformerLevel(this.platformerLevel);
    this.totalCoins = this.level.coins.length;
    this.totalStars = this.level.stars.length;
    this.coins = 0;
    this.coinsCollected = 0;
    this.stars = 0;
    this.hasKey = false;
    this.won = false;
    this.tookDamage = false;
    this.hearts = 3;
    this.maxHearts = 5;
    this.doorHintAt = 0;
    this.prevJumpDown = false;
    this.prevActionDown = false;
    this.prevDashDown = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJump = false;
    this.touchDown = false;
    this.touchAction = false;
    this.touchDash = false;
    this.touchButtons = [];
    this.combo = 0;
    this.comboUntil = 0;
    this.dashGhostAt = 0;
    this.checkpoints = [];
    this.paused = false;
    this.pauseMenu = undefined;
    this.pauseBtn = undefined;
    this.inhaling = false;
    this.spitCharge = 0;
    this.starShots = [];
    this.boxFireAt = 0;
    this.suction = undefined;
    this.toyAura = undefined;
    this.springCdAt = 0;
    this.fireUntil = 0;
    this.fireCdAt = 0;
    this.floatUntil = 0;
    this.starUntil = 0;
    this.spinCdAt = 0;
    this.fireballs = [];
    this.movingPlatforms = [];
    this.bossHp = 0;
    this.bossMaxHp = 3;
    this.bossName = "甲虫王";
    this.bossPhase = false;
    this.bossHpText = undefined;
    this.bossBarrier = undefined;
    this.bossBarrierBody = undefined;
    this.bossBarrierText = undefined;
    this.boss = undefined;
    this.respawn.set(this.level.spawn.x, this.level.spawn.y);

    this.physics.world.setBounds(0, -400, this.level.width, GAME_H + 600);
    this.cameras.main.setBounds(0, 0, this.level.width, GAME_H);
    this.cameras.main.setBackgroundColor("#8fd0f0");

    this.createBackground();
    this.add
      .rectangle(0, GROUND_Y + 2, this.level.width, 420, this.biome.colors.underground)
      .setOrigin(0, 0)
      .setDepth(2);

    this.solids = this.physics.add.staticGroup();
    this.blocks = this.physics.add.staticGroup();
    this.springs = this.physics.add.staticGroup();
    this.pickups = this.physics.add.group({ allowGravity: false, immovable: true });
    this.enemies = this.physics.add.group();

    for (const g of this.level.grounds) this.addGround(g.x, g.w);
    for (const p of this.level.platforms) this.addPlatform(p);
    for (const q of this.level.qblocks) this.addQBlock(q);
    for (const b of this.level.bricks) this.addBrick(b);
    for (const b of this.level.starBlocks ?? []) this.addStarBlock(b);
    for (const s of this.level.springs) this.addSpring(s.x, s.y);

    this.player = new Player(this, this.level.spawn.x, this.level.spawn.y);
    this.player.controlMode = "free";
    this.player.setDepth(20);
    this.setupBiomeEnv();
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.enemies, this.solids);
    this.physics.add.collider(this.player, this.blocks, (_p, b) => {
      this.hitBlock(b as Phaser.GameObjects.Rectangle);
    });
    this.physics.add.collider(this.enemies, this.blocks);
    this.physics.add.overlap(this.player, this.springs, (_p, s) => {
      this.bounceSpring(s as Phaser.GameObjects.Rectangle);
    });
    for (const mp of this.level.movingPlatforms) this.addMovingPlatform(mp);

    this.cameras.main.startFollow(this.player, true, 0.16, 0.16);
    this.cameras.main.setDeadzone(120, 200);

    for (const c of this.level.coins) this.addPickup(c.x, c.y, "coin");
    for (const s of this.level.stars) this.addPickup(s.x, s.y, "star");
    if (this.level.key) this.addPickup(this.level.key.x, this.level.key.y, "key");

    for (const cp of this.level.checkpoints) {
      const flag = this.add.image(cp.x, GROUND_Y, "goal_0").setOrigin(0.5, 1).setScale(0.35).setDepth(8);
      this.add
        .text(cp.x, GROUND_Y - 76, "检查点", {
          fontFamily: FONT,
          fontSize: "13px",
          color: "#e8f0ff",
          backgroundColor: "#0d1730cc",
          padding: { x: 6, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(8);
      this.checkpoints.push({ x: cp.x, y: cp.y, flag, taken: false });
    }

    this.add.image(this.level.door.x, GROUND_Y, "goal_1").setOrigin(0.5, 1).setScale(0.55).setDepth(7);
    this.doorHint = this.add
      .text(
        this.level.door.x,
        GROUND_Y - 300,
        this.kirby || this.level.noKey ? "走进星之门！" : "需要金钥匙",
        {
          fontFamily: FONT,
          fontSize: "18px",
          color: "#ffe77a",
          stroke: "#3a2a00",
          strokeThickness: 4,
        },
      )
      .setOrigin(0.5)
      .setDepth(8);

    for (const sign of this.level.signs ?? []) {
      this.add
        .text(sign.x, sign.y, sign.text, {
          fontFamily: FONT,
          fontSize: "15px",
          color: sign.color ?? "#9fe6ff",
          backgroundColor: "#0d1730cc",
          padding: { x: 10, y: 5 },
        })
        .setOrigin(0.5)
        .setDepth(30);
    }

    for (const e of this.level.enemies) this.addEnemy(e);
    if (this.level.boss) this.addBoss(this.level.boss.x, this.level.boss.y);
    if (this.kirby) {
      this.spawnToyEnemies();
      this.suction = this.add.graphics().setDepth(19);
    }

    this.physics.add.overlap(this.player, this.pickups, (_p, obj) => {
      this.collectPickup(obj as Phaser.Physics.Arcade.Image);
    });
    this.physics.add.overlap(this.player, this.enemies, (_p, obj) => {
      this.touchEnemy(obj as Phaser.Physics.Arcade.Image);
    });

    this.hud = new Hud(this);
    this.hud.setTrainVisible(false);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys("A,D,LEFT,RIGHT,SPACE,W,UP,S,DOWN,J,K,SHIFT,R,B,N,ESC,P") as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;

    this.events.on("player:jump", this.onJumpFx, this);
    this.events.on("player:doublejump", this.onDoubleJumpFx, this);
    this.events.on("player:land", this.onLandFx, this);
    this.events.on("player:step", this.onStepFx, this);
    this.events.on("player:dash", this.onDashFx, this);
    this.events.once("shutdown", this.onShutdown, this);

    this.createTouchControls();
    this.setupPause();
    this.showTip(
      this.kirby
        ? "A/D 移动 · 空格跳 · Shift/K 冲刺 · 按住 J/吸 吸入玩具变身 · 松手吐星"
        : "A/D 移动 · 空格跳 · Shift/K 疾风冲刺 · J 旋转攻击 · 找金钥匙开门",
    );
    (window as any).__scene = this;
    (window as any).__platformer = this;
  }

  private onJumpFx = (x: number, y: number) => {
    sound.sfx("jump");
    dustBurst(this, x, y, { count: 5, color: 0xf4f0e4, spreadX: 26, rise: 14, scale: 0.28 });
  };
  private onDoubleJumpFx = (x: number, y: number) => {
    sound.sfx("doubleJump");
    ringWave(this, x, y - 8, { color: 0x8ef5ff, startScale: 0.16, endScale: 0.7, scaleYRatio: 0.42, duration: 260 });
    sparkBurst(this, x, y - 10, { count: 6, colors: [0xffffff, 0x7fd8ff, 0xffe77a], speed: 44, scale: 0.28 });
  };
  private onLandFx = (x: number, y: number, impact: number) => {
    if (impact > 0.28) {
      sound.sfx("land");
      dustBurst(this, x, y, {
        count: Math.round(4 + impact * 4),
        color: 0xf0ece0,
        spreadX: 26 + impact * 22,
        rise: 12 + impact * 10,
        scale: 0.24 + impact * 0.14,
      });
    }
  };
  private onStepFx = (x: number, y: number, sliding: boolean) => {
    dustBurst(this, x, y, {
      count: sliding ? 2 : 1,
      color: 0xeee8d8,
      spreadX: sliding ? 16 : 9,
      rise: 8,
      scale: sliding ? 0.23 : 0.17,
    });
  };
  private onDashFx = (x: number, y: number) => {
    sound.sfx("dash");
    ringWave(this, x, y - 44, { color: 0x6ee7ff, startScale: 0.18, endScale: 0.95, duration: 260 });
    sparkBurst(this, x, y - 44, { count: 8, colors: [0x6ee7ff, 0xffffff, 0xffe77a], speed: 58, scale: 0.34 });
  };

  private onShutdown() {
    this.atmosphere?.destroy();
    this.atmosphere = undefined;
    this.events.off("player:jump", this.onJumpFx, this);
    this.events.off("player:doublejump", this.onDoubleJumpFx, this);
    this.events.off("player:land", this.onLandFx, this);
    this.events.off("player:step", this.onStepFx, this);
    this.events.off("player:dash", this.onDashFx, this);
    if (this.autoPause) window.removeEventListener("blur", this.autoPause);
    if (this.visibilityPause) document.removeEventListener("visibilitychange", this.visibilityPause);
  }

  private setupBiomeEnv() {
    const q = new URLSearchParams(location.search);
    const env = resolveBiomeEnv(this.biome.env, q.get("env"));
    this.biomeEnv = new BiomeEnvironment(this, env, this.player, () => this.hurtPlayer());
  }

  private setupPause() {
    const help = this.kirby
      ? "A/D 移动 · 空格/↑ 跳\n按住 J / 吸 吸入 · 松手吐星\n踩到玩具也能吸收 / 切换能力"
      : "A/D 移动 · 空格/↑ 跳 · S/↓ 滑铲\nJ 旋转攻击 · 顶问号砖 · 找金钥匙";
    this.pauseMenu = new PauseMenu(this, {
      help,
      exitLabel: "关卡选择",
      onResume: () => this.setPaused(false),
      onRestart: () => {
        this.setPaused(false);
        this.restartLevel();
      },
      onExit: () => {
        this.setPaused(false);
        this.scene.start(this.kirby ? "KirbyLevelSelect" : "PlatformerLevelSelect", { biome: this.biomeId });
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
      if (!this.won && !this.paused) this.setPaused(true);
    };
    this.visibilityPause = () => {
      if (document.hidden) this.autoPause?.();
    };
    window.addEventListener("blur", this.autoPause);
    document.addEventListener("visibilitychange", this.visibilityPause);
  }

  private togglePause() {
    if (this.won) return;
    this.setPaused(!this.paused);
  }

  private setPaused(on: boolean) {
    if (this.paused === on) return;
    this.paused = on;
    if (on) {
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

  private createBackground() {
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
  }

  private updateBackground() {
    const scrollX = this.cameras.main.scrollX;
    const wrap = (v: number, w: number) => ((v % w) + w) % w;
    const skyOff = wrap(scrollX * 0.06, this.bg.skyW);
    const midOff = wrap(scrollX * 0.28, this.bg.midW);
    this.bg.sky[0].x = -skyOff;
    this.bg.sky[1].x = this.bg.skyW - skyOff;
    this.bg.mid[0].x = -midOff;
    this.bg.mid[1].x = this.bg.midW - midOff;
  }

  private addGround(x: number, w: number) {
    const body = this.add.rectangle(x + w / 2, GROUND_Y + 100, w, 200, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.solids.add(body);

    const b = this.biome;
    this.add.rectangle(x + w / 2, GROUND_Y + 100, w, 200, b.colors.dirt).setDepth(3);
    this.add
      .rectangle(x + w / 2, GROUND_Y + 20, w, 14, b.colors.dirtDark)
      .setDepth(3)
      .setAlpha(0.32);
    this.add
      .rectangle(x + w / 2, GROUND_Y + 66, w, 30, b.colors.dirtDark)
      .setDepth(3)
      .setAlpha(0.24);
    this.add
      .rectangle(x + w / 2, GROUND_Y + 122, w, 62, b.colors.underground)
      .setDepth(3)
      .setAlpha(0.42);
    this.add
      .rectangle(x + w / 2, GROUND_Y + 14, w, 6, 0x050914)
      .setDepth(4)
      .setAlpha(0.16);
    const stripTex = this.textures.get(stripKey(b.id)).getSourceImage() as HTMLImageElement;
    const sh = b.stripDisplayH;
    const sc = sh / stripTex.height;
    const strip = this.add
      .tileSprite(x, GROUND_Y - sh * 0.32, w, sh, stripKey(b.id))
      .setOrigin(0, 0)
      .setDepth(5)
      .setTileScale(sc);
    strip.tilePositionX = x / sc;

    const validDecos = b.decorations.filter((d) => this.textures.exists(d.key));
    for (let px = x + 90; px < x + w - 70; px += Phaser.Math.Between(220, 340)) {
      if (validDecos.length === 0) break;
      const deco = Phaser.Utils.Array.GetRandom(validDecos);
      this.add
        .image(px, GROUND_Y + 6, deco.key)
        .setOrigin(0.5, 1)
        .setScale(Phaser.Math.FloatBetween(deco.minScale, deco.maxScale))
        .setDepth(7);
    }
  }

  private addPlatform(p: PPlatform) {
    const body = this.add.rectangle(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.solids.add(body);
    this.add
      .image(p.x, p.y, tileKey(this.biomeId, this.biome.floatTile))
      .setOrigin(0, 0)
      .setDisplaySize(p.w, p.h + 18)
      .setDepth(6);
  }

  private addQBlock(q: QBlock) {
    const size = 42;
    const body = this.add.rectangle(q.x, q.y, size, size, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.blocks.add(body);
    const visual = this.add.image(q.x, q.y, "it_4").setDisplaySize(size - 2, size - 2).setDepth(15);
    body.setData("kind", "q");
    body.setData("content", q.content);
    body.setData("used", false);
    body.setData("visual", visual);
  }

  private addBrick(b: Brick) {
    const w = b.w ?? 42;
    const h = b.h ?? 34;
    const body = this.add.rectangle(b.x, b.y, w, h, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.blocks.add(body);
    const visual = this.add
      .image(b.x, b.y, tileKey(this.biomeId, this.biome.brickTile))
      .setDisplaySize(w, h)
      .setDepth(15);
    body.setData("kind", "brick");
    body.setData("visual", visual);
  }

  private addStarBlock(b: StarBlock) {
    const w = b.w ?? 42;
    const h = b.h ?? 34;
    const body = this.add.rectangle(b.x, b.y, w, h, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.blocks.add(body);
    const visual = this.add
      .image(b.x, b.y, tileKey(this.biomeId, this.biome.brickTile))
      .setDisplaySize(w, h)
      .setDepth(15)
      .setTint(0x9fe6ff);
    const overlay = this.add.image(b.x, b.y, "it_0").setDisplaySize(20, 20).setDepth(16);
    body.setData("kind", "starBlock");
    body.setData("visual", visual);
    body.setData("overlay", overlay);
  }

  private hitBlock(b: Phaser.GameObjects.Rectangle) {
    if (!b.active) return;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    const bb = b.body as Phaser.Physics.Arcade.StaticBody;
    // 从下方顶：头贴住方块底边（不同浏览器/帧率下 blocked.up 不一定同步）
    const headHit = pb.blocked.up || (Math.abs(pb.top - bb.bottom) <= 12 && pb.bottom > bb.bottom + 8);
    if (!headHit) return;
    const kind = b.getData("kind") as string;
    if (kind === "q") {
      if (b.getData("used")) return;
      b.setData("used", true);
      this.bumpBlock(b);
      const visual = b.getData("visual") as Phaser.GameObjects.Image;
      visual.setAlpha(0.45);
      this.spawnBlockContent(b);
    } else if (kind === "brick") {
      this.breakBrick(b);
    } else if (kind === "starBlock") {
      this.bumpBlock(b);
      this.popText(b.x, b.y - 50, "星墙：先吸小怪，再松手吐星", "#9fe6ff");
    }
  }

  private bumpBlock(b: Phaser.GameObjects.Rectangle) {
    const visual = b.getData("visual") as Phaser.GameObjects.Image;
    this.tweens.add({ targets: visual, y: visual.y - 7, duration: 90, yoyo: true, ease: "Quad.out" });
  }

  private spawnBlockContent(b: Phaser.GameObjects.Rectangle) {
    const content = b.getData("content") as BlockContent;
    const x = b.x;
    const y = b.y;
    if (content === "coin") {
      this.coins += 1;
      this.coinsCollected += 1;
      const c = this.add.image(x, y - 26, "it_1").setScale(0.16).setDepth(20);
      this.tweens.add({ targets: c, y: y - 70, alpha: 0, duration: 500, onComplete: () => c.destroy() });
      sound.sfx("coin");
      this.popText(x, y - 50, "+1", "#ffd166");
    } else {
      this.addPowerup(x, y - 54, content);
    }
  }

  private breakBrick(b: Phaser.GameObjects.Rectangle) {
    if (!b.active) return;
    const bx = b.x;
    const by = b.y;
    const visual = b.getData("visual") as Phaser.GameObjects.Image | undefined;
    visual?.destroy();
    b.destroy();
    hitstop(this, 28);
    this.burst(bx, by, "fx_1");
    sparkBurst(this, bx, by, { count: 8, colors: [0xffd166, 0xffb36b, 0xffffff], speed: 68 });
    this.coins += 1;
    this.coinsCollected += 1;
    sound.sfx("break");
    this.popText(bx, by - 20, "+1", "#ffd166");
  }

  private breakStarBlock(b: Phaser.GameObjects.Rectangle) {
    if (!b.active) return;
    const bx = b.x;
    const by = b.y;
    const visual = b.getData("visual") as Phaser.GameObjects.Image | undefined;
    const overlay = b.getData("overlay") as Phaser.GameObjects.Image | undefined;
    visual?.destroy();
    overlay?.destroy();
    b.destroy();
    hitstop(this, 36);
    ringWave(this, bx, by, { color: 0x9fe6ff, startScale: 0.18, endScale: 1.05 });
    sparkBurst(this, bx, by, { count: 12, colors: [0x9fe6ff, 0xffe77a, 0xffffff], speed: 84 });
    this.cameras.main.shake(100, 0.005);
    sound.sfx("break");
    this.popText(bx, by - 30, "星墙碎了！", "#9fe6ff", 1.12);
  }

  private addPowerup(x: number, y: number, kind: PowerKind) {
    // 关卡数据里的 star = 无敌星；拾取类型里叫 superstar，避免和普通收集星混淆
    const pickupKind: PickupKind = kind === "star" ? "superstar" : kind;
    const cfg = PICKUP_CFG[pickupKind];
    const img = this.physics.add.image(x, y, cfg.tex).setScale(cfg.scale).setDepth(16);
    const body = img.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(img.width * 0.4, img.width * 0.1, img.height * 0.1);
    img.setData("kind", pickupKind);
    this.pickups.add(img);
    this.tweens.add({ targets: img, y: y - 7, duration: 800, yoyo: true, repeat: -1, ease: "Sine.inOut" });
  }

  private addSpring(x: number, y: number) {
    const body = this.add.rectangle(x, y - 16, 76, 30, 0x000000, 0);
    this.physics.add.existing(body, true);
    this.springs.add(body);
    const visual = this.add.image(x, y, "fp_7").setOrigin(0.5, 1).setDisplaySize(72, 46).setDepth(9);
    body.setData("visual", visual);
  }

  private bounceSpring(s: Phaser.GameObjects.Rectangle) {
    const now = this.time.now;
    if (now < this.springCdAt) return;
    this.springCdAt = now + 420;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    if (pb.velocity.y < 0) return;
    this.player.popBounce(-950);
    const visual = s.getData("visual") as Phaser.GameObjects.Image;
    this.tweens.add({ targets: visual, scaleY: 0.65, duration: 90, yoyo: true, ease: "Quad.out" });
    sound.sfx("stomp");
    this.popText(s.x, s.y - 80, "弹！", "#ffd166");
    this.cameras.main.shake(80, 0.004);
  }

  private addMovingPlatform(mp: MovingPlatformSpawn) {
    const img = this.add
      .image(mp.x, mp.y, tileKey(this.biomeId, this.biome.floatTile))
      .setOrigin(0, 0)
      .setDisplaySize(mp.w, 34)
      .setDepth(6);
    const rect = this.add.rectangle(mp.x + mp.w / 2, mp.y + 17, mp.w, 34, 0x000000, 0);
    this.physics.add.existing(rect, true);
    this.solids.add(rect);
    const body = rect.body as Phaser.Physics.Arcade.StaticBody;
    this.movingPlatforms.push({ spawn: mp, image: img, body, prevX: mp.x, prevY: mp.y });
  }

  private updateMovingPlatforms(time: number) {
    for (const mp of this.movingPlatforms) {
      const s = mp.spawn;
      const x = s.x + (s.axis === "x" ? Math.sin((time / 1000) * s.speed) * s.range : 0);
      const y = s.y + (s.axis === "y" ? Math.sin((time / 1000) * s.speed) * s.range : 0);
      const dx = x - mp.prevX;
      const dy = y - mp.prevY;
      const rect = mp.body.gameObject as Phaser.GameObjects.Rectangle;
      rect.x = x + s.w / 2;
      rect.y = y + 17;
      mp.body.updateFromGameObject();
      mp.image.x = x;
      mp.image.y = y;
      const pb = this.player.body as Phaser.Physics.Arcade.Body;
      // 用上一帧位置做“扫过区域”判定：低帧率下一次位移很大时也能把玩家带上
      const sweptLeft = Math.min(mp.prevX, x) - 16;
      const sweptRight = Math.max(mp.prevX, x) + s.w + 16;
      const onTop =
        Math.abs(pb.bottom - mp.prevY) < 18 &&
        pb.velocity.y >= -20 &&
        this.player.x > sweptLeft &&
        this.player.x < sweptRight;
      if (onTop) {
        this.player.x += dx;
        if (dy < 0) this.player.y += dy;
      }
      mp.prevX = x;
      mp.prevY = y;
    }
  }

  private addBoss(x: number, y: number) {
    const def = this.level.boss;
    const toyBoss = this.kirby && def?.toy ? def.toy : null;
    const tex = toyBoss ? toyTex(toyBoss, 0) : "en_0";
    const boss = this.physics.add.image(x, y, tex).setScale(toyBoss ? 1.15 : 0.62).setDepth(14);
    const body = boss.body as Phaser.Physics.Arcade.Body;
    body.setSize(boss.width * 0.8, boss.height * 0.7);
    body.setOffset(boss.width * 0.1, boss.height * 0.25);
    boss.setData("kind", "boss");
    boss.setData("homeX", x);
    boss.setData("range", 130);
    boss.setData("dir", -1);
    this.enemies.add(boss);
    this.boss = boss;
    this.bossMaxHp = def?.hp ?? 3;
    this.bossName = def?.name ?? "甲虫王";
    this.bossHp = this.bossMaxHp;
    this.bossHpText = this.add
      .text(x, y - 80, this.bossHpLabel(), {
        fontFamily: FONT,
        fontSize: "16px",
        color: "#ffe77a",
        stroke: "#3a2a00",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(30);

    const bx = this.level.barrierX;
    if (bx) {
      const barrierH = this.kirby ? 520 : 260;
      const barrier = this.add
        .rectangle(bx, GROUND_Y - barrierH / 2, 28, barrierH, 0x3a2616)
        .setDepth(9)
        .setStrokeStyle(2, 0x9a7a3a);
      this.physics.add.existing(barrier, true);
      this.solids.add(barrier);
      this.bossBarrier = barrier;
      this.bossBarrierBody = barrier.body as Phaser.Physics.Arcade.StaticBody;
      this.bossBarrierText = this.add
        .text(bx, GROUND_Y - (this.kirby ? 200 : 290), `先打败${this.bossName}`, {
          fontFamily: FONT,
          fontSize: "18px",
          color: "#ffe77a",
          stroke: "#3a2a00",
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(30);
    }
  }

  private spawnToyEnemies() {
    const list: ToySpawn[] = this.level.toys ?? [];
    for (const t of list) {
      const img = this.physics.add.image(t.x, t.y, toyTex(t.toy, 0)).setScale(0.66).setDepth(13);
      const body = img.body as Phaser.Physics.Arcade.Body;
      body.setSize(img.width * 0.72, img.height * 0.72);
      body.setOffset(img.width * 0.14, img.height * 0.2);
      if (t.float) body.setAllowGravity(false);
      img.setData("kind", "toy");
      img.setData("toy", t.toy);
      img.setData("homeX", t.x);
      img.setData("homeY", t.y);
      img.setData("float", t.float);
      img.setData("t", Math.random() * 6);
      img.setData("dir", -1);
      this.enemies.add(img);
    }
  }

  private inInhaleRange(e: Phaser.Physics.Arcade.Image) {
    if (!this.kirby || !this.inhaling) return false;
    const dir = this.player.flipX ? -1 : 1;
    const forward = (e.x - this.player.x) * dir;
    return forward > -30 && forward < 195 && Math.abs(e.y - (this.player.y - 45)) < 105;
  }

  private inhalePull(delta: number) {
    const dir = this.player.flipX ? -1 : 1;
    const mouthX = this.player.x + dir * 20;
    const mouthY = this.player.y - 45;
    const speed = 430 * (delta / 1000);
    const list = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
    for (const e of list) {
      if (!e.active) continue;
      const kind = e.getData("kind") as string;
      if (kind === "boss") continue;
      if (!this.inInhaleRange(e)) continue;
      const dist = Phaser.Math.Distance.Between(e.x, e.y, mouthX, mouthY);
      if (dist < 44) {
        this.swallow(e);
        continue;
      }
      const angle = Phaser.Math.Angle.Between(e.x, e.y, mouthX, mouthY);
      e.x += Math.cos(angle) * speed;
      e.y += Math.sin(angle) * speed;
    }
  }

  private swallow(e: Phaser.Physics.Arcade.Image) {
    const kind = e.getData("kind") as string;
    if (kind === "toy") {
      this.absorbToy(e, false);
    } else {
      this.spitCharge = Math.min(3, this.spitCharge + 1);
      e.destroy();
      this.popText(this.player.x, this.player.y - 110, "吞下了！松手吐星", "#ffe77a");
      sound.sfx("power");
    }
  }

  private absorbToy(e: Phaser.Physics.Arcade.Image, bounce: boolean) {
    const toy = e.getData("toy") as ToyId;
    const def = TOYS[toy];
    e.destroy();
    this.player.activateToy(toy);
    this.player.triggerToyAction(500);
    if (bounce) this.player.popBounce(-560);
    this.popText(this.player.x, this.player.y - 120, `吸收 ${def.name}！${TOY_HINT[toy]}`, "#ffd1e6");
    this.cameras.main.flash(120, 255, 220, 240);
    sound.sfx("power");
  }

  private spitStar(time: number) {
    if (this.spitCharge <= 0) return;
    this.spitCharge -= 1;
    const dir = this.player.flipX ? -1 : 1;
    const star = this.add
      .image(this.player.x + dir * 28, this.player.y - 46, "it_0")
      .setScale(0.24)
      .setDepth(18);
    this.starShots.push({ obj: star, until: time + 720 });
    this.tweens.add({ targets: star, x: star.x + dir * 380, duration: 620, ease: "Linear", angle: 360 });
    sound.sfx("star");
    this.popText(this.player.x, this.player.y - 100, "吐星！", "#ffe77a");
  }

  private updateStarShots(time: number) {
    for (let i = this.starShots.length - 1; i >= 0; i--) {
      const shot = this.starShots[i];
      if (!shot.obj.active || time > shot.until) {
        if (shot.obj.active) shot.obj.destroy();
        this.starShots.splice(i, 1);
        continue;
      }
      let hit = false;
      const enemies = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
      for (const e of enemies) {
        if (!e.active || e.getData("kind") === "toy") continue;
        if (Math.abs(e.x - shot.obj.x) > 36 || Math.abs(e.y - shot.obj.y) > 42) continue;
        if (e.getData("kind") === "boss") this.damageBoss(1);
        else this.killEnemy(e);
        hit = true;
        break;
      }
      if (!hit) {
        const blocks = this.blocks.getChildren().slice() as Phaser.GameObjects.Rectangle[];
        for (const b of blocks) {
          if (!b.active) continue;
          const kind = b.getData("kind") as string;
          if (kind !== "brick" && kind !== "starBlock") continue;
          if (Math.abs(b.x - shot.obj.x) > 32 || Math.abs(b.y - shot.obj.y) > 32) continue;
          if (kind === "starBlock") this.breakStarBlock(b);
          else this.breakBrick(b);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.burst(shot.obj.x, shot.obj.y, "fx_0");
        shot.obj.destroy();
        this.starShots.splice(i, 1);
      }
    }
  }

  private applyToyAbilities(time: number) {
    const toy = this.player.activeToy;
    if (toy === "turtle") {
      if (!this.toyAura) {
        this.toyAura = this.add.circle(this.player.x, this.player.y - 50, 54, 0x7fd8ff, 0.1).setStrokeStyle(3, 0x7fd8ff, 0.9).setDepth(19);
      }
      this.toyAura.setPosition(this.player.x, this.player.y - 52);
      this.toyAura.setAlpha(0.55 + Math.sin(time / 130) * 0.25);
    } else if (this.toyAura) {
      this.toyAura.destroy();
      this.toyAura = undefined;
    }

    if ((toy === "boxDino" || this.fireUntil > time) && time > this.boxFireAt) {
      this.boxDinoFire(time);
    }
    if (toy === "catBalloon") this.attractPickups(280);
  }

  private boxDinoFire(time: number) {
    let target: Phaser.Physics.Arcade.Image | null = null;
    let best = 330;
    this.enemies.children.each((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (!e.active || e.getData("kind") === "boss" || e.getData("kind") === "toy") return true;
      const d = e.x - this.player.x;
      if (d > 20 && d < best) {
        best = d;
        target = e;
      }
      return true;
    });
    if (!target) return;
    this.boxFireAt = time + 800;
    const t = target as Phaser.Physics.Arcade.Image;
    const tx = t.x;
    const ty = t.y;
    const flame = this.add.circle(this.player.x + 32, this.player.y - 48, 9, 0xff6b2b, 1).setStrokeStyle(2, 0xffe066, 1).setDepth(18);
    this.tweens.add({
      targets: flame,
      x: tx,
      y: ty,
      scale: 2,
      alpha: 0.3,
      duration: 260,
      onComplete: () => {
        if (flame.active) flame.destroy();
      },
    });
    this.killEnemy(t);
    sound.sfx("missile");
  }

  private attractPickups(radius: number) {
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

  private drawSuction() {
    if (!this.suction) return;
    const g = this.suction;
    g.clear();
    if (!this.inhaling) return;
    const dir = this.player.flipX ? -1 : 1;
    const x = this.player.x;
    const y = this.player.y - 45;
    const now = this.time.now;
    // 多层柔和渐变风锥 + 动态流动气流线
    g.fillStyle(0x7fd8ff, 0.08);
    g.fillTriangle(x + dir * 10, y, x + dir * 195, y - 102, x + dir * 195, y + 102);
    g.fillStyle(0xffffff, 0.09);
    g.fillTriangle(x + dir * 10, y, x + dir * 145, y - 56, x + dir * 145, y + 56);

    for (let i = 0; i < 6; i++) {
      const phase = ((now / 320 + i / 6) % 1);
      const t = 1 - phase; // 从外往嘴里吸
      const dist = 24 + t * 165;
      const spread = (i - 2.5) * 28 * t;
      const px = x + dir * dist;
      const py = y + spread;
      const len = 18 + t * 24;
      g.lineStyle(2.2, i % 2 === 0 ? 0xffffff : 0x9fe6ff, (1 - Math.abs(t - 0.5) * 1.6) * 0.65);
      g.lineBetween(px, py, px - dir * len, py - spread * 0.16);
    }
  }

  private bossHpLabel() {
    return `${this.bossName} ${"❤".repeat(Math.max(0, this.bossHp))}`;
  }

  private damageBoss(n = 1) {
    if (!this.boss || !this.boss.active) return;
    const bx = this.boss.x;
    const by = this.boss.y;
    this.bossHp -= n;
    this.bossHpText?.setVisible(false);
    flashWhite(this, this.boss, 100);
    hitstop(this, 52);
    ringWave(this, bx, by, { color: 0xff9d9d, startScale: 0.25, endScale: 1.5, duration: 360 });
    sparkBurst(this, bx, by, { count: 12, colors: [0xffe77a, 0xff7b89, 0xffffff], speed: 86 });
    this.tweens.add({ targets: this.boss, scaleY: this.boss.scaleY * 0.82, duration: 85, yoyo: true });

    if (this.kirby && this.kirbyLevel === 3 && !this.bossPhase && this.bossHp > 0 && this.bossHp <= Math.ceil(this.bossMaxHp / 2)) {
      this.bossPhase = true;
      this.boss.setTint(0xff9d9d);
      ringWave(this, bx, by, { color: 0xff4066, startScale: 0.3, endScale: 2.2, duration: 480 });
      this.popText(bx, by - 105, "盒龙王暴走了！", "#ff7b89", 1.25);
      this.cameras.main.shake(260, 0.012);
      sound.sfx("fever");
    }
    if (this.bossHp <= 0) {
      hitstop(this, 75);
      this.boss.destroy();
      this.boss = undefined;
      this.bossHpText?.destroy();
      this.bossHpText = undefined;
      this.bossBarrier?.destroy();
      this.bossBarrier = undefined;
      this.bossBarrierBody = undefined;
      this.bossBarrierText?.destroy();
      this.bossBarrierText = undefined;
      confettiBurst(this, bx, by - 20, 26);
      ringWave(this, bx, by, { color: 0xffe77a, startScale: 0.25, endScale: 2.6, duration: 540 });
      this.addPowerup(bx, by - 40, "star");
      this.coins += 5;
      this.coinsCollected += 5;
      this.popText(bx, by - 80, `${this.bossName}被打败！`, "#ffe77a", 1.3);
      this.cameras.main.flash(220, 255, 240, 180);
      sound.sfx("win");
    } else {
      this.popText(bx, by - 70, `还剩 ${this.bossHp} 血！`, "#ffe77a", 1.12);
      sound.sfx("stomp");
    }
  }

  private updateBoss() {
    if (!this.boss || !this.boss.active) return;
    const boss = this.boss;
    const body = boss.body as Phaser.Physics.Arcade.Body;
    const home = boss.getData("homeX") as number;
    const range = boss.getData("range") as number;
    let dir = boss.getData("dir") as number;
    if (boss.x > home + range) dir = -1;
    if (boss.x < home - range) dir = 1;
    if (body.blocked.left) dir = 1;
    if (body.blocked.right) dir = -1;
    boss.setData("dir", dir);
    boss.setVelocityX(dir * (this.bossPhase ? 145 : 84));
    boss.setFlipX(dir > 0);
    this.bossHpText?.setPosition(boss.x, boss.y - 80);
  }

  private updateFireballs(time: number) {
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      if (!fb.obj.active || time > fb.until) {
        if (fb.obj.active) fb.obj.destroy();
        this.fireballs.splice(i, 1);
        continue;
      }
      let hit = false;
      const list = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
      for (const e of list) {
        if (!e.active) continue;
        if (Math.abs(e.x - fb.obj.x) > 34 || Math.abs(e.y - fb.obj.y) > 40) continue;
        if (e.getData("kind") === "boss") this.damageBoss(1);
        else this.killEnemy(e);
        hit = true;
        break;
      }
      if (!hit) {
        const blocks = this.blocks.getChildren().slice() as Phaser.GameObjects.Rectangle[];
        for (const b of blocks) {
          if (!b.active) continue;
          if (Math.abs(b.x - fb.obj.x) > 30 || Math.abs(b.y - fb.obj.y) > 30) continue;
          if (b.getData("kind") === "brick") this.breakBrick(b);
          hit = true;
          break;
        }
      }
      if (hit) {
        this.burst(fb.obj.x, fb.obj.y, "fx_2");
        fb.obj.destroy();
        this.fireballs.splice(i, 1);
      }
    }
  }

  private killEnemy(e: Phaser.Physics.Arcade.Image) {
    if (!e.active) return;
    const ex = e.x;
    const ey = e.y;
    const tex = e.texture.key;
    const sc = e.scaleX;
    hitstop(this, 36);
    ringWave(this, ex, ey, { color: 0xffe77a, startScale: 0.16, endScale: 0.9, duration: 280 });
    sparkBurst(this, ex, ey, { count: 9, colors: [0xffe77a, 0xffffff, 0xff9ecb], speed: 72 });
    const ghost = this.add.image(ex, ey, tex).setScale(sc).setTintFill(0xffffff).setDepth(26);
    this.tweens.add({
      targets: ghost,
      x: ex + (this.player.flipX ? -75 : 75),
      y: ey - 70,
      angle: 220,
      scale: sc * 0.35,
      alpha: 0,
      duration: 300,
      ease: "Cubic.out",
      onComplete: () => ghost.destroy(),
    });
    this.coins += 1;
    sound.sfx("stomp");
    e.destroy();
  }

  private shootFire(time: number) {
    if (time < this.fireCdAt) return;
    this.fireCdAt = time + 420;
    const dir = this.player.flipX ? -1 : 1;
    const x = this.player.x + dir * 30;
    const y = this.player.y - 46;
    const fb = this.add.circle(x, y, 9, 0xff6b2b, 1).setStrokeStyle(2, 0xffe066, 1).setDepth(18);
    this.fireballs.push({ obj: fb, dir, until: time + 760 });
    this.tweens.add({ targets: fb, x: x + dir * 360, duration: 620, ease: "Linear" });
    this.burst(x, y, "fx_4");
    sound.sfx("missile");
  }

  private spinAttack(time: number) {
    if (time < this.spinCdAt) return;
    this.spinCdAt = time + 900;
    const ring = this.add
      .circle(this.player.x, this.player.y - 42, 30, 0xffffff, 0.08)
      .setStrokeStyle(4, 0x9fe6ff, 0.95)
      .setDepth(19);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
    sound.sfx("power");
    this.cameras.main.shake(90, 0.004);

    const list = this.enemies.getChildren().slice() as Phaser.Physics.Arcade.Image[];
    for (const e of list) {
      if (!e.active) continue;
      if (Math.abs(e.x - this.player.x) > 105) continue;
      if (e.getData("kind") === "boss") this.damageBoss(1);
      else this.killEnemy(e);
    }
    const blocks = this.blocks.getChildren().slice() as Phaser.GameObjects.Rectangle[];
    for (const b of blocks) {
      if (!b.active || b.getData("kind") !== "brick") continue;
      if (Math.abs(b.x - this.player.x) < 100) this.breakBrick(b);
    }
  }

  private loseHeart(): boolean {
    this.tookDamage = true;
    this.hearts -= 1;
    if (this.hearts <= 0) {
      this.hearts = 3;
      this.popText(this.player.x, this.player.y - 110, "体力耗尽，回检查点", "#ff9d9d");
      return true;
    }
    this.popText(this.player.x, this.player.y - 110, "❤ -1", "#ff9d9d");
    return false;
  }

  private hurtPlayer() {
    if (this.won || this.starUntil > this.time.now) return;
    if (this.player.isShielded) return;
    if (this.player.stumble()) {
      sound.sfx("hit");
      this.cameras.main.shake(160, 0.008);
      this.burst(this.player.x, this.player.y - 70, "fx_6");
      const depleted = this.loseHeart();
      if (depleted) this.time.delayedCall(220, () => this.respawnPlayer());
    }
  }

  private addPickup(x: number, y: number, kind: PickupKind) {
    const cfg = PICKUP_CFG[kind];
    const img = this.physics.add.image(x, y, cfg.tex).setScale(cfg.scale).setDepth(14);
    const body = img.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(img.width * 0.4, img.width * 0.1, img.height * 0.1);
    img.setData("kind", kind);
    this.pickups.add(img);
    this.tweens.add({
      targets: img,
      y: y - 7,
      duration: 850 + Math.random() * 250,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
  }

  private collectPickup(obj: Phaser.Physics.Arcade.Image) {
    const kind = obj.getData("kind") as PickupKind;
    const px = obj.x;
    const py = obj.y;
    obj.destroy();
    const now = this.time.now;
    this.combo = now < this.comboUntil ? this.combo + 1 : 1;
    this.comboUntil = now + 2600;
    const pitchStep = Math.min(7, Math.floor(this.combo / 2));

    if (kind === "coin") {
      this.coins += 1;
      this.coinsCollected += 1;
      sparkBurst(this, px, py, { count: 5, colors: [0xffd166, 0xffffff], speed: 42, scale: 0.28 });
      this.popText(px, py, "+1", "#ffd166");
      sound.sfx("coin", pitchStep);
    } else if (kind === "star") {
      this.stars += 1;
      if (this.kirby) this.spitCharge = Math.min(3, this.spitCharge + 1);
      sparkBurst(this, px, py, { count: 7, colors: [0xffe77a, 0x7fd8ff, 0xffffff], speed: 56, scale: 0.34 });
      flyToHud(this, px, py, 36, 30, "it_0", 0.16);
      this.popText(px, py, this.kirby ? "+1 星 · 吐星+1" : "+1 星", "#ffe77a", 1.1);
      sound.sfx("star", pitchStep);
    } else if (kind === "key") {
      this.hasKey = true;
      this.doorHint?.setText("钥匙到手，去开门！");
      ringWave(this, px, py, { color: 0xffe77a, startScale: 0.2, endScale: 1.3 });
      sparkBurst(this, px, py, { count: 14, colors: [0xffe77a, 0x8ff5c8, 0xffffff], speed: 82 });
      this.popText(px, py, "金钥匙到手！", "#8ff5c8", 1.25);
      this.cameras.main.flash(160, 255, 245, 180);
      sound.sfx("power");
    } else if (kind === "mushroom") {
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
      ringWave(this, px, py, { color: 0xff9ecb, startScale: 0.2, endScale: 1.1 });
      this.popText(px, py, "蘑菇！❤ +1", "#ff9ecb", 1.15);
      this.cameras.main.flash(100, 255, 220, 220);
      sound.sfx("power");
    } else if (kind === "fire") {
      this.fireUntil = this.time.now + 18000;
      ringWave(this, px, py, { color: 0xffb36b, startScale: 0.2, endScale: 1.1 });
      this.popText(px, py, "火焰能力！按 J / 技 发射", "#ffb36b", 1.15);
      this.cameras.main.flash(120, 255, 200, 120);
      sound.sfx("power");
    } else if (kind === "superstar") {
      this.starUntil = this.time.now + 8000;
      this.player.shieldUntil = Math.max(this.player.shieldUntil, this.starUntil);
      ringWave(this, px, py, { color: 0xffe77a, startScale: 0.2, endScale: 1.4 });
      confettiBurst(this, px, py, 12);
      this.popText(px, py, "无敌星！", "#ffe77a", 1.25);
      this.cameras.main.flash(160, 255, 250, 180);
      sound.sfx("fever");
    }
  }

  private addEnemy(e: PEnemy) {
    const isSpike = e.kind === "spike";
    const isPigeon = e.kind === "pigeon";
    const critter = e.kind === "critter" ? CRITTER_TEX[this.biomeId] : null;
    const spike = isSpike ? SPIKE_TEX[this.biomeId] : null;
    const tex = spike ? spike.tex : critter ? critter.tex : isPigeon ? "en_1" : "en_0";
    const scale = spike ? spike.scale : critter ? critter.scale : isPigeon ? 0.3 : 0.28;

    const img = this.physics.add.image(e.x, e.y, tex).setScale(scale).setDepth(12);
    const body = img.body as Phaser.Physics.Arcade.Body;
    if (isSpike) {
      img.y = GROUND_Y - img.displayHeight / 2 + 2;
      body.setSize(img.width * 0.7, img.height * 0.5);
      body.setOffset(img.width * 0.15, img.height * 0.48);
      body.setAllowGravity(false);
    } else {
      body.setSize(img.width * 0.7, img.height * 0.6);
      body.setOffset(img.width * 0.15, img.height * 0.35);
      if (isPigeon) body.setAllowGravity(false);
    }
    img.setData("kind", e.kind);
    img.setData("homeX", e.x);
    img.setData("homeY", e.y);
    img.setData("range", e.range ?? 120);
    img.setData("dir", -1);
    img.setData("t", Math.random() * 6);
    if (critter) img.setData("speed", critter.speed);
    this.enemies.add(img);
  }

  private updateEnemies(delta: number) {
    this.enemies.children.each((child) => {
      const e = child as Phaser.Physics.Arcade.Image;
      if (!e.active) return true;
      if (e.y > GAME_H + 120) {
        e.destroy();
        return true;
      }
      const kind = e.getData("kind") as string;
      if (kind === "spike" || kind === "boss") return true;
      const body = e.body as Phaser.Physics.Arcade.Body;
      const home = e.getData("homeX") as number;
      const range = e.getData("range") as number;
      if (kind === "toy") {
        if (this.inInhaleRange(e)) {
          e.setVelocity(0, 0);
          return true;
        }
        const t = (e.getData("t") as number) + delta / 500;
        e.setData("t", t);
        if (e.getData("float")) {
          e.setVelocity(0, 0);
          e.x = home + Math.sin(t * 0.85) * 45;
          e.y = (e.getData("homeY") as number) + Math.sin(t * 2) * 16;
          e.setFlipX(true);
        } else {
          let dir = e.getData("dir") as number;
          if (e.x > home + 60) dir = -1;
          if (e.x < home - 60) dir = 1;
          if (body.blocked.left) dir = 1;
          if (body.blocked.right) dir = -1;
          e.setData("dir", dir);
          e.setVelocityX(dir * 28);
          e.setFlipX(dir > 0);
        }
        return true;
      }
      if (kind === "pigeon") {
        if (this.inInhaleRange(e)) return true;
        const t = (e.getData("t") as number) + delta / 500;
        e.setData("t", t);
        e.setVelocity(0, 0);
        e.x = home + Math.sin(t * 0.8) * range;
        e.y = (e.getData("homeY") as number) + Math.sin(t * 2) * 22;
        e.setFlipX(true);
        return true;
      }
      let dir = e.getData("dir") as number;
      if (e.x > home + range) dir = -1;
      if (e.x < home - range) dir = 1;
      if (body.blocked.left) dir = 1;
      if (body.blocked.right) dir = -1;
      e.setData("dir", dir);
      const speed = kind === "critter" ? ((e.getData("speed") as number) ?? 30) : 62;
      e.setVelocityX(dir * speed * (delta / 16.6));
      e.setFlipX(dir > 0);
      return true;
    });
  }

  private touchEnemy(e: Phaser.Physics.Arcade.Image) {
    if (this.won || this.player.isStumbling) return;
    if (!e.active) return;
    const kind = e.getData("kind") as string;
    // 正在吸气时碰到小怪不算受伤，交给吸入判定；Boss 不能吸，仍然会撞伤
    if (this.kirby && this.inhaling && kind !== "boss") return;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    const eb = e.body as Phaser.Physics.Arcade.Body;
    const stomp = pb.velocity.y > 0 && pb.bottom <= eb.top + 18;
    const superOn = this.starUntil > this.time.now;
    const toy = this.player.toyActive ? this.player.toy : null;
    if (this.kirby && toy && (toy === "turtle" || toy === "boxDino" || toy === "dinoBalloon")) {
      // 变身状态碰到玩具不误伤，踩到则切换能力
      if (kind === "toy") {
        if (stomp) this.absorbToy(e, true);
        return;
      }
      if (kind === "boss") this.damageBoss(1);
      else this.killEnemy(e);
      this.player.popBounce(-500);
      return;
    }

    if (kind === "boss") {
      if (superOn) {
        this.damageBoss(1);
        this.player.popBounce(-500);
        return;
      }
      if (stomp) {
        this.damageBoss(1);
        this.player.popBounce(-540);
        return;
      }
      this.hurtPlayer();
      return;
    }

    if (kind === "pigeon") {
      if (stomp) {
        this.killEnemy(e);
        this.player.popBounce(-520);
        this.floatUntil = this.time.now + 15000;
        this.popText(this.player.x, this.player.y - 110, "浮空能力！按住跳滑翔", "#9fe6ff");
        this.cameras.main.flash(120, 200, 240, 255);
        sound.sfx("power");
        return;
      }
      if (superOn) {
        this.killEnemy(e);
        this.player.popBounce(-500);
        return;
      }
      this.hurtPlayer();
      return;
    }

    // 卡比模式：踩到玩具也能直接吸收/切换能力
    if (this.kirby && kind === "toy" && stomp) {
      this.absorbToy(e, true);
      return;
    }

    if (superOn) {
      this.killEnemy(e);
      this.player.popBounce(-500);
      return;
    }

    // 踩怪：下落中且脚底在敌人头顶附近
    if (kind !== "spike" && stomp) {
      const ex = e.x;
      const ey = e.y;
      this.killEnemy(e);
      this.player.popBounce(-560);
      this.popText(ex, ey - 10, "踩扁！+1", "#ffd166", 1.12);
      this.cameras.main.shake(80, 0.005);
      return;
    }

    this.hurtPlayer();
  }

  update(time: number, delta: number) {
    if (this.won) {
      const lvl = this.kirby ? this.kirbyLevel : this.platformerLevel;
      if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.restartLevel();
      else if (Phaser.Input.Keyboard.JustDown(this.keys.B)) {
        this.scene.start(this.kirby ? "KirbyLevelSelect" : "PlatformerLevelSelect", { biome: this.biomeId });
      } else if (Phaser.Input.Keyboard.JustDown(this.keys.N) && lvl < 3) {
        if (this.kirby) this.startKirbyLevel((this.kirbyLevel + 1) as KirbyLevelId);
        else this.startPlatformerLevel((this.platformerLevel + 1) as PlatformerLevelId);
      }
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keys.ESC) || Phaser.Input.Keyboard.JustDown(this.keys.P)) {
      this.togglePause();
      return;
    }
    if (this.paused) return;

    const k = this.keys;
    const left = k.A.isDown || k.LEFT.isDown || this.touchLeft;
    const right = k.D.isDown || k.RIGHT.isDown || this.touchRight;
    const jumpDown = k.SPACE.isDown || k.W.isDown || k.UP.isDown || this.touchJump;
    const jumpPressed = (jumpDown && !this.prevJumpDown) || Phaser.Input.Keyboard.JustDown(k.SPACE);
    this.prevJumpDown = jumpDown;
    const slideDown = k.S.isDown || k.DOWN.isDown || this.touchDown;
    const actionDown = k.J.isDown || this.touchAction;
    const actionPressed = (actionDown && !this.prevActionDown) || Phaser.Input.Keyboard.JustDown(k.J);
    const actionReleased = this.prevActionDown && !actionDown;
    this.prevActionDown = actionDown;

    const dashDown = k.SHIFT.isDown || k.K.isDown || this.touchDash;
    const dashPressed =
      (dashDown && !this.prevDashDown) ||
      Phaser.Input.Keyboard.JustDown(k.SHIFT) ||
      Phaser.Input.Keyboard.JustDown(k.K);
    this.prevDashDown = dashDown;

    const input: InputState = {
      jumpPressed,
      jumpDown,
      slideDown,
      moveX: right ? 1 : left ? -1 : 0,
      dashPressed,
    };
    this.player.tick(delta, input);
    this.biomeEnv?.update(jumpDown, delta);
    this.atmosphere?.update(delta, this.player.isDashing || this.starUntil > time);

    // 冲刺 / 无敌星幻影残影
    if ((this.player.isDashing || this.starUntil > time) && time >= this.dashGhostAt) {
      this.dashGhostAt = time + 48;
      spawnAfterimage(this, this.player, this.starUntil > time ? 0xffe77a : 0x6ee7ff, 0.42);
    }

    // 卡比浮空：按住跳时慢慢下降
    if (this.floatUntil > time && !this.player.onGround && jumpDown) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      if (body.velocity.y > 35) body.setVelocityY(35);
    }

    if (this.kirby) {
      // 卡比模式：按住吸气，松手吐星
      this.inhaling = actionDown;
      if (actionReleased && this.spitCharge > 0) this.spitStar(time);
      this.applyToyAbilities(time);
      this.updateStarShots(time);
      this.drawSuction();
    } else {
      this.inhaling = false;
      // 横版闯关：有火焰能力就发火球，否则旋转攻击
      if (actionPressed) {
        if (this.fireUntil > time) this.shootFire(time);
        else this.spinAttack(time);
      }
    }

    this.updateBackground();
    this.updateMovingPlatforms(time);
    this.updateEnemies(delta);
    if (this.kirby && this.inhaling) this.inhalePull(delta);
    this.updateBoss();
    this.updateFireballs(time);

    // 掉坑：扣一颗心，回到检查点
    if (this.player.y > GAME_H + 120) {
      this.loseHeart();
      this.respawnPlayer();
    }

    // 检查点
    for (const cp of this.checkpoints) {
      if (!cp.taken && this.player.x >= cp.x - 12) {
        cp.taken = true;
        this.respawn.set(cp.x, cp.y);
        cp.flag.setTint(0x8fffb0);
        this.cameras.main.flash(160, 180, 255, 210);
        sound.sfx("power");
        this.popText(cp.x, GROUND_Y - 100, "检查点！", "#8ff5c8");
      }
    }

    // 门
    const door = this.level.door;
    if (this.player.x > door.x - 60 && this.player.y > GROUND_Y - 140) {
      if (this.kirby || this.level.noKey || this.hasKey) this.complete();
      else if (time > this.doorHintAt) {
        this.doorHintAt = time + 2500;
        this.popText(this.player.x, this.player.y - 110, "先找到金钥匙！", "#ffe77a");
      }
    }

    const powerups: { icon: string; ratio: number }[] = [];
    if (this.player.toyActive && this.player.toy) {
      const def = TOYS[this.player.toy];
      powerups.push({ icon: toyTex(def.id, 0), ratio: (this.player.toyUntil - time) / def.duration });
    }
    if (this.fireUntil > time) powerups.push({ icon: "spit_5", ratio: (this.fireUntil - time) / 18000 });
    if (this.floatUntil > time) powerups.push({ icon: "en_1", ratio: (this.floatUntil - time) / 15000 });
    if (this.starUntil > time) powerups.push({ icon: "it_0", ratio: (this.starUntil - time) / 8000 });

    const showBossHud =
      this.boss && this.boss.active && this.bossHp > 0 && Math.abs(this.player.x - this.boss.x) < 720;
    if (this.bossHpText) this.bossHpText.setVisible(!showBossHud);

    this.hud.update({
      stars: this.stars,
      coins: this.coins,
      progress: this.player.x / this.level.width,
      trainProgress: 0,
      powerups,
      cards: [],
      stage:
        `${this.biome.name} · ${this.level.name} · ${"❤".repeat(this.hearts)}` +
        (this.kirby && this.spitCharge > 0 ? ` · 吐星×${this.spitCharge}` : "") +
        (this.kirby || this.level.noKey ? " · 星之门" : ` · 钥匙 ${this.hasKey ? "✓" : "—"}`),
      boss: showBossHud
        ? { name: this.bossName, hp: this.bossHp, maxHp: this.bossMaxHp, enraged: this.bossPhase }
        : undefined,
    });
  }

  private respawnPlayer() {
    const x = this.respawn.x;
    const y = this.respawn.y;
    const balloon = this.add.image(this.player.x, Math.min(this.player.y, GAME_H - 80), "fx_balloon").setDepth(50).setScale(0.6);
    this.player.rescue(x, y - 10);
    this.cameras.main.flash(180, 255, 255, 255);
    sound.sfx("rescue");
    this.tweens.add({
      targets: balloon,
      y: balloon.y - 120,
      alpha: 0,
      duration: 800,
      onComplete: () => balloon.destroy(),
    });
    this.popText(x, y - 110, "回到检查点", "#8fe8ff");
  }

  private complete() {
    if (this.won) return;
    this.won = true;
    this.pauseBtn?.setVisible(false);
    this.pauseMenu?.hide();
    this.player.setVelocity(0, 0);
    this.player.setPose("idle");
    this.touchButtons.forEach((b) => b.setVisible(false));
    this.doorHint?.setVisible(false);
    this.tipText?.destroy();
    sound.sfx("win");

    const rank =
      this.coinsCollected >= this.totalCoins ? 3 : this.coinsCollected >= Math.ceil(this.totalCoins * 0.6) ? 2 : 1;
    const mode = this.kirby ? "kirby" : "platformer";
    const level = this.kirby ? this.kirbyLevel : this.platformerLevel;
    const sceneKey = this.kirby
      ? `kirby-${this.biomeId}-k${this.kirbyLevel}`
      : `platformer-${this.biomeId}-p${this.platformerLevel}`;
    const medals = 1 | (this.stars >= this.totalStars ? 2 : 0) | (this.tookDamage ? 0 : 4);
    recordRun({
      mode,
      scene: sceneKey,
      stars: this.stars,
      coins: this.coins,
      rank,
      medals,
    });

    const c = this.add.container(GAME_W / 2, GAME_H / 2).setScrollFactor(0).setDepth(3000);
    const dim = this.add.rectangle(0, 0, GAME_W, GAME_H, 0x050916, 0.62).setOrigin(0.5);
    const panelG = this.add.graphics();
    drawGlassPanel(panelG, 0, 0, 640, 384, { radius: 24, border: UI_PALETTE.gold, borderAlpha: 0.65, borderWidth: 2 });

    const titleText = this.kirby
      ? this.kirbyLevel === 3
        ? "全部通关！"
        : `K-${this.kirbyLevel} 通关！`
      : this.platformerLevel === 3
        ? "全部通关！"
        : `1-${this.platformerLevel} 通关！`;
    const title = uiText(this, 0, -138, titleText, {
      fontSize: "38px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#2d1c00",
      strokeThickness: 6,
    }).setOrigin(0.5);
    c.add([dim, panelG, title]);

    for (let i = 0; i < 3; i++) {
      const lit = i < rank;
      const star = uiText(this, (i - 1) * 60, -70, lit ? "★" : "☆", {
        fontSize: "48px",
        color: lit ? "#ffd86b" : "#3a4b70",
        stroke: lit ? "#5c3b00" : "#15203b",
        strokeThickness: 4,
      })
        .setOrigin(0.5)
        .setScale(0.2);
      c.add(star);
      this.tweens.add({ targets: star, scale: 1, duration: 320, delay: 120 + i * 150, ease: "Back.out" });
    }

    const detail = uiText(
      this,
      0,
      -4,
      `金币 ${this.coinsCollected} / ${this.totalCoins}    ·    星星 ${this.stars} / ${this.totalStars}`,
      { fontSize: "18px", fontStyle: "bold", color: "#f5f8ff" },
    ).setOrigin(0.5);

    const medalDefs = [
      { bit: 1, label: "过关奖章", icon: "✓" },
      { bit: 2, label: "全星收集", icon: "★" },
      { bit: 4, label: "无伤完美", icon: "♥" },
    ];
    medalDefs.forEach((m, i) => {
      const got = Boolean(medals & m.bit);
      const mx = (i - 1) * 142;
      const pill = this.add.graphics();
      pill.fillStyle(got ? 0x263f2c : 0x16223e, 0.92).fillRoundedRect(mx - 58, 22, 116, 30, 15);
      pill.lineStyle(1.4, got ? UI_PALETTE.mint : 0x4b5c82, got ? 0.9 : 0.4).strokeRoundedRect(mx - 58, 22, 116, 30, 15);
      const txt = uiText(this, mx, 37, `${m.icon} ${m.label}`, {
        fontSize: "12px",
        fontStyle: "bold",
        color: got ? "#9ef7c8" : "#7e90b5",
      }).setOrigin(0.5);
      c.add([pill, txt]);
    });

    const hintText = level < 3 ? "按 N 下一关 · R 重玩本关 · B 选关" : "按 R 重玩本关 · B 选关";
    const hint = uiText(this, 0, 76, hintText, { fontSize: "13px", color: UI_PALETTE.textMuted }).setOrigin(0.5);
    c.add([detail, hint]);

    const btnY = 134;
    const levelSelectScene = this.kirby ? "KirbyLevelSelect" : "PlatformerLevelSelect";
    if (level < 3) {
      c.add(
        this.makeResultButton(-192, btnY, "下一关 →", 0x224b3a, UI_PALETTE.mint, () => {
          if (this.kirby) this.startKirbyLevel((this.kirbyLevel + 1) as KirbyLevelId);
          else this.startPlatformerLevel((this.platformerLevel + 1) as PlatformerLevelId);
        }),
      );
      c.add(this.makeResultButton(0, btnY, "重玩本关", 0x1d2d57, UI_PALETTE.cyan, () => this.restartLevel()));
      c.add(
        this.makeResultButton(192, btnY, "关卡选择", 0x2a2448, UI_PALETTE.gold, () => {
          this.scene.start(levelSelectScene, { biome: this.biomeId });
        }),
      );
    } else {
      c.add(this.makeResultButton(-192, btnY, "重玩本关", 0x1d2d57, UI_PALETTE.cyan, () => this.restartLevel()));
      c.add(
        this.makeResultButton(0, btnY, "关卡选择", 0x2a2448, UI_PALETTE.gold, () => {
          this.scene.start(levelSelectScene, { biome: this.biomeId });
        }),
      );
      c.add(
        this.makeResultButton(192, btnY, "换景观", 0x224b3a, UI_PALETTE.mint, () => {
          this.scene.start("Select");
        }),
      );
    }
    c.setScale(0.92).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 240, ease: "Back.out" });

    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 180, () => {
        confettiBurst(
          this,
          this.player.x + Phaser.Math.Between(-200, 200),
          this.player.y - Phaser.Math.Between(90, 220),
          14,
        );
      });
    }
  }

  private restartLevel() {
    this.scene.restart({
      biome: this.biomeId,
      kirby: this.kirby,
      kirbyLevel: this.kirbyLevel,
      platformerLevel: this.platformerLevel,
    });
  }

  private startKirbyLevel(level: KirbyLevelId) {
    this.scene.start("Platformer", { biome: this.biomeId, kirby: true, kirbyLevel: level });
  }

  private startPlatformerLevel(level: PlatformerLevelId) {
    this.scene.start("Platformer", { biome: this.biomeId, platformerLevel: level });
  }

  private makeResultButton(x: number, y: number, label: string, fill: number, accent: number, onClick: () => void) {
    return makeModernButton(this, x, y, {
      w: 174,
      h: 44,
      label,
      fill,
      accent,
      fontSize: 16,
      onClick,
    }).container;
  }

  private createTouchControls() {
    this.makeTouchButton(64, GAME_H - 64, "◀", 0xffffff, () => (this.touchLeft = true), () => (this.touchLeft = false));
    this.makeTouchButton(144, GAME_H - 64, "▶", 0xffffff, () => (this.touchRight = true), () => (this.touchRight = false));
    this.makeTouchButton(GAME_W - 84, GAME_H - 134, "跳", UI_PALETTE.gold, () => (this.touchJump = true), () => (this.touchJump = false));
    this.makeTouchButton(
      GAME_W - 172,
      GAME_H - 134,
      this.kirby ? "吸" : "技",
      this.kirby ? UI_PALETTE.pink : UI_PALETTE.cyan,
      () => (this.touchAction = true),
      () => (this.touchAction = false),
    );
    this.makeTouchButton(GAME_W - 84, GAME_H - 64, "冲", UI_PALETTE.mint, () => (this.touchDash = true), () => (this.touchDash = false));
    this.makeTouchButton(GAME_W - 172, GAME_H - 64, "↓", 0xffffff, () => (this.touchDown = true), () => (this.touchDown = false));
  }

  private makeTouchButton(x: number, y: number, label: string, accent: number, onDown: () => void, onUp: () => void) {
    const c = this.add.container(x, y).setScrollFactor(0).setDepth(1200);
    const bg = this.add.circle(0, 0, 29, 0x0c1632, 0.52).setStrokeStyle(1.8, accent, 0.55);
    const glow = this.add.circle(0, -10, 18, 0xffffff, 0.08);
    const text = uiText(this, 0, 0, label, { fontSize: "19px", color: "#f5f8ff", fontStyle: "bold" }).setOrigin(0.5);
    bg.setScrollFactor(0);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerdown", () => {
      bg.setFillStyle(0x1f3566, 0.85).setStrokeStyle(2.2, accent, 0.95);
      c.setScale(0.92);
      onDown();
    });
    const release = () => {
      bg.setFillStyle(0x0c1632, 0.52).setStrokeStyle(1.8, accent, 0.55);
      c.setScale(1);
      onUp();
    };
    bg.on("pointerup", release);
    bg.on("pointerout", release);
    c.add([bg, glow, text]);
    this.touchButtons.push(c);
  }

  private showTip(text: string) {
    this.tipText?.destroy();
    const c = this.add.container(GAME_W / 2, GAME_H - 180).setScrollFactor(0).setDepth(1300);
    const label = uiText(this, 0, 0, text, { fontSize: "14px", fontStyle: "bold", color: "#f4f8ff" }).setOrigin(0.5);
    const w = Math.min(GAME_W - 40, Math.ceil(label.width) + 32);
    const g = this.add.graphics();
    g.fillStyle(0x0b1530, 0.78).fillRoundedRect(-w / 2, -17, w, 34, 17);
    g.lineStyle(1.2, 0xffffff, 0.22).strokeRoundedRect(-w / 2, -17, w, 34, 17);
    c.add([g, label]);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, y: GAME_H - 186, duration: 220, ease: "Cubic.out" });
    this.tipText = c;
    this.time.delayedCall(3800, () => this.tipText?.destroy());
  }

  private popText(x: number, y: number, text: string, color: string, scale = 1) {
    popNumber(this, x, y, text, color, scale);
  }

  private burst(x: number, y: number, tex: string) {
    const s = this.add.image(x, y, tex).setScale(0.28).setDepth(30);
    this.tweens.add({ targets: s, scale: 0.62, alpha: 0, duration: 340, ease: "Cubic.out", onComplete: () => s.destroy() });
    sparkBurst(this, x, y, { count: 7, colors: [0xffe77a, 0xffffff, 0x7fd8ff], speed: 58 });
  }
}

import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import { BIOME_ORDER, BIOMES, type BiomeDef } from "../world/biomes";
import { isBiomeReady, loadBiomePreview, midKey, skyKey, type BiomeId } from "../assets";
import { sound } from "../audio/sound";
import { loadSave } from "../systems/save";
import { addMenuAtmosphere, drawGlassPanel, makePillBadge, UI_PALETTE, uiText } from "../ui/theme";

const PAGE_SIZE = 3;

const BIOME_BLURB: Record<BiomeId, string> = {
  forest: "绿荫与荆棘\n甲虫、滚木、小蜗牛",
  desert: "金字塔与仙人掌\n蜥蜴、木箱、沙地尖刺",
  snow: "松林与冰刺\n小雪人、冰刺、木箱",
  candy: "糖霜与拐杖糖\n软糖甲虫、软糖弹床",
  toyfactory: "齿轮与传送带\n发条甲虫、蒸汽口",
  sky: "云朵与浮空岛\n云团怪、气流风场",
  ocean: "珊瑚与海草\n水母、海底浮力",
  volcano: "玄武岩与岩浆\n火星蝙蝠、熔岩落石",
  crystal: "发光晶簇\n水晶虫、微光洞窟",
  space: "金属舱与星云\n无人机、低重力漂浮",
  nightcity: "霓虹屋顶\n夜鸽、光雨霓虹",
  mushroom: "巨型蘑菇\n孢子蜗牛、弹跳蘑菇",
  pirate: "甲板与缆绳\n海盗蟹、落炮弹",
  sakura: "樱花与鸟居\n花瓣精灵、樱花风",
  dino: "蕨类与化石\n小恐龙、史前落石",
  clockwork: "齿轮与活塞\n机械鸟、蒸汽喷口",
  ghost: "蜡烛与铁链\n幽灵、紫光古堡",
  rainbow: "彩虹赛道\n赛车甲虫、顺风加速",
  snowvillage: "雪屋与极光\n雪人、落雪球",
};

/**
 * 2026 现代景观选择页（第 1 步）：
 * 磨砂玻璃卡片 + 分页指示圆点 + 鼠标滚轮/键盘翻页 + 19 大幻想场景。
 */
export class SelectScene extends Phaser.Scene {
  private chosen = false;
  private page = 0;
  private cardsLayer?: Phaser.GameObjects.Container;
  private dotsLayer?: Phaser.GameObjects.Container;
  private pageLabel?: Phaser.GameObjects.Text;
  private leftBtn?: Phaser.GameObjects.Container;
  private rightBtn?: Phaser.GameObjects.Container;
  private keyHandler?: (e: KeyboardEvent) => void;
  private wheelHandler?: (_p: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => void;
  private toast?: Phaser.GameObjects.Container;

  constructor() {
    super("Select");
  }

  preload() {
    for (const id of BIOME_ORDER) {
      if (isBiomeReady(this, id)) loadBiomePreview(this, id);
    }
  }

  create() {
    this.chosen = false;
    this.page = 0;
    (window as any).__selectScene = this;
    this.cameras.main.setBackgroundColor("#0a1024");
    this.cameras.main.fadeIn(200, 8, 14, 32);

    // 柔和三联天空长卷背景
    const core = ["forest", "desert", "snow"] as BiomeId[];
    core.forEach((id, i) => {
      this.add
        .image((i * GAME_W) / 3, 0, skyKey(id))
        .setOrigin(0, 0)
        .setDisplaySize(GAME_W / 3, GAME_H)
        .setAlpha(0.22);
    });
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x070c1e, 0.52).setOrigin(0);
    addMenuAtmosphere(this, 0x6ee7ff);

    // 标题与步骤
    uiText(this, GAME_W / 2, 34, "选择冒险景观", {
      fontSize: "34px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#261604",
      strokeThickness: 6,
    })
      .setOrigin(0.5)
      .setDepth(5);

    uiText(this, GAME_W / 2, 72, "第 1 步 / 3  ·  挑选今日冒险世界，下一步再选玩法模式", {
      fontSize: "14px",
      color: UI_PALETTE.textSub,
    })
      .setOrigin(0.5)
      .setDepth(5);

    // 左上返回胶囊
    makePillBadge(this, 18, 30, "← 返回标题", {
      originX: 0,
      accent: 0xffffff,
      depth: 12,
      onClick: () => {
        if ((window as any).__introActive || this.chosen) return;
        this.chosen = true;
        sound.sfx("select");
        this.scene.start("Title");
      },
    });

    // 右上存钱罐胶囊
    const piggy = loadSave().piggy;
    makePillBadge(this, GAME_W - 18, 30, `★ ${piggy.stars}  ·  金币 ${piggy.coins}`, {
      originX: 1,
      accent: UI_PALETTE.gold,
      textColor: UI_PALETTE.textGold,
      depth: 12,
    });

    // 底部翻页控件
    this.leftBtn = this.makeArrowButton(286, GAME_H - 28, "‹", () => this.changePage(-1));
    this.rightBtn = this.makeArrowButton(674, GAME_H - 28, "›", () => this.changePage(1));

    this.pageLabel = uiText(this, GAME_W / 2, GAME_H - 16, "", {
      fontSize: "12px",
      color: UI_PALETTE.textMuted,
    })
      .setOrigin(0.5)
      .setDepth(6);

    this.renderPage();

    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") this.changePage(-1);
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") this.changePage(1);
      else if (e.key === "Escape") {
        if (!this.chosen) {
          this.chosen = true;
          this.scene.start("Title");
        }
      } else {
        const idx = ["1", "2", "3"].indexOf(e.key);
        if (idx >= 0) {
          const id = this.pageIds()[idx];
          if (id) this.choose(id);
        }
      }
    };
    this.input.keyboard?.on("keydown", this.keyHandler);

    this.wheelHandler = (_p, _objs, _dx, dy) => {
      if (Math.abs(dy) > 12) this.changePage(dy > 0 ? 1 : -1);
    };
    this.input.on("wheel", this.wheelHandler);

    this.events.once("shutdown", () => {
      if (this.keyHandler) this.input.keyboard?.off("keydown", this.keyHandler);
      if (this.wheelHandler) this.input.off("wheel", this.wheelHandler);
    });
    this.input.once("pointerdown", () => sound.unlock());
  }

  private makeArrowButton(x: number, y: number, symbol: string, onClick: () => void) {
    const c = this.add.container(x, y).setDepth(10);
    const bg = this.add
      .circle(0, 0, 17, 0x142244, 0.88)
      .setStrokeStyle(1.4, UI_PALETTE.gold, 0.55)
      .setScrollFactor(0)
      .setInteractive({ useHandCursor: true });
    const txt = uiText(this, 0, -1, symbol, {
      fontSize: "24px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
    }).setOrigin(0.5);
    bg.on("pointerover", () => bg.setFillStyle(0x21396e, 1));
    bg.on("pointerout", () => bg.setFillStyle(0x142244, 0.88));
    bg.on("pointerdown", onClick);
    c.add([bg, txt]);
    return c;
  }

  private pageCount() {
    return Math.max(1, Math.ceil(BIOME_ORDER.length / PAGE_SIZE));
  }

  private pageIds(): BiomeId[] {
    const start = this.page * PAGE_SIZE;
    return BIOME_ORDER.slice(start, start + PAGE_SIZE);
  }

  private changePage(delta: number) {
    if ((window as any).__introActive || this.chosen) return;
    const next = Phaser.Math.Clamp(this.page + delta, 0, this.pageCount() - 1);
    if (next === this.page) return;
    this.page = next;
    sound.sfx("select");
    this.renderPage();
  }

  private renderPage() {
    this.cardsLayer?.destroy(true);
    this.cardsLayer = this.add.container(0, 0).setDepth(4);
    const ids = this.pageIds();
    const spacing = 304;
    const startX = GAME_W / 2 - ((ids.length - 1) * spacing) / 2;

    ids.forEach((id, i) => {
      const card = this.buildCard(BIOMES[id], i, startX + i * spacing, id);
      const finalY = card.y;
      card.y = finalY + 20;
      card.alpha = 0;
      this.tweens.add({
        targets: card,
        y: finalY,
        alpha: 1,
        duration: 240,
        delay: 45 * i,
        ease: "Back.out",
      });
      this.cardsLayer!.add(card);
    });

    // 分页指示圆点
    this.dotsLayer?.destroy(true);
    this.dotsLayer = this.add.container(GAME_W / 2, GAME_H - 36).setDepth(8);
    const totalPages = this.pageCount();
    const dotGap = 18;
    const dotStart = -((totalPages - 1) * dotGap) / 2;
    for (let p = 0; p < totalPages; p++) {
      const active = p === this.page;
      const dot = this.add
        .circle(dotStart + p * dotGap, 0, active ? 5 : 3.5, active ? UI_PALETTE.gold : 0x5c729c, active ? 1 : 0.65)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });
      dot.on("pointerdown", () => {
        if (p !== this.page) {
          this.page = p;
          sound.sfx("select");
          this.renderPage();
        }
      });
      this.dotsLayer.add(dot);
    }

    this.pageLabel?.setText(`第 ${this.page + 1} / ${totalPages} 页  ·  左右键/滚轮翻页  ·  按 1 / 2 / 3 选择`);
    this.leftBtn?.setAlpha(this.page > 0 ? 1 : 0.28);
    this.rightBtn?.setAlpha(this.page < totalPages - 1 ? 1 : 0.28);
  }

  private buildCard(def: BiomeDef, slot: number, x: number, id: BiomeId) {
    const ready = isBiomeReady(this, id);
    const w = 280;
    const h = 382;
    const c = this.add.container(x, GAME_H / 2 + 20);

    const panel = this.add.graphics();
    const accent = ready ? UI_PALETTE.gold : 0x546485;
    const drawCard = (hovered: boolean) => {
      drawGlassPanel(panel, 0, 0, w, h, {
        radius: 22,
        fill: hovered ? 0x16284f : UI_PALETTE.glassDark,
        alpha: 0.94,
        border: hovered ? (ready ? 0xffffff : 0x7a8bb0) : accent,
        borderAlpha: hovered ? 0.95 : ready ? 0.58 : 0.35,
        borderWidth: hovered ? 2.2 : 1.5,
      });
      // 预览窗外框
      panel.fillStyle(0x081024, 0.92).fillRoundedRect(-124, -172, 248, 140, 14);
      panel.lineStyle(1.2, 0xffffff, hovered ? 0.35 : 0.16).strokeRoundedRect(-124, -172, 248, 140, 14);
    };
    drawCard(false);

    // 景观预览图
    const preview = this.add.container(0, -102);
    if (ready) {
      const sky = this.add.image(0, 0, skyKey(id)).setDisplaySize(242, 134);
      const mid = this.add.image(0, 67, midKey(id)).setOrigin(0.5, 1).setDisplaySize(242, 48);
      // 底部柔和融合渐变
      const fade = this.add.graphics();
      fade.fillGradientStyle(0x0d1734, 0x0d1734, 0x0d1734, 0x0d1734, 0, 0, 0.5, 0.5);
      fade.fillRect(-121, 30, 242, 37);
      preview.add([sky, mid, fade]);
    } else {
      const top = this.add.rectangle(0, -24, 242, 84, def.colors.dirt, 0.55).setOrigin(0.5);
      const bottom = this.add.rectangle(0, 42, 242, 48, def.colors.underground, 0.9).setOrigin(0.5);
      const soon = uiText(this, 0, 0, "素材制作中", {
        fontSize: "14px",
        fontStyle: "bold",
        color: "#cfd9f2",
        backgroundColor: "#0a1024cc",
        padding: { x: 10, y: 5 },
      }).setOrigin(0.5);
      preview.add([top, bottom, soon]);
    }

    const name = uiText(this, 0, -6, def.name, {
      fontSize: "24px",
      fontStyle: "bold",
      color: ready ? UI_PALETTE.textGold : "#9aa9c4",
    }).setOrigin(0.5);

    const blurb = uiText(this, 0, 46, BIOME_BLURB[id], {
      fontSize: "13.5px",
      color: ready ? "#d8e4fb" : "#8f9db8",
      align: "center",
      lineSpacing: 6,
      wordWrap: { width: 230, useAdvancedWrap: true },
    }).setOrigin(0.5);

    // 汇总该景观在所有模式的最佳记录
    const save = loadSave();
    const runner = save.scenes[id];
    const platformerLevels = [1, 2, 3].map((n) => save.scenes[`platformer-${id}-p${n}`]);
    const kirbyLevels = [1, 2, 3].map((n) => save.scenes[`kirby-${id}-k${n}`]);
    const plays =
      (runner?.plays ?? 0) +
      platformerLevels.reduce((sum, p) => sum + (p?.plays ?? 0), 0) +
      kirbyLevels.reduce((sum, p) => sum + (p?.plays ?? 0), 0);
    const best = Math.max(
      runner?.bestRank ?? 0,
      ...platformerLevels.map((p) => p?.bestRank ?? 0),
      ...kirbyLevels.map((p) => p?.bestRank ?? 0),
    );
    const bestStars = Math.max(
      runner?.bestStars ?? 0,
      ...platformerLevels.map((p) => p?.bestStars ?? 0),
      ...kirbyLevels.map((p) => p?.bestStars ?? 0),
    );

    const statStr = !ready
      ? "敬请期待"
      : plays > 0
        ? `${"★".repeat(best)}${"☆".repeat(3 - best)}  ·  最高 ${bestStars} 星  ·  玩过 ${plays} 次`
        : "✨ 全新景观 · 等待探索";

    const statBg = this.add.graphics();
    statBg.fillStyle(0x091126, 0.72).fillRoundedRect(-116, 88, 232, 28, 14);
    const statText = uiText(this, 0, 102, statStr, {
      fontSize: "12px",
      color: ready ? (plays > 0 ? "#9fd6ff" : "#8ef5c8") : "#6f7d99",
    }).setOrigin(0.5);

    // 底部进入胶囊
    const ctaBg = this.add.graphics();
    ctaBg.fillStyle(ready ? UI_PALETTE.gold : 0x344360, ready ? 0.94 : 0.7).fillRoundedRect(-64, 134, 128, 32, 16);
    const ctaText = uiText(this, 0, 150, ready ? `按 ${slot + 1} 进入` : "暂未解锁", {
      fontSize: "13px",
      fontStyle: "bold",
      color: ready ? "#0d162c" : "#b8c6e0",
    }).setOrigin(0.5);

    c.add([panel, preview, name, blurb, statBg, statText, ctaBg, ctaText]);

    const hit = this.add.rectangle(0, 0, w, h, 0xffffff, 0.001).setOrigin(0.5);
    hit.setScrollFactor(0);
    hit.setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => {
      drawCard(true);
      this.tweens.add({ targets: c, scale: 1.04, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerout", () => {
      drawCard(false);
      this.tweens.add({ targets: c, scale: 1, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerdown", () => this.choose(id));
    c.add(hit);

    return c;
  }

  private choose(id: BiomeId) {
    if ((window as any).__introActive || this.chosen) return;
    if (!isBiomeReady(this, id)) {
      this.showToast(`「${BIOMES[id].name}」素材制作中，敬请期待`);
      return;
    }
    this.chosen = true;
    sound.unlock();
    sound.sfx("select");
    this.cameras.main.fadeOut(180, 8, 14, 32);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("ModeSelect", { biome: id });
    });
  }

  private showToast(text: string) {
    this.toast?.destroy();
    const c = this.add.container(GAME_W / 2, GAME_H - 72).setScrollFactor(0).setDepth(30);
    const label = uiText(this, 0, 0, text, { fontSize: "14px", fontStyle: "bold", color: UI_PALETTE.textGold }).setOrigin(0.5);
    const w = Math.ceil(label.width) + 32;
    const bg = this.add.graphics();
    bg.fillStyle(0x0c1530, 0.92).fillRoundedRect(-w / 2, -18, w, 36, 18);
    bg.lineStyle(1.4, UI_PALETTE.gold, 0.65).strokeRoundedRect(-w / 2, -18, w, 36, 18);
    c.add([bg, label]);
    this.toast = c;
    this.time.delayedCall(1800, () => {
      this.toast?.destroy();
      this.toast = undefined;
    });
  }
}

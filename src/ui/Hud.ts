import Phaser from "phaser";
import { GAME_W } from "../config";
import { UI_FONT, UI_PALETTE, uiText } from "./theme";

export interface BossHudState {
  name: string;
  hp: number;
  maxHp: number;
  enraged?: boolean;
}

export interface HudState {
  stars: number;
  coins: number;
  progress: number;
  trainProgress: number;
  powerups: { icon: string; ratio: number }[];
  /** 已获得的肉鸽能力卡 */
  cards: { icon: string; color: number }[];
  /** 当前景观名与构筑进度 */
  stage: string;
  /** 2026 现代拓展：连击与 FEVER 狂热槽 */
  combo?: number;
  feverRatio?: number;
  feverActive?: boolean;
  /** 2026 现代拓展：Boss 战顶部血条 */
  boss?: BossHudState;
}

/** 2026 现代悬浮式玻璃拟态 HUD：独立胶囊、流光进度条、连击/FEVER 槽、现代 Boss 血条 */
export class Hud {
  private scene: Phaser.Scene;
  private starText: Phaser.GameObjects.Text;
  private coinText: Phaser.GameObjects.Text;
  private lastStars = -1;
  private lastCoins = -1;

  private barBgG: Phaser.GameObjects.Graphics;
  private barFillG: Phaser.GameObjects.Graphics;
  private playerMark: Phaser.GameObjects.Image;
  private trainMark: Phaser.GameObjects.Image;

  private chips: Phaser.GameObjects.Container[] = [];
  private cardChips: Phaser.GameObjects.Container[] = [];

  private stageBg: Phaser.GameObjects.Graphics;
  private stageText: Phaser.GameObjects.Text;
  private lastStage = "";

  // 连击 + FEVER 槽
  private feverContainer: Phaser.GameObjects.Container;
  private feverG: Phaser.GameObjects.Graphics;
  private comboText: Phaser.GameObjects.Text;
  private feverLabel: Phaser.GameObjects.Text;
  private lastCombo = 0;

  // 现代顶部 Boss 血条
  private bossContainer: Phaser.GameObjects.Container;
  private bossG: Phaser.GameObjects.Graphics;
  private bossTitle: Phaser.GameObjects.Text;
  private bossHpNum: Phaser.GameObjects.Text;

  private readonly barX = 296;
  private readonly barW = 292;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    // ---- 左上角：星星 + 金币 独立磨砂玻璃胶囊 ----
    const leftPill = scene.add.graphics().setScrollFactor(0).setDepth(1000);
    // 星星胶囊
    this.drawPill(leftPill, 14, 12, 108, 36, 0xffd86b, 0.42);
    // 金币胶囊
    this.drawPill(leftPill, 130, 12, 108, 36, 0xffb84d, 0.36);

    scene.add.image(36, 30, "it_0").setScale(0.22).setScrollFactor(0).setDepth(1002);
    this.starText = uiText(scene, 56, 30, "0", {
      fontSize: "19px",
      color: UI_PALETTE.textGold,
      fontStyle: "bold",
    })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(1002);

    scene.add.image(152, 30, "it_1").setScale(0.2).setScrollFactor(0).setDepth(1002);
    this.coinText = uiText(scene, 172, 30, "0", {
      fontSize: "19px",
      color: "#ffd166",
      fontStyle: "bold",
    })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(1002);

    // ---- 顶部居中：现代悬浮流光进度胶囊 ----
    this.barBgG = scene.add.graphics().setScrollFactor(0).setDepth(1000);
    this.drawPill(this.barBgG, this.barX - 16, 12, this.barW + 64, 36, 0xffffff, 0.22);
    // 轨道底槽
    this.barBgG.fillStyle(0x1b2b4e, 0.95).fillRoundedRect(this.barX, 25, this.barW, 10, 5);
    this.barBgG.lineStyle(1, 0xffffff, 0.16).strokeRoundedRect(this.barX, 25, this.barW, 10, 5);

    this.barFillG = scene.add.graphics().setScrollFactor(0).setDepth(1001);

    this.trainMark = scene.add.image(this.barX, 30, "train").setScale(0.09).setScrollFactor(0).setDepth(1002);
    this.playerMark = scene.add.image(this.barX, 30, "it_0").setScale(0.19).setScrollFactor(0).setDepth(1003);
    uiText(scene, this.barX + this.barW + 10, 30, "终点", {
      fontSize: "12px",
      fontStyle: "bold",
      color: "#cfe0ff",
    })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(1002);

    // ---- 左上第二行：当前景观/关卡状态胶囊 ----
    this.stageBg = scene.add.graphics().setScrollFactor(0).setDepth(1000);
    this.stageText = uiText(scene, 24, 62, "", {
      fontSize: "12px",
      fontStyle: "bold",
      color: "#e6f0ff",
    })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(1002);

    // ---- 顶部居中下方：FEVER 能量条 + COMBO 徽章 ----
    this.feverContainer = scene.add.container(this.barX + this.barW / 2, 62).setScrollFactor(0).setDepth(1004).setVisible(false);
    this.feverG = scene.add.graphics();
    this.feverLabel = uiText(scene, -76, 0, "FEVER", {
      fontSize: "11px",
      fontStyle: "bold",
      color: "#9fd6ff",
    }).setOrigin(0, 0.5);
    this.comboText = uiText(scene, 82, 0, "", {
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ffe77a",
      stroke: "#1c1238",
      strokeThickness: 4,
    }).setOrigin(0, 0.5);
    this.feverContainer.add([this.feverG, this.feverLabel, this.comboText]);

    // ---- Boss 战顶部现代血条 ----
    this.bossContainer = scene.add.container(GAME_W / 2, 74).setScrollFactor(0).setDepth(1010).setVisible(false);
    this.bossG = scene.add.graphics();
    this.bossTitle = uiText(scene, -148, -11, "", {
      fontSize: "13px",
      fontStyle: "bold",
      color: "#ffcad4",
    }).setOrigin(0, 0.5);
    this.bossHpNum = uiText(scene, 148, -11, "", {
      fontSize: "12px",
      fontStyle: "bold",
      color: "#ffe77a",
    }).setOrigin(1, 0.5);
    this.bossContainer.add([this.bossG, this.bossTitle, this.bossHpNum]);

    // ---- 已获得的能力卡（右侧第二排柔光徽章） ----
    for (let i = 0; i < 8; i++) {
      const c = scene.add.container(GAME_W - 72 - i * 36, 70).setScrollFactor(0).setDepth(1002);
      const bg = scene.add.circle(0, 0, 15, 0x0f1a36, 0.86).setStrokeStyle(1.8, 0xffd86b, 0.85);
      const icon = scene.add.image(0, 0, "it_0");
      c.add([bg, icon]);
      c.setData("bg", bg);
      c.setData("icon", icon);
      c.setVisible(false);
      this.cardChips.push(c);
    }

    // ---- 右上角道具/玩具环形倒计时槽 ----
    for (let i = 0; i < 5; i++) {
      const c = scene.add.container(GAME_W - 74 - i * 50, 30).setScrollFactor(0).setDepth(1002);
      const bg = scene.add.circle(0, 0, 19, 0x0d1730, 0.82).setStrokeStyle(1.5, 0xffffff, 0.25);
      const icon = scene.add.image(0, 0, "spit_0").setScale(0.18);
      const arc = scene.add.graphics();
      c.add([bg, icon, arc]);
      c.setData("icon", icon);
      c.setData("arc", arc);
      c.setVisible(false);
      this.chips.push(c);
    }
  }

  private drawPill(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, border: number, borderAlpha: number) {
    g.fillStyle(0x050918, 0.35).fillRoundedRect(x + 1, y + 3, w, h, h / 2);
    g.fillStyle(0x0d1734, 0.78).fillRoundedRect(x, y, w, h, h / 2);
    g.fillStyle(0xffffff, 0.08).fillRoundedRect(x + 3, y + 2, w - 6, h * 0.42, h / 3);
    g.lineStyle(1.4, border, borderAlpha).strokeRoundedRect(x, y, w, h, h / 2);
  }

  /** 横版闯关没有小火车 */
  setTrainVisible(visible: boolean) {
    this.trainMark.setVisible(visible);
  }

  update(s: HudState) {
    // 数值变化时弹跳微放大
    if (s.stars !== this.lastStars) {
      this.lastStars = s.stars;
      this.starText.setText(String(s.stars));
      this.scene.tweens.killTweensOf(this.starText);
      this.starText.setScale(1.22);
      this.scene.tweens.add({ targets: this.starText, scale: 1, duration: 150, ease: "Back.out" });
    }
    if (s.coins !== this.lastCoins) {
      this.lastCoins = s.coins;
      this.coinText.setText(String(s.coins));
      this.scene.tweens.killTweensOf(this.coinText);
      this.coinText.setScale(1.2);
      this.scene.tweens.add({ targets: this.coinText, scale: 1, duration: 140, ease: "Back.out" });
    }

    if (s.stage !== this.lastStage) {
      this.lastStage = s.stage;
      this.stageText.setText(s.stage);
      const pw = Math.ceil(this.stageText.width) + 22;
      this.stageBg.clear();
      if (s.stage) {
        this.stageBg.fillStyle(0x0c1632, 0.72).fillRoundedRect(14, 50, pw, 24, 12);
        this.stageBg.lineStyle(1, 0xffffff, 0.16).strokeRoundedRect(14, 50, pw, 24, 12);
      }
    }

    // 进度条流光填充
    const pRatio = Phaser.Math.Clamp(s.progress, 0, 1);
    const tRatio = Phaser.Math.Clamp(s.trainProgress, 0, 1);
    this.playerMark.x = this.barX + pRatio * this.barW;
    this.trainMark.x = this.barX + tRatio * this.barW;

    this.barFillG.clear();
    if (pRatio > 0.005) {
      const fw = Math.max(8, this.barW * pRatio);
      this.barFillG.fillStyle(s.feverActive ? 0xff8ec6 : 0x6ee7ff, 0.95).fillRoundedRect(this.barX, 25, fw, 10, 5);
      this.barFillG.fillStyle(0xffffff, 0.35).fillRoundedRect(this.barX + 2, 26, Math.max(4, fw - 4), 4, 2);
    }

    // FEVER 槽 & COMBO 徽章
    const hasFever = s.feverRatio !== undefined && (s.feverRatio > 0.01 || s.feverActive || (s.combo ?? 0) >= 2);
    if (hasFever && !s.boss) {
      this.feverContainer.setVisible(true);
      const ratio = Phaser.Math.Clamp(s.feverRatio ?? 0, 0, 1);
      const g = this.feverG;
      g.clear();
      g.fillStyle(0x0c1632, 0.78).fillRoundedRect(-86, -11, 162, 22, 11);
      g.lineStyle(1.3, s.feverActive ? 0xff8ec6 : 0x6ee7ff, s.feverActive ? 0.95 : 0.4).strokeRoundedRect(-86, -11, 162, 22, 11);
      // 能量条
      const bx = -24;
      const bw = 90;
      g.fillStyle(0x1b2b4e, 1).fillRoundedRect(bx, -4, bw, 8, 4);
      if (ratio > 0.01) {
        const fillColor = s.feverActive ? 0xff7eb6 : ratio > 0.75 ? 0xffd86b : 0x6ee7ff;
        g.fillStyle(fillColor, 1).fillRoundedRect(bx, -4, Math.max(6, bw * ratio), 8, 4);
      }
      this.feverLabel.setText(s.feverActive ? "✨ FEVER" : "FEVER");
      this.feverLabel.setColor(s.feverActive ? "#ffd1e6" : "#9fe6ff");

      const combo = s.combo ?? 0;
      if (combo >= 2) {
        this.comboText.setVisible(true);
        this.comboText.setText(`${combo} 连击!`);
        if (combo !== this.lastCombo) {
          this.lastCombo = combo;
          this.scene.tweens.killTweensOf(this.comboText);
          this.comboText.setScale(1.35);
          this.scene.tweens.add({ targets: this.comboText, scale: 1, duration: 180, ease: "Back.out" });
        }
      } else {
        this.comboText.setVisible(false);
        this.lastCombo = 0;
      }
    } else {
      this.feverContainer.setVisible(false);
    }

    // 现代顶部 Boss 血条
    if (s.boss && s.boss.hp > 0) {
      this.bossContainer.setVisible(true);
      const ratio = Phaser.Math.Clamp(s.boss.hp / Math.max(1, s.boss.maxHp), 0, 1);
      const g = this.bossG;
      g.clear();
      g.fillStyle(0x0c142c, 0.86).fillRoundedRect(-164, -24, 328, 44, 14);
      g.lineStyle(1.6, s.boss.enraged ? 0xff5a79 : 0xffb3c1, 0.85).strokeRoundedRect(-164, -24, 328, 44, 14);
      // 血槽底
      g.fillStyle(0x28182e, 1).fillRoundedRect(-150, 1, 300, 11, 5.5);
      // 血量填充
      if (ratio > 0) {
        const fw = Math.max(10, 300 * ratio);
        g.fillStyle(s.boss.enraged ? 0xff4066 : 0xff7b89, 1).fillRoundedRect(-150, 1, fw, 11, 5.5);
        g.fillStyle(0xffffff, 0.3).fillRoundedRect(-148, 2, Math.max(4, fw - 4), 4, 2);
      }
      // 分段刻度
      for (let i = 1; i < s.boss.maxHp; i++) {
        const sx = -150 + (300 * i) / s.boss.maxHp;
        g.lineStyle(1.5, 0x0c142c, 0.7).lineBetween(sx, 1, sx, 12);
      }
      this.bossTitle.setText(s.boss.enraged ? `🔥 ${s.boss.name} · 暴走` : `👑 ${s.boss.name}`);
      this.bossHpNum.setText(`${s.boss.hp} / ${s.boss.maxHp}`);
    } else {
      this.bossContainer.setVisible(false);
    }

    // 道具环形倒计时槽
    for (let i = 0; i < this.chips.length; i++) {
      const chip = this.chips[i];
      const data = s.powerups[i];
      if (!data) {
        chip.setVisible(false);
        continue;
      }
      chip.setVisible(true);
      const icon = chip.getData("icon") as Phaser.GameObjects.Image;
      icon.setTexture(data.icon);
      const k = Math.min(24 / icon.width, 24 / icon.height);
      icon.setScale(k);
      const arc = chip.getData("arc") as Phaser.GameObjects.Graphics;
      const ratio = Phaser.Math.Clamp(data.ratio, 0, 1);
      arc.clear();
      arc.lineStyle(3, ratio < 0.25 ? 0xff7b89 : 0x6ef2b8, 1);
      arc.beginPath();
      arc.arc(0, 0, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      arc.strokePath();
    }

    // 已获得的肉鸽能力卡徽章
    for (let i = 0; i < this.cardChips.length; i++) {
      const chip = this.cardChips[i];
      const data = s.cards[i];
      if (!data) {
        chip.setVisible(false);
        continue;
      }
      chip.setVisible(true);
      const bg = chip.getData("bg") as Phaser.GameObjects.Arc;
      bg.setStrokeStyle(2, data.color, 0.95);
      const icon = chip.getData("icon") as Phaser.GameObjects.Image;
      icon.setTexture(data.icon);
      const k = Math.min(20 / icon.width, 20 / icon.height);
      icon.setScale(k);
    }
  }
}

export { UI_FONT };

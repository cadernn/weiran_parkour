import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import type { CardDef } from "../systems/cards";
import { drawGlassPanel, UI_PALETTE, uiText } from "./theme";

/**
 * 2026 现代肉鸽三选一卡牌界面。
 * 磨砂玻璃卡牌 + 稀有度流光顶条 + 悬停弹性上浮与发光描边 + 支持点击与 1/2/3 快捷键。
 */
export class CardPicker {
  private scene: Phaser.Scene;
  private cards: CardDef[];
  private onPick: (index: number, card: CardDef) => void;
  private container: Phaser.GameObjects.Container;
  private destroyed = false;
  private keyHandler: (e: KeyboardEvent) => void;
  private autoTimer?: Phaser.Time.TimerEvent;

  constructor(
    scene: Phaser.Scene,
    cards: CardDef[],
    onPick: (index: number, card: CardDef) => void,
    auto = false,
  ) {
    this.scene = scene;
    this.cards = cards;
    this.onPick = onPick;

    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    this.container = scene.add.container(cx, cy).setScrollFactor(0).setDepth(3000);

    const dim = scene.add.rectangle(0, 0, GAME_W, GAME_H, 0x040814, 0.76).setOrigin(0.5);
    const halo = scene.textures.exists("vfx_glow")
      ? scene.add
          .image(0, -180, "vfx_glow")
          .setScale(6.2, 2.4)
          .setTint(0xffd86b)
          .setAlpha(0.16)
          .setBlendMode(Phaser.BlendModes.ADD)
      : scene.add.rectangle(0, 0, 1, 1, 0x000000, 0);

    const title = uiText(scene, 0, -210, "选择你的冒险强化", {
      fontSize: "34px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#231605",
      strokeThickness: 6,
    }).setOrigin(0.5);

    const sub = uiText(scene, 0, -170, "能力卡本局永久生效  ·  玩具卡立即限时变身  ·  点击或按 1 / 2 / 3", {
      fontSize: "14px",
      color: UI_PALETTE.textSub,
    }).setOrigin(0.5);

    this.container.add([dim, halo, title, sub]);

    const spacing = 258;
    const start = -((cards.length - 1) * spacing) / 2;
    cards.forEach((card, i) => {
      const cardC = this.buildCard(card, i);
      cardC.x = start + i * spacing;
      cardC.y = 46;
      this.container.add(cardC);
      scene.tweens.add({
        targets: cardC,
        y: 20,
        duration: 280,
        delay: 65 * i,
        ease: "Back.out",
      });
    });

    this.keyHandler = (e: KeyboardEvent) => {
      const idx = ["1", "2", "3"].indexOf(e.key);
      if (idx >= 0 && idx < this.cards.length) this.choose(idx);
    };
    scene.input.keyboard?.on("keydown", this.keyHandler);

    if (auto) {
      this.autoTimer = scene.time.delayedCall(1000, () => this.choose(Phaser.Math.Between(0, cards.length - 1)));
    }
  }

  private buildCard(card: CardDef, index: number) {
    const scene = this.scene;
    const w = 232;
    const h = 342;
    const c = scene.add.container(0, 0);

    const panel = scene.add.graphics();
    const renderPanel = (hovered: boolean) => {
      drawGlassPanel(panel, 0, 0, w, h, {
        radius: 22,
        fill: hovered ? 0x16284f : UI_PALETTE.glassDark,
        alpha: 0.95,
        border: hovered ? 0xffffff : card.color,
        borderAlpha: hovered ? 0.95 : 0.72,
        borderWidth: hovered ? 2.4 : 1.6,
      });
      // 顶部彩色流光指示条
      panel.fillStyle(card.color, hovered ? 1 : 0.85).fillRoundedRect(-w / 2 + 24, -h / 2 + 10, w - 48, 5, 2.5);
      // 图标柔光底板
      panel.fillStyle(card.color, hovered ? 0.18 : 0.11).fillRoundedRect(-84, -130, 168, 128, 18);
      panel.lineStyle(1.2, card.color, hovered ? 0.55 : 0.28).strokeRoundedRect(-84, -130, 168, 128, 18);
    };
    renderPanel(false);

    // 卡片类型小胶囊（永久能力 / 限时玩具）
    const isToy = Boolean(card.toy);
    const tagBg = scene.add.graphics();
    tagBg.fillStyle(card.color, 0.2).fillRoundedRect(-44, -154, 88, 20, 10);
    tagBg.lineStyle(1, card.color, 0.5).strokeRoundedRect(-44, -154, 88, 20, 10);
    const tagText = uiText(scene, 0, -144, isToy ? "玩具变身" : "永久能力", {
      fontSize: "11px",
      fontStyle: "bold",
      color: isToy ? "#ffd9ee" : "#d8f2ff",
    }).setOrigin(0.5);

    const glow = scene.textures.exists("vfx_glow")
      ? scene.add
          .image(0, -66, "vfx_glow")
          .setScale(1.25)
          .setTint(card.color)
          .setAlpha(0.28)
          .setBlendMode(Phaser.BlendModes.ADD)
      : scene.add.rectangle(0, -66, 1, 1, 0x000000, 0);

    const icon = scene.add.image(0, -66, card.icon);
    const k = Math.min(92 / icon.width, 94 / icon.height);
    icon.setScale(k);
    scene.tweens.add({
      targets: icon,
      y: -71,
      duration: 1100 + index * 140,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    const name = uiText(scene, 0, 22, card.name, {
      fontSize: "21px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
    }).setOrigin(0.5);

    const desc = uiText(scene, 0, 74, card.desc, {
      fontSize: "13.5px",
      color: "#d8e4fb",
      align: "center",
      wordWrap: { width: 192, useAdvancedWrap: true },
      lineSpacing: 6,
    }).setOrigin(0.5);

    // 底部快捷键胶囊
    const chipBg = scene.add.graphics();
    chipBg.fillStyle(card.color, 0.94).fillRoundedRect(-46, 124, 92, 30, 15);
    const chip = uiText(scene, 0, 139, `按 ${index + 1} 选择`, {
      fontSize: "13px",
      color: "#0b1328",
      fontStyle: "bold",
    }).setOrigin(0.5);

    c.add([panel, tagBg, tagText, glow, icon, name, desc, chipBg, chip]);

    const hit = scene.add.rectangle(0, 0, w, h, 0xffffff, 0.001).setOrigin(0.5);
    hit.setScrollFactor(0);
    hit.setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => {
      if (this.destroyed) return;
      renderPanel(true);
      scene.tweens.add({ targets: c, scale: 1.05, y: 12, duration: 120, ease: "Sine.out" });
    });
    hit.on("pointerout", () => {
      if (this.destroyed) return;
      renderPanel(false);
      scene.tweens.add({ targets: c, scale: 1, y: 20, duration: 120, ease: "Sine.out" });
    });
    hit.on("pointerdown", () => this.choose(index));
    c.add(hit);

    return c;
  }

  private choose(index: number) {
    if (this.destroyed) return;
    const card = this.cards[index];
    if (!card) return;
    this.destroyed = true;
    this.autoTimer?.remove();
    this.scene.input.keyboard?.off("keydown", this.keyHandler);
    this.scene.tweens.killTweensOf(this.container);
    this.container.destroy(true);
    this.onPick(index, card);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.autoTimer?.remove();
    this.scene.input.keyboard?.off("keydown", this.keyHandler);
    this.container.destroy(true);
  }
}

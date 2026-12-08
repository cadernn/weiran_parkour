import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import { MODES, MODE_ORDER, type ModeDef } from "../modes/modes";
import { BIOME_ORDER, BIOMES } from "../world/biomes";
import { midKey, skyKey, type BiomeId } from "../assets";
import { loadSave } from "../systems/save";
import { sound } from "../audio/sound";
import {
  addMenuAtmosphere,
  drawGlassPanel,
  makePillBadge,
  UI_PALETTE,
  uiText,
} from "../ui/theme";

/** 2026 现代第 2 步：玩法模式选择 */
export class ModeSelectScene extends Phaser.Scene {
  private chosen = false;
  private toast?: Phaser.GameObjects.Container;
  private keyHandler?: (e: KeyboardEvent) => void;
  private soundPill?: ReturnType<typeof makePillBadge>;
  private biomeId: BiomeId = "forest";
  private hasBiome = false;

  constructor() {
    super("ModeSelect");
  }

  init(data?: { biome?: BiomeId }) {
    const q = new URLSearchParams(location.search);
    const raw = data?.biome ?? q.get("biome");
    this.hasBiome = !!raw && (BIOME_ORDER as string[]).includes(raw);
    this.biomeId = this.hasBiome ? (raw as BiomeId) : "forest";
  }

  create() {
    if (!this.hasBiome) {
      this.scene.start("Select");
      return;
    }
    this.chosen = false;
    (window as any).__modeScene = this;
    this.cameras.main.setBackgroundColor("#0a1024");
    this.cameras.main.fadeIn(180, 8, 14, 32);

    this.add.image(0, 0, skyKey(this.biomeId)).setOrigin(0, 0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.36);
    this.add.image(GAME_W / 2, GAME_H + 6, midKey(this.biomeId)).setOrigin(0.5, 1).setDisplaySize(GAME_W, 185).setAlpha(0.32);
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x070e22, 0.56).setOrigin(0);
    addMenuAtmosphere(this, 0xffd86b);

    uiText(this, GAME_W / 2, 34, "选择玩法模式", {
      fontSize: "32px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#241740",
      strokeThickness: 6,
    })
      .setOrigin(0.5)
      .setDepth(4);

    uiText(this, GAME_W / 2, 68, `第 2 步  ·  当前世界：${BIOMES[this.biomeId].name}`, {
      fontSize: "14px",
      color: UI_PALETTE.textSub,
    })
      .setOrigin(0.5)
      .setDepth(4);

    makePillBadge(this, 18, 28, "← 换景观", {
      originX: 0,
      accent: 0xffffff,
      interactive: true,
      onClick: () => {
        if (this.chosen) return;
        this.chosen = true;
        sound.sfx("select");
        this.scene.start("Select");
      },
    });

    this.soundPill = makePillBadge(this, GAME_W - 18, 28, sound.muted ? "🔇 声音：关" : "🔊 声音：开", {
      originX: 1,
      accent: UI_PALETTE.cyan,
      interactive: true,
      onClick: () => {
        sound.unlock();
        sound.toggleMute();
        this.soundPill?.setText(sound.muted ? "🔇 声音：关" : "🔊 声音：开");
      },
    });

    const save = loadSave();
    const positions = [
      { x: 248, y: 196 },
      { x: 712, y: 196 },
      { x: 248, y: 398 },
      { x: 712, y: 398 },
    ];
    MODE_ORDER.forEach((id, i) => {
      const pos = positions[i];
      const card = this.buildCard(MODES[id], i, pos.x, pos.y, save);
      card.y += 16;
      card.setAlpha(0);
      this.tweens.add({ targets: card, y: pos.y, alpha: 1, duration: 250, delay: 50 * i, ease: "Back.out" });
    });

    makePillBadge(this, 18, GAME_H - 22, `🐷 存钱罐 ★ ${save.piggy.stars} · 金币 ${save.piggy.coins}`, {
      originX: 0,
      accent: UI_PALETTE.gold,
      textColor: "#ffe58a",
    });

    uiText(this, GAME_W / 2 + 80, GAME_H - 22, "按 1 / 2 / 3 / 4 或点击卡片出发", {
      fontSize: "12px",
      color: UI_PALETTE.textMuted,
    })
      .setOrigin(0.5)
      .setDepth(4);

    this.keyHandler = (e: KeyboardEvent) => {
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx >= 0 && idx < MODE_ORDER.length) this.pick(MODES[MODE_ORDER[idx]]);
    };
    this.input.keyboard?.on("keydown", this.keyHandler);
    this.events.once("shutdown", () => {
      if (this.keyHandler) this.input.keyboard?.off("keydown", this.keyHandler);
    });
    this.input.once("pointerdown", () => sound.unlock());
  }

  private buildCard(def: ModeDef, index: number, x: number, y: number, save: ReturnType<typeof loadSave>) {
    const w = 428;
    const h = 182;
    const c = this.add.container(x, y).setDepth(5);
    const ready = def.status === "ready";

    const panelG = this.add.graphics();
    const renderCard = (hovered: boolean) => {
      drawGlassPanel(panelG, 0, 0, w, h, {
        radius: 22,
        fill: hovered ? 0x172852 : 0x0f1a36,
        alpha: ready ? 0.94 : 0.78,
        border: hovered && ready ? 0xffffff : ready ? def.color : 0x4b5c82,
        borderAlpha: hovered && ready ? 0.95 : ready ? 0.65 : 0.4,
        borderWidth: hovered && ready ? 2.2 : 1.6,
      });
      // 左侧图标玻璃窗
      panelG.fillStyle(def.color, hovered ? 0.18 : 0.1).fillRoundedRect(-194, -68, 124, 136, 16);
      panelG.lineStyle(1.2, def.color, ready ? 0.45 : 0.2).strokeRoundedRect(-194, -68, 124, 136, 16);
    };
    renderCard(false);

    const glow =
      ready && this.textures.exists("vfx_glow")
        ? this.add
            .image(-132, 0, "vfx_glow")
            .setTint(def.color)
            .setScale(1.1)
            .setAlpha(0.28)
            .setBlendMode(Phaser.BlendModes.ADD)
        : null;

    const icon = this.add.image(-132, 0, def.icon);
    const k = Math.min(96 / icon.width, 96 / icon.height);
    icon.setScale(k).setAlpha(ready ? 1 : 0.45);

    const name = uiText(this, -50, -52, def.name, {
      fontSize: "24px",
      fontStyle: "bold",
      color: ready ? def.accent : "#8f9db8",
    }).setOrigin(0, 0.5);

    const desc = uiText(this, -50, -8, def.desc, {
      fontSize: "13px",
      color: ready ? "#dbe6fa" : "#7d8ca8",
      align: "left",
      lineSpacing: 6,
      wordWrap: { width: 242, useAdvancedWrap: true },
    }).setOrigin(0, 0.5);

    const progress = save.modes[def.id];
    const stat = ready
      ? progress
        ? `已玩 ${progress.plays} 局 · 最佳 ${"★".repeat(progress.bestRank)}${"☆".repeat(3 - progress.bestRank)} · ★${progress.bestStars}`
        : "✦ 全新玩法，立即体验"
      : "即将上线 · 敬请期待";
    const statText = uiText(this, -50, 52, stat, {
      fontSize: "12px",
      color: ready ? "#9fd6ff" : "#6f7d99",
    }).setOrigin(0, 0.5);

    const chipG = this.add.graphics();
    chipG.fillStyle(ready ? def.color : 0x3b4863, 0.92).fillRoundedRect(136, 38, 56, 26, 13);
    const chip = uiText(this, 164, 51, ready ? `按 ${index + 1}` : "锁", {
      fontSize: "12px",
      fontStyle: "bold",
      color: ready ? "#0b132b" : "#c4d0e6",
    }).setOrigin(0.5);

    c.add(glow ? [panelG, glow, icon, name, desc, statText, chipG, chip] : [panelG, icon, name, desc, statText, chipG, chip]);

    const hit = this.add.rectangle(0, 0, w, h, 0xffffff, 0.001).setOrigin(0.5).setScrollFactor(0).setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => {
      renderCard(true);
      this.tweens.add({ targets: c, scale: 1.03, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerout", () => {
      renderCard(false);
      this.tweens.add({ targets: c, scale: 1, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerdown", () => this.pick(def));
    c.add(hit);
    return c;
  }

  private pick(def: ModeDef) {
    if ((window as any).__introActive || this.chosen) return;
    if (def.status === "wip") {
      this.showToast(`${def.name}正在打磨中，敬请期待`);
      return;
    }
    this.chosen = true;
    sound.unlock();
    sound.sfx("select");
    this.cameras.main.fadeOut(180, 8, 14, 32);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (def.id === "platformer") this.scene.start("PlatformerLevelSelect", { biome: this.biomeId });
      else if (def.id === "kirby") this.scene.start("KirbyLevelSelect", { biome: this.biomeId });
      else this.scene.start("Game", { biome: this.biomeId });
    });
  }

  private showToast(text: string) {
    this.toast?.destroy();
    const c = this.add.container(GAME_W / 2, GAME_H - 64).setDepth(50);
    const t = uiText(this, 0, 0, text, { fontSize: "14px", fontStyle: "bold", color: "#ffe58a" }).setOrigin(0.5);
    const w = Math.ceil(t.width) + 32;
    const g = this.add.graphics();
    g.fillStyle(0x0d1734, 0.92).fillRoundedRect(-w / 2, -17, w, 34, 17);
    g.lineStyle(1.4, UI_PALETTE.gold, 0.7).strokeRoundedRect(-w / 2, -17, w, 34, 17);
    c.add([g, t]);
    this.toast = c;
    this.time.delayedCall(1800, () => {
      this.toast?.destroy();
      this.toast = undefined;
    });
  }
}

import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import { BIOMES } from "../world/biomes";
import { midKey, skyKey, type BiomeId } from "../assets";
import { sound } from "../audio/sound";
import { loadSave } from "../systems/save";
import { toyTex } from "../systems/toys";
import { buildKirbyLevel, type KirbyLevelId } from "../world/platformer";
import {
  addMenuAtmosphere,
  drawGlassPanel,
  makePillBadge,
  UI_PALETTE,
  uiText,
} from "../ui/theme";

interface LevelCard {
  id: KirbyLevelId;
  name: string;
  desc: string;
  toy: "turtle" | "bee" | "boxDino";
  accent: number;
}

const LEVELS: LevelCard[] = [
  { id: 1, name: "K-1 玩具吸入屋", desc: "星墙教学 · 猫气球坑\nBoss：盒龙王（5 血）", toy: "turtle", accent: 0xff8ec6 },
  { id: 2, name: "K-2 吸吸齿轮谷", desc: "移动平台 · 双重星墙\nBoss：铁甲龟王（6 血）", toy: "bee", accent: 0xffd86b },
  { id: 3, name: "K-3 盒龙王城堡", desc: "连续星墙 · 终极对决\n盒龙王 8 血（半血暴走）", toy: "boxDino", accent: 0xff7b89 },
];

/** 2026 现代卡比模式第 3 步：吸入关卡选择 */
export class KirbyLevelSelectScene extends Phaser.Scene {
  private biomeId: BiomeId = "forest";
  private chosen = false;
  private keyHandler?: (e: KeyboardEvent) => void;

  constructor() {
    super("KirbyLevelSelect");
  }

  init(data?: { biome?: BiomeId }) {
    const q = new URLSearchParams(location.search);
    const raw = data?.biome ?? q.get("biome");
    this.biomeId = raw && raw in BIOMES ? (raw as BiomeId) : "forest";
  }

  create() {
    this.chosen = false;
    (window as any).__levelSelectScene = this;
    this.cameras.main.setBackgroundColor("#0a1024");
    this.cameras.main.fadeIn(180, 8, 14, 32);

    this.add.image(0, 0, skyKey(this.biomeId)).setOrigin(0, 0).setDisplaySize(GAME_W, GAME_H).setAlpha(0.36);
    this.add.image(GAME_W / 2, GAME_H + 6, midKey(this.biomeId)).setOrigin(0.5, 1).setDisplaySize(GAME_W, 185).setAlpha(0.32);
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x070e22, 0.56).setOrigin(0);
    addMenuAtmosphere(this, 0xff8ec6);

    uiText(this, GAME_W / 2, 38, "卡比大冒险", {
      fontSize: "34px",
      fontStyle: "bold",
      color: "#ffd1e6",
      stroke: "#4a1830",
      strokeThickness: 6,
    })
      .setOrigin(0.5)
      .setDepth(4);

    uiText(this, GAME_W / 2, 74, `第 3 步  ·  ${BIOMES[this.biomeId].name}  ·  选择吸入关卡`, {
      fontSize: "14px",
      color: UI_PALETTE.textSub,
    })
      .setOrigin(0.5)
      .setDepth(4);

    makePillBadge(this, 18, 28, "← 换玩法", {
      originX: 0,
      accent: 0xffffff,
      interactive: true,
      onClick: () => {
        if (this.chosen) return;
        this.chosen = true;
        sound.sfx("select");
        this.scene.start("ModeSelect", { biome: this.biomeId });
      },
    });

    const soundPill = makePillBadge(this, GAME_W - 18, 28, sound.muted ? "🔇 声音：关" : "🔊 声音：开", {
      originX: 1,
      accent: UI_PALETTE.pink,
      interactive: true,
      onClick: () => {
        sound.unlock();
        sound.toggleMute();
        soundPill.setText(sound.muted ? "🔇 声音：关" : "🔊 声音：开");
      },
    });

    const save = loadSave();
    makePillBadge(this, 18, GAME_H - 22, `🐷 存钱罐 ★ ${save.piggy.stars} · 金币 ${save.piggy.coins}`, {
      originX: 0,
      accent: UI_PALETTE.gold,
      textColor: "#ffe58a",
    });

    const spacing = 294;
    const startX = GAME_W / 2 - spacing;
    LEVELS.forEach((def, i) => {
      const progress = save.scenes[`kirby-${this.biomeId}-k${def.id}`];
      const card = this.buildCard(def, i, startX + i * spacing, progress);
      const finalY = card.y;
      card.y += 18;
      card.setAlpha(0);
      this.tweens.add({ targets: card, y: finalY, alpha: 1, duration: 250, delay: 55 * i, ease: "Back.out" });
    });

    uiText(this, GAME_W / 2 + 80, GAME_H - 22, "按 1 / 2 / 3 选择 · 奖章：过 = 过关 / 星 = 全星 / 伤 = 无伤", {
      fontSize: "12px",
      color: UI_PALETTE.textMuted,
    })
      .setOrigin(0.5)
      .setDepth(4);

    this.keyHandler = (e: KeyboardEvent) => {
      const idx = ["1", "2", "3"].indexOf(e.key);
      if (idx >= 0) this.pick(LEVELS[idx].id);
    };
    this.input.keyboard?.on("keydown", this.keyHandler);
    this.events.once("shutdown", () => {
      if (this.keyHandler) this.input.keyboard?.off("keydown", this.keyHandler);
    });
    this.input.once("pointerdown", () => sound.unlock());
  }

  private buildCard(
    def: LevelCard,
    index: number,
    x: number,
    progress: { plays: number; bestRank: number; bestStars: number; medals: number } | undefined,
  ) {
    const w = 272;
    const h = 368;
    const c = this.add.container(x, GAME_H / 2 + 24).setDepth(5);

    const panelG = this.add.graphics();
    const renderCard = (hovered: boolean) => {
      drawGlassPanel(panelG, 0, 0, w, h, {
        radius: 22,
        fill: hovered ? 0x172852 : 0x0f1a36,
        alpha: 0.94,
        border: hovered ? 0xffffff : def.accent,
        borderAlpha: hovered ? 0.96 : 0.65,
        borderWidth: hovered ? 2.2 : 1.6,
      });
      panelG.fillStyle(def.accent, hovered ? 0.16 : 0.1).fillRoundedRect(-114, -156, 228, 124, 16);
      panelG.lineStyle(1.2, def.accent, 0.38).strokeRoundedRect(-114, -156, 228, 124, 16);
    };
    renderCard(false);

    const glow = this.textures.exists("vfx_glow")
      ? this.add.image(0, -94, "vfx_glow").setTint(def.accent).setScale(1.15).setAlpha(0.28).setBlendMode(Phaser.BlendModes.ADD)
      : null;

    const icon = this.add.image(0, -94, toyTex(def.toy, 0));
    const k = Math.min(104 / icon.width, 94 / icon.height);
    icon.setScale(k);

    const name = uiText(this, 0, -2, def.name, {
      fontSize: "21px",
      fontStyle: "bold",
      color: index === 2 ? "#ffb8c2" : "#ffd8ec",
    }).setOrigin(0.5);

    const desc = uiText(this, 0, 48, def.desc, {
      fontSize: "13px",
      color: "#dbe6fa",
      align: "center",
      lineSpacing: 6,
      wordWrap: { width: 228, useAdvancedWrap: true },
    }).setOrigin(0.5);

    const totalStars = buildKirbyLevel(def.id).stars.length;
    const stat = progress
      ? `${"★".repeat(progress.bestRank)}${"☆".repeat(3 - progress.bestRank)} · 星 ${progress.bestStars}/${totalStars} · 玩 ${progress.plays} 次`
      : "✦ 新关卡，出发挑战";
    const statText = uiText(this, 0, 96, stat, { fontSize: "12px", color: "#9fd6ff" }).setOrigin(0.5);

    c.add(glow ? [panelG, glow, icon, name, desc, statText] : [panelG, icon, name, desc, statText]);

    const medals = progress?.medals ?? 0;
    const medalDefs = [
      { bit: 1, label: "过" },
      { bit: 2, label: "星" },
      { bit: 4, label: "伤" },
    ];
    medalDefs.forEach((m, i) => {
      const got = Boolean(medals & m.bit);
      const mx = (i - 1) * 32;
      const bg = this.add.circle(mx, 124, 11, got ? UI_PALETTE.gold : 0x203052, 0.95).setStrokeStyle(1.2, got ? 0xffffff : 0x4b5c82, 0.7);
      const txt = uiText(this, mx, 124, m.label, {
        fontSize: "10px",
        fontStyle: "bold",
        color: got ? "#0b132b" : "#7e90b5",
      }).setOrigin(0.5);
      c.add([bg, txt]);
    });

    const chipG = this.add.graphics();
    chipG.fillStyle(def.accent, 0.92).fillRoundedRect(-44, 146, 88, 26, 13);
    const chip = uiText(this, 0, 159, `按 ${index + 1} 开始`, {
      fontSize: "12px",
      fontStyle: "bold",
      color: "#0b132b",
    }).setOrigin(0.5);
    c.add([chipG, chip]);

    const hit = this.add.rectangle(0, 0, w, h, 0xffffff, 0.001).setOrigin(0.5).setScrollFactor(0).setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => {
      renderCard(true);
      this.tweens.add({ targets: c, scale: 1.04, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerout", () => {
      renderCard(false);
      this.tweens.add({ targets: c, scale: 1, duration: 110, ease: "Sine.out" });
    });
    hit.on("pointerdown", () => this.pick(def.id));
    c.add(hit);
    return c;
  }

  private pick(id: KirbyLevelId) {
    if ((window as any).__introActive || this.chosen) return;
    this.chosen = true;
    sound.unlock();
    sound.sfx("select");
    this.cameras.main.fadeOut(180, 8, 14, 32);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start("Platformer", { biome: this.biomeId, kirby: true, kirbyLevel: id });
    });
  }
}

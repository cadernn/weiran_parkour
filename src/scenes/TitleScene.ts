import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import { midKey, skyKey } from "../assets";
import { sound } from "../audio/sound";
import { clearSave, loadSave } from "../systems/save";
import { isReducedFx, setReducedFx } from "../systems/accessibility";
import { toyTex } from "../systems/toys";
import {
  addMenuAtmosphere,
  drawGlassPanel,
  makeModernButton,
  makePillBadge,
  UI_PALETTE,
  uiText,
} from "../ui/theme";

/** 2026 现代标题页：动态场景景深 + 主角活力演出 + 玻璃拟态按钮 */
export class TitleScene extends Phaser.Scene {
  private chosen = false;
  private overlay?: Phaser.GameObjects.Container;
  private piggyBadge?: ReturnType<typeof makePillBadge>;
  private soundBtnHandle?: ReturnType<typeof makeModernButton>;
  private fxBtnHandle?: ReturnType<typeof makeModernButton>;
  private confirmReset = false;
  private resetTimer?: Phaser.Time.TimerEvent;
  private skyBg?: Phaser.GameObjects.Image;

  constructor() {
    super("Title");
  }

  create() {
    this.chosen = false;
    this.cameras.main.setBackgroundColor("#0a1024");
    this.cameras.main.fadeIn(260, 8, 14, 32);

    // 柔和视差森林天空 + 中景剪影 + 氛围微光
    this.skyBg = this.add
      .image(GAME_W / 2, GAME_H / 2, skyKey("forest"))
      .setOrigin(0.5)
      .setDisplaySize(GAME_W * 1.12, GAME_H * 1.12)
      .setAlpha(0.72);
    this.tweens.add({
      targets: this.skyBg,
      x: GAME_W / 2 - 22,
      duration: 9000,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    this.add
      .image(GAME_W / 2, GAME_H + 8, midKey("forest"))
      .setOrigin(0.5, 1)
      .setDisplaySize(GAME_W * 1.04, 215)
      .setAlpha(0.66);

    // 顶部与底部深蓝电影渐变遮罩，让标题和按钮极度通透可读
    this.add.rectangle(0, 0, GAME_W, GAME_H, 0x081024, 0.36).setOrigin(0);
    addMenuAtmosphere(this, 0xffe082);

    // 柔和太阳圣光晕
    if (this.textures.exists("vfx_glow")) {
      const heroGlow = this.add
        .image(GAME_W / 2, 138, "vfx_glow")
        .setScale(5.6, 2.3)
        .setTint(0xffd86b)
        .setAlpha(0.22)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(2);
      this.tweens.add({
        targets: heroGlow,
        alpha: 0.32,
        scaleX: 6.1,
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    }

    // 活灵活现的主角展示（左下方带呼吸光晕和奔跑动画）
    if (this.textures.exists("vfx_shadow")) {
      this.add.image(162, GAME_H - 64, "vfx_shadow").setScale(1.15, 0.78).setAlpha(0.6).setDepth(3);
    }
    const hero = this.add.sprite(162, GAME_H - 64, "run_0").setOrigin(0.5, 1).setScale(1.08).setDepth(4);
    hero.play("anim_run");
    this.tweens.add({
      targets: hero,
      y: GAME_H - 70,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    // 轻盈漂浮玩具伙伴
    const toys = [
      { key: toyTex("turtle", 0), x: 108, y: 204, s: 0.62 },
      { key: toyTex("catBalloon", 0), x: 842, y: 204, s: 0.66 },
      { key: toyTex("bee", 0), x: 774, y: 120, s: 0.48 },
      { key: toyTex("pig", 0), x: 208, y: 126, s: 0.48 },
    ];
    toys.forEach((t, i) => {
      const img = this.add.image(t.x, t.y, t.key).setScale(t.s).setAlpha(0.94).setDepth(3);
      this.tweens.add({
        targets: img,
        y: t.y - 11,
        angle: i % 2 === 0 ? 4 : -4,
        duration: 1400 + i * 180,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    });

    // 右下角可爱小火车
    const train = this.add.image(GAME_W - 155, GAME_H - 72, "train").setScale(0.48).setFlipX(true).setAlpha(0.92).setDepth(3);
    this.tweens.add({
      targets: train,
      y: GAME_H - 76,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    // 主标题（现代饱满描边 + 轻浮动画）
    const titleGroup = this.add.container(GAME_W / 2, 126).setDepth(6);
    const badgeG = this.add.graphics();
    badgeG.fillStyle(0x0f1a36, 0.72).fillRoundedRect(-92, -68, 184, 24, 12);
    badgeG.lineStyle(1, 0xffd86b, 0.55).strokeRoundedRect(-92, -68, 184, 24, 12);
    const badgeTxt = uiText(this, 0, -56, "✦ 19 大奇幻世界 · 3 大玩法 ✦", {
      fontSize: "11px",
      fontStyle: "bold",
      color: "#ffe7a0",
    }).setOrigin(0.5);

    const title = uiText(this, 0, -6, "黄未宝大冒险", {
      fontSize: "56px",
      fontStyle: "bold",
      color: "#fff2a6",
      stroke: "#2d1d4e",
      strokeThickness: 10,
      shadow: { offsetX: 0, offsetY: 6, color: "#090d1f", blur: 12, fill: true },
    }).setOrigin(0.5);

    const sub = uiText(this, 0, 44, "玩具变身 · 极速彩虹跑酷 · 吸入吐星大冒险", {
      fontSize: "16px",
      color: "#e6f0ff",
      stroke: "#0b132b",
      strokeThickness: 4,
    }).setOrigin(0.5);

    titleGroup.add([badgeG, badgeTxt, title, sub]);
    this.tweens.add({
      targets: titleGroup,
      y: 120,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    // 主操作按钮组（高辨识度现代按钮）
    const startBtn = makeModernButton(this, GAME_W / 2, 286, {
      w: 312,
      h: 62,
      radius: 31,
      label: "▶  开始冒险",
      sublabel: "选择世界与玩法出发",
      fill: 0x22684b,
      hoverFill: 0x2c835f,
      accent: UI_PALETTE.mint,
      textColor: "#ffffff",
      fontSize: 22,
      onClick: () => this.guard(() => this.startAdventure()),
    });
    startBtn.container.setDepth(8);

    const helpBtn = makeModernButton(this, GAME_W / 2 - 84, 366, {
      w: 152,
      h: 44,
      radius: 22,
      label: "玩法指南",
      fill: 0x18294f,
      hoverFill: 0x243d72,
      accent: UI_PALETTE.cyan,
      fontSize: 15,
      onClick: () => this.openHelp(),
    });
    helpBtn.container.setDepth(8);

    const setBtn = makeModernButton(this, GAME_W / 2 + 84, 366, {
      w: 152,
      h: 44,
      radius: 22,
      label: "游戏设置",
      fill: 0x18294f,
      hoverFill: 0x243d72,
      accent: UI_PALETTE.gold,
      fontSize: 15,
      onClick: () => this.openSettings(),
    });
    setBtn.container.setDepth(8);

    // 底部存钱罐现代胶囊
    const save = loadSave();
    this.piggyBadge = makePillBadge(
      this,
      GAME_W / 2,
      GAME_H - 64,
      `🐷 存钱罐   ★ ${save.piggy.stars}   ·   金币 ${save.piggy.coins}`,
      { originX: 0.5, accent: UI_PALETTE.gold, textColor: "#ffe58a", depth: 8 },
    );

    uiText(this, GAME_W / 2, GAME_H - 22, "按 1 / 回车快速出发 · F 键全屏", {
      fontSize: "12px",
      color: UI_PALETTE.textMuted,
    })
      .setOrigin(0.5)
      .setDepth(8);

    this.input.keyboard?.on("keydown-ONE", () => this.startAdventure());
    this.input.keyboard?.on("keydown-ENTER", () => this.startAdventure());
    this.input.keyboard?.on("keydown-ESC", () => {
      if (this.overlay?.visible) this.closeOverlay();
    });
    this.input.once("pointerdown", () => sound.unlock());
  }

  private guard(fn: () => void) {
    if ((window as any).__introActive) return;
    fn();
  }

  private startAdventure() {
    this.guard(() => {
      if (this.chosen || this.overlay?.visible) return;
      this.chosen = true;
      sound.unlock();
      sound.sfx("select");
      this.cameras.main.fadeOut(200, 8, 14, 32);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start("Select"));
    });
  }

  private openHelp() {
    this.guard(() => {
      this.closeOverlay();
      const c = this.makeOverlay("玩法指南", 590, 476);
      const text = uiText(
        this,
        0,
        -12,
        "冒险流程：选 19 大奇幻景观 → 选玩法模式 → 开始闯关\n\n" +
          "🏃 跑酷竞速：空格 / ↑ 跳（支持二段跳和踩怪弹跳），↓ / S 滑铲。\n" +
          "    连续收集可触发连击升调，攒满 FEVER 爆发彩虹无敌冲刺！\n\n" +
          "🗺️ 横版闯关：A/D 移动，空格跳，Shift / K 疾风冲刺，J 旋转攻击，找金钥匙开门。\n\n" +
          "⭐ 卡比大冒险：按住 J / 吸 吸入小怪和玩具，松手吐星碎星墙；吸玩具立刻变身！\n\n" +
          "📱 触屏操作：左下方向，右下 跳 / 冲 / 技 / 吸；右上 II 随时暂停。\n" +
          "🏅 三枚奖章：过 = 过关，星 = 全星收集，伤 = 无伤完美。",
        {
          fontSize: "14px",
          color: "#dbe6fa",
          align: "left",
          lineSpacing: 8,
          wordWrap: { width: 516, useAdvancedWrap: true },
        },
      ).setOrigin(0.5);
      c.add(text);
      const back = makeModernButton(this, 0, 196, {
        w: 170,
        h: 42,
        label: "我知道了",
        accent: UI_PALETTE.cyan,
        onClick: () => this.closeOverlay(),
      });
      c.add(back.container);
    });
  }

  private openSettings() {
    this.guard(() => {
      this.closeOverlay();
      const c = this.makeOverlay("游戏设置", 480, 360);
      this.soundBtnHandle = makeModernButton(this, 0, -68, {
        w: 260,
        h: 44,
        label: sound.muted ? "🔊 声音：关" : "🔊 声音：开",
        accent: UI_PALETTE.cyan,
        onClick: () => {
          sound.unlock();
          sound.toggleMute();
          this.refreshSettings();
        },
      });
      this.fxBtnHandle = makeModernButton(this, 0, -8, {
        w: 260,
        h: 44,
        label: isReducedFx() ? "✨ 闪烁与震动：减弱" : "✨ 闪烁与震动：标准",
        accent: UI_PALETTE.gold,
        onClick: () => {
          setReducedFx(!isReducedFx());
          this.refreshSettings();
        },
      });
      const resetBtn = makeModernButton(this, 0, 52, {
        w: 260,
        h: 42,
        label: "清除本地存档",
        fill: 0x3b1b2b,
        hoverFill: 0x522238,
        accent: UI_PALETTE.coral,
        textColor: "#ffb8c2",
        onClick: () => this.handleReset(resetBtn),
      });
      const back = makeModernButton(this, 0, 128, {
        w: 164,
        h: 40,
        label: "返回",
        onClick: () => this.closeOverlay(),
      });
      c.add([this.soundBtnHandle.container, this.fxBtnHandle.container, resetBtn.container, back.container]);
    });
  }

  private handleReset(btn: ReturnType<typeof makeModernButton>) {
    if (!this.confirmReset) {
      this.confirmReset = true;
      btn.setLabel("再点一次确认清除");
      this.resetTimer?.remove();
      this.resetTimer = this.time.delayedCall(3000, () => {
        this.confirmReset = false;
        btn.setLabel("清除本地存档");
      });
      return;
    }
    this.confirmReset = false;
    this.resetTimer?.remove();
    clearSave();
    sound.setMuted(false);
    setReducedFx(false);
    const save = loadSave();
    this.piggyBadge?.setText(`🐷 存钱罐   ★ ${save.piggy.stars}   ·   金币 ${save.piggy.coins}`);
    this.refreshSettings();
    btn.setLabel("✓ 已清除存档");
  }

  private refreshSettings() {
    this.soundBtnHandle?.setLabel(sound.muted ? "🔊 声音：关" : "🔊 声音：开");
    this.fxBtnHandle?.setLabel(isReducedFx() ? "✨ 闪烁与震动：减弱" : "✨ 闪烁与震动：标准");
  }

  private makeOverlay(title: string, w: number, h: number) {
    const c = this.add.container(GAME_W / 2, GAME_H / 2).setScrollFactor(0).setDepth(4000);
    const dim = this.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x050916, 0.72)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive();
    const g = this.add.graphics();
    drawGlassPanel(g, 0, 0, w, h, { radius: 24, border: UI_PALETTE.gold, borderAlpha: 0.55, borderWidth: 1.8 });
    const t = uiText(this, 0, -h / 2 + 42, title, {
      fontSize: "26px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
    }).setOrigin(0.5);
    c.add([dim, g, t]);
    c.setScale(0.94).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 180, ease: "Back.out" });
    this.overlay = c;
    return c;
  }

  private closeOverlay() {
    this.overlay?.destroy();
    this.overlay = undefined;
    this.confirmReset = false;
    this.resetTimer?.remove();
  }
}

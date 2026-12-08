import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import { sound } from "../audio/sound";
import { isReducedFx, setReducedFx } from "../systems/accessibility";
import { drawGlassPanel, makeModernButton, UI_PALETTE, uiText, type ModernButtonHandle } from "./theme";

export interface PauseMenuOptions {
  help: string;
  exitLabel: string;
  onResume: () => void;
  onRestart: () => void;
  onExit: () => void;
}

/** 2026 现代磨砂玻璃局内暂停面板：继续 / 重开 / 退出 + 声音 + 无障碍特效开关。 */
export class PauseMenu {
  private container: Phaser.GameObjects.Container;
  private modal: Phaser.GameObjects.Container;
  private soundBtn: ModernButtonHandle;
  private fxBtn: ModernButtonHandle;

  constructor(
    private scene: Phaser.Scene,
    private opts: PauseMenuOptions,
  ) {
    const c = scene.add.container(GAME_W / 2, GAME_H / 2).setScrollFactor(0).setDepth(4000).setVisible(false);
    this.container = c;

    const dim = scene.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x040814, 0.68)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setInteractive();

    const modal = scene.add.container(0, 0);
    this.modal = modal;

    const panel = scene.add.graphics();
    drawGlassPanel(panel, 0, 0, 520, 412, {
      radius: 26,
      fill: UI_PALETTE.glassDark,
      alpha: 0.94,
      border: UI_PALETTE.gold,
      borderAlpha: 0.55,
      borderWidth: 1.8,
    });

    // 顶部细柔光条
    const accent = scene.add.graphics();
    accent.fillStyle(UI_PALETTE.gold, 0.85).fillRoundedRect(-56, -196, 112, 4, 2);

    const title = uiText(scene, 0, -158, "游戏暂停", {
      fontSize: "30px",
      fontStyle: "bold",
      color: UI_PALETTE.textGold,
      stroke: "#1c1205",
      strokeThickness: 4,
    }).setOrigin(0.5);

    // 操作说明玻璃卡片
    const helpBox = scene.add.graphics();
    helpBox.fillStyle(0x091126, 0.65).fillRoundedRect(-218, -124, 436, 76, 14);
    helpBox.lineStyle(1, 0xffffff, 0.12).strokeRoundedRect(-218, -124, 436, 76, 14);

    const help = uiText(scene, 0, -86, opts.help, {
      fontSize: "13px",
      color: "#d4e3ff",
      align: "center",
      lineSpacing: 6,
      wordWrap: { width: 400, useAdvancedWrap: true },
    }).setOrigin(0.5);

    modal.add([panel, accent, title, helpBox, help]);

    const resumeBtn = makeModernButton(scene, -110, -8, {
      w: 200,
      h: 46,
      label: "继续冒险",
      fill: 0x1e5c4a,
      hoverFill: 0x287860,
      accent: UI_PALETTE.mint,
      textColor: "#e8fff6",
      fontSize: 17,
      onClick: () => opts.onResume(),
    });

    const restartBtn = makeModernButton(scene, 110, -8, {
      w: 200,
      h: 46,
      label: "重开本关",
      fill: 0x1a2d57,
      hoverFill: 0x243e75,
      accent: UI_PALETTE.cyan,
      textColor: "#e6f5ff",
      fontSize: 17,
      onClick: () => opts.onRestart(),
    });

    const exitBtn = makeModernButton(scene, -110, 52, {
      w: 200,
      h: 44,
      label: opts.exitLabel,
      fill: 0x1a2645,
      hoverFill: 0x263763,
      accent: UI_PALETTE.gold,
      textColor: UI_PALETTE.textGold,
      fontSize: 16,
      onClick: () => opts.onExit(),
    });

    this.soundBtn = makeModernButton(scene, 110, 52, {
      w: 200,
      h: 44,
      label: "声音：开",
      fill: 0x1a2645,
      hoverFill: 0x263763,
      accent: 0xffffff,
      textColor: UI_PALETTE.textPrimary,
      fontSize: 16,
      onClick: () => {
        sound.unlock();
        sound.toggleMute();
        this.refreshSettings();
      },
    });

    this.fxBtn = makeModernButton(scene, 0, 112, {
      w: 260,
      h: 40,
      label: "闪烁与震屏：标准",
      fill: 0x14203c,
      hoverFill: 0x1f3159,
      accent: UI_PALETTE.pink,
      textColor: "#e8e4ff",
      fontSize: 14,
      onClick: () => {
        setReducedFx(!isReducedFx());
        this.refreshSettings();
      },
    });

    const hint = uiText(scene, 0, 168, "按 Esc 或 P 键快速返回游戏", {
      fontSize: "12px",
      color: UI_PALETTE.textMuted,
    }).setOrigin(0.5);

    modal.add([
      resumeBtn.container,
      restartBtn.container,
      exitBtn.container,
      this.soundBtn.container,
      this.fxBtn.container,
      hint,
    ]);
    c.add([dim, modal]);
  }

  show() {
    this.refreshSettings();
    this.container.setVisible(true);
    this.modal.setScale(0.92).setAlpha(0);
    // 注意：暂停时 scene.tweens 可能已 pauseAll，直接展示确保不会卡在透明状态
    this.modal.setScale(1).setAlpha(1);
  }

  hide() {
    this.container.setVisible(false);
  }

  private refreshSettings() {
    this.soundBtn.setLabel(sound.muted ? "声音：已静音" : "声音：开启");
    this.fxBtn.setLabel(isReducedFx() ? "闪烁与震屏：柔和" : "闪烁与震屏：标准");
  }
}

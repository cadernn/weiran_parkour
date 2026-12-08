import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";

/** 2026 现代圆润无衬线字体栈（彻底告别古早 monospace） */
export const UI_FONT =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif';

export const UI_PALETTE = {
  bgDeep: 0x0a1024,
  glassDark: 0x0f1a36,
  glassMid: 0x16264d,
  glassLight: 0x1f3566,
  gold: 0xffd86b,
  goldWarm: 0xffb84d,
  cyan: 0x6ee7ff,
  pink: 0xff8ec6,
  mint: 0x6ef2b8,
  coral: 0xff7b89,
  white: 0xffffff,
  textPrimary: "#f5f8ff",
  textGold: "#ffe58a",
  textSub: "#b8cae8",
  textMuted: "#8499bf",
};

/** 高清 2x 文本工厂，消除 Canvas 缩放导致的文字发虚 */
export function uiText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
) {
  return scene.add.text(x, y, text, {
    fontFamily: UI_FONT,
    color: UI_PALETTE.textPrimary,
    resolution: 2,
    ...style,
  });
}

/** 绘制现代多层磨砂玻璃圆角面板（带柔和投影 + 内高光条 + 细腻描边） */
export function drawGlassPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    radius?: number;
    fill?: number;
    alpha?: number;
    border?: number;
    borderAlpha?: number;
    borderWidth?: number;
    shadow?: boolean;
  } = {},
) {
  const r = opts.radius ?? 18;
  const fill = opts.fill ?? UI_PALETTE.glassDark;
  const alpha = opts.alpha ?? 0.88;
  const border = opts.border ?? 0xffffff;
  const borderAlpha = opts.borderAlpha ?? 0.2;
  const bw = opts.borderWidth ?? 1.5;

  g.clear();
  if (opts.shadow !== false) {
    g.fillStyle(0x030714, 0.42).fillRoundedRect(x - w / 2 + 2, y - h / 2 + 8, w, h, r);
  }
  // 主玻璃底
  g.fillStyle(fill, alpha).fillRoundedRect(x - w / 2, y - h / 2, w, h, r);
  // 顶部柔和玻璃高光反光层
  g.fillStyle(0xffffff, 0.065).fillRoundedRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, Math.min(h * 0.42, 48), {
    tl: Math.max(4, r - 2),
    tr: Math.max(4, r - 2),
    bl: 6,
    br: 6,
  });
  // 外描边
  g.lineStyle(bw, border, borderAlpha).strokeRoundedRect(x - w / 2, y - h / 2, w, h, r);
}

export interface ModernButtonOpts {
  w: number;
  h: number;
  label: string;
  sublabel?: string;
  fill?: number;
  hoverFill?: number;
  accent?: number;
  textColor?: string;
  fontSize?: number;
  radius?: number;
  onClick: () => void;
}

export interface ModernButtonHandle {
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  setLabel: (text: string) => void;
}

/** 现代弹性胶囊/圆角按钮（悬停上浮+外发光+按压回弹） */
export function makeModernButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  opts: ModernButtonOpts,
): ModernButtonHandle {
  const r = opts.radius ?? Math.min(opts.h / 2, 16);
  const fill = opts.fill ?? 0x1b2d56;
  const hoverFill = opts.hoverFill ?? 0x263f73;
  const accent = opts.accent ?? UI_PALETTE.gold;
  const textColor = opts.textColor ?? "#fff4d4";

  const container = scene.add.container(x, y);
  const gfx = scene.add.graphics();
  const draw = (hovered: boolean, pressed = false) => {
    gfx.clear();
    // 阴影
    gfx.fillStyle(0x040816, pressed ? 0.25 : 0.42).fillRoundedRect(-opts.w / 2, -opts.h / 2 + (pressed ? 2 : 5), opts.w, opts.h, r);
    // 悬停外光晕
    if (hovered) {
      gfx.lineStyle(6, accent, 0.18).strokeRoundedRect(-opts.w / 2 - 2, -opts.h / 2 - 2, opts.w + 4, opts.h + 4, r + 2);
    }
    // 按钮本体
    gfx.fillStyle(hovered ? hoverFill : fill, 0.96).fillRoundedRect(-opts.w / 2, -opts.h / 2, opts.w, opts.h, r);
    // 上半部分高光渐变模拟
    gfx.fillStyle(0xffffff, hovered ? 0.14 : 0.08).fillRoundedRect(-opts.w / 2 + 2, -opts.h / 2 + 2, opts.w - 4, opts.h * 0.46, {
      tl: Math.max(4, r - 2),
      tr: Math.max(4, r - 2),
      bl: 4,
      br: 4,
    });
    // 亮边
    gfx.lineStyle(hovered ? 2 : 1.5, accent, hovered ? 0.95 : 0.65).strokeRoundedRect(-opts.w / 2, -opts.h / 2, opts.w, opts.h, r);
  };
  draw(false);

  const label = uiText(scene, 0, opts.sublabel ? -7 : 0, opts.label, {
    fontSize: `${opts.fontSize ?? (opts.h >= 50 ? 21 : 16)}px`,
    fontStyle: "bold",
    color: textColor,
  }).setOrigin(0.5);

  const children: Phaser.GameObjects.GameObject[] = [gfx, label];
  if (opts.sublabel) {
    const sub = uiText(scene, 0, 12, opts.sublabel, {
      fontSize: "11px",
      color: UI_PALETTE.textSub,
    }).setOrigin(0.5);
    children.push(sub);
  }

  const hit = scene.add.rectangle(0, 0, opts.w, opts.h, 0xffffff, 0.001).setScrollFactor(0).setInteractive({ useHandCursor: true });
  let isOver = false;
  hit.on("pointerover", () => {
    isOver = true;
    draw(true);
    scene.tweens.add({ targets: container, scale: 1.035, duration: 110, ease: "Sine.out" });
  });
  hit.on("pointerout", () => {
    isOver = false;
    draw(false);
    scene.tweens.add({ targets: container, scale: 1, duration: 110, ease: "Sine.out" });
  });
  hit.on("pointerdown", () => {
    draw(isOver, true);
    scene.tweens.add({
      targets: container,
      scale: 0.96,
      duration: 60,
      yoyo: true,
      ease: "Sine.inOut",
    });
    opts.onClick();
  });
  children.push(hit);
  container.add(children);

  return {
    container,
    label,
    setLabel: (text: string) => label.setText(text),
  };
}

/** 现代顶部/角落玻璃胶囊（返回、声音开关、存钱罐） */
export function makePillBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  opts: {
    originX?: number;
    accent?: number;
    textColor?: string;
    interactive?: boolean;
    onClick?: () => void;
    depth?: number;
  } = {},
) {
  const originX = opts.originX ?? 0;
  const accent = opts.accent ?? 0xffffff;
  const c = scene.add.container(x, y).setScrollFactor(0).setDepth(opts.depth ?? 20);
  const label = uiText(scene, 0, 0, text, {
    fontSize: "13px",
    fontStyle: "bold",
    color: opts.textColor ?? UI_PALETTE.textPrimary,
  }).setOrigin(0.5);

  const gfx = scene.add.graphics();
  let hit: Phaser.GameObjects.Rectangle | undefined;
  const render = (hovered = false) => {
    const w = Math.max(76, Math.ceil(label.width) + 26);
    const h = 32;
    const offsetX = originX === 0 ? w / 2 : originX === 1 ? -w / 2 : 0;
    label.x = offsetX;
    gfx.clear();
    gfx.fillStyle(0x0c1630, hovered ? 0.9 : 0.72).fillRoundedRect(offsetX - w / 2, -h / 2, w, h, 16);
    gfx.fillStyle(0xffffff, 0.08).fillRoundedRect(offsetX - w / 2 + 2, -h / 2 + 2, w - 4, h * 0.45, 12);
    gfx.lineStyle(1.4, accent, hovered ? 0.8 : 0.32).strokeRoundedRect(offsetX - w / 2, -h / 2, w, h, 16);
    if (hit) {
      hit.setPosition(offsetX, 0);
      hit.setSize(w, h);
    }
  };

  if (opts.interactive || opts.onClick) {
    hit = scene.add.rectangle(0, 0, 100, 32, 0xffffff, 0.001).setScrollFactor(0).setInteractive({ useHandCursor: true });
    hit.on("pointerover", () => render(true));
    hit.on("pointerout", () => render(false));
    if (opts.onClick) hit.on("pointerdown", opts.onClick);
    c.add([gfx, label, hit]);
  } else {
    c.add([gfx, label]);
  }
  render(false);

  return {
    container: c,
    label,
    setText(next: string) {
      label.setText(next);
      render(false);
    },
  };
}

/** 菜单页动态光斑星尘背景，营造 2026 现代灵动大作氛围 */
export function addMenuAtmosphere(scene: Phaser.Scene, accentColor = 0xffe082) {
  const colors = [accentColor, 0x7fd8ff, 0xff9ecb, 0xffffff];
  for (let i = 0; i < 20; i++) {
    const orb = scene.add
      .image(
        Phaser.Math.Between(30, GAME_W - 30),
        Phaser.Math.Between(20, GAME_H - 20),
        i % 3 === 0 ? "vfx_spark" : "vfx_glow",
      )
      .setTint(colors[i % colors.length])
      .setScale(i % 3 === 0 ? Phaser.Math.FloatBetween(0.16, 0.34) : Phaser.Math.FloatBetween(0.12, 0.32))
      .setAlpha(Phaser.Math.FloatBetween(0.12, 0.38))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1);
    scene.tweens.add({
      targets: orb,
      y: orb.y - Phaser.Math.Between(14, 34),
      x: orb.x + Phaser.Math.Between(-18, 18),
      alpha: orb.alpha * 0.35,
      duration: Phaser.Math.Between(2200, 4400),
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
      delay: Phaser.Math.Between(0, 1200),
    });
  }
  if (scene.textures.exists("vfx_vignette")) {
    scene.add.image(GAME_W / 2, GAME_H / 2, "vfx_vignette").setDepth(1).setAlpha(0.75);
  }
}

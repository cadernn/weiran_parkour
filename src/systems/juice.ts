import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";
import type { BiomeId } from "../assets";
import { isReducedFx } from "./accessibility";
import { UI_FONT } from "../ui/theme";

/**
 * 2026 现代 Game Feel / Juice 引擎：
 * 负责 Hitstop 打击顿帧、柔和尘土/星芒粒子、冲击波环、残影、跳字、场景大气光效。
 */

const hitstopScenes = new WeakSet<Phaser.Scene>();

/** 短暂打击顿帧（30~60ms），带防重入锁与无障碍尊重 */
export function hitstop(scene: Phaser.Scene, ms = 42) {
  if (isReducedFx() || hitstopScenes.has(scene)) return;
  if (!scene.physics?.world || scene.physics.world.isPaused) return;
  hitstopScenes.add(scene);
  scene.physics.world.pause();
  window.setTimeout(() => {
    hitstopScenes.delete(scene);
    try {
      if (scene.sys?.isActive() && scene.physics?.world && !(scene as unknown as { paused?: boolean; choosing?: boolean }).paused && !(scene as unknown as { choosing?: boolean }).choosing) {
        scene.physics.world.resume();
      }
    } catch {
      // 场景已销毁时忽略
    }
  }, ms);
}

/** 柔和起跳 / 落地 / 滑铲尘土爆散 */
export function dustBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  opts: { count?: number; color?: number; spreadX?: number; rise?: number; scale?: number } = {},
) {
  const count = opts.count ?? 6;
  const color = opts.color ?? 0xf3f0e6;
  const spreadX = opts.spreadX ?? 34;
  const rise = opts.rise ?? 18;
  const baseScale = opts.scale ?? 0.34;

  for (let i = 0; i < count; i++) {
    const dir = count === 1 ? 0 : (i / (count - 1) - 0.5) * 2;
    const p = scene.add
      .image(x + dir * 10 + Phaser.Math.Between(-4, 4), y - Phaser.Math.Between(2, 8), "vfx_dust")
      .setTint(color)
      .setScale(baseScale * Phaser.Math.FloatBetween(0.65, 1.25))
      .setAlpha(0.75)
      .setDepth(21);
    scene.tweens.add({
      targets: p,
      x: p.x + dir * spreadX + Phaser.Math.Between(-12, 12),
      y: p.y - Phaser.Math.Between(6, rise + 10),
      scale: p.scale * 1.65,
      alpha: 0,
      duration: Phaser.Math.Between(260, 440),
      ease: "Cubic.out",
      onComplete: () => p.destroy(),
    });
  }
}

/** 现代扩散冲击波环（二段跳、重踏、冲刺、踩怪、星墙碎裂） */
export function ringWave(
  scene: Phaser.Scene,
  x: number,
  y: number,
  opts: { color?: number; startScale?: number; endScale?: number; duration?: number; alpha?: number; scaleYRatio?: number } = {},
) {
  const start = opts.startScale ?? 0.18;
  const end = opts.endScale ?? 1.05;
  const ratio = opts.scaleYRatio ?? 1;
  const ring = scene.add
    .image(x, y, "vfx_ring")
    .setTint(opts.color ?? 0xffffff)
    .setScale(start, start * ratio)
    .setAlpha(opts.alpha ?? 0.85)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(28);
  scene.tweens.add({
    targets: ring,
    scaleX: end,
    scaleY: end * ratio,
    alpha: 0,
    duration: opts.duration ?? 320,
    ease: "Cubic.out",
    onComplete: () => ring.destroy(),
  });
}

/** 收集 / 击杀 / 撞碎星芒光点飞溅 */
export function sparkBurst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  opts: { count?: number; colors?: number[]; speed?: number; scale?: number; duration?: number } = {},
) {
  const count = opts.count ?? 8;
  const colors = opts.colors ?? [0xffe77a, 0xffffff, 0x7fd8ff];
  const speed = opts.speed ?? 72;
  const baseScale = opts.scale ?? 0.42;
  const dur = opts.duration ?? 420;

  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.25, 0.25);
    const dist = speed * Phaser.Math.FloatBetween(0.55, 1.25);
    const s = scene.add
      .image(x, y, "vfx_spark")
      .setTint(colors[i % colors.length])
      .setScale(baseScale * Phaser.Math.FloatBetween(0.65, 1.35))
      .setAlpha(0.95)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(32);
    scene.tweens.add({
      targets: s,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      angle: Phaser.Math.Between(-140, 140),
      scale: 0.05,
      alpha: 0,
      duration: dur + Phaser.Math.Between(-60, 80),
      ease: "Cubic.out",
      onComplete: () => s.destroy(),
    });
  }
}

/** 礼花 / 通关彩带喷发 */
export function confettiBurst(scene: Phaser.Scene, x: number, y: number, count = 20) {
  const palette = [0xffe066, 0xff7eb6, 0x7fd8ff, 0x7cf29c, 0xc39bff, 0xffa96b];
  for (let i = 0; i < count; i++) {
    const c = scene.add
      .image(x, y, "vfx_confetti")
      .setTint(palette[i % palette.length])
      .setScale(Phaser.Math.FloatBetween(0.7, 1.25))
      .setAngle(Phaser.Math.Between(0, 360))
      .setDepth(35);
    const dx = Phaser.Math.Between(-150, 150);
    const dy = Phaser.Math.Between(-160, -40);
    scene.tweens.add({
      targets: c,
      x: x + dx,
      y: y + dy + 160,
      angle: c.angle + Phaser.Math.Between(-360, 360),
      alpha: 0,
      duration: Phaser.Math.Between(650, 1100),
      ease: "Sine.out",
      onComplete: () => c.destroy(),
    });
  }
}

/** 冲刺 / 冰滑 / FEVER 幻影残影 */
export function spawnAfterimage(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image,
  tint = 0x7fd8ff,
  alpha = 0.42,
) {
  if (!target.active) return;
  const ghost = scene.add
    .image(target.x, target.y, target.texture.key, target.frame?.name)
    .setOrigin(target.originX, target.originY)
    .setScale(target.scaleX, target.scaleY)
    .setFlipX(target.flipX)
    .setRotation(target.rotation)
    .setTint(tint)
    .setAlpha(alpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(Math.max(1, target.depth - 1));
  scene.tweens.add({
    targets: ghost,
    alpha: 0,
    scaleX: target.scaleX * 0.92,
    scaleY: target.scaleY * 0.96,
    duration: 210,
    ease: "Quad.out",
    onComplete: () => ghost.destroy(),
  });
}

/** 受击闪白反馈 */
export function flashWhite(scene: Phaser.Scene, target: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, ms = 90) {
  if (!target.active) return;
  target.setTintFill(0xffffff);
  scene.time.delayedCall(ms, () => {
    if (target.active) target.clearTint();
  });
}

/** 弹性现代跳字（带弹出缩放、清晰描边与柔和缓动） */
export function popNumber(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color = "#ffe77a",
  scale = 1,
) {
  const t = scene.add
    .text(x, y - 16, text, {
      fontFamily: UI_FONT,
      fontSize: `${Math.round(16 * scale)}px`,
      fontStyle: "bold",
      color,
      stroke: "#091024",
      strokeThickness: 4,
      resolution: 2,
    })
    .setOrigin(0.5)
    .setScale(0.45)
    .setDepth(45);

  scene.tweens.add({
    targets: t,
    scale: 1.08,
    y: y - 34,
    duration: 140,
    ease: "Back.out",
    onComplete: () => {
      if (!t.active) return;
      scene.tweens.add({
        targets: t,
        scale: 0.95,
        y: y - 74,
        alpha: 0,
        duration: 540,
        ease: "Cubic.out",
        onComplete: () => t.destroy(),
      });
    },
  });
}

/** 物品拾取后流光飞向 HUD 的点睛反馈 */
export function flyToHud(
  scene: Phaser.Scene,
  worldX: number,
  worldY: number,
  targetScreenX: number,
  targetScreenY: number,
  tex: string,
  scale = 0.16,
) {
  const cam = scene.cameras.main;
  const sx = worldX - cam.scrollX;
  const sy = worldY - cam.scrollY;
  const icon = scene.add
    .image(sx, sy, tex)
    .setScale(scale)
    .setScrollFactor(0)
    .setDepth(1150);
  scene.tweens.add({
    targets: icon,
    x: targetScreenX,
    y: targetScreenY,
    scale: scale * 0.65,
    alpha: 0.25,
    duration: 360,
    ease: "Cubic.in",
    onComplete: () => icon.destroy(),
  });
}

/** 场景氛围粒子 + 电影级光晕与轻暗角，彻底告别扁平贴纸感 */
export interface AtmosphereHandle {
  update: (delta: number, fever?: boolean) => void;
  destroy: () => void;
}

interface BiomeAtmoSpec {
  particleColors: number[];
  tex: "vfx_spark" | "vfx_dust" | "vfx_glow" | "vfx_confetti";
  vx: [number, number];
  vy: [number, number];
  scale: [number, number];
  alpha: number;
  sunColor: number;
  sunAlpha: number;
}

const BIOME_ATMO: Partial<Record<BiomeId, BiomeAtmoSpec>> = {
  forest: { particleColors: [0xd9ff9e, 0xfff3a8, 0xa8ffdb], tex: "vfx_glow", vx: [-16, -5], vy: [-12, 8], scale: [0.06, 0.13], alpha: 0.55, sunColor: 0xfff2b2, sunAlpha: 0.24 },
  desert: { particleColors: [0xffe09e, 0xffc66e], tex: "vfx_dust", vx: [-55, -24], vy: [-6, 10], scale: [0.1, 0.2], alpha: 0.28, sunColor: 0xffd27a, sunAlpha: 0.26 },
  snow: { particleColors: [0xffffff, 0xd8f0ff], tex: "vfx_dust", vx: [-28, -8], vy: [20, 48], scale: [0.08, 0.18], alpha: 0.62, sunColor: 0xd8f0ff, sunAlpha: 0.2 },
  snowvillage: { particleColors: [0xffffff, 0xc2e9ff], tex: "vfx_dust", vx: [-22, -6], vy: [18, 42], scale: [0.09, 0.18], alpha: 0.65, sunColor: 0x99f0e8, sunAlpha: 0.22 },
  candy: { particleColors: [0xffb8dc, 0xfff0a0, 0xa8ecff], tex: "vfx_spark", vx: [-18, -6], vy: [-14, 10], scale: [0.14, 0.24], alpha: 0.55, sunColor: 0xffd6ec, sunAlpha: 0.22 },
  sakura: { particleColors: [0xffb7d5, 0xffd9ea, 0xffffff], tex: "vfx_confetti", vx: [-45, -18], vy: [16, 38], scale: [0.45, 0.85], alpha: 0.72, sunColor: 0xffd1e6, sunAlpha: 0.24 },
  volcano: { particleColors: [0xff8c3b, 0xffe066, 0xff4d2a], tex: "vfx_glow", vx: [-26, -8], vy: [-42, -16], scale: [0.06, 0.14], alpha: 0.65, sunColor: 0xff6b35, sunAlpha: 0.2 },
  ocean: { particleColors: [0xaef3ff, 0xffffff, 0x6fd4ff], tex: "vfx_glow", vx: [-14, -4], vy: [-34, -14], scale: [0.07, 0.16], alpha: 0.48, sunColor: 0x7ae8ff, sunAlpha: 0.22 },
  space: { particleColors: [0xb8d8ff, 0xe8b8ff, 0xffffff], tex: "vfx_spark", vx: [-20, -6], vy: [-4, 4], scale: [0.12, 0.24], alpha: 0.65, sunColor: 0x8ea8ff, sunAlpha: 0.16 },
  crystal: { particleColors: [0x9bf0ff, 0xd4a6ff, 0xffffff], tex: "vfx_spark", vx: [-12, 4], vy: [-14, 8], scale: [0.12, 0.24], alpha: 0.62, sunColor: 0x90e0ff, sunAlpha: 0.16 },
  ghost: { particleColors: [0xd9a6ff, 0x8ef5e4], tex: "vfx_glow", vx: [-16, 4], vy: [-20, -4], scale: [0.08, 0.16], alpha: 0.5, sunColor: 0xa46bff, sunAlpha: 0.15 },
  nightcity: { particleColors: [0x7fd8ff, 0xff7eb6, 0xffe066], tex: "vfx_glow", vx: [-22, -8], vy: [-8, 8], scale: [0.06, 0.12], alpha: 0.45, sunColor: 0x6280ff, sunAlpha: 0.16 },
  rainbow: { particleColors: [0xffe066, 0xff85c0, 0x7fd8ff, 0x7cf29c], tex: "vfx_spark", vx: [-34, -14], vy: [-10, 10], scale: [0.14, 0.26], alpha: 0.65, sunColor: 0xfff5c0, sunAlpha: 0.24 },
};

const DEFAULT_ATMO: BiomeAtmoSpec = {
  particleColors: [0xffffff, 0xffe7a8, 0xb8e4ff],
  tex: "vfx_glow",
  vx: [-20, -6],
  vy: [-10, 10],
  scale: [0.06, 0.13],
  alpha: 0.45,
  sunColor: 0xfff0c2,
  sunAlpha: 0.2,
};

export function createAtmosphere(scene: Phaser.Scene, biomeId: BiomeId): AtmosphereHandle {
  const spec = BIOME_ATMO[biomeId] ?? DEFAULT_ATMO;
  const items: { sprite: Phaser.GameObjects.Image; vx: number; vy: number; phase: number; baseAlpha: number }[] = [];

  // 柔和天空光晕（右上角暖阳/冷月大气散射）
  const sunGlow = scene.add
    .image(GAME_W * 0.84, 68, "vfx_glow")
    .setScrollFactor(0)
    .setScale(5.2, 3.8)
    .setTint(spec.sunColor)
    .setAlpha(spec.sunAlpha)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(2);

  // 轻度电影暗角（提高前景可读性）
  const vignette = scene.add
    .image(GAME_W / 2, GAME_H / 2, "vfx_vignette")
    .setScrollFactor(0)
    .setDepth(820)
    .setAlpha(0.82);

  // 速度线池（FEVER 或冲刺时显现）
  const streaks: { sprite: Phaser.GameObjects.Image; speed: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const s = scene.add
      .image(Phaser.Math.Between(0, GAME_W), Phaser.Math.Between(36, GAME_H - 36), "vfx_streak")
      .setScrollFactor(0)
      .setScale(Phaser.Math.FloatBetween(0.7, 1.5), Phaser.Math.FloatBetween(0.5, 1.2))
      .setTint(i % 2 === 0 ? 0xffe77a : 0x8ef5ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(810);
    streaks.push({ sprite: s, speed: Phaser.Math.FloatBetween(950, 1650) });
  }

  // 环境漂浮微粒（萤火/雪花/花瓣/星尘）
  const count = isReducedFx() ? 8 : 18;
  for (let i = 0; i < count; i++) {
    const tex = spec.tex;
    const baseAlpha = spec.alpha * Phaser.Math.FloatBetween(0.5, 1);
    const sprite = scene.add
      .image(Phaser.Math.Between(0, GAME_W), Phaser.Math.Between(24, GAME_H - 64), tex)
      .setScrollFactor(0)
      .setTint(spec.particleColors[i % spec.particleColors.length])
      .setScale(Phaser.Math.FloatBetween(spec.scale[0], spec.scale[1]))
      .setAlpha(baseAlpha)
      .setBlendMode(tex === "vfx_confetti" ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
      .setDepth(i % 3 === 0 ? 29 : 4);
    items.push({
      sprite,
      vx: Phaser.Math.FloatBetween(spec.vx[0], spec.vx[1]),
      vy: Phaser.Math.FloatBetween(spec.vy[0], spec.vy[1]),
      phase: Math.random() * Math.PI * 2,
      baseAlpha,
    });
  }

  let elapsed = 0;
  return {
    update(delta: number, fever = false) {
      const dt = delta / 1000;
      elapsed += dt;
      sunGlow.setAlpha(spec.sunAlpha * (0.9 + Math.sin(elapsed * 0.9) * 0.1));
      for (const it of items) {
        it.sprite.x += it.vx * dt * (fever ? 2.4 : 1);
        it.sprite.y += (it.vy + Math.sin(elapsed * 1.8 + it.phase) * 8) * dt;
        if (spec.tex === "vfx_confetti") it.sprite.angle += 55 * dt;
        it.sprite.setAlpha(it.baseAlpha * (0.65 + 0.35 * Math.sin(elapsed * 2.4 + it.phase)));
        if (it.sprite.x < -30) it.sprite.x = GAME_W + 30;
        if (it.sprite.x > GAME_W + 30) it.sprite.x = -30;
        if (it.sprite.y < -30) it.sprite.y = GAME_H - 40;
        if (it.sprite.y > GAME_H + 20) it.sprite.y = -20;
      }
      for (const st of streaks) {
        const targetAlpha = fever && !isReducedFx() ? 0.34 : 0;
        st.sprite.alpha = Phaser.Math.Linear(st.sprite.alpha, targetAlpha, Math.min(1, dt * 8));
        if (st.sprite.alpha > 0.01) {
          st.sprite.x -= st.speed * dt;
          if (st.sprite.x < -120) {
            st.sprite.x = GAME_W + Phaser.Math.Between(60, 220);
            st.sprite.y = Phaser.Math.Between(28, GAME_H - 36);
          }
        }
      }
    },
    destroy() {
      sunGlow.destroy();
      vignette.destroy();
      items.forEach((it) => it.sprite.destroy());
      streaks.forEach((st) => st.sprite.destroy());
    },
  };
}

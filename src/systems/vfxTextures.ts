import Phaser from "phaser";
import { GAME_H, GAME_W } from "../config";

/**
 * 程序化生成 2026 现代高清 VFX 贴图集（仅在 BootScene 生成一次）。
 * 让粒子、阴影、光晕、冲击波、速度线、电影暗角具备细腻渐变与柔光质感。
 */
export function ensureVfxTextures(scene: Phaser.Scene) {
  const mk = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    tex.refresh();
  };

  // 1. 柔和径向光晕（道具微光、太阳大气光、冲刺光环）
  mk("vfx_glow", 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,255,255,0.58)");
    g.addColorStop(0.65, "rgba(255,255,255,0.14)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // 2. 四角星芒粒子（收集闪耀、连击、暴击、星尘）
  mk("vfx_spark", 64, 64, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    // 柔光核
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 锐利四角星芒
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.quadraticCurveTo(cx + 3, cy - 3, w - 3, cy);
    ctx.quadraticCurveTo(cx + 3, cy + 3, cx, h - 3);
    ctx.quadraticCurveTo(cx - 3, cy + 3, 3, cy);
    ctx.quadraticCurveTo(cx - 3, cy - 3, cx, 3);
    ctx.closePath();
    ctx.fill();
  });

  // 3. 软云尘埃团（扬尘、落地气浪、火车蒸汽）
  mk("vfx_dust", 64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.45, h * 0.42, 4, w / 2, h / 2, 28);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.55, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // 4. 冲击波扩散环（二段跳、重踏、冲刺、破墙、Boss 击退）
  mk("vfx_ring", 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 5. 角色 / 敌人地面接触阴影
  mk("vfx_shadow", 96, 32, (ctx, w, h) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(1, h / w);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w / 2);
    g.addColorStop(0, "rgba(8,12,28,0.52)");
    g.addColorStop(0.6, "rgba(8,12,28,0.24)");
    g.addColorStop(1, "rgba(8,12,28,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 6. 横向流光速度线（冲刺 / Fever）
  mk("vfx_streak", 160, 14, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,0.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, h * 0.25, w, h * 0.5, h * 0.25);
    ctx.fill();
  });

  // 7. 彩带高光片
  mk("vfx_confetti", 18, 12, (ctx, w, h) => {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 3);
    ctx.fill();
  });

  // 8. 轻度电影暗角遮罩（增加画面立体感与景深）
  mk("vfx_vignette", GAME_W, GAME_H, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.48, w * 0.34, w / 2, h * 0.5, w * 0.72);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.75, "rgba(8,14,32,0.06)");
    g.addColorStop(1, "rgba(6,10,24,0.28)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

import Phaser from "phaser";
import { GAME_H, GAME_W, GROUND_Y, PHYS } from "../config";
import type { Player } from "../entities/Player";
import { sound } from "../audio/sound";
import { dustBurst, ringWave, sparkBurst } from "../systems/juice";
import type { BiomeEnv } from "./biomes";

interface HazardStyle {
  color: number;
  stroke: number;
  glow: number;
  radius: number;
}

interface LightStyle {
  inner: string;
  mid: string;
}

/**
 * 2026 现代景观专属环境机制：
 * - water/space：低重力、游泳/漂浮 + 柔和氛围色调
 * - candy/mushroom：发光软糖/蘑菇弹床 + 弹跳冲击波
 * - sky/sakura/rainbow：动态气流风场 + 流光风线
 * - volcano/pirate/dino/snowvillage：带地面落点预警圈的落物 + 落地扬尘
 * - toyfactory/clockwork：多层柔和蒸汽喷口
 * - crystal/ghost：通透洞窟暗调 + 柔光护体光晕（不洗白主角）
 * - nightcity：霓虹雨夜 + 斜向光雨
 */
export class BiomeEnvironment {
  private hazardTimer?: Phaser.Time.TimerEvent;
  private hazardStyle: HazardStyle = { color: 0xff8a3c, stroke: 0xffe066, glow: 0xff5a2a, radius: 6 };

  private bounceTimer?: Phaser.Time.TimerEvent;
  private pads: {
    x: number;
    sprite: Phaser.GameObjects.Ellipse;
    glow?: Phaser.GameObjects.Image;
    usedUntil: number;
  }[] = [];
  private padColor = 0xff9ecb;
  private padStroke = 0xffffff;

  private windTimer?: Phaser.Time.TimerEvent;
  private windDir = 0;
  private windUntil = 0;
  private windForce = 900;
  private windColor = 0xffffff;
  private windGfx?: Phaser.GameObjects.Graphics;

  private steamTimer?: Phaser.Time.TimerEvent;
  private steamColor = 0xdfe8f2;

  private dark?: Phaser.GameObjects.Rectangle;
  private light?: Phaser.GameObjects.Image;
  private nightGfx?: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    private env: BiomeEnv,
    private player: Player,
    private onHurt: () => void,
  ) {
    switch (env) {
      case "water":
        this.setupWater();
        break;
      case "space":
        this.setupSpace();
        break;
      case "candy":
        this.setupPads(0xff8ec6, 0xfff0f8, 3600);
        break;
      case "mushroom":
        this.setupPads(0xb584ff, 0xefe3ff, 3400);
        break;
      case "sky":
        this.setupWind(0xffffff, 900, 4800, "random");
        break;
      case "sakura":
        this.setupWind(0xffc2de, 700, 5200, "random");
        break;
      case "rainbow":
        this.setupWind(0xfff0a0, 1000, 3800, "forward");
        break;
      case "volcano":
        this.setupHazards({ color: 0xff8a3c, stroke: 0xffe066, glow: 0xff5a2a, radius: 7 }, 1350);
        break;
      case "pirate":
        this.setupHazards({ color: 0x3a3f4f, stroke: 0xffcf7a, glow: 0xff8a3d, radius: 8 }, 1600);
        break;
      case "dino":
        this.setupHazards({ color: 0x8b7a64, stroke: 0xd8c7a8, glow: 0x5c4a36, radius: 9 }, 1650);
        break;
      case "snowvillage":
        this.setupHazards({ color: 0xf2f8ff, stroke: 0xffffff, glow: 0x9ec9ff, radius: 7 }, 1500);
        break;
      case "toyfactory":
        this.setupSteam(0xe5effa, 2900);
        break;
      case "clockwork":
        this.setupSteam(0xd5e0ec, 2600);
        break;
      case "crystal":
        this.setupDark(0x06041a, 0.26, {
          inner: "rgba(155,235,255,0.42)",
          mid: "rgba(96,175,255,0.16)",
        });
        break;
      case "ghost":
        this.setupDark(0x110722, 0.34, {
          inner: "rgba(215,175,255,0.40)",
          mid: "rgba(145,95,235,0.16)",
        });
        break;
      case "nightcity":
        this.setupNight();
        break;
    }
  }

  private setupWater() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setGravityY(-PHYS.gravity * 0.55);
    this.player.envSpeedScale = 0.82;
    this.player.envJumpScale = 0.78;
    this.scene.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x1680b0, 0.08)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(850);
  }

  private setupSpace() {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setGravityY(-PHYS.gravity * 0.45);
    this.player.envJumpScale = 0.92;
    this.scene.add
      .rectangle(0, 0, GAME_W, GAME_H, 0x0c1438, 0.1)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(850);
  }

  private setupPads(color: number, stroke: number, delay: number) {
    this.padColor = color;
    this.padStroke = stroke;
    this.bounceTimer = this.scene.time.addEvent({
      delay,
      loop: true,
      callback: () => this.spawnPad(),
    });
    this.scene.time.delayedCall(700, () => this.spawnPad());
  }

  private spawnPad() {
    if (!this.player.active) return;
    const x = this.player.x + Phaser.Math.Between(-200, 240);
    const glow = this.scene.textures.exists("vfx_glow")
      ? this.scene.add
          .image(x, GROUND_Y - 6, "vfx_glow")
          .setTint(this.padColor)
          .setScale(0.72, 0.28)
          .setAlpha(0.45)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(8)
      : undefined;
    const pad = this.scene.add
      .ellipse(x, GROUND_Y - 6, 62, 18, this.padColor, 0.94)
      .setStrokeStyle(2, this.padStroke, 0.85)
      .setDepth(9);
    this.scene.tweens.add({
      targets: pad,
      scaleY: 0.74,
      scaleX: 1.06,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });
    const entry = { x, sprite: pad, glow, usedUntil: 0 };
    this.pads.push(entry);
    this.scene.time.delayedCall(9000, () => {
      pad.destroy();
      glow?.destroy();
      this.pads = this.pads.filter((p) => p !== entry);
    });
  }

  private setupWind(color: number, force: number, delay: number, mode: "random" | "forward") {
    this.windColor = color;
    this.windForce = force;
    this.windGfx = this.scene.add.graphics().setScrollFactor(0).setDepth(19).setAlpha(0);
    this.windTimer = this.scene.time.addEvent({
      delay,
      loop: true,
      callback: () => {
        this.windDir = mode === "forward" ? 1 : Math.random() < 0.5 ? -1 : 1;
        this.windUntil = this.scene.time.now + 1700;
        this.windGfx?.setAlpha(1);
      },
    });
  }

  private setupHazards(style: HazardStyle, delay: number) {
    this.hazardStyle = style;
    this.hazardTimer = this.scene.time.addEvent({
      delay,
      loop: true,
      callback: () => this.dropHazard(),
    });
  }

  private dropHazard() {
    if (!this.player.active) return;
    const style = this.hazardStyle;
    const x = this.player.x + Phaser.Math.Between(-240, 320);
    const startY = Math.min(40, this.player.y - 310);

    // 地面落点预警光环，让玩家能清晰预判并躲避
    const warn = this.scene.add
      .ellipse(x, GROUND_Y - 2, 34, 10, style.glow, 0.25)
      .setStrokeStyle(1.5, style.stroke, 0.85)
      .setDepth(8);
    this.scene.tweens.add({
      targets: warn,
      scaleX: 1.35,
      scaleY: 1.25,
      alpha: 0.7,
      duration: 240,
      yoyo: true,
      repeat: 1,
    });

    const hazard = this.scene.add
      .circle(x, startY, style.radius, style.color, 1)
      .setStrokeStyle(2, style.stroke, 0.95)
      .setDepth(18);
    const glow = this.scene.textures.exists("vfx_glow")
      ? this.scene.add
          .image(x, startY, "vfx_glow")
          .setTint(style.glow)
          .setScale(0.32)
          .setAlpha(0.65)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(17)
      : this.scene.add.circle(x, startY, style.radius * 2.3, style.glow, 0.26).setDepth(17);

    let consumed = false;
    this.scene.tweens.add({
      targets: [hazard, glow],
      y: GROUND_Y - 6,
      duration: 1020,
      ease: "Quad.in",
      onUpdate: () => {
        if (consumed || !hazard.active) return;
        if (Phaser.Math.Distance.Between(hazard.x, hazard.y, this.player.x, this.player.y - 42) > 28) return;
        consumed = true;
        this.onHurt();
        sparkBurst(this.scene, hazard.x, hazard.y, { count: 6, colors: [style.stroke, style.color] });
        hazard.destroy();
        glow.destroy();
        warn.destroy();
      },
      onComplete: () => {
        if (!consumed) {
          dustBurst(this.scene, x, GROUND_Y - 2, { count: 4, color: style.stroke, spreadX: 24, rise: 14, scale: 0.26 });
        }
        hazard.destroy();
        glow.destroy();
        warn.destroy();
      },
    });
  }

  private setupSteam(color: number, delay: number) {
    this.steamColor = color;
    this.steamTimer = this.scene.time.addEvent({
      delay,
      loop: true,
      callback: () => this.spawnSteam(),
    });
  }

  private spawnSteam() {
    if (!this.player.active) return;
    const x = this.player.x + Phaser.Math.Between(-220, 260);
    // 多层柔和蒸汽团上升
    for (let i = 0; i < 4; i++) {
      const puff = this.scene.textures.exists("vfx_dust")
        ? this.scene.add
            .image(x + Phaser.Math.Between(-12, 12), GROUND_Y - 8 - i * 10, "vfx_dust")
            .setTint(this.steamColor)
            .setScale(0.42 + i * 0.1)
            .setAlpha(0.55)
            .setDepth(10)
        : this.scene.add.ellipse(x, GROUND_Y - 12, 46, 20, this.steamColor, 0.45).setDepth(10);
      this.scene.tweens.add({
        targets: puff,
        y: GROUND_Y - 86 - i * 18,
        scaleX: puff.scaleX * 1.65,
        scaleY: puff.scaleY * 1.55,
        alpha: 0,
        duration: 620 + i * 70,
        ease: "Cubic.out",
        onComplete: () => puff.destroy(),
      });
    }
    if (this.player.onGround && Math.abs(this.player.x - x) < 38 && Math.abs(this.player.y - GROUND_Y) < 22) {
      this.player.popBounce(-780);
      ringWave(this.scene, x, GROUND_Y - 12, { color: 0xffffff, startScale: 0.2, endScale: 0.9, scaleYRatio: 0.4 });
      sound.sfx("stomp");
    }
  }

  private setupDark(tint: number, alpha: number, light?: LightStyle) {
    this.dark = this.scene.add
      .rectangle(0, 0, GAME_W, GAME_H, tint, alpha)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(840);
    if (!light) return;
    const key = `__light_soft_${tint.toString(16)}`;
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.createCanvas(key, 256, 256);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
        grad.addColorStop(0, light.inner);
        grad.addColorStop(0.5, light.mid);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        tex.refresh();
      }
    }
    // 柔光层放在玩家身后(depth 15)避免把主角本体洗成惨白一片，同时照亮洞窟周围
    this.light = this.scene.add
      .image(GAME_W / 2, GAME_H / 2, key)
      .setScrollFactor(0)
      .setDepth(15)
      .setScale(2.15)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.75);
  }

  private setupNight() {
    this.setupDark(0x091026, 0.24);
    this.nightGfx = this.scene.add.graphics().setScrollFactor(0).setDepth(28);
  }

  update(jumpDown: boolean, delta: number) {
    if (this.env === "water" && jumpDown) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      if (body.velocity.y > 40) body.setVelocityY(40);
    }
    if ((this.env === "crystal" || this.env === "ghost") && this.light) {
      const cam = this.scene.cameras.main;
      this.light.x = this.player.x - cam.scrollX;
      this.light.y = this.player.y - 48 - cam.scrollY;
      if (this.env === "ghost") {
        this.light.setAlpha(0.62 + Math.sin(this.scene.time.now / 150) * 0.14);
      }
    }
    if (this.env === "nightcity" && this.nightGfx) {
      const g = this.nightGfx;
      const now = this.scene.time.now;
      g.clear();
      for (let i = 0; i < 30; i++) {
        const x = (i * 73 + ((now * 0.48) % GAME_W)) % GAME_W;
        const y = (i * 59 + ((now * 0.65) % GAME_H)) % GAME_H;
        g.lineStyle(1.2, i % 4 === 0 ? 0xff9ecb : 0x8fd6ff, i % 4 === 0 ? 0.2 : 0.16);
        g.lineBetween(x, y, x - 4, y + 16);
      }
    }
    if (this.env === "candy" || this.env === "mushroom") {
      const now = this.scene.time.now;
      for (const pad of this.pads) {
        if (!pad.sprite.active || now < pad.usedUntil) continue;
        if (!this.player.onGround) continue;
        if (Math.abs(this.player.x - pad.x) > 36 || Math.abs(this.player.y - GROUND_Y) > 20) continue;
        pad.usedUntil = now + 700;
        this.player.popBounce(-820);
        this.scene.tweens.add({ targets: pad.sprite, scaleX: 1.32, scaleY: 0.45, duration: 110, yoyo: true, ease: "Back.out" });
        ringWave(this.scene, pad.x, GROUND_Y - 8, { color: this.padColor, startScale: 0.2, endScale: 0.95, scaleYRatio: 0.35 });
        sparkBurst(this.scene, pad.x, GROUND_Y - 14, { count: 7, colors: [this.padColor, 0xffffff] });
        sound.sfx("stomp");
      }
    }
    if (this.env === "sky" || this.env === "sakura" || this.env === "rainbow") {
      const now = this.scene.time.now;
      const g = this.windGfx;
      if (g) {
        g.clear();
        if (now < this.windUntil) {
          const body = this.player.body as Phaser.Physics.Arcade.Body;
          body.velocity.x += this.windDir * this.windForce * (delta / 1000);
          g.lineStyle(2, this.windColor, 0.24);
          for (let i = 0; i < 7; i++) {
            const y = 78 + ((now / 4 + i * 63) % 360);
            const rawX = ((now * 0.9 + i * 165) % (GAME_W + 120)) - 60;
            const x = this.windDir > 0 ? rawX : GAME_W - rawX;
            g.lineBetween(x, y, x + this.windDir * 78, y);
          }
        } else {
          g.setAlpha(0);
        }
      }
    }
  }

  destroy() {
    this.hazardTimer?.remove();
    this.bounceTimer?.remove();
    this.windTimer?.remove();
    this.steamTimer?.remove();
    this.dark?.destroy();
    this.light?.destroy();
    this.windGfx?.destroy();
    this.nightGfx?.destroy();
    this.pads.forEach((p) => {
      p.sprite.destroy();
      p.glow?.destroy();
    });
    this.pads = [];
  }
}

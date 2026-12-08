import Phaser from "phaser";
import { GROUND_Y, PHYS } from "../config";
import type { CardId } from "../systems/cards";
import { TOYS, toyTex, type ToyId } from "../systems/toys";

export interface InputState {
  jumpPressed: boolean;
  jumpDown: boolean;
  slideDown: boolean;
  /** 横版闯关 / 卡比用：-1 左 / 0 停 / 1 右；跑酷模式忽略 */
  moveX?: number;
  /** 横版闯关 / 卡比用：现代冲刺闪避 */
  dashPressed?: boolean;
}

type Pose = "idle" | "run" | "air" | "slide" | "stumble";

const BASE_SCALE = 0.85;

/** 主角：现代弹性动画 + 接触阴影 + 惯性手感 + 冲刺 + 土狼时间 + 跳跃预输入 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  private coyoteLeft = 0;
  private bufferLeft = 0;
  private airJumpsLeft = 0;
  private wasOnGround = true;
  private pose: Pose = "idle";
  private facing = 1;

  /** auto = 跑酷自动向右；free = 横版闯关自由左右移动 */
  controlMode: "auto" | "free" = "auto";
  /** 景观环境倍率：水域会降低移速和起跳，陆地为 1 */
  envSpeedScale = 1;
  envJumpScale = 1;
  /** 跑酷 Fever 狂热加速倍率 */
  feverSpeedScale = 1;

  /** 特殊道具剩余时间（毫秒），来自关卡内拾取 */
  iceSlide = 0;
  magnet = 0;
  missile = 0;

  /** 肉鸽能力卡带来的永久能力 */
  icePerm = false;
  magnetPerm = false;
  whistlePerm = false;
  missilePerm = false;
  fireworkPerm = false;
  stompPerm = false;
  extraAirJumps = 0;

  /** 受击硬直与无敌时间戳 */
  stumbleUntil = 0;
  shieldUntil = 0;

  /** 当前装备的玩具 / 坐骑 */
  toy: ToyId | null = null;
  toyUntil = 0;
  toyActionUntil = 0;
  /** 小蜜蜂空中冲刺的短暂加速窗口 */
  private toyDashUntil = 0;
  /** 现代自由模式冲刺窗口与冷却 */
  private dashUntil = 0;
  private dashCdUntil = 0;
  private dashDir = 1;

  /** 小猪弹簧剩余次数（落地自动弹跳） */
  pigBouncesLeft = 0;
  /** 弹跳后短暂跳过“松手截断跳跃” */
  private pigBounceUntil = 0;
  private pendingPigBounce = false;

  /** 空中按 ↓ 后落地会触发重踏 */
  private stompArmed = false;

  /** 2026 现代动画弹性与微反馈 */
  private squashX = 1;
  private squashY = 1;
  private lastAirVy = 0;
  private stepFxAt = 0;
  private shadow?: Phaser.GameObjects.Image;

  get isDashing() {
    return this.scene.time.now < this.dashUntil;
  }

  get dashReadyRatio() {
    const now = this.scene.time.now;
    if (now >= this.dashCdUntil) return 1;
    return Phaser.Math.Clamp(1 - (this.dashCdUntil - now) / 1050, 0, 1);
  }

  get toyActive() {
    return this.toy !== null && this.scene.time.now < this.toyUntil;
  }

  get activeToy(): ToyId | null {
    return this.toyActive ? this.toy : null;
  }

  /** 施加弹性挤压/拉伸，自动平滑回弹到 1 */
  squash(sx: number, sy: number) {
    this.squashX = sx;
    this.squashY = sy;
  }

  /** 拾取玩具：同一时间只能装备一件，新的会顶掉旧的 */
  activateToy(id: ToyId) {
    this.endToy();
    this.toy = id;
    this.toyUntil = this.scene.time.now + TOYS[id].duration;
    this.toyActionUntil = 0;
    this.toyDashUntil = 0;
    this.pigBouncesLeft = id === "pig" ? 3 : 0;
    this.pigBounceUntil = 0;
    this.pendingPigBounce = false;
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (id === "dinoBalloon") {
      body.setAllowGravity(false);
      body.setVelocityY(-80);
    } else {
      body.setAllowGravity(true);
    }
    if (id === "bee") this.airJumpsLeft = Math.max(this.airJumpsLeft, this.maxAirJumps);
    this.pose = "idle";
    this.squash(1.22, 0.8);
  }

  /** 结束玩具形态并恢复普通贴图 */
  endToy() {
    if (!this.toy) return;
    this.toy = null;
    this.toyUntil = 0;
    this.toyActionUntil = 0;
    this.toyDashUntil = 0;
    this.pigBouncesLeft = 0;
    this.pigBounceUntil = 0;
    this.pendingPigBounce = false;
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(true);
    this.pose = "idle";
    this.play("anim_idle", true);
    this.applyBody(false);
    this.squash(0.88, 1.14);
  }

  /** 短暂切到动作帧（撞碎 / 冲刺等演出） */
  triggerToyAction(ms = 360) {
    if (!this.toyActive) return;
    this.toyActionUntil = this.scene.time.now + ms;
    this.squash(1.16, 0.88);
  }

  /** 外部弹跳（踩怪 / 弹簧）：短暂跳过松手截断，保证弹起高度 */
  popBounce(velocity = -560) {
    this.setVelocityY(velocity);
    this.pigBounceUntil = this.scene.time.now + 450;
    this.squash(0.76, 1.24);
  }

  /** 当前生效的能力（临时道具 + 永久卡） */
  get iceOn() {
    return this.iceSlide > this.scene.time.now || this.icePerm;
  }
  get magnetOn() {
    return this.magnet > this.scene.time.now || this.magnetPerm;
  }
  get missileOn() {
    return this.missile > this.scene.time.now || this.missilePerm;
  }
  get maxAirJumps() {
    const beeBonus = this.toyActive && this.toy === "bee" ? 2 : 0;
    return PHYS.airJumps + this.extraAirJumps + beeBonus;
  }

  /** 装备一张能力卡 */
  applyCard(id: CardId) {
    switch (id) {
      case "ice":
        this.icePerm = true;
        break;
      case "magnet":
        this.magnetPerm = true;
        break;
      case "whistle":
        this.whistlePerm = true;
        break;
      case "missile":
        this.missilePerm = true;
        break;
      case "firework":
        this.fireworkPerm = true;
        break;
      case "stomp":
        this.stompPerm = true;
        break;
      case "tripleJump":
        this.extraAirJumps += 1;
        break;
    }
  }

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "idle_0");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setScale(BASE_SCALE);
    this.setDepth(20);

    const body = this.body as Phaser.Physics.Arcade.Body;
    this.applyBody(false);
    body.setMaxVelocity(640, PHYS.maxFall);
    body.setGravityY(0);

    // 地面动态接触阴影，让角色与场景自然融合
    if (scene.textures.exists("vfx_shadow")) {
      this.shadow = scene.add.image(x, y + 1, "vfx_shadow").setDepth(11).setAlpha(0.65).setScale(0.72, 0.65);
    }

    this.play("anim_idle");
  }

  override destroy(fromScene?: boolean) {
    this.shadow?.destroy();
    this.shadow = undefined;
    super.destroy(fromScene);
  }

  /** 碰撞体始终贴住贴图底部，换姿态/换帧都不会漂移 */
  private applyBody(sliding: boolean) {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const tex = this.texture.get();
    const h = sliding ? 46 : 84;
    const w = sliding ? 34 : 30;
    body.setSize(w, h, false);
    body.setOffset(Math.round((tex.width - w) / 2), Math.round(tex.height - h - 1));
  }

  private applyToyBody(id: ToyId) {
    const dims = TOYS[id].body;
    if (!dims) return;
    const body = this.body as Phaser.Physics.Arcade.Body;
    const tex = this.texture.get();
    body.setSize(dims.w, dims.h, false);
    body.setOffset(Math.round((tex.width - dims.w) / 2), Math.round(tex.height - dims.h - 1));
  }

  /** 玩具形态优先于 run/air 动画：整张换图，动作帧只短暂出现 */
  private setToyVisual(now: number) {
    if (!this.toy || !this.toyActive) return;
    const tex = toyTex(this.toy, now < this.toyActionUntil ? 2 : 1);
    if (this.texture.key !== tex) {
      this.anims.stop();
      this.setTexture(tex);
    }
    this.applyToyBody(this.toy);
  }

  get onGround() {
    const body = this.body as Phaser.Physics.Arcade.Body;
    return body.blocked.down || body.touching.down;
  }

  get isStumbling() {
    return this.scene.time.now < this.stumbleUntil;
  }

  get isShielded() {
    return this.scene.time.now < this.shieldUntil;
  }

  /** 受击：摔倒 + 弹性震动，由场景调用 */
  stumble() {
    if (this.isStumbling || this.isShielded) return false;
    this.stumbleUntil = this.scene.time.now + 750;
    this.shieldUntil = this.scene.time.now + 2600;
    this.setPose("stumble");
    this.setVelocityX(0);
    this.squash(1.22, 0.8);
    return true;
  }

  rescue(toX: number, toY: number) {
    this.endToy();
    this.stumbleUntil = this.scene.time.now + 200;
    this.shieldUntil = this.scene.time.now + 2400;
    this.stompArmed = false;
    this.dashUntil = 0;
    this.setPosition(toX, toY);
    this.setVelocity(0, 0);
    this.squash(0.86, 1.15);
  }

  tick(delta: number, input: InputState) {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;
    const dt = delta / 1000;

    // 玩具到期：恢复普通形态
    if (this.toy && now >= this.toyUntil) this.endToy();
    const toy = this.activeToy;

    // ---- 土狼时间 / 预输入计时 / 落地反馈 ----
    if (this.onGround) {
      this.coyoteLeft = PHYS.coyoteMs;
      this.airJumpsLeft = this.maxAirJumps;
      if (!this.wasOnGround) {
        const impact = Phaser.Math.Clamp(this.lastAirVy / 850, 0.2, 1);
        this.squash(1 + 0.24 * impact, 1 - 0.22 * impact);
        this.scene.events.emit("player:land", this.x, this.y, impact);
        if (this.stompArmed && this.stompPerm) this.scene.events.emit("player:stomp", this.x, this.y);
        this.stompArmed = false;
        // 小猪弹簧：落地后自动再弹一次
        if (this.toy === "pig" && this.pigBouncesLeft > 0) this.pendingPigBounce = true;
      }
      this.wasOnGround = true;
      this.lastAirVy = 0;
    } else {
      this.coyoteLeft = Math.max(0, this.coyoteLeft - delta);
      if (this.wasOnGround) this.wasOnGround = false;
      this.lastAirVy = Math.max(this.lastAirVy, body.velocity.y);
    }
    this.bufferLeft = input.jumpPressed ? PHYS.bufferMs : Math.max(0, this.bufferLeft - delta);

    // 小猪弹簧：落地的这一帧直接给一个更高的起跳速度（高度约 +50%）
    if (this.pendingPigBounce) {
      this.pendingPigBounce = false;
      this.pigBouncesLeft -= 1;
      this.setVelocityY(PHYS.jumpVel * Math.sqrt(1.5));
      this.squash(0.72, 1.3);
      this.pigBounceUntil = now + 520;
      this.bufferLeft = 0;
      this.coyoteLeft = 0;
      this.scene.events.emit("player:pigBounce", this.x, this.y, this.pigBouncesLeft);
      if (this.pigBouncesLeft <= 0) this.endToy();
    }

    if (this.isStumbling) {
      body.setVelocityX(body.velocity.x * 0.84);
      this.setPose("stumble");
      this.updateVisualPolish(delta, false);
      return;
    }

    // ---- 自由模式现代冲刺（Dash）----
    if (this.controlMode === "free" && input.dashPressed && now >= this.dashCdUntil && toy !== "dinoBalloon") {
      const moveX = input.moveX ?? 0;
      this.dashDir = moveX !== 0 ? moveX : this.facing;
      this.facing = this.dashDir;
      this.dashUntil = now + 170;
      this.dashCdUntil = now + 1050;
      this.shieldUntil = Math.max(this.shieldUntil, now + 210);
      this.squash(1.26, 0.82);
      this.scene.events.emit("player:dash", this.x, this.y, this.dashDir);
    }
    if (now < this.dashUntil) {
      body.setVelocity(this.dashDir * 560, 0);
      this.setFlipX(this.facing < 0);
      this.updateVisualPolish(delta, true);
      return;
    }

    // ---- 气球恐龙：飞行坐骑 ----
    if (toy === "dinoBalloon") {
      const ceiling = 240;
      const targetVy = input.slideDown ? 260 : input.jumpDown ? -240 : 110;
      body.setVelocityY(Phaser.Math.Linear(body.velocity.y, targetVy, Math.min(1, delta / 140)));
      if (this.y < ceiling) {
        this.setY(ceiling);
        if (body.velocity.y < 0) body.setVelocityY(0);
      }
      this.bufferLeft = 0;
      this.coyoteLeft = 0;
      const dir = this.controlMode === "free" ? (input.moveX ?? 0) : 1;
      if (dir !== 0) this.facing = dir;
      this.setVelocityX(PHYS.moveSpeed * 1.2 * this.feverSpeedScale * dir);
      this.setFlipX(this.controlMode === "free" && this.facing < 0);
      this.setToyVisual(now);
      this.setAlpha(this.isShielded ? (Math.floor(now / 85) % 2 ? 0.48 : 1) : 1);
      this.updateVisualPolish(delta, false);
      return;
    }

    // ---- 跳跃 ----
    const canGroundJump = this.coyoteLeft > 0;
    if (this.bufferLeft > 0 && (canGroundJump || this.airJumpsLeft > 0)) {
      const isAirJump = !canGroundJump;
      let jumpFactor = 1;
      if (toy === "boxDino") jumpFactor = 0.8;
      else if (toy === "turtle") jumpFactor = Math.sqrt(0.9);
      this.setVelocityY(PHYS.jumpVel * (isAirJump ? 0.92 : 1) * jumpFactor * this.envJumpScale);
      if (isAirJump) {
        this.airJumpsLeft--;
        this.squash(0.74, 1.26);
        if (toy === "bee") {
          this.triggerToyAction(240);
          this.toyDashUntil = now + 320;
          this.scene.events.emit("player:dash", this.x, this.y, this.facing);
        }
        this.scene.events.emit("player:doublejump", this.x, this.y);
      } else {
        this.squash(0.78, 1.24);
        this.scene.events.emit("player:jump", this.x, this.y);
      }
      this.bufferLeft = 0;
      this.coyoteLeft = 0;
    }

    // 松手截断跳跃高度（小猪弹簧的自动弹跳不受影响）
    if (!input.jumpDown && body.velocity.y < -180 && now > this.pigBounceUntil) {
      body.setVelocityY(body.velocity.y * PHYS.jumpCutFactor);
    }

    // ---- 玩具手感：滑翔 / 滞空 ----
    if (toy === "catBalloon") {
      const cap = input.jumpDown ? 40 : 150;
      if (body.velocity.y > cap) body.setVelocityY(cap);
    } else if (toy === "bee" && !this.onGround && input.jumpDown && body.velocity.y > 100) {
      body.setVelocityY(100);
    }

    // ---- 滑铲 / 速降 ----
    const slidingNow = this.onGround && input.slideDown;
    if (input.slideDown && !this.onGround) {
      body.setVelocityY(Math.min(body.velocity.y + 2600 * dt, PHYS.maxFall));
      this.stompArmed = true;
    }
    if (!toy || toy === "pig") this.setSliding(slidingNow);

    // ---- 水平移动（自由模式采用丝滑现代加减速惯性）----
    let speedFactor = 1;
    if (toy === "turtle") speedFactor = 0.9;
    else if (toy === "boxDino") speedFactor = 0.9;
    else if (toy === "catBalloon") speedFactor = 1.12;
    else if (toy === "bee") speedFactor = now < this.toyDashUntil ? 1.85 : 1.05;
    const targetSpeed =
      PHYS.moveSpeed *
      speedFactor *
      this.envSpeedScale *
      this.feverSpeedScale *
      (slidingNow && this.iceOn ? PHYS.slideFactor : 1);

    if (this.controlMode === "free") {
      const moveX = input.moveX ?? 0;
      if (moveX !== 0) this.facing = moveX;
      const desiredVx = moveX * targetSpeed;
      // 地面反应极快但有丝滑过渡，空中略微柔和
      const rate = this.onGround ? (moveX !== 0 ? 22 : 18) : (moveX !== 0 ? 12 : 6);
      const nextVx = Phaser.Math.Linear(body.velocity.x, desiredVx, Math.min(1, dt * rate));
      this.setVelocityX(Math.abs(nextVx) < 4 && moveX === 0 ? 0 : nextVx);
      this.setFlipX(this.facing < 0);
    } else {
      const nextVx = Phaser.Math.Linear(body.velocity.x, targetSpeed, Math.min(1, dt * 16));
      this.setVelocityX(nextVx);
      this.setFlipX(false);
    }

    // ---- 奔跑 / 滑铲脚底微尘节拍 ----
    if (this.onGround && Math.abs(body.velocity.x) > 110 && now >= this.stepFxAt) {
      this.stepFxAt = now + (slidingNow ? 85 : 195);
      this.scene.events.emit("player:step", this.x - this.facing * 12, this.y, slidingNow);
    }

    // ---- 动画 / 玩具形态 ----
    if (toy && toy !== "pig") this.setToyVisual(now);
    else if (!this.onGround) this.setPose("air");
    else if (slidingNow) this.setPose("slide");
    else if (this.controlMode === "free" && Math.abs(body.velocity.x) < 20) this.setPose("idle");
    else this.setPose("run");

    // 无敌闪烁（现代柔和脉冲而非刺眼闪烁）
    this.setAlpha(this.isShielded ? 0.62 + 0.38 * Math.sin(now / 45) : 1);
    this.updateVisualPolish(delta, slidingNow);
  }

  /** 每帧更新弹性回弹、奔跑倾角与地面接触阴影 */
  private updateVisualPolish(delta: number, sliding: boolean) {
    const dt = Math.min(0.05, delta / 1000);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const restX = sliding ? 1.07 : 1;
    const restY = sliding ? 0.93 : 1;
    this.squashX = Phaser.Math.Linear(this.squashX, restX, Math.min(1, dt * 15));
    this.squashY = Phaser.Math.Linear(this.squashY, restY, Math.min(1, dt * 15));
    this.setScale(BASE_SCALE * this.squashX, BASE_SCALE * this.squashY);

    // 奔跑与跳跃动态倾角（玩具飞行/摔倒不乱歪）
    let targetRot = 0;
    if (!this.isStumbling) {
      const vxRatio = Phaser.Math.Clamp(body.velocity.x / 360, -1.2, 1.2);
      if (this.onGround) {
        targetRot = vxRatio * (sliding ? 0.03 : 0.06);
      } else {
        targetRot = vxRatio * 0.05 + Phaser.Math.Clamp(body.velocity.y / 2200, -0.08, 0.09) * (this.facing || 1);
      }
    }
    this.rotation = Phaser.Math.Linear(this.rotation, targetRot, Math.min(1, dt * 14));

    // 动态地面接触阴影
    if (this.shadow) {
      const shadowY = this.onGround ? this.y + 1 : Math.min(GROUND_Y + 1, Math.max(this.y + 1, GROUND_Y + 1));
      const height = Math.max(0, shadowY - this.y);
      const factor = Phaser.Math.Clamp(1 - height / 240, 0.18, 1);
      this.shadow.setPosition(this.x, this.onGround ? this.y + 2 : shadowY);
      this.shadow.setScale(0.76 * factor * this.squashX, 0.58 * factor);
      this.shadow.setAlpha(this.y > GROUND_Y + 30 ? 0 : 0.62 * factor);
    }
  }

  private setSliding(on: boolean) {
    this.applyBody(on);
  }

  /** 切换单帧贴图（换的是整张 texture，不是当前图集里的帧） */
  private setStaticTexture(key: string, sliding: boolean) {
    this.anims.stop();
    if (this.texture.key !== key) this.setTexture(key);
    this.applyBody(sliding);
  }

  setPose(p: Pose) {
    if (p === this.pose) return;
    this.pose = p;
    if (p === "idle") this.play("anim_idle", true);
    else if (p === "run") this.play("anim_run", true);
    else if (p === "air") this.play("anim_air", true);
    else if (p === "slide") this.setStaticTexture("slide_0", true);
    else if (p === "stumble") this.setStaticTexture("stumble_0", false);
  }
}

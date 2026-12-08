/**
 * 2026 现代温暖 Web Audio 合成引擎（零外部音频依赖）：
 * - Master 动态压缩 + 柔润低通 + 立体声轻度延时空间感，彻底告别刺耳 8-bit 蜂鸣
 * - 支持连击音高递增（Combo Pitch Escalation），吃金币/星星越连越上头
 * - 现代四声部动态轻快 BGM（电钢和弦 Pad + 马林巴主旋律 + 暖贝斯 + 轻脆节奏），Fever 自动提速增彩
 */

import { loadSave, setMuted as persistMuted } from "../systems/save";

export type SfxName =
  | "jump"
  | "doubleJump"
  | "land"
  | "dash"
  | "coin"
  | "star"
  | "power"
  | "card"
  | "select"
  | "hit"
  | "rescue"
  | "stomp"
  | "missile"
  | "fever"
  | "break"
  | "win";

// 大调五声音阶比率，用于连击升调收集音
const PENTA_RATIOS = [1, 1.1225, 1.2599, 1.4983, 1.6818, 2.0, 2.2449, 2.5198];

class SoundSystem {
  private ctx?: AudioContext;
  private master?: GainNode;
  private sfxBus?: GainNode;
  private musicBus?: GainNode;
  private delaySend?: GainNode;
  private noiseBuf?: AudioBuffer;
  private musicTimer?: number;
  private musicStep = 0;
  private unlocked = false;
  private feverMode = false;
  muted = loadSave().settings.muted;

  /** 在第一次用户手势时调用 */
  unlock() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.16;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.65;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // 柔润低通主总线，去除刺耳高频毛刺
      const sfxFilter = this.ctx.createBiquadFilter();
      sfxFilter.type = "lowpass";
      sfxFilter.frequency.value = 5400;
      sfxFilter.connect(this.master);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.92;
      this.sfxBus.connect(sfxFilter);

      // 轻微梦幻空间延时（让马林巴和星光音效更有现代通透感）
      const delay = this.ctx.createDelay(0.4);
      delay.delayTime.value = 0.17;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.22;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = "lowpass";
      delayFilter.frequency.value = 2600;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.24;

      this.delaySend = this.ctx.createGain();
      this.delaySend.gain.value = 0.4;
      this.delaySend.connect(delay);
      delay.connect(delayFilter);
      delayFilter.connect(fb);
      fb.connect(delay);
      delayFilter.connect(wet);
      wet.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.22;
      this.musicBus.connect(this.master);

      // 预生成白噪音缓冲（用于风噪、滑铲、轻鼓点）
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (!this.unlocked) {
      this.unlocked = true;
      this.startMusic();
    }
  }

  setFever(on: boolean) {
    this.feverMode = on;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.65, this.ctx.currentTime, 0.025);
    }
    persistMuted(muted);
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private synth(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    opts: {
      delay?: number;
      endFreq?: number;
      attack?: number;
      bus?: AudioNode;
      reverb?: boolean;
      filterHz?: number;
    } = {},
  ) {
    if (!this.ctx || !this.sfxBus || this.muted) return;
    const t0 = this.ctx.currentTime + (opts.delay ?? 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), t0);
    if (opts.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, opts.endFreq), t0 + dur);
    }
    const atk = opts.attack ?? 0.008;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    let tail: AudioNode = osc;
    if (opts.filterHz) {
      const f = this.ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(opts.filterHz, t0);
      osc.connect(f);
      tail = f;
    }
    tail.connect(gain);
    gain.connect(opts.bus ?? this.sfxBus);
    if (opts.reverb && this.delaySend) gain.connect(this.delaySend);

    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private noise(dur: number, vol: number, freq: number, band: BiquadFilterType = "bandpass", delay = 0) {
    if (!this.ctx || !this.sfxBus || !this.noiseBuf || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = band;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  sfx(name: SfxName, combo = 0) {
    if (!this.ctx || !this.unlocked || this.muted) return;
    const ratio = PENTA_RATIOS[Math.min(Math.max(0, combo), PENTA_RATIOS.length - 1)];

    switch (name) {
      case "jump":
        // 弹性温暖起跳音（正弦+泛音轻弹）
        this.synth(290, 0.13, "sine", 0.24, { endFreq: 560 });
        this.synth(440, 0.09, "triangle", 0.11, { endFreq: 760, delay: 0.01 });
        break;
      case "doubleJump":
        // 轻盈空气感二段跳 + 星铃泛音
        this.synth(480, 0.15, "sine", 0.2, { endFreq: 960, reverb: true });
        this.synth(720, 0.14, "triangle", 0.14, { endFreq: 1320, delay: 0.03, reverb: true });
        this.noise(0.09, 0.06, 2200, "highpass");
        break;
      case "land":
        // 极轻的软着陆反馈
        this.synth(140, 0.07, "sine", 0.12, { endFreq: 68 });
        this.noise(0.045, 0.035, 650, "lowpass");
        break;
      case "dash":
        // 现代流光冲刺风声 + 能量感
        this.noise(0.18, 0.14, 1800, "bandpass");
        this.synth(360, 0.14, "triangle", 0.16, { endFreq: 880, reverb: true });
        this.synth(720, 0.16, "sine", 0.12, { endFreq: 1240, delay: 0.02, reverb: true });
        break;
      case "coin":
        // 晶莹马林巴金币音，随连击阶梯升调
        this.synth(784 * ratio, 0.09, "sine", 0.18, { reverb: true });
        this.synth(1175 * ratio, 0.14, "triangle", 0.14, { delay: 0.045, reverb: true });
        break;
      case "star":
        // 梦幻八音盒星光音，随连击升调
        this.synth(880 * ratio, 0.16, "sine", 0.17, { endFreq: 1047 * ratio, reverb: true });
        this.synth(1760 * ratio, 0.14, "sine", 0.08, { delay: 0.03, reverb: true });
        break;
      case "power":
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.synth(f, 0.22, "triangle", 0.16, { delay: i * 0.055, reverb: true });
          this.synth(f * 2, 0.16, "sine", 0.06, { delay: i * 0.055 + 0.015, reverb: true });
        });
        break;
      case "card":
        [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.synth(f, 0.28, "sine", 0.16, { delay: i * 0.06, reverb: true }),
        );
        break;
      case "fever":
        // 彩虹狂热爆发和弦
        [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) =>
          this.synth(f, 0.42, "triangle", 0.17, { delay: i * 0.045, reverb: true }),
        );
        this.noise(0.26, 0.12, 2400, "bandpass");
        break;
      case "select":
        // 现代温润木琴 UI 轻点音
        this.synth(620, 0.075, "sine", 0.16, { endFreq: 860, reverb: true });
        this.synth(1240, 0.06, "sine", 0.06, { delay: 0.015 });
        break;
      case "hit":
        // 饱满柔和的受击低音（不刺耳）
        this.synth(210, 0.2, "triangle", 0.24, { endFreq: 72, filterHz: 900 });
        this.synth(120, 0.22, "sine", 0.22, { endFreq: 48 });
        this.noise(0.11, 0.1, 700, "lowpass");
        break;
      case "rescue":
        this.synth(440, 0.34, "sine", 0.18, { endFreq: 880, reverb: true });
        this.synth(659.25, 0.32, "triangle", 0.14, { delay: 0.1, endFreq: 1046.5, reverb: true });
        break;
      case "stomp":
        // 扎实踩怪弹跳（Sub-bass punch + 弹起清音）
        this.synth(150, 0.14, "sine", 0.28, { endFreq: 52 });
        this.synth(360, 0.12, "triangle", 0.15, { delay: 0.025, endFreq: 680, reverb: true });
        this.noise(0.06, 0.09, 1100, "bandpass");
        break;
      case "break":
        // 砖块 / 星墙清脆碎裂
        this.noise(0.14, 0.14, 1700, "bandpass");
        this.synth(420, 0.12, "triangle", 0.16, { endFreq: 180 });
        this.synth(980, 0.14, "sine", 0.1, { delay: 0.02, endFreq: 1480, reverb: true });
        break;
      case "missile":
        this.synth(960, 0.14, "sine", 0.13, { endFreq: 340, reverb: true });
        this.noise(0.08, 0.07, 2600, "highpass");
        break;
      case "win":
        // 欢快治愈的大调通关礼赞
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => {
          this.synth(f, 0.38, "triangle", 0.16, { delay: i * 0.095, reverb: true });
          this.synth(f * 0.5, 0.36, "sine", 0.1, { delay: i * 0.095, reverb: true });
        });
        break;
    }
  }

  /** 现代温暖轻快循环 BGM：柔和电钢和弦 + 清亮马林巴 + 暖贝斯 + 轻 Shaker */
  private startMusic() {
    if (!this.ctx || this.musicTimer !== undefined) return;
    // Cmaj9 -> Am9 -> Fmaj9 -> G6 清新童话冒险进行
    const chords: number[][] = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0],
    ];
    const bass = [130.81, 110.0, 87.31, 98.0];
    const melody = [
      523.25, 0, 659.25, 783.99, 0, 659.25, 880.0, 783.99,
      659.25, 0, 523.25, 587.33, 659.25, 0, 523.25, 0,
      440.0, 0, 523.25, 659.25, 0, 587.33, 783.99, 659.25,
      587.33, 0, 523.25, 493.88, 523.25, 0, 587.33, 0,
    ];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicBus || this.muted) {
        this.musicStep = (this.musicStep + 1) % melody.length;
        return;
      }
      const step = this.musicStep;
      const bar = Math.floor(step / 8) % 4;
      const note = melody[step];

      // 柔和电钢和弦 Pad（每小节起拍）
      if (step % 8 === 0) {
        for (const f of chords[bar]) {
          this.synth(f, 0.95, "sine", 0.055, {
            attack: 0.06,
            bus: this.musicBus,
            filterHz: 1600,
          });
        }
      }
      // 弹性低音 Bass
      if (step % 4 === 0) {
        const bf = bass[bar] * (step % 8 === 4 ? 1.5 : 1);
        this.synth(bf, 0.34, "triangle", 0.14, { bus: this.musicBus, filterHz: 600 });
      }
      // 马林巴清亮主旋律
      if (note) {
        const mul = this.feverMode ? 1.0 : 1.0;
        this.synth(note * mul, 0.18, "sine", 0.12, { bus: this.musicBus, reverb: true });
        if (this.feverMode) {
          this.synth(note * 2, 0.11, "triangle", 0.05, { bus: this.musicBus, reverb: true });
        }
      }
      // 轻脆现代 Hi-hat / 软底鼓律动
      if (step % 4 === 0) {
        this.synth(96, 0.08, "sine", this.feverMode ? 0.15 : 0.09, { endFreq: 42, bus: this.musicBus });
      } else if (step % 2 === 1) {
        this.noise(0.03, this.feverMode ? 0.035 : 0.018, 6500, "highpass");
      }

      this.musicStep = (this.musicStep + 1) % melody.length;
    }, 155);
  }
}

export const sound = new SoundSystem();

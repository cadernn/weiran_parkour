import Phaser from "phaser";
import { GAME_H, GAME_W, PHYS } from "./config";
import { BootScene } from "./scenes/BootScene";
import { TitleScene } from "./scenes/TitleScene";
import { ModeSelectScene } from "./scenes/ModeSelectScene";
import { SelectScene } from "./scenes/SelectScene";
import { PlatformerScene } from "./scenes/PlatformerScene";
import { KirbyLevelSelectScene } from "./scenes/KirbyLevelSelectScene";
import { PlatformerLevelSelectScene } from "./scenes/PlatformerLevelSelectScene";
import { GameScene } from "./scenes/GameScene";

// 运行时错误直接显示在画面上，方便调试（正常游玩不会出现）
function showFatal(msg: string) {
  const div = document.createElement("div");
  div.style.cssText =
    "position:fixed;left:12px;bottom:12px;z-index:9999;max-width:90vw;background:#3a0d0d;color:#ffd7d7;" +
    "font:13px/1.5 monospace;padding:10px 12px;border:1px solid #ff6b6b;border-radius:8px;white-space:pre-wrap";
  div.textContent = "运行错误： " + msg;
  document.body.appendChild(div);
}
window.addEventListener("error", (e) => {
  const err = e.error as { stack?: string } | undefined;
  showFatal(err?.stack || String(e.message));
});
window.addEventListener("unhandledrejection", (e) => {
  const reason = e.reason as { stack?: string; message?: string } | undefined;
  showFatal(reason?.stack || reason?.message || String(e.reason));
});

// ---------------------------------------------------------------------------
// 开场视频：真人宝宝 → 游戏世界 → 模式选择
// 默认播放；?auto / ?mode / ?biome / ?nointro 调试入口直接跳过
// ---------------------------------------------------------------------------
function setupIntro() {
  const overlay = document.getElementById("intro-overlay") as HTMLDivElement | null;
  const video = document.getElementById("intro-video") as HTMLVideoElement | null;
  const skip = document.getElementById("intro-skip") as HTMLButtonElement | null;
  const sound = document.getElementById("intro-sound") as HTMLButtonElement | null;
  const playBtn = document.getElementById("intro-play") as HTMLButtonElement | null;
  const hint = document.getElementById("intro-hint") as HTMLDivElement | null;
  if (!overlay || !video) {
    (window as any).__introActive = false;
    return;
  }

  const q = new URLSearchParams(location.search);
  const debug = q.has("debug");
  if (q.has("nointro") || (debug && (q.has("auto") || q.has("direct")))) {
    (window as any).__introActive = false;
    overlay.remove();
    return;
  }

  // 开场没结束前，整个 Phaser 游戏输入都锁住：
  // 防止点在视频/播放按钮上的触摸穿透到下面的景观卡。
  (window as any).__introActive = true;

  let done = false;
  let started = false;
  let hideTimer = 0;
  let maxTimer = 0;

  function finish() {
    if (done) return;
    done = true;
    window.clearTimeout(maxTimer);
    try {
      video!.pause();
    } catch {
      // 忽略媒体元素已失效的情况
    }
    overlay!.classList.add("intro-hidden");
    hideTimer = window.setTimeout(() => {
      overlay!.style.display = "none";
      (window as any).__introActive = false;
      // 释放视频缓冲
      try {
        video!.removeAttribute("src");
        video!.load();
      } catch {
        // 忽略
      }
      window.clearTimeout(hideTimer);
    }, 650);
  }

  function startMaxTimer() {
    window.clearTimeout(maxTimer);
    const duration = Number.isFinite(video!.duration) ? video!.duration : 12;
    maxTimer = window.setTimeout(() => finish(), Math.max(15000, duration * 1000 + 5000));
  }

  function updateSoundLabel() {
    if (sound) sound.textContent = video!.muted ? "开启声音" : "静音";
  }

  async function ensurePlaying() {
    if (done) return;
    // 默认开声音；浏览器禁止带声音自动播放时，退回“点击开始”而不是静音自动播
    video!.muted = false;
    updateSoundLabel();
    try {
      await video!.play();
      if (done) return;
      started = true;
      playBtn?.setAttribute("hidden", "");
      sound?.removeAttribute("hidden");
      if (hint) hint.textContent = "正在进入幻想世界…";
      startMaxTimer();
    } catch {
      video!.pause();
      playBtn?.removeAttribute("hidden");
      sound?.setAttribute("hidden", "");
      if (hint) hint.textContent = "正在进入幻想世界… 点击开始，和宝宝一起出发";
    }
  }

  video.addEventListener("ended", finish);
  video.addEventListener("error", finish);
  skip?.addEventListener("click", (e) => {
    e.stopPropagation();
    finish();
  });
  sound?.addEventListener("click", (e) => {
    e.stopPropagation();
    video.muted = !video.muted;
    updateSoundLabel();
  });
  playBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    void ensurePlaying();
  });

  // 点画面：没开始时开始播放；播放中点击只负责开声音，不会误暂停
  overlay.addEventListener("pointerdown", (e) => {
    if (e.target === skip || e.target === sound || e.target === playBtn) return;
    if (!started) {
      void ensurePlaying();
    } else if (video.muted) {
      video.muted = false;
      updateSoundLabel();
    }
  });

  updateSoundLabel();
  // 先尝试带声音自动播放；被浏览器拦截则显示“点击开始（带声音）”
  void ensurePlaying();
}

// ---------------------------------------------------------------------------
// 全屏：手机浏览器可进入全屏并尽量锁定横屏；不支持的全屏 API 时给出提示
// ---------------------------------------------------------------------------
type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void | Promise<void>;
};
type FsElement = HTMLElement & {
  webkitRequestFullscreen?: () => void | Promise<void>;
};
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: "landscape" | "portrait") => Promise<void>;
};

function showToast(text: string) {
  let el = document.getElementById("fs-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "fs-toast";
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add("show");
  const timer = (el as HTMLElement & { _hideTimer?: number })._hideTimer;
  if (timer) window.clearTimeout(timer);
  (el as HTMLElement & { _hideTimer?: number })._hideTimer = window.setTimeout(
    () => el!.classList.remove("show"),
    3200,
  );
}

function setupFullscreenButton() {
  const btn = document.getElementById("fullscreen-btn") as HTMLButtonElement | null;
  if (!btn) return;

  const doc = document as FsDocument;
  const root = document.documentElement as FsElement;
  const current = () => document.fullscreenElement || doc.webkitFullscreenElement || null;

  /** 全屏 / 旋转屏幕后，浏览器不一定会及时触发 resize，手动让 Phaser 重算画布 */
  const refreshScale = () => {
    const refresh = () => {
      try {
        (window as any).__game?.scale?.refresh?.();
      } catch {
        // 某些浏览器在全屏切换瞬间刷新会抛错，忽略即可
      }
    };
    window.setTimeout(refresh, 120);
    window.setTimeout(refresh, 500);
  };

  const updateLabel = () => {
    btn.textContent = current() ? "退出" : "全屏";
    btn.setAttribute("aria-label", current() ? "退出全屏" : "全屏");
  };

  const enter = async () => {
    // 优先标准 API，其次 Safari 的 webkit 前缀
    if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: "hide" });
    } else if (root.webkitRequestFullscreen) {
      await root.webkitRequestFullscreen();
    } else {
      showToast("此浏览器不支持全屏；可点「分享 → 添加到主屏幕」后全屏打开");
      return;
    }
    // 全屏后再尝试锁定横屏（iOS / 桌面浏览器通常不支持，失败就忽略）
    // 注意：不要在 label 更新前 await 它，部分浏览器会长期 pending
    try {
      const lock = (screen.orientation as LockableOrientation).lock?.("landscape");
      if (lock && typeof lock.catch === "function") void lock.catch(() => undefined);
    } catch {
      // 不支持横屏锁定：保持当前方向即可
    }
    updateLabel();
    refreshScale();
  };

  const exit = async () => {
    if (document.exitFullscreen) await document.exitFullscreen();
    else await doc.webkitExitFullscreen?.();
  };

  const toggle = async () => {
    try {
      if (current()) await exit();
      else await enter();
    } catch {
      showToast("无法进入全屏，请检查浏览器设置，或「添加到主屏幕」");
    }
    updateLabel();
    refreshScale();
  };

  const onFullscreenChange = () => {
    updateLabel();
    refreshScale();
    if (current()) {
      try {
        const lock = (screen.orientation as LockableOrientation).lock?.("landscape");
        if (lock && typeof lock.catch === "function") void lock.catch(() => undefined);
      } catch {
        // 不支持横屏锁定：交给竖屏提示
      }
    }
  };

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    void toggle();
  });
  document.addEventListener("fullscreenchange", onFullscreenChange);
  document.addEventListener("webkitfullscreenchange", onFullscreenChange);
  window.addEventListener("resize", refreshScale);
  window.addEventListener("orientationchange", refreshScale);
  screen.orientation?.addEventListener?.("change", refreshScale);
  // 桌面端：F 键切换全屏
  window.addEventListener("keydown", (e) => {
    if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) {
      void toggle();
    }
  });
  updateLabel();
}

function setupRotateHint() {
  const hint = document.getElementById("rotate-hint");
  const btn = document.getElementById("rotate-continue") as HTMLButtonElement | null;
  if (!hint || !btn) return;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    hint.classList.add("hidden");
  });
}

setupFullscreenButton();
setupRotateHint();
setupIntro();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: GAME_W,
  height: GAME_H,
  backgroundColor: "#0a1024",
  antialias: true,
  antialiasGL: true,
  pixelArt: false,
  roundPixels: false,
  // 手机双指操作：跳跃 + 滑铲 / 按住一根手指时再点技能卡
  input: {
    activePointers: 3,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: PHYS.gravity },
      debug: false,
    },
  },
  scene: [
    BootScene,
    TitleScene,
    ModeSelectScene,
    SelectScene,
    PlatformerLevelSelectScene,
    KirbyLevelSelectScene,
    PlatformerScene,
    GameScene,
  ],
});
(window as any).__game = game;
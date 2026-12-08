import Phaser from "phaser";
import { loadShared, loadBiomePreview, ANIMS, BIOME_IDS, CORE_BIOMES, type BiomeId } from "../assets";
import { ensureVfxTextures } from "../systems/vfxTextures";
import { UI_FONT, UI_PALETTE } from "../ui/theme";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor("#0a1024");
    this.add
      .text(width / 2, height / 2 - 44, "黄未宝大冒险", {
        fontFamily: UI_FONT,
        fontSize: "28px",
        fontStyle: "bold",
        color: UI_PALETTE.textGold,
        resolution: 2,
      })
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 - 12, "正在进入幻想世界…", {
        fontFamily: UI_FONT,
        fontSize: "14px",
        color: UI_PALETTE.textSub,
        resolution: 2,
      })
      .setOrigin(0.5);
    const barBg = this.add.graphics();
    barBg.fillStyle(0x162447, 0.9).fillRoundedRect(width / 2 - 160, height / 2 + 16, 320, 12, 6);
    barBg.lineStyle(1.5, 0xffffff, 0.22).strokeRoundedRect(width / 2 - 160, height / 2 + 16, 320, 12, 6);

    const bar = this.add.graphics();
    this.load.on("progress", (v: number) => {
      bar.clear();
      const fillW = Math.max(12, 316 * v);
      bar.fillStyle(0xffd86b, 1).fillRoundedRect(width / 2 - 158, height / 2 + 18, fillW, 8, 4);
      bar.fillStyle(0xffffff, 0.35).fillRoundedRect(width / 2 - 158, height / 2 + 18, fillW, 3, 2);
    });
    this.load.json("asset-manifest", "assets/game/manifest.json");
    loadShared(this);
    // 标题页需要森林预览；其余新场景的预览由选景页按 manifest 就绪状态懒加载
    for (const id of CORE_BIOMES) loadBiomePreview(this, id);
  }

  create() {
    ensureVfxTextures(this);
    this.anims.create({
      key: "anim_idle",
      frames: ANIMS.idle.frames.map((k) => ({ key: k })),
      frameRate: ANIMS.idle.rate,
      repeat: -1,
    });
    this.anims.create({
      key: "anim_run",
      frames: ANIMS.run.frames.map((k) => ({ key: k })),
      frameRate: ANIMS.run.rate,
      repeat: -1,
    });
    this.anims.create({
      key: "anim_air",
      frames: ANIMS.air.frames.map((k) => ({ key: k })),
      frameRate: ANIMS.air.rate,
      repeat: 0,
    });

    // 正常入口一律先选景观、再选玩法。
    // 只有同时带 debug=1 的显式调试参数才直接开局：
    //   ?auto=1&debug=1
    //   ?direct=runner&biome=...&debug=1
    //   ?direct=platformer&biome=...&debug=1
    const q = new URLSearchParams(location.search);
    const debug = q.has("debug");
    const raw = q.get("biome");
    const biome: BiomeId = raw && (BIOME_IDS as string[]).includes(raw) ? (raw as BiomeId) : "forest";
    const direct = q.get("direct");
    if (debug && q.has("auto")) {
      this.scene.start("Game", { biome });
    } else if (debug && direct === "platformer") {
      this.scene.start("Platformer", { biome });
    } else if (debug && direct === "kirby") {
      this.scene.start("Platformer", { biome, kirby: true });
    } else if (debug && direct === "runner") {
      this.scene.start("Game", { biome });
    } else {
      this.scene.start("Title");
    }
  }
}
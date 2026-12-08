import type Phaser from "phaser";
import { loadSave, patchSave } from "./save";

let reducedFx = loadSave().settings.reducedFx;

export function isReducedFx() {
  return reducedFx;
}

export function setReducedFx(on: boolean) {
  reducedFx = on;
  patchSave((save) => {
    save.settings.reducedFx = on;
  });
}

/**
 * 包住相机的 flash / shake：开启无障碍选项后，所有强闪烁和震屏都会静默跳过。
 * 在场景 create 时调用一次即可。
 */
export function installReducedFx(scene: Phaser.Scene) {
  const camera = scene.cameras.main;
  const cam = camera as unknown as {
    flash: (...args: unknown[]) => Phaser.Cameras.Scene2D.Camera;
    shake: (...args: unknown[]) => Phaser.Cameras.Scene2D.Camera;
  };
  const flash = cam.flash.bind(camera);
  const shake = cam.shake.bind(camera);
  cam.flash = (...args: unknown[]) => (reducedFx ? camera : flash(...args));
  cam.shake = (...args: unknown[]) => (reducedFx ? camera : shake(...args));
}

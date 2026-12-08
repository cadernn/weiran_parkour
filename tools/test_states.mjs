/**
 * 状态验证：受击摔倒 / 气球救援 / 滑铲
 *   node tools/test_states.mjs
 */
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1280,760"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));
await page.goto("http://localhost:5173/?direct=runner&biome=forest&debug=1", { waitUntil: "networkidle2" });
await page.waitForFunction("window.__scene && window.__scene.player");

const shot = async (name, ms = 400) => {
  await new Promise((r) => setTimeout(r, ms));
  const st = await page.evaluate(() => {
    const s = window.__scene;
    return { x: Math.round(s.player.x), y: Math.round(s.player.y), shielded: s.player.isShielded, frame: s.player.frame.name };
  });
  console.log(name, JSON.stringify(st));
  await page.screenshot({ path: `/tmp/state_${name}.png` });
};

// 1. 摔屁股墩
await page.evaluate(() => window.__scene.player.stumble());
await shot("stumble", 260);

// 2. 恢复后气球救援：直接把人丢到屏幕下方
await page.evaluate(() => {
  const s = window.__scene;
  s.player.setPosition(s.player.x + 200, 700);
});
await shot("rescue", 420);

// 3. 滑铲姿态
await page.evaluate(() => {
  const s = window.__scene;
  s.player.setPosition(400, 470);
});
await page.keyboard.down("ArrowDown");
await shot("slide", 500);
await page.keyboard.up("ArrowDown");

await browser.close();
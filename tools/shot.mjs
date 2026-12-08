/**
 * 本地自动化验证：用本机 Chrome 打开游戏，按时间点截图并打印状态。
 *
 *   node tools/shot.mjs "http://localhost:5173/?auto=1&debug=1" 2000,6000,12000
 */
import puppeteer from "puppeteer-core";

const url = process.argv[2] || "http://localhost:5173/?auto=1&debug=1";
const waits = (process.argv[3] || "3000").split(",").map(Number);
const out = process.argv[4] || "/tmp/game";

const browser = await puppeteer.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--window-size=1280,760", "--autoplay-policy=no-user-gesture-required"],
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log("CONSOLE:", m.text());
});

await page.goto(url, { waitUntil: "networkidle2" });
await page.waitForFunction("window.__scene && window.__scene.player", { timeout: 15000 });

let acc = 0;
for (const w of waits) {
  await new Promise((r) => setTimeout(r, w));
  acc += w;
  const state = await page.evaluate(() => {
    const s = window.__scene;
    if (!s || !s.player) return null;
    return {
      x: Math.round(s.player.x),
      y: Math.round(s.player.y),
      vx: Math.round(s.player.body.velocity.x),
      vy: Math.round(s.player.body.velocity.y),
      onGround: s.player.onGround,
      stars: s.stars,
      coins: s.coins,
      goalX: Math.round(s.goalX),
      enemies: s.enemies?.children?.size ?? 0,
      pickups: s.pickups?.children?.size ?? 0,
      won: s.won,
    };
  });
  console.log(`t≈${(acc / 1000).toFixed(1)}s`, JSON.stringify(state));
  await page.screenshot({ path: `${out}_${acc}.png` });
}

await browser.close();
import puppeteer from "puppeteer-core";
const [url, out, pages, key, wait] = process.argv.slice(2);
const browser = await puppeteer.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:"new",args:["--no-sandbox","--disable-gpu"]});
const page = await browser.newPage();
await page.setViewport({width:1280,height:720});
page.on("pageerror",e=>console.log("PAGEERROR:",e.message));
await page.goto(url,{waitUntil:"networkidle2"});
await new Promise(r=>setTimeout(r,3000));
await page.mouse.click(640,380);
await new Promise(r=>setTimeout(r,2200));
for(let i=0;i<Number(pages);i++){ await page.keyboard.press("ArrowRight"); await new Promise(r=>setTimeout(r,750)); }
await page.keyboard.press(key);
await new Promise(r=>setTimeout(r,1200));
await page.keyboard.press("1");
await new Promise(r=>setTimeout(r,Number(wait||3000)));
await page.screenshot({path:out});
console.log("scene", JSON.stringify(await page.evaluate(()=>({a:window.__game.scene.getScenes(true).map(s=>s.scene.key),b:window.__scene&&window.__scene.biomeId}))));
await browser.close();

import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({executablePath:"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",headless:"new",args:["--no-sandbox"]});
const p = await b.newPage(); await p.setViewport({width:1280,height:720});
await p.goto("http://localhost:5178/?nointro=1",{waitUntil:"networkidle2"});
await new Promise(r=>setTimeout(r,3000));
await p.mouse.click(640,380); await new Promise(r=>setTimeout(r,2000));
const st=async(t)=>console.log(t,JSON.stringify(await p.evaluate(()=>{const s=window.__game.scene.getScene('Select');return{page:s.page,chosen:s.chosen};})));
await st("p1");
for(let i=0;i<5;i++){await p.keyboard.press("ArrowRight");await new Promise(r=>setTimeout(r,600));}
await st("after5");
await p.screenshot({path:"/tmp/ref/b5/d2.png"});
await p.keyboard.press("1");await new Promise(r=>setTimeout(r,1200));
console.log("sc",JSON.stringify(await p.evaluate(()=>window.__game.scene.getScenes(true).map(s=>s.scene.key))));
await p.keyboard.press("Digit1");await new Promise(r=>setTimeout(r,1200));
console.log("sc2",JSON.stringify(await p.evaluate(()=>window.__game.scene.getScenes(true).map(s=>s.scene.key))));
await b.close();

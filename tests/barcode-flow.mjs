import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
const proc=spawn(process.execPath,["preview.mjs"],{env:{...process.env,PORT:"4326"}});
let browser;
try {
 await once(proc.stdout,"data");
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || "/usr/bin/chromium"});
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(10000);
 const click=async n=>p.getByRole("button",{name:n,exact:true}).first().click();
 const field=n=>p.getByLabel(n,{exact:true});
 // EAN13 rendered into a simulated video feed. It exercises the actual ZXing decoder, not a fake decode result.
 await p.addInitScript(() => {
   const L=["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
   const G=["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
   const R=L.map(s=>s.replace(/[01]/g,x=>x==="1"?"0":"1"));
   const parity=["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];
   const code="3017620422003";
   let bits="101";
   for(let i=1;i<=6;i++) bits+=(parity[+code[0]][i-1]==="L"?L:G)[+code[i]];
   bits+="01010";
   for(let i=7;i<=12;i++)bits+=R[+code[i]];
   bits+="101";
   Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async ()=>{
      const canvas=document.createElement("canvas"); canvas.width=1280;canvas.height=720;
      const ctx=canvas.getContext("2d"); const draw=()=>{ctx.fillStyle="white";ctx.fillRect(0,0,1280,720);ctx.fillStyle="black";[...bits].forEach((bit,i)=>{if(bit==="1")ctx.fillRect(260+i*8,220,8,270);});};
      draw();const stream=canvas.captureStream(15); window.__barcodeCapture=stream; setInterval(draw,100); return stream;
   }});
 });
 // Exercise the actual returned shape for the Nutella sample with a deterministic fixture. The provider endpoint is checked separately.
 await p.goto("http://127.0.0.1:4326/");
 await p.route("https://world.openfoodfacts.org/**",r=>r.fulfill({json:{status:1,product:{product_name:"Nutella",quantity:"400 g",nutriments:{"energy-kcal_100g":539,proteins_100g:6.3,carbohydrates_100g:57.5,fat_100g:30.9,fiber_100g:0}}}}));
 await click("Log Food"); await click("Barcode");
 await field("Product barcode").fill("3017620422003"); await click("Find product");
 await field("Amount consumed").waitFor({timeout:20000});
 assert.match(await field("Food name").inputValue(),/Nutella/i);
 console.log("Nutella fixture calories per 100 g:",await field("Calories (kcal)").inputValue());
 await field("Amount consumed").fill("25");
 assert.equal(await field("Calories (kcal)").inputValue(),"134.8");
 await click("Close");
 await p.locator("nav").getByText("Home",{exact:true}).click();
 // Test camera decoding and auto lookup against a mocked response.
 await p.unroute("https://world.openfoodfacts.org/**");
 let count=0;
 await p.route("https://world.openfoodfacts.org/**",r=>{count++;assert.match(r.request().url(),/3017620422003/);return r.fulfill({json:{status:1,product:{product_name:"Test drink",product_quantity_unit:"ml",nutriments:{"energy-kcal_100g":50,proteins_100g:3.5,carbohydrates_100g:5,fat_100g:1,fiber_100g:0}}}})});
 await click("Log Food");await click("Barcode");await click("Scan with camera");
 await field("Amount consumed").waitFor({timeout:15000});
 assert.equal(await p.getByRole("combobox",{name:/Unit/}).inputValue(),"mL");
 assert.equal(count,1);
 await field("Amount consumed").fill("250");
 assert.equal(await field("Calories (kcal)").inputValue(),"125");
 assert.equal(await field("Protein (g)").inputValue(),"8.8");
 assert.equal(await field("Carbs (g)").inputValue(),"12.5");
 assert.equal(await field("Fat (g)").inputValue(),"2.5");
 await p.getByRole("combobox",{name:/Unit/}).selectOption("g");await p.getByRole("combobox",{name:/Unit/}).selectOption("mL");
 await click("Add to diary");
 await p.getByText("Test drink",{exact:false}).first().click();
 assert.equal(await field("Amount consumed").inputValue(),"250");
 assert.equal(await p.getByRole("combobox",{name:/Unit/}).inputValue(),"mL");
 await field("Amount consumed").fill("150");
 assert.equal(await field("Protein (g)").inputValue(),"5.3");
 await click("Save changes");
 assert.equal(await p.evaluate(()=>window.__barcodeCapture.getTracks()[0].readyState),"ended");
 console.log("PASS actual ZXing decode, one automatic lookup, quantity, units, scaling, save/edit and camera cleanup.");
} finally {await browser?.close();proc.kill();}

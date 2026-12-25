import { chromium } from 'playwright';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { handler } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db=await store(':memory:');
const server=createServer(handler(db,{}));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=process.env.CHECK_PUBLIC || 'http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const errors=[];
try {
 for(const touch of [false,true]){
  const resident=!process.env.CHECK_PUBLIC&&!touch;
  const p=await browser.newPage({hasTouch:touch,viewport:touch?{width:844,height:390}:{width:1280,height:800},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{const frame=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>frame(()=>setTimeout(()=>fn(performance.now()),110))});
  p.setDefaultTimeout(15000);
  if(resident){
   const r=await p.request.post(url+'api/auth',{data:{op:'register',user:'testphone',password:'test-only-phone',name:'Asha',age:'adult',gender:'private',look:1}});
   assert.ok(r.ok());
  }
  await p.goto(url+'?debug=1&quality=fast&ui=phone',{waitUntil:'domcontentloaded',timeout:60000});
  await p.locator(resident?'.es-access button':'.es-tabs').first().waitFor({timeout:95000});
  const click=async name=>{
    const l=typeof name==='string'?p.getByRole('button',{name,exact:true}):name;
    if(touch)await l.tap();else await l.click();
  };
  await click(p.locator('.fair-enter'));
  await p.locator('.hud').waitFor();
  await p.evaluate(()=>document.exitPointerLock?.());
  assert.equal(await p.locator('.fair-play,.explore-town,.menu-btn').count(),0);
  await click('Open phone');
  const phone=p.locator('.z-phone');
  await phone.waitFor();
  await p.waitForTimeout(350);
  await phone.screenshot({path:'/tmp/z-phone-'+(touch?'touch':'desktop')+'.png'});
  for(const name of ['Home','Town','Games']){
    await click(name);
    assert.equal(await p.locator('.z-apps button').count(),name==='Games'?19:name==='Town'?14:12);
    assert.ok(await p.locator('.z-home main').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  }
  if(resident && process.env.CHECK_ALL) {
    const opened=await p.evaluate(async()=>{
      const wait=()=>new Promise(resolve=>setTimeout(resolve,85));
      const hit=async selector=>{
        const el=document.querySelector(selector);
        if(!el)throw Error('Control missing '+selector);
        el.click();
        await wait();
      };
      const visited=[];
      for(let i=0;i<3;i++){
        await hit('.z-picker button:nth-child('+(i+1)+')');
        const names=Array.from(document.querySelectorAll(i===0?'.z-app':'.z-apps .z-app'),e=>e.ariaLabel);
        for(const name of names){
          if(['Vehicles','Meet up','Funfair','Wheel gate','Stage','Secret Island'].includes(name))continue;
          await hit('.z-app[aria-label="'+name+'"]');
          if(!document.querySelector('.z-phone header') || !document.querySelector('.z-phone main')?.innerText.trim())throw Error('Empty app '+name);
          await hit('[aria-label="Back to apps"]');
          visited.push(name);
        }
      }
      return visited;
    });
    console.log('App screens opened',opened.length);
    assert.equal(opened.length,43);
  }
  await click('Cricket');
  await click('Swing');
  await click('All games');
  await click('Fishing');
  await click('Home screen');
  await click('Search apps');
  await p.getByRole('searchbox').fill('ride');
  await click('Rides');
  assert.equal(await p.locator('.es-grid button').count(),17);
  await click('Back to apps');
  await click('Settings');
  await click('Fast');
  await click('Home screen');
  await click('Town');
  if(!resident){
    await click('Passport');
    await click('Stamp Zity Central');
    await p.getByText('1 / 18 districts').waitFor();
    await click('Back to apps');
    await click('Delivery');
    await p.getByText('Become a resident').waitFor();
    await click('Home screen');
    await click('Town');
  }
  await click('Ferry');
  await p.getByText(/Ocean Harbour ↔ Secret Island/).waitFor();
  await click('Back to apps');
  await click('Explore');
  await click(p.locator('.es-grid button').filter({hasText:'Secret Island'}));
  await p.waitForFunction(()=>Math.abs(esWorld.player.x+1040)<5);
  console.log({resident,touch,phone:'passed'});
  await p.close();
 }
 assert.deepEqual(errors,[]);
} finally {
 await browser.close();server.closeAllConnections();server.close();db.close();
}

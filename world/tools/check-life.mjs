import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ channel: 'chrome', headless:false,args:["--ignore-gpu-blocklist","--use-gl=angle","--use-angle=gl"] });
const errors=[];
try {
 for(const touch of [false,true]){

  const p=await browser.newPage({hasTouch:touch,viewport:touch?{width:390,height:844}:{width:1280,height:800},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(45000);
  const token=await db.auth({op:'register',user:touch?'touchuser':'testphone',password:'test-only-phone',name:'Asha',age:'adult',gender:'private',look:1});
  await p.context().addCookies([{name:'es_session',value:token,url}]);
  await p.goto(url+'?debug=1&quality=fast&ui=phone',{waitUntil:'domcontentloaded',timeout:60000});
  await p.locator('.es-access button').first().waitFor({timeout:95000});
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
  await p.waitForTimeout(400);
  await click('Home');
  await click('Market');
  await click(p.getByText(/Shopping cart/));
  await click('Add Mango');
  await click('Checkout · ⚡ 6');
  await p.getByText(/Shopping cart · 0/).waitFor();
  console.log({touch},'Cart passed');
  await click('Back to apps');
  await click('Events');
  await p.getByText(/ZITY CENTRAL · FIREWORKS/).waitFor();
  await click('Back to apps');
  await click('Camera');
  await click('Cinema crop off');
  await click('3s timer');
  await click('Add to album');
  await click('Back to apps');
  await click('Camera');
  await click('View photo 1');
  await p.getByAltText('Your Sparkzz Zity postcard').waitFor();
  await click('Delete photo 1');
  assert.equal(await p.getByLabel('View photo 1').count(),0);
  assert.ok(await phone.evaluate(e=>e.scrollWidth<=e.clientWidth+2));
  console.log({touch},'Events, timed cinema postcard, album passed');
  await p.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
 server.close();
}

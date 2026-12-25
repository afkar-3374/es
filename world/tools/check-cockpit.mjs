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
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const errors=[];
try {
 for(const touch of [false,true]){

  const p=await browser.newPage({hasTouch:touch,viewport:touch?{width:844,height:390}:{width:940,height:560},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{const frame=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>frame(()=>setTimeout(()=>fn(performance.now()),45))});
  p.setDefaultTimeout(45000);
  await p.goto(url+'?debug=1&quality=fast&ui=phone',{waitUntil:'domcontentloaded',timeout:60000});
  await p.locator('.es-tabs').first().waitFor({timeout:95000});
  const click=async name=>{
    const l=typeof name==='string'?p.getByRole('button',{name,exact:true}):name;
    if(touch)await l.tap();else await l.click();
  };
  await click(p.locator('.fair-enter'));
  await p.locator('.hud').waitFor();
  await p.evaluate(()=>document.exitPointerLock?.());
  assert.equal(await p.locator('.fair-play,.explore-town,.menu-btn').count(),0);
  await p.evaluate(()=>window.esRide.call('car'));
  await click(p.locator('.board-vehicle'));
  await p.locator('.trip-controls').waitFor();
  const view=p.locator('.trip-controls button').filter({hasText:'View'});
  await click(view);
  await p.waitForFunction(()=>document.querySelector('#rear-view')?.dataset.ready==='yes');
  const mirror=p.locator('#rear-view');
  assert.ok(await mirror.evaluate(el=>{
    const pixels=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    return new Set(pixels).size>12;
  }));
  await p.screenshot({path:'/tmp/seat-'+touch+'.jpg'});
  await click(view);
  assert.equal(await mirror.count(),0);
  await click(p.locator('.trip-exit'));
  console.log('Seat view, rear camera, high view and dismount passed',touch?'touch':'desktop');
  await p.close();
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();server.closeAllConnections();server.close();db.close()}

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

  const p=await browser.newPage({hasTouch:touch,viewport:touch?{width:844,height:390}:{width:1280,height:800},serviceWorkers:'block'});
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{const frame=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>frame(()=>setTimeout(()=>fn(performance.now()),110))});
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
  await click('My ID');
  const detail=p.getByLabel('Style detail');
  await detail.selectOption(touch?'2':'3');
  await p.getByLabel('Hair style').selectOption('3');
  await click('Save character');
  await p.waitForFunction(()=>window.esScene?.getObjectByName('TownExplorer')?.children[1]?.children[0]?.children.length>=4);
  await p.waitForTimeout(800);
  const id=db.session((await p.context().cookies()).find(c=>c.name==='es_session').value);
  assert.equal(db.read(id).me.look,(touch?2:3)*8192+6145);
  console.log('saved and rendered',touch?'touch':'desktop',db.read(id).me.look);
  await p.close();
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();server.closeAllConnections();server.close();db.close()}

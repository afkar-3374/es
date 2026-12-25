import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { handler } from '../server/index.mjs';
import { store } from '../server/store.mjs';
import assert from 'node:assert/strict';
const db=await store(':memory:');
const server=createServer(handler(db,{}));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
const pages=[];
async function click(p,selector) {
  await p.bringToFront();
  console.log(p===pages[0]?"A":"B",String(selector));
  const loc=typeof selector==='string'?p.getByRole('button',{name:selector,exact:true}):selector;
  if(p===pages[1])await loc.tap(); else await loc.click();
}
const connected=p=>p.waitForFunction(()=>[...window.esCalls.values()].some(c=>c.pc.connectionState==='connected'),null,{timeout:30000});
try {
 for(const name of ['Asha','Hari']){
  const touch=!!pages.length;
  const p=await browser.newPage({hasTouch:touch,deviceScaleFactor:0.6,viewport:touch?{width:844,height:390}:{width:870,height:510},serviceWorkers:'block'});
  pages.push(p);
  p.on('pageerror',e=>console.log(e.message.slice(0,150)));
  p.on('console',m=>{if(m.text().includes('[voice]'))console.log(name,m.text().slice(0,100))});
  const r=await p.request.post(url+'/api/auth',{data:{op:'register',user:name,password:'test-only-social',name,age:'adult',gender:'private',look:1}});
  assert.ok(r.ok());
  await p.goto(url+'/?debug=1&quality=fast',{waitUntil:'domcontentloaded'});
  await p.getByText('Sign out',{exact:true}).waitFor();
  await click(p,p.locator('.fair-enter'));
  await p.locator('.hud').waitFor();
  await p.evaluate(()=>document.exitPointerLock?.());
 }
 const [a,b]=pages;
 await a.waitForFunction(()=>esPeers.size===1);
 await click(a,a.locator('.pill.people'));
 await click(a,'Add friend');
 await click(a,'Cancel request');
 await click(a,'Add friend');
 await click(b,b.locator('.pill.people').filter({hasText:'request'}));
 await click(b,'Accept friend');
 await click(a,'Message');
 await a.locator('textarea').fill('നമസ്കാരം');
 await click(a,'Send');
 await click(b,b.locator('.es-social-tabs button').filter({hasText:'Friends'}));
 await click(b,'Message');
 await b.getByText('നമസ്കാരം',{exact:false}).waitFor();
 console.log('Requests, cancellation, acceptance and DM passed');
 for(const p of pages){
  await click(p,'Close phone');
  await click(p,p.locator('.pill.people'));
  await click(p,'Turn on mic');
 }
 await Promise.all(pages.map(connected));
 console.log('Proximity connected');
 await click(a,'Call');
 await click(b,'Accept call');
 for(const p of pages)await click(p,'Turn on microphone');
 await Promise.all(pages.map(connected));
 for(const p of pages) {
  await p.waitForFunction(async()=>{const c=[...esCalls.values()][0];return c&&[...(await c.pc.getStats()).values()].some(x=>x.type==='inbound-rtp'&&x.packetsReceived>1)});
  assert.ok(await p.locator('.es-shell').evaluate(el=>el.scrollWidth<=el.clientWidth));
 }
 console.log('Private audio packets both directions');
 await click(a,'End');
 for(const p of pages)await p.waitForFunction(()=>!esCalls.size&&document.querySelector('.mic').getAttribute('aria-pressed')==='false');
 console.log('Both mics off');
} catch(e) {
 for(const p of pages) console.log((await p.locator('body').innerText()).slice(-420));
 throw e;
} finally {
 await browser.close();server.closeAllConnections();server.close();db.close();
}

import {chromium} from 'playwright';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {townServer,offlineSettings} from '../server/index.mjs';
import {store} from '../server/store.mjs';
const settings=offlineSettings({});
const db=await store(':memory:',settings);
const server=townServer(db,settings);
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port+'/';
const browser=await chromium.launch({
  ...(process.env.TOWN_CHROME?{executablePath:process.env.TOWN_CHROME}:{}),
  args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:.65,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const token=await db.auth({op:'register',user:'CoastTest',name:'CoastTest',look:2,password:'test-local-only',age:'private',gender:'private'});
  await p.context().addCookies([{name:'es_session',value:token,url}]);
  await p.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
  p.setDefaultTimeout(60000);
  await p.goto(url+'?debug=1&quality=fast',{waitUntil:'domcontentloaded'});
  await p.locator('.es-access button').first().waitFor();
  await p.locator('.fair-enter').click({timeout:120000});
  const tap=name=>p.getByRole('button',{name,exact:true}).tap();
  await tap('Enable microphone');
  await tap('Mute microphone');
  await p.getByRole('button',{name:'Enable microphone'}).waitFor();
  console.log('Synthetic microphone enable and mute');
  await tap('Open phone');
  assert.ok(await p.evaluate(()=>!!window.esScene.getObjectByName('Guide Amina')));
  console.log('World and citizen loaded');
  await tap('Town');await tap('Locals');await tap('Laya');
  await p.locator('p[lang=ml]').waitFor();
  await tap('Cinema →');
  await p.getByLabel('Choose a film').waitFor();
  console.log('Malayalam guide and cinema');
  await tap('Home screen');await tap('Town');await tap('Daily trail');
  await tap('Visit now');await tap('Open phone');await tap('Town');await tap('Daily trail');
  await p.getByText('✓ Visited').first().waitFor();
  console.log('Trail progress');
  await tap('Home screen');await tap('My ID');
  await tap('Store 1');await p.getByLabel('Clothes',{exact:true}).selectOption('4');
  await tap('Look 1');assert.equal(await p.getByLabel('Clothes',{exact:true}).inputValue(),'2');
  await tap('Home screen');await tap('Settings');await p.getByText(/FPS ·/).waitFor();
  console.log('Preset recall and performance panel');
  await tap('Cool mode · Off');
  await p.getByRole('button',{name:'Cool mode · On'}).waitFor();
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('zity-power',{detail:true})));
  await p.getByText('Android thermal protection active').waitFor();
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('zity-power',{detail:false})));
  await tap('Cool mode · On');
  console.log('Cooling controls and simulated Android thermal event');
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();server.closeAllConnections();server.close();
}

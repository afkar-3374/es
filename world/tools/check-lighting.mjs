import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';

const output = process.argv[2] || '/tmp/zity-lighting';
await mkdir(output, {recursive:true});
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0,'127.0.0.1');
await once(server,'listening');
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for (const [time, touch, weather] of [['15:30',false,'clear'],['21:00',false,'clear'],['18:00',true,'clear'],['12:00',true,'rain']]) {
    const p = await browser.newPage({viewport:touch?{width:844,height:390}:{width:1024,height:600},hasTouch:touch,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error' && /WebGL|shader|THREE/i.test(m.text()))errors.push(m.text())});
    p.setDefaultTimeout(60000);
    await p.goto('http://127.0.0.1:'+server.address().port+'/?debug=1&quality='+(touch?'fast':'pretty')+'&time='+time+'&weather='+weather,{waitUntil:'domcontentloaded'});
    await p.locator('.fair-enter:enabled').click();
    await p.locator('.hud').waitFor();
    await p.waitForTimeout(1300);
    const stats=await p.evaluate(()=>{
      const lights=esScene.children.filter(o=>o.isDirectionalLight && o.castShadow);
      return {lights:lights.length,lift:esScene.getObjectByName('TownExplorer').position.y-esWorld.player.y,texture:!!esScene.getObjectByName('Island surface')?.material.map,draws:esGl.info.render.calls,lost:esGl.getContext().isContextLost()};
    });
    console.log(time,stats);
    await p.screenshot({path:output+'/'+time.slice(0,2)+'.jpg',quality:93});
    assert.equal(stats.lights,1);
    assert.ok(stats.lift > .16, 'Shoes should clear the painted crossing');
    assert.ok(stats.texture);
    assert.ok(!stats.lost && stats.draws>0);
    assert.deepEqual(errors,[]);
    await p.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

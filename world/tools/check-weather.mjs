import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';

const output = process.argv[2] || '/tmp/zity-weather';
await mkdir(output, {recursive:true});
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0,'127.0.0.1');
await once(server,'listening');
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try {
  for (const [name,time,touch,weather,cam] of [
    ['surf','17:40',false,'clear','-1677,-320,1.25,0,-.04'],
    ['falls','14:00',false,'clear','340,-1261,0,88,.19'],
    ['rain','12:00',true,'rain','340,-1261,0,88,.19'],
    ['storm','17:00',true,'storm','0,16,0,0,.1'],
    ['fog','08:00',true,'fog','-1677,-320,1.25,0,-.04']
  ]) {
    const p = await browser.newPage({viewport:touch?{width:844,height:390}:{width:1024,height:600},hasTouch:touch,serviceWorkers:'block'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error' && /WebGL|shader|THREE/i.test(m.text()))errors.push(m.text())});
    p.setDefaultTimeout(60000);
    await p.goto('http://127.0.0.1:'+server.address().port+'/?debug=1&quality='+(touch?'fast':'pretty')+'&time='+time+'&weather='+weather+'&cam='+cam,{waitUntil:'domcontentloaded'});
    await p.locator('.fair-enter:enabled').click();
    await p.locator('.hud').waitFor();
    await p.waitForTimeout(1300);
    const sample=()=>p.evaluate(()=>{
      const get=n=>esScene.getObjectByName(n);
      const drops=get('Wind rain');
      return {time:get('Tidal water').material.uniforms.time.value,falls:get('Cascade')?.material.uniforms.time.value,
        rain:drops?.geometry.drawRange.count,ground:esWorld.player.y,wet:esWorld.wet,
        density:esScene.fog.density,draws:esGl.info.render.calls,lost:esGl.getContext().isContextLost()};
    });
    const a=await sample();
    await p.screenshot({path:output+'/'+name+'.jpg',quality:92});
    await p.waitForTimeout(450);
    const b=await sample();
    console.log(name,b);
    assert.ok(b.time>a.time && !b.lost && b.draws>0);
    if(name==='falls'||name==='rain')assert.ok(b.falls>a.falls);
    if(name==='rain'||name==='storm'){
      assert.ok(b.wet>0 && b.rain>0 && b.rain<=2900);
      if(name==='rain')assert.ok(b.ground>80);
    }else assert.equal(b.rain,undefined);
    if(name==='fog')assert.ok(b.density>.013);
    if(name==='falls'||name==='rain')assert.ok(await p.evaluate(()=>esScene.getObjectByName('Falls mist')?.geometry.drawRange.count>0));
    if(name==='storm'){
      await p.waitForFunction(()=>esScene.getObjectByName('Storm light').intensity>.001,null,{timeout:30000});
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.waitForFunction(()=>esScene.getObjectByName('Storm light').intensity===0&&!esScene.getObjectByName('Storm bolt').visible);
      console.log('Storm light and reduced motion passed');
    }
    assert.deepEqual(errors,[]);
    await p.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

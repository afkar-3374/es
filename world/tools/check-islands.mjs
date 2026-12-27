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
  args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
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
  await p.getByRole('button',{name:'Enable microphone'}).waitFor();
  const peerToken=db.guest();
  const headers={cookie:'es_session='+peerToken,'Content-Type':'application/json'};
  const stream=await fetch(url+'api/live',{headers});
  const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader();
  let location=[6,0,16];
  async function send(event,payload){
    const r=await fetch(url+'api/signal',{headers,method:'POST',body:JSON.stringify({event,payload})});
    assert.equal(r.status,200);await r.json();
  }
  const beat=()=>send('s',{p:location,n:'Traveller',h:0});
  const timer=setInterval(beat,900);
  try{
    await beat();
    await tap('Players online');
    await tap('Find Traveller');
    await p.waitForFunction(()=>Math.abs(window.esWorld.player.x-6)<.7);
    console.log('Nearby find verified');
    location=[1800,0,980];
    await beat();
    await tap('Players online');
    await p.getByText('Online',{exact:true}).first().waitFor();
    await tap('Find Traveller');
    let request;
    const until=setTimeout(()=>reader.cancel(),30000);
    try{
      while(!request){
        const {value,done}=await reader.read();
        assert.ok(!done);
        for(const part of value.split('\n\n')){
          if(!part.includes('meet-request'))continue;
          request=JSON.parse(part.slice(6)).payload;
        }
      }
    }finally{clearTimeout(until)}
    assert.ok(Math.abs(await p.evaluate(()=>window.esWorld.player.x)-6)<.7);
    await send('d',{t:request.f,d:{kind:'meet-reply',token:request.d.token,x:1800,z:980}});
    await p.waitForFunction(()=>Math.abs(window.esWorld.player.x-1800)<1);
    console.log('Opt-in distant find verified');
    for(const name of ['Azure Quays','Lantern Coast','Orbit Pier']){
      if(name!=='Azure Quays'){
        await tap('Open phone');await tap('Explore');
        await p.getByRole('button',{name:new RegExp(name)}).first().tap();
      }
      await p.waitForFunction(n=>!!window.esScene.getObjectByName(n),name);
      await p.waitForFunction(()=>window.esWorld.player.y>=-.05 && window.esWorld.player.y<1);
      console.log(name,'active');
      if(process.env.TOWN_PREVIEW)await p.screenshot({path:process.env.TOWN_PREVIEW+'/'+name+'.png'});
    }
    assert.deepEqual(errors,[]);
  }finally{
    clearInterval(timer);await reader.cancel();
  }
}finally{await browser.close();server.closeAllConnections();server.close()}

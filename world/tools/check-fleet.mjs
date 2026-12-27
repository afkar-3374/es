import { cushion } from '../src/world/seating.ts';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { store } from '../server/store.mjs';
import { handler, offlineSettings } from '../server/index.mjs';
import {site} from '../src/town/island.ts';
import catalog from '../src/town/catalog.json' with {type:'json'};
const db=await store(':memory:'), server=createServer(handler(db,offlineSettings()));
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome',headless:!process.env.ZITY_DISPLAY,args:['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const errors=[];
async function ready(page,id,key) {
 const delay = (db.read(id).me.cool[key] || 0) - Date.now();
 if(delay>0) await page.waitForTimeout(delay+40);
}
async function resident(user,touch=false){
 const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:touch,deviceScaleFactor:0.75,isMobile:touch,serviceWorkers:'block'});
 const token=await db.auth({op:'register',user,name:user,look:1,password:'only-for-tests-149',age:'under18',gender:'private'});
 const id=db.session(token);
 await ctx.addCookies([{name:'es_session',value:token,url}]);
 for(const kind of Object.keys(catalog.vehicles))await db.action(id,{op:'garage',kind,plate:'ES FLEET',paint:'#20a497'});
 const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(35000);
 await page.goto(url+'/?debug=1&quality=fast&cam=0,60',{waitUntil:'domcontentloaded'});
 await page.locator('.fair-enter').click({timeout:120000});
 await page.locator('.hud').waitFor();
 return {page,id};
}
const move=async(p,x,z)=>{await p.evaluate(([x,z])=>{
 const w=window.esWorld;
 w.swimming=window.esGround(x,z)<0;
 w.dismountAt=w.player.clone().set(x,w.swimming?-.66:.1,z);
 w.arrivalYaw=0;
},[x,z]);await p.waitForFunction(()=>!window.esWorld.dismountAt)};
const state=p=>p.evaluate(()=>window.esWorld.vehicle);
const drive=(p,y,x=0)=>p.evaluate(([y,x])=>Object.assign(window.esInput.joystick,{y,x}),[y,x]);
const leave=async p=>{await p.evaluate(()=>window.esRide.dismount());await p.waitForFunction(()=>!window.esWorld.riding&&!window.esWorld.dismountAt)};
async function board(p,kind){
 await p.evaluate(k=>window.esRide.call(k),kind);
 await p.waitForFunction(k=>window.esWorld.vehicle?.kind===k,kind);
 await p.locator('.board-vehicle').click();
 await p.waitForFunction(()=>window.esWorld.vehicle?.ridden);
}
let p;
try{
 const a=await resident('Pilot');p=a.page;
 const visual=!!(process.env.FLEET_VISUAL||process.env.TRANSIT);
 const b=visual?a:await resident('Rider',true),q=b.page;
 if(process.env.TRANSIT)await transit(a);
 else if(process.env.TAXI)await taxi(a,b);
 else for(const kind of process.argv.slice(2).length?process.argv.slice(2):Object.keys(catalog.vehicles)){
  const sea=['boat','jetski','yacht'].includes(kind);
  const x=sea?-1730:0,z=sea?-320:60;
  await move(p,x,z);if(!visual)await move(q,x,z);
  await board(p,kind);
  await p.selectOption('.drive-nav select','market');
  await p.locator('.drive-nav output').filter({hasText:/m/}).waitFor();
  const v=await state(p);
  const details=await p.evaluate(()=>{
    let paint=false,lights=false,plate=false;
    window.esScene.traverse(o=>{
      if(!o.userData.interact?.label?.startsWith('Board '))return;
      o.traverseVisible(m=>{
        const mat=m.material;
        paint ||= mat?.color?.getHexString()==='20a497';
        lights ||= mat?.emissive?.getHexString()==='fff1c9' && Math.abs(mat.emissiveIntensity-(.2+window.esWorld.night*3))<.01;
        plate ||= mat?.map?.image?.width===256&&mat.map.image.height===64;
      });
    });
    return {paint,lights,plate};
  });
  assert.deepEqual(details,{paint:true,lights:true,plate:true});
  if(visual){
   await drive(p,1,.22);
   await p.waitForFunction(()=>esWorld.vehicle.speed>.4);
   if(kind==='plane')await p.waitForFunction(()=>esWorld.vehicle.y>1);
   await drive(p,-1);
   if(kind==='plane'||kind==='heli')await p.waitForFunction(()=>esWorld.vehicle.y<.3);
   await drive(p,0);
   await leave(p);console.log(kind,'movement, finish and lights passed');continue
  }
  await q.waitForFunction(([id,k])=>window.esPeers.get(id)?.vehicle?.kind===k&&window.esPeers.get(id).vehicle.ridden,[a.id,kind]);
  await ready(p,a.id,"rides");
  const offer=await p.request.post(url+'/api/action',{data:{op:'ride',to:b.id}});
  assert.ok(offer.ok(),await offer.text());
  await q.evaluate(()=>window.dispatchEvent(new CustomEvent('town-phone',{detail:{app:'Taxi'}})));
  await q.getByText('Accept passenger seat',{exact:true}).first().tap();
  await q.evaluate(()=>window.dispatchEvent(new CustomEvent('town-phone',{detail:{app:''}})));
  await drive(p,1,.35);
  await p.waitForFunction(v=>Math.abs(window.esWorld.vehicle.yaw-v.yaw)>.01&&window.esWorld.vehicle.speed>.5,v);
  await drive(p,0);
  await q.waitForFunction(([id,[x,y,z]])=>{
    const v=window.esPeers.get(id)?.vehicle,w=window.esWorld;
    if(!v?.ridden)return false;
    const c=Math.cos(v.yaw),s=Math.sin(v.yaw);
    return Math.hypot(w.player.x-v.x-c*x-s*z,w.player.y-v.y-y,w.player.z-v.z+s*x-c*z)<.12;
  },[a.id,cushion(kind,true)]);
  for(const view of ['seat','high','chase']){
   await p.evaluate(()=>window.esRide.toggleView());
   await p.waitForFunction(view=>window.esRide.view===view&&window.esCamera.position.toArray().every(Number.isFinite),view);
  }
  if(kind==='heli'||kind==='plane'){await drive(p,-1);await p.waitForFunction(()=>window.esWorld.vehicle.y<.3);await drive(p,0)}
  await leave(p);
  await p.waitForFunction(()=>esWorld.vehicle?.ridden===false);
  for (let i=0;i<80 && db.read(a.id).rides.length;i++) await q.waitForTimeout(100);
  assert.deepEqual(db.read(a.id).rides,[], 'Ride should end after the driver dismounts');
  assert.equal(db.read(a.id).me.garage[kind].fuel,96);
  console.log(kind,'passed');
 }
 assert.deepEqual(errors,[]);
}catch(e){console.error(errors,p&&await state(p),p&&await p.locator('body').innerText().then(t=>t.slice(-350)));throw e}
finally{await browser.close();server.closeAllConnections();server.close();db.close()}

function phone(page,app){
 return page.evaluate(app=>window.dispatchEvent(new CustomEvent('town-phone',{detail:{app,plot:1}})),app);
}
async function transit({page:p,id}){
 for(const [mode,target] of [['SparkGo','market'],['Coastal Express','central'],['Zity Metro','palm'],['Rental car','central'],['Zity Flight','harbour'],['Island Ferry','secret'],['Island Ferry','harbour']]){
  const before=db.read(id).me.coins,d=site(target);
  await ready(p,id,'ticket');
  await phone(p,'Explore');
  await p.getByRole('button',{name:new RegExp(mode+' ·')}).click();
  await p.locator('.es-grid button').filter({hasText:d.name}).first().click();
  if(mode==='Zity Metro'){
    await p.locator('.rail-ticket').waitFor();
    await p.getByRole('button',{name:/Enter Garden platform/}).click();
    await p.locator('.rail-prompt.ready').click({timeout:55000});
  }
  await p.waitForFunction(mode=>window.esWorld.seat?.service===mode,mode);
  assert.equal(before-db.read(id).me.coins,catalog.tickets[mode]);
  const start=await p.evaluate(()=>window.esWorld.seat.eye.toArray());
  await p.waitForFunction(([x,,z])=>{
    const seat=window.esWorld.seat;
    return seat&&Math.hypot(seat.eye.x-x,seat.eye.z-z)>1;
  },start,{timeout:mode==='Zity Metro'?52000:30000});
  for (const view of ['seat','high','chase']) {
    await p.locator('.trip-controls button').filter({hasText:'View'}).click();
    await p.waitForFunction(view=>esRide.view===view && esCamera.position.toArray().every(Number.isFinite),view);
  }
  if(mode!=='Zity Metro')await p.evaluate(()=>{
    for(let i=0;i<3000&&!window.esWorld.standRequest;i++)window.esAdvance(.1);
  });
  if(mode==='Zity Metro'){
    await p.waitForFunction(()=>!esWorld.seat&&Math.abs(esWorld.player.z-619)<4&&esWorld.player.y<-59);
    await p.locator('.rail-prompt').click();
    await p.getByRole('button',{name:'Exit to street'}).click();
  }
  await p.waitForFunction(({x,z})=>!window.esWorld.seat&&Math.hypot(window.esWorld.player.x-x,window.esWorld.player.z-z)<3,d);
  console.log(mode,d.name,'arrived');
 }
}

async function taxi({page:p,id:driver},{page:q,id:rider}){
 const post=async(page,data)=>{
  const result=await page.request.post(url+'/api/action',{data});
  if(!result.ok())throw Error(await result.text());
 };
 await post(p,{op:'friend',to:rider});
 await post(q,{op:'friend',to:driver});
 await post(p,{op:'reserve',plot:1});
 await post(p,{op:'claim',plot:1,title:'Palm House',style:'Modern villa'});
 await post(p,{op:'invite',plot:1,to:rider,guest:true});
 async function home(page){
  await phone(page,'Homes');
  await page.getByRole('button',{name:'Enter',exact:true}).first().click();
  await page.waitForFunction(()=>window.esWorld.player.y>1599);
 }
 for(const page of [p,q]){
  await home(page);
  await page.getByText('Leave home',{exact:true}).click();
  await page.waitForFunction(()=>Math.abs(window.esWorld.player.z-675)<2);
 }
 console.log('Both left home');
 const balance=db.read(driver).me.coins;
 await phone(q,'Taxi');
 await q.getByPlaceholder('Destination or route').fill('Palm Heights block ride and return');
 await q.getByText('Post at my game location',{exact:true}).tap();
 await q.getByText('Cancel & refund',{exact:true}).waitFor();
 await phone(p,'Taxi');
 await p.getByRole('button',{name:'Accept',exact:true}).click();
 await p.getByText('Release job',{exact:true}).waitFor();
 await phone(p,'');
 await p.evaluate(()=>window.esInput.lookYaw=-Math.PI/2-window.esWorld.heading);
 await p.waitForFunction(()=>Math.abs(window.esWorld.heading+Math.PI/2)<.1);
 await board(p,'car');
 await phone(p,'Taxi');
 await p.getByRole('button',{name:/Offer seat/}).first().click();
 await phone(p,'');
 await q.getByText('Accept passenger seat',{exact:true}).tap();
 await q.getByText('Riding together').waitFor();
 await phone(q,'');
 const start=await state(p);
 await drive(p,1);
 await p.waitForFunction(x=>window.esWorld.vehicle.x>x+21,start.x,{timeout:120000});
 await drive(p,-1);
 await p.waitForFunction(()=>window.esWorld.vehicle.speed===0);
 await drive(p,0);
 await q.waitForFunction(x=>window.esWorld.player.x>x+20,start.x);
 console.log('Both reached next block');
 await drive(p,-1);
 await p.waitForFunction(x=>window.esWorld.vehicle.x<x+1,start.x,{timeout:90000});
 await drive(p,0);
 await leave(p);
 await q.waitForFunction(x=>Math.abs(window.esWorld.player.x-x)<4,start.x);
 await phone(q,'Taxi');
 await q.getByText('Pay worker',{exact:true}).tap();
 await q.getByText('Pay worker',{exact:true}).waitFor({state:'hidden'});
 assert.equal(db.read(driver).me.coins,balance+5);
 for(const page of [p,q])await home(page);
 console.log('Taxi paid, both returned inside home');
}

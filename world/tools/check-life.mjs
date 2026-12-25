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
const browser=await chromium.launch({channel:'chrome',headless:!process.env.ZITY_DISPLAY,args:['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const errors=[];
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
 await page.locator('.fair-enter').click({timeout:60000});
 await page.locator('.hud').waitFor();
 return {page,id};
}

const open=(p,app,target)=>p.evaluate(([app,target])=>window.dispatchEvent(new CustomEvent('town-phone',{detail:{app,target}})),[app,target]);
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
const post=async(p,op,data={})=>{
 const res=await p.request.post(url+'/api/action',{data:{...data,op}});
 assert.ok(res.ok(),await res.text());
 return res.json();
};
import shops from '../src/town/services.json' with {type:'json'};
async function counters({page:p,id}){
 for(const [i,s] of shops.entries()){
  await open(p,'Services',String(i));
  const before=db.read(id).me.coins;
  await click(p,'Buy '+s.item+' · '+s.cost);
  await p.waitForFunction(n=>document.querySelector('.es-card')?.textContent.includes(n+' coins'),before-s.cost);
  await click(p,'Visit counter');
  await p.waitForFunction(s=>window.esScene.getObjectByName(s.name)&&Math.hypot(window.esWorld.player.x-s.x,window.esWorld.player.z-s.z-2)<1,s);
  console.log(s.name);
 }
}
try{
 const a=await resident('Coral',true);
 await ({counters,market,tours,group,jobs})[process.argv[2]](a);
 assert.deepEqual(errors,[]);
 console.log('passed',process.argv[2]);
}finally{await browser.close();server.closeAllConnections();server.close();db.close()}
async function market({page:p,id}){
 await open(p,'Market');
 await p.getByPlaceholder('Shop name').fill('Coral Bakery');
 await click(p,'Rent for 7 days · 50');
 await click(p,'Source 3 × Mango · 18');
 await click(p,'List for 8');
 await click(p,'Hire for a shift · 12');
 await p.getByText(/Withdraw Mango/).waitFor();
 const {page:q,id:buyer}=await resident('BayWorker');
 await open(q,'Market');
 await click(q,'Order delivery · 8');
 await click(p,'Dispatch order');
 await click(q,'5 ★');
 await post(q,'work',{id:db.read(id).jobs[0].id});
 await open(p,'Jobs');
 await click(p,'Pay worker');
 await p.getByText('Pay worker').waitFor({state:'hidden'});
 assert.equal(db.read(id).me.stall.costs,80);
 assert.equal(db.read(buyer).me.items.Mango,3);
 assert.equal(db.read(id).me.stall.stars,5);
}
async function tours({page:p,id}){
 const real=Date.now;
 let elapsed=0;
 Date.now=()=>real()+elapsed;
 try{
 for(const [service,price] of Object.entries(catalog.attractions)){
  const before=db.read(id).me.coins;
  await open(p,'Tickets');
  await p.locator('.es-grid button').filter({hasText:service}).click();
  await click(p,'Seat 2');
  await p.waitForFunction(service=>window.esWorld.seat?.attraction?.service===service,service);
  assert.equal(db.read(id).me.coins,before-price);
  await p.evaluate(()=>{const real=Date.now;window.advanceTour=n=>{Date.now=()=>real()+n};window.advanceTour(13000)});
  await p.waitForFunction(()=>window.esWorld.player.y>40||window.esWorld.player.x < -1700);
  const start=await p.evaluate(()=>window.esWorld.seat.eye.toArray());
  await p.evaluate(()=>window.advanceTour(21500));
  await p.waitForFunction(pos=>window.esWorld.seat.eye.distanceTo(new window.esTHREE.Vector3(...pos))>.3,start);
  for(const view of ['seat','high']){
   await p.locator('.seated button').filter({hasText:'View'}).first().click();
   await p.waitForFunction(v=>window.esRide.view===v&&window.esCamera.position.toArray().every(Number.isFinite),view);
  }
  await click(p,'Photo');
  await p.evaluate(()=>window.advanceTour(37000));
  elapsed+=37000;
  await p.waitForFunction(()=>!window.esWorld.seat&&Math.hypot(window.esWorld.player.x+1530,window.esWorld.player.z-235.5)<3);
  await open(p,'Tickets');
  assert.ok((await p.locator('a[download]').first().getAttribute('href')).startsWith('data:image/jpeg'));
  console.log(service);
 }
 }finally{Date.now=real}
}
async function group(a){
 const b=await resident('BayWorker');
 for(const {page} of [a,b])await open(page,'Tickets');
 await click(a.page,'Seat 1');
 await click(b.page,'Seat 2');
 for(const {page} of [a,b])await page.waitForFunction(()=>!!window.esWorld.seat?.attraction);
 assert.equal(db.read(a.id).me.pass.start,db.read(b.id).me.pass.start);
 for(const {page} of [a,b])await page.waitForFunction(()=>!window.esWorld.seat&&window.esWorld.player.y<2,null,{timeout:55000});
}

async function jobs({page:p,id}){
 const before=db.read(id).me.coins;
 await open(p,'Jobs');
 await click(p,'Farmer');
 for(const task of catalog.shifts.Farmer){
  await p.getByRole('heading',{name:task}).waitFor();
  await click(p,task);
 }
 await p.getByRole('button',{name:'Farmer',exact:true}).waitFor();
 assert.equal(db.read(id).me.coins,before+12);
}

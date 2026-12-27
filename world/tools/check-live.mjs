// No guest account, cookies, or resident data required. GitHub Actions retains
// per-run timings so operators can compare releases without tracking players.
import assert from 'node:assert/strict';
const home='https://town.electrosparkzz.in/';
async function read(url){
 const start=performance.now();
 const response=await fetch(url,{signal:AbortSignal.timeout(85000),redirect:'error'});
 const bytes=await response.arrayBuffer();
 const elapsed=Math.round(performance.now()-start);
 console.log(new URL(url).pathname,response.status,bytes.byteLength,'bytes',elapsed,'ms');
 if(elapsed>10000)console.warn('::warning::Response exceeded 10 seconds');
 assert.equal(response.status,200);
 return Buffer.from(bytes);
}
const page=(await read(home)).toString();
assert.match(page,/Sparkzz Zity/);
const health=JSON.parse((await read('https://sparkzz-zity.onrender.com/api/health')).toString());
assert.equal(health.ready,true);
const scripts=[...page.matchAll(/(?:src|href)="(\/assets\/[\w-]+\.js)"/g)].map(m=>m[1]);
assert.ok(scripts.some(x=>x.startsWith('/assets/index-')));
const rapier=scripts.find(x=>x.startsWith('/assets/rapier-'));
assert.ok(rapier,'Physics module was not preloaded');
const code=(await read(new URL(rapier,home))).toString();
const asset=code.match(/town-physics-[\w-]+\.wasm/);
assert.ok(asset);
const wasm=await read(new URL('/assets/'+asset[0],home));
assert.ok(WebAssembly.validate(wasm),'Invalid physics binary');

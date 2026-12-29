import test from 'node:test';
import assert from 'node:assert/strict';
import {offshore,terrain,limit,districts} from '../src/town/island.ts';
test('four new islands have level landing plazas and stay inside the world',()=>{
 assert.equal(districts.length,18);
 assert.equal(offshore.length,4);
 for(const d of offshore){
   assert.ok(Math.max(Math.abs(d.x),Math.abs(d.z))+166<limit);
   if(d.id==='aurora'){assert.equal(terrain(d.x,d.z),0);assert.ok(terrain(d.x,d.z-60)<0);for(let z=-140;z<=20;z++)assert.equal(terrain(d.x+100,d.z+z),0);continue}
   for(let i=-120;i<=120;i+=10)for(let j=-120;j<=120;j+=10){
     if(Math.hypot(i,j)<125)assert.equal(terrain(d.x+i,d.z+j),0);
   }
   assert.ok(terrain(d.x,d.z+190)<0);
 }
});

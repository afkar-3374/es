import test from 'node:test';
import assert from 'node:assert/strict';
import {cadence} from '../src/world/cadence.mjs';
for(const screen of [60,90,120,144])test('render pacing on '+screen+' Hz',()=>{
  for(const fps of [20,30,60]){
    const tick=cadence();
    let frames=0;
    for(let n=0;n<screen*5;n++)if(tick(1+n*1000/screen,fps))frames++;
    assert.ok(Math.abs(frames-fps*5)<=1);
    assert.equal(tick(6000,0),0);
    assert.ok(tick(60000,60)<=.017);
  }
});

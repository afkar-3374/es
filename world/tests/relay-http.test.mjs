import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';

test('two independent browser sessions exchange nearby positions over the HTTP event stream', {timeout:20000}, async t=>{
  const settings=offlineSettings({});
  const db=await store(':memory:',settings);
  const server=townServer(db,settings);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const controller=new AbortController();
  const signal=controller.signal;
  t.after(()=>{controller.abort();server.closeAllConnections();server.close()});
  async function visitor(){
    const state=await fetch(base+'state',{signal});
    const cookie=state.headers.get('set-cookie').split(';')[0];
    const {id}=await state.json();
    const live=await fetch(base+'live',{headers:{cookie},signal});
    assert.equal(live.status,200);
    const reader=live.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending='';
    async function event(kind){
      while(true){
        while(!pending.includes('\n\n')){
          const next=await reader.read();
          assert.ok(!next.done);
          pending+=next.value;
        }
        const end=pending.indexOf('\n\n');
        const msg=pending.slice(0,end);
        pending=pending.slice(end+2);
        if(!msg.startsWith('data: '))continue;
        const entry=JSON.parse(msg.slice(6));
        if(entry.event===kind)return entry.payload;
      }
    }
    await event('ready');
    async function move(x){
      const res=await fetch(base+'signal',{method:'POST',signal,headers:{cookie,'Content-Type':'application/json'},
        body:JSON.stringify({event:'s',payload:{p:[x,0,0],l:1,n:'Tester'}})});
      assert.equal(res.status,200);
      await res.json();
    }
    return {event,move,id};
  }
  const a=await visitor(),b=await visitor();
  assert.notEqual(a.id,b.id);
  await a.move(1);await b.move(2);
  assert.equal((await a.event('s')).i,b.id);
  await a.move(3);
  assert.equal((await b.event('s')).i,a.id);
});

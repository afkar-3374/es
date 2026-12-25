// Loopback only. Disposable guest sessions exercise the same HTTP/SSE transport as Chrome.
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';

const db=await store(':memory:');
const server=townServer(db,offlineSettings({}));
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/api/';
const clients=[],tasks=[],errors=[];
const stream=async c=>fetch(base+'live',{headers:c.headers,signal:c.stop.signal});
try{
  for(let i=0;i<=64;i++){
    const token=db.guest();
    const c={id:db.session(token),headers:{cookie:'es_session='+token,'Content-Type':'application/json'},stop:new AbortController(),received:0};
    clients.push(c);
    const res=await stream(c);
    if(i===64){
      assert.equal(res.status,503);
      assert.equal(res.headers.get('retry-after'),'10');
      await res.text();
      break;
    }
    assert.equal(res.status,200);
    tasks.push((async()=>{
      let partial='';
      for await(const chunk of res.body.pipeThrough(new TextDecoderStream())){
        const frames=(partial+chunk).split('\n\n');
        partial=frames.pop();
        for(const frame of frames){
          if(!frame.startsWith('data: '))continue;
          const {event,payload}=JSON.parse(frame.slice(6));
          if(event==='s'){
            assert.notEqual(c.id,payload.i);
            c.received++;
          }
        }
      }
    })().catch(e=>{if(!c.stop.signal.aborted)errors.push(e.message)}));
  }
  const online=clients.slice(0,64),times=[];
  for(let tick=0;tick<=20;tick++){
    const start=performance.now();
    await Promise.all(online.map(async (c,index)=>{
      const r=await fetch(base+'signal',{method:'POST',headers:c.headers,
        body:JSON.stringify({event:'s',payload:{p:[index%8,0,Math.floor(index/8)+tick*.1],n:'Trial',l:0}})});
      assert.equal(r.status,200);
      await r.json();
    }));
    const elapsed=performance.now()-start;
    if(tick)times.push(elapsed);
    await wait(Math.max(0,150-elapsed));
  }
  await wait(500);
  assert.deepEqual(errors,[]);
  assert.equal(online.reduce((n,c)=>n+c.received,0),64*63*20+64*63/2);
  online[0].stop.abort();
  await wait(200);
  const retry=await stream(clients[64]);
  assert.equal(retry.status,200);
  await retry.body.cancel();
  console.log('64 concurrent streams, 65th received retry response, slot recovered. Nearby position deliveries:',online.reduce((n,c)=>n+c.received,0));
  console.log('20 timed movement batches, p95 ms',Math.round(times.sort((a,b)=>a-b)[18]),'batches above 150 ms',times.filter(t=>t>150).length);
} finally {
  for(const c of clients)c.stop.abort();
  await Promise.allSettled(tasks);
  server.closeAllConnections();
  server.close();
  db.close();
}

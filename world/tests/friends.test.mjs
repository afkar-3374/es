import test from 'node:test';
import assert from 'node:assert/strict';
import { act, empty, view } from '../server/town.mjs';

test('private friend requests, cancellation, decline, consent, message and blocking', () => {
  const s = empty();
  const [a,b,c] = ['Asha','Hari','Manu'].map(name =>
    act(s,null,{op:'register',name,gender:'private',age:'private',look:1}));
  let now=Date.now();
  const send = (id,op,to) => act(s,id,{op,to,body:'നമസ്കാരം'}, now+=4000);
  send(a,'friend',b);
  assert.deepEqual(view(s,a).sentRequests,[b]);
  assert.deepEqual(view(s,c).sentRequests,[]);
  assert.deepEqual(view(s,b).me.requests,[a]);
  assert.ok(!view(s,c).people.some(p => p.requests));
  assert.throws(()=>send(a,'message',b));
  assert.throws(()=>send(a,'call',b));
  send(c,'cancelFriend',b);
  assert.deepEqual(view(s,b).me.requests,[a]);
  send(a,'cancelFriend',b);
  assert.deepEqual(view(s,b).me.requests,[]);
  send(a,'friend',b);
  send(b,'decline',a);
  assert.deepEqual(view(s,a).sentRequests,[]);
  send(a,'friend',b);
  send(b,'friend',a);
  assert.deepEqual(view(s,a).me.friends,[b]);
  assert.deepEqual(view(s,b).me.friends,[a]);
  assert.deepEqual(view(s,a).sentRequests,[]);
  send(a,'message',b);
  assert.equal(view(s,b).messages[0].body,'നമസ്കാരം');
  assert.equal(view(s,c).messages.length,0);
  send(a,'call',b);
  const answer={op:'answer',kind:'calls',id:s.calls[0].id};
  assert.throws(()=>act(s,a,answer));
  assert.throws(()=>act(s,c,answer));
  act(s,b,answer);
  assert.ok(view(s,a).calls[0].active);
  send(b,'block',a);
  assert.equal(view(s,a).calls.length,0);
  assert.deepEqual(view(s,b).me.friends,[]);
  assert.throws(()=>send(a,'friend',b));
  assert.ok(!view(s,a).people.some(person=>person.id===b));
});

test('mute ends an active call and prevents new invitations while muted', () => {
  const s = empty();
  const [a,b] = ['Asha','Hari'].map(name =>
    act(s,null,{op:'register',name,gender:'private',age:'private',look:1}));
  act(s,a,{op:'friend',to:b});
  act(s,b,{op:'friend',to:a});
  act(s,a,{op:'call',to:b});
  act(s,b,{op:'answer',kind:'calls',id:s.calls[0].id});
  act(s,b,{op:'mute',to:a});
  assert.equal(s.calls.length,0);
  assert.throws(()=>act(s,a,{op:'call',to:b},Date.now()+4000), /unavailable/);
});

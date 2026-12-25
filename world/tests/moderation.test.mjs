import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { relay } from '../server/live.mjs';
import { review, suspended } from '../server/moderation.mjs';

test('6.2 • closed cases, temporary restrictions, staff protection and expiry', () => {
  const state = {
    reports: [
      { id: 'a', by: 'resident', to: 'other' },
      { id: 'b', by: 'resident', to: 'admin' },
      { id: 'c', by: 'resident', to: 'guest0123456789ab' },
    ],
    calls: [],
    rides: [],
  };
  const staff = new Set(['operator', 'admin']);
  const resolve = (caseId, decision) => review(state, 'operator', { caseId, decision, note: 'tested' }, staff, 100);
  assert.throws(() => resolve('b', 'suspend'), /Cannot suspend/);
  resolve('a', 'dismiss');
  assert.equal(state.reports[0].review.decision, 'dismiss');
  assert.throws(() => resolve('a', 'dismiss'), /Already reviewed/);
  const visitor = resolve('c', 'suspend');
  assert.ok(suspended(state, visitor, 101));
  assert.ok(!suspended(state, visitor, 86400100));
});

test('6.2 • full rooms permit reconnect, private notifications and immediate live eviction', () => {
  const db = {
    data: { people: {}, calls: [] },
    isStaff: (id) => id === 'owner',
    suspended: (id) => id === blocked,
    rev: 21,
  };
  let blocked = '';
  const live = relay(db, 2);
  const connect = (id) => {
    const res = new EventEmitter();
    res.events = [];
    res.write = (msg) => res.events.push(JSON.parse(msg.slice(6)));
    res.end = () => res.emit('close');
    live.join(id, res);
    return res;
  };
  const owner = connect('owner'),
    guest = connect('visitor');
  assert.throws(() => connect('next'), /capacity/);
  const second = connect('visitor');
  assert.equal(live.stats().online, 2);
  live.invalidate(true);
  assert.equal(owner.events.at(-1).payload.rev, 21);
  assert.equal(second.events.at(-1).event, 'ready');
  assert.ok(!live.canJoin('next'));
  blocked = 'visitor';
  live.invalidate();
  assert.equal(second.events.at(-1).event, 'revoked');
  assert.ok(live.canJoin('next'));
  assert.throws(() => connect(blocked), /suspended/);
  assert.throws(() => live.push(blocked, { event: 'hi', payload: {} }), /suspended/);
  assert.equal(guest.events.length, 1);
  assert.equal(live.canTalk('owner', 'visitor', 'nearby'), false);
});
test('6.2 • solo location checks work without broadcasting into town',()=>{
  const live=relay({data:{people:{},calls:[],homes:{}}});
  const listener=new EventEmitter(),events=[];
  listener.write=raw=>events.push(JSON.parse(raw.slice(6)));
  live.join('observer',listener);
  live.push('solo',{event:'s',payload:{p:[0,0,16]}},true);
  assert.ok(live.atStamp('solo',{site:'central'}));
  assert.equal(live.canTalk('solo','observer','nearby'),false);
  assert.deepEqual(events.map(row=>row.event),['ready']);
});

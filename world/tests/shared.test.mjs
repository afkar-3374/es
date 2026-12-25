import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { relay } from '../server/live.mjs';
import { store } from '../server/store.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const a = 'es000001',
  b = 'es000002',
  c = 'es000003';
function world() {
  const people = {},
    listeners = {},
    messages = {};
  const live = relay({ data: { people, calls: [], rides: [], homes: { 1: { owner: a, members: [] } } } });
  for (const id of [a, b, c]) {
    people[id] = { id, name: id, friends: id === a ? [b] : id === b ? [a] : [], block: [], mute: [] };
    const stream = (listeners[id] = new EventEmitter());
    messages[id] = [];
    stream.write = (raw) => messages[id].push(JSON.parse(raw.slice(6)));
    stream.end = () => stream.emit('close');
    live.join(id, stream);
  }
  const move = (id, x) => live.push(id, { event: 's', payload: { p: [x, 0, 0], v: ['car', 'red', x, 0, 0], shared: true } });
  const share = (from, to, on = true) => live.push(from, { event: 'share', payload: { to, on } });
  return { people, live, move, share, listeners, messages, last: (id) => messages[id].at(-1) };
}
test('5.1 · nearby avatars, distant presence and directional sharing with expiration', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 10000 });
  const { move, share, last } = world();
  move(b, 50);
  move(c, 200);
  move(a, 0);
  assert.equal(last(b).event, 's');
  assert.equal(last(b).payload.shared, false);
  assert.equal(last(c).event, 'presence');
  assert.equal(last(c).payload.p, undefined);
  assert.equal(last(c).payload.v, undefined);
  move(b, 120);
  move(a, 0);
  assert.equal(last(b).event, 'presence');
  assert.throws(() => share(a, c));
  share(a, b);
  assert.equal(last(b).payload.shared, true);
  assert.deepEqual(last(b).payload.p, [0, 0, 0]);
  move(b, 110);
  assert.equal(last(a).event, 'sharing');
  share(a, b, false);
  assert.equal(last(b).event, 'hide');
  share(a, b);
  t.mock.timers.tick(300000);
  assert.equal(last(b).event, 'hide');
  move(a, 2);
  assert.equal(last(b).event, 'presence');
});
test('5.1 · private rooms, blocks and disconnects cancel sharing', () => {
  const { live, move, share, people, last, listeners } = world();
  move(a, 0);
  move(b, 500);
  share(a, b);
  live.enter(a, 1);
  assert.equal(last(b).event, 'bye');
  assert.throws(() => share(a, b));
  assert.throws(() => live.enter(b, 1));
  move(a, 1);
  assert.equal(last(b).event, 'bye');
  live.enter(a, 0);
  move(a, 0);
  share(a, b);
  people[b].block.push(a);
  live.invalidate();
  assert.throws(() => share(a, b));
  people[b].block = [];
  share(a, b);
  listeners[a].end();
  assert.equal(last(b).event, 'bye');
  assert.throws(() => share(a, b));
});
test('5.1 · saved property and private club travel survive restart, only host invites', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'zity-')),
    path = join(dir, 'test.db');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const tokens = [];
  for (const user of ['Maya', 'Anu', 'Nila'])
    tokens.push(
      await db.auth({
        op: 'register',
        user,
        name: user,
        look: 1,
        password: 'test-only-zity',
        age: 'adult',
        gender: 'private',
      }),
    );
  const act = (id, op, values = {}) => db.action(id, { op, ...values });
  await act(a, 'reserve', { plot: 1 });
  await act(a, 'claim', { plot: 1, title: 'Ocean Lane', style: 'Modern villa' });
  await act(a, 'friend', { to: b });
  await act(b, 'friend', { to: a });
  await act(a, 'group', { title: 'Wave club' });
  const group = db.read(a).groups[0].id;
  await act(a, 'inviteGroup', { group, to: b });
  await act(a, 'clubTrip', { group, site: 'beach' });
  assert.equal(db.read(b).groups[0].trip, undefined);
  assert.equal(db.read(c).groups.length, 0);
  await act(b, 'joinGroup', { group });
  await assert.rejects(act(b, 'clubTrip', { group, site: 'hills' }));
  await assert.rejects(act(a, 'clubTrip', { group, site: 'invalid' }));
  db.close();
  db = await store(path);
  assert.equal(db.session(tokens[0]), a);
  assert.equal(db.read(a).homes[0].title, 'Ocean Lane');
  assert.ok(db.read(a).homes[0].key);
  assert.equal(db.read(b).groups[0].trip.site, 'beach');
  await act(a, 'leaveGroup', { group });
  assert.equal(db.read(b).groups[0].trip, undefined);
});

test('5.1 · reconnect verifies home access and ignores stale indoor or disconnected positions', () => {
  const {live,move,listeners,last,messages}=world();
  move(b, 0);
  live.enter(a, 1);
  listeners[a].end();
  live.join(a,listeners[a],1);
  move(a, 1);
  assert.equal(last(b).event,'bye');
  live.enter(a,0);
  const count=messages[b].length;
  live.push(a,{event:'s',payload:{p:[1,0,0],room:1}});
  assert.equal(messages[b].length,count);
  move(a,1);
  assert.equal(last(b).event,'s');
  listeners[a].end();
  move(a,1);
  assert.equal(last(b).payload.online,false);
  assert.equal(last(b).payload.p,undefined);
  live.join(c,listeners[c],1);
  move(c,2);
  assert.equal(last(b).payload.room,0);
});

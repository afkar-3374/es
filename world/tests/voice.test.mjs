import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { relay } from '../server/live.mjs';

test('voice relay requires live proximity or an accepted call, respecting blocks and mutes', () => {
  const people = {},
    calls = [];
  const live = relay({ data: { people, calls, homes: { 1: { owner: 'a', members: [] } } } });
  function move(id, x) {
    live.push(id, { event: 's', payload: { p: [x, 0, 0] } });
  }
  const nearby = () => live.canTalk('a', 'b', 'nearby');
  for (const id of ['a', 'b', 'c']) {
    people[id] = { id, block: [], mute: [] };
    const stream = new EventEmitter();
    stream.write = () => {};
    stream.end = () => stream.emit('close');
    live.join(id, stream);
  }
  assert.equal(nearby(), false);
  move('a', 0);
  move('b', 14);
  assert.equal(nearby(), false);
  move('b', 13);
  assert.equal(nearby(), true);
  people.a.mute.push('b');
  assert.equal(nearby(), false);
  people.a.mute = [];
  live.enter('a', 1);
  move('a', 0);
  assert.equal(nearby(), false);
  const call = { from: 'a', to: 'b', id: 'private', active: false, until: Date.now() + 30000 };
  calls.push(call);
  assert.equal(live.canTalk('a', 'b', call.id), false);
  call.active = true;
  assert.equal(live.canTalk('a', 'b', call.id), true);
  assert.equal(live.canTalk('a', 'c', call.id), false);
  people.b.block.push('a');
  assert.equal(live.canTalk('a', 'b', call.id), false);
  people.b.block = [];
  call.until = 0;
  assert.equal(live.canTalk('a', 'b', call.id), false);
  call.until = Date.now() + 30000;
  live.drop('a');
  assert.equal(live.canTalk('a', 'b', call.id), false);
});

import { createServer } from 'node:http';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { attachVoice } from '../server/voice.mjs';

test(
  'cross-origin voice only forwards frames on mutual consent and stops on withdrawal',
  { timeout: 5000 },
  async (t) => {
    const server = createServer();
    const origin = 'https://town.example';
    const tokens = new Map([
      ['a'.repeat(64), 'one'],
      ['b'.repeat(64), 'two'],
    ]);
    attachVoice(server, { session: (token) => tokens.get(token) }, { canTalk: () => true }, { PUBLIC_URL: origin });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => server.close());
    async function join(token) {
      const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/api/voice', { origin });
      t.after(() => ws.terminate());
      await once(ws, 'open');
      ws.send(JSON.stringify({ token, scope: 'nearby' }));
      return ws;
    }
    async function update(ws, allow, need = []) {
      const result = once(ws, 'message');
      ws.send(JSON.stringify({ allow, need }));
      return JSON.parse((await result)[0].toString());
    }
    const invalid = await join('c'.repeat(64));
    await once(invalid, 'close');
    const [a, b] = await Promise.all([...tokens.keys()].map(join));
    assert.deepEqual(await update(a, ['two'], ['two']), []);
    assert.deepEqual(await update(b, ['one']), ['one']);
    const frame = Buffer.alloc(1440, 1);
    const packet = once(b, 'message');
    a.send(frame);
    assert.deepEqual((await packet)[0], Buffer.concat([Buffer.from('one\n'), frame]));
    await update(b, []);
    assert.deepEqual(await update(a, ['two'], ['two']), []);
  },
);

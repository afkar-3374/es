import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { store } from '../server/store.mjs';
import { townServer, offlineSettings } from '../server/index.mjs';
import { act, empty, view } from '../server/town.mjs';
import districts from '../src/town/island.json' with { type: 'json' };
import catalog from '../src/town/catalog.json' with { type: 'json' };
const register = (name) => ({
  op: 'register',
  name,
  user: name,
  age: 'adult',
  gender: 'private',
  look: 1,
  password: 'test-only-districts',
});
test('5.2 · district stamps require a recent nearby position and pay once across map and passport', async (t) => {
  const db = await store(':memory:'),
    server = townServer(db, offlineSettings());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    db.close();
  });
  const token = await db.auth(register('Maya')),
    id = db.session(token);
  const other = db.session(await db.auth(register('Anu')));
  await db.action(id, { op: 'friend', to: other });
  await db.action(other, { op: 'friend', to: id });
  async function post(body, status = 200, path = 'action') {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await r.json();
    assert.equal(r.status, status, result.error);
  }
  const stamp = { op: 'stamp', site: 'central' };
  await post(stamp, 400);
  await post({ event: 's', payload: { p: [0, 0, 16] } }, 200, 'signal');
  await post({ ...stamp, to: other }, 400);
  await post({ ...stamp, site: 'secret' }, 400);
  await post({ op: 'stamp', plot: 1 }, 400);
  for (const d of districts) {
    await post({ event: 's', payload: { p: [d.x, 0, d.z] } }, 200, 'signal');
    await post({ ...stamp, site: d.id });
    await post({ ...stamp, site: d.id }, 400);
  }
  await post({ event: 's', payload: { p: [-46, 0, 665] } }, 200, 'signal');
  await post({ op: 'stamp', plot: 1 }, 400);
  assert.equal(db.read(id).me.stamps.length, 18);
  assert.equal(db.read(id).me.coins, 5180);
});
test('5.2 · town delivery is private, priced by server and collectible once after 15 seconds', () => {
  const s = empty(),
    a = act(s, null, register('Maya')),
    b = act(s, null, register('Anu'));
  const player = s.people[a];
  assert.throws(() => act(s, a, { op: 'food', item: 'Helmet' }));
  for (const item of catalog.food) {
    const before = player.coins,
      count = player.items[item] || 0;
    act(s, a, { op: 'food', item, price: 0 }, 10000);
    const { id } = view(s, a).deliveries[0];
    assert.equal(player.coins, before - catalog.products[item]);
    assert.equal(view(s, b).deliveries.length, 0);
    assert.throws(() => act(s, a, { op: 'food', item }));
    assert.throws(() => act(s, a, { op: 'deliver', id }, 24999));
    assert.throws(() => act(s, b, { op: 'deliver', id }, 25000));
    act(s, a, { op: 'deliver', id }, 25000);
    assert.throws(() => act(s, a, { op: 'deliver', id }, 25001));
    assert.throws(() => act(s, a, { op: 'rate', id, rating: 5 }));
    assert.equal(player.items[item], count + 1);
  }
});

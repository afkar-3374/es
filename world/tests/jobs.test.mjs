import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };
import sites from '../src/town/island.json' with { type: 'json' };
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const register = (db, user) =>
  db.auth({ op: 'register', user, name: user, look: 1, password: 'local-test-jobs', age: 'adult', gender: 'private' });
for (const batch of [0,1]) test('Solo work from zero, location and task validation, promotions and sales '+batch, async (t) => {
  const db = await store(':memory:'),
    server = townServer(db, offlineSettings());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    db.close();
  });
  const token = await register(db, 'Maya'),
    id = db.session(token);
  const me = () => db.read(id).me;
  db.data.people[id].coins = 0;
  db.data.people[id].items = {};
  async function post(body, status = 200, path = 'action') {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, data.error);
    return data;
  }
  let coins = 0,
    earned = 0;
  const roles = Object.keys(catalog.shifts);
  assert.equal(roles.length, 19);
  for (const [i, role] of (batch ? roles.slice(11) : [...roles.slice(0,11), 'Builder', 'Mechanic']).entries()) {
    if (i === 1) await post({ op: 'shift', role }, 400);
    db.data.people[id].cool.townShift = 0;
    await post({ op: 'shift', role });
    assert.equal(me().coins, coins);
    for (let step = 0; step < 3; step++) {
      const shift = me().shift,
        { order } = shift;
      const d = sites.find((s) => s.id === order.site);
      const body = { op: 'shift', id: shift.id, role, step, task: catalog.shifts[role][step], answer: order.target };
      if (i === 0 && step === 0) {
        await post(body, 400);
        await post({ event: 's', payload: { p: [d.x + 65, 0, d.z] } }, 200, 'signal');
        await post(body, 400);
      }
      await post({ event: 's', payload: { p: [d.x, 0, d.z] } }, 200, 'signal');
      if (step === 0) await post({ ...body, answer: [-100] }, 400);
      await post(body);
      if (step === 2) await post(body, 400);
      else assert.equal(me().coins, coins);
    }
    const reward = Math.min(20, 12 + 2 * Math.floor(i / 3));
    earned += reward;
    coins += reward;
    assert.equal(me().coins, coins);
    assert.equal(me().career.earned, earned);
    assert.equal(me().career.shifts, i + 1);
    const item = role === 'Fisher' ? 'Fish' : role === 'Farmer' ? 'Mango' : null;
    if (item) {
      assert.equal(me().items[item], 1);
      await post({ op: 'sell', item });
      coins += item === 'Fish' ? 6 : 4;
      assert.equal(me().coins, coins);
    }
  }
  if (batch) return;
  assert.equal(me().career.rank, 'Master');
  assert.equal(me().career.pay, 20);
});
test('Resuming work after restart, leaving unpaid and resident escrow', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'zity-jobs-')),
    path = join(dir, 'test.db');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const owner = db.session(await register(db, 'Maya')),
    worker = db.session(await register(db, 'Asha'));
  await db.action(owner, { op: 'shift', role: 'Builder' });
  const shift = db.read(owner).me.shift;
  db.close();
  db = await store(path);
  assert.deepEqual(db.read(owner).me.shift, shift);
  await db.action(owner, { op: 'shift', id: shift.id, role: 'Builder', leave: true });
  assert.equal(db.read(owner).me.coins, 5000);
  for (const hire of [false, true]) {
    await db.action(owner, { op: 'job', role: 'Builder', price: 25, title: 'Build gate', x: 0, z: 16 });
    const id = db.read(worker).jobs[0].id;
    assert.equal(db.read(owner).me.coins, 4975);
    if (hire) await db.action(worker, { op: 'work', id });
    await db.action(owner, { op: 'work', id });
    await assert.rejects(db.action(owner, { op: 'work', id }));
    assert.equal(db.read(owner).me.coins, hire ? 4975 : 5000);
    assert.equal(db.read(worker).me.coins, hire ? 5025 : 5000);
  }
});

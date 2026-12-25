import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { store } from '../server/store.mjs';
import { buyback } from '../src/town/economy.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };

const key = (db) => 'r' + db.rev + '_' + randomUUID().replaceAll('-', '');
const account = (db, user, op = 'register') =>
  db.auth({ op, user, name: user, password: 'local-only-bank', look: 1, gender: 'private', age: 'adult' });
async function town(t) {
  const directory = mkdtempSync(join(tmpdir(), 'bank-test-')),
    path = join(directory, 'db.sqlite');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const add = async (name) => db.session(await account(db, name));
  const a = await add('Maya'),
    b = await add('Anu');
  const act = (id, op, fields = {}) => db.action(id, { requestId: key(db), op, ...fields });
  const read = (id) => db.read(id).me;
  const connect = async () => {
    await act(a, 'friend', { to: b });
    await act(b, 'friend', { to: a });
  };
  return {
    a,
    b,
    act,
    add,
    read,
    connect,
    db,
    restart: async () => {
      db.close();
      db = await store(path);
      return db;
    },
  };
}
test('4.6 · single grant, private paired transfers and durable request replay', async (t) => {
  const { a, b, act, read, connect, db, restart } = await town(t);
  assert.equal(read(a).coins, 5000);
  const payment = { to: b, amount: 250, requestId: key(db) };
  await assert.rejects(act(a, 'transfer', payment));
  await connect();
  for (const amount of [-1, 0, 1.1, '4', 10001, 5001]) await assert.rejects(act(a, 'transfer', { to: b, amount }));
  await assert.rejects(act(a, 'transfer', { to: a, amount: 1 }));
  await assert.rejects(db.action(a, { op: 'transfer', to: b, amount: 1 }));
  const rev = db.rev;
  await Promise.all(Array.from({ length: 8 }, () => act(a, 'transfer', payment)));
  assert.equal(db.rev, rev + 1);
  await assert.rejects(act(a, 'transfer', { ...payment, amount: 20 }));
  const restored = await restart();
  assert.equal(restored.session(await account(restored, 'Maya', 'login')), a);
  await act(a, 'transfer', payment);
  assert.equal(read(a).coins, 4750);
  assert.equal(read(b).coins, 5250);
  assert.equal(read(a).ledger.length, 2);
  assert.equal(read(a).ledger[1].balance, 5000);
  assert.equal(read(a).ledger[0].balance, 4750);
  assert.ok(read(a).ledger[0].reference);
  assert.equal(read(a).ledger[0].reference, read(b).ledger[0].reference);
  assert.equal(restored.read(a).receipts, undefined);
  assert.ok(!JSON.stringify(restored.read(null)).includes(read(a).ledger[0].reference));
  await act(b, 'block', { to: a });
  await assert.rejects(act(a, 'transfer', { to: b, amount: 3 }));
});
test('4.6 · racing buyers, one item, one sale, one dispatch, private stall accounts', async (t) => {
  const { a, b, act, add, read, db } = await town(t),
    c = await add('Nila');
  await act(a, 'lease', { title: 'Tea stall', design: 'Bakery' });
  await act(a, 'supply', { item: 'Chaya' });
  await act(a, 'list', { item: 'Chaya', price: 16 });
  const id = db.read(b).listings[0].id;
  const orders = await Promise.allSettled([b, c].map((buyer) => act(buyer, 'order', { id, delivery: true })));
  assert.equal(orders.filter((r) => r.status === 'fulfilled').length, 1);
  const buyer = orders[0].status === 'fulfilled' ? b : c;
  assert.equal(read(a).items.Chaya, 3);
  assert.equal(read(buyer).items.Chaya, 1);
  assert.equal(read(a).coins, 4930);
  assert.equal(read(b).coins + read(c).coins, 9984);
  assert.equal(read(a).stall.sales, 16);
  assert.equal(read(a).stall.costs, 86);
  assert.equal(db.read(b).businesses[0].sales, undefined);
  const delivery = db.read(a).deliveries[0];
  await act(a, 'deliver', { id: delivery.id });
  await assert.rejects(act(a, 'deliver', { id: delivery.id }));
  assert.equal(read(buyer).items.Chaya, 2);
  await act(a, 'job', { title: 'Counter', role: 'Shopkeeper', shift: true, x: 0, z: 0, price: 12 });
  const job = db.read(a).jobs[0];
  await act(b, 'work', { id: job.id, expectedWorker: '' });
  await assert.rejects(act(a, 'work', { id: job.id, expectedWorker: '' }));
  await act(a, 'work', { id: job.id, expectedWorker: b });
  assert.equal(read(a).stall.payroll, 12);
  assert.equal(read(a).stall.costs, 98);
  assert.equal(read(a).coins, 4918);
});
test('4.6 · insufficient funds roll back stock and concurrent spending cannot overdraw', async (t) => {
  const { a, b, act, read, connect, db } = await town(t);
  await connect();
  await act(a, 'transfer', { to: b, amount: 4994 });
  const before = structuredClone(read(a));
  await assert.rejects(act(a, 'buy', { item: 'Pearl' }));
  await assert.rejects(act(a, 'job', { title: 'Post', price: 9, x: 0, z: 0, role: 'Builder' }));
  assert.deepEqual(read(a), before);
  const results = await Promise.allSettled([
    act(a, 'buy', { item: 'Mango' }),
    act(a, 'transfer', { to: b, amount: 6 }),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(read(a).coins, 0);
  assert.equal(read(a).items.Mango, 3);
  assert.equal(read(b).coins, 9994);
  const requestId = key(db);
  await act(a, 'play', { kind: 'Bowling', score: 1000, requestId });
  await act(a, 'play', { kind: 'Bowling', score: 1000, requestId });
  await assert.rejects(act(a, 'play', { kind: 'Bowling', score: 1000 }));
  assert.equal(read(a).coins, 3);
});
test('4.6 · no town crafting arbitrage and no loss of prepaid items on block', async (t) => {
  const { a, b, act, read, db } = await town(t);
  for (const [item, raw] of Object.entries(catalog.recipes)) {
    assert.ok(buyback(item) <= catalog.products[raw]);
    const before = read(a).coins;
    await act(a, 'buy', { item: raw });
    await act(a, 'make', { item });
    await act(a, 'sell', { item });
    assert.ok(read(a).coins <= before);
  }
  await act(a, 'lease', { title: 'Tea stall', design: 'Bakery' });
  await act(a, 'list', { item: 'Mango', price: 9 });
  await act(b, 'order', { id: db.read(b).listings[0].id, delivery: true });
  await act(a, 'block', { to: b });
  assert.equal(db.read(b).deliveries.length, 0);
  assert.ok(db.read(b).pendingCollection);
  await act(b, 'collect');
  await assert.rejects(act(b, 'collect'));
  assert.equal(read(b).items.Mango, 3);
});

test('4.6 · an evicted receipt cannot be redeemed again and ledger balance survives truncation', async (t) => {
  const { a, db, act, read } = await town(t);
  const first = { item: 'Mango', requestId: key(db) };
  await act(a, 'buy', first);
  for (let i = 0; i < 128; i++) await act(a, 'buy', { item: 'Mango' });
  await assert.rejects(act(a, 'buy', first), /Refresh town/);
  const p = read(a);
  assert.equal(p.ledger.length, 100);
  assert.equal(p.coins, 5000 - 129 * 6);
  assert.equal(p.items.Mango, 131);
  for (let i = 1; i < p.ledger.length; i++)
    assert.equal(p.ledger[i].balance + p.ledger[i - 1].amount, p.ledger[i - 1].balance);
});

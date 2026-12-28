import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { store } from '../server/store.mjs';
import { act, empty } from '../server/town.mjs';
import { restoreTitles } from '../server/titles.mjs';
import sites from '../src/town/island.json' with { type: 'json' };
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import titles from '../src/town/titles.json' with { type: 'json' };
import catalog from '../src/town/catalog.json' with { type: 'json' };

const profile = {
  op: 'register',
  user: 'Maya',
  name: 'Maya',
  age: 'private',
  gender: 'private',
  look: 0,
  password: 'only-local-test',
};

test('5.4 · founder cutoff, later residents can reach Legend, no repeated awards', () => {
  const s = empty();
  s.seq = 999;
  const founder = act(s, null, profile),
    id = act(s, null, profile);
  assert.deepEqual(s.people[founder].titles, ['Founding Resident']);
  const p = s.people[id];
  assert.deepEqual(p.titles, []);
  let now = Date.now();
  const run = (op, data = {}) => act(s, id, { op, ...data }, (now += 15000));
  assert.throws(() => run('featureTitle', { title: 'Zity Legend' }));
  run('play', { kind: 'Fishing', score: 0 });
  run('buy', { item: 'Shell' });
  run('make', { item: 'Mural' });
  for (const d of sites.slice(0, 5)) run('stamp', { site: d.id });
  assert.deepEqual(p.titles, []);
  for (const d of sites.slice(5, -1)) run('stamp', { site: d.id });
  assert.deepEqual(p.titles, ['Zity Explorer']);
  run('lease', { design: 'Gallery', title: 'Studio' });
  for (let i = 0; i < 2; i++) {
    run('make', { item: 'Juice' });
    for (const kind of ['Time trial', 'Fishing', 'Photo walk']) run('play', { kind, score: 1000 });
  }
  const plot = plots.find((lot) => !lot.shop).id;
  run('reserve', { plot });
  run('claim', { plot, style: catalog.styles[0], title: 'Nest' });
  act(s, founder, { op: 'friend', to: id });
  run('friend', { to: founder });
  act(s, founder, { op: 'transfer', to: id, amount: 10000 - p.coins });
  assert.equal(p.coins, 10000);
  assert.equal(p.titles.length, 8);
  run('buy', { item: 'Pearl' });
  run('stamp', { site: sites.at(-1).id });
  run('play', { kind: 'Fishing', score: 100 });
  assert.deepEqual(
    [...p.titles].sort(),
    titles
      .slice(1)
      .filter(([title]) => !["Midnight 2027","Legendary Adventurer"].includes(title))
      .map(([name]) => name)
      .sort(),
  );
  assert.ok(p.coins < 10000);
  assert.equal(p.titles.at(-1), 'Zity Legend');
});

test('5.4 · legacy evidence restores once without credit for purchased food', () => {
  const s = empty(),
    id = act(s, null, profile),
    p = s.people[id];
  delete p.titles;
  p.best.Fishing = 400;
  p.ledger.push({ amount: 8, balance: 10001, note: 'Sold Mango · Anu' });
  restoreTitles(s);
  restoreTitles(s);
  assert.deepEqual(p.titles, ['Founding Resident', 'Entrepreneur', 'Coin Collector', 'Master Angler']);
});

test('5.4 · offline seller credit, private collection, replay, restart and sign-in', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'zity-titles-')),
    path = join(dir, 'town.sqlite');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const id = db.session(await db.auth(profile)),
    buyer = db.session(await db.auth({ ...profile, user: 'Anu', name: 'Anu' }));
  const make = { op: 'make', item: 'Juice', requestId: 'r' + db.rev + '_' + 'a'.repeat(32) };
  await db.action(id, make);
  await db.action(id, make);
  assert.equal(db.read(id).me.items.Juice, 1);
  await db.action(id, { op: 'shop', title: 'Kiosk' });
  await db.action(id, { op: 'list', item: 'Juice', price: 8 });
  await db.action(buyer, { op: 'order', id: db.read(buyer).listings[0].id });
  await db.action(id, { op: 'featureTitle', title: 'Entrepreneur' });
  db.close();
  db = await store(path);
  assert.equal(db.session(await db.auth({ ...profile, op: 'login' })), id);
  assert.deepEqual(db.read(id).me.titles, ['Founding Resident', 'Zity Chef', 'Entrepreneur']);
  const publicCard = db.read(buyer).people.find((p) => p.id === id);
  assert.equal(publicCard.featured, 'Entrepreneur');
  assert.equal(publicCard.titles, undefined);
  assert.equal(db.read(id).me.coins, 5008);
  await db.action(id, { op: 'featureTitle', title: '' });
  assert.equal(db.read(id).me.featured, '');
});

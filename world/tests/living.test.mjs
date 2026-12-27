import test from 'node:test';
import assert from 'node:assert/strict';
import { act, view, empty } from '../server/town.mjs';

function residents() {
  const s = empty();
  const now = 1800000000000;
  const [a, b, c] = ['Maya', 'Anu', 'Jaya'].map((name) =>
    act(
      s,
      '',
      {
        op: 'register',
        name,
        gender: 'private',
        age: 'adult',
        look: 0,
      },
      now,
    ),
  );
  const run = (id, op, data = {}, dt = 0) => act(s, id, { op, ...data }, now + dt);
  run(a, 'friend', { to: b });
  run(b, 'friend', { to: a });
  return { s, a, b, c, run, now };
}
test('9.2 pet adoption, health checks and nursery retain limits', () => {
  const { s, a, run, now } = residents(),
    p = s.people[a];
  const pet = (mode, data = {}, dt = 0) =>
    run(a, 'petCare', { mode, index: 0, kind: 'cat', name: 'Pepper', ...data }, dt);
  pet('adopt');
  assert.throws(() => pet('breed'));
  pet('adopt');
  pet('breed');
  assert.equal(p.pets.length, 3);
  assert.equal(p.companion, 2);
  assert.throws(() => pet('breed'));
  assert.throws(() => pet('checkup'));
  pet('checkup', {}, 61000);
  assert.equal(p.pets[0].health, now + 61000);
  pet('rest');
  assert.equal(p.companion, undefined);
  pet('follow', { index: 1 });
  assert.equal(p.companion, 1);
  assert.throws(() => pet('follow', { index: 3 }));
  for (let i = 0; i < 3; i++) pet('adopt');
  assert.throws(() => pet('adopt'));
});
test('9.3 mutual adult consent, private relationships and block cleanup', () => {
  const { s, a, b, c, run } = residents();
  const ask = (from, to, mode, kind = 'spouse', dt = 0) => run(from, 'bond', { to, mode, kind }, dt);
  assert.throws(() => ask(a, c, 'invite'));
  assert.throws(() => ask(b, a, 'accept'));
  s.people[b].age = 'under18';
  assert.throws(() => ask(a, b, 'invite'));
  s.people[b].age = 'adult';
  ask(a, b, 'invite');
  assert.equal(s.people[b].spouse, undefined);
  ask(b, a, 'accept');
  assert.equal(s.people[a].spouse, b);
  assert.equal(view(s, c).people.find((p) => p.id === a).spouse, undefined);
  ask(a, b, 'leave');
  assert.equal(s.people[b].spouse, undefined);
  ask(b, a, 'invite', 'family');
  ask(a, b, 'accept', 'family');
  assert.deepEqual(s.people[a].family, [b]);
  run(b, 'block', { to: a });
  assert.deepEqual(s.people[a].family, []);
  assert.deepEqual(s.people[b].family, []);
});
test('9.3 only owners renovate, stays expire and charges do not repeat', () => {
  const { s, a, b, run } = residents();
  const plot = 1;
  run(a, 'reserve', { plot });
  run(a, 'claim', { plot, title: 'Nest', style: 'Cottage' });
  for (const feature of ['pool', 'roof', 'kitchen', 'tv']) {
    assert.throws(() => run(b, 'renovate', { plot, feature }));
    run(a, 'renovate', { plot, feature });
    assert.throws(() => run(a, 'renovate', { plot, feature }));
  }
  assert.equal(view(s, a).homes[0].extras.length, 4);
  run(a, 'stay');
  assert.throws(() => run(a, 'stay'));
  run(a, 'stay', {}, 3600001);
});
test('9.4 paper trades reject stale prices and cannot create town coins', () => {
  const { s, a, run, now } = residents(),
    p = s.people[a],
    coins = p.coins,
    ticker = 'Palm Rail';
  const price = view(s, a, now).me.quotes[ticker];
  assert.throws(() => run(a, 'paperTrade', { ticker, side: 'buy', price: price + 1 }));
  assert.throws(() => run(a, 'paperTrade', { ticker, side: 'sell', price }));
  run(a, 'paperTrade', { ticker, side: 'buy', price });
  assert.equal(p.paper.cash, 1000 - price);
  run(a, 'paperTrade', { ticker, side: 'sell', price });
  assert.equal(p.paper.cash, 1000);
  assert.equal(p.coins, coins);
});

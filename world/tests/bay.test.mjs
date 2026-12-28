import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, act, view } from '../server/town.mjs';
import { today, stock } from '../src/newbiee/calendar.mjs';
import jobs from '../src/town/errands.json' with { type: 'json' };
const midnight = Date.parse('2026-12-31T18:30:00Z');
function setup() {
  const s = empty();
  const [a, b, c] = ['Noah', 'Mira', 'Luna'].map((name) =>
    act(s, null, { op: 'register', name, gender: 'private', age: 'private', look: 1 }, midnight),
  );
  const doIt = (id, op, args = {}, offset = 0) => act(s, id, { op, ...args }, midnight + offset, true);
  return { s, a, b, c, doIt };
}
test('daily resets at IST midnight and all scheduled routes exist', () => {
  assert.equal(today(midnight - 1).reset, midnight);
  assert.equal(today(midnight).festival, 'New Year');
  for (let i = 0; i < 366; i++) assert(jobs.some((j) => j.id === today(midnight + i * 86400000).job));
});
test('daily team bonus, festival unlock and once-only claim', () => {
  const { s, a, b, c, doIt } = setup();
  const event = today(midnight),
    job = jobs.find((j) => j.id === event.job);
  const start = { command: 'start', daily: true, job: job.id };
  const step = (id, n, to) => doIt(id, 'errand', { command: 'step', job: job.id, step: n, to }, 10000 * (n + 1));
  doIt(a, 'friend', { to: b });
  doIt(b, 'friend', { to: a });
  for (const id of [a, b, c]) doIt(id, 'errand', start);
  assert.throws(() => step(a, 0, c));
  const before = s.people[a].coins;
  step(a, 0, b);
  step(b, 0);
  for (const id of [a, b]) {
    step(id, 1);
    step(id, 2);
    assert.equal(s.people[id].coins, before + job.pay + event.bonus + 40);
    assert.throws(() => doIt(id, 'errand', start, 120000));
    doIt(id, 'glow', { style: 'Festival' });
    assert.equal(s.people[id].badgesBay.length, 1);
  }
  assert.throws(() => doIt(c, 'glow', { style: 'Festival' }));
});
test('shop enforces server prices, asset ownership, balance and realm', () => {
  const { s, a, b, doIt } = setup();
  const p = s.people[a];
  assert.throws(() => doIt(a, 'boutique', { look: 6 }));
  assert.throws(() => act(s, a, { op: 'boutique', item: 'Scooter' }));
  for (const [item, cost] of Object.entries(stock)) {
    const before = p.coins;
    doIt(a, 'boutique', { item, cost: -100 });
    assert.equal(p.coins, before - cost);
    assert.throws(() => doIt(a, 'boutique', { item }));
  }
  doIt(a, 'boutique', { look: 6 });
  assert.equal(p.look, 6);
  s.people[b].coins = 1;
  assert.throws(() => doIt(b, 'boutique', { item: 'Studio' }));
});
test('private and group messages stay inside friendships and membership', () => {
  const { s, a, b, c, doIt } = setup();
  doIt(a, 'friend', { to: b });
  doIt(b, 'friend', { to: a });
  doIt(a, 'message', { to: b, body: 'private' });
  doIt(a, 'group', { title: 'Walkers' });
  const group = s.groups[0].id;
  doIt(a, 'inviteGroup', { group, to: b });
  doIt(b, 'joinGroup', { group });
  doIt(b, 'message', { body: 'members', group });
  assert(view(s, b).messages.some((x) => x.body === 'private'));
  assert(view(s, a).messages.some((x) => x.body === 'members'));
  assert.equal(view(s, c).messages.length, 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { empty, act } from '../server/town.mjs';
import { journey, trainAt, links, slot, dwell, run } from '../src/town/rail.mjs';
import districts from '../src/town/island.json' with { type: 'json' };
const now = slot * 80000000 + 11000;
const register = (s) => act(s, null, { op: 'register', name: 'Metro', age: 'adult', gender: 'private', look: 1 }, now);
const ride = { op: 'metro', from: 'central', to: 'palm' };
test('all 17 stations connect by continuous timed links with full transfers', () => {
  const stops = districts.map((d) => d.id).filter((id) => id !== 'secret');
  for (const from of stops)
    for (const to of stops) {
      if (from === to) continue;
      const path = journey(from, to, now);
      assert.equal(path[0].from, from);
      assert.equal(path.at(-1).to, to);
      let earliest = now + 1700,
        at = from;
      for (const leg of path) {
        const l = links.find((t) => t.id === leg.id);
        assert.equal(leg.from, at);
        assert.ok(leg.depart >= earliest);
        const start = trainAt(l, leg.depart),
          end = trainAt(l, leg.end);
        assert.equal(start.fraction, l.a === at ? 0 : 1);
        assert.equal(end.fraction, 1 - start.fraction);
        assert.equal(start.door, 0);
        assert.equal(trainAt(l, leg.depart - 2000).door, 1);
        assert.ok(Math.abs(trainAt(l, leg.depart + run / 2).fraction - 0.5) < 1e-6);
        earliest = leg.end + 1500;
        at = leg.to;
      }
    }
  assert.deepEqual(journey('central', 'secret', now), []);
});
test('one fare covers transfers, four simultaneous riders get separate seats and a full train refuses payment', () => {
  const s = empty();
  for (let i = 1; i <= 5; i++) {
    const id = register(s),
      ticket = { ...ride, to: 'electro' };
    if (i === 5) {
      assert.throws(() => act(s, id, ticket, now), /full/);
      assert.equal(s.people[id].coins, 5000);
      continue;
    }
    act(s, id, ticket, now);
    assert.equal(s.people[id].metro.seat, i);
    assert.equal(s.people[id].coins, 4992);
    assert.ok(s.people[id].metro.legs.length > 1);
  }
});
test('driver has exclusive cab, cannot skip signals, collect early or duplicate pay', () => {
  const s = empty(),
    id = register(s),
    other = register(s);
  act(s, id, { ...ride, driver: true }, now);
  assert.throws(() => act(s, other, { ...ride, driver: true }, now), /assigned/);
  const { depart, end } = s.people[id].metro.legs[0];
  const press = (stage, time) => act(s, id, { op: 'cab', stage, depart }, time);
  assert.throws(() => press(0, depart - dwell - 1));
  assert.throws(() => press(1, depart));
  press(0, depart - 2000);
  assert.throws(() => press(1, depart + 2000));
  press(1, end - 5000);
  assert.throws(() => press(2, end - 1));
  press(2, end);
  assert.throws(() => press(2, end + 1));
  assert.equal(s.people[id].coins, 5035);
});
test('travel never opens a door between platforms or jumps at a turnaround', () => {
  for (const link of links)
    for (const offset of [0, slot]) {
      const start = slot * 80000000 + offset;
      const direction = trainAt(link, start).reverse ? -1 : 1;
      let previous = trainAt(link, start).fraction;
      for (let t = 0; t <= slot; t += 100) {
        const { door, fraction } = trainAt(link, start + t);
        assert.ok(fraction >= 0 && fraction <= 1);
        assert.ok((fraction - previous) * direction >= 0);
        assert.ok(Math.abs(fraction - previous) < 0.01);
        if (door > 0) assert.ok(fraction === 0 || fraction === 1);
        previous = fraction;
      }
    }
});
test('no fare or assignment for an invalid route, ferry stop or multi-leg cab', () => {
  const s = empty(),
    id = register(s);
  for (const to of ['secret', 'central', 'invalid', null]) assert.throws(() => act(s, id, { ...ride, to }, now));
  assert.throws(() => act(s, id, { ...ride, to: 'turbo', driver: true }, now));
  assert.equal(s.people[id].coins, 5000);
  assert.equal(s.people[id].metro, undefined);
});

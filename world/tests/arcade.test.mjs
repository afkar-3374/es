import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bowl, pins, shot } from '../src/town/arcade.ts';
import catalog from '../src/town/catalog.json' with { type: 'json' };
test('Bowling keeps the standing pins for a spare', () => {
  const rack = pins.map((_, i) => i);
  assert.equal(rack.length, 10);
  assert.deepEqual(bowl(0, rack), []);
  const left = bowl(-34, rack);
  assert.ok(left.length > 0 && left.length < 10);
  assert.ok(bowl(34, left).length < left.length);
  assert.deepEqual(bowl(0, []), []);
});
test('Billiards requires contact and the highlighted pocket on all three shots', () => {
  for (const [i, angle] of [-102, 102, 0].entries()) {
    assert.ok(shot(i, angle).sunk);
    assert.ok(!shot(i, angle ? 0 : 102).hit);
    for (let aim = -102; aim <= 102; aim += 2) {
      const result = shot(i, aim);
      assert.ok([result.cx, result.cy, result.ex, result.ey].every(Number.isFinite));
      if (result.sunk) assert.ok(result.hit);
    }
  }
});
test('Only scored arcade games are accepted as score categories', () => {
  for (const kind of ['Bowling', 'Billiards', 'Camping', 'Climbing']) assert.ok(catalog.games.includes(kind));
  for (const kind of ['Swimming', 'Gardening', 'Cinema']) assert.ok(!catalog.games.includes(kind));
  assert.equal(catalog.week.length, 7);
});

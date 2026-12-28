import test from 'node:test';
import assert from 'node:assert/strict';
import { approaching, reactionAt } from '../src/world/pedestrian.ts';

test('crossing resident braces for forward and reversing vehicles in their path', () => {
  assert.ok(approaching(5, 0, 0, 10));
  assert.ok(approaching(0, 4, Math.PI / 2, -8));
  assert.ok(!approaching(-5, 0, 0, 10));
  assert.ok(!approaching(5, 3, 0, 10));
  assert.ok(!approaching(2, 0, 0, 1));
});

test('stagger and tumble have different arcs and end standing without sliding back', () => {
  assert.ok(reactionAt(4, 0.4).roll < 0.3);
  assert.ok(reactionAt(12, 0.4).height > 1.3);
  assert.ok(reactionAt(12, 1).roll > 1.4);
  for (const speed of [3, 6, 9, 12, 40]) {
    let distance = 0;
    for (let i = 0; i <= 400; i++) {
      const pose = reactionAt(speed, i / 100);
      assert.ok(pose.height > 0.24 && pose.height < 2);
      assert.ok(pose.distance >= distance && pose.distance <= 3.7);
      distance = pose.distance;
    }
    const end = reactionAt(speed, 4);
    assert.ok(end.recovered && !end.roll && !end.brace && !end.tuck);
    assert.ok(Math.abs(end.height - 0.9) < 0.001);
  }
});

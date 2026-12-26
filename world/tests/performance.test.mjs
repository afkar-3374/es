import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { nearby } from '../src/town/nearby.ts';
import { frameBudget } from '../src/world/frameBudget.ts';

test('Auto ignores isolated stalls, steps down under pressure and recovers slowly', () => {
  const budget = frameBudget();
  function simulate(fps, seconds) {
    let result;
    for (let i = 0; i < fps * seconds; i++) result = budget(1 / fps, true);
    return result;
  }
  budget(1, true);
  assert.equal(simulate(60, 3), 0);
  assert.equal(simulate(20, 4), 1);
  assert.equal(simulate(20, 4), 2);
  assert.equal(simulate(60, 5), 2);
  assert.equal(simulate(60, 21), 0);
  assert.equal(simulate(20, 4), 1);
  assert.equal(budget(0.03, false), 0);
});
for (const indexed of [true, false]) {
  test('Near geometry retains crossing triangles and handles travel, indexed=' + indexed, () => {
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new Float32BufferAttribute(
        [0, 0, 0, 1, 0, 0, 1, 0, 1, 1700, 0, 0, 1701, 0, 0, 1701, 0, 1, -50, 0, 0, 1800, 0, 0, 1800, 0, 2],
        3,
      ),
    );
    if (indexed) g.setIndex([2, 1, 0, 5, 4, 3, 8, 7, 6]);
    const update = nearby(g, 420);
    update(0, 0);
    const ids = () => Array.from(g.index.array.slice(0, g.drawRange.count));
    assert.deepEqual(ids(), indexed ? [2, 1, 0, 8, 7, 6] : [0, 1, 2, 6, 7, 8]);
    const v = g.index.version;
    update(43, 0);
    assert.equal(v, g.index.version);
    update(1700, 0);
    assert.deepEqual(ids(), indexed ? [5, 4, 3, 8, 7, 6] : [3, 4, 5, 6, 7, 8]);
    update(0, 4000);
    assert.deepEqual(ids(), []);
    update(0, 0);
    assert.equal(ids().length, 6);
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { summitRoad, peak, ground, terrain, floodDepth, limit } from '../src/town/island.ts';
import { empty, act, view } from '../server/town.mjs';
import { Toys } from '../src/town/Toys.ts';
test('Ember Peak has a dry two-way ascent from free arrival to the rim', () => {
  let prev = peak;
  for (let i = 0; i <= 640; i++) {
    const p = summitRoad(i / 640);
    const y = ground(p.x, p.z);
    assert.ok(Math.abs(y - p.y) < 1e-6);
    if (i > 0) assert.ok(Math.abs(y - prev.y) / Math.hypot(p.x - prev.x, p.z - prev.z) < 0.12);
    for (const edge of [-5, 5]) {
      const q = summitRoad(i / 640, edge);
      assert.ok(Math.max(Math.abs(q.x), Math.abs(q.z)) < limit);
      assert.ok(terrain(q.x, q.z) >= 0);
      assert.ok(Math.abs(ground(q.x, q.z) - y) < 0.001);
    }
    prev = p;
  }
  assert.equal(prev.y, 46);
});
test('flooding stays inside the low section and clears as rain stops', () => {
  assert.ok(floodDepth(-320, 0, 1, 1) > 0.17);
  for (const args of [
    [-320, 0, 0, 1],
    [-320, 0, 1, 0.5],
    [-366, 0, 1, 1],
    [-320, 6, 1, 1],
    [0, 0, 1, 1],
  ])
    assert.equal(floodDepth(...args), 0);
});
test('new outfit bits survive a profile save and shared view, old looks still work', () => {
  const s = empty(),
    register = (name) => act(s, '', { op: 'register', look: 32767, name, gender: 'private', age: 'adult' });
  const a = register('Ravi'),
    b = register('Reena');
  const look = () => view(s, b).people.find((p) => p.id === a).look;
  assert.equal(look(), 32767);
  const wear = (n) => act(s, a, { op: 'profile', name: 'Ravi', job: 'Student', look: n, tint: '#229988' });
  wear(1048575);
  assert.equal(look(), 1048575);
  for (const n of [1048576, -1, 1.5]) assert.throws(() => wear(n));
});
test('static scenery packs RGB and normals while preserving exact coordinates and emission', () => {
  const t = new Toys();
  t.box('#ffcb78', 1, 1, 1, 1, 1, 1);
  const a = t.bake({ '#ffcb78': 1.25 }),
    b = t.packed({ '#ffcb78': 1.25 });
  for (const key of ['position', 'lamp']) assert.deepEqual(a.attributes[key].array, b.attributes[key].array);
  for (const key of ['normal', 'color']) {
    const x = a.attributes[key],
      y = b.attributes[key];
    assert.equal(y.array.byteLength * 4, x.array.byteLength);
    for (let i = 0; i < x.count; i++)
      for (let j = 0; j < 3; j++) assert.ok(Math.abs(x.getComponent(i, j) - y.getComponent(i, j)) < 0.005);
  }
});

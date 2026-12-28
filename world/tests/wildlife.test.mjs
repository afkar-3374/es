import test from 'node:test';
import assert from 'node:assert/strict';
import {
  animals,
  habitats,
  activeAt,
  aquatic,
  domestic,
  createMotion,
  advance,
  groupAt,
  visitors,
  isBird,
  nearbyHabitat,
  species,
} from '../src/town/wildlifeData.ts';
import { ground, terrain } from '../src/town/island.ts';
test('each wildlife stop has a dry landing and the field guide covers all species', () => {
  assert.deepEqual(new Set(animals.map((a) => a.kind)), new Set(Object.keys(species)));
  for (const h of habitats) {
    assert.ok(ground(h.x, h.z) >= 0);
    assert.equal(nearbyHabitat(h.x, h.z, 34), h);
  }
  assert.equal(nearbyHabitat(750, -500, 104), undefined);
});
const clear = (k, x, z) => (aquatic(k) ? terrain(x, z) < -0.8 : isBird(k) || terrain(x, z) >= 0);
const away = { x: 1990, z: -1960 };
test('guide stops change residents and trajectories stay on the correct terrain', () => {
  for (const h of habitats) {
    const kinds = new Set();
    for (let seed = 1; seed <= 14; seed++) {
      const group = visitors(h.id, seed);
      kinds.add(group.map((a) => a.kind).join(','));
      const motions = group.map((a) => createMotion(a, seed));
      for (let tick = 0; tick < 380; tick++) {
        for (const [i, a] of group.entries()) {
          const m = motions[i],
            x = m.x,
            z = m.z;
          advance(m, a, 0.1, activeAt(a.kind, false), away, motions, clear);
          assert.ok(Math.hypot(m.x - a.x, m.z - a.z) <= a.r + 0.001);
          assert.ok(Math.hypot(m.x - x, m.z - z) < 1.5);
          assert.ok(clear(a.kind, m.x, m.z));
          assert.ok(Number.isFinite(m.yaw + m.speed));
        }
      }
    }
    assert.ok(kinds.size >= 3, h.title);
  }
});
test('animals stop, browse, turn and choose fresh paths without repeating the same ellipse', () => {
  const a = { ...animals.find((a) => a.kind === 'goat'), r: 20 };
  const m = createMotion(a, 123),
    states = new Set(),
    positions = new Set();
  for (let i = 0; i < 1600; i++) {
    advance(m, a, 0.08, true, away, [], clear);
    states.add(m.activity);
    positions.add([Math.round(m.x), Math.round(m.z)].join(','));
  }
  assert.ok(states.has('foraging') && states.has('exploring') && states.has('listening'));
  assert.ok(positions.size > 25);
});
test('deer flee and react to approaching traffic sooner, treats affect one animal', () => {
  const a = { ...animals.find((a) => a.kind === 'deer'), r: 15 };
  const m = createMotion(a),
    pedestrian = { x: a.x + 8, z: a.z };
  advance(m, a, 0.1, true, pedestrian, [], clear);
  assert.notEqual(m.activity, 'escaping');
  for (let i = 0; i < 10; i++) advance(m, a, 0.1, true, pedestrian, [], clear, false, true);
  assert.equal(m.activity, 'escaping');
  assert.ok(m.x < a.x);
  const cow = animals.find((a) => a.kind === 'cow');
  const first = createMotion(cow),
    second = createMotion(cow, 2);
  advance(first, cow, 0.1, true, away, [second], clear, true);
  advance(second, cow, 0.1, true, away, [first], clear);
  assert.equal(first.activity, 'feeding');
  assert.notEqual(second.activity, 'feeding');
});
test('roaming species turn up in multiple cells, with stable groups per visit and different later arrivals', () => {
  const places = new Map();
  for (let i = -52; i < 52; i += 2)
    for (let j = -51; j < 51; j += 2) {
      const args = [i, j, 8, false, terrain, clear, () => false];
      const group = groupAt(...args);
      assert.deepEqual(group, groupAt(...args));
      for (const a of group) {
        if (!places.has(a.kind)) places.set(a.kind, new Set());
        places.get(a.kind).add(i + ',' + j);
        assert.ok(clear(a.kind, a.x, a.z));
      }
    }
  for (const k of Object.keys(species).filter((k) => k !== 'dog')) assert.ok(places.get(k)?.size > 3, k);
  assert.notDeepEqual(
    groupAt(1, 2, 4, false, terrain, clear, () => false),
    groupAt(1, 2, 5, false, terrain, clear, () => false),
  );
});
test('sleeping animals settle without snapping to spawn and owls wake at night', () => {
  const a = animals.find((a) => a.kind === 'hen'),
    m = createMotion(a);
  m.x += 0.3;
  advance(m, a, 0.1, false, away, [], clear);
  assert.equal(m.activity, 'resting');
  assert.equal(m.x, a.x + 0.3);
  assert.ok(activeAt('owl', true) && !activeAt('owl', false));
  assert.deepEqual(Object.keys(species).filter(domestic).sort(), ['buffalo','cat','cow','dog','duck','goat','hen','horse','pig','sheep']);
});

test('fast habitats stay within the draw budget and retain guide activities', () => {
  for (const h of habitats) {
    const rosters = new Set();
    for (let seed = 1; seed <= 256; seed++) {
      const group = visitors(h.id, seed, true);
      assert.ok(group.length <= (h.id === 'sea' ? 13 : 9), h.id);
      const kinds = group.map(a => a.kind);
      const required = { farm: ['cow', 'goat'], wood: ['owl', 'elephant'], sea: ['dolphin'], garden: ['cat'] };
      for (const kind of required[h.id] ?? []) assert.ok(kinds.includes(kind), kind);
      rosters.add(kinds.join(','));
    }
    assert.ok(rosters.size >= 3, h.id);
  }
});

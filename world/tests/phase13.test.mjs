import test from 'node:test';
import assert from 'node:assert/strict';
import { newCare, tend, prey, season } from '../src/town/ranger.ts';
import { animals, createMotion, advance, species } from '../src/town/wildlifeData.ts';
test('predators choose reachable healthy prey, respecting safety and habitat', () => {
  assert.equal(Object.keys(species).length, 36);
  const m = (kind, x) => createMotion({ ...animals.find((a) => a.kind === kind), x, z: 0 });
  const hunter = m('wolf', 0),
    kid = m('goat', 1),
    doe = m('deer', 3),
    fish = m('fish', 0.1);
  assert.equal(prey(hunter, [doe, kid, fish]), kid);
  kid.safe = 3;
  assert.equal(prey(hunter, [kid, doe]), doe);
  doe.hurt = true;
  assert.equal(prey(hunter, [kid, doe]), undefined);
  assert.equal(prey(m('shark', 0), [fish, kid]), fish);
});
test('training uses food and grooming, breeding and harvest share a cooldown', () => {
  const c = newCare();
  c.pet = 'dog';
  c.herd = 2;
  tend(c, 'train', 0);
  assert.equal(c.training, 0);
  for (const t of ['feed', 'feed', 'groom', 'train', 'breed', 'breed', 'collect']) tend(c, t, 1);
  assert.deepEqual([c.food, c.training, c.young, c.produce], [3, 1, 1, 0]);
  tend(c, 'collect', 15001);
  assert.equal(c.produce, 3);
});
test('rescue waits for arrival and treatment, release cannot be replayed', () => {
  const c = newCare();
  c.patient = 'rabbit';
  c.arrival = 100;
  tend(c, 'treat', 99);
  tend(c, 'release', 110);
  assert.equal(c.saved, 0);
  tend(c, 'treat', 111);
  tend(c, 'release', 112);
  tend(c, 'release', 113);
  assert.equal(c.saved, 1);
  assert.equal(c.patient, '');
});
test('movement follows migration and keeps territory limits', () => {
  assert.notEqual(season(2), season(7));
  const a = animals.find((a) => a.kind === 'elephant'),
    m = createMotion(a);
  m.order = { activity: 'migrating', x: a.x + 40, z: a.z, speed: 1.4 };
  for (let i = 0; i < 200; i++) advance(m, a, 0.1, true, { x: 0, z: 0 }, [], () => true);
  assert.ok(m.x > a.x && Math.hypot(m.x - a.x, m.z - a.z) <= a.r);
});

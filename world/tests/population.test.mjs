import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calendar,
  places,
  residents,
  crowd,
  routine,
  remember,
  relation,
  response,
  unfamiliar,
} from '../src/town/population.ts';
import { trip } from '../src/town/travelToWork.ts';

const at = (time, date = '2026-12-28') => calendar(Date.parse(date + 'T12:00:00+05:30'), time);
test('16.1 Each citizen has one household and reciprocal social links', () => {
  assert.equal(residents.length, 220);
  assert.equal(new Set(residents.map((r) => r.name)).size, residents.length);
  for (const r of residents) {
    assert.equal(residents[r.family].family, r.id);
    assert.equal(residents[r.family].house, r.house);
    assert.equal(residents[r.friend].friend, r.id);
    assert.notEqual(r.family, r.friend);
    assert.ok(r.job && r.trait && r.work);
  }
});
test('16.2 Weekday routines include school, work, food and sleep', () => {
  const [student, teacher] = residents.slice(3, 5);
  assert.equal(routine(student, at('10:30')).activity, 'At school');
  assert.equal(routine(teacher, at('10:30')).place, teacher.work);
  assert.equal(routine(teacher, at('12:30')).activity, 'Lunch');
  assert.equal(routine(teacher, at('23:30')).activity, 'Sleeping');
  assert.equal(routine(teacher, at('18:00')).activity, 'Shopping');
});
test('16.3 Both commuter legs use valid routes and finite positions', () => {
  const modes = new Set();
  for (const r of residents.filter((r) => r.mode !== 'Walk')) {
    modes.add(r.mode);
    for (const m of [450 + (r.id % 5) * 6, 1010 + (r.id % 4) * 10]) {
      const c = { ...at('12:00'), minutes: m + 17 };
      const j = trip(r, c);
      assert.ok(j && j.end > j.depart, r.name);
      const a = j.position(j.depart),
        b = j.position(j.end);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 50, r.name);
      for (const p of [a, b, j.position((j.depart + j.end) / 2)])
        assert.ok(Number.isFinite(p.x + p.y + p.z + p.yaw));
      assert.equal(trip(r, { ...c, weekend: true }), undefined);
    }
  }
  assert.equal(modes.size, 3);
});
test('16.4–5 Memory keeps social context, scores one greeting per day and reacts to threats', () => {
  let m = remember(unfamiliar(), 5, 'Family');
  assert.match(response(residents[0], m, 'Guiding', 'Hello'), /family/);
  assert.equal(remember(m, 5, 'Hello').bond, 1);
  m = remember(remember(m, 6, 'Plans'), 7, 'Friends');
  assert.equal(relation(m), 'Friend');
  const wary = remember(unfamiliar(), 5, 'Scared');
  assert.equal(relation(wary), 'Wary');
  assert.equal(remember(wary, 5, 'Apology').bond, -1);
});
test('16.6–7 Crowd follows IST, weekends, food, performances, festivals and quality limits', () => {
  const sample = (c) => crowd('central', c, true);
  assert.ok(sample(at('08:00')).length > sample(at('10:00')).length);
  assert.ok(sample(at('12:00', '2027-01-02')).length > sample(at('12:00')).length);
  assert.ok(sample(at('19:00')).some((r) => r.job === 'Dancer'));
  assert.ok(sample(at('19:00')).some((r) => r.job === 'Tea vendor'));
  const midnight = at('00:01', '2027-01-01');
  assert.ok(midnight.festival);
  assert.ok(sample(midnight).every((r) => routine(r, midnight).activity === 'Celebrating'));
  assert.equal(crowd('forest', at('02:00'), true).length, 0);
  for (const c of [at('08:00'), at('12:00'), at('17:15'), midnight]) {
    const ids = places.flatMap((p) => {
      const group = crowd(p.id, c, true);
      assert.ok(group.length <= 6);
      return group.map((r) => r.id);
    });
    assert.equal(ids.length, new Set(ids).size);
  }
});

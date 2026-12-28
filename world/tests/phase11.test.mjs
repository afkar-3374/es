import test from 'node:test';
import assert from 'node:assert/strict';
import { stations, connections, site } from '../src/town/rail.mjs';
import { services, regional, departure, plan, localBoard } from '../src/town/timetable.ts';
const now = 1800000050000;
test('all 22 gates have local and regional service with a return trip', () => {
  for (const d of stations) {
    assert.ok(regional(d.id).length, d.id);
    const local = localBoard(d.id, now);
    assert.equal(local.length, connections(d.id).length);
    for (const row of local) {
      assert.ok(site(row.to));
      assert.ok(row.depart >= now + 1300 && row.arrive < row.depart && row.depart < row.end);
    }
  }
  assert.equal(new Set(services.map((s) => s.code)).size, services.length);
  for (const s of services) assert.ok(regional(s.to).some((r) => r.to === s.from && r.mode === s.mode));
});
test('all six service types have finite continuous routes and both endpoints', () => {
  assert.equal(new Set(services.map((s) => s.mode)).size, 6);
  for (const s of services) {
    const sample = plan(s);
    let p = sample(0);
    for (let i = 1; i <= 500; i++) {
      const q = sample(i / 500);
      assert.ok(Object.values(q).every(Number.isFinite), s.code);
      assert.ok(q.distance >= p.distance);
      assert.ok(Math.hypot(q.x - p.x, q.z - p.z) < 30, s.code);
      p = q;
    }
    assert.ok(p.length > 100);
    assert.ok(Math.abs(p.distance - p.length) < 0.01);
  }
});
test('failed bus runs get a later replacement and the board holds departures through delays', () => {
  for (const s of services) {
    const at = s.period * 6000 + s.offset;
    const r = departure(s, at - 2000);
    assert.equal(r.relief, s.mode.endsWith('bus'));
    assert.ok(r.delay > 0);
    assert.equal(departure(s, at + 2000).depart, r.depart);
    assert.ok(departure(s, r.depart).depart > r.depart);
    assert.equal(r.end - r.depart, s.duration);
  }
});

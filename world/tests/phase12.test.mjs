import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, profile, checkpoint, advanceMotor, impact, contact, nearest } from '../src/world/roadClub.ts';
test('damage, cover and restraints scale with impact speed', () => {
  const m = fresh();
  m.insured = true;
  assert.equal(impact(m, 1, true).loss, 0);
  const hit = impact(m, 16, true);
  assert.ok(hit.roll && hit.bag && m.flat && m.claim > 0);
  assert.ok(hit.delay < impact(fresh(), 16, false).delay);
  impact(m, 60, true);
  assert.equal(m.damage, 100);
});
test('fuel and heat are time based, wet cornering and braking increase slip', () => {
  const m = fresh(),
    a = advanceMotor(m, 1, 15, 0, 1, false);
  assert.ok(advanceMotor(m, 1, 15, 1, 1, true) > a);
  assert.ok(m.fuel < 100 && m.heat > 0);
  advanceMotor(m, 2, 0, 0, 0, false);
  assert.equal(m.heat, 0);
});
test('exam and fine cannot award a licence on the same tick', () => {
  const p = profile();
  p.exam = 149;
  checkpoint(p, 2, true);
  assert.equal(p.exam, -1);
  assert.equal(p.licence, false);
  p.exam = 0;
  checkpoint(p, 150, false);
  assert.equal(p.licence, true);
  checkpoint(p, 200, false);
  assert.equal(p.points, 190);
});
test('contact respects heading, escape, side clearance and bridge height', () => {
  const p = { x: 0, y: 0, z: 0 };
  const hit = (x, z, y = 0, s = 1) => contact(p, { x, y, z }, Math.PI / 2, 3, 1, s);
  assert.ok(hit(0, -2) && !hit(0, -2, 0, -1) && !hit(0, -2, 6) && !hit(2, -2));
  assert.equal(nearest(168, 0).name, 'Central');
});

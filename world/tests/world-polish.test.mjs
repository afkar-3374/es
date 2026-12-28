import test from 'node:test';
import assert from 'node:assert/strict';
import { inReach } from '../src/net/reach.ts';
import { advance, createMotion } from '../src/town/wildlifeData.ts';
import { boardingStatus, tracks, trainAt, slot, dwell } from '../src/town/rail.mjs';

test('sparring respects facing, floor and reach', () => {
  const p = { x: 1, y: 0, z: 0 };
  assert.ok(inReach(p, 0, { ...p, z: -1 }));
  assert.ok(!inReach(p, 0, { ...p, z: 1 }));
  assert.ok(inReach(p, Math.PI, { ...p, z: 1 }));
  assert.ok(!inReach(p, 0, { ...p, z: -3 }));
  assert.ok(!inReach(p, 0, { ...p, y: 12, z: -1 }));
});

test('all platform indicators allow exits before boarding and show both terminal trains', () => {
  for (const track of tracks)
    for (const time of [0, slot]) {
      const { reverse } = trainAt(track, time);
      const near = reverse ? track.b : track.a,
        far = reverse ? track.a : track.b;
      assert.equal(boardingStatus(track, near, time + 1500).phase, 'Let riders exit');
      assert.equal(boardingStatus(track, near, time + 4200).ready, true);
      assert.equal(boardingStatus(track, near, time + dwell - 1200).ready, false);
      assert.equal(boardingStatus(track, near, time + dwell + 1000).phase, 'Arriving');
      assert.equal(boardingStatus(track, near, time + dwell + 1000).remaining, slot - 1000);
      assert.equal(boardingStatus(track, far, time + 4200).ready, true);
      assert.equal(boardingStatus(track, far, time + slot - 1000).seconds, 5);
    }
});

test('a grounded pigeon walks before taking flight and the flock alarm dissipates', () => {
  const a = { kind: 'pigeon', x: 0, z: 0, r: 24, seed: 5, scale: 1 };
  const m = createMotion(a),
    n = createMotion({ ...a, x: 4, seed: 7 });
  Object.assign(m, { remaining: 4, goalZ: 6, yaw: 0, zoom: 0.15 });
  const far = { x: 50, z: 50 };
  const step = (bird, player) => advance(bird, a, 0.05, true, player, [m, n], () => true);
  for (let i = 0; i < 12; i++) step(m, far);
  assert.ok(m.z > 0 && m.flight === 0);
  step(m, { x: 0, z: 0 });
  step(n, far);
  assert.equal(m.activity, 'escaping');
  assert.ok(n.alarm > 0 && n.flight > 0);
  for (let i = 0; i < 60; i++) {
    step(m, far);
    step(n, far);
  }
  assert.equal(m.alarm + n.alarm, 0);
});

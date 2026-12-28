import test from 'node:test';
import assert from 'node:assert/strict';
import { audit, legStretch, spatial, streamRadius, suspension } from '../src/world/graphics.ts';

test('body roll follows steering, brakes dip the nose and springs settle after a hitch', () => {
  const tick = suspension();
  for (let i = 0; i < 60; i++) tick(1 / 60, 12, 0, true);
  const turn = tick(0.025, 11, 1, true);
  assert(turn.roll > 0 && turn.pitch < 0);
  tick(2, 0, -1, true);
  let end;
  for (let i = 0; i < 90; i++) end = tick(1 / 60, 0, 0, false);
  assert(Math.abs(end.roll) + Math.abs(end.pitch) < 0.001);
});
test('feet maintain contact during swing and clamp at ledges', () => {
  assert.equal(legStretch(1, 0, 0, 0), 1);
  assert(legStretch(1, 0.1, 0, 0) < 1);
  assert(legStretch(0.8, -0.06, 0.31, 0.04) > 1);
  assert.equal(legStretch(0.3, 5, 0, 0), 0.74);
  assert.equal(legStretch(0.3, -5, 0, 0), 1.26);
});
test('turning reverses stereo position and sound fades to silence at the boundary', () => {
  assert.equal(spatial(7, 0, 0, 10).pan, 1);
  assert.equal(spatial(7, 0, Math.PI, 10).pan, -1);
  assert.equal(spatial(7, 0, 0, 5).level, 0);
  assert.deepEqual(spatial(0, 0, 0, 10), { pan: 0, level: 1 });
});
test('pressure shrinks streaming first on touch, then on desktop', () => {
  assert.deepEqual(
    [0, 1, 2].map((p) => streamRadius(p, true)),
    [2, 1, 1],
  );
  assert.deepEqual(
    [0, 1, 2].map((p) => streamRadius(p, false)),
    [2, 2, 1],
  );
});
test('placement checks cross cell boundaries and separate decks', () => {
  const item = (name, x, y) => ({ name, x, y, z: -3, r: 0.36 });
  const report = audit(
    [
      item('tree', -0.28, 0),
      item('gate', 0.29, 0),
      item('bus', 0.29, 6),
      item('resident', 8, 0.84),
      item('café', 13, -0.94),
    ],
    (_x, _z, y) => (y > 5 ? 6 : 0),
  );
  assert.deepEqual(report, ['gate overlaps tree', 'resident floating 0.84m', 'café buried -0.94m']);
});

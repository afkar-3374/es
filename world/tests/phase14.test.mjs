import test from 'node:test';
import assert from 'node:assert/strict';
import { freshHealth, advanceHealth, hurt, aid, recover, crashPose, mobility } from '../src/world/health.ts';
function tick(h, seconds, water = false, temp = 28, safe = false) {
  for (let t = 0; t < seconds * 4; t++) advanceHealth(h, 0.25, water, temp, safe);
}
test('running tires the player, resting restores movement, needs decay with play time', () => {
  const h = freshHealth();
  h.casual = false;
  h.running = true;
  tick(h, 20);
  assert.equal(h.winded, true);
  assert.ok(mobility(h) < 1 && h.food < 100 && h.water < 100 && h.sleep < 100);
  h.running = false;
  h.rest = 6;
  assert.equal(mobility(h), 0);
  tick(h, 6);
  assert.equal(h.sleep, 100);
  assert.equal(mobility(h), 1);
});
test('only submersion drains oxygen, surfacing recovers it, shelter reverses heat and cold', () => {
  const h = freshHealth();
  h.casual = false;
  tick(h, 21, true);
  assert.equal(h.air, 0);
  assert.equal(h.cause, 'Drowning');
  tick(h, 4);
  assert.equal(h.air, 100);
  for (const temp of [4, 38]) {
    tick(h, 102, false, temp);
    assert.equal(h.cause, temp === 4 ? 'Cold' : 'Heat');
    tick(h, 17, false, temp, true);
    assert.equal(h.exposure, 0);
  }
});
test('casual injuries are lighter, aid has a cooldown and another player can revive', () => {
  const h = freshHealth();
  hurt(h, 20, 'Crash');
  assert.equal(h.hp, 91);
  assert.ok(mobility(h) < 1);
  assert.ok(aid(h));
  h.casual = false;
  hurt(h, 20, 'Fall');
  assert.equal(h.hp, 80);
  assert.ok(!aid(h));
  hurt(h, 99, 'Crash');
  tick(h, 3);
  assert.equal(mobility(h), 0);
  assert.equal(h.down, 3);
  h.sos = 'requested';
  assert.ok(aid(h, true));
  assert.equal(h.sos, '');
  assert.equal(h.hp, 50);
  recover(h);
  assert.equal(h.hp, 100);
  assert.equal(h.casual, false);
});
test('impact animation varies with direction and speed, rolls clear of the ground and settles', () => {
  const pose = (t, v = 16, side = 1, back = false) => crashPose(t, v, side, back, 0.75, 0.86);
  assert.equal(pose(0).lift, 0);
  assert.ok(pose(0.75).lift >= 1.5);
  assert.equal(pose(0.75).roll, Math.PI);
  assert.ok(Math.abs(pose(0.25, 7).roll) < 0.35);
  assert.equal(pose(0.1).pitch, -pose(0.1, 16, 1, true).pitch);
  assert.equal(pose(0.1).roll, -pose(0.1, 16, -1).roll);
  assert.ok(pose(2).lift < 1e-8);
  assert.equal(Math.abs(pose(2).recoil), 0);
});

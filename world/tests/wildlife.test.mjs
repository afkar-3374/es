import test from 'node:test';
import assert from 'node:assert/strict';
import {
  animals,
  habitats,
  activeAt,
  aquatic,
  domestic,
  path,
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
test('wildlife paths stay inside habitats, on land or in swimmable water', () => {
  for (const a of animals)
    for (const night of [false, true]) {
      for (let n = 0; n < 300; n++) {
        const p = path(a, 1800000000 + n * 0.3, night);
        assert.ok(Number.isFinite(p.yaw + p.speed));
        assert.ok(Math.hypot(p.x - a.x, p.z - a.z) <= a.r + 0.001);
        const y = terrain(p.x, p.z);
        if (aquatic(a.kind) || a.kind === 'gull') assert.ok(y < -0.76, a.kind + ' ' + y);
        else assert.ok(y >= 0, a.kind + ' ' + y);
      }
    }
});
test('owls fly at night, resting animals stop, and wildlife is observation only', () => {
  for (const a of animals) {
    for (const night of [true, false]) {
      const p = path(a, 25, night),
        q = path(a, 27, night);
      if (activeAt(a.kind, night)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.001);
      else assert.deepEqual([p.x, p.z, p.speed], [a.x, a.z, 0]);
    }
  }
  assert.ok(activeAt('owl', true) && !activeAt('owl', false));
  assert.deepEqual(Object.keys(species).filter(domestic).sort(), ['cat', 'cow', 'dog', 'goat', 'hen']);
});

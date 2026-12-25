import test from 'node:test';
import assert from 'node:assert/strict';
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import shops from '../src/town/services.json' with { type: 'json' };
import { segments, roadPath, localRoad, dry } from '../src/town/island.ts';

const paths = [localRoad, ...segments.map(([a, b]) => roadPath(a, b))];
function clearance(x, z) {
  let result = Infinity;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      result = Math.min(result, Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
    }
  return result;
}

test('5.5 · shops, homes and entry paths stay off the carriageway', () => {
  for (const shop of shops) {
    assert.ok(clearance(shop.x, shop.z) > 16, shop.name);
    assert.ok(dry(shop.x, shop.z + 2), shop.name);
  }
  const stalls = Array.from({ length: 32 }, (_, slot) => ({
    x: -730 + (slot % 8) * 14,
    z: 113 + Math.floor(slot / 8) * 14,
  }));
  for (const { id, x, z } of plots) {
    assert.ok(clearance(x, z) > 16, 'building ' + id);
    assert.ok(clearance(x, z + 9) > 10, 'gate ' + id);
    assert.ok(
      [...shops, ...stalls].every((s) => Math.hypot(x - s.x, z - s.z) > 16),
      'store overlap ' + id,
    );
  }
});

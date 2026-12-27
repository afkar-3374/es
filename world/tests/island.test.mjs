import assert from 'node:assert/strict';
import test from 'node:test';
import { districts, ground, terrain, dry, lakes, bridge, segments, route, node, site, signalLamp, roundabouts, roundaboutRoadRadius, limit } from '../src/town/island.ts';
import lots from '../src/town/zityPlots.json' with { type: 'json' };

test('2.1/3.2 • 18 isolated arrivals and hundreds of level, distributed plots', () => {
  assert.equal(limit * 2, 4000);
  assert.equal(new Set(districts.map((d) => d.id)).size, 18);
  for (const d of districts) {
    for (const other of districts) if (other !== d) assert.ok(Math.hypot(other.x - d.x, other.z - d.z) > 475, d.name);
    for (let dx = -8; dx <= 8; dx++)
      for (let dz = -8; dz <= 8; dz++) {
        assert.ok(dry(d.x + dx, d.z + dz), d.name);
        assert.equal(ground(d.x + dx, d.z + dz), ground(d.x, d.z), d.name);
      }
  }
  assert.ok(lots.length >= 700);
  assert.deepEqual(lots.slice(0, 21).map((p) => p.id), Array.from({length: 21}, (_, i) => i + 1));
  assert.ok(new Set(lots.map((p) => p.place)).size >= 18);
  for (const place of new Set(lots.map((p) => p.place))) assert.ok(lots.some((p) => p.place === place), place);
  assert.ok(lots.filter((p) => !p.shop).length >= 700);
  for (const [i, p] of lots.entries()) {
    assert.equal(p.id, i + 1);
    assert.ok(Math.abs(ground(p.x, p.z + 10)) < 0.05, p.place + ' lot ' + p.number);
    assert.ok(dry(p.x, p.z), p.place + ' lot ' + p.number);
  }
});
test('2.1 • land links, offshore water and the Rainbow Bridge deck', () => {
  for (const [a, b] of segments) {
    const path = roadPath(a, b);
    for (let k = 0; k < path.length; k++)
      assert.ok(dry(path[k].x, path[k].z), a + ' to ' + b);
  }
  for (const s of districts) {
    assert.equal(route('central', s.id).length > 0, s.id !== 'secret');
  }
  for (const [x, z] of lakes) assert.ok(terrain(x, z) < -1);
  assert.ok(terrain(bridge.x, 1540) < -1);
  assert.ok(!dry(bridge.x + 15, 1540));
  for (let z = bridge.start; z <= bridge.end; z++) assert.equal(ground(bridge.x, z), 0);
  for (const d of ['secret', 'electro']) {
    const p = site(d);
    for (let a = 0; a < 360; a++) {
      const rad = (a * Math.PI) / 180;
      assert.ok(terrain(p.x + 198 * Math.sin(rad), p.z + 198 * Math.cos(rad)) < -1);
    }
  }
  const tower=site('electro');
  for(let i=0;i<=200;i++){
    const path=roadPath('bridge','electro'),p=path[Math.round(i*(path.length-1)/200)];
    assert.ok(Math.hypot(p.x-tower.x,p.z-(tower.z+40))>28,'road avoids Electro Island tower');
  }
  const stadium=site('sports');
  for(const [a,b] of segments.filter(([a,b])=>a==='sports'||b==='sports')){
    const path=roadPath(a,b);
    for(let i=0;i<=100;i++){
      const p=path[Math.round(i*(path.length-1)/100)];
      assert.ok(Math.hypot(p.x-stadium.x,p.z-stadium.z)>25,'road avoids Sports City stadium');
    }
  }
});

test('2.4 • every road link stays on land and routes in both directions', () => {
  assert.equal(segments.length, 25);
  for (const [a, b] of segments) {
    const p = node(a), q = node(b), path=roadPath(a,b);
    const spine = (['airport','neon','sports','turbo'].includes(a) && ['airport','neon','sports','turbo'].includes(b)) || (['hills','forest','falls','adventure','airport'].includes(a) && ['hills','forest','falls','adventure','airport'].includes(b));
    const bridge = (a === 'bridge' && b === 'electro') || (b === 'bridge' && a === 'electro');
    const bike = spine && !bridge && ['airport','neon','sports','turbo'].some((id) => a === id || b === id);
    assert.ok(route(a, b).length >= 2, `${a} → ${b}`);
    assert.ok(route(b, a).length >= 2, `${b} → ${a}`);
    for (let k = 0; k <= 200; k++) {
      const j=Math.round(k*(path.length-1)/200),r=path[j],before=path[Math.max(0,j-1)],after=path[Math.min(path.length-1,j+1)];
      const x = r.x, z = r.z;
      assert.ok(dry(x, z), `${a} → ${b}, ${k}`);
      const length=Math.hypot(after.x-before.x,after.z-before.z),nx=-(after.z-before.z)/length,nz=(after.x-before.x)/length;
      const offsets = [spine ? 10.4 : 6.65, ...(bike ? [9.3] : [])];
      for (const offset of offsets) for (const side of [-1, 1])
        assert.ok(dry(x + nx * offset * side, z + nz * offset * side), `${a} → ${b} roadside ${k}`);
    }
  }
});

test('2.4 • every multi-road junction shares one exact center and every approach reaches it', () => {
  const degree = new Map();
  for (const [a, b] of segments) {
    degree.set(a, (degree.get(a) ?? 0) + 1);
    degree.set(b, (degree.get(b) ?? 0) + 1);
  }
  const junctions = [...degree].filter(([, count]) => count >= 3).map(([id]) => id);
  assert.deepEqual(junctions.sort(), ['central', 'fair', 'forest', 'market', 'neon', 'northwest', 'sports', 'valley', 'west']);
  for (const id of junctions) {
    const center = node(id);
    const approaches = segments.filter(([a, b]) => a === id || b === id);
    assert.ok(approaches.length >= 3, id);
    for (const [a, b] of approaches) {
      const path = roadPath(a, b), endpoint = a === id ? path[0] : path.at(-1);
      const distance = Math.hypot(endpoint.x - center.x, endpoint.z - center.z);
      assert.ok(roundabouts.has(id) ? Math.abs(distance - roundaboutRoadRadius) < 0.001 : distance < 0.001, `${a} → ${b} meets ${id}`);
    }
  }
  const bay = site('fair');
  assert.ok(Math.hypot(node('fair').x - bay.x, node('fair').z - bay.z) >= 80, 'Wonder Bay road junction clears the attraction');
  for (const [a, b] of segments.filter(([a, b]) => a === 'fair' || b === 'fair')) {
    for (const p of roadPath(a, b)) assert.ok(Math.hypot(p.x - bay.x, p.z - bay.z) >= 70, `${a} → ${b} clears Wonder Bay`);
  }
});
test('2.4 • opposing signal phases never give crossing axes simultaneous green', () => {
  for (const axes of [2, 3, 4]) {
    const period = axes * 12;
    const phases = Array.from({ length: axes }, (_, i) => (period - i * 12) % period);
    for (let t = 0; t < period; t += 0.25)
      assert.ok(phases.filter((phase) => signalLamp(t, phase, period) === 0).length <= 1, `${axes} axes at ${t}s`);
    for (const phase of phases) assert.ok(Array.from({ length: period * 4 }, (_, i) => signalLamp(i / 4, phase, period)).includes(0));
  }
});

import { store } from '../server/store.mjs';
test('2.1 • starts, a paid fare, villa and key survive sign-in', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const account = {
    op: 'register',
    name: 'MapTester',
    user: 'maptester210',
    gender: 'female',
    age: 'adult',
    look: 1,
    password: 'only-for-tests-149',
  };
  const id = db.session(await db.auth(account));
  await db.action(id, { op: 'reserve', plot: 20 });
  await db.action(id, { op: 'claim', plot: 20, style: 'Modern villa', title: 'Cove' });
  await db.action(id, { op: 'ticket', service: 'SparkGo' });
  for (const { id: origin } of districts) {
    await db.action(id, { op: 'start', origin });
    assert.equal(db.read(id).me.start, origin);
  }
  const returning = db.session(await db.auth({ ...account, op: 'login' }));
  const data = db.read(returning);
  assert.equal(data.me.start, 'electro');
  assert.equal(data.me.coins, 4980);
  assert.equal(data.homes[0].plot, 20);
  assert.equal(data.homes[0].key, true);
  assert.equal(data.homes[0].style, 'Modern villa');
  await db.action(returning, { op: 'start', origin: 'home:20' });
  assert.equal(db.read(returning).me.start, 'home:20');
});

import { deckHeight, localRoad, roundaboutCenter, roadPath, station } from '../src/town/island.ts';

test('2.4 • continuous flyover, separate lower crossing and reversible mountain bends', () => {
  for (const direction of [-1, 1]) {
    let y = 0;
    for (let i = -500; i <= 500; i++) {
      const p = station(direction * i, 2.2 * direction);
      const next = ground(p.x, p.z, y);
      assert.ok(Math.abs(next - deckHeight(i)) < 1e-6);
      assert.ok(Math.abs(next - y) <= .076);
      y = next;
    }
    assert.equal(y, 0);
    for (const p of localRoad) assert.equal(ground(p.x, p.z, 0), 0);
  }
  assert.equal(deckHeight(0), 12);
  assert.ok(Math.min(...localRoad.map((p) => Math.hypot(p.x - roundaboutCenter.x, p.z - roundaboutCenter.z))) > 22);
  const pass = roadPath('airport', 'adventure');
  assert.deepEqual(pass, roadPath('adventure', 'airport').reverse());
  for (const p of pass) for (const offset of [-12, 0, 12]) assert.ok(dry(p.x + offset, p.z));
});

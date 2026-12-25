import test from 'node:test';
import assert from 'node:assert/strict';
import {
  highwayGuide,
  signalLamp,
  signalAxes,
  roadShelter,
  station,
  clearBoulevard,
  roadPath,
  nearestStreet,
  segments,
  site,
  corridors,
  districts,
  drivingPath,
  ground,
  node,
  roundabouts,
  route,
  terrain,
  servicePaths,
  roadCameraY,
} from '../src/town/island.ts';
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import shops from '../src/town/services.json' with { type: 'json' };

test('controlled highways have continuous ramps and independent lower crossings', () => {
  assert.equal(corridors.filter((c) => c.raised).length, 6);
  for (const c of corridors) {
    for (const side of [-1, 1]) {
      let y = terrain(c.point(0).x, c.point(0).z);
      for (let i = 0; i <= Math.floor(c.length); i++) {
        const s = side === 1 ? i : c.length - i,
          p = c.point(s, side * 2.3);
        const next = ground(p.x, p.z, y);
        assert.ok(Math.abs(next - y) < 0.16, c.name + ' grade ' + i);
        assert.ok(Math.abs(next - terrain(p.x, p.z) - c.height(s)) < 0.001);
        y = next;
      }
    }
    if (!c.raised) continue;
    for (let d = -19; d <= 19; d++) {
      const p = c.point(c.length / 2, d);
      assert.equal(ground(p.x, p.z, 0), 0);
      if (Math.abs(d) < 8) {
        assert.equal(ground(p.x, p.z, 8.5), 8.5);
        assert.ok(roadCameraY(p.x, p.z, 20, 0) < 7.5);
      }
    }
  }
});
test('frontage roads clear buildings and stay on dry ground', () => {
  for (const path of servicePaths) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      for (let j = 0; j <= 4; j++) {
        const x = a.x + ((b.x - a.x) * j) / 4,
          z = a.z + ((b.z - a.z) * j) / 4;
        assert.ok(terrain(x, z) >= 0);
        for (const lot of [...plots, ...shops]) {
          if (Math.abs(x - lot.x) > 13) continue;
          assert.ok(Math.hypot(x - lot.x, z - lot.z) > 11, 'building ' + (lot.id ?? lot.name));
          assert.ok(Math.hypot(x - lot.x, z - lot.z - 9) > 7, 'entry ' + (lot.id ?? lot.name));
        }
      }
    }
  }
});
test('automated routes between districts clear every roundabout island, including between waypoints', () => {
  for (const a of districts)
    for (const b of districts) {
      if (a === b || a.id === 'secret' || b.id === 'secret') continue;
      const path = drivingPath(route(a.id, b.id));
      assert.ok(path.length >= 2);
      for (let i = 1; i < path.length; i++) {
        const p = path[i - 1],
          q = path[i],
          dx = q.x - p.x,
          dz = q.z - p.z;
        assert.ok(Math.hypot(dx, dz) > 0.001);
        for (const id of roundabouts) {
          const center = node(id);
          const t = Math.max(0, Math.min(1, ((center.x - p.x) * dx + (center.z - p.z) * dz) / (dx * dx + dz * dz)));
          assert.ok(Math.hypot(p.x + dx * t - center.x, p.z + dz * t - center.z) > 9.5, a.id + ' to ' + b.id + ' at ' + id);
        }
      }
    }
});
test('highway GPS keeps service traffic outside dividers and lower traffic below decks', () => {
  for (const c of corridors) {
    const mid = c.length / 2;
    for (const side of [-1, 1]) {
      const goal = site(side === 1 ? c.to : c.from);
      for (const d of [-19, -3, 3, 19]) {
        const p = c.point(mid, d),
          aim = highwayGuide({ ...p, y: ground(p.x, p.z) }, goal);
        assert.ok((c.along(aim.x, aim.z) - mid) * side > 10);
        assert.ok(Math.abs(c.across(aim.x, aim.z) - d) < 0.01);
      }
      if (c.raised) {
        const aim = highwayGuide({ ...c.point(mid), y: 0 }, goal);
        assert.ok(Math.abs(c.along(aim.x, aim.z) - mid) < 0.01);
        assert.ok(Math.abs(c.across(aim.x, aim.z)) > 18);
      }
    }
  }
});

test('opposing transit rides use separate left lanes on each controlled highway', () => {
  for (const c of corridors) {
    for (const dir of [-1, 1]) {
      const path = drivingPath(dir === 1 ? [c.from, c.to] : [c.to, c.from]);
      for (const p of path) assert.ok(Math.abs(c.across(p.x, p.z) + dir * 2.3) < 0.01);
    }
  }
});

test('Market Row approaches clear the shopfronts and narrow before the ring', () => {
  const center = node('market');
  assert.ok(Math.hypot(center.x - site('market').x, center.z - site('market').z) > 21);
  const curve = roadPath('west', 'market');
  assert.deepEqual(roadPath('market', 'west'), curve.slice().reverse());
  for (const p of curve) {
    assert.ok(!clearBoulevard(p.x, p.z));
    assert.ok(Math.hypot(p.x + 657, p.z + 18) > 15);
  }
  for (const [a, b] of segments.filter((pair) => pair.includes('market'))) {
    for (const lot of plots) {
      const { street, distance } = nearestStreet(lot);
      if (street.a === a && street.b === b) assert.ok(distance > 16, 'plot ' + lot.id);
    }
  }
  for (const c of corridors) {
    for (const side of [1, -1]) {
      const start = side === 1 ? 0 : c.length;
      const width = (s) => c.halfWidth(start + s * side);
      if (roundabouts.has(side === 1 ? c.from : c.to)) {
        assert.equal(width(0), 4.45);
        for (let i = 1; i < 86; i++) assert.ok(width(i) >= width(i - 1) && width(i) - width(i - 1) < 0.1);
      }
      assert.equal(width(90), 8.5);
      const gate = c.point(start + side * (c.start - 76));
      const y = terrain(gate.x, gate.z);
      assert.ok(roadCameraY(gate.x, gate.z, y + 10, y) < y + 5);
    }
  }
});

test('driving directions turn at Central, trace the pass and circulate clockwise before exiting', () => {
  const to = (x, z, id) => highwayGuide({ x, y: 0, z }, site(id));
  assert.ok(to(0, 13, 'market').x < -10);
  assert.ok(to(0, 13, 'neon').x > 10);
  assert.ok(to(-15, 0, 'palm').z > 10);
  const climb = roadPath('northwest', 'hills')[44];
  const aim = to(climb.x, climb.z, 'hills');
  assert.ok(nearestStreet(aim).distance < 0.01);
  assert.ok(Math.hypot(aim.x - climb.x, aim.z - climb.z) < 21);
  const market = node('market');
  const entry = to(market.x + 14, market.z, 'fair');
  assert.ok(entry.z > market.z + 5);
  assert.ok(Math.hypot(entry.x - market.x, entry.z - market.z) > 12);
  const exit = to(market.x + 14, market.z, 'central');
  assert.ok(exit.x > market.x + 30);
});
test('7.3 • all approaches have a shared red interval before each phase change', () => {
  for (const count of [2,3,4]) {
    const period = count * 12;
    for (let s=0;s<period;s++) {
      const states = Array.from({length:count},(_,i)=>signalLamp(s,-i*12,period));
      assert.equal(states.filter(v=>v===0).length,Number(s%12<9));
      assert.equal(states.filter(v=>v===1).length,Number(s%12===9||s%12===10));
      if(s%12===11)assert.ok(states.every(v=>v===2));
    }
  }
});
test('7.3 • skewed opposing approaches share green and crossing traffic waits', () => {
  const axis = degrees => ({x:Math.cos(degrees*Math.PI/180),z:Math.sin(degrees*Math.PI/180)});
  assert.deepEqual(signalAxes([180,-8,90].map(axis)),[0,0,1]);
  assert.deepEqual(signalAxes([0,90,180,270].map(axis)),[0,1,0,1]);
  assert.deepEqual(signalAxes([-96,109,163].map(axis)),[0,1,2]);
});

test('7.3 • rain stays outside the tunnel and beneath-deck crossings', () => {
  const covered=(p,y)=>roadShelter(p.x,y,p.z);
  for(const c of corridors){
    const mid=c.length/2;
    if(c.name==='Summit'){
      assert.ok(covered(c.point(mid,6),91));
      assert.ok(!covered(c.point(mid,19),91));
      assert.ok(!covered(c.point(mid+101,0),91));
    }
    if(c.raised){
      assert.ok(covered(c.point(mid,0),3));
      assert.ok(!covered(c.point(mid,0),11));
      assert.ok(!covered(c.point(mid,16),3));
    }
  }
  assert.ok(covered(station(0),3));
  assert.ok(!covered(station(0),14));
});

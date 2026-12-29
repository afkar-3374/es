import test from 'node:test';
import assert from 'node:assert/strict';
import { act, view, empty } from '../server/town.mjs';

function residents() {
  const s = empty();
  const now = 1800000000000;
  const [a, b, c] = ['Maya', 'Anu', 'Jaya'].map((name) =>
    act(
      s,
      '',
      {
        op: 'register',
        name,
        gender: 'private',
        age: 'adult',
        look: 0,
      },
      now,
    ),
  );
  const run = (id, op, data = {}, dt = 0) => act(s, id, { op, ...data }, now + dt);
  run(a, 'friend', { to: b });
  run(b, 'friend', { to: a });
  return { s, a, b, c, run, now };
}
import { allowed } from '../server/town.mjs';
import { relay } from '../server/live.mjs';
import { forecast, checkpoint, windowMs } from '../src/town/city.mjs';
import atlas from '../src/town/atlas.json' with { type: 'json' };

test('17 · rent, household access, utilities, alarm and revoking a co-owner', () => {
  const { s, a, b, c, run, now } = residents();
  const plot = 1;
  run(a, 'reserve', { plot });
  run(a, 'claim', { plot, title: 'Cloud', style: 'Cottage' });
  const h = s.homes[plot];
  h.access = 'public';
  const install = (id, item) => run(id, 'city', { plot, task: 'upgrade', item });
  assert.throws(() => install(c, 'Alarm'));
  assert.ok(allowed(s, h, c));
  install(a, 'Alarm');
  assert.ok(!allowed(s, h, c));
  assert.throws(() => install(a, 'Alarm'));
  run(a, 'invite', { plot, to: b, rent: 80 });
  run(b, 'acceptHome', { plot });
  assert.equal(s.people[b].coins, 4920);
  assert.equal(s.people[a].coins, 5020);
  assert.ok(allowed(s, h, b));
  run(a, 'city', { task: 'partner', to: b, plot });
  run(b, 'upgrade', { plot });
  assert.equal(h.level, 2);
  install(a, 'Solar panels');
  const coins = s.people[a].coins;
  run(a, 'city', { task: 'utilities', plot });
  assert.equal(s.people[a].coins, coins - 2);
  assert.throws(() => run(a, 'city', { task: 'utilities', plot }));
  assert.equal(view(s, c, now).homes[0].partner, undefined);
  run(a, 'revoke', { to: b, plot });
  assert.equal(h.partner, undefined);
  assert.throws(() => run(b, 'upgrade', { plot }));
  run(a, 'city', { task: 'lock', plot });
  assert.ok(allowed(s, h, c));
});
test('17 · on-site shifts check workplace, duration, cooldown and duplicate claims', () => {
  const { s, a, run } = residents();
  const work = (task, t, site = 'hospital') => run(a, 'city', { task, site }, t);
  work('clock', 0);
  assert.throws(() => work('finish', 14999));
  assert.throws(() => work('finish', 15000, 'mall'));
  work('finish', 15000);
  assert.equal(s.people[a].coins, 5024);
  assert.throws(() => work('finish', 16000));
  work('clock', 16001);
  assert.throws(() => work('finish', 33000));
  work('finish', 75001);
  assert.equal(s.people[a].coins, 5048);
  assert.throws(() => work('deposit', 80000));
});
test('18 · eight incidents rotate and two players restore each site exactly once', () => {
  const { s, a, b, run, now } = residents();
  const kinds = new Set();
  for (let i = 0; i < 8; i++) {
    const t = i * windowMs;
    const e = forecast(now + t);
    kinds.add(e.kind);
    assert.ok(e.outlook && e.site && e.first && e.second);
    const repair = (id, step, dt) => run(id, 'city', { task: 'relief', step, slot: e.slot }, t + dt);
    repair(a, 0, 0);
    assert.equal(view(s, b, now + t).city.stage, 1);
    assert.throws(() => repair(a, 0, 1));
    assert.throws(() => repair(b, 1, 4999));
    repair(b, 1, 5000);
    assert.throws(() => repair(b, 1, 5001));
    assert.equal(view(s, a, now + t + 5001).city.stage, 2);
    assert.equal(view(s, b, now + t + windowMs).city.stage, 0);
    assert.throws(() => repair(a, 0, windowMs));
  }
  assert.equal(kinds.size, 8);
  for (const id of [a, b]) assert.equal(s.people[id].coins, 5000 + 8 * 35);
});
test('18 · relief club totals remain private', () => {
  const { s, a, b, run, now } = residents();
  run(a, 'group', { title: 'Builders' });
  const group = s.groups[0].id;
  const data = { group, step: 0, slot: forecast(now).slot, task: 'relief' };
  assert.throws(() => run(b, 'city', data));
  assert.equal(s.people[b].coins, 5000);
  run(a, 'city', data);
  assert.equal(view(s, a, now).city.clubScore[group], 1);
  assert.deepEqual(view(s, b, now).city.clubScore, {});
});
test('19 · all 41 places require local on-foot presence, including height on Cloud City', () => {
  assert.equal(new Set(atlas.map((p) => p.id)).size, 41);
  const { s, a, run } = residents(),
    live = relay({ data: s });
  const at = (x, y, z, m = 0) => live.push(a, { event: 's', payload: { p: [x, y, z], m } }, true);
  for (const place of atlas) {
    const trail = place.kind === 'trail',
      task = trail ? 'explore' : 'clock';
    const data = { task, site: place.id },
      { x, y, z } = checkpoint(data, Date.now());
    at(x + 30, y, z);
    assert.ok(!live.atCity(a, data));
    at(x, y, z, 1);
    assert.ok(!live.atCity(a, data));
    at(x, y - 12, z);
    assert.ok(!live.atCity(a, data));
    at(x, y, z);
    assert.ok(live.atCity(a, data), place.name);
    run(a, 'city', data);
    if (trail) assert.throws(() => run(a, 'city', data));
  }
  assert.equal(s.people[a].portfolio.seen.length, 18);
});

test('town actions in the shared store leave the Sunset Bay account and wallet separate',async t=>{
  const {store}=await import('../server/store.mjs');
  const db=await store(':memory:');
  t.after(()=>db.close());
  const id=db.session(await db.auth({op:'register',user:'testwalker',password:'local-test-only',name:'Walker',age:'adult',gender:'private',look:0}));
  await db.preview.prepare(id);
  await db.action(id,{op:'start',origin:'aurora'});
  await db.action(id,{op:'city',task:'explore',site:'snow'});
  assert.equal(db.read(id).me.start,'aurora');
  assert.deepEqual(db.read(id).me.portfolio.seen,['snow']);
  assert.equal(db.preview.read(id).me.portfolio,undefined);
  assert.equal(db.preview.read(id).me.coins,0);
  assert.equal(db.read(id).me.coins,5000);
  await assert.rejects(db.action(id,{op:'city',task:'deposit',amount:50}));
});

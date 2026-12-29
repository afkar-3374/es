import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { store } from '../server/store.mjs';
import { act as apply, empty, view as read } from '../server/town.mjs';
import { relay } from '../server/live.mjs';
import { price, forecast, windowMs, landmark } from '../src/town/city.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };

// The original City economy, standings and races belong to the preview.
const act=(s,id,a,now)=>apply(s,id,a,now,a.op==='city');
const view=(s,id,now)=>read(s,id,now,true);

const profile = { op: 'register', gender: 'private', age: 'adult', look: 2, name: 'Sana' };
test('shared identity, isolated purchases, rail tickets, ballots, households and replay after restart', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'newbiee-')),
    path = join(dir, 'save');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const add = async (name) =>
    db.session(await db.auth({ ...profile, name, user: name, password: 'only-for-testing' }));
  const a = await add('Mira'),
    b = await add('Nila');
  const preview = db.preview;
  await Promise.all([preview.prepare(b), preview.prepare(a), preview.prepare(b)]);
  assert.equal(preview.read(a).me.name, 'Mira');
  assert.equal(preview.read(a).me.coins, 0);
  // Model two pre-task preview accounts which already had a wallet.
  preview.data.people[a].coins = preview.data.people[b].coins = 5000;
  const deposit = { op: 'city', task: 'deposit', amount: 100, requestId: 'r' + db.rev + '_' + 'a'.repeat(32) };
  await Promise.all([
    preview.action(b, deposit),
    preview.action(b, deposit),
    db.action(a, { op: 'start', origin: 'central' }),
  ]);
  assert.equal(preview.read(b).me.coins, 4900);
  await assert.rejects(db.action(b, deposit));
  await assert.rejects(preview.action(b, { ...deposit, amount: 5 }));
  for (const amount of [0, -1, 1.2, '1', 10001])
    await assert.rejects(preview.action(a, { op: 'city', task: 'deposit', amount }));
  await preview.action(a, { op: 'railBook', from: 'aurora', to: 'central' });
  await preview.action(b, { op: 'city', task: 'vote', to: a });
  await assert.rejects(preview.action(b, { op: 'city', task: 'vote', to: a }));
  await preview.action(a, { op: 'reserve', plot: 1 });
  await preview.action(a, { op: 'claim', plot: 1, title: 'Coral', style: catalog.styles[0] });
  for (const item of ['Solar panels', 'Alarm', 'Terrace'])
    await preview.action(a, { op: 'city', task: 'upgrade', plot: 1, item });
  await preview.action(a, { op: 'city', task: 'utilities', plot: 1 });
  await assert.rejects(preview.action(a, { op: 'city', task: 'utilities', plot: 1 }));
  await assert.rejects(preview.action(b, { op: 'city', task: 'lock', plot: 1 }));
  db.close();
  db = await store(path);
  await db.preview.action(b, deposit);
  assert.equal(db.preview.read(b).me.coins, 4900);
  assert.equal(db.read(b).me.coins, 5000);
  assert.equal(db.preview.read(a).city.ballots[a], 1);
  assert.equal(db.preview.read(a).me.coins, 4818);
  assert.equal(db.preview.read(a).me.railTicket.stops[0], 'aurora');
  assert.equal(db.read(a).me.railTicket, undefined);
  assert.equal(db.read(a).homes.length, 0);
  assert.equal(db.read(a).me.start, 'central');
  assert.equal(db.read(a).newbiee, undefined);
});
test('location and time gates, public races, joint disaster recovery and shift rewards', () => {
  const s = empty(),
    a = act(s, null, profile),
    b = act(s, null, { ...profile, name: 'Asha' });
  const now = windowMs * 1600000 + 2000;
  const live = relay({ data: s }),
    place = landmark('hospital');
  const clock = { task: 'clock', site: place.id };
  assert.equal(live.atCity(a, clock), false);
  live.push(a, { event: 's', payload: { p: [place.x, place.y, place.z], m: 0 } }, true);
  assert.equal(live.atCity(a, clock), true);
  assert.equal(live.atCity(a, { ...clock, site: 'port' }), false);
  assert.equal(live.atCity(a, { task: 'race', gate: 'map' }), false);
  const task = (id, task, fields = {}, dt = 0) => act(s, id, { op: 'city', task, ...fields }, now + dt);
  task(a, 'clock', clock);
  assert.throws(() => task(a, 'finish', { site: 'hospital' }, 12000));
  task(a, 'finish', { site: 'hospital' }, 15000);
  assert.equal(s.people[a].coins, 5023);
  const slot = forecast(now).slot;
  task(a, 'relief', { slot, step: 0 }, 16000);
  assert.throws(() => task(b, 'relief', { slot, step: 1 }, 16100));
  task(b, 'relief', { slot, step: 1 }, 22000);
  assert.equal(view(s, a, now + 22000).city.stage, 2);
  assert.equal(view(s, b, now + windowMs).city.stage, 0);
  assert.throws(() => task(b, 'race', { gate: 2 }));
  for (let gate = 0; gate < 4; gate++) task(a, 'race', { gate }, 30000 + gate * 3000);
  assert.equal(view(s, a, now + 40000).city.results[0].time, 9000);
});
test('freight company, shared profits, vehicle insurance and prestige', () => {
  const s = empty(),
    a = act(s, null, profile),
    b = act(s, null, { ...profile, name: 'Asha' }),
    now = Date.now();
  const task = (id, task, fields = {}) => act(s, id, { op: 'city', task, ...fields }, now);
  act(s, a, { op: 'friend', to: b });
  act(s, b, { op: 'friend', to: a });
  task(a, 'found', { name: 'West' });
  task(a, 'hire', { to: b, firm: a });
  task(b, 'join', { firm: a });
  task(b, 'import', { site: 'port' });
  task(b, 'make', { site: 'factory' });
  const quote = price(now, 0);
  assert.throws(() => task(b, 'export', { site: 'warehouse', quote: 0, firm: a }));
  task(b, 'export', { site: 'warehouse', quote, firm: a });
  task(a, 'promote', { firm: a, to: b });
  const before = s.people[b].coins;
  task(b, 'dividend', { firm: a });
  assert.equal(s.people[b].coins, before + Math.floor((quote - 18) / 2));
  task(a, 'loan', { kind: 'car' });
  task(a, 'insure', { kind: 'car' });
  assert.throws(() => task(a, 'claim'));
  s.people[a].garage.car.condition = 60;
  task(a, 'claim');
  assert.equal(s.people[a].garage.car.condition, 100);
  task(a, 'repay', { amount: s.people[a].portfolio.debt });
  s.people[a].portfolio.xp = 15;
  task(a, 'retire');
  task(a, 'prestige');
  assert.equal(s.people[a].portfolio.prestige, 1);
});

test('club standings stay private and revoked partners lose upgrade rights', () => {
  const s = empty(),
    a = act(s, null, profile),
    b = act(s, null, { ...profile, name: 'Anu' }),
    c = act(s, null, { ...profile, name: 'Raja' });
  const now = windowMs * 1600000 + 2000;
  const run = (id, op, fields = {}, dt = 0) => act(s, id, { op, ...fields }, now + dt);
  run(a, 'friend', { to: b });
  run(b, 'friend', { to: a });
  run(a, 'group', { title: 'Aurora' });
  const group = s.groups[0].id;
  run(a, 'inviteGroup', { group, to: b });
  run(b, 'joinGroup', { group });
  assert.throws(() => run(c, 'city', { task: 'race', group, gate: 0 }));
  for (let gate = 0; gate < 4; gate++) run(a, 'city', { task: 'race', group, gate }, gate * 3000);
  assert.equal(view(s, b, now + 10000).city.results[0].id, a);
  assert.equal(view(s, c, now + 10000).city.results.length, 0);
  run(a, 'reserve', { plot: 1 });
  run(a, 'claim', { plot: 1, title: 'Coral', style: catalog.styles[0] });
  run(a, 'invite', { plot: 1, to: b, rent: 15 });
  run(b, 'acceptHome', { plot: 1 });
  assert.equal(s.people[b].coins, 4985);
  run(a, 'city', { task: 'partner', to: b, plot: 1 });
  run(b, 'upgrade', { plot: 1 });
  assert.equal(s.homes[1].level, 2);
  run(a, 'revoke', { plot: 1, to: b });
  assert.throws(() => run(b, 'upgrade', { plot: 1 }));
  assert.equal(s.homes[1].partner, undefined);
});
test('Newbiee chat, Find, task rewards and replay obey room, privacy and distance checks', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const player = async (name) => {
    const id = db.session(await db.auth({ ...profile, name, user: name, password: 'fake-account-only' }));
    await db.preview.prepare(id);
    return id;
  };
  const a = await player('Noah'),
    b = await player('Isha');
  const room = db.preview,
    live = relay(room);
  const packets = [];
  for (const id of [a, b])
    live.join(id, {
      on() {},
      write: (raw) => {
        if (id === a) packets.push(JSON.parse(raw.slice(6)));
      },
    });
  const move = (id, x, joinable = true, gesture = '') =>
    live.push(id, { event: 's', payload: { p: [x, 0, 1754], m: 0, joinable, gesture } });
  const chat = () => live.push(b, { event: 'c', payload: { t: 'hi' } });
  move(a, 1462);
  move(b, 1476);
  chat();
  assert(!packets.some((p) => p.event === 'c'));
  assert.equal(live.findPlayer(a, b).x, 1476);
  move(a, 1463);
  chat();
  assert(packets.some((p) => p.event === 'c'));
  move(b, 1476, false);
  assert.throws(() => live.findPlayer(a, b));
  move(b, 1476, true, 'Wave');
  assert(live.atTask(b, { job: 'welcome', step: 0 }));
  assert(!live.atTask(b, { job: 'welcome', step: 1 }));
  await room.action(b, { op: 'space' });
  assert.throws(() => live.findPlayer(a, b));
  await room.action(a, { op: 'mute', to: b });
  packets.length = 0;
  chat();
  assert(!packets.some((p) => p.event === 'c'));
  await assert.rejects(room.action(b, { op: 'sell', item: 'Mango' }), /Earn coins/);
  assert.equal(room.read(b).me.coins, 0);
  const s = room.data,
    now = Date.now();
  act(s, b, { op: 'errand', job: 'welcome', command: 'start' }, now);
  const step = (step, ms) => act(s, b, { op: 'errand', job: 'welcome', command: 'step', step }, now + ms);
  step(0, 50);
  assert.throws(() => step(1, 60));
  step(1, 2200);
  step(2, 4200);
  assert.equal(s.people[b].coins, 35);
  assert.throws(() => step(2, 4400));
  assert.throws(() => act(s, b, { op: 'errand', job: 'welcome', command: 'start' }, now + 4500));
  assert.equal(s.people[b].coins, 35);
});

import { walkable, landing, plazas, stations, ox, oz } from '../src/newbiee/layout.ts';
import { schedule, sample, total } from '../src/newbiee/line.ts';
import jobs from '../src/town/errands.json' with { type: 'json' };
test('Sunset Bay has connected walking routes to all 24 markers, arrivals and boarding circles', () => {
  const todo = [[-4, 55]],
    seen = new Set();
  for (const [x, z] of todo) {
    const key = x + ',' + z;
    if (seen.has(key) || !walkable(x, z)) continue;
    seen.add(key);
    todo.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]);
  }
  assert.equal(jobs.length, 8);
  for (const [x, z] of [
    ...plazas.map((p) => [p.x, p.z]),
    ...stations,
    ...jobs.flatMap((j) => j.steps.map((p) => [p.x - ox, p.z - oz])),
  ]) {
    assert(seen.has(x + ',' + z), [x, z].join(','));
    assert(landing(x, z));
  }
  assert(!walkable(0, 0));
  assert(seen.has('150,12'), 'Beach path connects to Beacon Walk');
  assert(!walkable(166, 12));
  assert(!walkable(150, 55));
  assert(!walkable(155, 14), 'Stay clear of beach chairs');
});
test('Skyline Loop holds for eight seconds, lines up at each station and keeps cars separated', () => {
  for (const [i, [x, z]] of stations.entries()) {
    const t = i * 24000;
    const stop = sample(schedule(t).u);
    assert(Math.hypot(x - stop.x, z - stop.z) < 0.01);
    assert(schedule(t + 7999).parked);
    assert(!schedule(t + 8000).parked);
    assert.equal(schedule(t + 24000).id, (i + 1) % 4);
  }
  for (let t = 0; t < 96000; t += 100) {
    const { u } = schedule(t);
    const gap = sample(u).distanceTo(sample(u + 8.5 / total));
    assert(gap > 8 && gap < 8.55);
  }
});
test('wearing a purchased glow again is free and classic accounts cannot buy one', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const id = db.session(await db.auth({ ...profile, user: 'Mira', password: 'offline-test-only' }));
  const room = db.preview;
  await room.prepare(id);
  const wear = (style) => room.action(id, { op: 'glow', style });
  await assert.rejects(wear('Orchid'));
  await assert.rejects(db.action(id, { op: 'glow', style: 'Lagoon' }));
  room.data.people[id].coins = 35;
  await wear('Lagoon');
  await wear('Off');
  await wear('Lagoon');
  assert.equal(room.read(id).me.glow, 'Lagoon');
  assert.equal(room.read(id).me.coins, 0);
  assert.equal(db.read(id).me.coins, 5000);
});

import { inReach, slidePast } from '../src/net/reach.ts';
test('Find frames a nearby player off centre and simultaneous arrivals can separate', () => {
  const target = { x: 100, y: 0, z: 8 };
  const spot = landing(target.x, target.z);
  assert(spot);
  const player = { ...spot, y: 0 };
  assert(inReach(player, spot.yaw, target));
  const side = (target.x - spot.x) * Math.cos(spot.yaw) - (target.z - spot.z) * Math.sin(spot.yaw);
  assert(Math.abs(side) > 1);
  const step = { x: 0.1, y: 0, z: 0 };
  slidePast(target, step, target);
  assert.equal(step.x, 0.1);
});

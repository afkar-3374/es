import {slot as metroSlot} from '../src/town/rail.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, allowed, empty, view, canShare } from '../server/town.mjs';
import { store } from '../server/store.mjs';
import { handler, offlineSettings } from '../server/index.mjs';
import { Readable } from 'node:stream';
import lots from '../src/town/zityPlots.json' with { type: 'json' };
import catalog from '../src/town/catalog.json' with { type: 'json' };
const profile = (name, gender = 'male', age = 'adult') => ({
  op: 'register',
  user: name,
  name,
  password: 'only-for-tests-149',
  gender,
  age,
  look: 1,
});
test('5.1 LAN mode ignores cloud credentials and public-host settings', () => {
  const settings = offlineSettings({ SUPABASE_URL: 'https://cloud.invalid', SUPABASE_SECRET_KEY: 'secret', SUPABASE_PUBLISHABLE_KEY: 'public', PUBLIC_URL: 'https://town.invalid' });
  assert.equal(settings.SUPABASE_URL, '');
  assert.equal(settings.SUPABASE_SECRET_KEY, '');
  assert.equal(settings.SUPABASE_PUBLISHABLE_KEY, '');
  assert.equal(settings.PUBLIC_URL, '');
});
function setup() {
  let state = empty();
  const apply = (id, op, data = {}, now = 20000) => {
    const draft = structuredClone(state);
    const result = act(draft, id, { ...data, op }, now);
    state = draft;
    return result;
  };
  const people = [['Owner'], ['Adult', 'female'], ['Young', 'male', 'under18'], ['Unknown', 'private', 'private'], ['Other', 'male', 'under18']];
  const [owner, adult, kid, unknown, other] = people.map((p) => apply(null, 'register', profile(...p)));
  for (const to of [adult, kid, unknown, other]) {
    apply(owner, 'friend', { to });
    apply(to, 'friend', { to: owner });
  }
  apply(owner, 'reserve', { plot: 1 });
  apply(owner, 'claim', { plot: 1, style: catalog.styles[0], title: 'Rose' });
  return { current: () => state, apply, owner, adult, kid, unknown, other };
}
test('mixed age eligibility is enforced across all key holders at acceptance time', () => {
  const { apply, current, owner, adult, kid, unknown, other } = setup();
  for (const to of [kid, adult, other]) apply(owner, 'invite', { to, plot: 1, rent: 5 });
  assert.throws(() => apply(owner, 'invite', { to: unknown, plot: 1, rent: 0 }));
  apply(kid, 'acceptHome', { plot: 1 });
  apply(other, 'acceptHome', { plot: 1 });
  assert.throws(() => apply(adult, 'acceptHome', { plot: 1 }));
  assert.equal(current().people[adult].coins, 5000);
  assert.equal(current().people[owner].coins, 5010);
  assert.deepEqual(current().homes[1].members, [kid, other]);
  apply(owner, 'revoke', { plot: 1, to: kid });
  assert.throws(() => apply(adult, 'acceptHome', { plot: 1 }));
  apply(other, 'revoke', { plot: 1, to: other });
  apply(adult, 'acceptHome', { plot: 1 });
  assert.equal(allowed(current(), current().homes[1], adult), true);
  assert.throws(() => apply(owner, 'invite', { plot: 1, to: kid, rent: 0 }));
  assert.equal(canShare([current().people[unknown], current().people[unknown]]), false);
});
test('reserved plots expire, commercial and occupied lots reject claims', () => {
  const { apply, adult, unknown, owner } = setup();
  apply(adult, 'reserve', { plot: 2 });
  for (const plot of [1, 2, 21, -1, 999999]) assert.throws(() => apply(unknown, 'reserve', { plot }));
  assert.throws(() => apply(owner, 'reserve', { plot: 3 }));
  apply(unknown, 'reserve', { plot: 2 }, 320001);
  assert.throws(() => apply(adult, 'claim', { plot: 2 }, 320002));
  assert.equal(new Set(lots.map((p) => p.x + ',' + p.z)).size, lots.length);
  assert.ok(lots.every((p, i) => p.id === i + 1));
});
test('3.2 home design, private fixtures and the public nameboard are saved', () => {
  const { apply, current, owner, adult } = setup();
  apply(owner, 'decorate', { plot: 1, title: 'Garden House', style: catalog.styles[1], wall: '#aabbcc', floor: '#998877', fabric: '#667788', layout: 2, access: 'public' });
  for (const which of ['light', 'fan', 'door']) apply(owner, 'switch', { plot: 1, which });
  assert.deepEqual(
    [current().homes[1].title, current().homes[1].style, current().homes[1].layout, current().homes[1].access, current().homes[1].light, current().homes[1].fan, current().homes[1].door],
    ['Garden House', catalog.styles[1], 2, 'public', false, false, true],
  );
  assert.throws(() => apply(adult, 'decorate', { plot: 1, title: 'Takeover', style: catalog.styles[0], wall: '#ffffff', floor: '#ffffff', fabric: '#ffffff', layout: 0, access: 'private' }));
});
test('private room, pass revocation, blocked visitors, private notes and garden', () => {
  const { current, apply, owner, adult, kid } = setup();
  assert.equal(view(current(), adult).homes[0].floor, undefined);
  assert.throws(() => apply(adult, 'visit', { plot: 1 }));
  apply(owner, 'invite', { plot: 1, to: adult, guest: true });
  apply(adult, 'visit', { plot: 1 });
  assert.throws(() => apply(adult, 'switch', { plot: 1, which: 'light' }));
  apply(owner, 'message', { to: adult, body: 'hello' });
  assert.equal(view(current(), kid).messages.length, 0);
  apply(owner, 'block', { to: adult });
  assert.throws(() => apply(adult, 'visit', { plot: 1 }));
  assert.throws(() => apply(adult, 'message', { to: owner, body: 'hello' }));
  apply(owner, 'plant', { plot: 1, crop: 'Jasmine' });
  assert.throws(() => apply(owner, 'harvest', { plot: 1 }));
  apply(owner, 'harvest', { plot: 1 }, 140000);
  assert.equal(current().people[owner].items.Jasmine, 3);
  assert.throws(() => apply(owner, 'harvest', { plot: 1 }, 140001));
});
test('market escrow, gifts, crafting and job payments cannot be redeemed twice', () => {
  const { apply, current, owner, adult } = setup();
  apply(owner, 'shop', { title: 'Tea' });
  apply(owner, 'make', { item: 'Juice' });
  apply(owner, 'list', { item: 'Juice', price: 15 });
  const row = current().listings[0];
  assert.throws(() => apply(owner, 'list', { item: 'Juice', price: 15 }));
  apply(adult, 'order', row);
  assert.equal(current().people[adult].items.Juice, 1);
  assert.throws(() => apply(adult, 'order', row));
  apply(adult, 'gift', { to: owner, item: 'Juice' });
  apply(owner, 'job', { title: 'Drop off', role: 'Courier', price: 40, x: 0, z: 12 });
  const job = current().jobs[0];
  apply(adult, 'work', job);
  apply(owner, 'work', job);
  assert.equal(current().people[adult].coins, 5025);
  assert.equal(current().people[owner].coins, 4975);
  assert.throws(() => apply(owner, 'work', job));
});
test('serialised SQLite commits award only one hold on simultaneous requests', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const ids = await Promise.all(['one', 'two'].map(async (user) => db.session(await db.auth(profile(user)))));
  const r = await Promise.allSettled(ids.map((id) => db.action(id, { op: 'reserve', plot: 4 })));
  assert.equal(r.filter((v) => v.status === 'fulfilled').length, 1);
});
test('HTTP handlers work without binding a port. Cookies scope private actions. Static requests cannot read the database', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const serve = handler(db);
  async function request(url, body, cookie) {
    const req = Object.assign(Readable.from(body ? [JSON.stringify(body)] : []), {
      url,
      headers: { cookie, 'content-type': 'application/json', host: 'localhost', origin: 'http://localhost' },
      socket: { remoteAddress: 'test' },
      method: body ? 'POST' : 'GET',
    });
    const result = { status: 200, headers: {}, data: null };
    await serve(req, {
      setHeader(k, v) {
        result.headers[k] = v;
      },
      writeHead(n) {
        result.status = n;
      },
      end(b) {
        result.data = b?.startsWith('{') ? JSON.parse(b) : b;
      },
    });
    return result;
  }
  const guest = await request('/api/state');
  assert.ok(guest.data.id.startsWith('guest'));
  assert.equal((await request('/api/action', { op: 'register' }, guest.headers['Set-Cookie'])).status, 400);
  const person = await request('/api/auth', profile('testing'), guest.headers['Set-Cookie']);
  assert.equal(person.status, 200);
  const cookie = person.headers['Set-Cookie'];
  assert.match(cookie, /HttpOnly/);
  assert.equal((await request('/api/state', null, cookie)).data.me.name, 'testing');
  assert.equal((await request('/api/action', { op: 'reserve', plot: 3 }, cookie)).status, 200);
  assert.equal((await request('/town.sqlite')).status, 404);
  assert.equal((await request('/server/index.mjs')).status, 404);
});

test('explorer rewards are unique, player-scoped and tied to recent position', async () => {
  const { apply, current, owner, adult } = setup();
  const { relay } = await import('../server/live.mjs');
  const live = relay({ data: current() });
  live.push(owner, { event: 's', payload: { p: [0, 0.17, 16.4] } });
  assert.equal(live.atStop(owner, 0), true);
  assert.equal(live.atStop(owner, 1), false);
  assert.ok(!live.atStop(adult, 0));
  const before = current().people[owner].coins;
  apply(owner, 'checkin', { stop: 0 });
  assert.equal(current().people[owner].coins, before + 10);
  assert.throws(() => apply(owner, 'checkin', { stop: 0 }));
  assert.throws(() => apply(owner, 'checkin', { stop: -1 }));
  assert.equal(current().people[owner].tour.length, 1);
  live.drop(owner);
  assert.ok(!live.atStop(owner, 0));
});
test('arcade scoring, events, RSVP and public feed work for residents', () => {
  const { apply, current, owner, adult } = setup();
  apply(owner, 'event', { title: 'Weekend visit', kind: 'Meetup', x: 0, z: 16, at: 60000, invite: true });
  const id = current().events[0].id;
  apply(adult, 'rsvp', { id });
  assert.equal(current().events[0].going.length, 2);
  apply(owner, 'post', { body: 'Meet me in Mogral' });
  assert.equal(view(current(), adult, 20000).posts[0].body, 'Meet me in Mogral');
  for (const [i, kind] of catalog.games.entries()) apply(owner, 'play', { kind, score: 560 }, 20000 + i * 13000);
  assert.equal(Object.keys(current().people[owner].best).length, catalog.games.length);
  assert.throws(() => apply(owner, 'play', { kind: 'Cricket', score: 9999 }, 190000));
  assert.throws(() => apply(owner, 'play', { kind: 'Cricket', score: 2 }, 20000 + 7 * 13000));
});
test('a start at home requires a current household key, and revoked keys stop working', () => {
  const { apply, current, owner, adult } = setup();
  assert.equal(current().people[owner].start, 'home:1');
  assert.throws(() => apply(adult, 'start', { origin: 'home:1' }));
  apply(owner, 'invite', { plot: 1, to: adult, guest: true });
  assert.throws(() => apply(adult, 'start', { origin: 'home:1' }));
  apply(owner, 'invite', { plot: 1, to: adult, rent: 0 });
  apply(adult, 'acceptHome', { plot: 1 });
  assert.equal(current().people[adult].start, 'home:1');
  apply(adult, 'start', { origin: 'beach' });
  apply(adult, 'start', { origin: 'home:1' });
  apply(owner, 'revoke', { plot: 1, to: adult });
  assert.equal(current().people[adult].start, undefined);
  assert.throws(() => apply(adult, 'start', { origin: 'home:1' }));
  assert.throws(() => apply(adult, 'visit', { plot: 1 }));
});
test('saved starting points persist on sign-in and are never part of the public profile', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const account = profile('adventure');
  const id = db.session(await db.auth(account));
  await db.action(id, { op: 'start', origin: 'fort' });
  assert.equal(db.read('guest').people[0].start, undefined);
  const again = db.session(await db.auth({ ...account, op: 'login' }));
  assert.equal(db.read(again).me.start, 'fort');
  await assert.rejects(db.action(again, { op: 'start', origin: 'stop:999' }));
  await assert.rejects(db.action(again, { op: 'start', origin: 'pin:NaN:NaN' }));
  await assert.rejects(db.action(again, { op: 'start', origin: 'home:4' }));
});

test('Zity grants 5000 once, sets fares server-side and records offline sales',async(t)=>{
 const db=await store(':memory:')
 t.after(()=>db.close())
 const a=profile('SparkzzA'),b=profile('SparkzzB')
 const seller=db.session(await db.auth(a)), buyer=db.session(await db.auth(b))
 assert.equal(db.read(seller).me.coins,5000)
 await db.action(seller,{op:'shop',title:'Coral Coffee'})
 await db.action(seller,{op:'list',item:'Mango',price:15})
 const listing=db.read(buyer).listings[0]
 await db.action(buyer,{op:'order',id:listing.id})
 await db.action(buyer,{op:'ticket',service:'SparkGo',price:-900})
 await assert.rejects(db.action(buyer,{op:'ticket',service:'SparkGo'}))
 await assert.rejects(db.action(buyer,{op:'ticket',service:'free gold'}))
 assert.equal(db.read(buyer).me.coins,4965)
 const returning=db.session(await db.auth({...a,op:'login'}))
 assert.equal(db.read(returning).me.coins,5015)
 assert.equal(db.read(returning).me.ledger.filter(l=>l.amount===5000).length,1)
})

test('3.1/3.3 • expanded custom appearance, vehicle fuel and repairs persist in resident state', () => {
  const { apply, current, owner } = setup();
  apply(owner, 'profile', { name: 'Owner', job: 'Student', look: 8191, tint: '#247e82' });
  assert.equal(current().people[owner].look, 8191);
  apply(owner, 'profile', { name: 'Owner', job: 'Student', look: 32767, tint: '#247e82' });
  assert.equal(current().people[owner].look, 32767);
  for (let i = 0; i < 25; i++) apply(owner, 'vehicleDrive', { kind: 'cycle' });
  assert.equal(current().people[owner].garage.cycle.fuel, 0);
  assert.throws(() => apply(owner, 'vehicleDrive', { kind: 'cycle' }), /fuel/i);
  apply(owner, 'garage', { kind: 'cycle', service: 'fuel' });
  assert.equal(current().people[owner].garage.cycle.fuel, 100);
  assert.equal(current().people[owner].garage.cycle.condition, 75);
  apply(owner, 'garage', { kind: 'cycle', service: 'repair' });
  assert.equal(current().people[owner].garage.cycle.condition, 100);
  assert.throws(() => apply(owner, 'profile', { name: 'Owner', job: 'Student', look: 1048576, tint: '#247e82' }));
});

test('3.3 • speedboat is purchasable and keeps plate, paint and service state', () => {
  const { apply, current, owner } = setup();
  apply(owner, 'garage', { kind: 'boat', plate: 'KL 14 BOAT', paint: '#127fa0' });
  const boat = current().people[owner].garage.boat;
  assert.equal(boat.plate, 'KL 14 BOAT');
  assert.equal(boat.paint, '#127fa0');
  assert.equal(boat.fuel, 100);
  for (let i = 0; i < 5; i++) apply(owner, 'vehicleDrive', { kind: 'boat' });
  assert.equal(current().people[owner].garage.boat.fuel, 80);
  apply(owner, 'garage', { kind: 'boat', service: 'repair' });
  assert.equal(current().people[owner].garage.boat.condition, 100);
});

test('3.3 • separate service costs and passenger consent across the fleet',()=>{
  for(const kind of Object.keys(catalog.vehicles)){
    const {owner,adult,other,current,apply}=setup();
    apply(owner,'garage',{kind,plate:'ES FLEET',paint:'#20a497'});
    apply(owner,'vehicleDrive',{kind});
    apply(owner,'garage',{kind,service:'repair'});
    assert.equal(current().people[owner].garage[kind].fuel,96);
    apply(owner,'garage',{kind,service:'fuel'});
    assert.deepEqual(current().people[owner].garage[kind],{plate:'ES FLEET',paint:'#20a497',fuel:100,condition:100});
    apply(owner,'ride',{to:adult});
    const data={kind:'rides',id:current().rides[0].id};
    assert.throws(()=>apply(other,'answer',data));
    apply(adult,'answer',data);
    assert.equal(current().rides[0].active,true);
    apply(adult,'end',data);
    assert.equal(current().rides.length,0);
  }
});

test('3.4 • scheduled and direct fares, taxi escrow and single settlement',()=>{
  const {owner,adult,current,apply}=setup();
  let now=20000;
  for(const [service,fare] of Object.entries(catalog.tickets)){
    const before=current().people[owner].coins;
    if(service==='Zity Metro'){
      now=Math.ceil(now/metroSlot)*metroSlot+4500;
      assert.throws(()=>apply(owner,'ticket',{service},now),/platform/);
      apply(owner,'railBook',{from:'central',to:'market'},now);
      apply(owner,'metro',{from:'central',link:'market-central'},now);
    }else apply(owner,'ticket',{service,price:0},now);
    assert.equal(current().people[owner].coins,before-fare);
    assert.throws(()=>apply(owner,'ticket',{service},now+1));
    now+=2000;
  }
  const balance=current().people[adult].coins;
  apply(owner,'job',{role:'Taxi driver',title:'Palm Heights',x:-46,z:675,price:5},now);
  const {id}=current().jobs[0];
  apply(adult,'work',{id},now);
  apply(owner,'work',{id},now);
  assert.equal(current().people[adult].coins,balance+5);
  assert.throws(()=>apply(owner,'work',{id},now));
});

import services from '../src/town/services.json' with {type:'json'};
test('4.1 • each counter stocks its advertised item at the server price',()=>{
 const {apply,current,owner}=setup();
 assert.equal(new Set(services.map(s=>s.name)).size,17);
 for(const {item,cost} of services){
  const p=current().people[owner];
  apply(owner,'buy',{item,price:0});
  assert.equal(current().people[owner].coins,p.coins-cost);
  assert.equal(current().people[owner].items[item],(p.items[item]||0)+1);
 }
});
test('4.2 • rental, supplies, offline collection and buyer-only review',()=>{
 const {apply,current,owner,adult}=setup();
 const lease={title:'Coral Shop',design:'Gallery'};
 apply(owner,'lease',lease);
 assert.throws(()=>apply(owner,'lease',lease));
 apply(owner,'supply',{item:'Cap'});
 apply(owner,'list',{item:'Cap',price:22});
 apply(adult,'order',{id:current().listings[0].id,delivery:true});
 const {id}=current().deliveries[0];
 assert.throws(()=>apply(adult,'deliver',{id}));
 apply(adult,'deliver',{id},36000);
 assert.throws(()=>apply(owner,'deliver',{id}));
 assert.throws(()=>apply(owner,'rate',{id,rating:5}));
 apply(adult,'rate',{id,rating:4});
 assert.throws(()=>apply(adult,'rate',{id,rating:1}));
 assert.equal(current().people[adult].items.Cap,1);
 assert.equal(current().people[owner].stall.sales,22);
});
test('4.3 • four-seat departures, single charge, fare and cycle duration',()=>{
 const {owner,adult,apply,current}=setup();
 let t=20000;
 for(const [service,price] of Object.entries(catalog.attractions)){
  const before=current().people[owner].coins;
  apply(owner,'board',{service,seat:1},t);
  assert.throws(()=>apply(adult,'board',{service,seat:1},t+2));
  apply(adult,'board',{service,seat:2},t+3);
  assert.throws(()=>apply(owner,'board',{service,seat:3},t+4));
  assert.equal(current().people[owner].coins,before-price);
  assert.equal(current().people[adult].pass.start,t+12000);
  assert.equal(current().people[owner].pass.end,t+36000);
  t+=37000;
 }
});

test('4.4 • each town shift pays once from zero coins',()=>{
 for(const [role,tasks] of Object.entries(catalog.shifts)){
  const {owner,apply,current}=setup();
  current().people[owner].coins=0;
  apply(owner,'shift',{role});
  const {id}=current().people[owner].shift;
  assert.throws(()=>apply(owner,'shift',{role,id,task:tasks[2]}));
  for(const task of tasks)apply(owner,'shift',{role,id,task});
  assert.equal(current().people[owner].coins,12);
  assert.throws(()=>apply(owner,'shift',{role,id,task:tasks[2]}));
 }
});

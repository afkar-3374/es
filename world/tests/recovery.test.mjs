import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { store } from '../server/store.mjs';
import { vault } from '../server/vault.mjs';
import { capture, rehearse, reconcile } from '../tools/town-recovery.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };

const profile = {
  op: 'register',
  user: 'migration-test',
  password: 'only-for-tests-149',
  name: 'Resident',
  gender: 'female',
  age: 'adult',
  look: 1,
};
function fixture() {
  const env = {
    SUPABASE_URL: 'https://test.invalid',
    SUPABASE_SECRET_KEY: 'test',
    SUPABASE_PUBLISHABLE_KEY: 'test',
    TOWN_SEAL: randomBytes(32).toString('hex'),
  };
  const f = { env, row: { rev: 0, doc: null }, images: {}, users: new Map(), requests: 0 };
  f.request = async (url, init) => {
    assert.equal(url.hostname, 'test.invalid');
    const path = url.pathname;
    if (path === '/rest/v1/es_state') {
      if (init.method === 'PATCH') {
        assert.equal(url.searchParams.get('rev'), 'eq.' + f.row.rev);
        f.row = JSON.parse(init.body);
      }
      return Response.json([f.row]);
    }
    if (path === '/auth/v1/admin/users') {
      f.requests++;
      const { email, password } = JSON.parse(init.body);
      const user = { id: 'uid' + f.requests, email };
      f.users.set(email, { password, user });
      return Response.json(user);
    }
    if (path === '/auth/v1/token') {
      const { email, password } = JSON.parse(init.body);
      const account = f.users.get(email);
      if (account?.password !== password) return new Response(null, { status: 400 });
      return Response.json({ access_token: 'test', user: account.user });
    }
    if (path === '/auth/v1/logout') return new Response(null, { status: 204 });
    if (path === '/storage/v1/bucket/es-media')
      return Response.json({ public: false, file_size_limit: 65536, allowed_mime_types: ['image/jpeg'] });
    if (path === '/storage/v1/object/list/es-media') return Response.json(Object.keys(f.images).map((name) => ({ name })));
    if (path.startsWith('/storage/v1/object/es-media/')) {
      f.images[path.split('/').at(-1)] = init.body;
      return Response.json({});
    }
    if (path.startsWith('/storage/v1/object/authenticated/es-media/')) return new Response(f.images[path.split('/').at(-1)]);
    throw Error('Unexpected path');
  };
  f.open = () => store(':memory:', env, f.request);
  f.snapshot = () => vault(env.TOWN_SEAL).open(f.row.doc, f.row.rev);
  return f;
}

test('6.1 • username migration requires proof, preserves resident ID and never repeats the grant', async () => {
  const f = fixture();
  let db = await f.open();
  const id = db.session(await db.auth(profile));
  db.close();
  f.env.TOWN_AUTH = 'supabase';
  db = await f.open();
  const login = { ...profile, op: 'login' };
  await assert.rejects(db.auth({ ...login, password: 'wrong-password' }));
  assert.equal(f.requests, 0);
  const tokens = await Promise.all([db.auth(login), db.auth(login)]);
  assert.equal(f.requests, 1);
  assert.deepEqual(tokens.map((token) => db.session(token)).filter(Boolean), [id]);
  assert.equal(f.snapshot().logins[0].hash, '');
  await assert.rejects(db.auth(profile));
  db.close();
  db = await f.open();
  const token = await db.auth(login);
  assert.equal(db.session(token), id);
  assert.equal(db.read(id).me.coins, 5000);
  assert.equal(Object.keys(db.data.people).length, 1);
  assert.ok(!JSON.stringify(db.read(id)).includes('@residents.'));
  await assert.rejects(db.auth({ ...login, password: 'bad-password' }));
  db.close();
});

test('6.1 • sealed backup includes private photos and survives isolated migration and restart', async () => {
  const f = fixture();
  f.env.TOWN_AUTH = 'supabase';
  const db = await f.open();
  const id = db.session(await db.auth(profile));
  const style = catalog.styles[0];
  await db.action(id, { op: 'reserve', plot: 1 });
  await db.action(id, { op: 'claim', plot: 1, title: 'Home', style });
  const jpeg = Buffer.from([255, 216, 0, 255, 217]);
  await db.action(id, {
    op: 'decorate',
    plot: 1,
    title: 'Photo',
    style,
    wall: '#ffffff',
    floor: '#112233',
    fabric: '#445566',
    layout: 0,
    access: 'private',
    photo: 'data:image/jpeg;base64,' + jpeg.toString('base64'),
  });
  const other = db.session(await db.auth({ ...profile, user: 'second-user', name: 'Second' }));
  const photo = db.data.homes[1].photo;
  await assert.rejects(db.media(other, photo));
  assert.deepEqual(await db.media(id, photo), jpeg);
  const rev = db.rev;
  db.close();
  const backup = await capture(f.env, f.request);
  assert.ok(!JSON.stringify(backup).includes(profile.user));
  assert.deepEqual(await rehearse(backup, f.env), {
    revision: rev,
    accounts: 2,
    linked: 2,
    coins: 10000,
    homes: 1,
    vehicles: 2,
    businesses: 0,
    media: 1,
  });
  assert.equal(f.row.rev, rev);
  await assert.rejects(rehearse({ ...backup, rev: rev + 1 }, f.env));
  const snapshot = f.snapshot();
  snapshot.state.homes[1].owner = 'absent';
  assert.throws(() => reconcile(snapshot, f.images), /ownership/);
  delete f.images[photo];
  await assert.rejects(capture(f.env, f.request), /photo absent/);
});

test('6.2 • report privacy, authorization, revocation, audit and restore across a sealed restart', async () => {
  const f = fixture();
  f.env.TOWN_ADMIN_IDS = 'es000001';
  let db = await f.open();
  const register = async (user) => db.auth({ ...profile, user, name: user });
  const operator = db.session(await register('operator'));
  const by = db.session(await register('reporter'));
  const token = await register('reported'),
    target = db.session(token);
  assert.ok(!db.isStaff(operator), 'an unissued ID cannot gain privileges at registration');
  db.close();
  db = await f.open();
  assert.ok(db.isStaff(operator));
  await assert.rejects(db.action(by, { op: 'report', to: by, body: 'self' }));
  await db.action(by, { op: 'report', to: target, body: 'confidential reason' });
  const issue = db.read(operator).moderation.pending[0];
  assert.equal(issue.by, by);
  assert.equal(db.read(by).myReports[0].closed, false);
  for (const id of [by, target, 'guest000000000000']) {
    assert.equal(db.read(id).moderation, undefined);
    assert.ok(!JSON.stringify(db.read(id)).includes('confidential reason'));
  }
  const action = { op: 'review', caseId: issue.id, decision: 'suspend', note: 'private decision' };
  await assert.rejects(db.action(by, { ...action, actor: operator }), /Operator access/);
  assert.ok(db.session(token));
  await db.action(operator, action);
  assert.equal(db.session(token), undefined);
  await assert.rejects(db.action(operator, action), /Already reviewed/);
  await assert.rejects(db.action(target, { op: 'space' }), /suspended/);
  await assert.rejects(db.auth({ ...profile, op: 'login', user: 'reported' }), /suspended/);
  assert.equal(db.read(by).myReports[0].closed, true);
  assert.ok(!JSON.stringify(db.read(by)).includes('private decision'));
  const archive = await capture(f.env, f.request);
  assert.equal((await rehearse(archive, f.env)).accounts, 3);
  db.close();
  db = await f.open();
  assert.ok(db.suspended(target));
  await db.action(operator, { ...action, decision: 'lift', note: 'appeal resolved' });
  assert.equal(db.read(operator).moderation.history.length, 2);
  assert.equal(db.session(token), undefined);
  assert.equal(db.session(await db.auth({ ...profile, op: 'login', user: 'reported' })), target);
  await db.action(operator, { op: 'report', to: target, body: 'separate report' });
  await assert.rejects(
    db.action(operator, { ...action, decision: 'dismiss', caseId: db.data.reports.at(-1).id }),
    /Another operator/,
  );
  db.close();
});
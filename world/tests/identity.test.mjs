import test from 'node:test';
import assert from 'node:assert/strict';
import { store } from '../server/store.mjs';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { relay } from '../server/live.mjs';
import { EventEmitter } from 'node:events';
const form = { user: 'sample.1', password: 'sample-pass-123', name: 'മഴ', gender: 'female', age: 'under18', look: 8191, op: 'register' };
test('persistent sign-in, privacy, account uniqueness, profile update and sign out', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'es-test-'));
  const path = join(dir, 'test.sqlite');
  let db = await store(path);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const token = await db.auth(form);
  const id = db.session(token);
  assert.equal(id, 'es000001');
  assert.equal(db.read(id).me.look, 8191);
  assert.equal(db.read(id).me.founder, true);
  assert.equal(db.read('guest').people[0].gender, undefined);
  assert.equal(db.read('guest').people[0].age, undefined);
  assert.equal(db.read('guest').me, null);
  await assert.rejects(db.auth(form));
  await assert.rejects(db.auth({ ...form, op: 'login', password: 'wrong-password' }));
  await db.action(id, { op: 'profile', name: 'Rain', job: 'Musician', look: 4096, tint: '#212233', age: 'adult' });
  await assert.rejects(db.action(id, { op: 'register' }));
  await assert.rejects(db.action('guest', { op: 'profile' }));
  db.logout(token);
  assert.ok(!db.session(token));
  db.close();
  db = await store(path);
  const other = await db.auth({ ...form, op: 'login' });
  assert.equal(db.session(other), id);
  const p = db.read(id).me;
  assert.deepEqual([p.name, p.look, p.job, p.age], ['Rain', 4096, 'Musician', 'under18']);
  assert.equal(db.read('guest').people[0].name, 'Rain');
});
test('human-only relay binds profile and avatar to server session and drops departed players', async (t) => {
  const db = await store(':memory:');
  t.after(() => db.close());
  const a = db.session(await db.auth(form)),
    b = db.session(db.guest());
  const sent = [];
  const stream = new EventEmitter();
  stream.write = (raw) => sent.push(JSON.parse(raw.slice(6)));
  const live = relay(db);
  live.join(b, stream);
  live.push(a, { event: 's', payload: { p: [11450, 42, 150], i: 'imposter', l: 3, n: 'spoof' } });
  assert.equal(sent.length, 2);
  assert.equal(sent[1].payload.i, a);
  assert.equal(sent[1].payload.l, form.look);
  assert.equal(sent[1].payload.n, form.name);
  live.drop(a);
  assert.equal(sent.at(-1).event, 'bye');
});
test('no scripted people or driver spawns on the main scene, minimap, café or lobby', () => {
  for (const file of ['App.tsx', 'ui/Minimap.tsx', 'ui/Intro.tsx', 'world/Interior.tsx', 'world/Cafe.tsx']) {
    const text = readFileSync('src/' + file, 'utf8');
    assert.doesNotMatch(text, /\b(Bots|BOTS|botPose|Receptionist|Barista|Pedestrians|Traffic|CabUi|PosePreview|Meera|Anu)\b/);
  }
});

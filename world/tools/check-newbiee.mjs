import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const url = 'http://127.0.0.1:' + server.address().port;
try {
  const residents = [];
  for (const name of ['Asha', 'Nila']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url + '/api/health');
    const user = await page.evaluate(async (name) => {
      const auth = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op: 'register',
          user: name,
          name,
          look: 3,
          age: 'adult',
          gender: 'private',
          password: 'disposable-local-test',
        }),
      }).then((r) => r.json());
      const profile = await fetch('/newbiee/api/state').then((r) => r.json());
      if (!auth.me || profile.id !== auth.id) throw Error('Identity lost');
      return auth.id;
    }, name);
    residents.push({ page, user });
  }
  const [a, b] = residents;
  for (const [player, path] of [
    [a, '/api/live'],
    [a, '/newbiee/api/live'],
    [b, '/newbiee/api/live'],
  ]) {
    await player.page.evaluate(
      (path) =>
        new Promise((resolve, reject) => {
          const events = (window.events = new EventSource(path));
          window.packets = [];
          events.onmessage = (e) => window.packets.push(JSON.parse(e.data));
          events.onopen = () => resolve(true);
          events.onerror = () => reject(Error('live failed'));
        }),
      path,
    );
  }

  const post = (player, path, body) =>
    player.page.evaluate(
      async ([path, body]) => {
        const res = await fetch('/newbiee/api/' + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        return { ok: res.ok, data: await res.json() };
      },
      [path, body],
    );
  const at = (player, x, z, joinable = true, gesture = '') =>
    post(player, 'signal', { event: 's', payload: { p: [x, 0, z], m: 0, joinable, gesture } });
  const find = () => post(a, 'find', { to: b.user });
  await at(a, 0, 0);
  await at(b, 1476, 1754);
  assert.equal((await find()).data.x, 1476);
  await at(b, 1476, 1754, false);
  assert.equal((await find()).ok, false);
  await post(b, 'signal', { event: 'c', payload: { t: 'far' } });
  await at(a, 1478, 1754);
  await post(b, 'signal', { event: 'c', payload: { t: 'near' } });
  await a.page.waitForFunction(() => window.packets.some((v) => v.event === 'c' && v.payload.t === 'near'));
  assert.equal(
    await a.page.evaluate(() => window.packets.some((v) => v.event === 'c' && v.payload.t === 'far')),
    false,
  );
  const step = (step) => post(b, 'action', { op: 'errand', job: 'welcome', command: 'step', step });
  assert((await post(b, 'action', { op: 'errand', command: 'start', job: 'welcome' })).ok);
  assert.equal((await step(0)).ok, false);
  for (const [i, x, z, g] of [
    [0, 1476, 1754, 'Wave'],
    [1, 1487, 1754, 'Laugh'],
    [2, 1497, 1749, 'Dance'],
  ]) {
    if (i) await new Promise((resolve) => setTimeout(resolve, 1250));
    await at(b, x, z, true, g);
    assert((await step(i)).ok);
    assert.equal((await step(i)).ok, false);
  }
  assert((await post(b, 'action', { op: 'city', task: 'vote', to: a.user })).ok);
  const read = (p, path) => p.evaluate(async (path) => fetch(path + '/api/state').then((r) => r.json()), path);
  assert.equal((await read(a.page, '/newbiee')).city.ballots[a.user], 1);
  assert.equal((await read(a.page, '')).city.ballots[a.user], undefined);
  assert.equal((await read(b.page, '')).me.coins, 5000);
  assert.equal((await read(b.page, '/newbiee')).me.coins, 35);
  console.log(
    'Two Chrome profiles verified account continuity, simultaneous streams, instant Find and opt-out, near/far chat, gesture-validated tasks, shared vote and isolated wallets.',
  );
} finally {
  await browser.close();
  server.close();
  db.close();
}

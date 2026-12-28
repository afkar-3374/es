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
  for (const path of ['/api/live', '/newbiee/api/live']) {
    await a.page.evaluate(
      (path) =>
        new Promise((resolve, reject) => {
          const events = (window.events = new EventSource(path));
          events.onopen = () => resolve(true);
          events.onerror = () => reject(Error('live failed'));
        }),
      path,
    );
  }
  for (const body of [
    { op: 'city', task: 'vote', to: a.user },
    { op: 'city', task: 'deposit', amount: 100 },
  ]) {
    const ok = await b.page.evaluate(
      async (body) =>
        (
          await fetch('/newbiee/api/action', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          })
        ).ok,
      body,
    );
    assert(ok);
  }
  const read = (p, path) => p.evaluate(async (path) => fetch(path + '/api/state').then((r) => r.json()), path);
  assert.equal((await read(a.page, '/newbiee')).city.ballots[a.user], 1);
  assert.equal((await read(a.page, '')).city.ballots[a.user], undefined);
  assert.equal((await read(b.page, '')).me.coins, 5000);
  assert.equal((await read(b.page, '/newbiee')).me.coins, 4900);
  console.log(
    'Two Chrome profiles verified account continuity, simultaneous streams, shared vote and isolated wallets.',
  );
} finally {
  await browser.close();
  server.close();
  db.close();
}

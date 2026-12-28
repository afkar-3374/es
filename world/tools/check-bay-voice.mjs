import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const errors = [];
const pages = [];
const tap = async (p, name) => {
  console.log(name);
  await p.getByRole('button', { name, exact: typeof name === 'string' }).dispatchEvent('click');
};
const ids = [],
  tokens = [];
try {
  for (const name of ['Luna', 'Mira']) {
    const t = await db.auth({
      op: 'register',
      user: name,
      name,
      password: 'disposable-only',
      age: 'adult',
      gender: 'private',
      look: 3,
    });
    tokens.push(t);
    ids.push(db.session(t));
    await db.preview.prepare(db.session(t));
  }
  const [a, b] = ids;
  const r = db.preview;
  await r.action(a, { op: 'friend', to: b });
  await r.action(b, { op: 'friend', to: a });
  await r.action(a, { op: 'group', title: 'Sailors' });
  const group = r.read(a).groups[0].id;
  await r.action(a, { op: 'inviteGroup', to: b, group });
  await r.action(b, { op: 'joinGroup', group });
  for (const token of tokens) {
    const p = await browser.newPage({ viewport: { width: 900, height: 660 }, deviceScaleFactor: 0.45 });
    pages.push(p);
    await p.context().addCookies([{ name: 'es_session', value: token, url }]);
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.text().includes('[voice]')) console.log(m.text().slice(0, 75));
    });
    await p.goto(url + 'newbiee/?debug=1');
    await p.locator('.entry .accent:enabled').click();
    await tap(p, 'Friends');
    await p
      .locator('summary')
      .first()
      .evaluate((el) => el.click());
    await tap(p, /Sailors/);
    await tap(p, 'Join Sailors voice');
    await p.getByRole('button', { name: /Mute microphone/ }).waitFor();
  }
  await Promise.all(pages.map((p, i) => p.waitForFunction((id) => window.esVoice.connected(id), ids[1 - i])));
  console.log('Both group voice streams connected');
  await pages[0].evaluate(() => bayGo(100, 8));
  await pages[1].waitForFunction((id) => !window.esVoice.connected(id), a);
  console.log('Group audio disconnected at distance');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
  db.close();
}

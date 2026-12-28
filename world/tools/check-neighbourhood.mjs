import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const root = '../../Phase16/';
await mkdir(root, { recursive: true });
const real = Date.now,
  offset = Date.parse('2026-12-28T12:30:00+05:30') - real();
Date.now = () => real() + offset;
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const errors = [];
try {
  const roster = [];
  for (const user of ['RiverGuest', 'PalmGuest']) {
    const token = await db.auth({
      op: 'register',
      user,
      name: user,
      look: 2,
      password: 'test-local-only',
      age: 'private',
      gender: 'private',
    });
    const p = await b.newPage({
      viewport: { width: 1080, height: 660 },
      deviceScaleFactor: 0.64,
      serviceWorkers: 'block',
    });
    await p.context().addCookies([{ name: 'es_session', value: token, url }]);
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(75000);
    await p.goto(url + '?debug=1&quality=fast&time=12:30', { waitUntil: 'domcontentloaded' });
    await p.locator('.fair-enter:enabled').click();
    await p.waitForFunction(() => !!window.esScene?.getObjectByName('Street café'));
    await p.evaluate(() => document.exitPointerLock?.());
    roster.push(
      await p.evaluate(() => esScene.getObjectByName('Neighbourhood central').children.map((o) => o.name)),
    );
    console.log(user, roster.at(-1));
    await p.evaluate(() => {
      esWorld.freeCam = { at: esWorld.player.clone().set(-23.6, 2.3, 25.4), pitch: -0.31, yaw: -1.43 };
    });
    await p.waitForTimeout(700);
    await p.screenshot({ path: root + user + '.jpg' });
    await p.evaluate(() => esScene.getObjectByName('Guide Amina').userData.interact.onUse());
    await p.locator('.chat-line').waitFor();
    assert.match(await p.locator('.neighbours').innerText(), /New face/);
    if (roster.length === 1) {
      await p.getByRole('button', { name: 'Family', exact: true }).click();
      await p.locator('.neighbours').filter({ hasText: 'Acquaintance' }).waitFor();
    }
  }
  assert.deepEqual(roster[0], roster[1]);
  assert.deepEqual(errors, []);
  console.log('Shared lunch roster, café and separate social records passed');
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

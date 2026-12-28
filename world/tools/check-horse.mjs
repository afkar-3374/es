import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const errors = [];
async function enter(user, touch, initialLook = 1) {
  const token = await db.auth({
    op: 'register',
    user,
    password: 'isolated-test-only',
    name: user,
    look: initialLook,
    age: 'under18',
    gender: 'private',
  });
  const p = await browser.newPage({
    viewport: { width: 840, height: 560 },
    deviceScaleFactor: 0.55,
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.68,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(120000);
  p.on('response', async (r) => {
    if (r.url().endsWith('/action') && r.status() >= 400)
      console.log('Action failed', await r.text().catch(() => ''));
  });
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on('console', (m) => {
    if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await p.goto(url + '?debug=1&quality=fast&time=16:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.fair-enter').click({ timeout: 120000 });
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id: db.session(token) };
}
try {
  const [rider, watcher] = await Promise.all([enter('rider13', false), enter('watcher13', false)]);
  console.log('two profiles ready');
  await Promise.all(
    [rider, watcher].map(async ({ p }) => {
      await p.locator('.wild-launch').click();
      await p.locator('.wild-panel button').filter({ hasText: 'Orchard pasture' }).click();
      await p.waitForFunction(() => Math.abs(esWorld.player.x - 586) < 3);
    }),
  );
  const p = rider.p;
  await p.locator('.wild-launch').click();
  await p.getByRole('button', { name: 'Farm', exact: true }).click();
  await p.getByRole('button', { name: 'Saddle horse' }).click();
  await p.locator('.board-vehicle').click();
  await p.waitForFunction(() => esWorld.vehicle?.horse && esWorld.vehicle.ridden);
  await watcher.p.waitForFunction(
    () => [...esPeers.values()].some((p) => p.vehicle?.horse && p.vehicle.ridden),
    null,
    { timeout: 60000 },
  );
  console.log('rider seen on horse by second resident');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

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
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const dir = '../../Town22/';
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 2,
    password: 'offline-test-town',
    gender: 'private',
    age: 'adult',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1000, height: 670 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 0.75,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && /Shader|WebGL/.test(m.text())) {
      console.error(m.text().slice(0, 220));
      errors.push(m.text());
    }
  });
  p.on('response', async (r) => {
    if (r.url().endsWith('/api/action') && !r.ok()) console.log('Error', await r.text());
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  const click = async (l) => {
    console.log(name, String(l).slice(-80));
    await (touch ? l.tap() : l.click());
  };
  const tap = (n) => click(p.getByRole('button', { name: n, exact: true }));
  const shot = (key) => p.screenshot({ path: dir + name + '-' + key + '.jpg' });
  await p.goto(url + 'newbiee/?debug=1&quality=fast&time=09:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor();
  await shot('welcome');
  await click(p.locator('.fair-enter:enabled'));
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  await p.waitForFunction(() => esScene.getObjectByName('Aurora Quay'));
  await p.waitForTimeout(2000);
  console.log(await p.evaluate(() => esWorld.player.toArray()));
  await shot('quay');
  return { p, id, tap, click, shot };
}
const mobile = process.argv.includes('--mobile');
try {
  const { p, id, tap, click, shot } = await enter(mobile ? 'Touch' : 'Quay', mobile);
  await click(p.locator('.tasks-launch'));
  await shot('tasks');
  await click(p.getByRole('button', { name: /Welcome crew/ }));
  await p.locator('.route-hint').waitFor();
  await shot('route');
  for (const [index, x, z, move] of [
    [0, 1476, 1754, 'Wave'],
    [1, 1487, 1754, 'Laugh'],
    [2, 1497, 1749, 'Dance'],
  ]) {
    await p.evaluate(
      ([x, z]) => {
        esWorld.dismountAt = esWorld.player.clone().set(x, 0.2, z);
      },
      [x, z],
    );
    await p.getByText('Tap ' + move + ' below').waitFor();
    await p.waitForTimeout(1300);
    await tap(move);
    await p
      .locator(index === 2 ? '.tasks-launch' : '.route-hint')
      .filter(index === 2 ? {} : { hasText: index + 2 + '/3' })
      .waitFor();
  }
  assert.equal(db.preview.read(id).me.coins, 35);
  assert.equal(db.read(id).me.coins, 5000);
  await shot('paid');
  for (const name of ['Punch', 'Cry', 'Love', 'High five']) await tap(name);
  await tap('Open phone');
  await shot('menu');
  await tap('Close phone');
  const remote = await browser.newPage();
  await remote.goto(url + 'api/health');
  await remote.evaluate(async () => {
    await fetch('/newbiee/api/state');
    const s = (window.connection = new EventSource('/newbiee/api/live'));
    await new Promise((resolve) => (s.onopen = resolve));
    const send = () =>
      fetch('/newbiee/api/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 's', payload: { n: 'Guest', p: [-16, 0, 22], m: 0, joinable: true } }),
      });
    await send();
    setInterval(send, 1500);
  });
  await p.bringToFront();
  await p.locator('.people').filter({ hasText: 'Find · 1' }).waitFor();
  await tap('Find players');
  await p.waitForFunction(() => Math.hypot(esWorld.player.x + 16, esWorld.player.z - 22) < 3);
  await p.waitForTimeout(1800);
  await shot('find');
  console.log('One click across the map landed beside the other visitor.');
  await remote.close();
  assert.deepEqual(errors, []);
  console.log('Welcome crew paid once, original wallet unchanged and reactions passed');
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) {
      console.log((await p.locator('body').innerText()).slice(-420));
      await p.screenshot({ path: dir + (mobile ? 'mobile' : 'desktop') + '-fail.jpg' });
    }
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

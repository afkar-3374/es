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
    deviceScaleFactor: 1,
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
  await p.locator('.entry button').first().waitFor();
  await shot('welcome');
  await click(p.locator('.entry .accent:enabled'));
  await p.locator('header').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  await p.waitForFunction(() => bay.entered);
  await p.waitForTimeout(2000);
  console.log(await p.evaluate(() => [bay.x, bay.z]));
  await shot('quay');
  return { p, id, tap, click, shot };
}
const mobile = process.argv.includes('--mobile');
try {
  const { p, id, tap, click, shot } = await enter(mobile ? 'Touch' : 'Quay', mobile);
  if (!process.argv.includes('--social')) {
    await click(p.locator('.gold'));
    await shot('tasks');
    await click(p.getByRole('button', { name: /Welcome crew/ }));
    await p.locator('.guide').waitFor();
    await shot('route');
    for (const [index, x, z, move] of [
      [0, 1476, 1754, 'Wave'],
      [1, 1487, 1754, 'Laugh'],
      [2, 1497, 1749, 'Dance'],
    ]) {
      await p.evaluate(
        ([x, z]) => {
          bayGo(x - 1480, z - 1700);
        },
        [x, z],
      );
      await p.getByText('Tap ' + move, { exact: false }).waitFor();
      await p.waitForTimeout(1300);
      await tap(move);
      await p
        .locator(index === 2 ? '.gold' : '.guide')
        .filter(index === 2 ? { hasText: '35' } : { hasText: index + 2 + '/3' })
        .waitFor();
    }
    assert.equal(db.preview.read(id).me.coins, 35);
    assert.equal(db.read(id).me.coins, 5000);
    await shot('paid');
    for (const name of ['Punch', 'Cry', 'Love', 'High five']) await tap(name);
    await tap('Style');
    await click(p.getByRole('button', { name: /Lagoon/ }));
    await p.getByText('Wearing').waitFor();
    assert.equal(db.preview.read(id).me.coins, 0);
    await tap('Close');
  }
  const remote = await browser.newPage();
  await remote.goto(url + 'api/health');
  await remote.evaluate(async () => {
    await fetch('/newbiee/api/state');
    const s = (window.connection = new EventSource('/newbiee/api/live'));
    await new Promise((resolve) => (s.onopen = resolve));
    window.received = [];
    s.onmessage = (e) => window.received.push(JSON.parse(e.data));
    const send = () =>
      fetch('/newbiee/api/signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 's',
          payload: { n: 'Guest', h: 3.14, l: 4, p: [1580, 0, 1708], m: 0, joinable: true },
        }),
      });
    await send();
    setInterval(send, 1500);
  });
  await p.bringToFront();
  await p.locator('header b').filter({ hasText: '1' }).waitFor();
  await tap('Find');
  await p.waitForFunction(() => Math.hypot(bay.x - 100, bay.z - 8) < 3);
  await p.waitForTimeout(1800);
  await p.locator('.chat').filter({ hasText: '1' }).waitFor();
  await shot('find');
  await tap('Punch');
  await remote.waitForFunction(() => received.some(({ payload: p }) => p?.gesture === 'Punch' && p.strikeTarget));
  console.log('Aimed punch reached the other profile');
  console.log('One click across the map landed beside the other visitor.');
  await tap('Chat');
  await p.getByLabel('Nearby message').fill('Hello from the pier');
  await tap('Send');
  await p
    .locator('aside')
    .getByText(/Hello from the pier/)
    .waitFor();
  await remote.waitForFunction(() => received.some(({ payload: p }) => p?.t === 'Hello from the pier'));
  await remote.close();
  await p.evaluate(() => bayGo(14, 44.5));
  await tap('Sit down');
  await tap('Stand up');
  await p.evaluate(() => {
    const stops = [
      [-20, 62],
      [-101, -14],
      [34, -61],
      [101, 30],
    ];
    const next = Math.ceil(Date.now() / 24000) % 4;
    bayGo(...stops[next]);
  });
  await tap('Board Skyline Loop');
  await p.waitForFunction(() => bay.ride);
  await p.locator('.use').filter({ hasText: 'Next' }).waitFor();
  await shot('skyline');
  await click(p.locator('.use').filter({ hasText: 'Exit' }));
  await p.waitForFunction(() => !bay.ride);
  console.log('Chat, bench, boarding, ride and exit passed');
  assert.deepEqual(errors, []);
  if (!process.argv.includes('--social'))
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

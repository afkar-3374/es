// Run after a local build. Two disposable residents and an in-memory authority.
import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';

const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function resident(user, hasTouch) {
  const token = await db.auth({
    op: 'register',
    user,
    name: user,
    look: 1,
    password: 'only-for-tests-149',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  await db.action(id, { op: 'garage', kind: 'bike', plate: 'ZITY', paint: '#20a497' });
  const page = await browser.newPage({
    viewport: hasTouch ? { width: 667, height: 375 } : { width: 1000, height: 560 },
    hasTouch,
    serviceWorkers: 'block',
    deviceScaleFactor: 0.75,
  });
  await page.context().addCookies([{ name: 'es_session', value: token, url }]);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 90));
  });
  await page.goto(url + '/?debug=1&quality=fast&cam=0,60', { waitUntil: 'domcontentloaded' });
  await page.locator('.fair-enter').click({ timeout: 60000 });
  await page.locator('.hud').waitFor();
  console.log(user, 'ready');
  await page.evaluate(() => document.exitPointerLock?.());
  return { page, id };
}
async function phone(page, app) {
  await page.evaluate((app) => dispatchEvent(new CustomEvent('town-phone', { detail: { app } })), app);
}
try {
  const { page: a, id: driver } = await resident('Maya', true);
  const { page: b, id: second } = await resident('Asha', false);
  await a.waitForFunction((id) => esPeers.has(id), second);
  if (!process.env.TOUR_ONLY) {
    await a.evaluate(() => esRide.call('bike'));
    await a.locator('.board-vehicle').tap();
    await a.selectOption('.drive-nav select', 'market');
    await a.waitForFunction(() => esScene.getObjectByName('Driver seat')?.children[0].visible);
    assert.ok(
      await a.evaluate(() => {
        const panel = document.querySelector('.trip-controls').getBoundingClientRect();
        return (
          panel.top > innerHeight / 2 &&
          [...document.querySelectorAll('.drive-key')].every((btn) => {
            const r = btn.getBoundingClientRect();
            return r.right <= panel.left || r.left >= panel.right || r.top >= panel.bottom;
          })
        );
      }),
    );
    await b.waitForFunction((id) => esPeers.get(id)?.vehicle?.ridden, driver);
    const res = await a.request.post(url + '/api/action', { data: { op: 'ride', to: second } });
    assert.ok(res.ok());
    await phone(b, 'Taxi');
    await b.getByText('Accept passenger seat', { exact: true }).first().click();
    await phone(b, '');
    await a.waitForFunction((id) => esPeers.get(id)?.driver && esPeers.get(id)?.mode === 1, second);
    await a.waitForFunction((id) => {
      const rider = esScene.getObjectByName('Player ' + id),
        v = esWorld.vehicle;
      return rider?.visible && Math.abs(Math.hypot(rider.position.x - v.x, rider.position.z - v.z) - 0.72) < 0.015;
    }, second);
    console.log('Passenger on rear cushion, touch controls clear');
    await a.locator('.trip-exit').tap();
    await b.waitForFunction(async () => !(await (await fetch('/api/state')).json()).rides.length, null, {
      polling: 500,
    });
  }
  console.log('Opening ride selection');
  for (const page of [a, b]) await phone(page, 'Tickets');
  await a.getByRole('button', { name: 'Seat 1', exact: true }).tap();
  await b.getByRole('button', { name: 'Seat 2', exact: true }).click();
  console.log('Boarded');
  assert.equal(db.read(driver).me.pass.start, db.read(second).me.pass.start);
  for (const [page, other, x] of [
    [a, second, 0.48],
    [b, driver, -0.48],
  ]) {
    await page.waitForFunction(
      ([id, x]) => {
        const s = esWorld.seat,
          p = esScene.getObjectByName('Player ' + id);
        if (!s?.car || !p?.visible || Date.now() < s.attraction.start + 300) return false;
        const local = s.car.worldToLocal(p.position.clone());
        return local.distanceTo(new esTHREE.Vector3(x, 0.72, -0.56)) < 0.015;
      },
      [other, x],
    );
  }
  assert.deepEqual(errors, []);
  console.log('Both profiles see separate seats on the moving Sky Wheel');
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

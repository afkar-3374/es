import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = process.env.CHECK_PUBLIC || 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 95));
  });
  const resident = !process.env.CHECK_PUBLIC && !!process.env.RESIDENT;
  if (resident) {
    const token = await db.auth({
      op: 'register',
      user: 'Anu',
      name: 'Anu',
      look: 2,
      password: 'local-mobile-only',
      age: 'adult',
      gender: 'private',
    });
    await db.action(db.session(token), { op: 'garage', kind: 'bike', paint: '#037154', plate: 'MOBILE' });
    await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  }
  await p.goto(url + '?debug=1&quality=fast', { waitUntil: 'domcontentloaded', timeout: 60000 });
  const shot = async (name) => {
    await p.waitForTimeout(450);
    await p.screenshot({ path: '/tmp/mobile-' + name + '.jpg', quality: 86 });
  };
  await p
    .locator(resident ? '.es-access button' : '.es-tabs')
    .first()
    .waitFor({ timeout: 90000 });
  await shot('entry');
  await p.locator('.fair-enter').tap({ timeout: 60000 });
  await p.locator('.hud').waitFor();
  async function controls() {
    const problems = await p.evaluate(() => {
      const result = [];
      const controls = [
        ...document.querySelectorAll(
          '.hud button,.minimap,.walk-actions button,.chat-open,.drive-key,.board-vehicle,.trip-controls button,.drive-nav select',
        ),
      ];
      for (const el of controls) {
        const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
        if (!width || !height) continue;
        const middle = document.elementFromPoint(left + width / 2, top + height / 2);
        if (!el.contains(middle) || left < 0 || right > innerWidth + 1 || top < 0 || bottom > innerHeight + 1)
          result.push(el.className + ' ' + el.innerText);
      }
      return result;
    });
    assert.deepEqual(problems, []);
  }
  await shot('walk');
  await controls();
  await p.locator('.chat-open').tap();
  await p.locator('.chat-form input').fill('Test');
  await p.getByRole('button', { name: 'Close chat' }).tap();
  await p.locator('.chat-form').waitFor({ state: 'hidden' });
  assert.equal(await p.locator('.rotate').count(), 0);
  await p.locator('.es-launch').tap();
  await p.locator('.z-home').waitFor();
  await shot('phone');
  await p.getByRole('button', { name: 'Explore', exact: true }).tap();
  const map = p.locator('details').filter({ hasText: 'Island map' });
  await map.locator('summary').tap();
  await map.locator('svg').scrollIntoViewIfNeeded();
  assert.equal(await map.locator('polyline[stroke="#ffad31"]').count(), 8);
  assert.equal(await map.locator('circle[fill="#15505a"]').count(), 16);
  await shot('highways');
  await p.getByRole('button', { name: 'Back to apps' }).tap();
  await p.getByRole('button', { name: 'Search apps' }).tap();
  await p.getByRole('searchbox').fill('ride');
  await p.getByRole('button', { name: 'Rides', exact: true }).tap();
  await p.locator('.ticket-map').waitFor();
  await shot('tickets');
  await p.getByRole('button', { name: 'Back to apps' }).tap();
  await p.getByRole('button', { name: 'Close phone' }).tap();
  await p.evaluate(() => esRide.call('bike'));
  await p.locator('.board-vehicle').waitFor();
  await shot('board');
  await controls();
  await p.locator('.board-vehicle').tap();
  await p.locator('.trip-controls').waitFor();
  await shot('drive');
  await controls();
  await p.setViewportSize({ width: 320, height: 568 });
  await shot('drive-small');
  await controls();
  await p.locator('.trip-exit').tap();
  await p.locator('.es-launch').tap();
  await shot('small');
  for (const size of [
    { width: 360, height: 740 },
    { width: 568, height: 320 },
    { width: 844, height: 390 },
  ]) {
    await p.setViewportSize(size);
    await p.waitForTimeout(400);
    const layout = await p.locator('.z-home main').evaluate((el) => {
      const dock = el.querySelector('.z-dock').getBoundingClientRect();
      return el.scrollWidth <= el.clientWidth + 1 && dock.bottom <= innerHeight + 1;
    });
    assert.ok(layout, JSON.stringify(size));
  }
  await p.setViewportSize({ width: 667, height: 375 });
  await shot('wide');
  await p.getByRole('button', { name: 'Close phone' }).tap();
  await shot('wide-walk');
  await controls();
  assert.deepEqual(errors, []);
  console.log(
    resident ? 'Resident' : 'Visitor',
    'touch phone, chat, rides, boarding, driving, exit and rotation passed',
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

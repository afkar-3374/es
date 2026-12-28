import { mkdir } from 'node:fs/promises';
await mkdir('../../Transit', { recursive: true });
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
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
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
    viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 680 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.68,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(120000);
  p.on('response', async (r) => {
    if (r.url().endsWith('/action') && r.status() >= 400) console.log('Action failed', await r.text().catch(() => ''));
  });
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on('console', (m) => {
    if (m.text().startsWith('hit ')) console.log(m.text());
    if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await p.goto(url + '?debug=1&quality=fast&time=16:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.fair-enter').click({ polling: 60, timeout: 120000 });
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id: db.session(token) };
}
try {
  const [a, b] = await Promise.all([enter('actors01', false), enter('actors02', true)]);
  const shot = (p, file) => p.screenshot({ path: '../../Transit/' + file + '.png' });
  const see = (p, move) =>
    p.waitForFunction((name) => [...esPeers.values()].some((q) => q.gesture === name), move, {
      polling: 60,
      timeout: 12000,
    });
  await shot(b.p, 'touch');
  await shot(a.p, 'desktop');
  console.log('profiles ready');
  await Promise.all(
    [a, b].map(({ p }, i) =>
      p.evaluate((i) => {
        esWorld.dismountAt = esWorld.player.clone().set(-16, 0.12, 22 - i * 1.15);
        esWorld.arrivalYaw = i ? Math.PI : 0;
      }, i),
    ),
  );
  await Promise.all(
    [a, b].map(({ p }) =>
      p.waitForFunction(
        () =>
          !esWorld.dismountAt &&
          [...esPeers.values()].some((q) => Math.abs(q.x + 16) < 0.3 && Math.abs(q.z - esWorld.player.z) < 1.45),
      ),
    ),
  );
  await a.p.locator('.care-pill').click();
  await a.p.getByText('Signal nearby players').click();
  await a.p.getByText('SOS sent', { exact: false }).first().waitFor({ state: 'visible', timeout: 10000 });
  await b.p.locator('.care-pill').tap();
  await b.p.locator('.health-panel .aid').first().tap();
  await a.p.waitForFunction(() => !document.querySelector('.care-hint')?.innerText.includes('SOS sent'));
  console.log('Shared rescue passed');
  await a.p.keyboard.down('w');
  await a.p.waitForTimeout(1650);
  await a.p.keyboard.up('w');
  const gap = await a.p.evaluate(() => esWorld.player.z - [...esPeers.values()][0].z);
  console.log('Walking separation', gap);
  assert.ok(gap > 0.69 && gap < 1.11);
  for (const [source, to, move] of [
    [a, b, 'Laugh'],
    [b, a, 'Cry'],
    [a, b, 'Dance'],
    [b, a, 'Wave'],
  ]) {
    const button = source.p.locator('.quick-moves button[aria-label="' + move + '"]');
    if (source === b) await button.tap();
    else await button.click();
    await see(to.p, move);
    console.log(move);
    await shot(to.p, move);
  }
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    await from.p.waitForTimeout(1250);
    console.log(
      await from.p.evaluate(() => [
        esWorld.player.toArray(),
        esWorld.heading,
        [...esPeers.values()].map((p) => [p.x, p.y, p.z]),
      ]),
    );
    if (from === a) await a.p.keyboard.press('5');
    else await b.p.locator('[aria-label="Punch"]').tap();
    await see(from.p, 'Recoil');
    console.log('Recoil received');
  }
  await b.p.waitForTimeout(1600);
  const xy = await b.p.evaluate((id) => {
    const point = esScene.getObjectByName('Player ' + id).position.clone();
    point.y += 1.4;
    esCamera.updateMatrixWorld();
    point.project(esCamera);
    if (!esPick(point.x, point.y)) {
      const ray = new esTHREE.Raycaster();
      ray.setFromCamera(point, esCamera);
      console.log(
        'hit',
        JSON.stringify(
          ray
            .intersectObjects(esScene.children, true)
            .slice(0, 6)
            .map((h) => [
              h.object.name,
              h.object.type,
              h.object.parent?.name,
              h.object.geometry?.type,
              h.object.userData.interact?.label,
              h.distance,
            ]),
        ),
      );
    }
    return [((1 + point.x) * innerWidth) / 2, ((1 - point.y) * innerHeight) / 2, esPick(point.x, point.y)];
  }, a.id);
  console.log('Contact', xy);
  assert.match(xy[2], /Spar/);
  await b.p.evaluate(() => {
    window.contactLog = [];
    for (const ev of ['touchstart', 'touchend', 'town-touch-use', 'town-spar'])
      window.addEventListener(
        ev,
        (e) => contactLog.push([ev, e.target.className, performance.now(), e.timeStamp]),
        true,
      );
  });
  await b.p.touchscreen.tap(xy[0], xy[1]);

  console.log('Tap events', await b.p.evaluate(() => contactLog));
  await see(b.p, 'Recoil');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

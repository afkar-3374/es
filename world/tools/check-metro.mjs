import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const folder = '../../Phase10/';
await mkdir(folder, { recursive: true });
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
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
    age: 'adult',
    gender: 'private',
  });
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 650 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.55,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(65000);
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
const show = (p) =>
  p.evaluate(() =>
    window.dispatchEvent(new CustomEvent('town-phone', { detail: { app: 'Explore', target: 'Zity Metro' } })),
  );
const snap = (p, name) => p.screenshot({ path: folder + name + '.jpg', quality: 88 });
const button = (p, text) => p.locator('.metro-panel .es-grid button').filter({ hasText: text }).first();
let p, q;
try {
  const a = await enter('RailOne', false);
  p = a.p;
  await show(p);
  await p.locator('.metro-panel').waitFor();
  await snap(p, 'board');
  console.log('Board ready');
  if (process.argv.includes('--transfer')) {
    await p.getByRole('button', { name: /Enter Garden platform/ }).click();
    await p.waitForFunction(() => esWorld.player.y < -59 && esScene.getObjectByName('Metro central-palm'));
    await p.waitForFunction(() => {
      const car = esScene.getObjectByName('Metro central-palm');
      return !esWorld.seat && car.position.x === 0 && car.getObjectByName('Sliding door 1').position.x > 0.98;
    });
    await snap(p, 'boarding');
    console.log('Unbooked shuttle open at Central');
    await show(p);
    await button(p, 'Green Valley').click();
    await p.waitForFunction(() => esWorld.seat?.metro === 'central-palm');
    await p.waitForFunction(() => esWorld.seat?.metro === 'palm-valley');
    console.log('Transferred at Palm Heights');
    await p.waitForFunction(() => !esWorld.seat && Math.abs(esWorld.player.x - 560) < 3);
    assert.equal(db.read(a.id).me.coins, 4992);
    console.log('Green Valley reached for one fare');
  } else if (process.argv.includes('--cab')) {
    await p.getByRole('button', { name: /Driver shift/ }).click();
    await button(p, 'Market Row').click();
    const cab = p.locator('#metro-cab');
    await cab.waitFor();
    console.log('Assigned', db.read(a.id).me.metro, Date.now());
    await p.getByRole('button', { name: 'Dispatch', exact: true }).click();
    console.log('Dispatched');
    await p.waitForFunction(() => esWorld.seat?.metro === 'market-central');
    await snap(p, 'cab');
    await p.getByRole('button', { name: 'Brake', exact: true }).click();
    console.log('Braked');
    await p.waitForFunction(() => !esWorld.seat);
    await p.waitForTimeout(1200);
    assert.equal(db.read(a.id).me.coins, 5035);
    console.log('Driver paid');
  } else {
    await p.getByRole('button', { name: /Enter Garden platform/ }).click();
    await p.waitForFunction(() => esWorld.player.y < -59 && esScene.getObjectByName('Metro central-palm'));
    const x = await p.evaluate(() => esWorld.player.z);
    await p.keyboard.down('d');
    await p.waitForTimeout(1700);
    await p.keyboard.up('d');
    await p.waitForFunction((x) => Math.abs(esWorld.player.z - x) > 0.15, x);
    await snap(p, 'platform');
    console.log('Walked platform');
    await show(p);
    const b = await enter('RailTwo', true);
    q = b.p;
    await show(q);
    await q.locator('.metro-panel').waitFor();
    await snap(q, 'touch');
    const wait = Date.now() % 44000;
    if (wait < 8000 || wait > 35000) await p.waitForTimeout((44000 - wait + 8000) % 44000);
    await Promise.all([button(p, 'Palm Heights').click(), button(q, 'Palm Heights').tap()]);
    await Promise.all([p, q].map((tab) => tab.waitForFunction(() => esWorld.seat?.service === 'Zity Metro')));
    const [m, n] = [a, b].map((r) => db.read(r.id).me);
    assert.equal(m.coins, 4992);
    assert.equal(n.coins, 4992);
    assert.equal(m.metro.legs[0].depart, n.metro.legs[0].depart);
    assert.notEqual(m.metro.seat, n.metro.seat);
    console.log('Together', m.metro, n.metro);
    await p.waitForFunction(
      (id) => esWorld.seat?.metro === 'central-palm' && esPeers.get(id)?.service === 'central-palm',
      b.id,
    );
    await p.waitForFunction(() => esWorld.player.z > 50);
    await snap(p, 'cabin');
    await snap(q, 'touch-cabin');
    await Promise.all(
      [p, q].map((tab) => tab.waitForFunction(() => !esWorld.seat && Math.abs(esWorld.player.z - 649) < 3)),
    );
    console.log('Shared arrival');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  for (const tab of [p, q]) if (tab) console.log((await tab.locator('body').innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

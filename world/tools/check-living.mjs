import { mkdir } from 'node:fs/promises';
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
  ...(process.env.TOWN_CHROME ? { executablePath: process.env.TOWN_CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 1,
    password: 'test-phone-only',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 760 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.68,
    serviceWorkers: 'block',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.url().endsWith('/api/action') && !r.ok()) r.json().then((v) => console.log(v.error));
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 85));
  });
  await p.goto(url + '?debug=1&quality=fast', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor({ timeout: 60000 });
  await p.locator('.fair-enter').click({ timeout: 120000 });
  await p.locator('.hud').waitFor({ timeout: 90000 });
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id };
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
const dir = '../../Phase9/';
await mkdir(dir, { recursive: true });
const snap = async (p, name) => {
  await p.waitForTimeout(600);
  await p.screenshot({ path: dir + name + '.jpg', quality: 89 });
};
const open = async (p) => {
  if (await p.locator('.z-phone').count()) await button(p, 'Home screen').click();
  else await button(p, 'Open phone').click();
  await button(p, 'Town').click();
  await button(p, 'Zity Life').click();
  await p.locator('.life-title').waitFor();
};
const wait = async (p, name) => p.waitForFunction((name) => !!esScene.getObjectByName(name), name, { timeout: 25000 });
let active;
try {
  const { p, id } = await enter('Meera', true);
  active = p;
  const tap = (name) => button(p, name).tap({ timeout: 18000 });
  const park = process.argv.find((k) => k.startsWith('--ride='))?.slice(7);
  if (park) {
    await open(p);
    await tap(park + ' · Wonder Bay');
    await p.getByRole('heading', { name: new RegExp(park) }).waitFor();
    await tap('Seat 1');
    await p.waitForFunction(() => !!esWorld.seat?.car);
    assert.equal(db.read(id).me.pass.service, park);
    await p.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 20000;
    });
    await p.waitForFunction(() => esWorld.seat?.car?.position?.length() > 5);
    await snap(p, park.replace(' ', '-'));
    await p.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 20000;
    });
    await p.waitForFunction(() => !esWorld.seat);
    console.log(park, 'board, animated tour and dismount passed');
  } else if (!process.argv.includes('--family')) {
    await open(p);
    await snap(p, 'menu');
    assert.ok(await p.locator('.zity-life').evaluate((e) => e.scrollWidth <= e.clientWidth + 2));
    await tap('Pets');
    await tap('Adopt cat');
    await button(p, 'Rest at home').waitFor();
    await wait(p, 'pet cat');
    await snap(p, 'pets');
    assert.equal(db.read(id).me.pets.length, 1);
    await tap('Trade');
    await p.locator('.zity-life').getByText('Buy one', { exact: true }).first().tap();
    await p.getByText('1 shares held', { exact: true }).waitFor();
    await tap('Home');
    await tap('Book one hour · 18 coins');
    await tap('Visit suite');
    await wait(p, 'Spark Stay');
    await snap(p, 'stay');
    await open(p);
    await tap('Visit Valley Zoo');
    await wait(p, 'Valley Zoo');
    await wait(p, 'zoo elephant');
    await snap(p, 'zoo');
    await open(p);
    await tap('Stage');
    await tap('Visit Neon stage');
    await wait(p, 'Neon Live');
    await snap(p, 'stage');
    console.log('Touch menu, companion, trade, hotel, zoo and stage passed');
    await open(p);
    await tap('Selfies and clips');
    await tap('Record 10 seconds');
    await p.locator('video').waitFor({ timeout: 30000 });
    await p.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
    await snap(p, 'record');
    console.log('Video decodes');
  } else {
    const { p: q, id: two } = await enter('Neha', false);
    active = q;
    for (const [page, to] of [
      [p, two],
      [q, id],
    ]) {
      const r = await page.request.post(url + 'api/action', { data: { op: 'friend', to } });
      assert.ok(r.ok(), await r.text());
    }

    await q.evaluate(() => document.exitPointerLock?.());
    await open(q);
    await button(q, 'Family').click();
    await button(q, 'Invite to family').click();
    await q.waitForTimeout(1200);
    assert.equal(db.read(id).me.invitesLife.length, 1);
    await p.bringToFront();
    active = p;
    await open(p);
    await tap('Family');
    await tap('Accept family');
    await button(p, 'Leave family').waitFor();
    assert.deepEqual(db.read(two).me.family, [id]);
    await snap(p, 'family');
    console.log('Two profiles invited and accepted');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  if (active) {
    console.error((await active.locator('body').innerText()).slice(0, 550), errors.slice(0, 2));
    await snap(active, 'error');
  }
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

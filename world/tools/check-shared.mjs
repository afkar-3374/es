import { checkCommunity } from './community.mjs';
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
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 1,
    password: 'test-town-online',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 760 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.6,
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
  await p.locator('.fair-enter').click();
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id };
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
try {
  const { p, id } = await enter('Maya', true);
  const { p: q, id: other } = await enter('Anu', false);
  const open = async (page, app, target) =>
    page.evaluate(
      ([app, target]) => window.dispatchEvent(new CustomEvent('town-phone', { detail: { app, target } })),
      [app, target],
    );
  const hit = async (page, name) => {
    await page.bringToFront();
    const b = button(page, name);
    if (page === p) await b.tap();
    else await b.click();
  };
  await p.waitForFunction(() => esPeers.size === 1);
  await q.waitForFunction(() => esPeers.size === 1);
  await q.keyboard.down('w');
  await p.waitForFunction((other) => Math.abs(esPeers.get(other)?.z - 16) > 1.5, other);
  await q.keyboard.up('w');
  await hit(p, 'Open phone');
  await hit(p, 'Friends');
  await hit(p, 'Add friend');
  await open(q, 'Friends', 'Requests');
  await hit(q, 'Accept friend');
  console.log('movement and friendship');
  await open(p, 'Clubs');
  await p.getByPlaceholder('Name a club or neighbourhood').fill('Cloud walkers');
  await hit(p, 'Create private group');
  await hit(p, 'Invite Anu');
  await open(q, 'Clubs');
  await hit(q, 'Join');
  await button(q, 'Group chat').waitFor();
  await p.getByLabel('Club destination').selectOption('beach');
  await hit(p, 'Invite club to meet · 10 min');
  const beach = 'Travel to Sunset Beach';
  await button(q, beach).waitFor();
  await p.screenshot({ path: '/tmp/club51.jpg' });
  await hit(p, beach);
  await q.waitForFunction(() => esPeers.size === 0);
  assert.ok(await q.evaluate(() => Math.abs(esWorld.player.x) < 10));
  await open(q, 'Friends', 'Friends');
  await q.getByText('Online', { exact: true }).first().waitFor();
  assert.equal(await button(q, 'Meet Maya').count(), 0);
  await open(p, 'Friends', 'Friends');
  await hit(p, 'Share location · 5 min');
  await button(q, 'Meet Maya').waitFor();
  assert.equal(await button(p, 'Meet Anu').count(), 0);
  await button(p, 'Stop sharing').waitFor();
  await p.screenshot({ path: '/tmp/share51.jpg' });
  await hit(p, 'Stop sharing');
  await q.waitForFunction(() => esPeers.size === 0);
  await button(q, 'Meet Maya').waitFor({ state: 'hidden' });
  console.log('distant presence, one-way consent and revocation');
  await open(q, 'Clubs');
  await hit(q, beach);
  await p.waitForFunction(() => esPeers.size === 1);
  await q.waitForFunction(() => esPeers.size === 1 && Math.abs(esWorld.player.x + 1630) < 3);
  await open(p, 'Clubs');
  await hit(p, 'End meetup');
  await open(q, 'Clubs');
  await button(q, beach).waitFor({ state: 'hidden' });
  await checkCommunity({p, q, id, other, db, open, hit, button});
  await open(p, 'Events');
  await p.getByPlaceholder('Event name').fill('Sunset picnic');
  await p.locator('input[type=datetime-local]').fill(new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16));
  await hit(p, 'Post public invitation');
  await open(q, 'Events');
  await hit(q, 'RSVP');
  await p.getByText(/2 going/).waitFor();
  console.log('club journey and gathering');
  await open(p, '');
  await p.waitForFunction(() => esPeers.size === 1);
  await q.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => esPeers.size === 0);
  await q.locator('.es-access button').first().waitFor();
  await q.locator('.fair-enter').click();
  await q.locator('.hud').waitFor();
  await open(q, 'Clubs');
  await button(q, 'Group chat').waitFor();
  await open(q, 'Events');
  await hit(q, 'Meet here');
  await p.waitForFunction(() => esPeers.size === 1);
  assert.equal(await p.evaluate(() => [...esPeers.values()][0].shared), false);
  await q.close();
  await p.waitForFunction(() => esPeers.size === 0, null, { timeout: 5000 });
  assert.equal(db.read(id).groups[0].members.length, 2);
  assert.deepEqual(errors, []);
  console.log('disconnect passed');
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      console.log(
        (await p.locator('body').innerText()).slice(0, 520),
        await p.evaluate(() => [esWorld.player.toArray(), esPeers.size]),
      );
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

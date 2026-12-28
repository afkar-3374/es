import { walk, passage } from './station-walk.mjs';
import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const folder = '../../Transit/shared/';
await mkdir(folder, { recursive: true });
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
    age: 'adult',
    gender: 'private',
  });
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 650 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.52,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(65000);
  p.on('response', async (r) => {
    if (r.url().endsWith('/action') && r.status() >= 400) console.log('Action failed', await r.text().catch(() => ''));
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
const show = (p) =>
  p.evaluate(() =>
    window.dispatchEvent(new CustomEvent('town-phone', { detail: { app: 'Explore', target: 'Zity Metro' } })),
  );
const snap = (p, name) => p.screenshot({ path: folder + name + '.jpg', quality: 88 });
const button = (p, text) => p.locator('.metro-panel .es-grid button').filter({ hasText: text }).first();
async function enterGate(page, line, touch = false) {
  if (await page.locator('.metro-panel').isVisible()) await page.getByRole('button', { name: 'Close phone' }).click();
  if (process.argv.includes('--doors')) {
    await page.evaluate((touch) => {
      esWorld.dismountAt = esWorld.player.clone().set(-3, -59.73, touch ? 42 : 50);
      esWorld.arrivalYaw = -Math.PI / 2;
    }, touch);
    await page.waitForFunction(() => !esWorld.dismountAt);
    await page.waitForTimeout(1400);
    console.log('Ready at door', await page.evaluate(() => esWorld.player.toArray()));
    return;
  }
  if (process.argv.includes('--station')) {
    await page.evaluate((touch) => {
      esWorld.dismountAt = esWorld.player.clone().set(touch ? -16.5 : -15.5, 0.1, 15.7);
      esWorld.arrivalYaw = 0;
    }, touch);
    await page.waitForFunction(() => !esWorld.dismountAt);
  } else await walk(page, 'gate');
  await page.waitForTimeout(500);
  await passage(page, touch, false, () => snap(page, touch ? 'lift' : 'escalator'));
  console.log('At platform', line);
  await page.waitForTimeout(600);
  await walk(page, 'door', touch ? -1 : 1);
  await walk(page, 'forward');
}
async function board(page, touch = false) {
  const prompt = page.locator('.rail-prompt.ready');
  await prompt.waitFor();
  await prompt.evaluate((b) => b.click());
  await page.waitForFunction(() => esWorld.seat?.service === 'Zity Metro', undefined, { timeout: 6000 });
}
let p, q;
try {
  const [a, second] = await Promise.all([
    enter('RailOne', false),
    process.argv.includes('--station') ? enter('RailTwo', true) : null,
  ]);
  p = a.p;
  if (process.argv.includes('--station')) {
    const b = second;
    q = b.p;
    await p.keyboard.press('e');
    await q.locator('.rail-prompt').tap();

    const destination = (tab) => tab.locator('.station-stops button').filter({ hasText: 'Palm Heights' });
    await Promise.all([destination(p).click(), destination(q).tap()]);
    await Promise.all([enterGate(p, 'Garden'), enterGate(q, 'Garden', true)]);
    if (Date.now() % 44000 > 3600 && Date.now() % 44000 < 8000) await p.waitForTimeout(5500);
    await Promise.all([board(p), board(q, true)]);
    await Promise.all(
      [p, q].map(async (tab, i) => {
        await tab.waitForFunction(() => esWorld.seat?.metro === 'central-palm');
        await tab.getByText('Seats', { exact: true }).evaluate((b) => b.click());
        await tab.getByText(i ? 'B4' : 'A2', { exact: true }).evaluate((b) => b.click());
        await tab.getByText('Stand', { exact: true }).waitFor();
      }),
    );
    const [m, n] = [a, b].map((r) => db.read(r.id).me);
    assert.equal(m.coins, 4992);
    assert.equal(n.coins, 4992);
    assert.equal(m.metro.legs[0].depart, n.metro.legs[0].depart);
    assert.notEqual(m.metro.seat, n.metro.seat);
    assert.equal(m.metro.spot, 2);
    assert.equal(n.metro.spot, 9);
    console.log('Two manual boardings, separate seats and correct fares');
    await Promise.all(
      [p, q].map((tab) => tab.waitForFunction(() => !esWorld.seat && Math.abs(esWorld.player.z - 619) < 5)),
    );
    console.log('Arrived together');
  } else {
    await show(p);
    await p.locator('.metro-panel').waitFor();
    await snap(p, 'board');
    console.log('Board ready');
    if (process.argv.includes('--visual')) {
      await p.getByRole('button', { name: 'Close phone' }).click();
      const view = async (x, y, z, yaw, pitch, name) => {
        await p.evaluate(
          ([x, y, z, yaw, pitch]) => {
            esWorld.freeCam = { at: esWorld.player.clone().set(x, y, z), yaw, pitch };
          },
          [x, y, z, yaw, pitch],
        );
        await p.waitForTimeout(900);
        await snap(p, name);
      };
      await view(6, 2.05, 18, 0.49, -0.04, 'gate');
      await view(-78, 3.2, 5, 1.37, 0.21, 'pillars');
      await p.evaluate(() => (esWorld.freeCam = null));
      await show(p);
      await p.getByRole('button', { name: 'All travel' }).click();
      await p.getByRole('button', { name: /Coastal Express ·/ }).click();
      await p.locator('.es-grid button').filter({ hasText: 'Market Row' }).first().click();
      await p.waitForFunction(() => esWorld.seat?.service === 'Coastal Express');
      const [x, , z] = await p.evaluate(() => esWorld.seat.eye.toArray());
      await view(x - 7, 2.65, z + 9, -0.62, -0.12, 'coach');
      console.log('Entrance, bridge and Coastal Express rendered');
    } else if (process.argv.includes('--transfer') || process.argv.includes('--early')) {
      await button(p, 'Green Valley').click();
      await p.locator('.rail-ticket').waitFor();
      await snap(p, 'ticket');
      assert.equal(db.read(a.id).me.coins, 5000);
      assert.ok(await p.evaluate(() => !esWorld.seat));
      const denied = async () => {
        const res = await p.request.post(url + 'api/action', {
          data: { op: 'metro', from: 'central', link: 'central-palm' },
        });
        assert.equal(res.status(), 400);
        assert.match((await res.json()).error, /platform/);
      };
      await denied();
      console.log('Street boarding denied');
      await enterGate(p, 'Garden');
      await p.locator('.rail-prompt.ready').waitFor();
      await snap(p, 'boarding');
      await board(p);
      await p.waitForFunction(() => esWorld.player.z > 80);
      if (process.argv.includes('--early')) {
        await p.locator('.trip-exit').click();
        await p.waitForTimeout(500);
        assert.ok(await p.evaluate(() => !!esWorld.seat));
        await p.waitForFunction(() => !esWorld.seat && esWorld.player.y < -59 && Math.abs(esWorld.player.z - 619) < 5);
        await snap(p, 'early');
        console.log('Early alighting at Palm Heights only when stopped');
      } else {
        await p.waitForFunction(() => !esWorld.seat);
        await walk(p, 'exit');
        await p.waitForTimeout(600);
        await passage(p, false);
        await walk(p, 'door');
        await walk(p, 'forward');
        await board(p);
        await p.waitForFunction(() => esWorld.seat?.metro === 'palm-valley');
        await p.waitForFunction(() => !esWorld.seat && esWorld.player.y < -59 && Math.abs(esWorld.player.x - 530) < 5);
        console.log('Transferred via Palm Heights to Green Valley');
      }
      assert.equal(db.read(a.id).me.coins, 4992);
    } else if (process.argv.includes('--cab')) {
      await p.getByRole('button', { name: /Driver shift/ }).click();
      await button(p, 'Market Row').click();
      await p.locator('.rail-ticket').waitFor();
      await enterGate(p, 'Kochi');
      await board(p);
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
      const b = await enter('RailTwo', true);
      q = b.p;
      await show(q);
      await q.locator('.metro-panel').waitFor();
      await snap(q, 'touch');
      await Promise.all([button(p, 'Palm Heights').click(), button(q, 'Palm Heights').tap()]);
      await q.locator('.rail-ticket').waitFor();
      await Promise.all([enterGate(p, 'Garden'), enterGate(q, 'Garden', true)]);
      if (Date.now() % 44000 > 3500 && Date.now() % 44000 < 8000) await p.waitForTimeout(8000);
      await Promise.all([board(p), board(q, true)]);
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
        [p, q].map((tab) =>
          tab.waitForFunction(() => !esWorld.seat && esWorld.player.y < -59 && Math.abs(esWorld.player.z - 619) < 5),
        ),
      );
      console.log('Shared arrival');
    }
  }
  assert.deepEqual(errors, []);
} catch (e) {
  if (p) await snap(p, 'failure');
  for (const tab of [p, q]) if (tab) console.log((await tab.locator('body').innerText()).slice(-450));
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

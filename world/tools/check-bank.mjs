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
    password: 'test-bank-only',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 760 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.75,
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
  await db.action(id, { op: 'friend', to: other });
  await db.action(other, { op: 'friend', to: id });
  await db.action(id, { op: 'lease', title: 'Tea stall', design: 'Bakery' });
  await db.action(id, { op: 'supply', item: 'Chaya' });
  for (const page of [p, q]) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.es-access button').first().waitFor({ timeout: 60000 });
    await page.locator('.fair-enter').click();
    await page.locator('.hud').waitFor();
    await page.evaluate(() => document.exitPointerLock?.());
    await button(page, 'Open phone').click();
    await button(page, 'Bank').click();
  }
  await p.getByLabel('Spark Coins', { exact: true }).fill('10000');
  assert.ok(await button(p, 'Review transfer').isDisabled());
  await p.getByLabel('Spark Coins', { exact: true }).fill('23');
  await button(p, 'Review transfer').tap();
  await button(p, 'Cancel').tap();
  assert.equal(db.read(id).me.coins, 4914);
  await button(p, 'Review transfer').tap();
  await p.screenshot({ path: '/tmp/bank-confirm.jpg' });
  const keys = [];
  await p.route('**/api/action', async (route) => {
    const body = route.request().postDataJSON();
    if (body.op !== 'transfer') return route.continue();
    keys.push(body.requestId);
    if (keys.length === 1) {
      const response = await route.fetch();
      assert.ok(response.ok());
      await route.abort('failed');
    } else await route.continue();
  });
  await button(p, 'Confirm transfer').tap();
  await p.getByText(/Sent to Anu/).waitFor();
  await q.getByText(/Received from Maya/).waitFor();
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
  assert.equal(db.read(id).me.coins, 4891);
  assert.equal(db.read(other).me.coins, 5023);
  await button(p, 'Spent').tap();
  assert.equal(await p.getByText(/welcome grant/).count(), 0);
  await p.screenshot({ path: '/tmp/bank-spent.jpg' });
  await button(p, 'Home screen').tap();
  await button(p, 'Market').tap();
  await p.getByText(/Rent 50 · Supplies 36 · Payroll 0/).waitFor();
  await p.getByText('Chaya ×4', { exact: true }).tap();
  await p.getByText('Sell now · 7', { exact: true }).tap();
  await p.getByText('Chaya ×3', { exact: true }).waitFor();
  assert.equal(db.read(id).me.coins, 4898);
  assert.deepEqual(errors, []);
  console.log('Touch confirmation, cancellation, lost-response replay, desktop receipt, ledger and shop passed');
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) console.log((await p.locator('body').innerText()).slice(0, 540));
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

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
    password: 'test-jobs-only',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  if (touch) db.data.people[id].coins = 0;
  db.data.people[id].items = {};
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
  await p.locator('.es-launch').tap();
  await button(p, 'Town').tap();
  await button(p, 'Jobs').tap();
  await button(p, 'Farmer').waitFor();
  await p.screenshot({ path: '/tmp/jobs.jpg' });
  async function shift(role) {
    await button(p, role).tap();
    for (let step = 0; step < 3; step++) {
      await p
        .getByText('Step ' + (step + 1) + ' of 3', { exact: false })
        .first()
        .waitFor();
      if (await p.locator('.job-task .primary').filter({ hasText: 'Travel free' }).count()) {
        await p.locator('.job-task .primary').tap();
        await p.locator('.job-return').filter({ hasText: 'Resume' }).tap();
        await p.waitForTimeout(700);
      }
      const { order } = db.read(id).me.shift;
      console.log(step, order.kind);
      if (order.kind === 'timing') {
        await p.waitForFunction(() => {
          const el = document.querySelector('.job-timing span'),
            bar = document.querySelector('.job-timing i');
          if (el && bar && Math.abs(parseFloat(el.style.left) - parseFloat(bar.style.left) - 12.5) < 9) {
            document.querySelector('.job-task .primary').click();
            return true;
          }
        });
        continue;
      }
      if (order.kind === 'dial' || order.kind === 'photo') {
        for (let i = 0; i < order.target[0]; i++) await button(p, 'Increase').tap();
      } else {
        const buttons = p
          .locator(order.kind === 'find' ? '.job-tiles' : '.job-input')
          .first()
          .locator('button');
        for (const n of order.target) await buttons.nth(n).tap();
      }
      await p.locator('.job-task .primary').tap();
    }
    await p.locator('.job-receipt').waitFor();
  }
  await shift('Farmer');
  assert.equal(db.read(id).me.coins, 12);
  await p.screenshot({ path: '/tmp/receipt.jpg' });
  await p.getByText(/Mango · Open market/).tap();
  await p
    .getByText(/Sell now/)
    .first()
    .tap();
  await p.locator('button').filter({ hasText: 'Sell now' }).first().waitFor({ state: 'hidden' });
  assert.equal(db.read(id).me.coins, 16);
  console.log('solo earnings passed');
  const { p: q, id: worker } = await enter('Asha', false);
  for (const page of [p, q])
    await page.evaluate(() =>
      window.dispatchEvent(new CustomEvent('town-phone', { detail: { app: 'Jobs', target: 'Board' } })),
    );
  await p.getByLabel('Job', { exact: true }).selectOption('Builder');
  await p.getByPlaceholder('What do you need?').fill('Build garden gate');
  await button(p, 'Post at my game location').tap();
  await button(q, 'Accept').click();
  await button(p, 'Pay worker').tap();
  await button(q, 'Release job').waitFor({ state: 'hidden' });
  assert.equal(db.read(worker).me.coins, 5005);
  assert.equal(db.read(id).me.coins, 11);
  assert.deepEqual(errors, []);
  console.log('two-profile hiring passed');
  await q.close();
  await button(p, 'Town shifts').tap();
  await shift('Fisher');
  assert.equal(db.read(id).me.items.Fish, 1);
  await shift('Photographer');
  await p.getByText('Promoted to Associate!').waitFor();
  assert.match(await p.getByText('Save shift photo').getAttribute('href'), /^data:image\/jpeg;base64,.{1000}/);
  assert.equal(db.read(id).me.coins, 35);
  assert.deepEqual(errors, []);
  console.log('timing, dial, photography and promotion passed');
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) console.log((await p.locator('body').innerText()).slice(-500));
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

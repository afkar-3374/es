import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { store } from '../server/store.mjs';
import { townServer, offlineSettings } from '../server/index.mjs';
import assert from 'node:assert/strict';

const temp = await mkdtemp(join(tmpdir(), 'zity-review-'));
const file = join(temp, 'test.sqlite'),
  output = '../../Phase62';
await mkdir(output, { recursive: true });
let db = await store(file),
  server,
  browser;
const users = [];
try {
  for (const user of ['Operator', 'Reporter', 'Neighbour']) {
    const token = await db.auth({
      op: 'register',
      name: user,
      user,
      look: 1,
      gender: 'private',
      age: 'adult',
      password: 'only-for-tests-149',
    });
    users.push({ id: db.session(token), token });
  }
  db.close();
  db = await store(file, { TOWN_ADMIN_IDS: users[0].id });
  server = townServer(db, offlineSettings({}));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({
    channel: 'chrome',
    headless: !process.env.ZITY_DISPLAY,
    args: [
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=gl',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
    ],
  });
  const errors = [];
  async function enter({ token }, touch) {
    const ctx = await browser.newContext({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 700 },
      serviceWorkers: 'block',
    });
    await ctx.addCookies([{ name: 'es_session', value: token, url }]);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(45000);
    await p.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 100));
    });
    await p.goto(url + '?debug=1&quality=fast', { waitUntil: 'domcontentloaded' });
    await p.locator('.es-access button').first().waitFor();
    await p.locator('.fair-enter').click();
    await p.locator('.hud').waitFor();
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('town-phone', { detail: { app: 'Safety' } })));
    await p.getByLabel('Resident or visitor').waitFor();
    return p;
  }
  const admin = await enter(users[0], true);
  const reporter = await enter(users[1], false);
  assert.equal(await reporter.getByText(/Review desk/).count(), 0);
  await reporter.getByLabel('Resident or visitor').selectOption(users[2].id);
  await reporter.getByPlaceholder('Report a problem to the town operator').fill('Test incident on the coastal road');
  await reporter.getByRole('button', { name: 'Report', exact: true }).click();
  await admin.getByText('Review desk · 1 open').tap();
  await admin.getByText('Test incident on the coastal road').waitFor();
  await admin.getByLabel('Private review note').fill('Test restriction');
  await admin.getByRole('button', { name: 'Suspend for 24 hours' }).tap();
  await admin.screenshot({ path: join(output, 'review.png') });
  await admin.getByRole('button', { name: 'Confirm restriction' }).tap();
  await admin.getByRole('button', { name: 'Lift restriction' }).waitFor();
  assert.ok(!db.session(users[2].token));
  await reporter.getByText(/My reports/).click();
  await reporter.getByText(/Reviewed ·/).waitFor();
  assert.ok(!(await reporter.locator('body').innerText()).includes('Test restriction'));
  await admin.getByLabel('Private review note').fill('Test resolution');
  await admin.getByRole('button', { name: 'Lift restriction' }).tap();
  await admin.getByRole('button', { name: 'Lift restriction' }).waitFor({ state: 'detached' });
  assert.equal(db.suspended(users[2].id), false);
  assert.equal(db.data.reviewLog.length, 2);
  assert.deepEqual(errors, []);
  console.log(
    'Independent resident and touch operator profiles passed live reporting, suspension, private review, status and reinstatement.',
  );
} finally {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
  db.close();
  await rm(temp, { recursive: true, force: true });
}

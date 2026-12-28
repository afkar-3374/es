import { mkdir } from 'node:fs/promises';
await mkdir('../../Phase15', { recursive: true });
import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
import { dayOf, plan, midnight } from '../src/town/adventure.mjs';
const real = Date.now;
let offset = midnight - 3600000 - real();
Date.now = () => real() + offset;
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
  p.setDefaultTimeout(28000);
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
  await p.goto(url + '?debug=1&quality=fast&time=22:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.fair-enter').click({ polling: 60, timeout: 120000 });
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id: db.session(token) };
}

try {
  const [a, b] = await Promise.all([enter('quest01', false), enter('quest02', true)]);
  await db.action(a.id, { op: 'friend', to: b.id });
  await db.action(b.id, { op: 'friend', to: a.id });
  const day = dayOf(Date.now()),
    route = plan(day);
  assert.equal(route.title, 'Operation Midnight');
  const shot = (p, file) => p.screenshot({ path: '../../Phase15/' + file + '.jpg' });
  const open = (p) => p.locator('.today-launch').click();
  for (const { p } of [a, b]) {
    await open(p);
    await p.getByText('Operation Midnight', { exact: true }).waitFor({ timeout: 10000 });
    await p.getByLabel('Co-op with friends today').click();
    await p.waitForFunction(() => document.querySelector('.adventure-panel label:last-of-type input')?.checked, null, {
      timeout: 10000,
    });
    await shot(p, p === a.p ? 'desktop' : 'touch');
    await p.getByLabel('Close adventure').click();
  }
  console.log('Ready', a.id, b.id);
  for (const [i, step] of route.steps.entries()) {
    await Promise.all(
      [a, b].map(({ p }, j) =>
        p.evaluate(
          ({ x, z, j }) => {
            esWorld.dismountAt = esWorld.player.clone().set(x + j * 1.5, esGround(x, z) + 0.1, z + 3.5);
            esWorld.arrivalYaw = 0;
          },
          { ...step, j },
        ),
      ),
    );
    await a.p.waitForTimeout(1500);
    await shot(a.p, 'stage' + i);
    await open(a.p);
    await a.p.getByRole('button', { name: /Complete with/ }).click({ timeout: 12000 });
    await a.p.locator('.adventure-panel').waitFor({ state: 'hidden', timeout: 6000 });
    assert.equal(db.read(a.id).me.adventure.step, i + 1);
    assert.equal(db.read(b.id).me.adventure.step, i + 1);
    console.log('Completed', step.label);
  }
  for (const { id } of [a, b]) assert.equal(db.read(id).me.coins, 6000);
  await shot(a.p, 'won');
  await open(a.p);
  await a.p.getByText('Rewards', { exact: true }).click();
  await a.p.getByText('Wear 2027 outfit').click();
  await a.p.getByText('Remove 2027 outfit').waitFor();
  await shot(a.p, 'rewards');
  await a.p.getByText('Calendar', { exact: true }).click();
  await shot(a.p, 'calendar');
  await a.p.getByLabel('Close adventure').click();
  offset = midnight - real() - 11000;
  // Refresh the game clock through a normal server state update.
  await a.p.evaluate(async (day) => {
    await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'adventureTeam', day, enabled: false }),
    });
  }, day);

  await a.p.evaluate(() => {
    esWorld.arrivalYaw = 0;
    esWorld.arrivalPitch = 0.32;
    esWorld.dismountAt = esWorld.player.clone().set(-26, 0, 36);
  });
  await a.p.waitForFunction(
    () => document.querySelector('.midnight-banner')?.textContent.includes('Happy New Year'),
    null,
    { timeout: 25000 },
  );
  await a.p.waitForFunction(() => esScene.getObjectByName('Festival fireworks')?.visible);
  await shot(a.p, 'midnight');
  await open(a.p);
  assert.equal(await a.p.locator('.quest-hero h2').innerText(), 'New Year');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
  Date.now = real;
}

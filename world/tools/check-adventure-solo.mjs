import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const settings = offlineSettings({});
const real = Date.now,
  offset = Date.parse('2026-12-28T14:00:00+05:30') - real();
Date.now = () => real() + offset;
const db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 0.8,
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await mkdir('../../Phase15', { recursive: true });
const shot = (name) => page.screenshot({ path: '../../Phase15/' + name + '.jpg' });
const tap = (label) => page.getByRole('button', { name: label, exact: true }).tap();
try {
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await page.goto(url + '?debug=1&quality=fast&time=14:00');
  await page.locator('.fair-enter:enabled').tap({ timeout: 60000 });
  await tap('Daily adventure');
  await page.getByText('Forest first aid', { exact: true }).waitFor();
  await shot('solo');
  for (const [i, task] of ['Pack a rescue kit', 'Bandage the injured deer'].entries()) {
    await tap('Travel nearby');
    await page.waitForFunction(() => document.querySelector('.today-launch')?.innerText.includes('Tap to act'));
    await page.waitForTimeout(900);
    await shot('solo' + i);
    await tap('Daily adventure');
    await tap(task);
    await tap('Daily adventure');
  }
  await tap('Close adventure');
  await page.evaluate(() => {
    esWorld.dismountAt = esWorld.player.clone().set(-340, 88, -1204);
  });
  await page.waitForFunction(() => document.querySelector('.today-launch')?.innerText.includes('Tap to act'));
  await tap('Daily adventure');
  await tap('Lead it to the herd');
  await page.locator('.adventure-win').waitFor();
  await shot('practice');
  assert.equal(Object.keys(db.data.people).length, 0);
  assert.deepEqual(errors, []);
  console.log('Solo route, travel, guest practice and completion passed');
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
  Date.now = real;
}

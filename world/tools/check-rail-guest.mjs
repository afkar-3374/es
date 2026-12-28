import { walk, passage } from './station-walk.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const dir = process.env.REVIEW_DIR || '../../Transit/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const touch = process.argv.includes('--touch'),
  label = touch ? 'touch' : 'desktop';
const page = await browser.newPage({
  viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 670 },
  hasTouch: touch,
  isMobile: touch,
  deviceScaleFactor: 0.65,
  serviceWorkers: 'block',
});
const shot = (name) => page.screenshot({ path: dir + label + '-' + name + '.jpg', quality: 89 });
const errors = [];
page.on('pageerror', (e) => {
  errors.push(e.message);
  console.log(e.message);
});
const tap = async (name) => {
  const b = typeof name === 'string' ? page.getByRole('button', { name, exact: true }) : name;
  await (touch ? b.tap() : b.click());
};
try {
  await page.goto(
    (process.env.METRO_URL || 'http://127.0.0.1:8812/') + '?debug=1&quality=fast&time=' + (touch ? '21:00' : '14:00'),
    { waitUntil: 'domcontentloaded' },
  );
  await page.locator('.fair-enter').click({ timeout: 120000 });
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  if (touch) await tap(page.locator('.rail-prompt'));
  else await page.keyboard.press('e');
  await page.locator('.metro-kiosk').waitFor();
  assert.equal(await page.locator('.station-stops button').count(), 20);
  await shot('network');
  await tap('Close station');
  await shot('entrance');
  await tap(page.locator('.rail-prompt'));
  const dest = touch ? 'Green Valley' : 'Market Row';
  await tap(page.locator('.station-stops button').filter({ hasText: dest }).first());
  await page.locator('.metro-kiosk').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => !!esWorld.freeCam), false);
  await walk(page, 'gate');
  await page.waitForTimeout(450);
  await passage(page, touch, false, () => shot('access'));
  await page.waitForTimeout(650);
  await shot('platform');
  await walk(page, 'door');
  await walk(page, 'forward');
  await shot('door');
  await page.locator('.rail-prompt.ready').waitFor({ timeout: 53000 });
  assert.equal(await page.evaluate(() => !!esWorld.seat), false);
  await tap(page.locator('.rail-prompt.ready'));
  await page.waitForFunction(() => esWorld.seat?.metro, undefined, { timeout: 52000 });
  console.log('Boarded', await page.evaluate(() => esWorld.seat.metro));
  await tap('Seats');
  await shot('seats');
  await tap(touch ? 'A1' : 'B4');
  await tap('Stand');
  await page.waitForFunction(() => esWorld.player.x < -50 || esWorld.player.z > 80);
  await shot('train');
  if (touch) {
    await tap(page.locator('.trip-exit'));
    await page.waitForFunction(
      () => esWorld.seat && document.getElementById('metro-exit')?.textContent.includes('Stopping'),
    );
    await shot('request');
  }
  await page.waitForFunction(() => !esWorld.seat);
  const [x, y, z] = await page.evaluate(() => esWorld.player.toArray());
  console.log('Alighted', x, y, z);
  assert.ok(touch ? Math.abs(z - 619) < 5 && y < -59 : Math.abs(x + 600) < 5 && y > 12);
  await shot('alighted');
  await walk(page, 'exit');
  await passage(page, touch, true, () => shot('leaving'));
  await page.waitForFunction(() => Math.abs(esWorld.player.y) < 1 && !esWorld.freeCam);
  assert.deepEqual(errors, []);
  console.log('Street exit passed');
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-380));
  await shot('error');
  throw e;
} finally {
  await browser.close();
}

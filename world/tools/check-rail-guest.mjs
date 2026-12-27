import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const dir = '../../Phase10/graphics/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const touch = process.argv.includes('--touch'),
  label = touch ? 'touch' : 'desktop';
const page = await browser.newPage({
  viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 670 },
  hasTouch: touch,
  isMobile: touch,
  deviceScaleFactor: 0.78,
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
    (process.env.METRO_URL || 'http://127.0.0.1:8811/') + '?debug=1&quality=fast&time=' + (touch ? '21:00' : '14:00'),
    { waitUntil: 'domcontentloaded' },
  );
  await page.locator('.fair-enter').click({ timeout: 120000 });
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  await tap('Open phone');
  await tap('Town');
  await tap('Metro');
  const origin = page.getByLabel('Departure station');
  await origin.waitFor();
  assert.equal(await origin.locator('option:enabled').count(), 21);
  await shot('network');
  const dest = touch ? 'Green Valley' : 'Market Row';
  await tap(page.locator('.metro-panel .es-grid button').filter({ hasText: dest }).first());
  await page.locator('.rail-ticket').waitFor();
  await shot('ticket');
  const line = touch ? 'Garden' : 'Kochi';
  await tap(page.getByRole('button', { name: new RegExp('Enter ' + line + ' platform') }));
  await page.locator('.rail-prompt').waitFor();
  await page.waitForFunction(() => !esWorld.dismountAt && Math.abs(esWorld.player.y) > 10);
  await shot('platform');
  console.log('At booked platform', line);
  if (touch) await tap(page.locator('.rail-prompt'));
  else await page.keyboard.press('e');
  await page.waitForFunction(() => esWorld.seat?.metro, undefined, { timeout: 52000 });
  console.log('Boarded', await page.evaluate(() => esWorld.seat.metro));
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
  assert.ok(touch ? Math.abs(z - 619) < 2 && y < -59 : Math.abs(x + 600) < 2 && y > 12);
  await shot('alighted');
  await tap(page.locator('.rail-prompt'));
  await tap('Exit to street');
  await page.waitForFunction(() => Math.abs(esWorld.player.y) < 1);
  assert.deepEqual(errors, []);
  console.log('Street exit passed');
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-380));
  await shot('error');
  throw e;
} finally {
  await browser.close();
}

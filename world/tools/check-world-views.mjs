import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const folder = '../../Polish/';
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({
  viewport: { width: 1120, height: 680 },
  deviceScaleFactor: 0.7,
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto('http://127.0.0.1:8811/?debug=1&quality=fast&time=14:00&weather=clear');
  await page.locator('.fair-enter').click({ timeout: 100000 });
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  const shot = async (name) => {
    await page.waitForTimeout(800);
    await page.screenshot({ path: folder + name + '.png' });
    console.log(name);
  };
  await shot('street');
  for (const [name, x, y, z, yaw, pitch] of [
    ['central', 1, 26, 26, 0, -1.02],
    ['birds', -16, 1.1, 32, 0, -0.16],
    ['platform', -24, 13.88, 4.3, 0, 0.08],
    ['pier', -28, 3, 24, 0, 0.22],
  ]) {
    await page.evaluate(
      ([x, y, z, yaw, pitch]) => (esWorld.freeCam = { at: esWorld.player.clone().set(x, y, z), yaw, pitch }),
      [x, y, z, yaw, pitch],
    );
    await shot(name);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

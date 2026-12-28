import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { store } from '../server/store.mjs';
import { handler } from '../server/index.mjs';
const db = await store(':memory:'),
  server = createServer(handler(db));
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
try {
  for (const touch of process.argv.includes('--touch') ? [true] : [false]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 640 },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 0.72,
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(120000);
    const errors = [];
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const press = async (selector) => (touch ? page.locator(selector).tap() : page.locator(selector).click());
    await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1&quality=fast&time=15:00');
    await press('.fair-enter:enabled');
    await page.locator('.hud').waitFor();
    await page.evaluate(() => document.exitPointerLock?.());
    const open = () => press('.wild-launch');
    const tap = async (text) => {
      await press('.wild-panel button:text-is("' + text + '")');
      console.log(text);
    };
    await page.screenshot({ path: '/tmp/zity-' + touch + '.png' });
    await open();
    await page.screenshot({ path: '/tmp/wild-' + touch + '.png' });
    await tap('Pets');
    await tap('Adopt dog');
    await tap('Feed');
    await tap('Groom');
    await tap('Train');
    assert.match(await page.locator('.wild-panel').innerText(), /Training 1/);
    await tap('Rescue');
    await tap('Dispatch rangers');
    await tap('Visit vet hospital');
    await page.waitForFunction(() => Math.abs(esWorld.player.x - 586) < 3);
    await open();
    await tap('Rescue');
    await tap('Treat patient');
    await tap('Visit protected forest');
    await page.waitForFunction(() => Math.abs(esWorld.player.x + 303) < 3);
    await open();
    await tap('Rescue');
    await tap('Release animal');
    assert.match(await page.locator('.wild-panel').innerText(), /1 released/);
    await tap('Farm');
    await tap('Visit pasture');
    await page.waitForFunction(() => Math.abs(esWorld.player.x - 586) < 3);
    await open();
    await tap('Farm');
    await tap('Start goat herd');
    await tap('Breed goats');
    assert.match(await page.locator('.wild-panel').innerText(), /1 kids?/);
    await tap('Saddle horse');
    await press('.board-vehicle');
    await page.waitForFunction(() => esWorld.vehicle?.ridden);
    assert.equal(await page.locator('.trip-controls').getByText('Horn', { exact: false }).count(), 0);
    if (touch) await page.getByRole('button', { name: 'Trot' }).waitFor();
    await page.screenshot({ path: '/tmp/horse-' + touch + '.png' });
    assert.deepEqual(errors, []);
    console.log('passed', touch);
    await page.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

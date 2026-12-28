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
  for (const touch of [true, false]) {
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
    await page.evaluate(() => {
      document.exitPointerLock?.();
      esRide.call('car');
    });
    await press('.board-vehicle');
    await page.waitForFunction(() => esWorld.vehicle?.ridden && window.esRoadTest);
    console.log('boarding', touch);
    await page.screenshot({ path: '/tmp/road-' + touch + '.png' });
    await press('.road-strip button:nth-child(2)');
    await press('.road-strip button:first-child');
    assert.match(await page.locator('.road-panel header').innerText(), /160 pts/);
    await press('.road-panel button:has-text("Insure")');
    await press('.road-panel button:has-text("Stop and wait")');
    await page.screenshot({ path: '/tmp/club-' + touch + '.png' });
    await press('.road-panel header button');
    await page.evaluate(() => {
      esRoadTest.start(168, 0, 0, 15);
      esRoadTest.tick();
    });
    await press('.road-strip button:first-child');
    assert.match(await page.locator('.road-panel header').innerText(), /130 pts/);
    await press('.road-panel button:has-text("Refuel")');
    await press('.road-panel header button');
    await page.evaluate(() => {
      esRoadTest.start(161.5, -15, 0, 16);
      esRoadTest.tick();
    });
    await press('.road-strip button:first-child');
    assert.match(await page.locator('.road-panel').innerText(), /Puncture/);
    await press('.road-panel button:has-text("Claim")');
    await press('.road-panel button:has-text("Refuel")');
    await press('.road-panel header button');
    assert.deepEqual(errors, []);
    console.log('passed', touch);
    await page.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

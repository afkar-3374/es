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
  for (const touch of [false]) {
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
    });
    const menu = async () => {
      await page.keyboard.press('v');
      await press('.card-actions button:has-text("Road Club")');
    };
    const button = (label) => press('.road-panel button:has-text("' + label + '")');
    await menu();
    await button('Buy EV');
    await press('button[aria-label="Paint #fa6347"]');
    await button('Call EV');
    await press('.board-vehicle');
    await page.waitForFunction(() => esWorld.vehicle?.ridden && window.esRoadTest);
    assert.equal(await page.evaluate(() => esWorld.vehicle.color), '#fa6347');
    console.log('EV boarded');
    await page.evaluate(() => {
      esRoadTest.start(168, 0, 0);
      esRoadTest.tick();
    });
    await press('.road-strip button:first-child');
    await button('Park · L2');
    await page.waitForFunction(() => !esWorld.vehicle);
    await menu();
    assert.match(await page.locator('.road-panel').innerText(), /Central L2/);
    await button('Retrieve');
    await page.waitForFunction(() => esWorld.vehicle?.kind === 'car');
    await menu();
    await button('Run theft drill');
    await button('EV 012');
    await button('Sell');
    assert.match(await page.locator('.road-panel header').innerText(), /135 pts/);
    assert.deepEqual(errors, []);
    console.log('EV park, retrieve, recover and sell passed');
    await page.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

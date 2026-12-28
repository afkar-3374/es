import { mkdir } from 'node:fs/promises';
await mkdir('../../Crash', { recursive: true });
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
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
try {
  for (const touch of [process.argv.includes('--touch')]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 840, height: 480 },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 0.55,
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(35000);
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
    const shot = (name) =>
      page.screenshot({ path: '../../Crash/' + (touch ? 'touch-' : 'desktop-') + name + '.jpg' });
    await page.evaluate(() => esRide.call('car'));
    await press('.board-vehicle');
    await page.waitForFunction(() => window.esRoadTest && esWorld.vehicle.ridden);
    await page.evaluate(() => esRoadTest.start(-630, -1198, 0, 0));
    await page.waitForFunction(() => esScene.getObjectByName('Crossing resident')?.position.z < -1180);
    console.log(
      await page.evaluate(() => {
        const obj = esScene.getObjectByName('Crossing resident');
        if (!obj) return esWorld.vehicle;
        const { x, y, z } = obj.position;
        esRoadTest.start(x - 1.9, z, 0, 12);
        const v = esRoadTest.tick();
        return { x, y, z, v };
      }),
    );
    await page.waitForFunction(
      () => Math.abs(esScene.getObjectByName('Crossing resident')?.rotation.z) > 0.4,
      null,
      { timeout: 15000 },
    );
    await shot('pedestrian');
    await page.waitForFunction(() => esScene.getObjectByName('Crossing resident')?.rotation.z === 0);
    console.log('Recovered', touch, errors);
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  server.close();
}

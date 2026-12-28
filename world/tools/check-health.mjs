import { mkdir } from 'node:fs/promises';
await mkdir('../../Phase14', { recursive: true });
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
      viewport: touch ? { width: 390, height: 844 } : { width: 1120, height: 640 },
      hasTouch: touch,
      isMobile: touch,
      deviceScaleFactor: 0.72,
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
      page.screenshot({ path: '../../Phase14/' + (touch ? 'touch-' : 'desktop-') + name + '.jpg' });
    const open = () => press('.care-pill');
    const action = (name) => press('.health-panel button:has-text("' + name + '")');
    await open();
    await shot('panel');
    await page.locator('.health-panel summary').click();
    await action('Fire');
    await page.waitForTimeout(1900);
    await shot('fire');
    for (let i = 0; i < 3; i++) {
      await open();
      await action('Use extinguisher');
    }
    await page.evaluate(() => {
      esWorld.dismountAt = esWorld.player.clone().set(147, 0, -10);
    });
    await page.waitForTimeout(1500);
    await shot('hospital');
    await open();
    await action('Hand over');
    if (process.argv.includes('--drills')) {
      for (const [kind, task] of [
        ['Flood', 'Throw rescue line'],
        ['Landslide', 'Clear rubble'],
        ['Missing person', 'Find hiker'],
      ]) {
        await open();
        if (!(await page.locator('.health-panel details').evaluate((e) => e.open)))
          await page.locator('.health-panel summary').click();
        await action(kind);
        await page.waitForFunction(() => !esWorld.dismountAt);
        await shot(kind.split(' ')[0]);
        if (kind !== 'Flood') {
          await open();
          assert.ok(await page.getByText(task, { exact: true }).isDisabled());
          await press('[aria-label="Close health"]');
          await page.evaluate(() => {
            esWorld.dismountAt = esWorld.player.clone().set(135, 0, -12);
          });
          await page.waitForFunction(() => !esWorld.dismountAt);
        }
        await open();
        await action(task);
        await page.evaluate(() => {
          esWorld.dismountAt = esWorld.player.clone().set(147, 0, -10);
        });
        await page.waitForFunction(() => !esWorld.dismountAt);
        await open();
        await action('Hand over');
        console.log(kind, 'passed');
      }
    }
    await page.evaluate(() => {
      esWorld.arrivalYaw = 0;
      esWorld.dismountAt = esWorld.player.clone().set(125, 0, 9);
    });
    await page.waitForFunction(() => !esWorld.dismountAt);
    await open();
    await action(touch ? 'helicopter' : 'Ambulance');
    await page.waitForTimeout(6500);
    await shot('pickup');
    await page.waitForFunction(
      () =>
        document.querySelector('.care-hint')?.innerText.includes('triage') ||
        document.querySelector('.care-hint')?.innerText.includes('Doctor'),
      null,
      { timeout: 18000 },
    );
    await page.waitForFunction(() => !document.querySelector('.care-hint'));
    console.log('Hospital and rescue passed', touch);
    await page.evaluate(() => esRide.call('car'));
    await press('.board-vehicle');
    await page.waitForFunction(() => window.esRoadTest && esWorld.vehicle.ridden);
    await page.evaluate(() => {
      esRoadTest.start(161.5, -15, 0, 16);
      esRoadTest.tick();
    });
    await page.waitForTimeout(450);
    await shot('crash');
    assert.ok(Number(await page.locator('.care-pill').innerText()) < 100);
    await open();
    await action('First aid');
    assert.equal(Number(await page.locator('.care-pill').innerText()), 100);
    console.log('Crash and aid passed', touch);
    assert.deepEqual(errors, []);
    console.log('passed', touch);
    await page.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}

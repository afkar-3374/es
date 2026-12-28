import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const dir = '../../Phase11/graphics/';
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
    (process.env.METRO_URL || 'http://127.0.0.1:8811/') +
      '?debug=1&quality=fast&time=' +
      (touch ? '21:00' : '14:00'),
    { waitUntil: 'domcontentloaded' },
  );
  await page.locator('.fair-enter').click({ timeout: 120000 });
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  if (process.argv.includes('--coast')) {
    await page.evaluate(() => {
      esWorld.dismountAt = esWorld.player.clone().set(-1480, 0.12, 840);
    });
    await page.waitForFunction(() => document.querySelector('.rail-prompt')?.textContent.includes('Ocean Harbour'));
  }
  if (touch) await tap(page.locator('.rail-prompt'));
  else await page.keyboard.press('e');
  await page.locator('.metro-kiosk').waitFor();
  assert.equal(await page.locator('.station-stops button').count(), 20);
  await shot('network');
  await tap('Card');
  await tap('Recharge 4 rides');
  await page.getByText('8 rides', { exact: true }).waitFor();
  await tap('Jobs');
  await tap('Station manager · Assign gates');
  for (let i = 0; i < 3; i++) {
    const code = (await page.locator('.dispatch p').last().innerText()).split(' · ').at(-1);
    const row = page.locator('.dispatch .station-stops button').filter({ hasText: code });
    const gate = (await row.locator('small').first().innerText()).split(' · ').at(-1);
    await tap(gate);
  }
  await page.getByText(/Shift complete/).waitFor();
  await tap('Regional');
  await shot('departures');
  const service = process.argv.includes('--coast')
    ? touch
      ? 'Reef express'
      : 'Island ferry'
    : process.argv.includes('--road')
      ? touch
        ? 'Electric bus'
        : 'Local bus'
      : touch
        ? 'Night sleeper'
        : 'Passenger flight';
  const option = page.locator('.dispatch .station-stops button').filter({ hasText: service }).first();
  const destination = (await option.innerText()).split('\n')[0];
  console.log('Boarding', await option.innerText());
  await tap(option);
  await page.locator('#regional-status').waitFor();
  if (service === 'Night sleeper' || service === 'Reef express') {
    await tap('Stand');
    await tap('Walk forward');
    await shot('walk');
    await tap('Sit');
    if (service === 'Night sleeper') {
      await tap('Sleep');
      await tap('Wake');
    }
  }
  await page.waitForFunction(
    () => document.querySelector('#regional-status')?.textContent.includes('Next'),
    undefined,
    { timeout: 55000 },
  );
  await shot(service.replace(' ', '-'));
  await page.waitForFunction(() => !esWorld.seat, undefined, { timeout: 53000 });
  await page.locator('.rail-prompt').waitFor();
  await tap(page.locator('.rail-prompt'));
  await tap('Card');
  await page.getByText('9 rides', { exact: true }).waitFor();
  assert.equal(await page.locator('dialog header strong').innerText(), destination);
  console.log('Arrived', await page.locator('dialog header').innerText());
  assert.deepEqual(errors, []);
  console.log('Regional trip and card passed');
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(-380));
  await shot('error');
  throw e;
} finally {
  await browser.close();
}

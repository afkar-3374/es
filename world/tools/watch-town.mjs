// One visible browser and a disposable, loopback-only town. No persistent or cloud accounts.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { writeFileSync, appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { store } from '../server/store.mjs';
import { handler } from '../server/index.mjs';

const report = new URL('../../../Browser-check.log', import.meta.url);
const db = await store(':memory:');
const server = createServer(handler(db));
let browser, page;
let errors = 0;
writeFileSync(report, 'Sparkzz Zity • Local browser check\n');
function note(message) {
  console.log(message);
  appendFileSync(report, new Date().toISOString() + ' ' + message + '\n');
}
async function caption(message) {
  note(message);
  if (!page || page.isClosed()) return;
  await page.evaluate((text) => {
    let bar = document.getElementById('town-test-status');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'town-test-status';
      bar.style.cssText =
        'position:fixed;left:50%;top:15%;transform:translateX(-50%);max-width:52%;padding:11px 22px;text-align:center;border-radius:18px;background:#182253ed;color:white;box-shadow:0 3px 0 #efb94c;pointer-events:none;z-index:2147483646;font:700 16px system-ui';
      document.body.appendChild(bar);
    }
    bar.textContent = text;
  }, message);
}
async function check() {
  const url = 'http://127.0.0.1:' + server.address().port + '/?debug=1&quality=fast';
  browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    chromiumSandbox: false,
    slowMo: 320,
    args: ['--start-maximized', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'],
  });
  page = await browser.newPage({ viewport: null, serviceWorkers: 'block' });
  page.setDefaultTimeout(25000);
  page.on('pageerror', (e) => {
    errors++;
    note('Page error • ' + e.message.slice(0, 200));
  });
  page.on('console', (m) => {
    if (m.type() === 'error' && /webgl|shader|three\./i.test(m.text())) {
      errors++;
      note(m.text().slice(0, 250));
    }
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const spot = async (x, z) =>
    page.waitForFunction(
      ([x, z]) => {
        const p = window.esWorld?.player;
        return p && Math.hypot(p.x - x, p.z - z) < 7;
      },
      [x, z],
    );
  const unlock = () => page.evaluate(() => document.exitPointerLock?.());
  const ready = async () => {
    await page.locator('.fair-enter').waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => document.querySelector('.fair-enter')?.disabled === false && window.esGl?.getContext()?.isContextLost() === false,
      null,
      { timeout: 60000 },
    );
  };
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await caption('1 / 8  •  Checking the 3D town');
  await ready();
  await wait(1800);
  await caption('2 / 8  •  Registering a temporary resident in Zity Central');
  await button('Resident').click();
  await button('Create free account').click();
  await page.locator('input[name="user"]').fill('town-browser-check');
  await page.locator('input[name="password"]').fill(randomBytes(18).toString('hex'));
  await page.locator('input[autocomplete="nickname"]').fill('Town Test');
  await page.locator('.fair-enter').click();
  await page.locator('.hud').waitFor();
  await unlock();
  await spot(0, 16.4);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })));
  await button('My ID').click();
  for (const [label, value] of [['Clothes', '7'], ['Skin tone', '3'], ['Hair colour', '3'], ['Face shape', '3'], ['Hair style', '3'], ['Accessory', '3']]) {
    await page.getByLabel(label).selectOption(value);
  }
  await page.getByRole('button', { name: 'Save character' }).click();
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).me?.look === 8191);
  await page.getByRole('button', { name: 'Close phone' }).click();
  await page.locator('canvas').click({ position: { x: 500, y: 300 } });
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
  });
  const walked = await page.evaluate(() => ({ x: window.esWorld.player.x, z: window.esWorld.player.z }));
  await wait(1100);
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }));
  });
  const ran = await page.evaluate(() => ({ x: window.esWorld.player.x, z: window.esWorld.player.z }));
  const inputAfterRun = await page.evaluate(() => ({ forward: window.esInput.forward, run: window.esInput.run }));
  if (Math.hypot(ran.x - walked.x, ran.z - walked.z) < 0.55) throw Error('Run movement did not advance the resident: ' + JSON.stringify({ walked, ran, inputAfterRun }));
  await wait(500);
  const groundedBeforeJump = await page.evaluate(() => window.esWorld.player.y);
  await page.evaluate(() => { window.esInput.jump = true; });
  await wait(300);
  const afterJump = await page.evaluate(() => ({ y: window.esWorld.player.y, jump: window.esInput.jump, swimming: window.esWorld.swimming }));
  if (afterJump.y <= groundedBeforeJump + 0.2) throw Error('Jump did not lift resident: ' + JSON.stringify({ groundedBeforeJump, afterJump }));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })));
  await button('Friends').click();
  await page.getByRole('button', { name: 'Eat 🍎' }).click();
  await wait(250);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })));
  await button('Friends').click();
  await page.getByRole('button', { name: 'Sleep 💤' }).click();
  await wait(250);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' })));
  await page.getByRole('button', { name: 'Close phone' }).click();
  note('Phase 3.1 • 8191 appearance saved; Shift+W movement and Space jump advanced in Chrome; Eat and Sleep actions were triggered.');
  await wait(3000);
  await caption('3 / 8  •  Buying chaya with the welcome grant');
  await button('Open phone').click();
  await button('Explore').click();
  await page.getByRole('button',{name:/Chaya · 12/}).click();
  await page.waitForFunction(async () => (await (await fetch('/api/state')).json()).me?.coins === 4988,null,{polling:600});
  await caption('4 / 8  •  Taking SparkGo to Thunder Fort');
  await page.getByRole('button',{name:/SparkGo · 20/}).click();
  await page.getByRole('button',{name:/Thunder Fort/}).click();
  await page.locator('.seated').waitFor();
  await page.locator('.seated').waitFor({state:'hidden',timeout:90000});
  await spot(-1480,-820);
  await wait(1500);
  await caption('5 / 8  •  Previewing a modern villa in Palm Heights');
  await page.locator('.es-launch').click({ force: true });
  await button('Plots').click();
  const design = page.getByLabel('House design');
  await design.selectOption('Modern villa');
  await button('Preview in 3D').click();
  await button('Choose this plot').waitFor();
  await wait(3700);
  await caption('6 / 8  •  Reserving and claiming the test home');
  await button('Choose this plot').click();
  if (await design.inputValue() !== 'Modern villa') throw Error('Preview reset the selected style');
  await button('Reserve free for 5 minutes').click();
  await page.getByPlaceholder(/Name your home/).fill('Palm House');
  await button('Claim free home').click();
  await button('Enter').waitFor();
  await wait(1400);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await caption('7 / 8  •  Reloading and waking up at home');
  await ready();
  await page.locator('.fair-enter').filter({ hasText: 'Wake up at home' }).click();
  await button('Leave home').waitFor();
  const saved = await page.evaluate(async () => (await (await fetch('/api/state')).json()).homes[0]?.style);
  if (saved !== 'Modern villa') throw Error('Incorrect home style after reload');
  await page.waitForFunction(() => window.esWorld.player.y >= 1600);
  await unlock();
  await wait(3500);
  await button('Leave home').click();
  await page.waitForFunction(() => window.esWorld.player.y < 1000);
  await caption('8 / 8  •  Testing the arcade and visiting Wonder Bay');
  await button('Open phone').click();
  await button('Games').click();
  await button('Cricket').click();
  for (let i = 0; i < 5; i++) {
    await button('Swing').click();
    await wait(480);
  }
  await button('Play again').waitFor();
  await button('All games').click();
  await button('Funfair').click();
  await spot(-1540, 259);
  await button('Open phone').click();
  await button('Explore').click();
  await page.getByRole('button', {name: /Wonder Bay/}).click();
  await page.locator('.board-vehicle').click();
  await page.waitForFunction(() => window.esWorld.seat?.wheel && window.esWorld.seat.eye.y < 4);
  // Catch a static camera even when the wheel mesh itself still rotates.
  await page.waitForFunction(() => window.esWorld.seat?.eye.y > 7 && window.esCamera.position.y > 7,
    null, { timeout: 22000 });
  await page.getByRole('button', {name: /Get off/}).click();
  await caption('9 / 9  •  Buying a car, calling it and boarding in resident mode');
  await button('Open phone').click();
  await button('Explore').click();
  await button('🛵 Motors').click();
  await page.getByRole('button', {name: /🚗 car/}).click();
  await button(/Buy for ⚡ 80/).click();
  await button('Bring my car').click();
  await page.locator('.board-vehicle').waitFor({ state: 'visible' });
  await page.locator('.board-vehicle').click();
  await page.waitForFunction(() => window.esWorld.vehicle?.kind === 'car' && window.esWorld.vehicle?.ridden);
  await page.getByRole('button', {name: /Get off/}).click();
  await caption(
    errors ? 'Walkthrough finished with browser errors. See Browser-check.log.' : 'All eight steps passed. You can take over now.',
  );
  await wait(3500);
  await page.evaluate(() => document.getElementById('town-test-status')?.remove());
}
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  note('Watching Sparkzz Zity with a temporary database. Close the browser to end the test.');
  await check();
  if (errors) process.exitCode = 1;
} catch (error) {
  process.exitCode = 1;
  note('Check stopped • ' + error.message.slice(0, 400));
  if (page && !page.isClosed()) await caption('Check stopped. The window is yours. See Browser-check.log.').catch(() => {});
} finally {
  if (!process.argv.includes('--auto-close') && page && !page.isClosed()) await page.waitForEvent('close', { timeout: 0 }).catch(() => {});
  if (browser) await browser.close().catch(() => {});
  server.closeAllConnections();
  server.close();
  db.close();
}

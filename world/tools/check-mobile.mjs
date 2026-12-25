import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { store } from '../server/store.mjs';
import { handler } from '../server/index.mjs';

const db = await store(':memory:');
const server = createServer(handler(db));
let browser;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  browser = await chromium.launch({ channel: 'chrome', headless: false, chromiumSandbox: false });
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, screen: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/?debug=1&quality=auto&cam=-1680,-320`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.fair-enter') && !document.querySelector('.fair-enter').disabled && window.esGl?.getContext()?.isContextLost() === false, null, { timeout: 60000 });
  await page.locator('.fair-enter').click();
  await page.locator('.hud').waitFor();
  await page.getByRole('button', { name: 'Jump' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Swim mode' }).waitFor({ state: 'visible' });
  const layout = await page.evaluate(() => {
    const jump = document.querySelector('[aria-label="Jump"]').getBoundingClientRect();
    const swim = document.querySelector('[aria-label="Swim mode"]').getBoundingClientRect();
    const stick = document.querySelector('.stick').getBoundingClientRect();
    return { jump: [jump.x, jump.y, jump.width, jump.height], swim: [swim.x, swim.y, swim.width, swim.height], stick: [stick.x, stick.y, stick.width, stick.height], deviceDpr: window.devicePixelRatio, renderDpr: window.esGl.getPixelRatio(), renderer: window.esGl.getContext().getParameter(window.esGl.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 0x1f01) };
  });
  if (layout.jump[0] < layout.stick[0] + layout.stick[2] && layout.jump[1] < layout.stick[1] + layout.stick[3] && layout.jump[1] + layout.jump[3] > layout.stick[1]) throw new Error('Jump button overlaps the walk joystick');
  const beforeJump = await page.evaluate(() => window.esWorld.player.y);
  await page.getByRole('button', { name: 'Jump' }).tap();
  await page.waitForFunction((y) => window.esWorld.player.y > y + 0.2, beforeJump, { timeout: 2500 });
  await page.getByRole('button', { name: 'Swim mode' }).tap();
  await page.waitForFunction(() => window.esWorld.swimming === true);
  await page.evaluate(() => { window.esInput.joystick.x = -1; });
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const swim = await page.evaluate(() => ({ x: window.esWorld.player.x, y: window.esWorld.player.y, ground: window.esGround(window.esWorld.player.x, window.esWorld.player.z), swimming: window.esWorld.swimming }));
  await page.evaluate(() => { window.esInput.joystick.x = 0; });
  if (!(swim.ground < 0 && swim.y > -0.9 && swim.y < -0.4)) throw new Error('Swimmer did not enter water and float at the surface: ' + JSON.stringify(swim));
  await page.screenshot({ path: '/tmp/es-town-phase31-touch.png' });
  if (errors.length) throw new Error('Browser errors: ' + errors.join(' | '));
  console.log(JSON.stringify({ pass: true, layout, jump: 'tap delivered', swim, errors }));
} finally {
  if (browser) await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

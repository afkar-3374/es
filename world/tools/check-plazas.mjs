import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { stations } from '../src/town/rail.mjs';
import { gatePosition } from '../src/town/stationSites.ts';
import { ground } from '../src/town/island.ts';
const dir = '../../Transit/' + (process.argv[2] || 'after') + '/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({
  viewport: { width: 740, height: 600 },
  deviceScaleFactor: 0.65,
  serviceWorkers: 'block',
});
try {
  await page.goto('http://127.0.0.1:8812/?debug=1&quality=fast&time=14:00');
  await page.locator('.fair-enter').click({ timeout: 100000 });
  await page.locator('.hud').waitFor();
  await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
  for (const d of stations) {
    if (process.argv.length > 3 && !process.argv.slice(3).includes(d.id)) continue;
    const g = gatePosition(d.id);
    await page.evaluate(
      ([x, y, z]) => {
        esWorld.freeCam = null;
        esWorld.dismountAt = esWorld.player.clone().set(x, y + 0.18, z);
      },
      [d.x, ground(d.x, d.z), d.z],
    );
    await page.waitForFunction((id) => !esWorld.dismountAt && !!esScene.getObjectByName('Metro gate ' + id), d.id);
    await page.evaluate(
      ([x, y, z]) => {
        esWorld.freeCam = { at: esWorld.player.clone().set(x, y + 34, z + 8), yaw: 0, pitch: -1.34 };
      },
      [g.x, ground(g.x, g.z), g.z],
    );
    await page.waitForTimeout(430);
    await page.screenshot({ path: dir + d.id + '.jpg', quality: 90 });
    console.log(d.id);
  }
} finally {
  await browser.close();
}

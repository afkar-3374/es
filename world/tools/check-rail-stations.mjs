import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { stations, tracks, connections } from '../src/town/rail.mjs';
import { ground } from '../src/town/island.ts';
const dir = '../../Phase10/graphics/';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  ...(process.env.CHROME ? {executablePath:process.env.CHROME}:{channel:'chrome'}),
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const page = await browser.newPage({
  viewport: { width: 1080, height: 660 },
  deviceScaleFactor: 0.62,
  serviceWorkers: 'block',
});
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const section = process.argv[2] || 'all';
const shot = async (name) => {
  await page.waitForTimeout(450);
  await page.screenshot({ path: dir + name + '.jpg', quality: 90 });
};
try {
  await page.goto((process.env.METRO_URL || 'http://127.0.0.1:8811/') + '?debug=1&quality=fast&time=15:00', {
    waitUntil: 'domcontentloaded',
  });
  await page.locator('.fair-enter').click({ timeout: 120000 });
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  for (const [index, d] of stations.entries()) {
    if (section !== 'all' && Math.floor(index / 7) !== +section && !section.split(',').includes(d.id)) continue;
    await page.evaluate(
      ([x, y, z]) => {
        esWorld.freeCam = null;
        esWorld.dismountAt = esWorld.player.clone().set(x, y + 0.18, z);
        esWorld.arrivalYaw = -0.58;
      },
      [d.x, ground(d.x, d.z), d.z],
    );
    await page.waitForFunction((id) => !esWorld.dismountAt && esScene.getObjectByName('Metro gate ' + id), d.id, {
      timeout: 9000,
    });
    const visible = connections(d.id)
      .filter((l) => l.y > 0)
      .map((l) => l.id);
    await page.waitForFunction(
      (ids) => ids.every((id) => esScene.getObjectByName('Track ' + id) && esScene.getObjectByName('Metro ' + id)),
      visible,
      { timeout: 9000 },
    );
    await shot('gate-' + d.id);
    await page.evaluate((id) => {
      const gate = esScene.getObjectByName('Metro gate ' + id);
      esWorld.dismountAt = gate.position.clone();
      esWorld.dismountAt.z += 2.6;
      esWorld.dismountAt.y += 0.18;
      esWorld.arrivalYaw = 0;
    }, d.id);
    await page.locator('.rail-board').waitFor({ timeout: 7000 });
    await page.keyboard.press('e');
    const kiosk = page.getByRole('dialog',{name:d.name+' metro'});
    await kiosk.waitFor({timeout:9000});
    assert.equal(await kiosk.locator('.station-stops button').count(),stations.length-1);
    for(const link of connections(d.id)){
      const other=stations.find(s=>s.id===(link.a===d.id?link.b:link.a));
      assert.ok(await kiosk.getByText(other.name,{exact:false}).count(), other.name);
    }
    console.log('Gate',d.id, visible);
    await kiosk.getByRole('button',{name:'Close station'}).click();
    const t = tracks.find((l) => visible.includes(l.id));
    if (t) {
      await page.evaluate(
        ({ t, id }) => {
          const end = t.b === id;
          const u = end ? t.length + 15 : -15,
            v = 29;
          esWorld.freeCam = {
            at: esWorld.player.clone().set(t.x + u * t.c + v * t.s, t.y + 13, t.z - u * t.s + v * t.c),
            yaw: t.yaw + (end ? 0.71 : -0.71),
            pitch: -0.34,
          };
        },
        { t, id: d.id },
      );
      await shot('sky-' + d.id);
    }
  }
  assert.deepEqual(errors, []);
  console.log('Station checks passed', section);
} finally {
  await browser.close();
}

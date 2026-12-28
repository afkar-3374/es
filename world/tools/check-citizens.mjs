import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const realNow = Date.now;
const offset = Date.parse('2026-12-28T11:00:00+05:30') - realNow();
Date.now = () => realNow() + offset;
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const dir = '../../Phase16/';
await mkdir(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const touch of [process.argv.includes('--touch')]) {
    const p = await b.newPage({
      viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 660 },
      isMobile: touch,
      hasTouch: touch,
      deviceScaleFactor: 0.72,
      serviceWorkers: 'block',
    });
    const errors = [];
    p.on('pageerror', (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    p.setDefaultTimeout(65000);
    const shot = (n) => p.screenshot({ path: dir + (touch ? 'phone-' : 'desktop-') + n + '.jpg' });
    const click = async (l) => (touch ? l.tap() : l.click());
    const press = (n) => click(p.getByRole('button', { name: n, exact: true }));
    try {
      await p.goto(url + '?debug=1&quality=fast&time=' + (touch ? '19:00' : '08:00'), {
        waitUntil: 'domcontentloaded',
      });
      await click(p.locator('.fair-enter:enabled'));
      await p.locator('.hud').waitFor();
      await p.evaluate(() => document.exitPointerLock?.());
      await p.waitForFunction(() => window.esScene?.getObjectByName('Neighbourhood central')?.children.length > 0);
      console.log(
        'Square',
        await p.evaluate(() =>
          esScene.getObjectByName('Neighbourhood central').children.map((c) => [c.name, c.userData.activity]),
        ),
      );
      await shot('plaza');
      const hit = await p.evaluate(() => {
        const pos = esScene.getObjectByName('Guide Amina').position.clone();
        pos.y += 1.2;
        pos.project(esCamera);
        return {
          x: ((pos.x + 1) * innerWidth) / 2,
          y: ((1 - pos.y) * innerHeight) / 2,
          label: esPick(pos.x, pos.y),
        };
      });
      console.log('Pick', hit);
      assert.match(hit.label ?? '', /Amina/);
      if (touch) await p.touchscreen.tap(hit.x, hit.y);
      else {
        await press('Open phone');
        await press('Town');
        await press('Locals');
        await click(p.locator('.neighbours button').filter({ hasText: 'Amina' }).first());
      }

      await press('Family');
      await p.locator('.chat-line').filter({ hasText: 'share a home' }).waitFor();
      await shot('chat');
      await press('← Neighbourhood');
      await shot('directory');
      assert.ok(await p.locator('.neighbours').evaluate((e) => e.scrollWidth <= e.clientWidth + 2));
      await click(p.locator('.neighbours button').filter({ hasText: 'Amina' }).first());
      await p.locator('.chat-line').filter({ hasText: 'family' }).waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.neighbours').waitFor({ state: 'detached' });
      await p.keyboard.press('5');
      await p.waitForFunction(() => esScene.getObjectByName('Town patrol'), null, { timeout: 12000 });
      await p.waitForTimeout(2500);
      await shot('reaction');
      assert.deepEqual(errors, []);
      console.log('Passed', touch ? 'mobile' : 'desktop');
    } catch (e) {
      console.log((await p.locator('body').innerText()).slice(0, 380));
      await shot('failure');
      throw e;
    }
  }
} finally {
  await b.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

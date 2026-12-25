import assert from 'node:assert/strict';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { store } from '../server/store.mjs';
import { townServer, offlineSettings } from '../server/index.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };
import plots from '../src/town/zityPlots.json' with { type: 'json' };

const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: !process.env.ZITY_DISPLAY,
  args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const session = await p.context().newCDPSession(p);
  const button = (name) => p.getByRole('button', { name, exact: true });
  const enter = async () => {
    await p.goto(url + '?quality=fast&debug=1', { waitUntil: 'domcontentloaded' });
    await p.locator('.fair-enter:enabled').waitFor({ timeout: 60000 });
    const ready = await p.evaluate(() => performance.now());
    await p.locator('.fair-enter').tap();
    await p.locator('.hud').waitFor();
    return { ready: Math.round(ready), hud: Math.round(await p.evaluate(() => performance.now())) };
  };
  if (process.argv.includes('--performance')) {
    for (const rate of [1, 4]) {
      await session.send('Emulation.setCPUThrottlingRate', { rate });
      await session.send('Network.enable');
      await session.send('Network.setCacheDisabled', { cacheDisabled: true });
      const timing = await enter();
      await p.waitForTimeout(1500);
      const result = await p.evaluate(async () => {
        const canvas = esGl.domElement,
          gl = esGl.getContext();
        const stats = [];
        let last = performance.now(),
          start = last;
        while (last - start < 5000) {
          const now = await new Promise(requestAnimationFrame);
          if (now > last) stats.push(now - last);
          last = now;
        }
        const avg = (stats.length * 1000) / (last - start);
        stats.sort((a, b) => a - b);
        return {
          fps: +avg.toFixed(1),
          p95ms: Math.round(stats[Math.floor(stats.length * 0.95)]),
          draws: esGl.info.render.calls,
          canvas: [canvas.width, canvas.height],
          lost: gl.isContextLost(),
        };
      });
      console.log({ rate, ...timing, ...result });
      assert.ok(result.fps > 0 && !result.lost);
      await p.locator('.es-launch').tap();
      await button('Explore').tap();
      await p.locator('.es-grid button').filter({ hasText: 'Sunset Beach' }).first().tap();
      await p.waitForFunction(() => Math.abs(esWorld.player.x + 1630) < 2);
      assert.equal(await p.evaluate(() => esGl.getContext().isContextLost()), false);
      await p.evaluate(() => localStorage.clear());
    }
  } else {
    const token = await db.auth({
      op: 'register',
      user: 'Hana',
      name: 'Hana',
      look: 2,
      password: 'test-only-housing',
      age: 'adult',
      gender: 'private',
    });
    await p.context().addCookies([{ name: 'es_session', value: token, url }]);
    const id = db.session(token),
      plot = 36,
      lot = plots[plot - 1];
    await db.action(id, { op: 'reserve', plot });
    await db.action(id, { op: 'claim', plot, title: 'Harbour House', style: catalog.styles[0] });
    await enter();
    const inside = () => p.waitForFunction(() => esWorld.player.y > 1599 && !esWorld.dismountAt);
    await inside();
    for (const style of catalog.styles) {
      const h = db.read(id).homes.find((h) => h.plot === plot);
      const response = await p.request.post(url + 'api/action', {
        data: {
          op: 'decorate',
          plot,
          style,
          title: h.title,
          wall: h.wall,
          floor: h.floor,
          fabric: h.fabric,
          access: h.access,
          layout: 0,
        },
      });
      assert.ok(response.ok(), await response.text());
      await button('Leave home').tap();
      await p.waitForFunction(
        ({ x, z }) => !esWorld.dismountAt && Math.hypot(esWorld.player.x - x, esWorld.player.z - z - 10) < 1,
        lot,
      );
      await p.waitForFunction(() => !!esScene.getObjectByProperty('name', 'District central'));
      await p.waitForFunction(() => {
        let seen = false;
        esScene.traverseVisible((o) => {
          if (o.userData.interact?.label === 'Front door') seen = true;
        });
        return seen;
      });
      await p.evaluate(async () => {
        let door;
        esScene.traverseVisible((o) => {
          if (o.userData.interact?.label === 'Front door') door = o.userData.interact;
        });
        await door.onUse();
      });
      await inside();
      assert.equal(db.read(id).homes[0].style, style);
      console.log(style, 'gate and entrance passed');
    }
    await enter();
    await inside();
    assert.equal(db.read(id).me.coins, 5000);
    assert.equal(db.read(id).me.start, 'home:' + plot);
    console.log('saved home reload and single grant passed');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

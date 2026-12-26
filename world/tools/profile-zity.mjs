import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
await mkdir('../../Performance', { recursive: true });
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: !!process.env.SOFTWARE,
  args: process.env.SOFTWARE
    ? ['--enable-unsafe-swiftshader']
    : ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'],
});
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      hasTouch: touch,
      viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
      serviceWorkers: 'block',
    });
    p.on('pageerror', (e) => console.log('error', e.message));
    await p.goto(url + '?debug=1&time=15:00&weather=clear' + (process.env.FAIR ? '&cam=-1530,235.5,2.02' : ''));
    await p.locator('.fair-enter').click({ timeout: 90000 });
    await p.locator('.hud').waitFor();
    await p.evaluate(() => document.exitPointerLock?.());
    console.log(
      await p.evaluate(() => {
        const gl = esGl.getContext();
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
      }),
    );
    await p.waitForTimeout(3000);
    assert.ok(await p.evaluate(() => !esGl.getContext().isContextLost()));
    console.log(
      await p.evaluate(async () => {
        esInput.forward = 1;
        let last = performance.now(),
          start = last,
          d = [],
          calls = 0,
          tris = 0;
        do {
          await new Promise(requestAnimationFrame);
          let t = performance.now();
          d.push(t - last);
          last = t;
          calls += esGl.info.render.calls;
          tris += esGl.info.render.triangles;
        } while (last - start < 5200);
        esInput.forward = 0;
        d.sort((a, b) => a - b);
        return {
          fps: Math.round(((1000 * d.length) / (last - start)) * 10) / 10,
          p95: Math.round(d[Math.floor(d.length * 0.95)]),
          calls: Math.round(calls / d.length),
          triangles: Math.round(tris / d.length),
          size: [esGl.domElement.width, esGl.domElement.height],
        };
      }),
    );
    console.log(
      await p.evaluate(() => {
        const data = {};
        let n = 0;
        esScene.traverse((o) => n++);
        const render = esGl.renderBufferDirect;
        esGl.renderBufferDirect = function (cam, scene, geo, mat, o, g) {
          const k = o.name || o.parent?.name || mat.type;
          data[k] =
            (data[k] || 0) +
            Math.round(
              (Math.min(geo.drawRange.count, g?.count || geo.index?.count || geo.attributes.position.count) *
                (o.isInstancedMesh ? o.count : 1)) /
                3,
            );
          return render.apply(this, arguments);
        };
        esGl.render(esScene, esCamera);
        esGl.renderBufferDirect = render;
        return [
          n,
          Object.entries(data)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 12),
        ];
      }),
    );
    await p.screenshot({ path: '../../Performance/' + (process.argv[2] || 'profile') + touch + '.jpg' });
    await p.close();
  }
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

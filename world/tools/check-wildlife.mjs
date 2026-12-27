import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const folder = '../../Phase8/wildlife/';
await mkdir(folder, { recursive: true });
const night = process.argv.includes('--night'),
  touch = night || process.argv.includes('--touch');
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
});
const p = await browser.newPage({
  viewport: touch ? { width: 390, height: 844 } : { width: 1100, height: 668 },
  hasTouch: touch,
  isMobile: touch,
  deviceScaleFactor: 0.8,
  serviceWorkers: 'block',
});
const errors = [];
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.message);
});
p.on('console', (m) => {
  if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
});
p.setDefaultTimeout(25000);
const tap = async (name) => {
  const button = p.getByRole('button', { name, exact: true });
  await (touch ? button.tap() : button.click());
};
const snap = async (name) => {
  await p.waitForTimeout(630);
  await p.screenshot({ path: folder + (night ? 'night-' : 'day-') + name + '.jpg', quality: 88 });
};
const guide = async () => {
  await tap('Open phone');
  await tap('Town');
  await tap('Wildlife');
  await p.locator('.wild-heading').waitFor();
};
const visit = async (name, id) => {
  await tap('Visit ' + name);
  await p.waitForFunction((id) => !!esScene.getObjectByName('Habitat ' + id), id);
  await p.waitForTimeout(1000);
  const report = await p.evaluate(() => {
    let calls = 0,
      tris = 0;
    const g = esGl,
      render = g.renderBufferDirect;
    g.renderBufferDirect = function (c, s, geo, mat, o, group) {
      let a = o;
      while (a && !a.name?.startsWith('Habitat ')) a = a.parent;
      if (a) {
        calls++;
        tris += (geo.index?.count || geo.attributes.position.count) / 3;
      }
      return render.apply(this, arguments);
    };
    try {
      g.render(esScene, esCamera);
    } finally {
      g.renderBufferDirect = render;
    }
    return {
      calls,
      tris,
      night: esWorld.night,
      loaded: esScene.children.filter((c) => c.name?.startsWith('Habitat ')).length,
    };
  });
  console.log(name, report);
  assert.equal(report.loaded, 1);
  assert.ok(report.calls > 0 && report.calls <= (id === "sea" ? 13 : 10));
  assert.equal(report.night > 0.55, night);
  await snap(id);
};
const position = (k) => p.evaluate((k) => esScene.getObjectByName('Wildlife ' + k).position.toArray(), k);
try {
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await p.goto(url + '?debug=1&quality=fast&weather=clear&time=' + (night ? '22:30' : '11:00'), {
    waitUntil: 'domcontentloaded',
  });
  await p.locator('.fair-enter').click({ timeout: 90000 });
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  await guide();
  await snap('guide');
  assert.ok(await p.locator('.wild-guide').evaluate((e) => e.scrollWidth <= e.clientWidth + 2));
  if (!night) {
    await visit('Orchard pasture', 'farm');
    const before = await position('cow');
    await guide();
    assert.notDeepEqual(before, await position('cow'));
    await tap('Cow · Offer grass');
    await snap('feed');
    assert.ok(await p.evaluate(() => esScene.getObjectByName('Wildlife cow').children.at(-1).visible));
    await guide();
  } else {
    await visit('Orchard pasture', 'farm');
    await guide();
    assert.ok(await p.getByRole('button', { name: 'Cow · Resting' }).isDisabled());
  }
  await visit('Forest clearing', 'wood');
  const owl = await position('owl');
  await guide();
  if (night) {
    assert.notDeepEqual(owl, await position('owl'));
    await tap('Owl · Watch the owl');
    await snap('owl');
  } else {
    assert.ok(await p.getByRole('button', { name: 'Owl · Flies at night' }).isDisabled());
    await tap('Elephant · Watch the trunk');
    await snap('elephant');
  }
  await guide();
  if (!night) {
    await visit('Dolphin point', 'sea');
    await guide();
    await tap('Dolphin · Watch a leap');
    await p.waitForFunction(() => esScene.getObjectByName('Wildlife dolphin').position.y > 1);
    await snap('leap');
    await guide();
    await visit('Tea stall', 'market');
    await guide();
    await tap('Kuttu · Give a biscuit');
    await guide();
  }
  await visit('Central garden', 'garden');
  assert.ok(
    await p.evaluate(() => !esScene.getObjectByName('Habitat wood') && !esScene.getObjectByName('Habitat sea')),
  );
  assert.deepEqual(errors, []);
  console.log('Wildlife passed', night ? 'night' : 'day', touch ? 'touch' : 'desktop');
} catch (e) {
  console.error((await p.locator('body').innerText()).slice(0, 700));
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

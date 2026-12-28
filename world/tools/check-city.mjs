import { chromium } from 'playwright';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const db = await store(':memory:');
const server = townServer(db, offlineSettings());
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const dir = '../../Town22/';
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 2,
    password: 'offline-test-town',
    gender: 'private',
    age: 'adult',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1000, height: 670 },
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: 0.75,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error' && /Shader|WebGL/.test(m.text())) {
      console.error(m.text().slice(0, 220));
      errors.push(m.text());
    }
  });
  p.on('response', async (r) => {
    if (r.url().endsWith('/api/action') && !r.ok()) console.log('Error', await r.text());
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  const click = async (l) => {
    console.log(name, String(l).slice(-80));
    await (touch ? l.tap() : l.click());
  };
  const tap = (n) => click(p.getByRole('button', { name: n, exact: true }));
  const shot = (key) => p.screenshot({ path: dir + name + '-' + key + '.jpg' });
  await p.goto(url + 'newbiee/?debug=1&quality=fast&time=09:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor();
  await shot('welcome');
  await click(p.locator('.fair-enter:enabled'));
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  const city = async () => {
    await tap('Open phone');
    await tap('City');
  };
  await p.waitForFunction(() => esScene.getObjectByName('Aurora Quay'));
  await p.waitForTimeout(2000);
  console.log(await p.evaluate(() => esWorld.player.toArray()));
  await shot('quay');
  await city();
  return { p, id, click, tap, shot, city };
}
const mobile = process.argv.includes('--mobile');
try {
  const { p, id, tap, shot, click, city } = await enter(mobile ? 'Nila' : 'Dev', mobile);
  await p.locator('.city-row').first().waitFor();
  await shot('atlas');
  if (mobile) {
    await tap('Finance');
    await tap('Save 100');
    await p.getByText('100 saved', { exact: true }).waitFor();
    assert.equal(db.preview.read(id).me.coins, 4900);
    await shot('finance');
    await tap('Trade');
    await shot('trade');
    await tap('Forecast');
    await shot('forecast');
    await tap('Travel to response point');
    await p.waitForFunction(() =>
      esScene.getObjectByName('City atlas')?.children.some((o) => o.name.startsWith('Incident')),
    );
    await shot('incident');
    await city();
    await tap('Forecast');
    await click(
      p
        .locator('.city button')
        .filter({
          hasText:
            /^(Pump water|Secure slope|Secure cargo|Quench flames|Inspect foundations|Test circuit|Cut branches|Mark diversion)$/,
        }),
    );
    await p.waitForFunction(() => document.querySelector('.city')?.innerText.includes('Refresh city'));
    await p.waitForTimeout(1500);
    assert.equal(db.preview.read(id).city.stage, 1);
    console.log('Touch relief and savings passed');
  } else {
    await click(p.locator('.city-row').filter({ hasText: 'City Hospital' }));
    await tap('Travel to City Hospital');
    await p.waitForFunction(() => esScene.getObjectByName('Venue hospital'));
    await p.waitForTimeout(800);
    await shot('hospital');
    await p.evaluate(() => (esInput.joystick.y = 1));
    await p.waitForFunction(() => esWorld.player.z < 60);
    await p.evaluate(() => (esInput.joystick.y = 0));
    await shot('lobby');
    await city();
    await click(p.locator('.city-row').filter({ hasText: 'City Hospital' }));
    await tap('Start shift');
    await p.waitForTimeout(1200);
    assert.equal(db.preview.read(id).me.portfolio?.clock?.id, 'hospital');
    await tap('Close phone');
    await p.evaluate(() => {
      esWorld.dismountAt = esWorld.player.clone().set(-166.44, 0.18, 55.5);
    });
    await p.waitForFunction(() => !esWorld.dismountAt);
    await p.evaluate(() =>
      esScene
        .getObjectByName('Venue hospital')
        .children.find((c) => c.userData.interact?.label === 'Lift up')
        .userData.interact.onUse(),
    );
    await p.waitForFunction(() => !esWorld.freeCam && esWorld.player.y > 3.98);
    await shot('loft');
    console.log('Lobby, work and lift passed');
    await city();
    await tap('Explore');
    for (const n of ['Snowcap Ridge', 'Cloud City', 'Suspension Crossing', 'Festival Green']) {
      await click(p.locator('.city-row').filter({ hasText: n }));
      await tap('Travel to ' + n);
      await p.waitForTimeout(1500);
      await shot(n.split(' ')[0]);
      if (n === 'Cloud City') assert(await p.evaluate(() => esWorld.player.y > 60));
      await city();
      await tap('Explore');
    }
    console.log('Destination checks passed');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) {
      console.log((await p.locator('body').innerText()).slice(-420));
      await p.screenshot({ path: dir + (mobile ? 'mobile' : 'desktop') + '-fail.jpg' });
    }
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

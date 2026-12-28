import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const dir = '../../Phase20/';
await mkdir(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
const touch = process.argv.includes('--touch');
const p = await b.newPage({
  viewport: touch ? { width: 390, height: 844 } : { width: 1000, height: 600 },
  deviceScaleFactor: 0.85,
  isMobile: touch,
  hasTouch: touch,
  serviceWorkers: 'block',
});
const errors = [];
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.message);
});
p.on('console', (m) => {
  if (m.type() === 'error' && /shader|WebGL/i.test(m.text())) {
    errors.push(m.text());
    console.error(m.text().slice(0, 900));
  }
});
p.setDefaultTimeout(55000);
const shot = (n) => p.screenshot({ path: dir + (touch ? 'phone-' : 'desktop-') + n + '.jpg' });
const click = (l) => (touch ? l.tap() : l.click());
const press = (name) => click(p.getByRole('button', { name, exact: true }));
try {
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  const page = await p.goto(
    url + '?debug=1&quality=' + (touch ? 'auto' : 'fast') + '&weather=clear&time=' + (touch ? '18:40' : '08:00'),
  );
  assert.equal(page.status(), 200);
  await click(p.locator('.fair-enter:enabled'));
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  await p.waitForFunction(() => window.esScene?.getObjectByName('Grove -1,0'));
  for (const mode of process.argv.includes('--field')
    ? ['First person']
    : ['Photo', 'Cinematic', 'Drone', 'First person']) {
    console.log('Testing', mode);
    await press('Open phone');
    await press('Camera');
    if (mode === 'Photo') await shot('menu');
    await press(mode === 'First person' ? mode : mode + ' mode');
    if (mode === 'First person') {
      await p.waitForTimeout(700);
      await shot('first');
      break;
    }
    await p.waitForFunction(() => window.esWorld.freeCam?.at.length() > 1);
    await press('Grid');
    await press('Zoom out');
    await p.waitForTimeout(640);
    const before = await p.evaluate(() => esCamera.position.toArray());
    await shot(mode);
    assert(
      await p.evaluate(() => {
        const bounds = document.querySelector('.lens-tools').getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight;
      }),
    );
    if (mode === 'Photo') {
      const download = p.waitForEvent('download');
      await press('Save JPG');
      await (await download).saveAs(dir + (touch ? 'phone' : 'desktop') + '-saved.jpg');
    }
    if (mode === 'Cinematic') {
      await p.waitForTimeout(750);
      assert.notDeepEqual(before, await p.evaluate(() => esCamera.position.toArray()));
    }
    await press('Exit');
    await p.waitForFunction(() => !esWorld.freeCam);
  }
  const placement = await p.evaluate(() => esScene.userData.placement);
  console.log('Placement', placement);
  assert(placement.checked > 0);
  console.log('camera checks passed', touch);
  assert(await p.evaluate(() => !esScene.getObjectByName('TownExplorer').visible));
  if (!touch && !process.argv.includes('--camera')) {
    const travel = async (x, z, yaw = 0, pitch = -0.04) => {
      await p.evaluate(
        ([x, z, yaw, pitch]) => {
          esWorld.arrivalYaw = yaw;
          esWorld.arrivalPitch = pitch;
          esWorld.dismountAt = esWorld.player.clone().set(x, esGround(x, z) + 0.14, z);
        },
        [x, z, yaw, pitch],
      );
      await p.waitForFunction(() => !esWorld.dismountAt);
      await p.waitForTimeout(900);
    };
    await travel(340, -1261, 0, 0.18);
    await p.waitForFunction(() => esScene.getObjectByName('Cascade river') !== undefined);
    await shot('river');
    await travel(-303, -1244);
    await p.waitForFunction(() => esScene.getObjectByName('Habitat wood') !== undefined);
    await shot('forest');
    await travel(-16, 21);
    await p.keyboard.down('w');
    try {
      await p.waitForFunction(() => esScene.getObjectByName('Ground traces').count > 0);
    } finally {
      await p.keyboard.up('w');
    }
    console.log('walking traces passed');
    await travel(82, -15, -Math.PI / 2);
    await p.evaluate(() => esRide.call('car'));
    await click(p.locator('.board-vehicle'));
    await p.waitForFunction(() => window.esRoadTest && esWorld.vehicle?.ridden);
    await p.evaluate(() => {
      esRoadTest.start(82, -15, 0, 9);
      esRoadTest.tick();
    });
    await p.keyboard.down('a');
    await p.waitForTimeout(550);
    await p.keyboard.up('a');
    await shot('drive');
    assert(await p.evaluate(() => !!esScene.getObjectByName('Turn signals')));
    console.log('vehicle passed');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  console.log((await p.locator('body').innerText()).slice(-460));
  await shot('failure');
  throw e;
} finally {
  await b.close();
  server.close();
}

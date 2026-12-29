import { tmpdir } from 'node:os';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import atlas from '../src/town/atlas.json' with { type: 'json' };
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
  headless: !process.env.DISPLAY,
  args: [
    ...(process.env.DISPLAY
      ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl']
      : ['--enable-unsafe-swiftshader']),
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const dir = process.env.CITY_SHOTS || mkdtempSync(join(tmpdir(), 'town-city-')) + '/';
console.log('Screenshots', dir);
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
  if (process.argv.includes('--home')) {
    await db.action(id, { op: 'reserve', plot: 1 });
    await db.action(id, { op: 'claim', plot: 1, title: 'Azure', style: 'Cottage' });
    await db.action(id, { op: 'start', origin: 'central' });
  }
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
  await p.goto(url + '?debug=1&quality=fast&time=09:00&weather=clear', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor();
  await shot('welcome');
  if(process.argv.includes('--quay'))await p.getByLabel('Starting point').selectOption('aurora');
  await click(p.locator('.fair-enter:enabled'));
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  const city = async () => {
    await tap('Explore world');
    await p.getByRole('dialog',{name:'Explore Sparkzz Zity'}).waitFor();
    assert.equal(await p.locator('.z-phone').count(),0);
  };
  await p.waitForTimeout(2000);
  console.log(await p.evaluate(() => esWorld.player.toArray()));
  await shot('central');
  await city();
  return { p, id, click, tap, shot, city };
}
const mobile = process.argv.includes('--mobile');
try {
  const { p, id, tap, shot, click, city } = await enter(mobile ? 'Nila' : 'Dev', mobile);
  await p.locator('.city-row').first().waitFor();
  await shot('atlas');
  if(process.argv.includes('--quay')){
    assert.equal(db.read(id).me.start,'aurora');
    await tap('Close guide');
    await p.locator('.location').getByText('Aurora Quay',{exact:true}).waitFor();
    await shot('quay');
    await city();
    await tap('Explore');
    await click(p.locator('.city-row').filter({hasText:'Snowcap Ridge'}));
    await tap('Travel to Snowcap Ridge');
    await p.locator('.location').getByText('Snowcap Ridge',{exact:true}).waitFor();
    await city();
    await tap('Explore');
    await click(p.locator('.city-row').filter({hasText:'Snowcap Ridge'}));
    await tap('Collect stamp in person');
    await p.getByText('Stamp collected',{exact:true}).waitFor();
    console.log('Aurora start, place labels and on-site stamp passed');
  } else if (process.argv.includes('--home')) {
    await tap('Homes');
    await click(p.getByText('Home improvements & utilities', { exact: true }));
    for (const item of ['Terrace', 'Alarm', 'Sofa', 'Solar panels', 'Aquarium']) {
      await tap('Install ' + item + ' · 60');
      await p.getByText('Install ' + item + ' · 60', { exact: true }).waitFor({ state: 'detached' });
    }
    await tap('Pay utilities · 2');
    await p.getByText('Paid today', { exact: true }).waitFor();
    await tap('Disarm alarm');
    await p.getByText('Arm · household only', { exact: true }).waitFor();
    await shot('utilities');
    await tap('Enter');
    await p.waitForFunction(() => esScene.getObjectByName('Home terrace'));
    await p.waitForTimeout(800);
    await shot('interior');
    assert.equal(db.read(id).me.coins, 4698);
    console.log('Terrace, alarm, solar, furniture and wallet passed');
  } else if (process.argv.includes('--tour')) {
    for (const site of atlas) {
      const trail = site.kind === 'trail';
      await tap(trail ? 'Explore' : 'Buildings');
      await click(p.locator('.city-row').filter({ hasText: site.name }));
      await tap('Travel to ' + site.name);
      await p.waitForFunction(
        ({ id, x, y, z, kind }) => {
          const pos = esWorld.player;
          return (
            !esWorld.dismountAt &&
            esScene.getObjectByName((kind === 'trail' ? 'Atlas ' : 'Venue ') + id) &&
            Math.hypot(pos.x - x, pos.z - z - (kind === 'trail' ? 8 : 14)) < 2 &&
            Math.abs(pos.y - y - (id === 'sky' ? 62 : 0)) < 1
          );
        },
        site,
        { timeout: 15000 },
      );
      console.log('Arrived', site.id);
      await city();
    }
    await click(p.getByText(/Aurora Quay · Waterfront/));
    await p.waitForFunction(() => esScene.getObjectByName('Aurora Quay') && esWorld.player.z > 1700);
    await p.getByText('Aurora Quay', { exact: true }).first().waitFor();
    await shot('quay');
    console.log('All atlas arrivals and quay passed');
  } else if (mobile) {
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
      p.locator('.city button').filter({
        hasText:
          /^(Pump water|Secure slope|Secure cargo|Quench flames|Inspect foundations|Test circuit|Cut branches|Mark diversion)$/,
      }),
    );
    await p.waitForFunction(() => document.querySelector('.city')?.innerText.includes('Refresh guide'));
    await p.waitForTimeout(1500);
    assert.equal(db.read(id).city.stage, 1);
    assert.equal(db.read(id).me.coins, 5035);
    const partner = await enter('Ravi', false);
    await partner.tap('Forecast');
    await partner.tap('Travel to response point');
    await partner.p.waitForFunction(() =>
      esScene.getObjectByName('City atlas')?.children.some((o) => o.name.startsWith('Incident')),
    );
    await partner.city();
    await partner.tap('Forecast');
    await partner.click(
      partner.p
        .locator('.city button')
        .filter({
          hasText:
            /^(Reopen drains|Clear boulders|Replace roofing|Replant orchard|Brace walls|Restore power|Clear path|Resurface street)$/,
        }),
    );
    await partner.p.getByText('Site restored', { exact: true }).waitFor();
    await p.bringToFront();
    await p.getByText('Site restored', { exact: true }).waitFor();
    await shot('restored');
    assert.equal(db.read(id).city.stage, 2);
    assert.equal(db.read(partner.id).me.coins, 5035);
    console.log('Two profiles restored one site and received one payment each');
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
    assert.equal(db.read(id).me.portfolio?.clock?.id, 'hospital');
    await tap('Close guide');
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

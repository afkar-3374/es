import { chromium } from 'playwright';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { townServer, offlineSettings } from '../server/index.mjs';
import { store } from '../server/store.mjs';
const folder = '../../Phase8/kerala/';
await mkdir(folder, { recursive: true });
const settings = offlineSettings({}),
  db = await store(':memory:', settings),
  server = townServer(db, settings);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function enter(user, touch, initialLook = 1) {
  const token = await db.auth({
    op: 'register',
    user,
    password: 'isolated-test-only',
    name: user,
    look: initialLook,
    age: 'adult',
    gender: 'private',
  });
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1060, height: 650 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: touch ? 0.8 : 0.7,
    serviceWorkers: 'block',
  });
  p.setDefaultTimeout(27000);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on('console', (m) => {
    if (/Shader Error|GL_INVALID/.test(m.text())) errors.push(m.text());
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await p.goto(url + '?debug=1&quality=fast&time=16:00&weather=rain', { waitUntil: 'domcontentloaded' });
  await p.locator('.fair-enter').click({ timeout: 120000 });
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  const tap = async (name) => {
    if (touch) console.log('Touch', String(name));
    const l = typeof name === 'string' ? p.getByRole('button', { name, exact: true }) : name;
    await (touch ? l.tap() : l.click());
  };
  const guide = async () => {
    await tap('Open phone');
    await tap('Town');
    await tap('Kerala');
  };
  const snap = async (name) => {
    await p.waitForTimeout(650);
    await p.screenshot({ path: folder + name + '.jpg' });
  };
  const wait = (name) => p.waitForFunction((n) => !!window.esScene.getObjectByName(n), name);
  return { p, tap, guide, snap, wait, id: db.session(token) };
}
try {
  let q;
  if (process.argv.includes('--rider-only')) {
    q = await enter('Leela', true);
  } else {
    const touchOnly = process.argv.includes('--touch-only');
    const expectedLook = 1 + (1 << 15) + (3 << 17) + (1 << 19);
    const { p, tap, guide, snap, wait, id } = await enter('Anil', false, touchOnly ? expectedLook : 1);
    if (!touchOnly) {
      const originalChaya = db.read(id).me.items.Chaya || 0;
      await wait('Veyil');
      await guide();
      await snap('guide');
      const kochi = p.waitForRequest((r) => r.url().includes('latitude=9.9312&longitude=76.2673'));
      await p.getByLabel('Weather source').selectOption('Kochi');
      await kochi;
      assert.equal(await p.evaluate(() => localStorage.getItem('zity.weatherCity')), 'Kochi');
      console.log('Kochi weather request and saved preference passed');
      await tap('Meet Veyil');
      await p.waitForFunction(() => esWorld.player.z < 15);
      await guide();
      await tap('Find Kuttu');
      await wait('Kuttu');
      await snap('stall');
      await guide();
      await tap('Pet Kuttu');
      await tap('Scan stall code · Chaya ⚡ 12');
      await tap('Cancel');
      assert.equal(db.read(id).me.coins, 5000);
      await tap('Scan stall code · Chaya ⚡ 12');
      await tap('Pay 12 coins');
      await p.getByText(/Paid 12 coins/).waitFor();
      assert.equal(db.read(id).me.coins, 4988);
      assert.equal(db.read(id).me.items.Chaya, originalChaya + 1);
      await tap('Report back to Veyil');
      await wait('Veyil');
      await guide();
      await tap('Finish rescue');
      await p.getByText(/നന്ദി/).waitFor();
      console.log('Rescue, simulated payment, cancel and stock passed');
      await tap('Kasavu & grooming');
      await p.getByLabel('Kerala clothing').selectOption('1');
      await p.getByLabel('Facial hair').selectOption('3');
      await p.getByLabel('Hair finish').selectOption('1');
      await tap('Save character');
      await p.getByText('Resident card saved').waitFor();
      const look = db.read(id).me.look;
      assert.equal(look, 1 + (1 << 15) + (3 << 17) + (1 << 19));
      await tap('Home screen');
      await tap('Town');
      await tap('Kerala');
      await tap('Kochi line · Metro');
      await tap('All travel');
      await tap(p.locator('.es-grid button').filter({hasText:'Zity Central'}).first());
      await p.waitForFunction(()=>Math.abs(esWorld.player.z-16)<1);
      await guide();
      await tap('Kochi line · Metro');
      await tap(p.locator('.metro-panel .es-grid button').filter({hasText:'Market Row'}).first());
      await p.locator('.rail-ticket').waitFor();
      await tap(p.getByRole('button',{name:/Enter Kochi platform/}));
      await p.locator('.rail-prompt.ready').waitFor({timeout:55000});
      await tap(p.locator('.rail-prompt.ready'));
      await p.waitForFunction(() => esWorld.seat?.service === 'Zity Metro' && esWorld.seat.eye.y > 13);
      await snap('metro');
      await p.waitForFunction(() => !esWorld.seat && Math.abs(esWorld.player.x + 600)<1 && esWorld.player.y>11, undefined, {timeout:65000});
      assert.equal(db.read(id).me.coins, 4980);
      console.log('Elevated metro arrival and fare passed');
      await guide();
      await tap('Monsoon crossing · Market road');
      await p.waitForFunction(
        () => esScene.getObjectByName('Monsoon crossing')?.visible && Math.abs(esWorld.player.x + 320) < 1,
      );
      await snap('water');
      await guide();
      await tap('Ember Peak · Drive to the rim');
      await wait('Ember Peak');
      await snap('peak');
      await guide();
      await tap('Visit beach café');
      await wait('Spark Café');
      await snap('cafe');
      await guide();
      await tap('Airport terminal');
      await wait('District airport');
      await snap('airport');
      await guide();
      await tap('Lantern carnival');
      await wait('District fair');
      await snap('carnival');
      console.log('Rain, volcano, café, terminal and carnival loaded');
      await guide();
      await tap('Meet Veyil');
      await wait('Veyil');
      await tap('Open phone');
      await tap('Plots');
      await p.getByLabel('House design').selectOption('Apartment');
      await tap('Reserve free for 5 minutes');
      await p.getByPlaceholder(/Name your home/).fill('Palm Loft');
      await tap('Claim free home');
      await tap('Enter');
      await wait('Home joinery');
      await snap('apartment');
      await guide();
      await tap('Meet Veyil');
      await wait('Veyil');
      console.log('Apartment claimed, entered and left');
    }
    q = await enter('Meera', true);
    await q.p.waitForFunction((n) => [...esPeers.values()].some((person) => person.look === n), expectedLook);
    await p.close();
    console.log('Shared appearance passed');
  }
  await q.guide();
  await q.snap('touch');
  await q.tap('Visit tea stall');
  await q.wait('Kuttu');
  await q.guide();
  await q.tap('Scan stall code · Chaya ⚡ 12');
  await q.tap('Pay 12 coins');
  await q.p.getByText(/Paid 12 coins/).waitFor();
  await q.tap('Order a rider delivery');
  await q.tap('Order Sandwich for 10');
  await q.wait('Kitchen rider');
  await q.tap('Close phone');
  await q.p.waitForFunction(() => esScene.getObjectByName('Kitchen rider')?.position.distanceTo(esWorld.player) < 4);
  await q.snap('rider');
  await q.guide();
  await q.tap('Order a rider delivery');
  await q.tap('Collect Sandwich');
  await q.p.getByText('Sandwich · Delivered').first().waitFor();
  assert.equal(db.read(q.id).me.items.Sandwich, 1);
  console.log('Touch tea purchase and rider delivery passed');
  assert.deepEqual(errors, []);
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages()) console.log((await p.locator('body').innerText()).slice(-750));
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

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
  ...process.env.TOWN_CHROME ? {executablePath: process.env.TOWN_CHROME} : {channel: 'chrome'},
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 1,
    password: 'test-phone-only',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 760 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.68,
    serviceWorkers: 'block',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.url().endsWith('/api/action') && !r.ok()) r.json().then((v) => console.log(v.error));
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 85));
  });
  await p.goto(url + '?debug=1&quality=fast', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor({ timeout: 60000 });
  await p.locator('.fair-enter').click({timeout:120000});
  await p.locator('.hud').waitFor({timeout:90000});
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id };
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
try {
  const { p, id } = await enter('Maya', true);
  const tap = (name) => button(p, name).tap({ timeout: 15000 });
  const open = async (name, town = false) => {
    if (await p.locator('.z-phone').count()) await tap('Home screen');
    else await tap('Open phone');
    if (town) await tap('Town');
    await tap(name);
  };
  const me = () => db.read(id).me;
  await open('Passport', true);
  await tap('Stamp Zity Central · +10');
  await p.getByText('1 / 18 districts').waitFor();
  assert.equal(me().coins, 5010);
  await p.screenshot({ path: '/tmp/passport52.jpg' });
  await tap('Visit Secret Island');
  await p.waitForFunction(() => Math.abs(esWorld.player.x + 1040) < 5);
  await open('Passport', true);
  await tap('Stamp Secret Island · +10');
  await p.getByText('2 / 18 districts').waitFor();
  console.log('district stamps');
  await open('Delivery', true);
  await p.screenshot({ path: '/tmp/delivery52.jpg' });
  await tap('Order Sandwich for 10');
  await p.getByText(/On the way/).waitFor();
  assert.equal(me().items.Sandwich, undefined);
  await open('Camera');
  await p.getByText(/Take postcard/).tap();
  await p.getByAltText('Your Sparkzz Zity postcard').waitFor();
  await p.getByPlaceholder('Write a caption…').fill('Island postcard');
  await tap('Post to public feed');
  await p.getByText('Island postcard', { exact: false }).first().waitFor();
  await open('Delivery', true);
  await button(p, 'Collect Sandwich').tap({ timeout: 24000 });
  await tap('Open Market stock');
  await button(p, 'Sandwich ×1').waitFor();
  assert.equal(me().coins, 5010);
  console.log('town delivery, camera and feed');
  await open('Plots');
  await tap('Reserve free for 5 minutes');
  await p.getByPlaceholder(/Name your home/).fill('Island Nest');
  await tap('Claim free home');
  await button(p, 'Go to gate').waitFor();
  assert.equal(db.read(id).homes[0].title, 'Island Nest');
  await open('Garage');
  await p.getByRole('button', { name: /bike/ }).first().tap();
  await p.locator('input[name=plate]').fill('ES52');
  await tap('Buy for ⚡ 35');
  await button(p, 'Bring my bike').waitFor();
  assert.equal(me().garage.bike.plate, 'ES52');
  console.log('housing and garage');
  await open('Market');
  await p.getByPlaceholder('Shop name').fill('Island Bites');
  await tap('Rent for 7 days · 50');
  await button(p, 'Refurnish stall').waitFor();
  await tap('Sandwich ×1');
  await tap('List for 8');
  await button(p, 'Withdraw Sandwich · ⚡ 8').waitFor();
  const { p: q, id: other } = await enter('Anu', false);
  const click = (name) => button(q, name).click({ timeout: 15000 });
  await click('Open phone');
  await click('Town');
  await click('Feed');
  await q.getByText('Island postcard', { exact: false }).first().waitFor();
  await click('Home screen');
  await click('Town');
  await click('Delivery');
  await click('Island Bites · Sandwich · 8');
  await tap('Dispatch order');
  await click('5 ★');
  await q.getByText('5 / 5', { exact: true }).waitFor();
  assert.equal(db.read(other).me.items.Sandwich, 1);
  assert.equal(me().stall.sales, 8);
  assert.equal(me().stall.stars, 5);
  console.log('resident business, delivery, rating and shared feed');
  await open('Safety', true);
  await p.getByLabel('Resident or visitor').selectOption(other);
  await tap('Mute');
  await tap('Unmute');
  await p.getByPlaceholder('Report a problem to the town operator').fill('Local QA only');
  await tap('Report');
  await p.getByText('Report recorded for review').waitFor();
  assert.equal(db.data.reports.length, 1);
  await tap('Block');
  await tap('Unblock ES-000002');
  await button(p, 'Unblock ES-000002').waitFor({ state: 'hidden' });
  assert.ok(!me().block.includes(other));
  await open('Market');
  await tap('Mango → Juice');
  await p.getByText(/Title earned · Zity Chef/).waitFor();
  await tap('Mango → Juice');
  await tap('My ID');
  await p.locator('.z-titles summary').tap();
  await button(p, 'Feature Zity Chef').waitFor();
  assert.equal(me().titles.filter(t => t === 'Zity Chef').length, 1);
  assert.ok(me().titles.includes('Homeowner') && me().titles.includes('Entrepreneur'));
  await tap('Feature Zity Chef');
  await button(p, 'Remove Zity Chef').waitFor();
  await p.screenshot({path:'/tmp/titles54.jpg'});
  await click('Home screen');
  await click('Friends');
  await q.locator('.es-social-tabs button').filter({hasText:'Town'}).click();
  await q.locator('.es-person').getByText(/★ Zity Chef/).waitFor();
  await q.screenshot({path:'/tmp/feature54.jpg'});
  await tap('Remove Zity Chef');
  await q.locator('.es-person').getByText(/★ Zity Chef/).waitFor({state:'hidden'});
  console.log('earned, featured and removed titles across two profiles');
  assert.deepEqual(errors, []);
  console.log('safety checks passed');
} catch (e) {
  for (const c of browser.contexts())
    for (const p of c.pages()) console.log((await p.locator('body').innerText()).slice(-700));
  throw e;
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

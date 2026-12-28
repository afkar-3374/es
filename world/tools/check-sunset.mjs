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
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});
const dir = '../../Town22/';
const errors = [];
const pages = [];
const tap = async (p, name) => {
  console.log(name);
  await p.getByRole('button', { name, exact: typeof name === 'string' }).dispatchEvent('click');
};
const shot = (p, key) => p.screenshot({ path: dir + 'Life-' + key + '.jpg', quality: 90 });
try {
  for (const name of process.argv.includes('--solo') ? ['Mira'] : ['Mira', 'Luna']) {
    const token = await db.auth({
      op: 'register',
      user: name,
      name,
      look: 2,
      password: 'only-for-testing',
      age: 'adult',
      gender: 'private',
    });
    const id = db.session(token);
    await db.preview.prepare(id);
    db.preview.data.people[id].coins = 2100;
    const p = await browser.newPage({ viewport: { width: 1010, height: 690 }, deviceScaleFactor: 0.48 });
    pages.push(p);
    await p.context().addCookies([{ name: 'es_session', value: token, url }]);
    await p.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(35000);
    p.on('request', (r) => {
      if (r.url().endsWith('signal') && r.postDataJSON()?.event === 'd')
        console.log(name, 'direct', r.postDataJSON().payload.d.kind);
    });
    p.on('console', (m) => {
      if (m.text().startsWith('pair')) console.log(name, m.text());
    });
    await p.addInitScript(() => addEventListener('town-note', (e) => console.log('pair feedback', e.detail)));
    await p.goto(url + 'newbiee/?debug=1');
    await p.locator('.entry .accent:enabled').click();
    await p.locator('header').waitFor();
  }
  const [a, b] = pages;
  if (b) {
    await b.evaluate(() => bayGo(-3, 55));
    await a.bringToFront();
    await tap(a, 'Friends');
    await tap(a, /Luna/);
    await tap(a, 'Add friend');
    await a.getByText('Cancel request').waitFor();
    await b.bringToFront();
    await b.locator('.chat').filter({ hasText: '1' }).waitFor();
    await tap(a, 'Carry');
    await b.bringToFront();
    await b.locator('.consent').filter({ hasText: 'Carry' }).waitFor();
    await tap(b, 'Accept');
    await b.locator('.consent').filter({ hasText: 'Stop Carry' }).waitFor();
    await shot(b, 'carry');
    await tap(b, 'Stop Carry');
    await tap(b, 'Friends');
    await tap(b, 'Accept');
    await tap(b, /Mira/);
    await b.getByLabel('Message', { exact: true }).fill('Just us');
    await tap(b, 'Send');
    await b.getByText(/Just us/).waitFor();
    await tap(b, 'Close');
    await a.bringToFront();
    await tap(a, 'Friends');
    await tap(a, /Luna/);
    await a.getByText(/Just us/).waitFor();
    await shot(a, 'friends');
    await tap(a, 'Close');
    assert.deepEqual(errors, []);
    await b.close();
    console.log('Friendship, carrying and private chat passed');
  }
  if (!process.argv.includes('--pair')) {
    await tap(a, 'Style');
    await a.getByText('Change appearance').click();
    await a.getByLabel('Face', { exact: true }).selectOption('1');
    await tap(a, 'Wear & see');
    await a.waitForTimeout(900);
    const file = a.waitForEvent('download');
    await tap(a, 'Save photo');
    assert.match((await file).suggestedFilename(), /jpg$/);
    await shot(a, 'portrait');
    await tap(a, 'Camera');
    for (const [item, op] of [
      ['Scooter', 'Drive'],
      ['Studio', 'Enter'],
    ]) {
      await tap(a, 'Style');
      await a.getByText(/Shop ·/).click();
      await tap(a, new RegExp(item));
      await tap(a, new RegExp(item + '\\s*' + op));
      await a.waitForTimeout(1200);
      await shot(a, item);
      if (item === 'Scooter') await tap(a, 'Park Scooter');
      else await tap(a, 'Leave');
    }
    await tap(a, 'Visit');
    await tap(a, 'Cloud Café');
    await tap(a, 'Sip tea');
    await a.waitForTimeout(1200);
    await shot(a, 'cafe');
    await tap(a, 'Leave');
    await tap(a, 'Visit');
    await tap(a, 'Coral Beach');
    await a.waitForTimeout(1000);
    await shot(a, 'beach');
    await tap(a, 'Visit');
    await tap(a, 'Moon Stage');
    await a.getByRole('button', { name: /Listen live/ }).click();
    await a.getByText('Mute stage').waitFor();
    await shot(a, 'stage');
    await tap(a, 'Mute stage');
    await tap(a, 'Tasks');
    await tap(a, 'Start daily');
    await a.locator('.guide').waitFor();
    await shot(a, 'daily');
    await a.evaluate(() =>
      bayGo(
        ...[
          [-20, 62],
          [-101, -14],
          [34, -61],
          [101, 30],
        ][Math.ceil(Date.now() / 24000) % 4],
      ),
    );
    await tap(a, 'Board Skyline Loop');
    await tap(a, 'Cabin');
    await a.waitForTimeout(1000);
    await shot(a, 'cabin');
    await tap(a, 'Outside');
    assert.deepEqual(errors, []);
    console.log('Camera, shopping, venues, daily and train passed');
  }
} catch (e) {
  console.error(errors);
  for (const p of pages)
    if (!p.isClosed()) {
      console.log((await p.locator('body').innerText()).slice(-420));
      await shot(p, 'fail' + pages.indexOf(p));
    }
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

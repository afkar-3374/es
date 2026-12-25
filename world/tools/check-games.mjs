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
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const errors = [];
async function enter(name, touch) {
  const token = await db.auth({
    op: 'register',
    user: name,
    name,
    look: 1,
    password: 'test-arcade-only',
    age: 'adult',
    gender: 'private',
  });
  const id = db.session(token);
  await db.action(id, { op: 'reserve', plot: 1 });
  await db.action(id, { op: 'claim', plot: 1, title: 'Palm Gardens', style: 'Modern villa' });
  await db.action(id, { op: 'start', origin: 'central' });
  db.data.people[id].items = {};
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1180, height: 760 },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: 0.75,
    serviceWorkers: 'block',
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (r) => {
    if (r.url().endsWith('/api/action') && !r.ok()) r.json().then((v) => console.log(v.error));
  });
  await p.context().addCookies([{ name: 'es_session', value: token, url }]);
  await p.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => frame(() => setTimeout(() => fn(performance.now()), 35));
  });
  await p.goto(url + '?debug=1&quality=fast', { waitUntil: 'domcontentloaded' });
  await p.locator('.es-access button').first().waitFor({ timeout: 60000 });
  await p.locator('.fair-enter').click();
  await p.locator('.hud').waitFor();
  await p.evaluate(() => document.exitPointerLock?.());
  return { p, id };
}
const button = (p, name) => p.getByRole('button', { name, exact: true });
try {
  const { p, id } = await enter('Maya', true);
  const tap = (name) => button(p, name).tap({ timeout: 12000 });
  const open = async (name) => {
    await p.evaluate(
      (target) => window.dispatchEvent(new CustomEvent('town-phone', { detail: { app: 'Play', target } })),
      name,
    );
    await p
      .locator('.z-phone header b')
      .getByText(name, { exact: true })
      .or(p.locator('.z-phone header b').filter({ hasText: name }))
      .first()
      .waitFor();
    console.log(name);
  };
  const me = () => db.read(id).me;
  const saved = async (kind) => {
    for (let i = 0; i < 50 && !me().best[kind]; i++) await p.waitForTimeout(100);
    assert.ok(me().best[kind], kind);
    console.log('saved', kind, me().best[kind]);
  };
  const mode = process.env.ONLY;
  if (!mode || mode === 'world') {
    await tap('Open phone');
    await tap('Games');
    await tap('Gardening');
    await tap('Open garden');
    await tap('Plant Mango');
    await p.getByText(/Growing ·/).waitFor();
    await open('Swimming');
    await tap('Go to shoreline');
    await p.waitForFunction(() => esWorld.player.x < -1678);
    await tap('Swim mode');
    await p.waitForFunction(() => esWorld.swimming);
    await p.keyboard.down('w');
    await p.waitForFunction(() => esWorld.player.y < -0.5, null, { timeout: 18000 });
    await p.keyboard.up('w');
    await p.keyboard.down('s');
    await p.waitForFunction(() => esWorld.player.x > -1679.7);
    await p.keyboard.up('s');
    await tap('Swim mode');
    await p.waitForFunction(() => !esWorld.swimming);
    console.log('swam back');
    for (const kind of ['Treasure hunt', 'Time trial']) {
      await open(kind);
      await p.getByRole('button', { name: new RegExp('^(Start|Restart) ' + kind) }).tap();
      await p.waitForFunction(() => Math.abs(esWorld.player.z - 258) < 2);
      await p.evaluate(async () => {
        const path = [
          [0, 13],
          [-5, 10],
          [-13, 10],
          [-21, 6],
          [-23, -4],
          [-23, -11],
          [-16, -14],
          [-8, -9],
          [4, -4],
          [13, -4],
          [18, 3],
          [15, 11],
          [6, 15],
        ];
        esInput.run = true;
        for (const [x, z] of path) {
          const start = performance.now();
          while (true) {
            const { player: r, heading: a } = esWorld,
              dx = x - 1540 - r.x,
              dz = z + 240 - r.z,
              d = Math.hypot(dx, dz);
            if (d < 0.85) break;
            if (performance.now() - start > 18000) throw Error('stuck ' + [x, z, r.x, r.z, a]);
            esInput.joystick.x = (Math.cos(a) * dx - Math.sin(a) * dz) / d;
            esInput.joystick.y = (-Math.sin(a) * dx - Math.cos(a) * dz) / d;
            await new Promise(requestAnimationFrame);
          }
        }
        esInput.run = false;
        esInput.joystick.x = esInput.joystick.y = 0;
      });
      await saved(kind);
    }
    await open('Gardening');
    await tap('Open garden');
    await button(p, 'Harvest Mango').tap({ timeout: 125000 });
    await button(p, 'Plant Mango').waitFor();
    assert.equal(me().items.Mango, 3);
    console.log('harvest passed');
  }
  // arcade
  if (!mode || mode === 'arcade') {
    for (const kind of [
      'Bowling',
      'Billiards',
      'Climbing',
      'Camping',
      'Cricket',
      'Football',
      'Volleyball',
      'Fishing',
      'Circuit puzzle',
      'Photo walk',
    ]) {
      // Isolate games without waiting through the cross-game payout cooldown in this fixture.
      db.data.people[id].cool.play = 0;
      await open(kind);
      assert.ok(await p.locator('.z-phone main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1), kind);
      if (kind === 'Bowling' || kind === 'Billiards') {
        await p.screenshot({ path: '/tmp/' + kind + '.jpg' });
        for (const aim of kind === 'Bowling' ? [0] : [-102, 102, 0]) {
          const slider = p.getByLabel('Aim');
          await slider.waitFor();
          await slider.evaluate((el, n) => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, n);
            el.dispatchEvent(new Event('input', { bubbles: true }));
          }, aim);
          await tap(kind === 'Bowling' ? 'Roll' : 'Shoot');
          await p.waitForTimeout(1150);
        }
      } else if (kind === 'Climbing') {
        for (let i = 0; i < 8; i++) await p.locator('.z-wall button.amber:enabled').tap();
      } else if (kind === 'Camping') {
        for (const name of ['Groundsheet', 'Poles', 'Tent fly', 'Pegs', 'Lantern']) await tap(name);
      } else if (kind === 'Circuit puzzle') {
        for (let i = 1; i <= 9; i++) await tap('' + i);
      } else if (kind === 'Photo walk') {
        for (const app of ['Photo walk', 'Swimming', 'Time trial']) {
          if (app === 'Swimming') {
            await open(app);
            await tap('Go to shoreline');
            await p.waitForFunction(() => esWorld.player.x < -1678);
          }
          if (app === 'Time trial') {
            await open(app);
            await p.locator('.z-phone main .primary').tap();
            await p.waitForFunction(() => Math.abs(esWorld.player.z - 258) < 2);
          }
          await open('Photo walk');
          await tap('Start photo walk');
          await p.getByText(/Take postcard/).tap();
          await p.getByAltText('Your Sparkzz Zity postcard').waitFor();
        }
      } else {
        for (let i = 1; i <= 5; i++) {
          await p.getByText('Round ' + i + ' of 5', { exact: false }).waitFor();
          await p.waitForFunction(() => {
            const bar = document.querySelector('.arcade-line i'),
              ball = document.querySelector('.arcade-line span');
            if (
              bar &&
              ball &&
              Math.abs(parseFloat(ball.style.left) - parseFloat(bar.style.left) - parseFloat(bar.style.width) / 2) < 9
            ) {
              document.querySelector('.z-phone main .primary').click();
              return true;
            }
          });
        }
      }
      await saved(kind);
      if (kind === 'Fishing') assert.equal(me().items.Fish || me().items.Pearl, 1);
    }
    await open('Cinema');
    await tap('Watch now');
    await p.waitForTimeout(4000);
    await p.screenshot({ path: '/tmp/Cinema.jpg' });
    await button(p, 'Replay').waitFor();
    const q = await browser.newPage({ viewport: { width: 1024, height: 720 }, serviceWorkers: 'block' });
    await q.goto(url + '?quality=fast', { waitUntil: 'domcontentloaded' });
    await q.locator('.es-tabs').first().waitFor();
    await q.locator('.fair-enter').click();
    await q.locator('.hud').waitFor();
    await button(q, 'Open phone').click();
    await button(q, 'Games').click();
    await button(q, 'Bowling').click();
    await q.getByText(/Maya · 1000/).waitFor();
    await button(q, 'Roll').click();
    await q.getByText('Strike!').waitFor();
    assert.equal(db.read(id).games.filter((g) => g.kind === 'Bowling').length, 1);
    console.log('cinema, desktop visitor and resident scoreboard passed');
  }
  assert.deepEqual(errors, []);
} catch (e) {
  for (const ctx of browser.contexts())
    for (const p of ctx.pages())
      console.log((await p.locator('body').innerText()).slice(-400), await p.evaluate(() => window.esWorld?.player.toArray()));
  throw e;
} finally {
  await browser.close();
  server.close();
  db.close();
}

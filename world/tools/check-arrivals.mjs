// Exercise the built town in installed Chrome without touching resident saves.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import sites from '../src/town/island.json' with { type: 'json' };
import plots from '../src/town/zityPlots.json' with { type: 'json' };
import { ground } from '../src/town/island.ts';
import { store } from '../server/store.mjs';
import { handler } from '../server/index.mjs';

const audit = process.argv.includes('--audit');
const output = new URL(audit?'../../../Zity QA/Audit/Districts/':'../../../Zity QA/Arrivals/', import.meta.url);
await mkdir(output, { recursive: true });
const db = await store(':memory:');
const server = createServer(handler(db));
const results = [],
  errors = [];
let browser;
async function check(touch) {
  const mode = touch ? 'touch' : 'desktop';
  const page = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 1366, height: 768 },
    hasTouch: touch,
    serviceWorkers: 'block',
  });
  page.on('pageerror', (e) => errors.push(e.message));
  if(audit)page.on('console',m=>{if(m.type()==='error' && /WebGL|THREE|shader/i.test(m.text()))errors.push(m.text())});
  const session = await page.context().newCDPSession(page);
  const press = (locator) => (touch ? locator.tap() : locator.click());
  const location = () => page.evaluate(() => window.esWorld.player.toArray());
  page.setDefaultTimeout(35000);
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1&time=16:00&quality=fast', { timeout: 60000 });
  await page.locator('.fair-enter:enabled').waitFor({ timeout: 60000 });
  await press(page.locator('.fair-enter'));
  await page.locator('.hud').waitFor();
  await page.evaluate(() => document.exitPointerLock?.());
  for (const site of sites) {
    const { id, name, x, z } = site;
    if (id !== 'central') {
      await press(page.locator('.es-launch'));
      await press(page.getByRole('button',{name:'Explore',exact:true}));
      const target = page.locator('.es-grid button').filter({ hasText: name });
      await target.evaluate((button) => button.scrollIntoView({ block: 'center' }));
      await press(target);
    }
    await page.waitForFunction(
      ({ id, x, z }) => {
        const { esWorld: w, esScene: s } = window;
        return !w.dismountAt && s.getObjectByName('District ' + id) && Math.hypot(w.player.x - x, w.player.z - z) < 0.6;
      },
      { id, x, z },
    );
    await page.locator('.pill.location').filter({ hasText: name }).waitFor({state:'attached'});
    await page.waitForTimeout(700);
    await page.locator('.es-shade').waitFor({ state: 'hidden' });
    if(audit) {
      const issues=await page.evaluate((id)=>{
        const list=[];
        if(!esScene.getObjectByName('Tidal water')) list.push('Sea missing');
        if(id==='falls'&&!esScene.getObjectByName('Crystal Falls cascade'))list.push('Falls missing');
        const buttons=Array.from(document.querySelectorAll('button,.stick')).filter(e=>e.offsetWidth && e.offsetHeight && getComputedStyle(e).visibility==='visible' && !e.closest('.es-shade'));
        buttons.forEach((b,i)=>{
          const r=b.getBoundingClientRect();
          if(r.left< -1||r.right>innerWidth+1||r.top< -1||r.bottom>innerHeight+1)list.push('out of bounds '+b.className);
          for(const c of buttons.slice(i+1)){
            const t=c.getBoundingClientRect();
            if(Math.min(t.right,r.right)-Math.max(t.left,r.left)>3&&Math.min(t.bottom,r.bottom)-Math.max(t.top,r.top)>3)list.push('overlap '+b.className+' / '+c.className)
          }
        });
        return list;
      },id);
      if(issues.length){console.log(id,issues);errors.push(...issues)}
    }
    if (id === 'palm') {
      // A sign on either side of each local lot and one entrance sign.
      const expected = plots.filter(lot => !lot.shop && lot.place === name).length * 2 + 1;
      const actual = await page.evaluate(() => {
        let boards = 0;
        esScene.getObjectByName('District palm').traverse(o => {
          if (o.userData.interact && o.material?.map?.isCanvasTexture) boards++;
        });
        return boards;
      });
      assert.equal(actual, expected, 'Palm Heights must only allocate signs for its own lots');
    }
    const start = await location();
    assert.ok(Math.abs(start[1] - ground(x, z)) < 0.5, name + ' spawn height');
    const image = mode + '-' + id + '.jpg';
    await page.screenshot({ path: fileURLToPath(new URL(image, output)), quality: 83 });
    try {
      if (touch) {
        const stick = await page.locator('.stick').boundingBox();
        const point = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 };
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...point, y: point.y - 60 }] });
      } else await page.keyboard.down('w');
      await page.waitForFunction(([x, , z]) => Math.hypot(esWorld.player.x - x, esWorld.player.z - z) >= 1.3, start, {
        // Software WebGL in containers advances gameplay more slowly than a
        // hardware accelerated browser. Keep the same 1.3 m movement check.
        timeout: 18000,
      });
    } catch(error) { console.error(name, start, await location(), await page.evaluate(()=>[document.activeElement?.tagName,esInput.forward,!!document.querySelector(".es-shade")])); throw error; } finally {
      if (touch) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await page.keyboard.up('w');
    }
    const end = await location();
    const metres = Math.hypot(end[0] - start[0], end[2] - start[2]);
    assert.ok(metres < 6 && Math.abs(end[1] - ground(end[0], end[2])) < 0.5, name + ' walk');
    assert.ok(
      await page.evaluate(() => !esWorld.riding && !esWorld.seat && !esGl.getContext().isContextLost()),
      name + ' render',
    );
    results.push({ mode, name, image, start, end, metres });
    console.log(mode, name, metres.toFixed(2) + ' m');
  }
  await page.close();
}
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  // Chrome's packaged sandbox helper is not setuid in local dev containers.
  browser = await chromium.launch({ channel: 'chrome', headless: process.argv.includes('--headless'), chromiumSandbox: false, args:audit?['--ignore-gpu-blocklist','--use-gl=angle','--use-angle=gl']:[] });
  await check(false);
  await check(true);
  assert.deepEqual(errors, []);
  await writeFile(new URL('walks.json', output), JSON.stringify(results, null, 2));
  const gallery = sites
    .map(
      (s) =>
        '<section><h2>' +
        s.name +
        '</h2><div>' +
        results
          .filter((r) => r.name === s.name)
          .map(
            (r) =>
              '<a href="' +
              r.image +
              '"><img src="' +
              r.image +
              '" alt="' +
              r.name +
              ' ' +
              r.mode +
              '">' +
              r.mode +
              ' · ' +
              r.metres.toFixed(2) +
              ' m walked</a>',
          )
          .join('') +
        '</div></section>',
    )
    .join('');
  await writeFile(
    new URL('index.html', output),
    `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Sparkzz Zity · Arrival checks</title>
 <style>body{background:#0e2130;color:#ffeaba;max-width:1300px;margin:4vw auto;padding:0 3vw;font:16px/1.5 system-ui}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(390px,100%),1fr));gap:18px}img{display:block;width:100%;border-radius:12px}a{color:#75e2ce}section{border-top:1px solid #426074;margin:24px 0}</style>
 <h1>Sparkzz Zity · Arrival checks</h1><p>18 destinations · Chrome desktop and emulated touch · ${results.length} walks passed</p><p>Each frame shows the starting view. Distances measure movement from there using W or a touch joystick. <a href="walks.json">View coordinates</a></p>${gallery}`,
  );
  console.log(results.length + ' walks passed');
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

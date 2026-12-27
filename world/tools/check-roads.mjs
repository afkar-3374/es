// Run against the production bundle with disposable profiles and an in-memory town.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { summitRoad, drivingPath, corridors, segments, roadPath, localRoad, roundaboutCenter, station, ground, node } from '../src/town/island.ts';
import { store } from '../server/store.mjs';
import { handler } from '../server/index.mjs';
const volcano=process.argv.includes('--volcano');
const lighting = process.argv.includes('--lighting');
const access = process.argv.includes('--access');
const turns = process.argv.includes('--turns');
const output = new URL(volcano?'../../../Phase8/kerala/':lighting ? '../../../Phase73/'+(process.argv.includes('--baseline')?'before':'after')+'/' : turns ? '../../../RoadUpgrade/Turns/' : access ? '../../../RoadUpgrade/Access/' : '../../../Zity QA/Roads/', import.meta.url);
const routesOnly = turns || access || process.argv.includes('--routes-only');
const photosOnly = process.argv.includes('--photos-only');
await mkdir(output, { recursive: true });
const db = await store(':memory:'),
  server = createServer(handler(db));
const results = [],
  errors = [],
  images = [];
let browser;
async function enter(touch) {
  const page = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 1120, height: 630 },
    hasTouch: touch,
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(60000);
  page.on('console',m=>{if(m.type()==='error' && /WebGL|THREE|shader/i.test(m.text()))errors.push(m.text())});
  page.on('pageerror', (e) => errors.push(e.message));
  const press = async (selector) => (touch ? page.locator(selector).tap() : page.locator(selector).click());
  const clock=lighting&&!touch?'21:00':'15:00';
  await page.goto('http://127.0.0.1:' + server.address().port + '/?debug=1&time='+clock+'&quality=fast'+(lighting?'&weather=clear':''));
  await press('.fair-enter:enabled');
  await page.locator('.hud').waitFor();
  await page.evaluate(() => {
    document.exitPointerLock?.();
    esRide.call('car');
  });
  await press('.board-vehicle');
  await page.waitForFunction(() => esWorld.vehicle?.ridden && window.esRoadTest);
  console.log(
    await page.evaluate(() => {
      const gl = esGl.getContext();
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    }),
  );
  const start = await page.evaluate(() => esWorld.vehicle);
  const session = await page.context().newCDPSession(page);
  if (touch) {
    const r = await page.locator('.drive-key.gas').boundingBox();
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }],
    });
  } else await page.keyboard.down('w');
  await page.waitForFunction((p) => Math.hypot(esWorld.vehicle.x - p.x, esWorld.vehicle.z - p.z) > 3, start);
  if (touch) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  else await page.keyboard.up('w');
  console.log(touch ? 'Touch Go passed' : 'W passed');
  return page;
}
async function capture(page, name) {
  const file = name + '.jpg';
  images.push(file);
  await page.screenshot({ path: fileURLToPath(new URL(file, output)), quality: 87 });
}
const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))));
async function drive(page, name, path, lower = false, turning = false) {
  if (!lower && !access && !turns) {
    // Drive in the left lane instead of straddling the median.
    path = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)],
        b = path[Math.min(i + 1, path.length - 1)];
      const dx = b.x - a.x,
        dz = b.z - a.z,
        n = Math.hypot(dx, dz);
      return { x: p.x + (2.3 * dz) / n, z: p.z - (2.3 * dx) / n };
    });
  }
  const [p, q] = path;
  await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
  await page.evaluate(frames);
  // Follow the route with the same steering, throttle, Rapier controller and shore checks as gameplay.
  // Yield between batches so the renderer streams the next district before the car enters it.
  const report = await page.evaluate(
    async ({ path, lower, circle, turning,volcano }) => {
      let i = 1,
        total = 0,
        peak = -Infinity,
        drift = 0,
        minRadius = Infinity,
        steps = 0;
      const end = path.at(-1),
        v0 = esWorld.vehicle;
      let v = v0;
      const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

      try {
        for (; steps < (volcano?8000:6000); steps++) {
          if (dist(v, end) < 1) break;
          while (i < path.length - 1 && dist(v, path[i]) < (turning ? 5 : 9)) i++;
          const target = path[i],
            yaw = Math.atan2(v.z - target.z, target.x - v.x);
          const diff = v.yaw - yaw;
          esInput.right = Math.max(-1, Math.min(1, Math.atan2(Math.sin(diff), Math.cos(diff)) * 5));
          esInput.forward = turning ? Number(v.speed < (volcano?10:6)) : lower && dist(v, circle) < 65 && v.speed > 8 ? 0 : 1;
          const last = v;
          v = esRoadTest.tick();
          if (!v.ridden || !Number.isFinite(v.x + v.y + v.z)) throw Error('Vehicle unavailable');
          total += dist(v, last);
          peak = Math.max(peak, v.y);
          minRadius = Math.min(minRadius, dist(v, circle));
          if (steps % 20 === 0) {
            let d = Infinity;
            for (let k = 1; k < path.length; k++) {
              const a = path[k - 1],
                b = path[k],
                dx = b.x - a.x,
                dz = b.z - a.z,
                t = Math.max(0, Math.min(1, ((v.x - a.x) * dx + (v.z - a.z) * dz) / (dx * dx + dz * dz)));
              d = Math.min(d, Math.hypot(v.x - a.x - t * dx, v.z - a.z - t * dz));
            }
            drift = Math.max(drift, d);
            if (d > 5) break;
          }
          if (steps % 350 === 349)
            await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        }
        return {
          total,
          peak,
          drift,
          minRadius,
          steps,
          remaining: dist(v, end),
          end: v,
          live: !esGl.getContext().isContextLost(),
        };
      } finally {
        esInput.forward = esInput.right = 0;
      }
    },
    { path, lower, circle: roundaboutCenter, turning,volcano },
  );
  const good =
    report.remaining < 1 &&
    report.drift < (lower ? 4.7 : 2.4) &&
    report.live &&
    Math.abs(report.end.y - ground(path.at(-1).x, path.at(-1).z)) < 1 &&
    (!lower || (report.peak < 0.5 && report.minRadius > 11.6)) &&
    ((!name.includes('central-neon') && !name.includes('neon-central')) || report.peak > 11.9);
  console.log(name, good ? Math.round(report.total) + ' m' : report);
  results.push({ name, good, ...report });
}
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  browser = await chromium.launch({
    channel: 'chrome',
    headless: lighting||volcano,
    // Chrome's packaged sandbox helper is not setuid in local dev containers.
    chromiumSandbox: false,
    args: lighting||volcano ? ['--enable-unsafe-swiftshader'] : ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'],
  });
  if(volcano){
    const page=await enter(false);
    const road=Array.from({length:641},(_,i)=>summitRoad(i/640));
    await drive(page,'volcano-up',road,false,true);
    await capture(page,'rim');
    await drive(page,'volcano-down',road.reverse(),false,true);
    await writeFile(new URL('drives.json',output),JSON.stringify({results,errors},null,2));
  } else if (lighting) {
    const summit=corridors.find(c=>c.name==='Summit'), mid=summit.length/2;
    for(const touch of [false,true]){
      const page=await enter(touch);
      const c=corridors[0];
      const shots=[
        ['junction',{x:-44,z:-1.4},{x:0,z:0}],
        ['portal',summit.point(mid-124,-2),summit.point(mid,-2)],
        ['inside',summit.point(mid-46,-2),summit.point(mid+60,-2)],
        ['deck',station(-70,-2.3),station(40,-2.3)],
        ['subway',c.point(c.length/2,-15),c.point(c.length/2,15)],
      ];
      for(const [name,p,q] of shots) {
        await page.evaluate(([p,q])=>esRoadTest.start(p.x,p.z,Math.atan2(p.z-q.z,q.x-p.x)),[p,q]);
        await page.evaluate(frames);
        await page.waitForTimeout(650);
        await capture(page,(touch?'day-':'night-')+name);
        const stats=await page.evaluate(()=>{
          const lenses=esScene.getObjectByName('Junction lenses');
          const street=esScene.getObjectByName('Streetlight pool');
          return {calls:esGl.info.render.calls,lights:street?.children.filter(l=>l.intensity>0).length,
            lenses:lenses?.instanceColor?.count, live:!esGl.getContext().isContextLost()};
        });
        console.log(name,stats);
        if(!process.argv.includes('--baseline')){
          assert.ok(stats.live && stats.lenses>0 && stats.lenses%6===0);
          if(name==='inside'||name==='subway'||!touch)assert.ok(stats.lights>0 && stats.lights<=4);
        }
      }
      if(!process.argv.includes('--baseline')){
        const tunnel=[summit.point(mid-135),summit.point(mid+135)];
        await drive(page,'tunnel',touch?tunnel.reverse():tunnel);
        await drive(page,'central-neon',touch?[station(375),station(-375)]:[station(-375),station(375)]);
        await drive(page,'below',touch?[...c.underpass].reverse():c.underpass,true);
        await drive(page,'junction',touch?[{x:54,z:-7.7},{x:-54,z:1.35}]:[{x:-54,z:1.35},{x:54,z:-7.7}]);
      }
      await page.close();
    }
    await writeFile(new URL('drives.json',output),JSON.stringify({results,errors},null,2));
  } else {
  const page = await enter(turns);
  const local = localRoad;
  if (access) {
    for (const c of corridors) {
      if (photosOnly) break;
      const mid = c.length / 2;
      for (const [index, path] of c.frontage.entries()) {
        await drive(page, c.name + '-service-' + index, path);
        await drive(page, c.name + '-service-back-' + index, [...path].reverse());
        const side = index ? 1 : -1;
        // Drive straight at a closed divider from the parallel street.
        const testAt = mid + (c.name === 'Summit' ? 115 : 58);
        const pos = c.point(testAt, 19 * side),
          target = c.point(testAt);
        const end = await page.evaluate(
          async ([p, q]) => {
            esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x));
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            esInput.forward = 1;
            try {
              let v;
              for (let i = 0; i < 150; i++) v = esRoadTest.tick();
              return v;
            } finally {
              esInput.forward = 0;
            }
          },
          [pos, target],
        );
        const stopped = c.across(end.x, end.z) * side;
        assert.ok(stopped > 8 && stopped < 14, c.name + ' side barrier ' + stopped);
      }
      if (c.raised) {
        await drive(page, c.name + '-below', c.underpass, true);
        await drive(page, c.name + '-below-back', [...c.underpass].reverse(), true);
      }
    }
    const first = corridors[0];
    for (const [label, p, q] of [
      ['gate', first.point(73, -3), first.point(147, -3)],
      ['split',first.point(125,-6),first.point(200,-6)],
      ['market',corridors[3].point(corridors[3].length-28,-2.3),node('market')],
      ['deck', first.point(208, -3), first.point(294, -3)],
      ['service', first.point(224, -19), first.point(298, -19)],
      ['below', first.point(first.length / 2, -19), first.point(first.length / 2, 0)],
      ['climb', roadPath('northwest', 'hills')[44], roadPath('northwest', 'hills')[46]],
      ['junction', { x: -23, z: -2.3 }, node('central')],
    ]) {
      await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
      await page.evaluate(frames);
      if (label === 'gate') {
        await page.selectOption('.drive-nav select', first.to);
        await page.locator('.drive-nav output').filter({ hasText: /m/ }).waitFor();
      }
      if (label === 'climb') await page.selectOption('.drive-nav select', '');
      await page.waitForTimeout(1150);
      await capture(page, label);
    }
  }
  if (turns) {
    for(const pair of [['central','market'],['market','central']]){
      await drive(page,pair.join('-'),drivingPath(pair));
    }
    // Trace each junction at town speeds, starting and ending on the adjoining streets.
    for (const ids of [
      ['central', 'market', 'fair'],
      ['harbour', 'market', 'central'],
      ['palm', 'valley', 'sports'],
      ['sports', 'valley', 'bridge'],
      ['palm', 'central', 'market'],
      ['market', 'central', 'palm'],
    ]) {
      const center = node(ids[1]);
      const points = drivingPath(ids);
      const local = [];
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        const count = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2);
        for (let j = 0; j < count; j++) {
          const x = a.x + ((b.x - a.x) * j) / count,
            z = a.z + ((b.z - a.z) * j) / count;
          if (Math.hypot(x - center.x, z - center.z) < 54) local.push({ x, z });
        }
      }
      await drive(page, ids.join('-'), local, false, true);
      await page.waitForTimeout(350);
      await capture(page,ids.join('-'));
    }
  }
  if (!photosOnly && !access && !turns) for (const [a, b] of [['local', 'underpass'], ...segments]) {
    const path = a === 'local' ? local : roadPath(a, b);
    await drive(page, a + '-' + b, path, a === 'local');
    await drive(page, b + '-' + a, [...path].reverse(), a === 'local');
  }
  if (!routesOnly) for (const id of ['market', 'central', 'forest', 'neon', 'sports', 'valley']) {
    const [from] = segments.find(([a, b]) => a === id || b === id).filter((road) => road !== id);
    const path = roadPath(from, id), center = node(id);
    let at = path.length - 1, distance = 0;
    while (at > 0 && distance + Math.hypot(path[at].x - path[at - 1].x, path[at].z - path[at - 1].z) < 30) {
      distance += Math.hypot(path[at].x - path[at - 1].x, path[at].z - path[at - 1].z); at--;
    }
    const previous = path[Math.max(0, at - 1)], next = path[at], span = Math.hypot(next.x - previous.x, next.z - previous.z);
    const t = span ? Math.max(0, Math.min(1, (span - (30 - distance)) / span)) : 0;
    const p = { x: previous.x + (next.x - previous.x) * t, z: previous.z + (next.z - previous.z) * t }, dx = center.x - p.x, dz = center.z - p.z, length = Math.hypot(dx, dz);
    const start = { x: p.x - dz / length * 2.3, z: p.z + dx / length * 2.3 };
    await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [start, center]);
    await page.evaluate(frames);
    await page.waitForTimeout(350);
    await capture(page, 'junction-' + id);
  }
  if (!routesOnly) {
    const coast = roadPath('fair', 'beach'), [p, q] = coast;
    await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
    await page.evaluate(frames);
    await page.waitForTimeout(350);
    await capture(page, 'coast-road');
  }
  if (!routesOnly) {
    const p = localRoad[50], q = localRoad[61];
    await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
    await page.evaluate(frames);
    await page.waitForTimeout(350);
    await capture(page, 'roundabout');
  }
  if (!routesOnly) for (const [name, s, side] of [
    ['east-entry', -500, 1],
    ['west-entry', 500, -1],
    ['west-exit', -251, -1],
    ['east-exit', 251, 1],
  ]) {
    const p = station(s, -side * 2.3),
      q = station(s + side * 100, -side * 2.3);
    await page.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
    await page.evaluate(frames);
    await page.waitForTimeout(350);
    await capture(page, name);
  }
  await page.close();
  if (!routesOnly && !photosOnly) {
    const mobile = await enter(true);
    await mobile.locator('.toast').waitFor({ state: 'hidden' });
    for (const [name, p, q] of [
    ['approach', station(-505), station(-340)],
    ['ramp', station(-357), station(-200)],
    ['summit', station(60), station(200)],
    ['exit', station(239), station(340)],
    ['underpass', localRoad[89], localRoad[100]],
    ['tunnel', { x: -755, z: -1204.3 }, { x: -630, z: -1200.3 }],
    ['roundabout', localRoad[50], localRoad[61]],
    ['lower-approach', localRoad[75], localRoad[91]],
    ]) {
      await mobile.evaluate(([p, q]) => esRoadTest.start(p.x, p.z, Math.atan2(p.z - q.z, q.x - p.x)), [p, q]);
      await mobile.evaluate(frames);
      await mobile.waitForTimeout(450);
      await capture(mobile, name);
    }
    await mobile.close();
  }
  if (!photosOnly) await writeFile(new URL('drives.json', output), JSON.stringify({ results, errors }, null, 2));
  const galleryImages = routesOnly ? (await readdir(output)).filter((file) => file.endsWith('.jpg')) : images;
  if (!photosOnly) await writeFile(
    new URL('index.html', output),
    `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Sparkzz Zity • Road checks</title><style>body{font:16px/1.65 system-ui;background:#112735;color:#fff5d6;max-width:1024px;margin:4vw auto;padding:0 3vw}img{width:100%;border-radius:10px}a{color:#78e8cf}div{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(min(390px,100%),1fr))}table{width:100%}td{border-bottom:1px solid #425364}</style><h1>Sparkzz Zity • Road checks</h1><p>Chrome • ${results.filter((r) => r.good).length} of ${results.length} drives passed. ${access ? '16 side entries blocked. Keyboard start and accelerated physics checks.' : 'Accelerated physics checks.'} <a href="drives.json">Drive data</a></p><div>${galleryImages.map((file) => '<a href="' + file + '"><img src="' + file + '">' + file.split('.')[0] + '</a>').join('')}</div><table><tr><td>Route</td><td>Distance</td><td>Peak elevation</td><td>Result</td></tr>${results.map((r) => '<tr><td>' + r.name.replace('-', ' → ') + '</td><td>' + Math.round(r.total) + ' m</td><td>' + r.peak.toFixed(1) + ' m</td><td>' + (r.good ? 'Pass' : 'Review') + '</td></tr>').join('')}</table>`,
  );
  }
  assert.deepEqual(errors, []);
  assert.ok(results.every((r) => r.good));
  if (!photosOnly) console.log(results.length, 'drives passed');
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  db.close();
}

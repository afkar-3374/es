import {physical} from '../src/town/city.mjs';
import {matches,orderFor} from './work.mjs';
import { attachVoice } from './voice.mjs';
import { createServer } from 'node:http';
import { stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { networkInterfaces } from 'node:os';
import { store } from './store.mjs';
import { relay } from './live.mjs';
import { check, Rule } from './town.mjs';
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const env = process.env;
const mime = {
  wasm: 'application/wasm',
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  svg: 'image/svg+xml',
  json: 'application/json',
  ttf: 'font/ttf',
  png: 'image/png',
  webp: 'image/webp',
  webmanifest: 'application/manifest+json',
  txt: 'text/plain',
  xml: 'application/xml',
};
const limitsByTown = new WeakMap();
function countRequest(limits, key, max) {
  const now = Date.now();
  let item = limits.get(key);
  if (!item || item.until < now) {
    item = { until: now + 60000, n: 0 };
    limits.set(key, item);
  }
  check(++item.n <= max, 'Please slow down and retry in a minute');
}
export function townServer(db, settings = env) {
  const live = relay(db,Number(settings.TOWN_LIVE_LIMIT || 64));
  const main = handler(db, settings, live);
  const sandbox = db.preview && relay(db.preview,Number(settings.TOWN_LIVE_LIMIT || 64));
  const preview = sandbox && handler(db.preview,settings,sandbox);
  const server = createServer((req,res)=>{
    if(preview && req.url.startsWith('/newbiee/api/')){
      req.url=req.url.slice('/newbiee'.length);
      return preview(req,res);
    }
    return main(req,res);
  });
  if(sandbox)attachVoice(server,db.preview,sandbox,settings,'/newbiee/api/voice');
  attachVoice(server, db, live, settings);
  return server;
}
export function handler(db, settings = env, live = relay(db)) {
  const limits = limitsByTown.get(db) ?? new Map();
  limitsByTown.set(db, limits);
  const rate = (key,max) => countRequest(limits,key,max);
  return async (req, res) => {
    const stateFor=id=>({...db.read(id),id,...(db.isStaff?.(id)?{liveStats:live.stats()}:{})});
    const json = (v) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(v));
    };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      if (!path.startsWith('/api/')) {
        const name = path === '/' || path === '/newbiee/' ? 'index.html' : path.replace(/^\/(?:newbiee\/)?/, '');
        if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.split('/').some((s) => s.startsWith('.'))) {
          res.writeHead(404);
          return res.end();
        }
        let file = join(root, 'dist', name);
        if (!(await stat(file).catch(() => null))?.isFile()) {
          if (
            !/^(assets\/[\w.-]+|(?:book|herai|glazy|triply|offline|404)\.html|book\.js|pwa\.js|sw\.js|styles\.css|robots\.txt|sitemap\.xml)$/.test(
              name,
            )
          ) {
            res.writeHead(404);
            return res.end('Not found');
          }
          file = join(root, '..', name);
        }
        const info = await stat(file).catch(() => null);
        if (!info?.isFile()) {
          res.writeHead(404);
          return res.end();
        }
        res.writeHead(200, {
          'Content-Type': mime[name.split('.').pop()] || 'application/octet-stream',
          'Content-Length': info.size,
          'Cache-Control': 'public,max-age=0,must-revalidate',
        });
        return createReadStream(file)
          .on('error', () => res.destroy())
          .pipe(res);
      }
      if(path==='/api/health')return json({ready:true});
      const cross=settings.PUBLIC_URL && req.headers.origin===settings.PUBLIC_URL;
      if(cross){
        res.setHeader('Access-Control-Allow-Origin',settings.PUBLIC_URL);
        res.setHeader('Vary','Origin');
        res.setHeader('Access-Control-Allow-Headers','Authorization,Content-Type');
        res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
        res.setHeader('Access-Control-Expose-Headers','X-Town-Session');
        res.setHeader('Access-Control-Max-Age','600');
        if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
      }
      const ip = req.socket.remoteAddress;
      const token = req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? req.headers.cookie?.match(/(?:^|; *)es_session=([a-f0-9]{64})/)?.[1];
      const cookie = (value) => cross && !req.headers.cookie ? res.setHeader('X-Town-Session',value||'logout') :
        res.setHeader(
          'Set-Cookie',
          'es_session=' +
            value +
            '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' +
            (value ? 604800 : 0) +
            (settings.PUBLIC_URL?.startsWith('https:') ? '; Secure' : ''),
        );
      let id = db.session(token);
      if(id && path==='/api/state')await db.prepare?.(id);
      if (req.method === 'GET' && path === '/api/state') {
        if (!id) {
          rate('guest' + ip, 90);
          const t = db.guest();
          id = db.session(t);
          cookie(t);
        }
        return json(stateFor(id));
      }
      if (req.method === 'GET' && path === '/api/live' && id) {
        if (!live.canJoin(id)) {
          res.statusCode=503;
          res.setHeader('Retry-After','10');
          return json({error:'Town at capacity'});
        }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' });
        live.join(id, res, Number(url.searchParams.get('room')));
        const t = setInterval(() => {
          if (db.session(token) !== id) res.end();
          else res.write(': heartbeat\n\n');
        }, 15000);
        res.on('close', () => clearInterval(t));
        return;
      }
      if (req.method === 'GET' && /^\/api\/media\/[a-f0-9]{64}$/.test(path) && id) {
        const body = await db.media(id, path.split('/').pop());
        check(body);
        res.setHeader('Content-Type', 'image/jpeg');
        return res.end(body);
      }
      check(req.method === 'POST' && req.headers['content-type']?.startsWith('application/json'));
      let raw = '',
        bytes = 0;
      req.setEncoding('utf8');
      for await (const chunk of req) {
        bytes += Buffer.byteLength(chunk);
        check(bytes <= 72000, 'Request too large');
        raw += chunk;
      }
      if (req.headers.origin) check(cross || req.headers.origin === settings.RENDER_EXTERNAL_URL || (!settings.PUBLIC_URL && req.headers.origin === 'http://' + req.headers.host), 'Origin mismatch');
      const a = JSON.parse(raw);
      check(a && typeof a === 'object');
      if (path === '/api/auth') {
        rate('auth' + ip, 20);
        check(['register', 'login', 'logout'].includes(a.op));
        const t = a.op === 'logout' ? '' : await db.auth(a);
        if (id) {
          await db.logout(token);
          live.drop(id);
        }
        cookie(t);
        id = db.session(t);
        if (id) {await db.prepare?.(id); live.drop(id);}
        live.invalidate();
        return json(id ? { ...db.read(id), id } : { ok: true });
      }
      check(id, 'Session expired. Reload to sign in.');
      if (path === '/api/find' && db.previewWorld) {
        rate('find'+id,30);
        return json(live.findPlayer(id,a.to));
      }
      if (path === '/api/signal') {
        const solo = !live.connected(id);
        check(!solo || a.op===undefined && a.event==='s','Reconnect before sending');
        rate('sig' + id, 1000);
        check(bytes < 24000);
        live.push(id, a, solo);
        return json({ ok: true });
      }
      if (path === '/api/enter') {
        live.enter(id, a.plot);
        return json({ ok: true });
      }
      check(path === '/api/action');
      rate('act' + id, 100);
      await db.action(id, a, () => {
        if(a.op==='errand'&&a.command==='step')check(live.atTask(id,a)&&(!a.to||live.atTask(a.to,a)),'Reach the marker on foot and perform the action');
        if(a.op==='report' && typeof a.to==='string' && a.to.startsWith('guest'))check(live.connected(a.to),'Visitor is offline');
        if(a.op==='city'&&physical.includes(a.task))check(live.atCity(id,a),'Walk closer on foot and wait for the location update.');
        if(a.op==='metro')check(live.atMetro(id,db.data.people[id]?.railTicket),'Stand on your booked platform and wait for your location to update.');
        if(a.op==='adventure'){
          check(live.atObjective(id,a)&&(!a.to||live.atObjective(a.to,a)),a.to ? 'Both friends must reach the objective in the indicated travel mode.' : 'Reach the objective in the indicated travel mode.');
        }
        if (a.op === 'stamp') check(live.atStamp(id,a),'Move closer and wait for your location to update.');
        if (a.op === 'checkin') check(live.atStop(id, a.stop), 'Move closer to the stamp and try again.');
        if(a.op==='shift' && a.id && !a.leave){
          const current=db.data.people[id]?.shift;
          check(current && current.id===a.id && current.role===a.role && current.step===a.step,'Reopen your current work order');
          const order=orderFor(current);
          check(live.atWork(id,order.site),'Reach the work site and wait for your location to update');
          check(matches(order,a.answer),'Check the work order and try again');
        }
      });
      live.invalidate(a.op==='report');
      return json(stateFor(id));
    } catch (e) {
      if (!(e instanceof Rule || e instanceof SyntaxError)) console.error(e.message);
      res.writeHead(e instanceof Rule ? 400 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e instanceof Rule ? e.message : 'Unable to complete request' }));
    }
  };
}
export function offlineSettings(source = env) {
  return { ...source, TOWN_AUTH: '', SUPABASE_URL: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_KEY: '', SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_ANON_KEY: '', PUBLIC_URL: '' };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const offline = env.LAN_MODE === '1';
  const settings = offline ? offlineSettings(env) : env;
  const name = settings.SUPABASE_URL ? 'cloud-' + new URL(settings.SUPABASE_URL).hostname.replace(/[^a-z0-9.-]/gi, '_') + '.sqlite' : 'sparkzz-zity.sqlite';
  if(env.RENDER && (!settings.TOWN_SEAL||!settings.SUPABASE_URL))throw Error('Missing durable storage settings');
  const db = await store(settings.TOWN_SEAL && settings.SUPABASE_URL ? ':memory:' : settings.TOWN_DB || join(root, name), settings);
  const host = env.HOST || '127.0.0.1',
    port = Number(env.PORT || 8787);
  townServer(db, settings).listen(port, host, () => {
    if (host === '0.0.0.0' || host === '::') {
      const addresses = Object.values(networkInterfaces()).flatMap((rows) => (rows || []).filter((v) => !v.internal && v.family === 'IPv4').map((v) => `http://${v.address}:${port}`));
      console.log(['Sparkzz Zity · local Wi-Fi only · no cloud account required', ...addresses.map((v) => `Open on this Wi-Fi: ${v}`), 'Keep this server running; stop it with Ctrl+C.'].join('\n'));
    } else console.log('Sparkzz Zity • http://' + host + ':' + port);
  });
}

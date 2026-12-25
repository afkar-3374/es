// Opt-in hosted Auth smoke test. Only authentication uses the hosted project.
// All game writes, balances, homes and sessions stay in an isolated memory store.
import { once } from 'node:events';
import { townServer, offlineSettings } from '../server/index.mjs';
import { randomBytes } from 'node:crypto';
import { store } from '../server/store.mjs';
import catalog from '../src/town/catalog.json' with { type: 'json' };
import { vault } from '../server/vault.mjs';

const env = process.env;
const origin = 'https://pngomwqbawoaeuyotwse.supabase.co';
if (process.argv[2] !== '--disposable' || new URL(env.SUPABASE_URL).origin !== origin)
  throw Error('Explicit disposable Auth test required');
const settings = { ...env, TOWN_SEAL: randomBytes(32).toString('hex'), TOWN_AUTH: '' };
const profile = {
  name: 'Test',
  user: 'rehearsal',
  password: randomBytes(24).toString('hex') + 'Aa!',
  gender: 'female',
  age: 'adult',
  look: 1,
};
let row = { id: 1, rev: 0, doc: null },
  created,
  policyChecked = false;
const ensure = (ok, msg) => {
  if (!ok) throw Error(msg);
};
async function transport(url, init) {
  ensure(url.origin === origin, 'Unexpected host');
  if (url.pathname === '/rest/v1/es_state') {
    if (init.method === 'PATCH') {
      ensure(url.searchParams.get('rev') === 'eq.' + row.rev, 'Stale snapshot');
      row = JSON.parse(init.body);
    }
    return Response.json([row]);
  }
  ensure(['/auth/v1/admin/users', '/auth/v1/token', '/auth/v1/logout'].includes(url.pathname), 'Unexpected endpoint');
  const res = await fetch(url, init);
  if (!res.ok) throw Error('Auth rehearsal failed at ' + url.pathname + ' HTTP ' + res.status);
  if (url.pathname === '/auth/v1/admin/users') {
    const user = await res.clone().json();
    ensure(
      user.email === JSON.parse(init.body).email && user.app_metadata.application === 'sparkzz-zity',
      'Unexpected identity',
    );
    created = user.id;
  }
  if (url.pathname === '/auth/v1/token') {
    const { access_token } = await res.clone().json();
    const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + access_token };
    const state = await fetch(origin + '/rest/v1/es_state?select=rev', { headers });
    ensure(state.status === 403 || (state.ok && (await state.json()).length === 0), 'Player has table access');
    const media = await fetch(origin + '/storage/v1/object/list/es-media', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{"prefix":""}',
    });
    ensure(media.status === 403 || (media.ok && (await media.json()).length === 0), 'Unexpected media access');
    policyChecked = true;
  }
  return res;
}
async function profiles(db, id) {
  const { chromium } = await import('playwright');
  const server = townServer(db, offlineSettings({}));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
    const resident = await browser.newContext({
      serviceWorkers: 'block',
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const visitor = await browser.newContext({ serviceWorkers: 'block' });
    const page = await resident.newPage();
    await page.goto(url + '/?quality=fast', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Resident', exact: true }).tap();
    await page.locator('input[name=user]').fill(profile.user);
    await page.locator('input[name=password]').fill(profile.password);
    await page.locator('.fair-enter:enabled').tap();
    await page.getByRole('button', { name: 'Sign out' }).waitFor();
    const state = async (ctx) => (await ctx.request.get(url + '/api/state')).json();
    const player = await state(resident),
      guest = await state(visitor);
    ensure(player.id === id && player.me.coins === 5000 && !guest.me && guest.id !== id, 'Profile isolation failed');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Sign out' }).tap();
    await page.getByRole('button', { name: 'Resident', exact: true }).waitFor();
    ensure(!(await state(resident)).me && (await state(visitor)).id === guest.id, 'Logout isolation failed');
    console.log('Chrome resident login, reload, sign-out and separate visitor session passed');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
}
let db;
try {
  db = await store(':memory:', settings, transport);
  const id = db.session(await db.auth({ ...profile, op: 'register' }));
  await db.action(id, { op: 'reserve', plot: 1 });
  await db.action(id, { op: 'claim', plot: 1, title: 'Test home', style: catalog.styles[0] });
  db.close();
  db = null;
  settings.TOWN_AUTH = 'supabase';
  for (let i = 0; i < 2; i++) {
    db = await store(':memory:', settings, transport);
    const token = await db.auth({ ...profile, op: 'login' });
    ensure(
      db.session(token) === id && db.data.homes[1].owner === id && db.data.people[id].coins === 5000,
      'Ownership mismatch',
    );
    await db.logout(token);
    if (i === 1 && process.argv.includes('--chrome')) await profiles(db, id);
    db.close();
    db = null;
  }
  const { logins } = vault(settings.TOWN_SEAL).open(row.doc, row.rev);
  ensure(
    policyChecked && created && logins.length === 1 && logins[0].authId === created && !logins[0].hash,
    'Identity mapping failed',
  );
  console.log('Hosted Auth migration, restart, login, access checks, coins and ownership passed');
} finally {
  db?.close();
  if (created) {
    const res = await fetch(origin + '/auth/v1/admin/users/' + encodeURIComponent(created), {
      method: 'DELETE',
      headers: { apikey: env.SUPABASE_SECRET_KEY },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    ensure(res.ok, 'Test identity cleanup failed');
    console.log('Disposable identity removed');
  }
}

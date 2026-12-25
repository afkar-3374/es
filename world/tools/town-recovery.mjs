// Read-only against Supabase. Rehearsals run through the real store with isolated I/O.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { vault } from '../server/vault.mjs';
import { store } from '../server/store.mjs';

function requireValid(value, message) {
  if (!value) throw Error(message);
}

export function reconcile(snapshot, media) {
  const { state, logins } = snapshot;
  const people = Object.values(state.people);
  const homes = Object.entries(state.homes);
  const owners = new Set(),
    names = new Set(),
    identities = new Set();
  for (const row of logins) {
    requireValid(
      state.people[row.resident]?.id === row.resident && !owners.has(row.resident) && row.name && !names.has(row.name),
      'Invalid account mapping',
    );
    if (row.authId) {
      requireValid(!identities.has(row.authId), 'Duplicate identity');
      identities.add(row.authId);
    } else requireValid(/^[a-f0-9]{128}$/i.test(row.hash), 'Missing login data');
    owners.add(row.resident);
    names.add(row.name);
  }
  let coins = 0,
    vehicles = 0;
  for (const p of people) {
    requireValid(owners.has(p.id) && Number.isSafeInteger(p.coins) && p.coins >= 0, 'Invalid resident or balance');
    coins += p.coins;
    vehicles += Object.keys(p.garage).length;
  }
  for (const [plot, h] of homes) {
    requireValid(
      String(h.plot) === plot && owners.has(h.owner) && h.members.every((id) => owners.has(id)),
      'Invalid home ownership',
    );
  }
  for (const item of [...Object.values(state.homes), ...state.posts]) {
    if (item.photo) requireValid(Object.hasOwn(media, item.photo), 'Referenced photo absent');
  }
  return {
    accounts: names.size,
    linked: identities.size,
    coins,
    homes: homes.length,
    vehicles,
    businesses: people.filter((p) => p.stall).length,
    media: Object.keys(media).length,
  };
}

export async function capture(env, request = fetch) {
  const seal = vault(env.TOWN_SEAL);
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_KEY;
  const origin = new URL(env.SUPABASE_URL);
  requireValid(key && origin.protocol === 'https:', 'Missing cloud configuration');
  const get = async (path, body) => {
    const response = await request(new URL(path, origin), {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        apikey: key,
        ...(key.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + key }),
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    });
    requireValid(response.ok, 'Backup request failed (' + response.status + ')');
    return response;
  };
  const rowPath = '/rest/v1/es_state?id=eq.1';
  const [row] = await (await get(rowPath)).json();
  requireValid(Number.isSafeInteger(row?.rev) && row.doc?.sealed, 'Sealed town required');
  const snapshot = seal.open(row.doc, row.rev);
  const bucket = await (await get('/storage/v1/bucket/es-media')).json();
  requireValid(
    bucket.public === false &&
      bucket.file_size_limit === 65536 &&
      isDeepStrictEqual(bucket.allowed_mime_types, ['image/jpeg']),
    'Unexpected media policy',
  );
  const media = {};
  for (let offset = 0; ; offset += 100) {
    const files = await (
      await get('/storage/v1/object/list/es-media', {
        prefix: '',
        limit: 100,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      })
    ).json();
    requireValid(Array.isArray(files), 'Invalid media list');
    for (const { name } of files) {
      requireValid(/^[a-f0-9]{64}$/.test(name) && !media[name], 'Unexpected media object');
      const body = await (await get('/storage/v1/object/authenticated/es-media/' + name)).arrayBuffer();
      media[name] = Buffer.from(body).toString('base64');
    }
    if (files.length < 100) break;
  }
  const [last] = await (await get(rowPath + '&select=rev')).json();
  requireValid(last?.rev === row.rev, 'Town changed during backup. Retry.');
  reconcile(snapshot, media);
  return {
    rev: row.rev,
    ...seal.seal({ version: 1, origin: origin.origin, row, media, created: new Date().toISOString() }, row.rev),
  };
}

export async function rehearse(archive, env) {
  const seal = vault(env.TOWN_SEAL);
  const { row, media, version, origin } = seal.open(archive, archive.rev);
  requireValid(
    version === 1 && origin === new URL(env.SUPABASE_URL).origin && row.rev === archive.rev,
    'Wrong project or revision',
  );
  const source = seal.open(row.doc, row.rev);
  const totals = reconcile(source, media);
  // No network credentials or production URL enter the recovery runtime.
  let copy = structuredClone(row);
  const local = async (url, init) => {
    requireValid(url.hostname === 'recovery.invalid', 'Unexpected rehearsal host');
    const photo = /^\/storage\/v1\/object\/authenticated\/es-media\/([a-f0-9]{64})$/.exec(url.pathname);
    if (photo && Object.hasOwn(media, photo[1])) return new Response(Buffer.from(media[photo[1]], 'base64'));
    requireValid(url.pathname === '/rest/v1/es_state', 'Unexpected rehearsal request');
    if (init.method === 'PATCH') {
      requireValid(Number(url.searchParams.get('rev')?.slice(3)) === copy.rev, 'Stale copy');
      copy = JSON.parse(init.body);
    }
    return Response.json([copy]);
  };
  const open = () =>
    store(
      ':memory:',
      {
        SUPABASE_URL: 'https://recovery.invalid',
        SUPABASE_SECRET_KEY: 'isolated',
        SUPABASE_PUBLISHABLE_KEY: 'isolated',
        TOWN_SEAL: env.TOWN_SEAL,
      },
      local,
    );
  const db = await open();
  try {
    // Trigger one durable save with no matching resident session.
    await db.logout('rehearsal');
    requireValid(db.rev === row.rev + 1, 'Staging write missing');
  } finally {
    db.close();
  }
  const recovered = seal.open(copy.doc, copy.rev);
  const restarted = await open();
  try {
    requireValid(isDeepStrictEqual(restarted.data, recovered.state), 'Restart changed state');
    requireValid(isDeepStrictEqual(totals, reconcile(recovered, media)), 'Totals changed');
    for (const item of [...Object.values(recovered.state.homes), ...recovered.state.posts]) {
      if (!item.photo) continue;
      const body = await restarted.media(item.owner ?? item.by, item.photo);
      requireValid(body.toString('base64') === media[item.photo] && body[0] === 255 && body[1] === 216 &&
        body.at(-2) === 255 && body.at(-1) === 217, 'Private photo recovery failed');
    }
    const sorted = (rows) => [...rows].sort((a, b) => a.name.localeCompare(b.name));
    requireValid(isDeepStrictEqual(sorted(source.logins), sorted(recovered.logins)), 'Login records changed');
    for (const key of ['homes', 'listings', 'groups', 'receipts', 'posts', 'reports', 'reviewLog', 'suspensions']) {
      requireValid(isDeepStrictEqual(source.state[key], recovered.state[key]), 'Changed ' + key);
    }
    for (const [id, p] of Object.entries(source.state.people)) {
      for (const key of ['id', 'coins', 'ledger', 'garage', 'stall', 'items', 'joined']) {
        requireValid(isDeepStrictEqual(p[key], recovered.state.people[id][key]), 'Resident data changed');
      }
    }
  } finally {
    restarted.close();
  }
  return { revision: row.rev, ...totals };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env;
  let file = process.argv[2];
  if (!file) {
    const archive = await capture(env);
    const dir = join(homedir(), '.config', 'sparkzz-zity', 'backups');
    await mkdir(dir, { recursive: true, mode: 0o700 });
    file = join(dir, 'town-' + archive.rev + '-' + Date.now() + '.sealed');
    await writeFile(file, JSON.stringify(archive), { flag: 'wx', mode: 0o600 });
    console.log('Encrypted backup', file);
  }
  console.log('Recovery rehearsal', await rehearse(JSON.parse(await readFile(file, 'utf8')), env));
}

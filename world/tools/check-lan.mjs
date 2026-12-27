import { createServer } from 'node:http';
import { once } from 'node:events';
import { store } from '../server/store.mjs';
import { handler, offlineSettings } from '../server/index.mjs';

const db = await store(':memory:');
const server = createServer(handler(db, offlineSettings({ SUPABASE_URL: 'https://unused.invalid', SUPABASE_SECRET_KEY: 'unused' })));
const clients = [];
try {
  server.listen(0, '0.0.0.0');
  await once(server, 'listening');
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}`;
  const origin = url;
  async function register(user, nickname) {
    const response = await fetch(url + '/api/auth', {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'register', user, password: 'town-local-125', name: nickname, age: 'private', gender: 'private', look: 8191 }),
    });
    if (!response.ok) throw new Error('LAN registration was rejected: ' + await response.text());
    return response.headers.get('set-cookie').split(';', 1)[0];
  }
  const first = await register('lan-resident-one', 'Local One');
  const second = await register('lan-resident-two', 'Local Two');
  async function live(cookie) {
    const controller = new AbortController();
    clients.push(controller);
    const response = await fetch(url + '/api/live', { headers: { Cookie: cookie }, signal: controller.signal });
    if (!response.ok || !response.body) throw new Error('LAN live stream did not open');
    const reader = response.body.getReader();
    const ready = await reader.read();
    if (!new TextDecoder().decode(ready.value).includes('"event":"ready"')) throw new Error('LAN live stream did not announce ready');
    return reader;
  }
  const a = await live(first);
  await a.read(); // resident list changed when the second profile registered
  const b = await live(second);
  const response = await fetch(url + '/api/signal', {
    method: 'POST',
    headers: { Origin: origin, Cookie: first, 'Content-Type': 'application/json' },
    body: JSON.stringify({ event: 's', payload: { p: [1, 0, 2], h: 0, m: 0, l: 0 } }),
  });
  if (!response.ok) throw new Error('LAN live update failed: ' + await response.text());
  const update = new TextDecoder().decode((await b.read()).value);
  if (!update.includes('"event":"s"') || !update.includes('"n":"Local One"') || !update.includes('"l":8191')) throw new Error('Second LAN profile did not receive the first resident avatar');
  console.log(JSON.stringify({ pass: true, bind: '0.0.0.0', offline: true, separateProfiles: 2, avatarRelay: 'passed' }));
} finally {
  for (const client of clients) client.abort();
  server.closeAllConnections();
  server.close();
  db.close();
}

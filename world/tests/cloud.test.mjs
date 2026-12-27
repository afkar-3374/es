import test from 'node:test';
import assert from 'node:assert/strict';
import { provision } from '../tools/setup-supabase.mjs';
const env = { SUPABASE_ACCESS_TOKEN: 'testing-only' };
const ref = 'a'.repeat(20);
function fake(plan, projects = []) {
  const writes = [];
  const fetch = async (url, { body, headers }) => {
    const path = new URL(url).pathname;
    if (body) writes.push([path, JSON.parse(body)]);
    if (url.startsWith('https://api.supabase.com/')) assert.equal(headers.Authorization, 'Bearer testing-only');
    else assert.ok(!headers.Authorization);
    const results = {
      '/v1/organizations': [{ slug: 'town' }],
      '/v1/organizations/town': { id: 'org', plan },
      '/v1/projects': body ? { ref, status: 'ACTIVE_HEALTHY' } : projects,
      ['/v1/projects/' + ref + '/database/query']: [],
      ['/v1/projects/' + ref + '/api-keys']: [
        { type: 'secret', api_key: 'sb_secret_test' },
        { type: 'publishable', api_key: 'sb_publishable_test' },
      ],
      '/rest/v1/es_state': [{ id: 1, rev: 0 }],
      '/storage/v1/bucket/es-media': { public: false },
      '/auth/v1/settings': { external: { email: true } },
    };
    assert.ok(Object.hasOwn(results, path));
    return Response.json(results[path]);
  };
  return { writes, fetch };
}
test('cloud setup refuses unsigned, unconfirmed and paid organisations before writes', async () => {
  for (const plan of ['pro', 'unknown', null]) {
    const api = fake(plan);
    await assert.rejects(provision({}, api.fetch));
    await assert.rejects(provision(env, api.fetch));
    assert.equal(api.writes.length, 0);
  }
});
test('mock cloud setup creates a dedicated free project or resumes it, then applies and verifies the migration', async () => {
  for (const existing of [false, true]) {
    const project = { name: 'ES Town', organization_slug: 'town', ref, status: 'ACTIVE_HEALTHY' };
    const api = fake('free', existing ? [project] : [{ ...project, name: 'Other' }]);
    const config = await provision(env, api.fetch);
    assert.equal(config.SUPABASE_URL, 'https://' + ref + '.supabase.co');
    assert.equal(config.SUPABASE_PUBLISHABLE_KEY, 'sb_publishable_test');
    assert.equal(api.writes.length, existing ? 1 : 2);
    assert.match(api.writes.at(-1)[1].query, /enable row level security/i);
    if (!existing) assert.equal(api.writes[0][1].name, 'ES Town');
  }
});

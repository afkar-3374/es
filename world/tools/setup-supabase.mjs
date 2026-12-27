// Run locally with a temporary management token. Never send management credentials to the browser.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { store } from '../server/store.mjs';
const name = 'ES Town';
const management = 'https://api.supabase.com/v1';
const migration = readFileSync(new URL('../server/supabase.sql', import.meta.url), 'utf8');

export async function provision(env, request = fetch, onProgress = () => {}) {
  const token = env.SUPABASE_ACCESS_TOKEN?.trim();
  if (!token) throw Error('Sign in to Supabase with Connect Supabase.sh to start cloud setup.');
  const api = async (path, body) => {
    const result = await request(management + path, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
    if (!result.ok)
      throw Error(
        'Supabase request to ' +
          path.split('?')[0] +
          ' returned HTTP ' +
          result.status +
          '. Check organisation access and free project availability.',
      );
    return result.json();
  };
  const orgs = await api('/organizations');
  const choices = orgs.map((o) => o.slug || o.id);
  const slug = env.SUPABASE_ORG || (choices.length === 1 ? choices[0] : '');
  if (!slug || !choices.includes(slug)) throw Error('Choose one organisation with SUPABASE_ORG. Available slugs are ' + choices.join(', '));
  const org = await api('/organizations/' + encodeURIComponent(slug));
  if (org.plan !== 'free') throw Error('Stopped before creating a project. This organisation has no confirmed free plan.');
  const projects = await api('/projects');
  const matches = projects.filter((p) => (p.organization_slug === slug || p.organization_id === org.id) && p.name === name);
  if (matches.length > 1) throw Error('Multiple ES Town projects found. Choose a unique project name before proceeding.');
  let project = matches[0];
  if (!project) {
    onProgress('Creating ES Town in the free organisation');
    project = await api('/projects', {
      name,
      organization_slug: slug,
      region: 'ap-south-1',
      db_pass: randomBytes(33).toString('base64url') + '8bM',
    });
  } else onProgress('Continuing with the existing ES Town project');
  const ref = project.ref || project.id;
  if (!/^[a-z0-9]{20}$/.test(ref)) throw Error('Missing project reference');
  const base = '/projects/' + ref;
  for (let i = 0; project.status !== 'ACTIVE_HEALTHY' && i < 60; i++) {
    if (/PAUSED|INACTIVE|FAILED/.test(project.status)) throw Error('This project is not active. No changes made.');
    await wait(5000);
    project = await api(base);
  }
  if (project.status !== 'ACTIVE_HEALTHY') throw Error('Project is still being prepared. Run setup again to resume.');
  onProgress('Installing the town tables and private media bucket');
  await api(base + '/database/query', { query: migration });
  const keys = await api(base + '/api-keys?reveal=true');
  const key = (type, legacy) => keys.find((k) => k.type === type && k.api_key)?.api_key || keys.find((k) => k.name === legacy)?.api_key;
  const admin = key('secret', 'service_role'),
    visitor = key('publishable', 'anon');
  if (!admin || !visitor || [admin, visitor].some((k) => !/^[a-zA-Z0-9_.-]+$/.test(k)))
    throw Error('API keys unavailable. Check permission to manage project keys.');
  const url = 'https://' + ref + '.supabase.co';
  const headers = { apikey: admin, ...(admin.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + admin }) };
  for (const path of ['/rest/v1/es_state?id=eq.1&select=id,rev', '/storage/v1/bucket/es-media', '/auth/v1/settings']) {
    const response = await request(url + path, {
      headers: path.startsWith('/auth') ? { apikey: visitor } : headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error('Unable to verify ' + path + '. Run setup again to resume.');
    const data = await response.json();
    if (path.startsWith('/rest') && data[0]?.id !== 1) throw Error('Missing database state row');
    if (path.startsWith('/storage') && data.public !== false) throw Error('Media bucket must be private');
    if (path.startsWith('/auth') && (data.disable_signup || !data.external?.email))
      throw Error('Enable email registration in the project Auth settings.');
  }
  return { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: visitor, SUPABASE_SECRET_KEY: admin };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const file = new URL('../.env', import.meta.url);
    if (existsSync(file)) throw Error('A .env already exists. It has been preserved. Run npm run cloud:check to verify existing settings.');
    const config = await provision(process.env, fetch, console.log);
    const db = await store(':memory:', config);
    db.close();
    writeFileSync(
      file,
      Object.entries(config)
        .map(([k, v]) => k + '=' + v)
        .join('\n') + '\n',
      { mode: 0o600, flag: 'wx' },
    );
    console.log('Verified ES Town database, private storage and email registration. Restart the town server to use cloud accounts.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

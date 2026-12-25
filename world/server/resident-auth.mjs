import { randomUUID } from 'node:crypto';
import { check } from './town.mjs';

// The town accepts usernames, not verified personal emails. A random internal
// alias prevents accidental linking to another app in this Supabase project.
export async function createIdentity(remote, password) {
  const alias = randomUUID() + '@residents.sparkzz.invalid';
  const result = await (
    await remote('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email: alias, password, email_confirm: true, app_metadata: { application: 'sparkzz-zity' } }),
    })
  ).json();
  check(result.id && result.email === alias, 'Resident identity unavailable');
  return { authId: result.id, alias };
}

export async function verifyIdentity(remote, account, password) {
  const result = await (
    await remote(
      '/auth/v1/token?grant_type=password',
      {
        method: 'POST',
        body: JSON.stringify({ email: account.alias, password }),
      },
      false,
    )
  ).json();
  check(result.access_token && result.user?.id === account.authId, 'Check login and password');
  // The town issues its own session. Never expose a shared-project token to a player.
  await remote(
    '/auth/v1/logout?scope=local',
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + result.access_token },
    },
    false,
  );
}

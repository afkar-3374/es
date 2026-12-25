import { createHmac, timingSafeEqual } from 'node:crypto';
import { check } from './town.mjs';
export async function instagram(env, db, body, signature, send = fetch) {
  check(env.IG_SECRET && env.IG_TOKEN && env.IG_ACCOUNT && env.PUBLIC_URL, 'Instagram is not configured');
  const wanted = createHmac('sha256', env.IG_SECRET).update(body).digest();
  const got = Buffer.from((signature || '').replace(/^sha256=/, ''), 'hex');
  check(got.length === wanted.length && timingSafeEqual(wanted, got), 'Invalid signature');
  for (const entry of JSON.parse(body).entry || [])
    for (const message of entry.messaging || []) {
      const m = message.message;
      if (entry.id !== env.IG_ACCOUNT || m?.is_echo || m?.text?.trim().toUpperCase() !== 'HOME' || !m.mid || !message.sender?.id) continue;
      const link = await db.link(m.mid);
      if (!link) continue;
      try {
        const response = await send('https://graph.instagram.com/' + (env.IG_VERSION || 'v23.0') + '/' + env.IG_ACCOUNT + '/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.IG_TOKEN },
          body: JSON.stringify({
            recipient: { id: message.sender.id },
            message: {
              text:
                'Welcome to ES Town! Your personal registration link works once for 24 hours. Choose your free virtual home at ' +
                env.PUBLIC_URL.replace(/\/$/, '') +
                '/#home=' +
                link,
            },
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw Error('Instagram did not accept the reply');
      } catch (e) {
        await db.unlink(m.mid);
        throw e;
      }
    }
}

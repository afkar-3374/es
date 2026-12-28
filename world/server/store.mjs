import {moderators, review, safetyView, suspended} from './moderation.mjs';
import { createIdentity, verifyIdentity } from './resident-auth.mjs';
import { restoreTitles } from './titles.mjs';
import {vault} from './vault.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { act, empty, check, Rule, view } from './town.mjs';
const derive = promisify(scrypt);
const salt = () => randomBytes(32).toString('hex');
const digest = (s) => createHash('sha256').update(s).digest('hex');
const life = 7 * 86400000;
export async function store(path, env = {}, request = fetch) {
  const adminKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_KEY;
  const publicKey = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY;
  const cloud = !!env.SUPABASE_URL;
  if (cloud || adminKey || publicKey) {
    if (!(cloud && adminKey && publicKey)) throw Error('Set the Supabase URL, secret and publishable keys together.');
  }
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, rev INTEGER, doc TEXT);
 CREATE TABLE IF NOT EXISTS logins (name TEXT PRIMARY KEY, salt TEXT, hash BLOB, resident TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, resident TEXT, expires INTEGER);
 CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, body BLOB);`);
  async function remote(path, init = {}, admin = true) {
    const key = admin ? adminKey : publicKey;
    const auth = key.startsWith('sb_') ? {} : { Authorization: 'Bearer ' + key };
    const response = await request(new URL(path, env.SUPABASE_URL), {
      ...init,
      headers: { apikey: key, ...auth, 'Content-Type': 'application/json', ...init.headers },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
    check(response.ok, admin ? 'Cloud storage unavailable' : 'Sign-in failed. Check your login and password.');
    return response;
  }
  let saved = cloud ? (await (await remote('/rest/v1/es_state?id=eq.1')).json())[0] : db.prepare('select * from state where id=1').get();
  if (cloud && !saved) throw new Error('Apply server/supabase.sql to a dedicated project first.');
  const safe = cloud && env.TOWN_SEAL ? vault(env.TOWN_SEAL) : null;
  const migrateAuth = env.TOWN_AUTH === 'supabase';
  if (migrateAuth && !safe) throw Error('Supabase username migration requires sealed storage');
  if (safe) db.exec('create temp table identities (resident text primary key, authId text unique, alias text unique)');
  function bindIdentity(id, identity) {
    db.prepare('insert into identities values(?,?,?)').run(id,identity.authId,identity.alias);
    db.prepare("update logins set salt='', hash=x'' where resident=?").run(id);
  }
  if(saved?.doc?.sealed && !safe) throw Error('Town storage key required');
  if(safe && saved.doc){
    const {state,logins,sessions}=safe.open(saved.doc,saved.rev);
    saved.doc=state;
    for (const r of logins) db.prepare('insert into logins values(?,?,?,?)').run(r.name,r.salt,Buffer.from(r.hash,'hex'),r.resident);
    for (const r of logins) if (r.authId) bindIdentity(r.resident,r);
    for (const r of sessions) db.prepare('insert into sessions values(?,?,?)').run(r.token,r.resident,r.expires);
  }
  function snapshot(next){
    return safe.seal({
      state:next,
      logins:db.prepare('select name,salt,hex(hash) hash,resident,authId,alias from logins left join identities using(resident)')
        .all().map(({authId,alias,...row})=>authId ? {...row,authId,alias} : row),
      sessions:db.prepare("select * from sessions where resident not like 'guest%' and expires>?").all(Date.now()),
      links:[] // Retain the legacy snapshot shape without importing retired tokens.
    },rev+1);
  }
  let state = saved?.doc ? (cloud ? saved.doc : JSON.parse(saved.doc)) : empty(),
    rev = saved?.rev || 0;
  restoreTitles(state);
  const staff=moderators(env.TOWN_ADMIN_IDS,state.people);
  const available=id=>check(!suspended(state,id),'Account temporarily suspended. Try again later.');
  // One authority for all tabs and players. Mutations queue through durable commit.
  let queue = Promise.resolve();
  const serial = (fn) => {
    const next = queue.then(fn);
    queue = next.catch(() => {});
    return next;
  };
  async function commit(next, local = () => {}) {
    if (cloud) {
      if(safe)db.exec('BEGIN');
      try {
      if(safe)local();
      const rows = await (
        await remote('/rest/v1/es_state?id=eq.1&rev=eq.' + rev, {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ rev: rev + 1, doc: safe?snapshot(next):next }),
        })
      ).json();
      check(rows.length === 1, 'Database changed externally. Restart the town server.');
      if(safe)db.exec('COMMIT');
      }catch(e){if(safe)db.exec('ROLLBACK');throw e}
    } else {
      db.exec('BEGIN IMMEDIATE');
      try {
        local();
        db.prepare('INSERT OR REPLACE INTO state VALUES(1,?,?)').run(rev + 1, JSON.stringify(next));
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
    state = next;
    rev++;
  }
  async function photo(data) {
    check(typeof data === 'string' && data.length <= 65000 && /^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(data), 'Use a smaller photo');
    const body = Buffer.from(data.split(',')[1], 'base64');
    check(body[0] === 255 && body[1] === 216 && body.at(-2) === 255 && body.at(-1) === 217, 'JPEG required');
    const id = salt();
    if (cloud) await remote('/storage/v1/object/es-media/' + id, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body });
    else db.prepare('insert into media values(?,?)').run(id, body);
    return id;
  }
  function session(id) {
    available(id);
    const token = salt();
    db.prepare('delete from sessions where expires<=? OR resident=?').run(Date.now(), id);
    db.prepare('insert into sessions values(?,?,?)').run(digest(token), id, Date.now() + life);
    return token;
  }
  // Both realms share credentials and the durable commit queue. Only the
  // selected realm is passed to the game rules, media checks and live relay.
  const blankPreview = empty();
  function realm(preview) {
  const current = () => preview ? state.newbiee ?? blankPreview : state;
  const save = (next,local) => commit(preview ? {...state,newbiee:next} : next,local);
  return {
    previewWorld:preview,
    async prepare(id) {
      if (!preview || !state.people[id] || current().people[id]) return;
      await serial(async()=>{
        if(current().people[id])return;
        const {name,age,gender,look,block,mute}=state.people[id];
        const next=structuredClone(current());
        const profile=empty();
        profile.seq=Number(id.slice(2))-1;
        check(act(profile,null,{op:'register',name,age,gender,look})===id);
        next.people[id]={...profile.people[id],coins:0,ledger:[],block:[...block],mute:[...mute]};
        await save(next);
      });
    },
    get data() {
      return current();
    },
    get rev() {
      return rev;
    },
    cloud: cloud && !safe,
    suspended: id => suspended(state,id) || (preview && suspended(current(),id)),
    isStaff: id => staff.has(id),
    read: (id) => ({ ...view(current(), id), ...safetyView(current(),id,staff), receiptsEnabled: true, rev, cloud: cloud && !safe }),
    session: (token) =>
      token && db.prepare('select resident from sessions where token=? and expires>?').get(digest(token), Date.now())?.resident,
    guest: () => session('guest' + salt().slice(0, 12)),
    logout(token){
      const remove=()=>db.prepare('delete from sessions where token=?').run(digest(token));
      if(safe && !this.session(token)?.startsWith('guest'))return serial(()=>commit(state,remove));
      return remove();
    },
    async auth(a) {
      const creating = a.op === 'register',
        user = String(a.user || '')
          .trim()
          .toLowerCase();
      check(
        /^[a-z0-9_.@+-]{3,96}$/.test(user) && typeof a.password === 'string' && a.password.length >= 10 && a.password.length <= 128,
        'Use a valid login and a password of 10–128 characters',
      );
      let uid, secret, hash;
      if (cloud && !safe) {
        const credentials = JSON.stringify({ email: user, password: a.password });
        const result = await (
          await remote('/auth/v1/' + (creating ? 'signup' : 'token?grant_type=password'), { method: 'POST', body: credentials }, false)
        ).json();
        check(result.access_token && result.user?.id, 'Confirm your email, then sign in to finish creating a resident.');
        uid = result.user.id;
      } else {
        const record = db.prepare('select * from logins where name=?').get(user);
        const linked = safe && record && db.prepare('select authId,alias from identities where resident=?').get(record.resident);
        if (linked) {
          check(!creating,'Login already in use');
          await verifyIdentity(remote,linked,a.password);
          return serial(async()=>{
            let token;
            await commit(state,()=>{token=session(record.resident)});
            return token;
          });
        }
        secret = record?.salt || salt();
        hash = await derive(a.password, secret, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
        if (!creating) {
          check(record && record.hash.length===hash.length && timingSafeEqual(record.hash, hash), 'Check login and password');
          if(safe)return serial(async()=>{
            let token;
            available(record.resident);
            // Migrate only after proof of the old password, never by matching a name or email.
            const current=db.prepare('select authId,alias from identities where resident=?').get(record.resident);
            if(current) await verifyIdentity(remote,current,a.password);
            const identity=migrateAuth && !current ? await createIdentity(remote,a.password) : null;
            await commit(state,()=>{
              if(identity) bindIdentity(record.resident,identity);
              token=session(record.resident);
            });
            return token;
          });
          return session(record.resident);
        }
      }
      return serial(async () => {
        if (cloud && !safe) {
          const person = Object.values(state.people).find((q) => q.uid === uid);
          if (person) return session(person.id);
        } else check(!db.prepare('select 1 from logins where name=?').get(user), 'Login already in use');
        const next = structuredClone(state);
        const id = act(next, null, { ...a, op: 'register' });
        if (uid) next.people[id].uid = uid;
        const identity = migrateAuth ? await createIdentity(remote,a.password) : null;
        let token;
        await commit(next, () => {
          db.prepare('insert into logins values(?,?,?,?)').run(user, secret, hash, id);
          if(safe){
            if(identity) bindIdentity(id,identity);
            token=session(id);
          }
        });
        if(safe)return token;
        return session(id);
      });
    },
    async media(id, key) {
      const data = view(current(), id);
      check(data.homes.some((h) => h.photo === key) || data.posts.some((m) => m.photo === key), 'Private photo');
      return cloud
        ? Buffer.from(await (await remote('/storage/v1/object/authenticated/es-media/' + key)).arrayBuffer())
        : db.prepare('select body from media where id=?').get(key)?.body;
    },
    action: (id, a, validate) =>
      serial(async () => {
        available(id);
        check(preview || (a.op!=='errand' && a.op!=='city' && a.origin!=='aurora' && a.from!=='aurora' && a.to!=='aurora'),'Open Newbiee for city activities');
        const state=current();
        check(!suspended(state,id),'Account temporarily suspended.');
        check(state.people[id] && a.op !== 'register', 'Sign in to use this feature');
        // Check inside the commit queue so simultaneous retries see the first receipt.
        const key = a.requestId;
        if (a.op === 'transfer') check(key, 'Confirm the transfer in Bank');
        let signature;
        if (key !== undefined) {
          const match = typeof key === 'string' && /^r([0-9]{1,16})_[a-f0-9]{32}$/.exec(key);
          check(match && Number(match[1]) <= rev, 'Invalid request ID');
          signature = digest(JSON.stringify(Object.keys(a).sort().map(k => [k,a[k]])));
          const receipts = state.receipts?.[id] || [];
          const previous = receipts.find(r => r.key === key);
          if (previous) {
            check(previous.signature === signature, 'Request ID already used');
            return;
          }
          // Reject stale retries even after the original receipt has rolled off.
          if (receipts.length === 128) check(Number(match[1]) >= receipts.at(-1).rev, 'Refresh town before trying again');
        }
        validate?.();
        const next = structuredClone(state);
        if (a.op === 'review') {
          const target=review(next,id,a,staff);
          await save(next,()=>{if(target && !preview) db.prepare('delete from sessions where resident=?').run(target)});
          return;
        }
        act(next, id, a, Date.now(),preview);
        if(preview && a.op!=='errand' && !(a.op==='city'&&a.task==='withdraw')){
          // Newbiee rewards are earned on the task route only. Keep existing
          // balances and let earlier testers retrieve their own principal.
          for(const person of Object.values(next.people)){
            check(person.coins<=state.people[person.id].coins,'Earn coins through Tasks in Newbiee');
          }
        }
        if (signature) {
          next.receipts ??= {};
          const history = next.receipts[id] ??= [];
          history.unshift({ key, signature, rev: rev + 1 });
          history.length = Math.min(history.length, 128);
        }
        if (a.photo && ['post', 'decorate'].includes(a.op)) {
          const target = a.op === 'post' ? next.posts[0] : next.homes[a.plot];
          target.photo = await photo(a.photo);
        }
        await save(next);
      }),
    close() {
      db.close();
    },
  };
  }
  const main=realm(false);
  main.preview=realm(true);
  return main;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { store } from '../server/store.mjs';

test('sealed resident storage survives restart, logout and login without duplicating starter coins',async t=>{
  let row={rev:0,doc:null};
  const settings={RENDER:"true",SUPABASE_URL:'https://test.invalid',SUPABASE_SECRET_KEY:'test',SUPABASE_PUBLISHABLE_KEY:'test',TOWN_SEAL:randomBytes(32).toString('hex')};
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url.hostname,'test.invalid');
    if(opts.method==='PATCH'){
      assert.equal(url.searchParams.get('rev'),'eq.'+row.rev);
      row=JSON.parse(opts.body);
    }
    return Response.json([row]);
  });
  const profile={user:'test-resident',password:'only-for-tests-149',name:'Resident',gender:'female',age:'adult',look:1};
  let db=await store(':memory:',settings);
  const guest=db.guest();
  const register={...profile,op:'register'};
  const token=await db.auth(register);
  const id=db.session(token);
  assert.ok(id);
  assert.ok(row.doc.sealed);
  assert.ok(!JSON.stringify(row).includes(profile.user));
  db=await store(':memory:',settings);
  await assert.rejects(db.auth(register), /Login already in use/);
  assert.equal(db.session(guest),undefined);
  assert.equal(db.session(token),id);
  await db.logout(token);
  db=await store(':memory:',settings);
  assert.equal(db.session(token),undefined);
  const second=await db.auth({...profile,op:'login'});
  assert.equal(db.session(second),id);
  assert.equal(db.read(id).me.coins,5000);
});

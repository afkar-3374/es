import { store } from '../server/store.mjs';
if (!process.env.SUPABASE_URL) {
  console.error('No Supabase URL configured. ES Town is in local SQLite mode.');
  process.exitCode = 1;
} else {
  const db = await store(':memory:', process.env);
  console.log('ES Town cloud database reachable. Revision ' + db.rev);
  db.close();
}

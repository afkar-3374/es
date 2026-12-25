import { mkdir, readFile, writeFile, rename, readdir, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { capture, rehearse } from './town-recovery.mjs';

const dir = join(homedir(), '.config', 'sparkzz-zity', 'backups', 'scheduled');
await mkdir(dir, { recursive: true, mode: 0o700 });
const archive = await capture(process.env);
const file = join(dir, 'auto-' + Date.now() + '-' + archive.rev + '.sealed');
await writeFile(file + '.partial', JSON.stringify(archive), { flag: 'wx', mode: 0o600 });
const result = await rehearse(JSON.parse(await readFile(file + '.partial', 'utf8')), process.env);
await rename(file + '.partial', file);
console.log('Verified encrypted town backup, revision', result.revision);
// Rotate only this job's successful snapshots. Leave manual archives untouched.
const verified = (await readdir(dir)).filter((n) => /^auto-\d{13}-\d+\.sealed$/.test(n)).sort();
for (const old of verified.slice(0, -14)) await unlink(join(dir, old));

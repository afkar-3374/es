# Sparkzz Zity migration and recovery

## Release boundary

Phase 6.1 rehearses the change. Keep the current writer and logins running until cutover. The existing electrosparkzz project is shared. Do not run the initial SQLite import, create a replacement project or reset project-wide Auth settings. Keep one writer for the sealed es_state row. The backend requires the server secret, publishable key, project URL and matching TOWN_SEAL. Keep them outside Git and client builds.

Run the following from web/world on the operator machine. The private settings file here is render.env. Keep an independent protected copy of the seal and a separate off-machine encrypted backup before cutover. Losing the seal makes the archive unusable. Never share the archive, settings or raw user data in support logs.

## Preflight and capture

```sh
settings="$HOME/.config/sparkzz-zity/render.env"
supabase db query --linked --project-ref pngomwqbawoaeuyotwse -f tools/rehearse-postgres.sql
node --env-file="$settings" tools/town-recovery.mjs
```

The SQL script checks PostgreSQL grants, row security and bucket configuration, copies the row into a temporary table, compares it and rolls back. Check storage object policies for unintended access whenever shared project policies change. Only the backend should access es-media.

The Node command downloads the sealed row and all flat JPEG objects in the private bucket. It fails if the revision changes during download. Each archive uses a new owner-only file in ~/.config/sparkzz-zity/backups. The recovery tool runs a save and restart in memory with isolated network handling. It compares accounts, balances, ledgers, inventories, garages, homes, membership, stalls and posts and reads referenced photos as their owner. To repeat the offline rehearsal, supply the exact archive path as a final argument. The archive includes session and invitation records, so treat it as sensitive even when sealed. It does not back up other apps or the managed Auth service.

## Sign-in rehearsal and cutover

```sh
node --env-file="$settings" tools/rehearse-auth.mjs --disposable --chrome
```

This optional check creates a disposable identity in hosted Auth and removes it in a finally block. Game data stays in memory. Verify cleanup after an interrupted run. Never remove a real resident or another app's user.

During an authorized cutover, stop writes and take a fresh archive, record the old service version and revision and test the archive. Keep using the same Supabase project. Enable TOWN_AUTH=supabase on the new backend only. Start one writer. Sign in and verify account, balance and home ownership before opening traffic. Confirm the current secret key is in use and coordinate rotation of the previously flagged legacy service key across the shared project's consumers.

Players retain their username. Each existing account switches after successful password verification. New accounts use hosted Auth immediately. The alias is random and internal. No email is sent and email recovery is unavailable. The sealed row retains the Auth UUID and alias and discards the local password hash on migration. Never infer account ownership from a matching email. No player receives the shared project's Auth tokens. Hosted identities depend on the original project. Arrange an independent Auth recovery plan before moving projects.

## Rollback

1. Stop traffic and the writer. Record the revision and make a fresh archive of the failing state. Never restore a stale row over a running writer.
2. For migration problems, first disable TOWN_AUTH on this compatible backend. Existing linked identities continue to use Supabase. This pauses new conversions without reversing player activity. Older binaries that drop the identity fields must stay offline after the first conversion.
3. For data damage, rehearse both archives offline. Compare per-resident changes after the recovery point and preserve later legitimate purchases, claims, receipts and newly linked identities. Reconcile any orphaned Auth users left by failed commits before retrying. Do not automatically delete a user after an ambiguous network failure.
4. Restore only during an approved maintenance window. Stage missing private media under their original names. Verify bytes before any replacement. With the matching seal, open the selected archive and its embedded row at the saved revision, remove stale sessions and invitation links, then seal the reconciled payload at the current revision plus one. Change row 1 only with a revision match and require exactly one updated row. Never assign a different revision to old ciphertext. The rehearsal tools intentionally provide no production overwrite command.
5. Start one compatible writer. Verify a fresh capture and isolated restart, inventory and balance totals, owned homes, sign-in, logout and private media. Reopen traffic only after reconciliation. If verification fails, keep writes paused and retain both snapshots for recovery.

Scheduled backups, capacity tests and public deployment are separate release steps.

# Custom routines V1 release

## Before any merge

- Review the final tip against current main, including the public page. Check the final diff and run lint, typecheck, test:unit, test:db, verify:legacy and Chromium with retries disabled, sequentially. Check both required GitHub jobs and the preview.
- Keep auto-merge off and retain all stack branches. Every merge to main deploys independently. Pick a window where you can finish the stack and monitor it.
- Confirm the latest [encrypted backup](backups.md) succeeded and the artifact and decryption password are available. Record the current working production deployment and main SHA.

## Supabase SQL Editor (owner, once)

Use the production project only at release time. Check the project reference. Run this read-only preflight. Every result must be true. Also confirm migrations 0001–0008 were applied in order.

```sql
select
  exists (select 1 from information_schema.columns
          where table_schema='public' and table_name='client_errors'
          and column_name='occurrences') as has_0008,
  to_regprocedure('public.sync_push(jsonb)') is not null as has_push,
  to_regprocedure('public.sync_pull(timestamptz)') is not null as has_pull,
  to_regclass('public.routine_days') is null as not_yet_installed;
```

Run the **entire** [0009_routine_days.sql](../supabase/migrations/0009_routine_days.sql) from the reviewed release tip once, with `begin;` on a new line before it and `commit;` on a new line after it. Select the full batch. It creates the table, index, trigger, RLS policy and grants, and replaces both sync RPCs. No backfill or extra grants. Stop on any error. Do not rerun a partially applied or already installed migration.

Run this read-only verification. Expect **two rows**, one per RPC, with every boolean true. Stop before merging if any check fails.

```sql
select p.oid::regprocedure as rpc,
  not p.prosecdef and position('routine_days' in p.prosrc) > 0 as updated_invoker,
  has_function_privilege('authenticated',p.oid,'execute')
    and not has_function_privilege('anon',p.oid,'execute') as rpc_access,
  c.relrowsecurity as rls,
  exists (select 1 from pg_policies where schemaname='public' and tablename='routine_days'
          and policyname='routine_days: own rows' and cmd='ALL'
          and 'authenticated'=any(roles) and qual like '%auth.uid%' and with_check like '%auth.uid%') as own_rows,
  to_regclass('public.routine_days_user_updated_idx') is not null as has_index,
  exists (select 1 from pg_trigger where tgrelid=c.oid
          and tgname='routine_days_updated_at' and tgenabled='O') as has_trigger,
  not has_table_privilege('anon',c.oid,'select,insert,update,delete')
    and has_table_privilege('authenticated',c.oid,'select')
    and has_table_privilege('authenticated',c.oid,'insert')
    and has_table_privilege('authenticated',c.oid,'update')
    and has_table_privilege('authenticated',c.oid,'delete') as table_access
from pg_proc p cross join pg_class c
where c.oid='public.routine_days'::regclass
  and p.oid in ('public.sync_push(jsonb)'::regprocedure,'public.sync_pull(timestamptz)'::regprocedure);
```

## Merge and deploy

1. Use **merge commits** to preserve ancestry. Start with #16 (library) targeting main. Update it from main if necessary, inspect the diff, resolve conflicts and wait for fresh green checks. Mark ready and merge after approval.
2. After its parent lands, retarget each next PR to main, checking the base even if GitHub changed it automatically. Repeat the same review, update and checks for **#18 → #19 → #20 → #21 → #22 → PR 8**. Never merge a child into an unmerged parent. Do not squash, rebase or delete a parent branch mid-stack. #15 is already merged. **0009 must be verified before #20 lands.**
3. Check each production deployment before continuing. On the final deployment use a dedicated test account on two devices. Save a changed day, confirm it syncs, tick a set, swap, undo and reload. Verify both histories, totals, Week volume, reset and backup export. Check a guest still sees the protocol and locked editor. Look for sync failures or new client errors.
4. On regression stop the stack. Restore the last known good application deployment if necessary and reconcile main through a reviewed fix or revert. Leave 0009 and saved routine rows intact. Older clients omit routine days and can still use sync.

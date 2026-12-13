-- =====================================================================
-- ÉCORCHÉ: the lifter's own routine syncs, one edited day at a time (2026-12-13)
--
-- docs/custom-routines.md. A lifter can change a training day (swap, add,
-- remove or reorder exercises, change sets, reps and RIR). Each edited day
-- is one row here; a day with no row follows the protocol. Each day is
-- last-write-wins on its own, so editing Push A on a phone and Pull B on a
-- laptop both survive.
--
--   • routine_days: one row per edited day. plan null = the day was reset
--     to the protocol (kept, like other deletions, so other devices learn of
--     it). The plan holds exercise IDs and numbers only, no free text. The
--     app checks every plan again when it arrives.
--   • sync_push also takes 'routine_days'; times capped at the server's
--     clock, as in 0007. A push without it (an older app) changes nothing.
--   • sync_pull also returns 'routine_days'. The app sends edited days only
--     to a database whose pull returns it, so nothing is lost if the app
--     ships first.
--   • Both functions' permissions are restated.
--
-- Run once in Supabase BEFORE the sync PR merges:
-- Dashboard → SQL Editor → paste → Run.
-- =====================================================================

-- ---------- routine_days ----------
create table public.routine_days (
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_id            public.day_id not null,
  -- (coalesce: with no slots at all the test is null, and a check that comes out null lets the row in.)
  plan              jsonb check (plan is null
                      or (jsonb_typeof(plan) = 'object' and coalesce(jsonb_typeof(plan -> 'slots'), '') = 'array'
                          and pg_column_size(plan) <= 16384)),
  client_updated_at timestamptz not null,
  updated_at        timestamptz not null default now(),
  primary key (user_id, day_id)
);
create index routine_days_user_updated_idx on public.routine_days (user_id, updated_at);
create trigger routine_days_updated_at before update on public.routine_days
  for each row execute function public.set_updated_at();

alter table public.routine_days enable row level security;
create policy "routine_days: own rows" on public.routine_days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.routine_days from anon;
grant select, insert, update, delete on public.routine_days to authenticated;

-- ---------- sync_push: as in 0007, plus routine_days ----------
create or replace function public.sync_push(p jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  -- The server's clock for this push: no change can claim to be newer.
  server_now timestamptz := now();
  settings_ts timestamptz;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  insert into public.set_checks as t (user_id, exercise_key, set_idx, checked, client_updated_at)
  select uid, r.exercise_key, r.set_idx, r.checked,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'checks', '[]')) as r(exercise_key text, set_idx smallint, checked boolean, ts timestamptz)
  on conflict (user_id, exercise_key, set_idx) do update
    set checked = excluded.checked, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  insert into public.set_logs as t (user_id, exercise_key, log_date, set_idx, weight, reps, rir, is_pr, client_updated_at)
  select uid, r.exercise_key, r.log_date, r.set_idx, r.weight, r.reps, r.rir, coalesce(r.is_pr, false),
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'logs', '[]'))
    as r(exercise_key text, log_date date, set_idx smallint, weight numeric, reps smallint, rir smallint, is_pr boolean, ts timestamptz)
  on conflict (user_id, exercise_key, log_date, set_idx) do update
    set weight = excluded.weight, reps = excluded.reps, rir = excluded.rir,
        is_pr = excluded.is_pr, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  insert into public.exercise_notes as t (user_id, exercise_key, note_date, body, client_updated_at)
  select uid, r.exercise_key, r.note_date, r.body,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'notes', '[]')) as r(exercise_key text, note_date date, body text, ts timestamptz)
  on conflict (user_id, exercise_key, note_date) do update
    set body = excluded.body, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  insert into public.daily_set_counts as t (user_id, day, sets, client_updated_at)
  select uid, r.day, r.sets,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'days', '[]')) as r(day date, sets integer, ts timestamptz)
  on conflict (user_id, day) do update
    set sets = excluded.sets, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  insert into public.active_sessions as t (user_id, day_id, started_at, client_updated_at)
  select uid, r.day_id, r.started_at,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'timers', '[]')) as r(day_id text, started_at timestamptz, ts timestamptz)
  on conflict (user_id, day_id) do update
    set started_at = excluded.started_at, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  -- jsonb_to_recordset turns a missing field and a JSON null into SQL null.
  -- Only an explicit null resets a day. Older apps omit the whole list.
  if exists (select 1 from jsonb_array_elements(p -> 'routine_days') as days(item)
             where not (item ? 'plan')) then
    raise exception 'routine day needs a plan or explicit null' using errcode = '22023';
  end if;

  insert into public.routine_days as t (user_id, day_id, plan, client_updated_at)
  select uid, r.day_id, r.plan,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(coalesce(p -> 'routine_days', '[]')) as r(day_id text, plan jsonb, ts timestamptz)
  on conflict (user_id, day_id) do update
    set plan = excluded.plan, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  if p ? 'settings' and jsonb_typeof(p -> 'settings') = 'object' then
    settings_ts := (p -> 'settings' ->> 'ts')::timestamptz;
    if settings_ts > server_now then
      settings_ts := server_now;
    end if;
    update public.user_settings s
       set auto_rest           = coalesce((p -> 'settings' ->> 'auto_rest')::boolean, s.auto_rest),
           voice_announcements = coalesce((p -> 'settings' ->> 'voice_announcements')::boolean, s.voice_announcements),
           high_contrast       = coalesce((p -> 'settings' ->> 'high_contrast')::boolean, s.high_contrast),
           mesocycle_week      = coalesce((p -> 'settings' ->> 'mesocycle_week')::smallint, s.mesocycle_week),
           weight_unit         = coalesce(p -> 'settings' ->> 'weight_unit', s.weight_unit),
           client_updated_at   = settings_ts
     where s.user_id = uid
       and s.client_updated_at <= settings_ts;
  end if;
end;
$$;

-- ---------- sync_pull: as in 0005, plus routine_days ----------
create or replace function public.sync_pull(since timestamptz default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'server_time', now(),
    'checks', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_key', exercise_key, 'set_idx', set_idx,
                                          'checked', checked, 'ts', client_updated_at))
      from public.set_checks
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    'logs', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_key', exercise_key, 'log_date', log_date, 'set_idx', set_idx,
                                          'weight', weight, 'reps', reps, 'rir', rir, 'is_pr', is_pr,
                                          'ts', client_updated_at))
      from public.set_logs
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_key', exercise_key, 'note_date', note_date,
                                          'body', body, 'ts', client_updated_at))
      from public.exercise_notes
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'sets', sets, 'ts', client_updated_at))
      from public.daily_set_counts
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    'timers', coalesce((
      select jsonb_agg(jsonb_build_object('day_id', day_id, 'started_at', started_at, 'ts', client_updated_at))
      from public.active_sessions
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    -- New in 0009. Always a list (empty when nothing changed): that's how the app knows this database has it.
    'routine_days', coalesce((
      select jsonb_agg(jsonb_build_object('day_id', day_id, 'plan', plan, 'ts', client_updated_at))
      from public.routine_days
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    'settings', (
      select jsonb_build_object('auto_rest', auto_rest, 'voice_announcements', voice_announcements,
                                'high_contrast', high_contrast, 'mesocycle_week', mesocycle_week,
                                'weight_unit', weight_unit, 'ts', client_updated_at)
      from public.user_settings
      where user_id = (select auth.uid()) and (since is null or updated_at > since))
  );
$$;

-- Replacing a function keeps its permissions; restated here so this file stands on its own.
revoke execute on function public.sync_push(jsonb), public.sync_pull(timestamptz) from public, anon;
grant execute on function public.sync_push(jsonb), public.sync_pull(timestamptz) to authenticated;

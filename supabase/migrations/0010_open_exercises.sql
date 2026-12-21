-- =====================================================================
-- ÉCORCHÉ: open exercise IDs and the lifter's own exercises (2026-12-22)
--
-- docs/custom-routines.md, "Phase 2". Logs and notes are filed by exercise
-- ID. Until now that was one of the protocol's 46 keys; from here it can
-- also be an exercise from the bigger library or one the lifter made.
--
--   • public.exercise_id: what set_logs and exercise_notes are filed under.
--     The protocol's keys (push-a1 … legs-b7) as before, library slugs
--     (lower-case words and digits joined by hyphens, the first word at
--     least two characters: incline-barbell-press) and a lifter's own
--     exercises (u- and 8 lower-case letters or digits: u-7k2m9x4q), at
--     most 64 characters. Every value the old rule accepted still passes.
--     set_checks keeps public.exercise_key: ticks are filed by slot, and
--     slots keep the protocol's shape (push-a1 … push-a99).
--   • custom_exercises: one row per exercise a lifter made. def holds its
--     name, the Week muscles it trains, its equipment, optional cues and
--     whether it's archived. The app checks every definition again when it
--     arrives. def null = removed (kept, like other deletions, so other
--     devices learn of it; the app itself only archives). The name and cues
--     are free text, so the privacy page lists them.
--   • sync_push also takes 'custom_exercises'; times capped at the server's
--     clock, as in 0007. A push without it (an older app) changes nothing.
--     'routine_days' and 'custom_exercises' must each be a list or left
--     out: a JSON null counts as left out, and any other value, or an item
--     that isn't an object, is refused with a clear error (22023) instead
--     of one from deep inside Postgres.
--   • sync_pull also returns 'custom_exercises'. The app sends records with
--     the new IDs (own exercises, and logs and notes under library slugs or
--     own exercises) only to a database whose pull returns it, so nothing is
--     lost if the app ships first.
--   • Both functions' permissions are restated.
--
-- Run once in Supabase BEFORE the release that writes such IDs:
-- Dashboard → SQL Editor → paste → Run.
-- =====================================================================

-- ---------- open exercise IDs ----------
create domain public.exercise_id as text
  check (char_length(value) <= 64
         and (value ~ '^[a-z][a-z0-9]+(-[a-z0-9]+)+$' or value ~ '^u-[a-z0-9]{8}$'));

-- Every stored key already passes (the old rule's keys are slugs too), so
-- these only re-check existing rows and rebuild the unique indexes.
alter table public.set_logs alter column exercise_key type public.exercise_id;
alter table public.exercise_notes alter column exercise_key type public.exercise_id;

-- ---------- custom_exercises ----------
create table public.custom_exercises (
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id       text not null check (exercise_id ~ '^u-[a-z0-9]{8}$'),
  -- (coalesce: a missing field makes the test null, and a check that comes
  -- out null lets the row in. No function here can fail on a wrong type.)
  def               jsonb check (def is null
                      or (jsonb_typeof(def) = 'object'
                          and coalesce(jsonb_typeof(def -> 'name'), '') = 'string'
                          and coalesce(char_length(btrim(def ->> 'name')) between 1 and 60, false)
                          and coalesce(jsonb_typeof(def -> 'muscles'), '') = 'array'
                          and pg_column_size(def) <= 4096)),
  client_updated_at timestamptz not null,
  updated_at        timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
create index custom_exercises_user_updated_idx on public.custom_exercises (user_id, updated_at);
create trigger custom_exercises_updated_at before update on public.custom_exercises
  for each row execute function public.set_updated_at();

alter table public.custom_exercises enable row level security;
create policy "custom_exercises: own rows" on public.custom_exercises for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.custom_exercises from anon;
grant select, insert, update, delete on public.custom_exercises to authenticated;

-- ---------- sync_push: as in 0009, plus custom_exercises ----------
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
  routine_list jsonb;
  own_list jsonb;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- A list, or left out (an older app). JSON null counts as left out (jsonb_typeof of a
  -- missing key is SQL null, so that passes too); anything else is refused here.
  if jsonb_typeof(p -> 'routine_days') not in ('array', 'null') then
    raise exception 'routine_days must be a list' using errcode = '22023';
  end if;
  if jsonb_typeof(p -> 'custom_exercises') not in ('array', 'null') then
    raise exception 'custom_exercises must be a list' using errcode = '22023';
  end if;
  routine_list := case when jsonb_typeof(p -> 'routine_days') = 'array' then p -> 'routine_days' else '[]'::jsonb end;
  own_list := case when jsonb_typeof(p -> 'custom_exercises') = 'array' then p -> 'custom_exercises' else '[]'::jsonb end;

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
  if exists (select 1 from jsonb_array_elements(routine_list) as days(item)
             where jsonb_typeof(item) <> 'object' or not (item ? 'plan')) then
    raise exception 'routine day needs a plan or explicit null' using errcode = '22023';
  end if;

  insert into public.routine_days as t (user_id, day_id, plan, client_updated_at)
  select uid, r.day_id, r.plan,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(routine_list) as r(day_id text, plan jsonb, ts timestamptz)
  on conflict (user_id, day_id) do update
    set plan = excluded.plan, client_updated_at = excluded.client_updated_at
    where t.client_updated_at <= excluded.client_updated_at;

  -- The same for the lifter's own exercises: only an explicit null removes one.
  if exists (select 1 from jsonb_array_elements(own_list) as items(item)
             where jsonb_typeof(item) <> 'object' or not (item ? 'def')) then
    raise exception 'custom exercise needs a def or explicit null' using errcode = '22023';
  end if;

  insert into public.custom_exercises as t (user_id, exercise_id, def, client_updated_at)
  select uid, r.exercise_id, r.def,
         case when r.ts > server_now then server_now else r.ts end
  from jsonb_to_recordset(own_list) as r(exercise_id text, def jsonb, ts timestamptz)
  on conflict (user_id, exercise_id) do update
    set def = excluded.def, client_updated_at = excluded.client_updated_at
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

-- ---------- sync_pull: as in 0009, plus custom_exercises ----------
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
    'routine_days', coalesce((
      select jsonb_agg(jsonb_build_object('day_id', day_id, 'plan', plan, 'ts', client_updated_at))
      from public.routine_days
      where user_id = (select auth.uid()) and (since is null or updated_at > since)), '[]'::jsonb),
    -- New in 0010. Always a list (empty when nothing changed): that's how the app knows this database has it.
    'custom_exercises', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_id', exercise_id, 'def', def, 'ts', client_updated_at))
      from public.custom_exercises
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

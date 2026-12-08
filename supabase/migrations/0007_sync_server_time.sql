-- =====================================================================
-- ÉCORCHÉ: the server's clock caps sync timestamps (2026-12-09)
--
-- Sync is last-write-wins on client_updated_at: the time the DEVICE says
-- it made the change. A phone whose clock runs ahead (set by hand, wrong
-- time zone, a dead clock battery) stamps its edits in the future, and they
-- then beat every real edit from the lifter's other devices until that
-- future date arrives, silently.
--
--   • sync_push now stores the earlier of the device's time and the
--     server's for every row and for settings. A device with the right time
--     is never affected (it pushes after it edits, so its times are already
--     past), and older times stay as they are: an edit made offline
--     yesterday is still yesterday's edit. A change with no time at all is
--     still refused.
--   • Rows already stamped in the future (pushed before this migration) are
--     brought back to now, once, so they stop winning too.
--   • sync_pull is unchanged; sync_push's permissions are restated.
--
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run.
-- =====================================================================

-- ---------- rows already stamped in the future ----------
update public.set_checks       set client_updated_at = now() where client_updated_at > now();
update public.set_logs         set client_updated_at = now() where client_updated_at > now();
update public.exercise_notes   set client_updated_at = now() where client_updated_at > now();
update public.daily_set_counts set client_updated_at = now() where client_updated_at > now();
update public.active_sessions  set client_updated_at = now() where client_updated_at > now();
update public.user_settings    set client_updated_at = now() where client_updated_at > now();

-- ---------- sync_push: as in 0005, no time later than the server's ----------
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

-- Replacing a function keeps its permissions; restated here so this file stands on its own.
revoke execute on function public.sync_push(jsonb) from public, anon;
grant execute on function public.sync_push(jsonb) to authenticated;

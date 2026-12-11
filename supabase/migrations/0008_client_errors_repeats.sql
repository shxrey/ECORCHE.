-- =====================================================================
-- ÉCORCHÉ: a repeated error report is counted, not stored again (2026-12-11)
--
-- 0006 keeps at most 300 error reports an hour, across everyone. One phone
-- stuck in a crash loop (the same error on every page load, up to 5 a load)
-- could use all 300 in minutes, and every other lifter's reports that hour
-- were dropped.
--
--   • A report of an error that's already stored (the same kind, message,
--     place in our code, page and app version) now adds one to that
--     report's count (occurrences) and moves its last_seen_at, instead of
--     adding a row. The first report's browser and stack are the ones kept.
--   • The 300-an-hour limit counts new, different errors only. Repeats never
--     use it up, and they can't fill the database: they add no rows.
--   • Reports already stored that are the same error are merged now, once,
--     into the earliest, with their total count and latest time.
--
-- Unchanged (and the privacy page says so): a report holds no account id,
-- email or IP address, only the page's path; the table has no API access at
-- all, and only report_client_error() writes to it; every field is cut to
-- length; and a report is deleted 30 days after the error was first
-- reported, so a repeat never keeps it longer. report_client_error's
-- arguments are unchanged, so the site needs no update for this.
--
-- Run once in Supabase, after 0006 and 0007: Dashboard → SQL Editor →
-- paste → Run.
-- =====================================================================

-- ---------- which reports are "the same error" ----------
-- Everything but the browser and the stack, which differ between phones
-- hitting the same bug. md5 keeps the index small (messages run to 500
-- characters). Called on fields already cut to length.
create or replace function public.client_error_fingerprint(
  p_kind text, p_message text, p_source text, p_page text, p_app_version text
)
returns text
language sql
immutable
set search_path = ''
as $$
  select md5(coalesce(p_kind, '') || E'\x1f' || coalesce(p_message, '') || E'\x1f' || coalesce(p_source, '')
             || E'\x1f' || coalesce(p_page, '') || E'\x1f' || coalesce(p_app_version, ''));
$$;

revoke execute on function public.client_error_fingerprint(text, text, text, text, text) from public, anon, authenticated;

alter table public.client_errors
  add column occurrences integer not null default 1 check (occurrences >= 1),
  add column last_seen_at timestamptz,
  add column fingerprint text generated always as (
    public.client_error_fingerprint(kind, message, source, page, app_version)
  ) stored;

update public.client_errors set last_seen_at = created_at;
alter table public.client_errors
  alter column last_seen_at set default now(),
  alter column last_seen_at set not null;

-- ---------- merge the reports already stored ----------
with same as (
  select fingerprint, min(id) as keep, sum(occurrences) as total, max(last_seen_at) as latest
  from public.client_errors
  group by fingerprint
  having count(*) > 1
), merged as (
  update public.client_errors e
     set occurrences = least(s.total, 2147483647), last_seen_at = s.latest
    from same s
   where e.id = s.keep
)
delete from public.client_errors e
 using same s
 where e.fingerprint = s.fingerprint and e.id <> s.keep;

create unique index client_errors_fingerprint on public.client_errors (fingerprint);

-- ---------- report_client_error: count repeats ----------
create or replace function public.report_client_error(
  p_kind text,
  p_message text,
  p_source text default null,
  p_stack text default null,
  p_page text default null,
  p_user_agent text default null,
  p_app_version text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := case when p_kind = 'rejection' then 'rejection' else 'error' end;
  v_message text := left(coalesce(nullif(btrim(p_message), ''), '(no message)'), 500);
  v_source text := left(p_source, 300);
  v_page text := left(p_page, 200);
  v_version text := left(p_app_version, 64);
begin
  -- Old reports go as new ones come in: 30 days after the error was first reported.
  delete from public.client_errors where created_at < now() - interval '30 days';

  -- The same error again: one more on its count (capped, so it can't overflow).
  update public.client_errors
     set occurrences = least(occurrences, 2147483646) + 1, last_seen_at = now()
   where fingerprint = public.client_error_fingerprint(v_kind, v_message, v_source, v_page, v_version);
  if found then
    return;
  end if;

  -- A flood of different errors is dropped, not stored.
  if (select count(*) from public.client_errors where created_at > now() - interval '1 hour') >= 300 then
    return;
  end if;

  insert into public.client_errors (kind, message, source, stack, page, user_agent, app_version)
  values (v_kind, v_message, v_source, left(p_stack, 2000), v_page, left(p_user_agent, 300), v_version)
  -- Two phones sending a new error at the same moment: the second one counts.
  on conflict (fingerprint) do update
    set occurrences = least(public.client_errors.occurrences, 2147483646) + 1, last_seen_at = now();
end;
$$;

revoke execute on function public.report_client_error(text, text, text, text, text, text, text) from public;
grant execute on function public.report_client_error(text, text, text, text, text, text, text) to anon, authenticated;

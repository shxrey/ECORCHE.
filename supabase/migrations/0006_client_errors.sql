-- =====================================================================
-- ÉCORCHÉ: error reports from phones (2026-11-30, redesign step 3)
--
-- When a page hits an error, the browser sends a short report
-- (src/components/shell/ErrorReporter.tsx), so bugs on lifters' phones can
-- be found and fixed. Read them in the Dashboard: Table Editor →
-- client_errors.
--
-- Privacy (and the privacy page says so): a report holds the error message
-- and where in the site's code it happened, the page's path (no query
-- string), the browser, and the app version. No account id, no email, no
-- IP address. Reports are deleted after 30 days.
--
-- Safety: anyone can send one (visitors who aren't signed in too), so
--   • the table has no API access at all: no reading, writing or deleting
--     through the site; only report_client_error() adds rows;
--   • every field is cut to a fixed length;
--   • at most 300 reports an hour are kept, across everyone, so a flood
--     can't fill the database;
--   • the function runs with the owner's rights (security definer) and a
--     fixed, empty search_path, like delete_my_account().
--
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run.
-- =====================================================================

create table public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('error', 'rejection')),
  message text not null check (char_length(message) <= 500),
  source text check (char_length(source) <= 300),
  stack text check (char_length(stack) <= 2000),
  page text check (char_length(page) <= 200),
  user_agent text check (char_length(user_agent) <= 300),
  app_version text check (char_length(app_version) <= 64)
);

create index client_errors_created_at on public.client_errors (created_at);

-- Row-level security on, and no policies: nobody gets at the rows through the API.
alter table public.client_errors enable row level security;
revoke all on table public.client_errors from public, anon, authenticated;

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
begin
  -- A flood is dropped, not stored.
  if (select count(*) from public.client_errors where created_at > now() - interval '1 hour') >= 300 then
    return;
  end if;
  -- Old reports go as new ones come in.
  delete from public.client_errors where created_at < now() - interval '30 days';
  insert into public.client_errors (kind, message, source, stack, page, user_agent, app_version)
  values (
    case when p_kind = 'rejection' then 'rejection' else 'error' end,
    left(coalesce(nullif(btrim(p_message), ''), '(no message)'), 500),
    left(p_source, 300),
    left(p_stack, 2000),
    left(p_page, 200),
    left(p_user_agent, 300),
    left(p_app_version, 64)
  );
end;
$$;

revoke execute on function public.report_client_error(text, text, text, text, text, text, text) from public;
grant execute on function public.report_client_error(text, text, text, text, text, text, text) to anon, authenticated;

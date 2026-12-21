// Security + sync test for the database. Applies every migration in
// supabase/migrations to an in-memory Postgres (PGlite) with a minimal stand-in
// for Supabase's auth schema, exactly the way production gets them (0001 with
// data already in it, then 0002 onwards), and proves:
//   • constraints and row-level security isolate every lifter
//   • sync_push / sync_pull are last-write-wins and can't be abused
//   • no device can stamp a change later than the server's clock (0007)
//   • error reports stay private and capped, and repeats are counted, not stored (0006, 0008)
//   • edited routine days sync one day at a time, privately and last-write-wins (0009)
//   • logs and notes take library slugs and own exercise IDs, and own exercises sync privately (0010)
//   npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const db = new PGlite();
const migration = name => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);
// No extra grants here: like a Supabase project with "Grant API access to new
// tables automatically" turned off, every permission must come from the migrations.
await db.exec(migration('0001_init.sql'));

let failures = 0;
const check = (ok, msg) => { console.log((ok ? '✓ ' : '✗ ') + msg); if (!ok) failures++; };
async function as(uid, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}
async function fails(uid, sql, params) { try { await as(uid, sql, params); return false; } catch { return true; } }
const push = (uid, payload) => as(uid, `select public.sync_push($1::jsonb)`, [JSON.stringify(payload)]);
const pull = async (uid, since = null) => (await as(uid, `select public.sync_pull($1::timestamptz) as r`, [since])).rows[0].r;

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
const C = '33333333-3333-3333-3333-333333333333'; // the lifter with a fast phone clock (0007)
await db.exec(`insert into auth.users values ('${A}','a@x'), ('${B}','b@x'), ('${C}','c@x');`);
// A row that already exists in production before 0002 runs.
await db.exec(`insert into public.set_logs (user_id, exercise_key, log_date, set_idx, completed, weight)
               values ('${B}','legs-a1','2026-11-01',1,true,100)`);
await db.exec(migration('0002_sync.sql'));
await db.exec(migration('0003_delete_account.sql'));
await db.exec(migration('0004_weight_unit.sql'));
await db.exec(migration('0005_session_timers.sql'));
await db.exec(migration('0006_client_errors.sql'));
// Reports already stored in production before 0008: one error three times (a crash loop), and the same message on another page.
await db.exec(`insert into public.client_errors (kind, message, source, page, user_agent, app_version, created_at) values
  ('error', 'TypeError: before 0008', '/a.js:1:1', '/train', 'first phone', 'v1', now() - interval '3 hours'),
  ('error', 'TypeError: before 0008', '/a.js:1:1', '/train', 'second phone', 'v1', now() - interval '2 hours'),
  ('error', 'TypeError: before 0008', '/a.js:1:1', '/train', 'third phone', 'v1', now() - interval '1 hour'),
  ('error', 'TypeError: before 0008', '/a.js:1:1', '/week', 'first phone', 'v1', now() - interval '1 hour')`);
// Before 0007, a phone whose clock ran a year ahead could already stamp rows in the future (in every table).
const YEAR_AHEAD = new Date(Date.now() + 365 * 86_400_000).toISOString();
const fastPhonePush = ts => ({
  checks: [{ exercise_key: 'pull-b2', set_idx: 1, checked: true, ts }],
  logs: [{ exercise_key: 'pull-b2', log_date: '2026-12-09', set_idx: 1, weight: 40, reps: 10, rir: 2, ts }],
  notes: [{ exercise_key: 'pull-b2', note_date: '2026-12-09', body: 'from the fast phone', ts }],
  days: [{ day: '2026-12-09', sets: 1, ts }],
  timers: [{ day_id: 'pullB', started_at: new Date().toISOString(), ts }],
  settings: { mesocycle_week: 5, ts },
});
await push(C, fastPhonePush(YEAR_AHEAD));
await db.exec(migration('0007_sync_server_time.sql'));
await db.exec(migration('0008_client_errors_repeats.sql'));
// What the app relies on before 0009 has run: its pull has no routine_days, so edited days stay in the outbox.
check(!('routine_days' in await pull(C)), 'before 0009, sync_pull has no routine_days (so the app keeps edited days on the device)');
await db.exec(migration('0009_routine_days.sql'));
// What the app relies on before 0010 has run: its pull has no custom_exercises, so own exercises
// and logs under the new IDs stay in the outbox (the database would refuse those logs anyway).
check(!('custom_exercises' in await pull(C)), 'before 0010, sync_pull has no custom_exercises (so the app keeps records with the new IDs on the device)');
check(await fails(C, `select public.sync_push($1::jsonb)`, [JSON.stringify({
  logs: [{ exercise_key: 'incline-barbell-press', log_date: '2026-12-20', set_idx: 1, weight: 60, reps: 8, rir: 1, ts: '2026-12-20T10:00:00Z' }],
})]), 'before 0010, a log under a library slug is refused');
await db.exec(migration('0010_open_exercises.sql'));
console.log('✓ migrations applied (0002 on top of existing data, then 0003 to 0010)');

const counts = await db.query(`select (select count(*) from public.profiles) p, (select count(*) from public.user_settings) s`);
console.log('✓ signup trigger created rows:', counts.rows[0]);

// ---------- row-level security ----------
await as(A, `insert into public.set_logs (exercise_key, log_date, set_idx, weight, reps, rir) values ('push-a1','2026-11-21',1,60,10,1)`);
await as(A, `insert into public.set_logs (exercise_key, log_date, set_idx, weight, reps, rir) values ('push-a1','2026-11-21',1,62.5,9,0)
             on conflict (user_id, exercise_key, log_date, set_idx) do update set weight = excluded.weight, reps = excluded.reps, rir = excluded.rir`);
const a = await as(A, `select weight, reps, user_id from public.set_logs`);
check(a.rows.length === 1 && Number(a.rows[0].weight) === 62.5 && a.rows[0].user_id === A, 'upsert is idempotent and user_id defaults to the signed-in user');

check((await as(B, `select * from public.set_logs where user_id = '${A}'`)).rows.length === 0, "user B cannot see user A's sets");
await as(B, `update public.set_logs set weight = 1`);
check(Number((await as(A, `select weight from public.set_logs`)).rows[0].weight) === 62.5, "user B cannot edit user A's sets");
await as(B, `delete from public.set_logs`);
check((await as(A, `select * from public.set_logs`)).rows.length === 1, "user B cannot delete user A's sets");
check(await fails(B, `insert into public.set_logs (user_id, exercise_key, log_date, set_idx) values ('${A}','push-a1','2026-11-22',1)`), 'user B cannot insert rows as user A');
check(await fails(null, `select * from public.set_logs`), 'anonymous visitors cannot read set_logs');
check(await fails(null, `select * from public.set_checks`), 'anonymous visitors cannot read set_checks');
check((await as(B, `select * from public.profiles`)).rows.length === 1, 'each user sees only their own profile');

// ---------- constraints ----------
check(await fails(A, `insert into public.set_logs (exercise_key, log_date, set_idx) values ('squat','2026-11-21',1)`), 'rejects an invalid exercise key');
check(await fails(A, `insert into public.set_logs (exercise_key, log_date, set_idx, rir) values ('push-a1','2026-11-21',2, 21)`), 'rejects RIR above 20');
check(!(await fails(A, `insert into public.set_logs (exercise_key, log_date, set_idx, weight, rir) values ('legs-a2','2026-11-21',1, 1500, 15)`)), 'accepts the app\'s full ranges (1500 kg, RIR 15)');
check(await fails(A, `insert into public.active_sessions (day_id, started_at) values ('armsA', now())`), 'rejects an unknown day id');
check(await fails(A, `update public.user_settings set mesocycle_week = 7`), 'rejects mesocycle week 7');
await as(A, `update public.profiles set username = 'shrey_lifts'`);
check(await fails(B, `update public.profiles set username = 'shrey_lifts'`), 'usernames are unique');
check(await fails(B, `update public.profiles set username = 'Bad Name!'`), 'rejects badly formatted usernames');

// ---------- sync ----------
const T1 = '2026-11-23T10:00:00Z', T2 = '2026-11-23T11:00:00Z', T0 = '2026-11-23T09:00:00Z';
await push(A, {
  checks: [{ exercise_key: 'push-a1', set_idx: 1, checked: true, ts: T1 }],
  logs: [{ exercise_key: 'push-a1', log_date: '2026-11-23', set_idx: 1, weight: 80, reps: 8, rir: 1, is_pr: true, ts: T1 }],
  notes: [{ exercise_key: 'push-a1', note_date: '2026-11-23', body: 'elbows in', ts: T1 }],
  days: [{ day: '2026-11-23', sets: 1, ts: T1 }],
  settings: { auto_rest: false, voice_announcements: true, high_contrast: true, mesocycle_week: 3, ts: T1 },
});
let r = await pull(A);
check(r.checks.length === 1 && r.checks[0].checked === true, 'sync_push stores a tick, sync_pull returns it');
check(r.logs.some(l => l.log_date === '2026-11-23' && Number(l.weight) === 80 && l.is_pr === true), 'logs round-trip with the PR marker');
check(r.notes[0]?.body === 'elbows in' && r.days[0]?.sets === 1, 'notes and daily counts round-trip');
check(r.settings.mesocycle_week === 3 && r.settings.high_contrast === true && r.settings.auto_rest === false, 'settings round-trip');

// An offline phone pushes an OLDER change later: it must not win.
await push(A, {
  checks: [{ exercise_key: 'push-a1', set_idx: 1, checked: false, ts: T0 }],
  logs: [{ exercise_key: 'push-a1', log_date: '2026-11-23', set_idx: 1, weight: 70, reps: 8, rir: 1, ts: T0 }],
  settings: { mesocycle_week: 1, ts: T0 },
});
r = await pull(A);
check(r.checks[0].checked === true && r.logs.some(l => Number(l.weight) === 80) && r.settings.mesocycle_week === 3, 'an older offline change never overwrites a newer one');

// A newer change wins, including a removal (tombstone).
await push(A, { checks: [{ exercise_key: 'push-a1', set_idx: 1, checked: false, ts: T2 }], settings: { mesocycle_week: 4, ts: T2 } });
r = await pull(A);
check(r.checks[0].checked === false && r.settings.mesocycle_week === 4, 'a newer change (even an untick) wins');

// Incremental pulls only return what changed.
const cursor = r.server_time;
await db.exec(`select pg_sleep(0.01)`);
await push(A, { days: [{ day: '2026-11-24', sets: 5, ts: T2 }] });
r = await pull(A, cursor);
check(r.days.length === 1 && r.days[0].day === '2026-11-24' && r.checks.length === 0 && r.settings === null, 'sync_pull(since) returns only newer rows');

// Isolation and abuse.
check((await pull(B)).checks.length === 0 && (await pull(B)).logs.every(l => l.exercise_key === 'legs-a1'), "sync_pull never returns another lifter's rows");
await push(B, { checks: [{ exercise_key: 'push-a1', set_idx: 1, checked: true, ts: '2030-01-01T00:00:00Z' }] });
check((await pull(A)).checks[0].checked === false, "user B's push can't touch user A's rows (user_id comes from the session)");
check(await fails(null, `select public.sync_push('{}'::jsonb)`), 'anonymous visitors cannot call sync_push');
check(await fails(null, `select public.sync_pull(null)`), 'anonymous visitors cannot call sync_pull');
check(await fails(A, `select public.sync_push($1::jsonb)`, [JSON.stringify({ checks: [{ exercise_key: 'squat', set_idx: 1, checked: true, ts: T2 }] })]), 'sync_push still enforces constraints');

// ---------- weight unit (0004) ----------
check((await as(B, `select weight_unit from public.user_settings`)).rows[0]?.weight_unit === 'kg', 'existing lifters start on kg');
const T3 = '2026-11-23T12:00:00Z', T4 = '2026-11-23T13:00:00Z';
await push(A, { settings: { weight_unit: 'lb', ts: T3 } });
check((await pull(A)).settings.weight_unit === 'lb', 'the weight unit syncs like any other setting');
await push(A, { settings: { auto_rest: true, voice_announcements: true, high_contrast: false, mesocycle_week: 2, ts: T4 } });
r = await pull(A);
check(r.settings.weight_unit === 'lb' && r.settings.mesocycle_week === 2, "a page loaded before the update (no weight_unit) doesn't reset the unit");
check(await fails(A, `select public.sync_push($1::jsonb)`, [JSON.stringify({ settings: { weight_unit: 'stone', ts: '2026-11-23T14:00:00Z' } })]), 'rejects any unit except kg and lb');

// ---------- workout timers (0005) ----------
const S = '2026-11-24T10:00:00Z';
await push(A, { timers: [{ day_id: 'legsA', started_at: S, ts: S }] });
r = await pull(A);
check(r.timers.length === 1 && r.timers[0].day_id === 'legsA' && Date.parse(r.timers[0].started_at) === Date.parse(S), 'a running workout timer syncs');
await push(A, { timers: [{ day_id: 'legsA', started_at: null, ts: '2026-11-24T09:00:00Z' }] });
check(Date.parse((await pull(A)).timers[0].started_at) === Date.parse(S), 'an older timer change never overwrites a newer one');
await push(A, { timers: [{ day_id: 'legsA', started_at: null, ts: '2026-11-24T11:00:00Z' }] });
check((await pull(A)).timers[0].started_at === null, 'a reset clears the timer, and is kept so other devices hear about it');
check(await fails(A, `select public.sync_push($1::jsonb)`, [JSON.stringify({ timers: [{ day_id: 'armsA', started_at: S, ts: S }] })]), 'rejects a timer for a day that does not exist');
check((await pull(B)).timers.length === 0, "sync_pull never returns another lifter's timers");

// ---------- account deletion (delete_my_account, 0003) ----------
check(await fails(null, `select public.delete_my_account()`), 'anonymous visitors cannot call delete_my_account');
await push(B, {
  checks: [{ exercise_key: 'legs-a1', set_idx: 1, checked: true, ts: T1 }],
  logs: [{ exercise_key: 'legs-a1', log_date: '2026-11-23', set_idx: 1, weight: 120, reps: 6, rir: 2, is_pr: false, ts: T1 }],
});
const bBefore = await db.query(`select (select count(*) from public.set_logs where user_id = '${B}') s,
                                       (select count(*) from public.set_checks where user_id = '${B}') c`);
check(Number(bBefore.rows[0].s) > 0 && Number(bBefore.rows[0].c) > 0, 'user B has data before user A deletes their account');

await as(A, `select public.delete_my_account()`);
const left = await db.query(`select (select count(*) from auth.users where id = '${A}') u,
                                    (select count(*) from public.set_logs where user_id = '${A}') s,
                                    (select count(*) from public.set_checks where user_id = '${A}') c,
                                    (select count(*) from public.daily_set_counts where user_id = '${A}') d,
                                    (select count(*) from public.profiles where id = '${A}') p,
                                    (select count(*) from public.user_settings where user_id = '${A}') st,
                                    (select count(*) from public.active_sessions where user_id = '${A}') t`);
const l = Object.fromEntries(Object.entries(left.rows[0]).map(([k, v]) => [k, Number(v)]));
check(l.u + l.s + l.c + l.d + l.p + l.st + l.t === 0, "delete_my_account removes the caller's account and all of their data");

const bAfter = await db.query(`select (select count(*) from auth.users where id = '${B}') u,
                                      (select count(*) from public.set_logs where user_id = '${B}') s,
                                      (select count(*) from public.set_checks where user_id = '${B}') c`);
check(Number(bAfter.rows[0].u) === 1 && bAfter.rows[0].s === bBefore.rows[0].s && bAfter.rows[0].c === bBefore.rows[0].c,
  "deleting user A never touches user B's account or data");
check(await fails(B, `select * from auth.users`), 'signed-in users still cannot read auth.users directly');

// ---------- error reports (report_client_error, 0006) ----------
const report = (uid, args) => as(uid, `select public.report_client_error($1, $2, $3, $4, $5, $6, $7)`, args);
const errorCount = async () => Number((await db.query(`select count(*) n from public.client_errors`)).rows[0].n);
const hoursAgo = column => `round(extract(epoch from now() - ${column}) / 3600)::int`;
const before0008 = (await db.query(`select page, occurrences, user_agent, ${hoursAgo('created_at')} first, ${hoursAgo('last_seen_at')} latest
                                    from public.client_errors where message = 'TypeError: before 0008' order by page`)).rows;
check(before0008.length === 2
  && before0008[0].page === '/train' && before0008[0].occurrences === 3 && before0008[0].user_agent === 'first phone'
  && before0008[0].first === 3 && before0008[0].latest === 1
  && before0008[1].page === '/week' && before0008[1].occurrences === 1,
  '0008 merges reports already stored that are the same error into the earliest, with their count and latest time');
await db.exec(`delete from public.client_errors`);
await report(null, ['error', 'TypeError: x is undefined', '/_next/static/chunks/a.js:1:200', 'at f (a.js:1:200)', '/train', 'Mozilla/5.0 (iPhone)', 'abc1234']);
await report(B, ['rejection', 'Load failed', null, null, '/week', null, null]);
check(await errorCount() === 2, 'visitors and signed-in lifters can both send an error report');
check(await fails(null, `select * from public.client_errors`), 'anonymous visitors cannot read error reports');
check(await fails(B, `select * from public.client_errors`), 'signed-in lifters cannot read error reports');
check(await fails(null, `insert into public.client_errors (kind, message) values ('error', 'spam')`), 'nobody can write error reports except through report_client_error');
check(await fails(B, `delete from public.client_errors`), 'signed-in lifters cannot delete error reports');
await report(null, ['weird', 'x'.repeat(5000), 's'.repeat(999), 't'.repeat(9999), 'p'.repeat(999), 'u'.repeat(999), 'v'.repeat(999)]);
const long = (await db.query(`select kind, char_length(message) m, char_length(stack) st, char_length(page) p from public.client_errors order by id desc limit 1`)).rows[0];
check(long.kind === 'error' && long.m === 500 && long.st === 2000 && long.p === 200, 'every field is cut to length, and an unknown kind is stored as "error"');
await report(null, ['error', '   ', null, null, null, null, null]);
check((await db.query(`select message from public.client_errors order by id desc limit 1`)).rows[0].message === '(no message)', 'an empty message is stored as "(no message)"');
// 4 reports so far this hour; 3 from last month and 296 more make 300 this hour.
await db.exec(`insert into public.client_errors (kind, message, created_at) select 'error', 'old ' || g, now() - interval '31 days' from generate_series(1, 3) g`);
await db.exec(`insert into public.client_errors (kind, message) select 'error', 'flood ' || g from generate_series(1, 296) g`);
await report(null, ['error', 'one too many', null, null, null, null, null]);
check(await errorCount() === 300 && !(await db.query(`select 1 from public.client_errors where message = 'one too many'`)).rows.length,
  'past 300 reports an hour, more are dropped, not stored (and those older than 30 days are still deleted)');
// While the hour's 300 are used up, a repeat of an error already stored is still counted (0008).
await report(null, ['error', 'TypeError: x is undefined', '/_next/static/chunks/a.js:1:200', 'at g (a.js:9:9)', '/train', 'Mozilla/5.0 (Android)', 'abc1234']);
const repeat = (await db.query(`select occurrences, stack, user_agent from public.client_errors where message = 'TypeError: x is undefined'`)).rows;
check(await errorCount() === 300 && repeat.length === 1 && repeat[0].occurrences === 2,
  'past 300 reports an hour, a repeat of an error already stored is still counted (on its row, not a new one)');
check(repeat[0].stack === 'at f (a.js:1:200)' && repeat[0].user_agent === 'Mozilla/5.0 (iPhone)',
  "a repeat keeps the first report's browser and stack: only the count and last-seen time change");
await db.exec(`update public.client_errors set created_at = now() - interval '2 hours' where message like 'flood %'`);
await report(null, ['error', 'after the flood', null, null, null, null, null]);
const after = (await db.query(`select (select count(*) from public.client_errors where message like 'old %') old, (select count(*) from public.client_errors where message = 'after the flood') fresh`)).rows[0];
check(Number(after.old) === 0 && Number(after.fresh) === 1, 'once the hour is quieter reports are kept again, and those older than 30 days are deleted');

// ---------- repeats are counted, not stored (0008) ----------
await db.exec(`delete from public.client_errors`);
const crash = ['error', "TypeError: Cannot read properties of undefined (reading 'sets')", '/_next/static/chunks/b.js:1:99', 'at h (b.js:1:99)', '/train', 'Mozilla/5.0 (iPhone)', 'def5678'];
const crashRow = async () => (await db.query(`select occurrences, ${hoursAgo('created_at')} first from public.client_errors
                                              where kind = 'error' and message = $1 and page = '/train' and app_version = 'def5678'`, [crash[1]])).rows;
for (let i = 0; i < 400; i++) await report(null, crash);
check(await errorCount() === 1 && (await crashRow())[0].occurrences === 400,
  'one phone in a crash loop: 400 reports of the same error are one row, counted 400 times');
await report(B, ['error', crash[1], crash[2], null, '/week', null, crash[6]]);
await report(null, [...crash.slice(0, 6), 'abc9999']);
await report(null, ['rejection', ...crash.slice(1)]);
check(await errorCount() === 4, 'the same message on another page, from another app version, or of another kind is a different error');
await report(null, ['error', 'y'.repeat(500) + 'one ending', null, null, '/train', null, null]);
await report(null, ['error', 'y'.repeat(500) + 'another ending', null, null, '/train', null, null]);
check(await errorCount() === 5, 'reports that are the same once cut to length count as the same error');
for (let i = 1; i <= 295; i++) await report(null, ['error', `another lifter's error #${i}`, null, null, '/week', null, crash[6]]);
check(await errorCount() === 300, "the crash loop took one of the hour's 300 rows, so other lifters' errors are still kept");
await report(null, ['error', 'one different error too many', null, null, '/week', null, null]);
check(await errorCount() === 300, 'past 300 different errors an hour, a new one is still dropped, not stored');
await report(null, crash);
check(await errorCount() === 300 && (await crashRow())[0].occurrences === 401, 'and a repeat is still counted, even then');
await db.query(`update public.client_errors set occurrences = 2147483647 where message = $1`, ['y'.repeat(500)]);
await report(null, ['error', 'y'.repeat(500) + 'one ending', null, null, '/train', null, null]);
check(Number((await db.query(`select occurrences from public.client_errors where message = $1`, ['y'.repeat(500)])).rows[0]?.occurrences) === 2147483647,
  'a count at its largest stays there instead of failing');
await db.query(`update public.client_errors set created_at = now() - interval '31 days' where message = $1 and app_version = 'def5678'`, [crash[1]]);
await report(null, ['error', 'a new error a month later', null, null, '/week', null, null]);
check((await crashRow()).length === 0, 'a report is deleted 30 days after the error was first reported, however recently it repeated');
await report(null, crash);
check((await crashRow())[0]?.occurrences === 1 && (await crashRow())[0]?.first === 0, 'the same error after that starts a new report');
check(await fails(null, `select occurrences, last_seen_at, fingerprint from public.client_errors`)
  && await fails(B, `update public.client_errors set occurrences = 1`),
  "the new columns are as private as the rest: nobody can read or change them through the API");
check(await fails(null, `select public.client_error_fingerprint('error', 'x', null, null, null)`)
  && await fails(B, `select public.client_error_fingerprint('error', 'x', null, null, null)`),
  "the helper that tells repeats apart can't be called through the API");
const fn = (await db.query(`select prosecdef, proconfig from pg_proc where proname = 'report_client_error'`)).rows;
check(fn.length === 1 && fn[0].prosecdef === true && String(fn[0].proconfig) === 'search_path=""',
  'report_client_error still runs with the owner\'s rights and an empty search_path, and has one version only');

// ---------- the server's clock caps sync timestamps (0007) ----------
// (Every sync check above already ran on 0007's sync_push: last-write-wins,
// isolation and permissions are unchanged.)
const stamps = r => [...r.checks, ...r.logs, ...r.notes, ...r.days, ...r.timers, r.settings].map(x => Date.parse(x.ts));
r = await pull(C);
check(stamps(r).length === 6 && stamps(r).every(t => t <= Date.parse(r.server_time)),
  'rows stamped in the future before 0007 are brought back to the present by the migration, in every table');

await push(C, fastPhonePush(new Date(Date.now() + 365 * 86_400_000).toISOString()));
r = await pull(C);
check(stamps(r).every(t => t <= Date.parse(r.server_time)) && r.checks[0].checked === true && r.settings.mesocycle_week === 5,
  "a change stamped a year ahead is stored at the server's time instead, in every table");

await db.exec(`select pg_sleep(0.01)`);
const honest = new Date().toISOString(); // a laptop with the right time, editing after the fast phone
await push(C, {
  checks: [{ exercise_key: 'pull-b2', set_idx: 1, checked: false, ts: honest }],
  logs: [{ exercise_key: 'pull-b2', log_date: '2026-12-09', set_idx: 1, weight: 42.5, reps: 10, rir: 2, ts: honest }],
  notes: [{ exercise_key: 'pull-b2', note_date: '2026-12-09', body: 'from the laptop', ts: honest }],
  days: [{ day: '2026-12-09', sets: 3, ts: honest }],
  timers: [{ day_id: 'pullB', started_at: null, ts: honest }],
  settings: { mesocycle_week: 2, ts: honest },
});
r = await pull(C);
check(r.checks[0].checked === false && Number(r.logs[0].weight) === 42.5 && r.notes[0].body === 'from the laptop'
  && r.days[0].sets === 3 && r.timers[0].started_at === null && r.settings.mesocycle_week === 2,
  "a later edit from a device with the right time wins (before 0007 the fast phone's edits won for a year)");

const yesterday = new Date(Date.now() - 86_400_000).toISOString();
await push(C, {
  checks: [{ exercise_key: 'pull-b3', set_idx: 1, checked: true, ts: yesterday }],
  notes: [{ exercise_key: 'pull-b3', note_date: '2026-12-08', body: 'first sync', ts: '1970-01-01T00:00:00.001Z' }],
});
r = await pull(C);
check(Date.parse(r.checks.find(c => c.exercise_key === 'pull-b3').ts) === Date.parse(yesterday)
  && Date.parse(r.notes.find(n => n.exercise_key === 'pull-b3').ts) === 1,
  'earlier times are kept exactly (an edit made offline yesterday, a first sync\'s "age unknown")');
check(await fails(C, `select public.sync_push($1::jsonb)`, [JSON.stringify({ checks: [{ exercise_key: 'pull-b4', set_idx: 1, checked: true }] })]),
  'a change with no time at all is still refused');
check(await fails(null, `select public.sync_push('{}'::jsonb)`) && (await pull(B)).checks.every(c => c.exercise_key !== 'pull-b2'),
  "after 0007, visitors still can't push, and one lifter's pushes never reach another's rows");

// ---------- edited routine days (0009) ----------
const D = '44444444-4444-4444-4444-444444444444';
const E = '55555555-5555-5555-5555-555555555555';
await db.exec(`insert into auth.users values ('${D}','d@x'), ('${E}','e@x');`);
const plan = (...exercises) => ({
  v: 1,
  slots: exercises.map((exercise, i) => ({ slot: exercises[0].slice(0, -1) + (i + 1), exercise, sets: 3, reps: '8-10', rir: '1-2' })),
});
const dayOf = (r, id) => r.routine_days.find(x => x.day_id === id);
const isoHoursAgo = h => new Date(Date.now() - h * 3_600_000).toISOString();
const R1 = isoHoursAgo(3), R2 = isoHoursAgo(2), R3 = isoHoursAgo(1);

r = await pull(D);
check(Array.isArray(r.routine_days) && r.routine_days.length === 0, "sync_pull returns routine_days, an empty list for a lifter who hasn't edited (how the app knows 0009 has run)");

await push(D, { routine_days: [{ day_id: 'pushA', plan: plan('push-a1', 'push-b4'), ts: R2 }] });
r = await pull(D);
// (jsonb keeps its own key order: the app compares plans key by key.)
check(isDeepStrictEqual(dayOf(r, 'pushA').plan, plan('push-a1', 'push-b4')) && Date.parse(dayOf(r, 'pushA').ts) === Date.parse(R2),
  'an edited day syncs, the plan exactly as it was sent');
await push(D, { routine_days: [{ day_id: 'pushA', plan: plan('push-a1'), ts: R1 }] });
check(dayOf(await pull(D), 'pushA').plan.slots.length === 2, 'an older edit of a day never overwrites a newer one');
await push(D, { routine_days: [{ day_id: 'pullB', plan: plan('pull-b1'), ts: R1 }] });
r = await pull(D);
check(dayOf(r, 'pushA').plan.slots.length === 2 && dayOf(r, 'pullB').plan.slots.length === 1,
  'each day is its own row: an edit to Pull B (older, from another device) leaves Push A alone, and both are kept');
const beforeReset = r.server_time;
await db.exec('select pg_sleep(0.01)');
await push(D, { routine_days: [{ day_id: 'pushA', plan: null, ts: R3 }] });
r = await pull(D, beforeReset);
check(r.routine_days.length === 1 && dayOf(r, 'pushA').plan === null,
  'incremental pull returns the reset and skips unchanged days');
await push(D, { routine_days: [{ day_id: 'pushA', plan: plan('push-a1'), ts: R2 }] });
check((await pull(D, r.server_time)).routine_days.length === 0, 'a stale edit cannot revive a reset day or advance its update time');
r = await pull(D);
check(r.routine_days.length === 2 && dayOf(r, 'pushA').plan === null && dayOf(r, 'pullB').plan !== null,
  'a reset to the protocol is kept as a row with no plan, so other devices hear about it');
await push(D, { checks: [{ exercise_key: 'push-a1', set_idx: 1, checked: true, ts: R3 }] });
r = await pull(D);
check(dayOf(r, 'pushA').plan === null && dayOf(r, 'pullB').plan.slots.length === 1, 'a push from an older app (no routine_days) changes no day');

await push(D, { routine_days: [{ day_id: 'legsB', plan: plan('legs-b1'), ts: new Date(Date.now() + 365 * 86_400_000).toISOString() }] });
r = await pull(D);
check(Date.parse(dayOf(r, 'legsB').ts) <= Date.parse(r.server_time), "a day edited a year ahead is stored at the server's time instead");

const huge = { v: 1, slots: Array.from({ length: 400 }, (_, i) => ({ slot: `push-a${i}`, exercise: 'push-a1', sets: 3, reps: '8-10', rir: '1-2' })) };
const rejected = async day => fails(D, `select public.sync_push($1::jsonb)`, [JSON.stringify({ routine_days: [{ ts: R3, ...day }] })]);
check(await rejected({ day_id: 'legsA', plan: huge }), 'rejects a plan over 16 KB');
check(await rejected({ day_id: 'legsA', plan: [] }) && await rejected({ day_id: 'legsA', plan: { v: 1 } }) && await rejected({ day_id: 'legsA', plan: { v: 1, slots: 'all' } }),
  'rejects a plan that is not an object with a list of slots');
check(await rejected({ day_id: 'armsA', plan: plan('push-a1') }), 'rejects a day that does not exist');
check(await rejected({ day_id: 'pullB' }) && dayOf(await pull(D), 'pullB').plan !== null,
  'an omitted plan cannot reset an existing day by accident');
check(await rejected({ day_id: 'legsA', plan: plan('push-a1'), ts: null }),
  'rejects an edit with no time');
check(dayOf(await pull(D), 'legsA') === undefined, 'a rejected push stores nothing');

r = await pull(E);
check(r.routine_days.length === 0, "sync_pull never returns another lifter's days");
check((await as(E, `select * from public.routine_days`)).rows.length === 0, "a lifter can't read another lifter's days");
check(await fails(E, `insert into public.routine_days (user_id, day_id, plan, client_updated_at) values ('${D}', 'legsA', '{"v":1,"slots":[]}', now())`),
  "a lifter can't write a day into another lifter's routine");
await as(E, `update public.routine_days set plan = null`);
check(dayOf(await pull(D), 'pullB').plan !== null, "a lifter's update can't reach another lifter's days");
await as(E, `delete from public.routine_days`);
check((await pull(D)).routine_days.length === 3, "a lifter can't delete another lifter's days");
check(await fails(null, `select * from public.routine_days`) || (await as(null, `select * from public.routine_days`)).rows.length === 0,
  'visitors without an account see no days');
check(await fails(null, `select public.sync_push($1::jsonb)`, [JSON.stringify({ routine_days: [{ day_id: 'legsA', plan: plan('legs-a1'), ts: R3 }] })]),
  "visitors can't push days");

await push(E, { routine_days: [{ day_id: 'legsA', plan: plan('legs-a1'), ts: R1 }] });
await as(D, `select public.delete_my_account()`);
const days = await db.query(`select user_id from public.routine_days`);
check(days.rows.every(x => x.user_id === E) && days.rows.length === 1, "deleting an account removes that lifter's days, and only theirs");

// ---------- open exercise IDs and the lifter's own exercises (0010) ----------
const F = '66666666-6666-6666-6666-666666666666';
const G = '77777777-7777-7777-7777-777777777777';
await db.exec(`insert into auth.users values ('${F}','f@x'), ('${G}','g@x');`);
const O1 = isoHoursAgo(3), O2 = isoHoursAgo(2), O3 = isoHoursAgo(1);
const own = (name, extra = {}) => ({ v: 1, name, muscles: ['chest', 'front delts'], equipment: 'machine', ...extra });
const ownOf = (r, id) => r.custom_exercises.find(x => x.exercise_id === id);
const logRow = (exercise_key, ts = O1) => ({ exercise_key, log_date: '2026-12-20', set_idx: 1, weight: 80, reps: 8, rir: 1, is_pr: false, ts });

check((await db.query(`select count(*) n from public.set_logs where user_id = '${B}' and exercise_key = 'legs-a1'`)).rows[0].n > 0,
  'logs stored before 0010 are all still there under their keys');
await push(F, {
  logs: [logRow('incline-barbell-press'), logRow('u-7k2m9x4q'), logRow('push-a1')],
  notes: [{ exercise_key: 'u-7k2m9x4q', note_date: '2026-12-20', body: 'slow negatives', ts: O1 }],
});
r = await pull(F);
check(['incline-barbell-press', 'u-7k2m9x4q', 'push-a1'].every(k => r.logs.some(x => x.exercise_key === k)) && r.notes[0]?.exercise_key === 'u-7k2m9x4q',
  'logs and notes are filed under library slugs and own exercises, as well as the protocol\'s keys');
const badIds = ['Incline-Press', 'incline_press', 'press', 'i-press', '-press', 'press-', 'incline--press', 'u-abc', 'u-7k2m9x4q1', 'u-7K2M9X4Q', 'u-7k2m9x4!', `${'x'.repeat(60)}-press`];
const refusedIds = [];
for (const id of badIds) if (!(await fails(F, `insert into public.set_logs (exercise_key, log_date, set_idx) values ($1, '2026-12-21', 1)`, [id]))) refusedIds.push(id);
check(!refusedIds.length, `rejects malformed exercise IDs in logs (accepted: ${refusedIds.join(', ') || 'none'})`);
check(await fails(F, `insert into public.exercise_notes (exercise_key, note_date, body) values ('Bench Press', '2026-12-21', 'x')`), 'rejects malformed exercise IDs in notes');
check(await fails(F, `select public.sync_push($1::jsonb)`, [JSON.stringify({ checks: [{ exercise_key: 'incline-barbell-press', set_idx: 1, checked: true, ts: O1 }] })])
  && await fails(F, `select public.sync_push($1::jsonb)`, [JSON.stringify({ checks: [{ exercise_key: 'u-7k2m9x4q', set_idx: 1, checked: true, ts: O1 }] })]),
  'ticks stay filed by slot: a library slug or own exercise is refused there');

r = await pull(F);
check(Array.isArray(r.custom_exercises) && r.custom_exercises.length === 0, "sync_pull returns custom_exercises, an empty list for a lifter who hasn't made one (how the app knows 0010 has run)");
await push(F, { custom_exercises: [{ exercise_id: 'u-7k2m9x4q', def: own('Landmine Press', { cues: 'Lean in, press up and across.' }), ts: O2 }] });
r = await pull(F);
check(isDeepStrictEqual(ownOf(r, 'u-7k2m9x4q').def, own('Landmine Press', { cues: 'Lean in, press up and across.' })) && Date.parse(ownOf(r, 'u-7k2m9x4q').ts) === Date.parse(O2),
  'an own exercise syncs, its definition exactly as it was sent');
await push(F, { custom_exercises: [{ exercise_id: 'u-7k2m9x4q', def: own('Old name'), ts: O1 }] });
check(ownOf(await pull(F), 'u-7k2m9x4q').def.name === 'Landmine Press', 'an older edit of an own exercise never overwrites a newer one');
const beforeArchive = (await pull(F)).server_time;
await db.exec('select pg_sleep(0.01)');
await push(F, { custom_exercises: [{ exercise_id: 'u-7k2m9x4q', def: own('Landmine Press', { archived: true }), ts: O3 }] });
r = await pull(F, beforeArchive);
check(r.custom_exercises.length === 1 && ownOf(r, 'u-7k2m9x4q').def.archived === true, 'archiving is a newer edit, and an incremental pull returns it');
await push(F, { custom_exercises: [{ exercise_id: 'u-a1b2c3d4', def: own('Cable Y-Raise'), ts: new Date(Date.now() + 365 * 86_400_000).toISOString() }] });
r = await pull(F);
check(Date.parse(ownOf(r, 'u-a1b2c3d4').ts) <= Date.parse(r.server_time), "an own exercise edited a year ahead is stored at the server's time instead");
await push(F, { custom_exercises: [{ exercise_id: 'u-a1b2c3d4', def: null, ts: new Date().toISOString() }] });
r = await pull(F);
check(ownOf(r, 'u-a1b2c3d4').def === null && ownOf(r, 'u-7k2m9x4q').def !== null, 'a removal is kept as a row with no definition, so other devices hear about it');
await push(F, { custom_exercises: [{ exercise_id: 'u-a1b2c3d4', def: own('Revived'), ts: O3 }] });
check(ownOf(await pull(F), 'u-a1b2c3d4').def === null, 'a stale edit cannot bring a removed exercise back');
await push(F, { checks: [{ exercise_key: 'push-a1', set_idx: 2, checked: true, ts: O3 }] });
check((await pull(F)).custom_exercises.length === 2, 'a push from an older app (no custom_exercises) changes no own exercise');

const refusedOwn = async item => fails(F, `select public.sync_push($1::jsonb)`, [JSON.stringify({ custom_exercises: [{ exercise_id: 'u-zzzzzzzz', ts: O3, ...item }] })]);
check(await refusedOwn({}), 'an omitted definition cannot remove an exercise by accident');
check(await refusedOwn({ def: [] }) && await refusedOwn({ def: 'Landmine' }) && await refusedOwn({ def: { v: 1, muscles: ['chest'] } }),
  'rejects a definition that is not an object with a name');
check(await refusedOwn({ def: own('') }) && await refusedOwn({ def: own('   ') }) && await refusedOwn({ def: own('x'.repeat(61)) }),
  'rejects a blank name or one over 60 characters');
check(await refusedOwn({ def: { v: 1, name: 'No muscles' } }) && await refusedOwn({ def: own('Bad muscles', { muscles: 'chest' }) }),
  'rejects a definition without a list of muscles');
check(await refusedOwn({ def: own('Huge', { cues: 'x'.repeat(5000) }) }), 'rejects a definition over 4 KB');
check(await refusedOwn({ exercise_id: 'landmine-press', def: own('Slug') }) && await refusedOwn({ exercise_id: 'u-ZZZZZZZZ', def: own('Caps') }),
  'own exercises take own IDs only (u- and 8 lower-case letters or digits)');
check(await refusedOwn({ def: own('No time'), ts: null }), 'rejects an own exercise with no time');
check(ownOf(await pull(F), 'u-zzzzzzzz') === undefined, 'a rejected push stores nothing');

// Lists that aren't lists: a JSON null is the same as leaving the list out; anything else is a clean 22023.
const codeOf = async payload => { try { await push(F, payload); return 'ok'; } catch (e) { return e.code ?? String(e.message); } };
const ownBefore = JSON.stringify((await pull(F)).custom_exercises);
const daysBefore = JSON.stringify((await pull(F)).routine_days);
check(await codeOf({ routine_days: null }) === 'ok' && await codeOf({ custom_exercises: null }) === 'ok'
  && await codeOf({ routine_days: null, custom_exercises: null, checks: [{ exercise_key: 'push-a1', set_idx: 3, checked: true, ts: O3 }] }) === 'ok',
  'a JSON null routine_days or custom_exercises is the same as leaving it out (no error)');
r = await pull(F);
check(JSON.stringify(r.custom_exercises) === ownBefore && JSON.stringify(r.routine_days) === daysBefore
  && r.checks.some(x => x.exercise_key === 'push-a1' && x.set_idx === 3 && x.checked),
  '…and changes no day or own exercise, while the rest of that push still lands');
const notLists = [{ routine_days: {} }, { routine_days: 'legsA' }, { routine_days: 3 }, { routine_days: true },
  { custom_exercises: {} }, { custom_exercises: 'u-7k2m9x4q' }, { custom_exercises: 7 }, { custom_exercises: false }];
const badCodes = [];
for (const payload of notLists) { const c = await codeOf(payload); if (c !== '22023') badCodes.push(`${JSON.stringify(payload)} → ${c}`); }
check(!badCodes.length, `a routine_days or custom_exercises that isn't a list is refused with 22023 (others: ${badCodes.join('; ') || 'none'})`);
const badItems = [{ routine_days: [null] }, { routine_days: ['plan'] }, { routine_days: [[]] },
  { custom_exercises: [null] }, { custom_exercises: ['def'] }, { custom_exercises: [7] }];
const badItemCodes = [];
for (const payload of badItems) { const c = await codeOf(payload); if (c !== '22023') badItemCodes.push(`${JSON.stringify(payload)} → ${c}`); }
check(!badItemCodes.length, `an item that isn't an object is refused with 22023 (others: ${badItemCodes.join('; ') || 'none'})`);
check(JSON.stringify((await pull(F)).custom_exercises) === ownBefore, 'and none of those refused pushes stored anything');

r = await pull(G);
check(r.custom_exercises.length === 0 && r.logs.length === 0, "sync_pull never returns another lifter's own exercises or logs");
check((await as(G, `select * from public.custom_exercises`)).rows.length === 0, "a lifter can't read another lifter's own exercises");
check(await fails(G, `insert into public.custom_exercises (user_id, exercise_id, def, client_updated_at) values ('${F}', 'u-gggggggg', '{"name":"x","muscles":[]}', now())`),
  "a lifter can't add an exercise to another lifter's account");
await as(G, `update public.custom_exercises set def = null`);
await as(G, `delete from public.custom_exercises`);
check(ownOf(await pull(F), 'u-7k2m9x4q').def?.name === 'Landmine Press', "a lifter can't change or delete another lifter's own exercises");
check(await fails(null, `select * from public.custom_exercises`) || (await as(null, `select * from public.custom_exercises`)).rows.length === 0,
  'visitors without an account see no own exercises');
check(await fails(null, `select public.sync_push($1::jsonb)`, [JSON.stringify({ custom_exercises: [{ exercise_id: 'u-7k2m9x4q', def: own('x'), ts: O3 }] })]),
  "visitors can't push own exercises");

await push(G, { custom_exercises: [{ exercise_id: 'u-7k2m9x4q', def: own('Same ID, other lifter'), ts: O1 }] });
check(ownOf(await pull(G), 'u-7k2m9x4q').def.name === 'Same ID, other lifter' && ownOf(await pull(F), 'u-7k2m9x4q').def.name === 'Landmine Press',
  'two lifters can hold the same own ID without touching each other');
await as(F, `select public.delete_my_account()`);
const owns = await db.query(`select user_id from public.custom_exercises`);
const fLogs = await db.query(`select count(*) n from public.set_logs where user_id = '${F}'`);
check(owns.rows.length === 1 && owns.rows[0].user_id === G && Number(fLogs.rows[0].n) === 0,
  "deleting an account removes that lifter's own exercises and their logs, and only theirs");

console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);

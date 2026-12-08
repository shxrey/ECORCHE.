// Security + sync test for the database. Applies every migration in
// supabase/migrations to an in-memory Postgres (PGlite) with a minimal stand-in
// for Supabase's auth schema, exactly the way production gets them (0001 with
// data already in it, then 0002 onwards), and proves:
//   • constraints and row-level security isolate every lifter
//   • sync_push / sync_pull are last-write-wins and can't be abused
//   • no device can stamp a change later than the server's clock (0007)
//   npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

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
console.log('✓ migrations applied (0002 on top of existing data, then 0003 to 0007)');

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
await db.exec(`insert into public.client_errors (kind, message, created_at) select 'error', 'old', now() - interval '31 days' from generate_series(1, 3)`);
await db.exec(`insert into public.client_errors (kind, message) select 'error', 'flood' from generate_series(1, 296)`);
await report(null, ['error', 'one too many', null, null, null, null, null]);
check(await errorCount() === 303, 'past 300 reports an hour, more are dropped, not stored');
await db.exec(`update public.client_errors set created_at = now() - interval '2 hours' where message = 'flood'`);
await report(null, ['error', 'after the flood', null, null, null, null, null]);
const after = (await db.query(`select (select count(*) from public.client_errors where message = 'old') old, (select count(*) from public.client_errors where message = 'after the flood') fresh`)).rows[0];
check(Number(after.old) === 0 && Number(after.fresh) === 1, 'once the hour is quieter reports are kept again, and those older than 30 days are deleted');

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

console.log(failures ? `\n${failures} FAILED` : '\nAll checks passed');
process.exit(failures ? 1 : 0);

/**
 * Pure data mapping between the legacy app's in-memory state and the cloud.
 *
 * The legacy runtime keeps four nested maps plus a few preferences. To sync
 * them, everything is flattened into one map of small "records", each with a
 * stable key, so two states can be diffed record by record and each record
 * can win or lose a conflict on its own (last-write-wins per record).
 *
 *   c|<slot>|<set>             ticked set dot          → set_checks
 *   l|<exercise>|<date>|<set>  weight / reps / RIR     → set_logs
 *   n|<exercise>|<date>        note                    → exercise_notes
 *   d|<date>                   sets done that day      → daily_set_counts
 *   t|<day>                    workout timer start     → active_sessions
 *   r|<day>                    an edited day's plan    → routine_days (0009)
 *   x|<own exercise>           an exercise the lifter made → custom_exercises (0010)
 *   s                          preferences             → user_settings
 *
 * Ticks are filed by slot (push-a1 … push-a99); logs and notes by exercise
 * ID, which since 0010 can also be a library slug or an own exercise
 * (src/lib/exerciseIds.ts). Records only a database with 0010 can hold
 * (needsOpenIds) wait on the device until it has shown it has it.
 *
 * A key missing from a RecordMap means "no value" (unticked, cleared, …).
 * Records the database can't hold (an unknown exercise, reps of 8.5) are
 * left out of the map: they stay on the device exactly as before, they just
 * don't sync.
 */

import { isExerciseId, isOpenId, isOwnId, isSlotKey } from '../exerciseIds';

export interface LegacyLogEntry {
  w?: string | number | null;
  r?: string | number | null;
  rir?: string | number | null;
  pr?: boolean;
}

/** How weights are shown and typed. Saved weights are always kilograms. */
export type WeightUnit = 'kg' | 'lb';

export interface LegacyPrefs {
  autoRest: boolean;
  audio: boolean;
  highContrast: boolean;
  mesocycleWeek: number;
  unit: WeightUnit;
}

export interface LegacyState {
  doneMap: Record<string, boolean>;
  logMap: Record<string, Record<string, Record<string, LegacyLogEntry>>>;
  notesMap: Record<string, Record<string, string>>;
  sessionsMap: Record<string, number>;
  /** Running workout timers: day ("legsA") → when its first set was ticked (ms since epoch). */
  timers: Record<string, number>;
  prefs: LegacyPrefs;
  /**
   * The lifter's edited days (src/lib/routine/overrides.ts): `days` this
   * version can read, `newer` saved by a newer version, kept exactly as they
   * came. Missing from a blank start (another account), which clears it.
   */
  routine?: SyncedRoutine;
  /**
   * The exercises the lifter made (src/lib/routine/custom.ts), by ID:
   * `items` this version can read, `newer` saved by a newer version, kept
   * exactly as they came. Missing from a blank start (another account).
   */
  custom?: SyncedCustom;
}

export interface SyncedCustom {
  v: 1;
  items: Record<string, unknown>;
  newer?: Record<string, unknown>;
}

/** An own exercise's definition, as custom_exercises holds it: checked by the app when it arrives, not here. */
export interface CustomExerciseValue {
  name: string;
  muscles?: unknown;
  v?: unknown;
  equipment?: unknown;
  cues?: unknown;
  archived?: unknown;
}

export interface SyncedRoutine {
  v: 1;
  days: Record<string, unknown>;
  newer?: Record<string, unknown>;
}

/** One day's plan, as routine_days holds it: checked by the app when it arrives, not here. */
export interface RoutineDayValue {
  v: unknown;
  slots: unknown[];
}

export interface LogValue {
  w: number | null;
  r: number | null;
  rir: number | null;
  pr: boolean;
}

export type RecordValue = true | LogValue | string | number | LegacyPrefs | RoutineDayValue | CustomExerciseValue;
export type RecordMap = Record<string, RecordValue>;

/** One record that changed. `value: null` means it was removed. */
export interface Change {
  key: string;
  value: RecordValue | null;
  /** When the lifter made the change (ms since epoch). */
  ts: number;
}

// ---------- validation (mirrors supabase/migrations) ----------

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SET_KEY = /^(.*)-set(\d+)$/;

const DAY_ID = /^(push|pull|legs)[AB]$/;

/**
 * Upload budget for a plan as UTF-8 JSON. A full V1 day is about 1.5 KB.
 * The database separately limits the binary jsonb value to 16 KB (0009).
 */
export const ROUTINE_DAY_MAX_BYTES = 8192;

const isPlainObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

const hasSlots = (v: unknown): v is RoutineDayValue => isPlainObject(v) && Array.isArray(v.slots);

/**
 * Upload budget for an own exercise's definition as UTF-8 JSON. The app's own
 * are well under 1 KB; the database separately limits the jsonb to 4 KB (0010).
 */
export const CUSTOM_DEF_MAX_BYTES = 2048;

const hasName = (v: unknown): v is CustomExerciseValue => isPlainObject(v) && typeof v.name === 'string';

function canUploadDef(v: unknown): v is CustomExerciseValue {
  if (!hasName(v) || !Array.isArray(v.muscles) || !v.name.trim() || v.name.length > 60) return false;
  const json = JSON.stringify(v);
  return json.length <= CUSTOM_DEF_MAX_BYTES && new TextEncoder().encode(json).length <= CUSTOM_DEF_MAX_BYTES;
}

function canUploadDay(v: unknown): v is RoutineDayValue {
  if (!hasSlots(v)) return false;
  const json = JSON.stringify(v);
  return json.length <= ROUTINE_DAY_MAX_BYTES && new TextEncoder().encode(json).length <= ROUTINE_DAY_MAX_BYTES;
}

/**
 * Whether a record can only go to a database with migration 0010: an own
 * exercise, or a log or note filed under a library slug or an own exercise.
 */
export function needsOpenIds(key: string): boolean {
  if (key.startsWith('x|')) return true;
  if (!key.startsWith('l|') && !key.startsWith('n|')) return false;
  return isOpenId(key.split('|')[1] ?? '');
}
const isDate = (d: string) => DATE.test(d) && !Number.isNaN(Date.parse(d));
const isSetIdx = (s: string) => /^\d+$/.test(s) && Number(s) >= 1 && Number(s) <= 12;

/** Parses one logged field; undefined = invalid (don't sync this record). */
function field(v: unknown, max: number, integer: boolean): number | null | undefined {
  if (v === '' || v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.trim()) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > max) return undefined;
  if (integer) return Number.isInteger(n) ? n : undefined;
  return Math.round(n * 100) / 100;
}

export function normalizeLog(e: LegacyLogEntry | null | undefined): LogValue | null | undefined {
  if (!e || typeof e !== 'object') return undefined;
  const w = field(e.w, 2000, false);
  const r = field(e.r, 200, true);
  const rir = field(e.rir, 20, true);
  if (w === undefined || r === undefined || rir === undefined) return undefined;
  if (w === null && r === null && rir === null) return null; // an empty row is "no log"
  return { w, r, rir, pr: e.pr === true };
}

/** Fills in defaults, including for preferences added after a snapshot was saved. */
export function normalizePrefs(p: Partial<LegacyPrefs> | null | undefined): LegacyPrefs {
  const week = Number(p?.mesocycleWeek);
  return {
    autoRest: p?.autoRest !== false,
    audio: p?.audio !== false,
    highContrast: p?.highContrast === true,
    mesocycleWeek: Number.isInteger(week) && week >= 1 && week <= 6 ? week : 1,
    unit: p?.unit === 'lb' ? 'lb' : 'kg',
  };
}

// ---------- state → records ----------

export function flatten(state: LegacyState, localOnlyDays?: Set<string>, known?: RecordMap): RecordMap {
  const out: RecordMap = {};

  for (const [key, done] of Object.entries(state.doneMap ?? {})) {
    const m = SET_KEY.exec(key);
    if (done === true && m && isSlotKey(m[1]) && isSetIdx(m[2])) out[`c|${m[1]}|${Number(m[2])}`] = true;
  }

  for (const [ex, dates] of Object.entries(state.logMap ?? {})) {
    if (!isExerciseId(ex) || !dates || typeof dates !== 'object') continue;
    for (const [date, sets] of Object.entries(dates)) {
      if (!isDate(date) || !sets || typeof sets !== 'object') continue;
      for (const [idx, entry] of Object.entries(sets)) {
        if (!isSetIdx(idx)) continue;
        const v = normalizeLog(entry);
        if (v) out[`l|${ex}|${date}|${Number(idx)}`] = v;
      }
    }
  }

  for (const [ex, dates] of Object.entries(state.notesMap ?? {})) {
    if (!isExerciseId(ex) || !dates || typeof dates !== 'object') continue;
    for (const [date, body] of Object.entries(dates)) {
      if (isDate(date) && typeof body === 'string' && body && body.length <= 2000) out[`n|${ex}|${date}`] = body;
    }
  }

  for (const [date, count] of Object.entries(state.sessionsMap ?? {})) {
    if (isDate(date) && Number.isInteger(count) && count > 0 && count <= 2000) out[`d|${date}`] = count;
  }

  for (const [day, start] of Object.entries(state.timers ?? {})) {
    if (DAY_ID.test(day) && typeof start === 'number' && Number.isFinite(start) && start > 0) out[`t|${day}`] = start;
  }

  // Every edited day, a newer version's too: it goes back to the account exactly as it came.
  const routine = state.routine;
  if (routine && routine.v === 1 && isPlainObject(routine.days)) {
    for (const [day, plan] of Object.entries({ ...routine.newer, ...routine.days })) {
      if (!DAY_ID.test(day)) continue;
      const key = `r|${day}`;
      // A larger plan already received from the account can still be
      // compared and reset by another device. Only new uploads have a cap.
      if (known?.[key] && sameValue(known[key], plan)) out[key] = known[key];
      else if (canUploadDay(plan)) out[key] = plan;
      else localOnlyDays?.add(key); // omitted for size or format, never a reset
    }
  }

  // Every own exercise, a newer version's too (it goes back exactly as it came).
  const custom = state.custom;
  if (custom && custom.v === 1 && isPlainObject(custom.items)) {
    for (const [id, def] of Object.entries({ ...custom.newer, ...custom.items })) {
      if (!isOwnId(id)) continue;
      const key = `x|${id}`;
      if (known?.[key] && sameValue(known[key], def)) out[key] = known[key];
      else if (canUploadDef(def)) out[key] = def;
      // (Too large or malformed: it stays on this device, as a day plan does.)
    }
  }

  out.s = normalizePrefs(state.prefs);
  return out;
}

// ---------- comparing ----------

/** Compare saved data at every depth. jsonb reorders object keys, but slot order matters. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(k => Object.prototype.hasOwnProperty.call(b, k) && sameValue(a[k], b[k]));
}

/** Every record that differs between two snapshots, stamped with `ts`. */
export function diff(prev: RecordMap, next: RecordMap, ts: number): Change[] {
  const changes: Change[] = [];
  for (const key of new Set([...Object.keys(prev), ...Object.keys(next)])) {
    if (!sameValue(prev[key], next[key])) changes.push({ key, value: next[key] ?? null, ts });
  }
  return changes;
}

// ---------- records → state ----------

const str = (n: number | null) => (n === null ? '' : String(n));

/** Returns a copy of `state` with the given records written into it. */
export function applyChanges(state: LegacyState, changes: Pick<Change, 'key' | 'value'>[]): LegacyState {
  const s: LegacyState = JSON.parse(JSON.stringify(state));
  s.doneMap ??= {};
  s.logMap ??= {};
  s.notesMap ??= {};
  s.sessionsMap ??= {};
  s.timers ??= {};

  for (const { key, value } of changes) {
    if (key.startsWith('r|')) {
      // The store checks each day again as it takes the state (routineFromState):
      // one it can't read is dropped, a newer version's is kept read-only.
      const day = key.slice(2);
      if (!DAY_ID.test(day) || (value !== null && !hasSlots(value))) continue;
      const routine: SyncedRoutine = s.routine?.v === 1 && isPlainObject(s.routine.days) ? s.routine : { v: 1, days: {} };
      if (routine.newer) delete routine.newer[day];
      if (value !== null) routine.days[day] = value;
      else delete routine.days[day];
      s.routine = routine;
      continue;
    }
    if (key.startsWith('x|')) {
      // The store checks each definition again as it takes the state (customFromState).
      const id = key.slice(2);
      if (!isOwnId(id) || (value !== null && !hasName(value))) continue;
      const custom: SyncedCustom = s.custom?.v === 1 && isPlainObject(s.custom.items) ? s.custom : { v: 1, items: {} };
      if (custom.newer) delete custom.newer[id];
      if (value !== null) custom.items[id] = value;
      else delete custom.items[id];
      s.custom = custom;
      continue;
    }
    const [kind, a, b, c] = key.split('|');
    if (kind === 'c') {
      if (value === true) s.doneMap[`${a}-set${b}`] = true;
      else delete s.doneMap[`${a}-set${b}`];
    } else if (kind === 'l') {
      if (value && typeof value === 'object' && 'w' in value) {
        ((s.logMap[a] ??= {})[b] ??= {})[c] = { w: str(value.w), r: str(value.r), rir: str(value.rir), pr: value.pr };
      } else if (s.logMap[a]?.[b]) {
        delete s.logMap[a][b][c];
        if (!Object.keys(s.logMap[a][b]).length) delete s.logMap[a][b];
        if (!Object.keys(s.logMap[a]).length) delete s.logMap[a];
      }
    } else if (kind === 'n') {
      if (typeof value === 'string' && value) (s.notesMap[a] ??= {})[b] = value;
      else if (s.notesMap[a]) {
        delete s.notesMap[a][b];
        if (!Object.keys(s.notesMap[a]).length) delete s.notesMap[a];
      }
    } else if (kind === 'd') {
      if (typeof value === 'number' && value > 0) s.sessionsMap[a] = value;
      else delete s.sessionsMap[a];
    } else if (kind === 't') {
      if (typeof value === 'number' && value > 0) s.timers[a] = value;
      else delete s.timers[a];
    } else if (kind === 's') {
      if (value && typeof value === 'object' && 'mesocycleWeek' in value) s.prefs = normalizePrefs(value);
    }
  }
  return s;
}

export function emptyState(prefs?: Partial<LegacyPrefs>): LegacyState {
  return { doneMap: {}, logMap: {}, notesMap: {}, sessionsMap: {}, timers: {}, prefs: normalizePrefs(prefs) };
}

// ---------- workout timers ----------

/**
 * The app forgets a workout timer this old on its next load: it was left
 * running, it isn't a live session (scripts: SESSION_TIMER_STALE_MS).
 */
export const TIMER_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export const isStaleTimer = (key: string, value: RecordValue | null | undefined, now: number) =>
  key.startsWith('t|') && typeof value === 'number' && now - value >= TIMER_MAX_AGE_MS;

/**
 * Leaves out timers too old to be a live session. Sync compares snapshots
 * with these removed, so an old timer quietly expiring on one device is
 * never mistaken for a reset (which would cancel a session that has just
 * been started on another device).
 */
export function withoutStaleTimers(records: RecordMap, now: number): RecordMap {
  const out: RecordMap = {};
  for (const [key, value] of Object.entries(records)) if (!isStaleTimer(key, value, now)) out[key] = value;
  return out;
}

/**
 * Moves workout timer starts by `ms`. On a device a start is on that
 * device's own clock (the app times the session with it); in the account
 * it's on the server's, so every device reads the same moment. Sync adds the
 * device's clock offset on the way out and takes it off on the way in.
 */
export function shiftTimerStarts<T extends Pick<Change, 'key' | 'value'>>(changes: T[], ms: number): T[] {
  if (!ms) return changes;
  return changes.map(c => (c.key.startsWith('t|') && typeof c.value === 'number' ? { ...c, value: c.value + ms } : c));
}

// ---------- records ↔ database rows ----------

export interface PushPayload {
  checks: { exercise_key: string; set_idx: number; checked: boolean; ts: string }[];
  logs: {
    exercise_key: string; log_date: string; set_idx: number;
    weight: number | null; reps: number | null; rir: number | null; is_pr: boolean; ts: string;
  }[];
  notes: { exercise_key: string; note_date: string; body: string; ts: string }[];
  days: { day: string; sets: number; ts: string }[];
  /** started_at null = that day's timer was reset. */
  timers: { day_id: string; started_at: string | null; ts: string }[];
  /** plan null = that day was reset to the protocol. Only for a database with 0009 (SyncEngine). */
  routine_days?: { day_id: string; plan: RoutineDayValue | null; ts: string }[];
  /** def null = that exercise was removed. Only for a database with 0010 (SyncEngine). */
  custom_exercises?: { exercise_id: string; def: CustomExerciseValue | null; ts: string }[];
  settings?: {
    auto_rest: boolean; voice_announcements: boolean; high_contrast: boolean; mesocycle_week: number;
    weight_unit: WeightUnit; ts: string;
  };
}

export interface PullResult {
  server_time: string;
  checks: PushPayload['checks'];
  logs: PushPayload['logs'];
  notes: PushPayload['notes'];
  days: PushPayload['days'];
  /** Missing from a database that hasn't had 0005_session_timers.sql yet. */
  timers?: PushPayload['timers'];
  /** Missing from a database that hasn't had 0009_routine_days.sql yet. */
  routine_days?: { day_id: string; plan: unknown; ts: string }[];
  /** Missing from a database that hasn't had 0010_open_exercises.sql yet. */
  custom_exercises?: { exercise_id: string; def: unknown; ts: string }[];
  settings: PushPayload['settings'] | null;
}

const iso = (ms: number) => new Date(ms).toISOString();

export function toPushPayload(changes: Change[]): PushPayload {
  const p: PushPayload = { checks: [], logs: [], notes: [], days: [], timers: [] };
  for (const { key, value, ts } of changes) {
    const [kind, a, b, c] = key.split('|');
    if (kind === 'c') {
      p.checks.push({ exercise_key: a, set_idx: Number(b), checked: value === true, ts: iso(ts) });
    } else if (kind === 'l') {
      const v = value && typeof value === 'object' && 'w' in value ? value : null;
      p.logs.push({
        exercise_key: a, log_date: b, set_idx: Number(c),
        weight: v?.w ?? null, reps: v?.r ?? null, rir: v?.rir ?? null, is_pr: v?.pr ?? false, ts: iso(ts),
      });
    } else if (kind === 'n') {
      p.notes.push({ exercise_key: a, note_date: b, body: typeof value === 'string' ? value : '', ts: iso(ts) });
    } else if (kind === 'd') {
      p.days.push({ day: a, sets: typeof value === 'number' ? value : 0, ts: iso(ts) });
    } else if (kind === 't') {
      p.timers.push({ day_id: a, started_at: typeof value === 'number' ? iso(value) : null, ts: iso(ts) });
    } else if (kind === 'r' && DAY_ID.test(a) && (value === null || canUploadDay(value))) {
      (p.routine_days ??= []).push({ day_id: a, plan: value, ts: iso(ts) });
    } else if (kind === 'x' && isOwnId(a) && (value === null || canUploadDef(value))) {
      (p.custom_exercises ??= []).push({ exercise_id: a, def: value, ts: iso(ts) });
    } else if (kind === 's' && value && typeof value === 'object' && 'mesocycleWeek' in value) {
      p.settings = {
        auto_rest: value.autoRest, voice_announcements: value.audio,
        high_contrast: value.highContrast, mesocycle_week: value.mesocycleWeek, weight_unit: value.unit, ts: iso(ts),
      };
    }
  }
  return p;
}

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Converts a sync_pull result back into records ("tombstone" rows become value: null). */
export function fromPullResult(r: PullResult): Change[] {
  const out: Change[] = [];
  const ms = (t: string) => Date.parse(t) || 0;
  for (const x of r.checks ?? []) {
    out.push({ key: `c|${x.exercise_key}|${x.set_idx}`, value: x.checked ? true : null, ts: ms(x.ts) });
  }
  for (const x of r.logs ?? []) {
    const v = normalizeLog({ w: num(x.weight), r: num(x.reps), rir: num(x.rir), pr: x.is_pr });
    out.push({ key: `l|${x.exercise_key}|${x.log_date}|${x.set_idx}`, value: v ?? null, ts: ms(x.ts) });
  }
  for (const x of r.notes ?? []) {
    out.push({ key: `n|${x.exercise_key}|${x.note_date}`, value: x.body ? x.body : null, ts: ms(x.ts) });
  }
  for (const x of r.days ?? []) {
    out.push({ key: `d|${x.day}`, value: x.sets > 0 ? x.sets : null, ts: ms(x.ts) });
  }
  for (const x of r.timers ?? []) {
    const start = x.started_at ? Date.parse(x.started_at) : NaN;
    out.push({ key: `t|${x.day_id}`, value: start > 0 ? start : null, ts: ms(x.ts) });
  }
  for (const x of r.routine_days ?? []) {
    // The server has already stored it. Our upload budget doesn't apply to reads.
    if (!DAY_ID.test(x.day_id) || (x.plan !== null && !hasSlots(x.plan))) continue;
    out.push({ key: `r|${x.day_id}`, value: x.plan, ts: ms(x.ts) });
  }
  for (const x of r.custom_exercises ?? []) {
    if (!isOwnId(x.exercise_id) || (x.def !== null && !hasName(x.def))) continue;
    out.push({ key: `x|${x.exercise_id}`, value: x.def as CustomExerciseValue | null, ts: ms(x.ts) });
  }
  if (r.settings) {
    out.push({
      key: 's',
      value: normalizePrefs({
        autoRest: r.settings.auto_rest, audio: r.settings.voice_announcements,
        highContrast: r.settings.high_contrast, mesocycleWeek: r.settings.mesocycle_week,
        unit: r.settings.weight_unit,
      }),
      ts: ms(r.settings.ts),
    });
  }
  return out;
}

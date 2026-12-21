/**
 * Backup files: "Export Backup" writes one, "Import Backup" reads one back.
 *
 * Every format the app has ever exported still imports:
 *   - the oldest: a bare doneMap, {"push-a1-set1": true, …}, with no wrapper
 *   - {app, exportedAt, doneMap}                                  (July 2026)
 *   - … plus logMap, notesMap, sessionsMap                        (August 2026)
 *   - schemaVersion 2, plus preferences {autoRestEnabled, audioEnabled}
 *   - schemaVersion 3: notes are dated; preferences add weightUnit
 *   - … plus routine, the lifter's edited days, with its own v (December 2026).
 *     schemaVersion stays 3: the store reads it as "logs and notes are dated"
 *   - … plus customExercises, the exercises the lifter made, with its own v
 *     (Phase 2). Older versions ignore it, like any section they don't know
 *   - logs saved before they were dated ({set: entry} per exercise) and
 *     undated notes (one string per exercise) are filed under today
 *
 * Importing checks the whole file before anything changes. Entries that are
 * malformed, out of range, or for slots (ticks) that don't exist are dropped;
 * the rest of the file still imports. Logs and notes are kept for every
 * exercise this version knows, and for any well-formed library slug or own
 * exercise ID it doesn't (a newer version's library): they wait, unseen,
 * until the app knows that exercise. Keys shaped like the protocol's that
 * aren't one of its exercises (push-a9 is a slot) are dropped, as before. That includes the daily set
 * counts (sessionsMap) and the preferences: only real days with whole counts,
 * and only the known settings with the right kind of value. A section that
 * isn't an object at all (a list, a number) counts as missing.
 *
 * A routine section is read as strictly as hb_routine_v1 (overrides.ts): a
 * malformed day is dropped and follows the protocol, and the file's ticks
 * are kept only for slots in the file's own routine. A file without one
 * leaves the current routine as it is.
 *
 * Own exercises are read as strictly as hb_custom_exercises_v1 (custom.ts)
 * and added to the lifter's: importing never takes one away (a log may be
 * filed under it), and the file's own wins where both have the same ID.
 * The routine section is read knowing the file's own exercises.
 */
import { isOpenId } from '../exerciseIds';
import { mergeCustom, NO_CUSTOM, readCustom, savedCustom, type CustomExercises } from '../routine/custom';
import { pageDirectory, withCustom, type ExerciseDirectory } from '../routine/directory';
import { editedDayCount, readRoutine, resolveRoutine, savedRoutine, type RoutineOverrides } from '../routine/overrides';
import { slotKeysOf } from '../routine/routine';
import { isCalendarDateKey, isDateKey } from './dates';
import type { DoneMap, LogEntry, LogMap, NotesMap, SessionsMap, TrainingState, WeightUnit } from './types';

export const BACKUP_APP = 'hypertrophy-blueprint';
export const SCHEMA_VERSION = 3;
/** A workout log has no reason to be anywhere near this. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
/** The most sets one day can count: the database's own limit (daily_set_counts, migration 0002), far past any session. */
export const MAX_DAILY_SETS = 2000;

export interface BackupPreferences {
  autoRestEnabled: boolean;
  audioEnabled: boolean;
  weightUnit: WeightUnit;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: string;
  doneMap: DoneMap;
  logMap: LogMap;
  notesMap: NotesMap;
  sessionsMap: SessionsMap;
  preferences: BackupPreferences;
  /** The lifter's edited days ({"v": 1, "days": {}} for the protocol). Older versions ignore it. */
  routine: ReturnType<typeof savedRoutine>;
  /** The exercises the lifter made ({"v": 1, "items": {}} for none). Older versions ignore it. */
  customExercises: ReturnType<typeof savedCustom>;
}

/** The file "Export Backup" saves (pretty-printed JSON, the same field order as ever). */
export function buildBackup(state: TrainingState, now: Date): BackupFile {
  return {
    app: BACKUP_APP,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    doneMap: state.doneMap,
    logMap: state.logMap,
    notesMap: state.notesMap,
    sessionsMap: state.sessionsMap,
    preferences: { autoRestEnabled: state.prefs.autoRest, audioEnabled: state.prefs.audio, weightUnit: state.prefs.unit },
    routine: savedRoutine(state.routine),
    customExercises: savedCustom(state.custom),
  };
}

export const backupFileName = (today: string) => `ecorche-backup-${today}.json`;

// ---------- reading old shapes ----------

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
/** An object with named entries: not a list. */
const isRecord = (v: unknown): v is Record<string, unknown> => isObject(v) && !Array.isArray(v);

/**
 * Logs saved before they were dated ({set: entry} per exercise) are filed
 * under `today`. An exercise with any date key is already dated; its bad keys
 * are dropped later by cleanLogMap. (The old app wrapped it whole under today,
 * as junk sets named after dates, and the page then failed to draw them.)
 */
export function datedLogs(map: Record<string, unknown>, today: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [ex, entry] of Object.entries(map)) {
    const keys = isObject(entry) ? Object.keys(entry) : [];
    out[ex] = keys.length && !keys.some(isDateKey) ? { [today]: entry } : entry;
  }
  return out;
}

/** Undated notes (one string per exercise) are filed under `today`; anything else that isn't an object becomes {}. */
export function datedNotes(map: Record<string, unknown>, today: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [ex, entry] of Object.entries(map)) {
    if (typeof entry === 'string') out[ex] = entry ? { [today]: entry } : {};
    else out[ex] = isObject(entry) ? entry : {};
  }
  return out;
}

// ---------- cleaning ----------

const UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];

/** True if any key (to 7 levels deep) could tamper with object prototypes. */
export function hasUnsafeKeys(value: unknown, depth = 0): boolean {
  if (depth > 6 || !isObject(value)) return false;
  return Object.keys(value).some((k) => UNSAFE_KEYS.includes(k) || hasUnsafeKeys(value[k], depth + 1));
}

/** Blank, or a number from 0 to `max`. Text such as "100" stays as it was saved. */
function inRange(v: unknown, max: number): boolean {
  if (v === '' || v == null) return true;
  const n = parseFloat(String(v));
  return Number.isFinite(n) && n >= 0 && n <= max;
}

/** Keeps ticks (=== true) for slots in the routine. Set numbers aren't checked: old ticks for removed sets are harmless. */
export function cleanDoneMap(raw: Record<string, unknown>, slots: ReadonlySet<string>): DoneMap {
  const clean: DoneMap = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value === true && slots.has(key.replace(/-set[^-]+$/, ''))) clean[key] = true;
  }
  return clean;
}

/** Logs and notes can be filed under it: a known exercise, or a newer version's library slug or own exercise. */
const fileable = (ex: string, exercises: ReadonlySet<string>) => exercises.has(ex) || isOpenId(ex);

/**
 * Keeps entries with weight 0–2000, reps 0–100 and RIR 0–20 (each may be
 * blank), on dated keys and numbered sets, for known exercises (and
 * well-formed library slugs and own exercise IDs).
 */
export function cleanLogMap(raw: Record<string, unknown>, exercises: ReadonlySet<string>): LogMap {
  const clean: LogMap = {};
  for (const [ex, dates] of Object.entries(raw)) {
    if (!fileable(ex, exercises) || !isObject(dates)) continue;
    const cleanDates: LogMap[string] = {};
    for (const [date, sets] of Object.entries(dates)) {
      if (!isDateKey(date) || !isObject(sets)) continue;
      const cleanSets: Record<string, LogEntry> = {};
      for (const [idx, s] of Object.entries(sets)) {
        // The old app didn't check set numbers; the app never wrote anything else.
        if (!/^\d+$/.test(idx) || !isObject(s)) continue;
        if (inRange(s.w, 2000) && inRange(s.r, 100) && inRange(s.rir, 20)) {
          cleanSets[idx] = { w: s.w as LogEntry['w'], r: s.r as LogEntry['r'], rir: s.rir as LogEntry['rir'], pr: s.pr === true };
        }
      }
      if (Object.keys(cleanSets).length) cleanDates[date] = cleanSets;
    }
    if (Object.keys(cleanDates).length) clean[ex] = cleanDates;
  }
  return clean;
}

/** Keeps non-empty text notes (cut to 2,000 characters) on dated keys, for known exercises (and well-formed new IDs). */
export function cleanNotesMap(raw: Record<string, unknown>, exercises: ReadonlySet<string>): NotesMap {
  const clean: NotesMap = {};
  for (const [ex, dates] of Object.entries(raw)) {
    if (!fileable(ex, exercises) || !isObject(dates)) continue;
    const cleanDates: Record<string, string> = {};
    for (const [date, text] of Object.entries(dates)) {
      if (isDateKey(date) && typeof text === 'string' && text) cleanDates[date] = text.slice(0, 2000);
    }
    if (Object.keys(cleanDates).length) clean[ex] = cleanDates;
  }
  return clean;
}

/**
 * Keeps the sets ticked each day (View History's counts): whole numbers from
 * 1 to MAX_DAILY_SETS, on days that exist. The app only ever saved those;
 * anything else (text, fractions, 0 or less, "2026-02-30") would draw nonsense
 * in View History and be refused by sync.
 */
export function cleanSessionsMap(raw: Record<string, unknown>): SessionsMap {
  const clean: SessionsMap = {};
  for (const [date, sets] of Object.entries(raw)) {
    if (isCalendarDateKey(date) && typeof sets === 'number' && Number.isInteger(sets) && sets >= 1 && sets <= MAX_DAILY_SETS) {
      clean[date] = sets;
    }
  }
  return clean;
}

/**
 * Keeps the settings a backup can carry, each only with the right kind of
 * value: auto-rest and voice on or off, kg or lb. Anything else is dropped,
 * and the setting on this device stays as it is. null when nothing is left.
 */
export function cleanPreferences(raw: Record<string, unknown>): Partial<BackupPreferences> | null {
  const clean: Partial<BackupPreferences> = {};
  if (typeof raw.autoRestEnabled === 'boolean') clean.autoRestEnabled = raw.autoRestEnabled;
  if (typeof raw.audioEnabled === 'boolean') clean.audioEnabled = raw.audioEnabled;
  if (raw.weightUnit === 'kg' || raw.weightUnit === 'lb') clean.weightUnit = raw.weightUnit;
  return Object.keys(clean).length ? clean : null;
}

// ---------- importing ----------

export interface BackupContents {
  /** Always replaced on import. */
  doneMap: DoneMap;
  /** null = the file has none, so the current one is kept. */
  logMap: LogMap | null;
  notesMap: NotesMap | null;
  sessionsMap: SessionsMap | null;
  preferences: Partial<BackupPreferences> | null;
  /** null = the file has none (or not a readable one), so the current routine is kept. */
  routine: RoutineOverrides | null;
  /** null = the file has none: the lifter's own exercises stay as they are. Otherwise added to them. */
  custom: CustomExercises | null;
}

export type ReadResult = { ok: true; contents: BackupContents; summary: string } | { ok: false; reason: 'too-large' | 'not-a-backup' };

/** What a backup's entries can be for. */
export interface KnownKeys {
  /** Every exercise: logs and notes are filed by exercise, in the routine or not. */
  exercises: ReadonlySet<string>;
  /** Every slot in the current routine: ticks are filed by slot. A file with its own routine uses that one's. */
  slots: ReadonlySet<string>;
  /** The exercises a routine section's days can hold (default: the page's); the file's own exercises are added. */
  directory?: ExerciseDirectory;
}

/**
 * Reads a backup file's text. `known` says which exercises and slots exist;
 * `today` files undated logs and notes. Nothing is changed: apply `contents`
 * once the lifter confirms `summary`.
 */
export function readBackup(text: string, known: KnownKeys, today: string, sizeBytes = text.length): ReadResult {
  if (sizeBytes > MAX_IMPORT_BYTES) return { ok: false, reason: 'too-large' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-a-backup' };
  }
  if (hasUnsafeKeys(parsed)) return { ok: false, reason: 'not-a-backup' };
  if (!isObject(parsed)) return { ok: false, reason: 'not-a-backup' };

  const ownBackup = parsed.app === BACKUP_APP;
  const bareDoneMap = !parsed.app && Object.values(parsed).every((v) => typeof v === 'boolean');
  if (!ownBackup && !bareDoneMap) return { ok: false, reason: 'not-a-backup' };

  const done = ownBackup ? parsed.doneMap : parsed;
  if (!isObject(done)) return { ok: false, reason: 'not-a-backup' };

  const section = (k: string) => (ownBackup && isRecord(parsed[k]) ? parsed[k] : null);
  const logs = section('logMap');
  const notes = section('notesMap');
  const sessions = section('sessionsMap');
  const preferences = section('preferences');
  const custom = readCustom(section('customExercises'))?.custom ?? null;
  const dir = withCustom(known.directory ?? pageDirectory(), custom ?? NO_CUSTOM);
  const routine = readRoutine(section('routine'), dir)?.routine ?? null;
  const contents: BackupContents = {
    doneMap: cleanDoneMap(done, routine ? slotKeysOf(resolveRoutine(routine, dir)) : known.slots),
    logMap: logs && cleanLogMap(datedLogs(logs, today), known.exercises),
    notesMap: notes && cleanNotesMap(datedNotes(notes, today), known.exercises),
    sessionsMap: sessions && cleanSessionsMap(sessions),
    preferences: preferences && cleanPreferences(preferences),
    routine,
    custom,
  };
  return { ok: true, contents, summary: importSummary(contents) };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "This backup contains 3 completed sets, 2 logged entries across 1 exercise, … Continue?" */
export function importSummary(c: BackupContents): string {
  const parts = [plural(Object.keys(c.doneMap).length, 'completed set', 'completed sets')];
  const logged = Object.values(c.logMap ?? {}).reduce((n, dates) => n + Object.values(dates).reduce((m, sets) => m + Object.keys(sets).length, 0), 0);
  if (logged) {
    parts.push(`${plural(logged, 'logged entry', 'logged entries')} across ${plural(Object.keys(c.logMap ?? {}).length, 'exercise', 'exercises')}`);
  }
  const notes = Object.values(c.notesMap ?? {}).reduce((n, dates) => n + Object.keys(dates).length, 0);
  if (notes) parts.push(plural(notes, 'note', 'notes'));
  if (c.preferences) parts.push('your saved preferences');
  const edited = c.routine ? editedDayCount(c.routine) : 0;
  if (edited) parts.push(`your routine (${plural(edited, 'edited day', 'edited days')})`);
  const own = c.custom ? Object.keys(c.custom.items).length + Object.keys(c.custom.newer ?? {}).length : 0;
  if (own) parts.push(plural(own, 'exercise you made', 'exercises you made'));
  return `This backup contains ${parts.join(', ')}. Importing will replace your current progress with this data — this can't be undone. Continue?`;
}

/** The state after importing: the doneMap is replaced, the other maps and the routine only if the file has them; known preferences are applied. */
export function applyBackup(state: TrainingState, c: BackupContents): TrainingState {
  const p = c.preferences;
  return {
    ...state,
    doneMap: c.doneMap,
    logMap: c.logMap ?? state.logMap,
    notesMap: c.notesMap ?? state.notesMap,
    sessionsMap: c.sessionsMap ?? state.sessionsMap,
    routine: c.routine ?? state.routine,
    custom: c.custom ? mergeCustom(state.custom, c.custom) : state.custom,
    prefs: {
      ...state.prefs,
      ...(typeof p?.autoRestEnabled === 'boolean' && { autoRest: p.autoRestEnabled }),
      ...(typeof p?.audioEnabled === 'boolean' && { audio: p.audioEnabled }),
      ...((p?.weightUnit === 'kg' || p?.weightUnit === 'lb') && { unit: p.weightUnit }),
    },
  };
}

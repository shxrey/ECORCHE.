/**
 * The training data, exactly as the app saves it today (in localStorage and in
 * backup files). The sync engine's model defines the shapes; this file gives
 * them the names the rebuilt app uses.
 *
 *   doneMap      "legs-a1-set2" → true                      ticked set dots, this training week
 *   logMap       exercise → "YYYY-MM-DD" → set → entry     weight (kg), reps, RIR, PR flag
 *   notesMap     exercise → "YYYY-MM-DD" → text
 *   sessionsMap  "YYYY-MM-DD" → sets ticked that day        drives View History
 *   timers       "legsA" → start time (ms)                  running workout timers
 *   prefs        auto-rest, voice, high contrast, training week, kg/lb
 *   routine      the lifter's edited days (empty: the protocol)
 *
 * Saved values keep the types they were typed with (usually strings such as
 * "102.5"), because old backups and synced rows depend on them.
 */
import type { RoutineOverrides } from '../routine/overrides';
import type { LegacyLogEntry, LegacyPrefs, LegacyState, WeightUnit } from '../sync/model';

export type { WeightUnit };
export type LogEntry = LegacyLogEntry;
export type Prefs = LegacyPrefs;
/**
 * Sync's shapes, plus the lifter's routine (`hb_routine_v1`): the days
 * they've edited (src/lib/routine/overrides.ts). Sync passes the routine
 * through untouched until it syncs it (docs/custom-routines.md, PR 5).
 */
export type TrainingState = LegacyState & { routine: RoutineOverrides };

export type DoneMap = TrainingState['doneMap'];
export type LogMap = TrainingState['logMap'];
export type NotesMap = TrainingState['notesMap'];
export type SessionsMap = TrainingState['sessionsMap'];

/** One exercise's log: date → set index → entry. */
export type ExerciseLog = LogMap[string];
/** One day's sets for one exercise: set index → entry. */
export type DayLog = ExerciseLog[string];

/** A saved or typed weight: kg as text or a number; blank is '' or null. */
export type WeightValue = string | number | null | undefined;

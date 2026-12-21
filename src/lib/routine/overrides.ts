/**
 * The lifter's routine as it's saved (docs/custom-routines.md, "The model"):
 * only the days they've edited, each a list of slots with their exercise,
 * sets, reps and RIR. A day that isn't here follows the protocol.
 *
 * Saved in localStorage (hb_routine_v1) and in backups as
 * {"v": 1, "days": {"pushA": {"v": 1, "slots": [...]}}}. Reading it is
 * strict, as with every saved section:
 * - a day this version understands is used;
 * - a day saved by a newer version (a higher `v`, or an exercise this
 *   version doesn't know) is kept exactly as it was, and shown read-only;
 * - anything else about a day (wrong types, a slot key from another day,
 *   the same exercise twice, too many sets) drops that day, which then
 *   follows the protocol. The other days still count.
 *
 * Which exercises a version knows is its exercise directory (directory.ts):
 * the protocol's on the long page, the bigger library and the lifter's own
 * on the app pages. Every function here takes one, by default the page's.
 */
import type { DayId, DetailBlock, Exercise, SetDot } from '@/content/types';
import { isExerciseId } from '@/lib/exerciseIds';
import { pageDirectory, type ExerciseDirectory } from './directory';
import { PROTOCOL, type ExerciseId, type Routine, type RoutineDay, type RoutineSlot, type SlotKey } from './routine';

/** One place in an edited day. */
export interface SlotPlan {
  slot: SlotKey;
  exercise: ExerciseId;
  /** 1–12, the database's limit. */
  sets: number;
  /** The Reps pill's text: "8-10", "15-20+", "To Fail". */
  reps: string;
  /** The RIR pill's text: "1-2", "0", "FAILURE". */
  rir: string;
}

/** One edited day. */
export interface DayPlan {
  v: 1;
  /** 1–20 slots, in order. */
  slots: SlotPlan[];
}

/** The lifter's routine: the protocol, plus the days they've edited. */
export interface RoutineOverrides {
  v: 1;
  days: Partial<Record<DayId, DayPlan>>;
  /** Days saved by a newer version of the app, exactly as saved: never edited or overwritten here. */
  newer?: Partial<Record<DayId, unknown>>;
}

export const MAX_SETS = 12;
export const MAX_SLOTS = 20;
/** Slot numbers stop at 99: the database's rule for exercise keys ("push-a99"). */
export const MAX_SLOT_NUMBER = 99;

/** Nobody has edited anything: the protocol. */
export const NO_EDITS: RoutineOverrides = Object.freeze({ v: 1, days: Object.freeze({}) }) as RoutineOverrides;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const DAY_IDS = PROTOCOL.days.map((day) => day.id);
const isDayId = (id: string): id is DayId => (DAY_IDS as string[]).includes(id);

/** "push-a" for Push A: every slot on the day starts with it. */
export function slotPrefix(dayId: DayId): string {
  const day = PROTOCOL.days.find((d) => d.id === dayId)!;
  return `${day.group}-${day.letter.toLowerCase()}`;
}

/** The slot's number on its day ("push-a12" → 12), or null if the key isn't one of that day's. */
export function slotNumber(dayId: DayId, key: string): number | null {
  const m = /^([a-z]+-[a-z])([1-9][0-9]?)$/.exec(key);
  return m && m[1] === slotPrefix(dayId) ? Number(m[2]) : null;
}

/** A rep range ("8-10", "15-20+", "12") or "To Fail". */
export function isReps(text: string): boolean {
  if (text === 'To Fail') return true;
  const m = /^(\d{1,2})(?:-(\d{1,2}))?\+?$/.exec(text);
  if (!m) return false;
  const low = Number(m[1]);
  const high = m[2] ? Number(m[2]) : low;
  return low >= 1 && low <= high && high <= 50;
}

/** An RIR from 0 to 5 ("1", "1-2") or "FAILURE". */
export function isRir(text: string): boolean {
  if (text === 'FAILURE') return true;
  const m = /^([0-5])(?:-([0-5]))?$/.exec(text);
  return !!m && (!m[2] || Number(m[1]) <= Number(m[2]));
}

export const isSets = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= MAX_SETS;

/** Whether an exercise's sets can be changed: only a plain one's (Rule 4). Unknown exercises can't. */
export const isPlain = (id: ExerciseId, dir: ExerciseDirectory = pageDirectory()) => dir.facts(id)?.structure === 'plain';

export type DayCheck = { kind: 'plan'; plan: DayPlan } | { kind: 'newer' } | { kind: 'bad' };

/**
 * Reads one saved day of `dayId`. An exercise that isn't in `dir` but has
 * the shape of an exercise ID (a library slug or a lifter's own,
 * "u-7k2m9x4q") makes it a newer version's: kept as it is, read-only.
 */
export function checkDay(dayId: DayId, raw: unknown, dir: ExerciseDirectory = pageDirectory()): DayCheck {
  if (!isRecord(raw)) return { kind: 'bad' };
  if (typeof raw.v === 'number' && Number.isInteger(raw.v) && raw.v > 1) return { kind: 'newer' };
  if (raw.v !== 1 || !Array.isArray(raw.slots) || raw.slots.length < 1 || raw.slots.length > MAX_SLOTS) return { kind: 'bad' };

  const slots: SlotPlan[] = [];
  let newer = false;
  for (const s of raw.slots) {
    if (!isRecord(s) || typeof s.slot !== 'string' || typeof s.exercise !== 'string' || typeof s.reps !== 'string' || typeof s.rir !== 'string') {
      return { kind: 'bad' };
    }
    if (slotNumber(dayId, s.slot) === null || !isSets(s.sets)) return { kind: 'bad' };
    if (slots.some((other) => other.slot === s.slot || other.exercise === s.exercise)) return { kind: 'bad' };
    if (!dir.get(s.exercise)) {
      if (!isExerciseId(s.exercise)) return { kind: 'bad' };
      newer = true;
    } else if (isPlain(s.exercise, dir) && (!isReps(s.reps) || !isRir(s.rir))) {
      // A pill format this version doesn't know.
      newer = true;
    }
    slots.push({ slot: s.slot, exercise: s.exercise, sets: s.sets, reps: s.reps, rir: s.rir });
  }
  return newer ? { kind: 'newer' } : { kind: 'plan', plan: { v: 1, slots } };
}

/**
 * Reads a saved routine (hb_routine_v1, or a backup's `routine`). null when
 * it isn't one at all; `dropped` lists the days left out as malformed. Days
 * with ids this version doesn't know are left out too.
 */
export function readRoutine(raw: unknown, dir: ExerciseDirectory = pageDirectory()): { routine: RoutineOverrides; dropped: string[] } | null {
  if (!isRecord(raw) || raw.v !== 1 || !isRecord(raw.days)) return null;
  const days: RoutineOverrides['days'] = {};
  const newer: NonNullable<RoutineOverrides['newer']> = {};
  const dropped: string[] = [];
  for (const [id, value] of Object.entries(raw.days)) {
    if (!isDayId(id)) {
      dropped.push(id);
      continue;
    }
    const check = checkDay(id, value, dir);
    if (check.kind === 'plan') days[id] = check.plan;
    else if (check.kind === 'newer') newer[id] = value;
    else dropped.push(id);
  }
  return { routine: Object.keys(newer).length ? { v: 1, days, newer } : { v: 1, days }, dropped };
}

/** The routine as it's saved: newer versions' days exactly as they came. */
export function savedRoutine(routine: RoutineOverrides): { v: 1; days: Record<string, unknown> } {
  return { v: 1, days: { ...routine.newer, ...routine.days } };
}

/**
 * The routine in a state sync hands back (the store's own, copied), checked
 * again. Anything else, or none at all (another account's blank start), is
 * no edits.
 */
export function routineFromState(value: unknown, dir: ExerciseDirectory = pageDirectory()): RoutineOverrides {
  if (!isRecord(value) || value.v !== 1 || !isRecord(value.days)) return NO_EDITS;
  return readRoutine(savedRoutine(value as unknown as RoutineOverrides), dir)?.routine ?? NO_EDITS;
}

/** How many days the lifter has changed (their own and newer versions'). */
export const editedDayCount = (routine: RoutineOverrides) => Object.keys(routine.days).length + Object.keys(routine.newer ?? {}).length;

// ---------- the protocol as plans ----------

/** An exercise's own prescription (from its pills), in the slot `slot`. */
export function protocolSlot(slot: SlotKey, ex: Exercise): SlotPlan {
  return { slot, exercise: ex.key, sets: ex.setDots.length, reps: ex.reps, rir: ex.rir };
}

/** A protocol day as a plan: where an edit to an untouched day starts. */
export function protocolPlan(dayId: DayId): DayPlan {
  const day = PROTOCOL.days.find((d) => d.id === dayId)!;
  return { v: 1, slots: day.slots.map((slot) => protocolSlot(slot.key, slot.ex)) };
}

// ---------- resolving ----------

const numberedDots = (sets: number): SetDot[] => Array.from({ length: sets }, (_, i) => ({ idx: String(i + 1), label: String(i + 1) }));
const withoutIntensity = (blocks: DetailBlock[]): DetailBlock[] =>
  blocks.map((block) => ({ ...block, items: block.items.filter((item) => item.kind !== 'intensity') }));

/**
 * One slot, ready to draw: the exercise's content with the slot's number and
 * prescription. A structured exercise always keeps its own set pattern. Once
 * the lifter changes a prescription, its red "Peak Intensity" label and the
 * cues' "Intensity: …" lines are dropped: they describe the protocol's.
 */
export function resolveSlot(plan: SlotPlan, number: number, dir: ExerciseDirectory = pageDirectory()): RoutineSlot {
  const base = dir.get(plan.exercise)!;
  const own = !isPlain(plan.exercise, dir) || (plan.sets === base.setDots.length && plan.reps === base.reps && plan.rir === base.rir);
  if (own) return { key: plan.slot, ex: number === base.number ? base : { ...base, number } };
  return {
    key: plan.slot,
    ex: {
      ...base,
      number,
      nameSuffix: base.nameSuffix?.tone === 'danger' ? null : base.nameSuffix,
      sets: String(plan.sets),
      reps: plan.reps,
      rir: plan.rir,
      pillVariant: plan.rir === 'FAILURE' ? 'danger' : null,
      setDots: numberedDots(plan.sets),
      blocks: withoutIntensity(base.blocks),
    },
  };
}

function resolveDay(day: RoutineDay, plan: DayPlan, dir: ExerciseDirectory): RoutineDay {
  const slots = plan.slots.map((slot, i) => resolveSlot(slot, i + 1, dir));
  return { ...day, slots, totalSets: slots.reduce((n, slot) => n + slot.ex.setDots.length, 0), edited: true };
}

/**
 * Sets invalidated by a day edit (Rule 6). The store clears their ticks
 * here, and sync clears older ticks another device may still have offline.
 * Missing plans follow the protocol. Never infer changes to a newer format.
 */
export function setsLost(dayId: string, before: unknown, after: unknown, dir: ExerciseDirectory = pageDirectory()): { slot: SlotKey; idx: string }[] {
  const base = PROTOCOL.days.find(day => day.id === dayId);
  if (!base) return [];
  const read = (raw: unknown) => {
    if (raw == null) return base;
    const checked = checkDay(base.id, raw, dir);
    return checked.kind === 'plan' ? resolveDay(base, checked.plan, dir) : null;
  };
  const from = read(before), to = read(after);
  if (!from || !to) return [];
  const next = new Map(to.slots.map(slot => [slot.key, slot.ex]));
  const lost: { slot: SlotKey; idx: string }[] = [];
  for (const { key, ex } of from.slots) {
    const kept = next.get(key);
    for (const { idx } of ex.setDots) {
      if (kept?.key !== ex.key || !kept.setDots.some(dot => dot.idx === idx)) lost.push({ slot: key, idx });
    }
  }
  return lost;
}

/**
 * The routine the pages draw: the protocol, with the lifter's edited days in
 * its place. A newer version's day is drawn as the protocol, read-only. With
 * no edits it's PROTOCOL itself.
 */
export function resolveRoutine(overrides: RoutineOverrides, dir: ExerciseDirectory = pageDirectory()): Routine {
  if (!editedDayCount(overrides)) return PROTOCOL;
  return {
    days: PROTOCOL.days.map((day) => {
      if (overrides.newer?.[day.id] !== undefined) return { ...day, readOnly: true };
      const plan = overrides.days[day.id];
      // (A plan is only ever checked against a directory that has its
      // exercises; one that has since lost one is drawn as a newer version's.)
      return plan ? (plan.slots.every((s) => dir.get(s.exercise)) ? resolveDay(day, plan, dir) : { ...day, readOnly: true }) : day;
    }),
  };
}

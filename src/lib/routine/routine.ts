/**
 * The routine: which exercises each training day holds, with their sets,
 * reps and RIR. The pages read the week from here, not from
 * src/content/program.ts, so a lifter's own routine can take the protocol's
 * place (docs/custom-routines.md). Two kinds of key, kept apart everywhere:
 * - an exercise ID names what you lift. Its logs, notes and history (PRs,
 *   ▲/▼, e1RM) are filed under it, and its Form & science is found by it;
 * - a slot key names a place in a day. This week's ticks ("push-a1-set2")
 *   and the card's ids on the page are filed under it.
 * The protocol's slots and its exercises share the 46 keys ("push-a1" …
 * "legs-b7"), so everything saved so far is already filed under both.
 */
import { days, exerciseByKey, exercises } from '@/content/program';
import type { Day, DayId, Exercise } from '@/content/types';

/** What you lift. Today the protocol's 46 keys. */
export type ExerciseId = string;
/** A place in a day. The protocol's slots keep its keys. */
export type SlotKey = string;

/** One exercise in one day, ready to draw. */
export interface RoutineSlot {
  key: SlotKey;
  /**
   * The exercise in this slot, as its card shows it: the exercise's name,
   * muscles and Form & science, with this slot's number, sets, reps, RIR and
   * set dots. `ex.key` is its exercise ID.
   */
  ex: Exercise;
}

/** One training day: the protocol's words for it, and its slots in order. */
export interface RoutineDay extends Omit<Day, 'id' | 'exerciseKeys'> {
  id: DayId;
  slots: readonly RoutineSlot[];
  /** Every set dot on the day. */
  totalSets: number;
  /** The lifter's own day: it no longer follows the protocol. */
  edited?: true;
  /**
   * Saved by a newer version of the app, which this one can't read. It's
   * drawn as the protocol and can't be edited here ("Update the app to edit
   * this day"), so this version never overwrites it.
   */
  readOnly?: true;
}

export interface Routine {
  /** The six days, in the tracker's order: Push A, Push B, Pull A, Pull B, Legs A, Legs B. */
  days: readonly RoutineDay[];
}

const sum = (slots: readonly RoutineSlot[]) => slots.reduce((n, slot) => n + slot.ex.setDots.length, 0);

function protocolDay({ exerciseKeys, ...day }: Day): RoutineDay {
  const slots = exerciseKeys.map((key) => ({ key, ex: exerciseByKey[key] }));
  return { ...day, id: day.id as DayId, slots, totalSets: sum(slots) };
}

/**
 * ÉCORCHÉ's own program. The long page always draws it, and so does every
 * page for a lifter who hasn't changed a day.
 */
export const PROTOCOL: Routine = { days: days.map(protocolDay) };

/**
 * Every exercise there is. Logs and notes for any of them are kept, in a
 * routine or not: an exercise swapped out keeps its history for when it
 * comes back.
 */
export const EXERCISE_IDS: ReadonlySet<ExerciseId> = new Set(exercises.map((ex) => ex.key));

/**
 * Every exercise a slot can hold, as the protocol prescribes it, in the
 * program's order: what the exercise picker lists. V1: the protocol's 46.
 */
export const LIBRARY_EXERCISES: readonly Exercise[] = exercises;

/** The exercise with this ID, as the protocol prescribes it. */
export function exerciseById(id: ExerciseId): Exercise | undefined {
  return Object.prototype.hasOwnProperty.call(exerciseByKey, id) ? exerciseByKey[id] : undefined;
}

/** The day with this id ("pushA"). */
export function routineDay(routine: Routine, id: string): RoutineDay | undefined {
  return routine.days.find((day) => day.id === id);
}

/** The slot with this key, and the day it's on. */
export function findSlot(routine: Routine, key: string): { day: RoutineDay; slot: RoutineSlot } | undefined {
  for (const day of routine.days) {
    const slot = day.slots.find((s) => s.key === key);
    if (slot) return { day, slot };
  }
  return undefined;
}

/** Every slot in the routine, by key: the places a tick can be. */
export const slotKeysOf = (routine: Routine): ReadonlySet<SlotKey> => new Set(routine.days.flatMap((day) => day.slots.map((slot) => slot.key)));

/** Sets planned for the week. */
export const weekSets = (routine: Routine): number => routine.days.reduce((n, day) => n + day.totalSets, 0);

/** A customised day can be as short as one exercise with one set. */
export function daySummary({ slots, totalSets }: RoutineDay): string {
  return `${slots.length} ${slots.length === 1 ? 'exercise' : 'exercises'} · ${totalSets} ${totalSets === 1 ? 'set' : 'sets'}`;
}

/** Count programmed slots, including a lift programmed on two different days. */
export function routineSummary(routine: Routine): string {
  if (routine.days.some(day => day.readOnly)) return 'Update the app to see your full routine.';
  const count = routine.days.reduce((n, day) => n + day.slots.length, 0);
  return `Your routine: ${count} exercises · ${weekSets(routine)} sets`;
}

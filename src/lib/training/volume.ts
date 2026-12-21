/**
 * Week's sets per muscle, and the Volume section's "N logged so far · last
 * trained …" line. Muscles map to the exercises' muscle tags (the same tags
 * shown on each card), so the two can't drift apart. Planned and ticked sets
 * count every slot in the routine; "last trained" reads the logs, which are
 * filed by exercise.
 */
import type { Exercise, MuscleTag } from '@/content/types';
import type { Routine, RoutineSlot, SlotKey } from '@/lib/routine/routine';
import { formatRecency } from './dates';
import { setKey } from './progress';
import type { DoneMap, LogMap } from './types';

interface MuscleRule {
  /** Tag tones (the .tag-<tone> class) that count. */
  tones: string[];
  /** Front and side delts share one tone; the tag text tells them apart. */
  textIncludes?: string;
}

/** Keyed by the Volume card's muscle name, lower-cased. */
export const MUSCLE_RULES: Record<string, MuscleRule> = {
  chest: { tones: ['chest'] },
  'front delts': { tones: ['delt'], textIncludes: 'front' },
  'lateral delts': { tones: ['delt'], textIncludes: 'side' },
  'rear delts': { tones: ['reardelt'] },
  back: { tones: ['lat', 'midback'] },
  biceps: { tones: ['bicep'] },
  triceps: { tones: ['tri'] },
  'upper traps': { tones: ['trap'] },
  forearms: { tones: ['forearm'] },
  quads: { tones: ['quad'] },
  hamstrings: { tones: ['ham'] },
  glutes: { tones: ['glute'] },
  calves: { tones: ['calf'] },
  'abs / core': { tones: ['core'] },
};

const counts = (tag: MuscleTag, rule: MuscleRule) =>
  rule.tones.includes(tag.tone) && (!rule.textIncludes || tag.label.toLowerCase().includes(rule.textIncludes));

function trains(ex: Exercise, rule: MuscleRule): boolean {
  return ex.tags.some((tag) => counts(tag, rule));
}

/**
 * Week's muscles an exercise counts toward, in the order of its tags. The
 * first is the muscle it's mainly for, which the exercise picker groups by.
 */
export function weekMusclesOf(ex: Exercise): string[] {
  const out: string[] = [];
  for (const tag of ex.tags)
    for (const [muscle, rule] of Object.entries(MUSCLE_RULES)) if (counts(tag, rule) && !out.includes(muscle)) out.push(muscle);
  return out;
}

/** The slots (on all six days, in the week's order) whose exercise counts toward `muscle`; null for a muscle with no rule. */
export function slotsFor(muscle: string, routine: Routine): RoutineSlot[] | null {
  const rule = MUSCLE_RULES[muscle.toLowerCase()];
  return rule ? routine.days.flatMap((day) => day.slots.filter((slot) => trains(slot.ex, rule))) : null;
}

const ticked = (slot: RoutineSlot, done: DoneMap) => slot.ex.setDots.filter((dot) => done[setKey(slot.key, dot.idx)]).length;

/**
 * Every set the week plans for exercises that train `muscle`: what
 * completedSetsFor reaches when the whole week is ticked. It can be more
 * than the Volume card's number, which counts direct sets only (biceps
 * there leave out the pulldowns, forearms the hammer-grip curls).
 */
export function plannedSetsFor(muscle: string, routine: Routine): number | null {
  const list = slotsFor(muscle, routine);
  if (!list) return null;
  return list.reduce((n, slot) => n + slot.ex.setDots.length, 0);
}

/** Ticked sets this training week across every exercise that trains `muscle`. */
export function completedSetsFor(muscle: string, done: DoneMap, routine: Routine): number | null {
  const list = slotsFor(muscle, routine);
  if (!list) return null;
  return list.reduce((n, slot) => n + ticked(slot, done), 0);
}

/** One exercise that works a muscle, with this week's ticked sets: a line of Week's muscle detail. */
export interface ExerciseSets {
  /** the slot it's in: where its link goes */
  slot: SlotKey;
  ex: Exercise;
  /** the day it's on, e.g. "pushA" */
  dayId: string;
  /** "Push A" */
  dayLabel: string;
  done: number;
  total: number;
}

/** The exercises that count toward `muscle`, in the week's order (Push A first), with their sets done this week. */
export function exerciseSetsFor(muscle: string, done: DoneMap, routine: Routine): ExerciseSets[] {
  const rule = MUSCLE_RULES[muscle.toLowerCase()];
  if (!rule) return [];
  return routine.days.flatMap((day) => {
    const dayLabel = `${day.group.charAt(0).toUpperCase()}${day.group.slice(1)} ${day.letter}`;
    return day.slots
      .filter((slot) => trains(slot.ex, rule))
      .map((slot) => ({ slot: slot.key, ex: slot.ex, dayId: day.id, dayLabel, done: ticked(slot, done), total: slot.ex.setDots.length }));
  });
}

/** The weekly hard-set range Learn → Volume calls the growth zone. */
export const GROWTH_ZONE = { min: 10, max: 20 } as const;

/**
 * How brightly Week's figure lights a muscle: `share` is the part of its
 * planned sets done (0–1), `surge` the extra bloom once its sets reach the
 * growth zone (0 below 10 sets, from 0.35 at 10 up to 1 at 20), so heavily
 * trained muscles blaze rather than just fill.
 */
export function muscleGlow(done: number, planned: number): { share: number; surge: number } {
  const share = planned > 0 ? Math.min(1, Math.max(0, done / planned)) : 0;
  const surge = done < GROWTH_ZONE.min ? 0 : Math.min(1, 0.35 + (0.65 * (done - GROWTH_ZONE.min)) / (GROWTH_ZONE.max - GROWTH_ZONE.min));
  return { share, surge };
}

/** The latest date an exercise in the routine that trains `muscle` was logged (logs are the only dated record). */
export function lastTrainedDate(muscle: string, log: LogMap, routine: Routine): string | null {
  let latest: string | null = null;
  for (const slot of slotsFor(muscle, routine) ?? []) {
    for (const date of Object.keys(log[slot.ex.key] ?? {})) if (!latest || date > latest) latest = date;
  }
  return latest;
}

/** "12 logged so far · last trained yesterday". null for a muscle with no rule. */
export function volumeLine(muscle: string, done: DoneMap, log: LogMap, today: string, routine: Routine): string | null {
  const count = completedSetsFor(muscle, done, routine);
  if (count === null) return null;
  const last = lastTrainedDate(muscle, log, routine);
  return `${count} logged so far` + (last ? ` · last trained ${formatRecency(last, today)}` : '');
}

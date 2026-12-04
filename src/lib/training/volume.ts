/**
 * The Volume section's "N logged so far · last trained …" line per muscle.
 * Muscles map to the exercises' muscle tags (the same tags shown on each
 * card), so the two can't drift apart.
 */
import { days, exerciseByKey, exercises } from '@/content/program';
import { formatRecency } from './dates';
import { setKey } from './progress';
import type { DoneMap, LogMap } from './types';
import type { Exercise } from '@/content/types';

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

function trains(ex: Exercise, rule: MuscleRule): boolean {
  return ex.tags.some(
    (tag) => rule.tones.includes(tag.tone) && (!rule.textIncludes || tag.label.toLowerCase().includes(rule.textIncludes)),
  );
}

/** The exercises (all six days) that count toward `muscle`; null for a muscle with no rule. */
export function exercisesFor(muscle: string): Exercise[] | null {
  const rule = MUSCLE_RULES[muscle.toLowerCase()];
  return rule ? exercises.filter((ex) => trains(ex, rule)) : null;
}

/**
 * Every set the week plans for exercises that train `muscle`: what
 * completedSetsFor reaches when the whole week is ticked. It can be more
 * than the Volume card's number, which counts direct sets only (biceps
 * there leave out the pulldowns, forearms the hammer-grip curls).
 */
export function plannedSetsFor(muscle: string): number | null {
  const list = exercisesFor(muscle);
  if (!list) return null;
  return list.reduce((n, ex) => n + ex.setDots.length, 0);
}

/** Ticked sets this training week across every exercise that trains `muscle`. */
export function completedSetsFor(muscle: string, done: DoneMap): number | null {
  const list = exercisesFor(muscle);
  if (!list) return null;
  return list.reduce((n, ex) => n + ex.setDots.filter((dot) => done[setKey(ex.key, dot.idx)]).length, 0);
}

/** One exercise that works a muscle, with this week's ticked sets: a line of Week's muscle detail. */
export interface ExerciseSets {
  ex: Exercise;
  /** the day it's on, e.g. "pushA" */
  dayId: string;
  /** "Push A" */
  dayLabel: string;
  done: number;
  total: number;
}

/** The exercises that count toward `muscle`, in the week's order (Push A first), with their sets done this week. */
export function exerciseSetsFor(muscle: string, done: DoneMap): ExerciseSets[] {
  const counted = new Set((exercisesFor(muscle) ?? []).map((ex) => ex.key));
  const out: ExerciseSets[] = [];
  for (const day of days) {
    const dayLabel = `${day.group.charAt(0).toUpperCase()}${day.group.slice(1)} ${day.letter}`;
    for (const key of day.exerciseKeys) {
      if (!counted.has(key)) continue;
      const ex = exerciseByKey[key];
      out.push({ ex, dayId: day.id, dayLabel, done: ex.setDots.filter((dot) => done[setKey(key, dot.idx)]).length, total: ex.setDots.length });
    }
  }
  return out;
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

/** The latest date anything training `muscle` was logged (logs are the only dated record). */
export function lastTrainedDate(muscle: string, log: LogMap): string | null {
  let latest: string | null = null;
  for (const ex of exercisesFor(muscle) ?? []) {
    for (const date of Object.keys(log[ex.key] ?? {})) if (!latest || date > latest) latest = date;
  }
  return latest;
}

/** "12 logged so far · last trained yesterday". null for a muscle with no rule. */
export function volumeLine(muscle: string, done: DoneMap, log: LogMap, today: string): string | null {
  const count = completedSetsFor(muscle, done);
  if (count === null) return null;
  const last = lastTrainedDate(muscle, log);
  return `${count} logged so far` + (last ? ` · last trained ${formatRecency(last, today)}` : '');
}

/**
 * Links straight to one exercise on Train ("/train#push-a3", from Week's
 * muscle detail): TrainEffects shows the exercise's day and asks for it
 * here; that day's cards open it (TrainingDay) once they're on the page,
 * whichever of the two runs first.
 */
import { days, exerciseByKey } from '@/content/program';
import type { DayLetter, Group } from '@/content/types';

/** "#push-a3" → that exercise and its day; anything else → null. */
export function parseExerciseHash(hash: string): { key: string; group: Group; day: DayLetter } | null {
  const key = hash.replace(/^#/, '').toLowerCase();
  // Own keys only: "#constructor" must not find Object's.
  if (!Object.prototype.hasOwnProperty.call(exerciseByKey, key)) return null;
  const day = days.find((d) => d.exerciseKeys.includes(key));
  return day ? { key, group: day.group as Group, day: day.letter as DayLetter } : null;
}

/** "/train#push-a3" */
export const exerciseHref = (key: string) => `/train#${key}`;

let pending: string | null = null;
const listeners = new Set<() => void>();

/** Asks Train's cards to open `key` (and bring it into view). */
export function requestOpenExercise(key: string): void {
  pending = key;
  for (const listener of [...listeners]) listener();
}

/** The exercise asked for, if it's one of `exerciseKeys` (a day's); taking it clears the request. */
export function takeOpenRequest(exerciseKeys: readonly string[]): string | null {
  if (!pending || !exerciseKeys.includes(pending)) return null;
  const key = pending;
  pending = null;
  return key;
}

export function subscribeOpenRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

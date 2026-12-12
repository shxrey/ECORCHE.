/**
 * Links straight to one exercise on Train ("/train#push-a3", from Week's
 * muscle detail): TrainEffects shows the exercise's day and asks for it
 * here; that day's cards open it (TrainingDay) once they're on the page,
 * whichever of the two runs first. A link names a slot, a place in one day:
 * the same exercise can be on two days.
 */
import type { DayLetter, Group } from '@/content/types';
import { findSlot, type Routine, type SlotKey } from '@/lib/routine/routine';

/** "#push-a3" → that slot and its day; anything else → null. */
export function parseExerciseHash(hash: string, routine: Routine): { key: SlotKey; group: Group; day: DayLetter } | null {
  const key = hash.replace(/^#/, '').toLowerCase();
  const found = findSlot(routine, key);
  return found ? { key, group: found.day.group as Group, day: found.day.letter as DayLetter } : null;
}

/** "/train#push-a3" */
export const exerciseHref = (slot: SlotKey) => `/train#${slot}`;

let pending: SlotKey | null = null;
const listeners = new Set<() => void>();

/** Asks Train's cards to open the card in `slot` (and bring it into view). */
export function requestOpenExercise(slot: SlotKey): void {
  pending = slot;
  for (const listener of [...listeners]) listener();
}

/** The slot asked for, if it's one of `slots` (a day's); taking it clears the request. */
export function takeOpenRequest(slots: readonly SlotKey[]): SlotKey | null {
  if (!pending || !slots.includes(pending)) return null;
  const slot = pending;
  pending = null;
  return slot;
}

export function subscribeOpenRequest(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Editing one day's plan (docs/custom-routines.md, "Rules"). Pure: the store
 * saves the result, and the Program editor will run the same functions on
 * its draft. Each returns the new plan, or why it can't be done.
 *
 * - An exercise goes in a day once (Rule 1).
 * - A swap keeps the slot's sets, reps and RIR when both exercises are plain;
 *   otherwise, and when adding, the exercise starts with its own prescription
 *   (Rule 3).
 * - A structured exercise's sets can't be changed (Rule 4).
 * - Prescriptions stay in the pills' formats (Rule 5).
 * - An added slot takes the day's next free number after the protocol's own
 *   (push-a9, push-a10, …), so it never reuses a protocol slot's key.
 */
import type { DayId } from '@/content/types';
import { pageDirectory, type ExerciseDirectory } from './directory';
import { isPlain, isReps, isRir, isSets, MAX_SLOT_NUMBER, MAX_SLOTS, protocolSlot, slotNumber, slotPrefix, type DayPlan, type SlotPlan } from './overrides';
import { PROTOCOL, type ExerciseId, type SlotKey } from './routine';

export type Refusal =
  /** the exercise is already in the day */
  | 'in-day'
  /** not an exercise in the library */
  | 'unknown-exercise'
  /** no such slot in the day */
  | 'no-slot'
  /** the day has 20 exercises */
  | 'full'
  /** a day keeps at least one exercise */
  | 'last-slot'
  /** a structured exercise's sets can't be changed */
  | 'structured'
  /** sets 1–12, reps a range or "To Fail", RIR 0–5 or "FAILURE" */
  | 'bad-prescription';

export type EditResult = { ok: true; plan: DayPlan } | { ok: false; refused: Refusal };

const done = (slots: SlotPlan[]): EditResult => ({ ok: true, plan: { v: 1, slots } });
const refuse = (refused: Refusal): EditResult => ({ ok: false, refused });

/** Puts `exercise` in `slot`'s place. */
export function swapExercise(plan: DayPlan, slot: SlotKey, exercise: ExerciseId, dir: ExerciseDirectory = pageDirectory()): EditResult {
  const at = plan.slots.findIndex((s) => s.slot === slot);
  if (at < 0) return refuse('no-slot');
  const ex = dir.get(exercise);
  if (!ex) return refuse('unknown-exercise');
  if (plan.slots.some((s) => s.exercise === exercise)) return refuse('in-day');
  const old = plan.slots[at];
  const next = isPlain(old.exercise, dir) && isPlain(exercise, dir) ? { ...old, exercise } : protocolSlot(slot, ex);
  return done(plan.slots.map((s, i) => (i === at ? next : s)));
}

/** The next slot key for `dayId` after the protocol's and any already in `plan`; null when there's none left. */
export function nextSlotKey(dayId: DayId, plan: DayPlan): SlotKey | null {
  const protocolCount = PROTOCOL.days.find((d) => d.id === dayId)!.slots.length;
  const used = new Set(plan.slots.map((s) => slotNumber(dayId, s.slot)));
  for (let n = protocolCount + 1; n <= MAX_SLOT_NUMBER; n++) if (!used.has(n)) return `${slotPrefix(dayId)}${n}`;
  return null;
}

/** Adds `exercise` at the end of the day, with its own prescription. */
export function addExercise(dayId: DayId, plan: DayPlan, exercise: ExerciseId, dir: ExerciseDirectory = pageDirectory()): EditResult {
  const ex = dir.get(exercise);
  if (!ex) return refuse('unknown-exercise');
  if (plan.slots.some((s) => s.exercise === exercise)) return refuse('in-day');
  const key = plan.slots.length < MAX_SLOTS ? nextSlotKey(dayId, plan) : null;
  if (!key) return refuse('full');
  return done([...plan.slots, protocolSlot(key, ex)]);
}

export function removeSlot(plan: DayPlan, slot: SlotKey): EditResult {
  if (!plan.slots.some((s) => s.slot === slot)) return refuse('no-slot');
  if (plan.slots.length === 1) return refuse('last-slot');
  return done(plan.slots.filter((s) => s.slot !== slot));
}

/** Moves a slot to position `to` (0-based, kept within the day). */
export function moveSlot(plan: DayPlan, slot: SlotKey, to: number): EditResult {
  const from = plan.slots.findIndex((s) => s.slot === slot);
  if (from < 0) return refuse('no-slot');
  const slots = plan.slots.filter((s) => s.slot !== slot);
  slots.splice(Math.max(0, Math.min(slots.length, Math.trunc(to))), 0, plan.slots[from]);
  return done(slots);
}

/** Changes a plain slot's sets, reps or RIR. */
export function setPrescription(
  plan: DayPlan, slot: SlotKey, changes: Partial<Pick<SlotPlan, 'sets' | 'reps' | 'rir'>>, dir: ExerciseDirectory = pageDirectory(),
): EditResult {
  const at = plan.slots.findIndex((s) => s.slot === slot);
  if (at < 0) return refuse('no-slot');
  const next = { ...plan.slots[at], ...changes };
  if (!isPlain(next.exercise, dir)) return refuse('structured');
  if (!isSets(next.sets) || !isReps(next.reps) || !isRir(next.rir)) return refuse('bad-prescription');
  return done(plan.slots.map((s, i) => (i === at ? { slot: next.slot, exercise: next.exercise, sets: next.sets, reps: next.reps, rir: next.rir } : s)));
}

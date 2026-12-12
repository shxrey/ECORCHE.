/**
 * What comes next in the training week, for Train: the session it opens on,
 * and the set after the one just ticked (the docked rest timer's "Next:",
 * and the exercise that opens by itself once one is finished). Pure rules;
 * the parts that touch the page are in src/components/training/.
 */
import type { SetDot } from '@/content/types';
import { routineDay, type Routine, type RoutineDay, type SlotKey } from '@/lib/routine/routine';
import { dayProgress, setKey, type TrainingDayId } from './progress';
import type { DoneMap } from './types';

/** The six sessions in the order the program trains them (Standards): Legs A, Push A, Pull A, Legs B, Push B, Pull B. */
export const WEEK_ORDER: readonly TrainingDayId[] = ['legsA', 'pushA', 'pullA', 'legsB', 'pushB', 'pullB'];

/** One set in one slot: "legs-a2", set "2". */
export interface SetRef {
  slot: SlotKey;
  idx: string;
}

/**
 * The session Train opens on (C2 in the redesign review):
 * 1. one under way: a set ticked, not finished, and its workout timer still
 *    running (the store drops timers after 6 hours). The latest started, if
 *    there are more;
 * 2. else the first unfinished session after the furthest one started this
 *    week, so an exercise left undone doesn't hold the whole week back;
 * 3. else the first unfinished one (back to a session that was skipped);
 * 4. a finished week: Legs A, where the next week begins.
 */
export function nextSession(done: DoneMap, timers: Record<string, number>, routine: Routine): TrainingDayId {
  const week = WEEK_ORDER.map((id) => ({ id, ...dayProgress(done, routineDay(routine, id)) }));
  const underWay = week.filter((s) => timers[s.id] && s.done > 0 && !s.complete).sort((a, b) => timers[b.id] - timers[a.id]);
  if (underWay.length) return underWay[0].id;
  let furthest = -1;
  week.forEach((s, i) => {
    if (s.done > 0) furthest = i;
  });
  return (week.slice(furthest + 1).find((s) => !s.complete) ?? week.find((s) => !s.complete))?.id ?? WEEK_ORDER[0];
}

/**
 * The set to do after `after` on `day`: the same exercise's next unticked
 * set, else the first unticked set of the exercises after it, else of one
 * before it (skipped earlier). With no `after`, the day's first unticked set.
 * null once every set of the day is ticked.
 */
export function nextSet(day: RoutineDay, done: DoneMap, after?: SetRef | null): SetRef | null {
  const slots = day.slots;
  const start = after ? Math.max(0, slots.findIndex((s) => s.key === after.slot)) : 0;
  for (const slot of [...slots.slice(start), ...slots.slice(0, start)]) {
    let dots = slot.ex.setDots;
    if (after && slot.key === after.slot) {
      const at = dots.findIndex((d) => d.idx === after.idx);
      dots = [...dots.slice(at + 1), ...dots.slice(0, at + 1)];
    }
    const dot = dots.find((d) => !done[setKey(slot.key, d.idx)]);
    if (dot) return { slot: slot.key, idx: dot.idx };
  }
  return null;
}

/** "set 2"; the one-arm row's two sets are "left arm" and "right arm". */
export function setName(dot: SetDot): string {
  if (dot.label === 'L') return 'left arm';
  if (dot.label === 'R') return 'right arm';
  return `set ${dot.label}`;
}

/** "Barbell Back Squats, set 2": the name without its qualifier, to fit the rest timer. '' if `day` has no such set. */
export function describeSet(ref: SetRef, day: RoutineDay): string {
  const ex = day.slots.find((s) => s.key === ref.slot)?.ex;
  const dot = ex?.setDots.find((d) => d.idx === ref.idx);
  return ex && dot ? `${ex.name}, ${setName(dot)}` : '';
}

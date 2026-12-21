/**
 * The exercise picker's list (docs/custom-routines.md, "The exercise
 * picker"): every exercise a slot can hold, best first. Pure, so the order
 * is tested here and the dialog only draws it.
 *
 * Swapping, the list starts with Best matches (the same movement pattern and
 * main muscle as the exercise being replaced), then Same muscle, then
 * everything else under Week's muscles. Adding, it's all under Week's
 * muscles. An exercise's main muscle is its first tag's.
 *
 * Within a group, exercises that can go in the day come before the ones
 * already in it (greyed out: an exercise goes in a day once). Swapping,
 * the same lift comes next (the A/B twin), then the most muscle tags in
 * common; then the library's order (the protocol's 46 in the program's
 * order, then the bigger library, then the lifter's own). Every exercise but
 * the one being replaced is listed once; archived own exercises aren't.
 */
import { EQUIPMENT, PATTERNS } from '@/content/library';
import type { DayId, Exercise } from '@/content/types';
import { volumeCards } from '@/content/volume';
import { weekMusclesOf } from '@/lib/training/volume';
import { CUSTOM_EQUIPMENT } from './custom';
import { pageDirectory, type ExerciseDirectory, type ExerciseFacts } from './directory';
import type { ExerciseId, Routine } from './routine';

export interface PickerRow {
  /** The exercise as the protocol prescribes it. `ex.key` is its exercise ID. */
  ex: Exercise;
  /** It's already in the day: shown greyed out. */
  inDay: boolean;
  /** The routine's other days it's on, in the week's order ("Also on Push B"). */
  alsoOn: DayId[];
}

export interface PickerGroup {
  /** "Best matches", "Same muscle", or one of Week's muscles ("Chest") */
  title: string;
  rows: PickerRow[];
}

export interface PickerRequest {
  routine: Routine;
  /** The day being edited. */
  dayId: DayId;
  /** Swapping: the exercise being replaced. Leave it out to add. */
  replacing?: ExerciseId;
  /**
   * The search box. Each of its words must start a word of the name,
   * muscles, pattern, equipment or lift: "inc" finds Incline, and "rear"
   * finds the rear delts but not the forearms.
   */
  query?: string;
  /** What there is to pick from (default: the page's). */
  directory?: ExerciseDirectory;
}

interface Candidate extends PickerRow {
  /** its place in the program */
  order: number;
}

const mainMuscle = (ex: Exercise): string | undefined => weekMusclesOf(ex)[0];
const tagIds = (ex: Exercise) => ex.tags.map((tag) => `${tag.tone}|${tag.label}`);

/** Lower case, accents and punctuation gone: "Face-Away" is "face away". */
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

const searchCache = new WeakMap<Exercise, string[]>();

function searchWords(ex: Exercise, facts: ExerciseFacts | undefined): string[] {
  const hit = searchCache.get(ex);
  if (hit) return hit;
  const parts = [ex.name, ex.nameSuffix?.text ?? '', ...ex.tags.map((tag) => tag.label), ...weekMusclesOf(ex)];
  if (facts) {
    parts.push(facts.equipment in EQUIPMENT ? EQUIPMENT[facts.equipment as keyof typeof EQUIPMENT] : CUSTOM_EQUIPMENT[facts.equipment]);
    // An own exercise's lift is its ID: nothing to search for.
    if (facts.pattern) parts.push(PATTERNS[facts.pattern], facts.lift);
  }
  const out = words(parts.join(' '));
  searchCache.set(ex, out);
  return out;
}

const byPlace = (a: Candidate, b: Candidate) => Number(a.inDay) - Number(b.inDay) || a.order - b.order;

/** Closest to `old` first: free before greyed out, the same lift, the most muscle tags in common, then the program's order. */
function byFit(old: Exercise, dir: ExerciseDirectory) {
  const lift = dir.facts(old.key)?.lift;
  const oldTags = new Set(tagIds(old));
  const sameLift = (c: Candidate) => Number(lift !== undefined && dir.facts(c.ex.key)?.lift === lift);
  const shared = (c: Candidate) => tagIds(c.ex).filter((id) => oldTags.has(id)).length;
  return (a: Candidate, b: Candidate) =>
    Number(a.inDay) - Number(b.inDay) || sameLift(b) - sameLift(a) || shared(b) - shared(a) || a.order - b.order;
}

/** The picker's groups for one day, in order. Empty groups are left out. */
export function pickerGroups({ routine, dayId, replacing, query = '', directory: dir = pageDirectory() }: PickerRequest): PickerGroup[] {
  const daysOf = new Map<ExerciseId, DayId[]>();
  for (const day of routine.days) for (const slot of day.slots) daysOf.set(slot.ex.key, [...(daysOf.get(slot.ex.key) ?? []), day.id]);

  const wanted = words(query);
  let rest: Candidate[] = dir.list.flatMap((ex, order) => {
    if (ex.key === replacing) return [];
    if (wanted.length) {
      const have = searchWords(ex, dir.facts(ex.key));
      if (!wanted.every((word) => have.some((w) => w.startsWith(word)))) return [];
    }
    const on = daysOf.get(ex.key) ?? [];
    return [{ ex, order, inDay: on.includes(dayId), alsoOn: on.filter((id) => id !== dayId) }];
  });

  const groups: PickerGroup[] = [];
  const take = (title: string, fits: (c: Candidate) => boolean, order: (a: Candidate, b: Candidate) => number) => {
    const picked = rest.filter(fits);
    rest = rest.filter((c) => !fits(c));
    if (picked.length) groups.push({ title, rows: picked.sort(order).map(({ ex, inDay, alsoOn }) => ({ ex, inDay, alsoOn })) });
  };

  const old = replacing === undefined ? undefined : dir.get(replacing);
  if (old) {
    const main = mainMuscle(old);
    const pattern = dir.facts(old.key)?.pattern;
    take('Best matches', (c) => mainMuscle(c.ex) === main && pattern !== undefined && dir.facts(c.ex.key)?.pattern === pattern, byFit(old, dir));
    take('Same muscle', (c) => mainMuscle(c.ex) === main, byFit(old, dir));
  }
  for (const card of volumeCards) take(card.muscle, (c) => mainMuscle(c.ex) === card.muscle.toLowerCase(), byPlace);
  take('Other', () => true, byPlace);
  return groups;
}

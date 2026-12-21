/**
 * Every exercise there is to look up, list and pick: the exercise directory.
 *
 * - The protocol's 46 are always there (PROTOCOL_DIRECTORY). That's all the
 *   long page needs, so it never downloads the bigger library.
 * - The app pages register the bigger library on top (registerCatalog, from
 *   src/lib/routine/catalog.ts, in RoutineProvider).
 * - The lifter's own exercises come on top of either (withCustom), from the
 *   training store's state.
 *
 * The routine's rules (overrides.ts, edit.ts, picker.ts) take a directory
 * and default to the page's (pageDirectory): the page's store's, once the
 * store exists, with its own exercises in it. The store passes its own
 * explicitly, so tests with several stores never share one.
 */
import { LIBRARY, type Equipment, type Pattern, type Structure } from '@/content/library';
import { exercises } from '@/content/program';
import type { Exercise } from '@/content/types';
import { customExercise, type CustomEquipment, type CustomExercises } from './custom';

/** What the picker and the rules need to know about an exercise beyond its card. */
export interface ExerciseFacts {
  lift: string;
  /** Own exercises have none: they're matched by muscle only. */
  pattern?: Pattern;
  equipment: Equipment | CustomEquipment;
  structure: Structure;
}

export interface ExerciseDirectory {
  /** What the picker offers, in order: the protocol's, the library's, then the lifter's own (archived ones left out). */
  readonly list: readonly Exercise[];
  /** Any exercise, archived ones too: a day or a log can still name one. */
  get(id: string): Exercise | undefined;
  facts(id: string): ExerciseFacts | undefined;
}

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** A directory of these exercises, with these facts. */
export function makeDirectory(entries: readonly Exercise[], facts: Readonly<Record<string, ExerciseFacts>>): ExerciseDirectory {
  const byId = new Map(entries.map((ex) => [ex.key, ex]));
  return {
    list: entries,
    get: (id) => byId.get(id),
    facts: (id) => (has(facts, id) ? facts[id] : undefined),
  };
}

/** The protocol's 46, as V1 had them. */
export const PROTOCOL_DIRECTORY: ExerciseDirectory = makeDirectory(exercises, LIBRARY);

let base: ExerciseDirectory = PROTOCOL_DIRECTORY;
const listeners = new Set<() => void>();

/** The directory without anyone's own exercises: the protocol's, or the bigger library once registered. */
export const baseDirectory = (): ExerciseDirectory => base;

/** Puts the bigger library in place (the app pages do, once). Stores re-check their routines against it. */
export function registerCatalog(dir: ExerciseDirectory): void {
  if (dir === base) return;
  base = dir;
  for (const listener of listeners) listener();
}

/** Called when the library registered changes. */
export function onCatalog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let page: (() => ExerciseDirectory) | null = null;

/** The page's store hands in its directory (src/lib/training/client.ts). */
export function providePageDirectory(provider: () => ExerciseDirectory): void {
  page = provider;
}

/** The directory the page draws with: its store's, own exercises included; before there's a store, the base one. */
export const pageDirectory = (): ExerciseDirectory => page?.() ?? base;

const cache = new WeakMap<ExerciseDirectory, WeakMap<CustomExercises, ExerciseDirectory>>();

/** `dir` with the lifter's own exercises added. The same object for the same two. */
export function withCustom(dir: ExerciseDirectory, custom: CustomExercises): ExerciseDirectory {
  const ids = Object.keys(custom.items);
  if (!ids.length) return dir;
  let byCustom = cache.get(dir);
  if (!byCustom) cache.set(dir, (byCustom = new WeakMap()));
  const hit = byCustom.get(custom);
  if (hit) return hit;
  const own = new Map(ids.map((id) => [id, customExercise(id, custom.items[id])]));
  const made: ExerciseDirectory = {
    list: [...dir.list, ...[...own.values()].filter((ex) => !custom.items[ex.key].archived)],
    get: (id) => own.get(id) ?? dir.get(id),
    facts: (id) => {
      const def = has(custom.items, id) ? custom.items[id] : undefined;
      return def ? { lift: id, equipment: def.equipment, structure: 'plain' } : dir.facts(id);
    },
  };
  byCustom.set(custom, made);
  return made;
}

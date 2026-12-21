/**
 * The exercise library beyond the protocol (Phase 2, docs/custom-routines.md):
 * famous, proven gym exercises for every muscle Week counts, merged after the
 * protocol's 46 (which stay exactly as program.ts has them). Only the app
 * pages load this (src/lib/routine/catalog.ts registers it), so the long page
 * never downloads it.
 *
 * Written by hand: each muscle's file holds its exercises (./build.ts says
 * the rules, catalog.test.ts checks them). An exercise's ID is a storage key
 * like the protocol's: never rename or reuse one.
 */
import type { LibraryEntry } from '../library';
import type { Exercise } from '../types';
import { BACK } from './back';
import { BICEPS, TRICEPS } from './arms';
import { catalogExercise, catalogFacts, type CatalogEntry } from './build';
import { CHEST } from './chest';
import { CALVES, GLUTES, HAMSTRINGS, QUADS } from './legs';
import { SHOULDERS } from './shoulders';
import { CORE, FOREARMS, TRAPS } from './trunk';

/** Every library entry, in Week's muscle order. */
export const CATALOG_ENTRIES: readonly CatalogEntry[] = [
  ...CHEST,
  ...SHOULDERS,
  ...BACK,
  ...BICEPS,
  ...TRICEPS,
  ...TRAPS,
  ...FOREARMS,
  ...QUADS,
  ...HAMSTRINGS,
  ...GLUTES,
  ...CALVES,
  ...CORE,
];

/** Their cards, drawn like the protocol's. */
export const CATALOG_EXERCISES: readonly Exercise[] = CATALOG_ENTRIES.map(catalogExercise);

/** Their library facts, by exercise ID. */
export const CATALOG_LIBRARY: Readonly<Record<string, LibraryEntry>> = Object.fromEntries(
  CATALOG_ENTRIES.map((entry) => [entry.id, catalogFacts(entry)]),
);

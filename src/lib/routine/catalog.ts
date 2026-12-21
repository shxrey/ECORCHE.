/**
 * The bigger exercise library as a directory: the protocol's 46 first, as
 * V1 had them, then the library's (src/content/catalog). Imported only by
 * the app pages' RoutineProvider, which registers it, so the long page's
 * bundle never carries it.
 */
import { CATALOG_EXERCISES, CATALOG_LIBRARY } from '@/content/catalog';
import { LIBRARY } from '@/content/library';
import { exercises } from '@/content/program';
import { makeDirectory, type ExerciseDirectory } from './directory';

export const CATALOG_DIRECTORY: ExerciseDirectory = makeDirectory([...exercises, ...CATALOG_EXERCISES], {
  ...LIBRARY,
  ...CATALOG_LIBRARY,
});

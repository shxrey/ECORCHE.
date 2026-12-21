'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { useTraining } from '@/lib/training/client';
import { baseDirectory, onCatalog, PROTOCOL_DIRECTORY, withCustom, type ExerciseDirectory } from './directory';

/**
 * The exercises a component can list and look up: the page's library (the
 * bigger one on the app pages) and the lifter's own. Redraws when either
 * changes. The server, which has neither, draws with the protocol's.
 */
export function useDirectory(): ExerciseDirectory {
  const custom = useTraining((state) => state.custom);
  const base = useSyncExternalStore(onCatalog, baseDirectory, () => PROTOCOL_DIRECTORY);
  return useMemo(() => withCustom(base, custom), [base, custom]);
}

'use client';

import { useMemo, type ReactNode } from 'react';
import { CATALOG_DIRECTORY } from '@/lib/routine/catalog';
import { registerCatalog } from '@/lib/routine/directory';
import { resolveRoutine } from '@/lib/routine/overrides';
import { useDirectory } from '@/lib/routine/useDirectory';
import { RoutineContext } from '@/lib/routine/useRoutine';
import { useTraining } from '@/lib/training/client';

// The app pages know the bigger exercise library (Phase 2): registered as
// this module loads, before anything draws. Browser only, so a server
// rendering the long page in the same process never sees it.
if (typeof window !== 'undefined') registerCatalog(CATALOG_DIRECTORY);

/**
 * Hands the lifter's own routine to the app pages (docs/custom-routines.md,
 * PR 4): Train, Week, Program, the menu's count, the rest timer and backups
 * all read it through useRoutine(). Only the app frame has this, so the long
 * page and verify:legacy always get the protocol.
 *
 * The page is drawn on the server, and hydrated, with the protocol; the
 * lifter's own routine follows straight after, from this device's storage.
 * With no edited day it's the protocol itself, so nothing redraws.
 */
export function RoutineProvider({ children }: { children: ReactNode }) {
  const overrides = useTraining((state) => state.routine);
  const directory = useDirectory();
  const routine = useMemo(() => resolveRoutine(overrides, directory), [overrides, directory]);
  return <RoutineContext.Provider value={routine}>{children}</RoutineContext.Provider>;
}

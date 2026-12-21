'use client';

import { useMemo, type ReactNode } from 'react';
import { resolveRoutine } from '@/lib/routine/overrides';
import { RoutineContext } from '@/lib/routine/useRoutine';
import { useTraining } from '@/lib/training/client';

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
  const routine = useMemo(() => resolveRoutine(overrides), [overrides]);
  return <RoutineContext.Provider value={routine}>{children}</RoutineContext.Provider>;
}

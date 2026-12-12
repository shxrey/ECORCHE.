import { createContext, useContext } from 'react';
import { PROTOCOL, type Routine } from './routine';

/**
 * The routine a page draws. With no provider above it, it's the protocol:
 * the long page (and verify:legacy) always draw ÉCORCHÉ's own program. The
 * app pages will provide the lifter's routine (PR 4 in
 * docs/custom-routines.md); nothing does yet, so every page draws the
 * protocol.
 */
export const RoutineContext = createContext<Routine>(PROTOCOL);

export function useRoutine(): Routine {
  return useContext(RoutineContext);
}

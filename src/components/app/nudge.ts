import type { NudgeDetail } from '@/content/nudges';
import type { NudgeKind } from '@/lib/app/nudges';

type Listener = (kind: NudgeKind, detail: NudgeDetail) => void;
const listeners = new Set<Listener>();

/**
 * Something an account makes better was just used: a set logged, a PR, a
 * backup saved… Features call this and carry on; the frame's AccountNudge
 * decides whether a sign-in reminder shows (only for visitors who aren't
 * signed in, and not every time: src/lib/app/nudges.ts). Without it
 * listening (signed in, accounts off, the long page) this does nothing.
 */
export function nudge(kind: NudgeKind, detail: NudgeDetail = {}): void {
  listeners.forEach((listener) => listener(kind, detail));
}

/** For AccountNudge: hears every nudge() until the returned function is called. */
export function onNudge(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

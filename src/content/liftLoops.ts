import type { Group } from './types';

/**
 * The landing page's rendered loops (LiftShowcase; one 4.8 s rep each), in
 * the order of their buttons, which is the order of the hero's tabs: legs,
 * push, pull. Each `file` has four files in public/lift-loops/: .webm (AV1),
 * .mp4 (H.264 for browsers without AV1), and its first frame as -poster.webp
 * and -poster.jpg.
 *
 * For the landing page only: the app pages (Train and the rest) keep the
 * drawn form demos and never load these.
 */
export const LIFT_LOOPS = [
  { file: 'back-squat', name: 'Back Squat', button: 'Squat' },
  { file: 'romanian-deadlift', name: 'Romanian Deadlift', button: 'RDL' },
  { file: 'bench-press', name: 'Bench Press', button: 'Bench' },
  { file: 'overhead-press', name: 'Overhead Press', button: 'OHP' },
  { file: 'barbell-row', name: 'Barbell Row', button: 'Row' },
  { file: 'pull-up', name: 'Pull-Up', button: 'Pull-Up' },
] as const;

export type LiftLoop = (typeof LIFT_LOOPS)[number];

/** The lift shown with each of the hero's tabs, until another is picked. */
export const TAB_LOOP: Record<Group, LiftLoop['file']> = { legs: 'back-squat', push: 'bench-press', pull: 'barbell-row' };

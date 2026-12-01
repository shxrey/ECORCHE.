import type { Demo } from '@/lib/formDemo/demo';

/**
 * Which form demo goes with which exercise (keys from program.ts). Each
 * demo loads on its own, only when its "Form & science" opens, so the rest
 * of the site never downloads them.
 *
 * checked: the program's author has checked the demo's steps and mistakes.
 * Only checked demos show on the live site; drafts show in development and
 * in the browser tests (NEXT_PUBLIC_FORM_DEMO_DRAFTS=1), marked as drafts.
 */

export interface DemoEntry {
  id: string;
  /** a two-part exercise's part ("6A · Standing") */
  part?: string;
  checked: boolean;
  load: () => Promise<Demo>;
}

const machineShoulderPress: DemoEntry = {
  id: 'machine-shoulder-press',
  checked: false,
  load: () => import('./machineShoulderPress').then((m) => m.machineShoulderPress),
};

const DEMOS: Record<string, DemoEntry[]> = {
  'legs-a1': [machineShoulderPress],
};

export const SHOW_DRAFTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_FORM_DEMO_DRAFTS === '1';

/** The demos to show for an exercise (none: no demo yet, or only unchecked drafts on the live site). */
export function demosFor(exKey: string, drafts = SHOW_DRAFTS): DemoEntry[] {
  return (DEMOS[exKey] ?? []).filter((d) => d.checked || drafts);
}

/** Every exercise key with a demo, and the demos (for tests). */
export const DEMO_TABLE: Readonly<Record<string, readonly DemoEntry[]>> = DEMOS;

import type { Demo } from '@/lib/formDemo/demo';

/**
 * Which form demo goes with which exercise (keys from program.ts). Each
 * demo loads on its own, only when its "Form & science" opens, so the rest
 * of the site never downloads them.
 *
 * CHECKED: demos whose steps and mistakes the program's author has checked.
 * Only those show on the live site; the others show in development and in
 * the browser tests (NEXT_PUBLIC_FORM_DEMO_DRAFTS=1), marked as drafts.
 * To publish one, add its id here.
 */
const CHECKED = new Set<string>([]);

export interface DemoEntry {
  id: string;
  /** a two-part exercise's part ("6A · Standing") */
  part?: string;
  checked: boolean;
  load: () => Promise<Demo>;
}

const entry = (id: string, load: () => Promise<Demo>, part?: string): DemoEntry => ({ id, part, checked: CHECKED.has(id), load });

const machineShoulderPress = entry('machine-shoulder-press', () => import('./machineShoulderPress').then((m) => m.machineShoulderPress));
const backSquat = entry('back-squat', () => import('./backSquat').then((m) => m.backSquat));
const barbellRdl = entry('barbell-rdl', () => import('./romanianDeadlift').then((m) => m.barbellRdl));
const dumbbellRdl = entry('dumbbell-rdl', () => import('./romanianDeadlift').then((m) => m.dumbbellRdl));
const legPress = entry('leg-press', () => import('./legPress').then((m) => m.legPress));
const legExtension = entry('leg-extension', () => import('./legExtension').then((m) => m.legExtension));
const standingCalfRaise = entry('standing-calf-raise', () => import('./calfRaise').then((m) => m.standingCalfRaise), '6A · Standing');
const seatedCalfRaise = entry('seated-calf-raise', () => import('./calfRaise').then((m) => m.seatedCalfRaise), '6B · Seated');
const wristCurl = entry('wrist-curl', () => import('./wristCurl').then((m) => m.wristCurl));
const reverseWristCurl = entry('reverse-wrist-curl', () => import('./wristCurl').then((m) => m.reverseWristCurl));
const dbShoulderPress = entry('db-shoulder-press', () => import('./dbShoulderPress').then((m) => m.dbShoulderPress));

const DEMOS: Record<string, DemoEntry[]> = {
  'legs-a1': [machineShoulderPress],
  'legs-a2': [backSquat],
  'legs-a3': [legPress],
  'legs-a4': [barbellRdl],
  'legs-a5': [legExtension],
  'legs-a6': [standingCalfRaise, seatedCalfRaise],
  'legs-a7': [wristCurl],
  'legs-b1': [dbShoulderPress],
  'legs-b2': [backSquat],
  'legs-b3': [legPress],
  'legs-b4': [dumbbellRdl],
  'legs-b5': [legExtension],
  'legs-b6': [standingCalfRaise, seatedCalfRaise],
  'legs-b7': [reverseWristCurl],
};

export const SHOW_DRAFTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_FORM_DEMO_DRAFTS === '1';

/** The demos to show for an exercise (none: no demo yet, or only unchecked drafts on the live site). */
export function demosFor(exKey: string, drafts = SHOW_DRAFTS): DemoEntry[] {
  return (DEMOS[exKey] ?? []).filter((d) => d.checked || drafts);
}

/** Every exercise key with a demo, and the demos (for tests). */
export const DEMO_TABLE: Readonly<Record<string, readonly DemoEntry[]>> = DEMOS;

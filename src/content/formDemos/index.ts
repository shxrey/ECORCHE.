import type { Demo } from '@/lib/formDemo/demo';

/**
 * Which form demo goes with which exercise (keys from program.ts). Each
 * demo loads on its own, only when its "Form & science" opens, so the rest
 * of the site never downloads them.
 *
 * CHECKED: demos whose steps and mistakes have been checked. Only those show
 * on the live site; the others show in development and in the browser tests
 * (NEXT_PUBLIC_FORM_DEMO_DRAFTS=1), marked as drafts. To publish one, add its
 * id here. All 37 were read through against the program's cues and published
 * on 2 Dec 2026, at the program's author's request (docs/form-demos.md).
 */
const CHECKED = new Set<string>([
  'cable-incline-press',
  'bench-press',
  'incline-db-press',
  'incline-cable-fly',
  'crossbody-lateral-raise',
  'overhead-cable-extension',
  'cable-pushdown',
  'cable-crunch',
  'cable-crossover',
  'cable-lateral-raise',
  'crossbody-cable-extension',
  'overhead-rope-extension',
  'hanging-leg-raise',
  'wide-pulldown',
  'close-grip-pulldown',
  'seated-cable-row',
  'flexion-row',
  'sagittal-row',
  'reverse-cable-crossover',
  'dumbbell-shrug',
  'bayesian-curl',
  'ez-preacher-curl',
  'close-grip-row',
  'straight-arm-pullover',
  'barbell-shrug',
  'hammer-preacher-curl',
  'machine-shoulder-press',
  'back-squat',
  'leg-press',
  'barbell-rdl',
  'leg-extension',
  'standing-calf-raise',
  'seated-calf-raise',
  'wrist-curl',
  'db-shoulder-press',
  'dumbbell-rdl',
  'reverse-wrist-curl',
]);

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
const benchPress = entry('bench-press', () => import('./benchPresses').then((m) => m.benchPress));
const inclineDbPress = entry('incline-db-press', () => import('./benchPresses').then((m) => m.inclineDbPress));
const cableInclinePress = entry('cable-incline-press', () => import('./benchPresses').then((m) => m.cableInclinePress));
const cableFly = entry('incline-cable-fly', () => import('./flyes').then((m) => m.cableFly));
const cableCrossover = entry('cable-crossover', () => import('./flyes').then((m) => m.cableCrossover));
const reverseCrossover = entry('reverse-cable-crossover', () => import('./flyes').then((m) => m.reverseCrossover));
const crossbodyLateralRaise = entry('crossbody-lateral-raise', () => import('./raises').then((m) => m.crossbodyLateralRaise));
const cableLateralRaise = entry('cable-lateral-raise', () => import('./raises').then((m) => m.cableLateralRaise));
const overheadCableExtension = entry('overhead-cable-extension', () => import('./triceps').then((m) => m.overheadCableExtension));
const pushdown = entry('cable-pushdown', () => import('./triceps').then((m) => m.pushdown));
const crossbodyExtension = entry('crossbody-cable-extension', () => import('./triceps').then((m) => m.crossbodyExtension));
const overheadRopeExtension = entry('overhead-rope-extension', () => import('./triceps').then((m) => m.overheadRopeExtension));
const cableCrunch = entry('cable-crunch', () => import('./core').then((m) => m.cableCrunch));
const hangingLegRaise = entry('hanging-leg-raise', () => import('./core').then((m) => m.hangingLegRaise));
const widePulldown = entry('wide-pulldown', () => import('./pulldowns').then((m) => m.widePulldown), '1A · Wide grip');
const closeGripPulldown = entry('close-grip-pulldown', () => import('./pulldowns').then((m) => m.closeGripPulldown), '1B · Close grip');
const straightArmPullover = entry('straight-arm-pullover', () => import('./pulldowns').then((m) => m.straightArmPullover));
const seatedCableRow = entry('seated-cable-row', () => import('./rows').then((m) => m.seatedCableRow));
const flexionRow = entry('flexion-row', () => import('./rows').then((m) => m.flexionRow));
const closeGripRow = entry('close-grip-row', () => import('./rows').then((m) => m.closeGripRow));
const sagittalRow = entry('sagittal-row', () => import('./rows').then((m) => m.sagittalRow));
const dumbbellShrug = entry('dumbbell-shrug', () => import('./shrugs').then((m) => m.dumbbellShrug));
const barbellShrug = entry('barbell-shrug', () => import('./shrugs').then((m) => m.barbellShrug));
const bayesianCurl = entry('bayesian-curl', () => import('./curls').then((m) => m.bayesianCurl));
const ezPreacherCurl = entry('ez-preacher-curl', () => import('./curls').then((m) => m.ezPreacherCurl));
const hammerPreacherCurl = entry('hammer-preacher-curl', () => import('./curls').then((m) => m.hammerPreacherCurl));

const DEMOS: Record<string, DemoEntry[]> = {
  'push-a1': [cableInclinePress],
  'push-a2': [benchPress],
  'push-a3': [inclineDbPress],
  'push-a4': [cableFly],
  'push-a5': [crossbodyLateralRaise],
  'push-a6': [overheadCableExtension],
  'push-a7': [pushdown],
  'push-a8': [cableCrunch],
  'push-b1': [benchPress],
  'push-b2': [inclineDbPress],
  'push-b3': [cableInclinePress],
  'push-b4': [cableCrossover],
  'push-b5': [cableLateralRaise],
  'push-b6': [crossbodyExtension],
  'push-b7': [overheadRopeExtension],
  'push-b8': [hangingLegRaise],
  'pull-a1': [widePulldown, closeGripPulldown],
  'pull-a2': [seatedCableRow],
  'pull-a3': [flexionRow],
  'pull-a4': [sagittalRow],
  'pull-a5': [reverseCrossover],
  'pull-a6': [dumbbellShrug],
  'pull-a7': [bayesianCurl],
  'pull-a8': [ezPreacherCurl],
  'pull-b1': [widePulldown],
  'pull-b2': [flexionRow],
  'pull-b3': [closeGripRow],
  'pull-b4': [straightArmPullover],
  'pull-b5': [reverseCrossover],
  'pull-b6': [barbellShrug],
  'pull-b7': [bayesianCurl],
  'pull-b8': [hammerPreacherCurl],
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

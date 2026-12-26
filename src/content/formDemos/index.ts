import type { Demo } from '@/lib/formDemo/demo';

/**
 * Which form demo goes with which exercise (the protocol's keys from
 * program.ts, and the bigger library's IDs from src/content/catalog). Each
 * demo loads on its own, only when its "Form & science" opens, so the rest
 * of the site never downloads them.
 *
 * CHECKED: demos whose steps and mistakes have been checked. Only those show
 * on the live site; the others show in development and in the browser tests
 * (NEXT_PUBLIC_FORM_DEMO_DRAFTS=1), marked as drafts. To publish one, add its
 * id here. All 37 were read through against the program's cues and published
 * on 2 Dec 2026, at the program's author's request (docs/form-demos.md). The
 * library's own 159 (Phase 2, batches 1 to 9) were reviewed and approved by the
 * author on 22 and 26 Dec 2026. Any later demo stays out of this list until it is too.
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
  // the bigger library (Phase 2), batch 1
  'incline-barbell-press',
  'weighted-chest-dip',
  'pec-deck-fly',
  'weighted-pull-up',
  'chin-up',
  'chest-supported-t-bar-row',
  'face-pull',
  'hack-squat',
  'bulgarian-split-squat',
  'seated-leg-curl',
  'lying-leg-curl',
  'barbell-hip-thrust',
  'hammer-curl',
  'incline-dumbbell-curl',
  'skull-crusher',
  'dumbbell-lateral-raise',
  'standing-cable-crunch',
  // batch 2
  'dumbbell-bench-press',
  'close-grip-bench-press',
  'machine-chest-press',
  'barbell-overhead-press',
  'arnold-press',
  'barbell-row',
  'dumbbell-row',
  'neutral-grip-pull-up',
  'front-squat',
  'split-squat',
  'good-morning',
  'single-leg-calf-raise',
  'ez-bar-curl',
  'reverse-ez-bar-curl',
  'dumbbell-overhead-extension',
  'hanging-knee-raise',
  // batch 3
  'low-to-high-cable-fly',
  'incline-machine-press',
  'push-up',
  'diamond-push-up',
  'dumbbell-fly',
  'pendlay-row',
  'chest-supported-dumbbell-row',
  'reverse-pec-deck',
  'machine-lateral-raise',
  'goblet-squat',
  'stiff-leg-deadlift',
  'barbell-glute-bridge',
  'cable-glute-kickback',
  'spider-curl',
  'concentration-curl',
  'dumbbell-kickback',
  'ab-wheel-rollout',
  // batch 4
  'smith-machine-bench-press',
  'smith-incline-press',
  'decline-barbell-press',
  'incline-dumbbell-fly',
  'high-to-low-cable-fly',
  'dumbbell-pullover',
  'seated-barbell-press',
  'smith-shoulder-press',
  'dumbbell-front-raise',
  'bent-over-reverse-fly',
  'landmine-t-bar-row',
  'machine-row',
  'seal-row',
  'inverted-row',
  'assisted-pull-up',
  'trap-bar-shrug',
  'smith-shrug',
  'rack-pull',
  // batch 5
  'trap-bar-deadlift',
  'sumo-deadlift',
  'smith-machine-squat',
  'zercher-squat',
  'walking-lunge',
  'hip-abduction-machine',
  'standing-leg-curl',
  'single-leg-press',
  'leg-press-calf-raise',
  'barbell-curl',
  'dumbbell-curl',
  'cable-curl',
  'rope-pushdown',
  'lying-dumbbell-extension',
  'bench-dip',
  'dumbbell-wrist-curl',
  'machine-crunch',
  'lying-leg-raise',
  // batch 6
  'low-incline-dumbbell-press',
  'cable-chest-press',
  'landmine-press',
  'pallof-press',
  'cable-front-raise',
  'lean-away-lateral-raise',
  'cable-y-raise',
  'cable-upright-row',
  'cable-shrug',
  'rear-delt-row',
  'kelso-shrug',
  'prone-t-raise',
  'prone-y-raise',
  'single-arm-pulldown',
  'meadows-row',
  'single-arm-cable-row',
  'wide-grip-cable-row',
  'machine-pullover',
  // batch 7
  'rope-hammer-curl',
  'overhead-cable-curl',
  'machine-preacher-curl',
  'dumbbell-preacher-curl',
  'cable-preacher-curl',
  'drag-curl',
  'zottman-curl',
  'single-arm-cable-curl',
  'cross-body-hammer-curl',
  'triceps-dip',
  'machine-dip',
  'ez-bar-french-press',
  'jm-press',
  'machine-triceps-extension',
  'cable-kickback',
  'pushdown-v-bar',
  'reverse-grip-pushdown',
  'dumbbell-wrist-extension',
  // batch 8
  'safety-bar-squat',
  'pendulum-squat',
  'machine-v-squat',
  'belt-squat',
  'sissy-squat',
  'reverse-nordic',
  'reverse-lunge',
  'deficit-reverse-lunge',
  'step-up',
  'machine-hip-thrust',
  'smith-hip-thrust',
  'single-leg-hip-thrust',
  'reverse-hyperextension',
  'cable-hip-abduction',
  'machine-glute-kickback',
  'smith-calf-raise',
  'donkey-calf-raise',
  'back-extension',
  // batch 9
  'single-leg-rdl',
  'kickstand-rdl',
  'smith-rdl',
  'snatch-grip-rdl',
  'conventional-deadlift',
  'cable-pull-through',
  'kettlebell-swing',
  'nordic-curl',
  'glute-ham-raise',
  'stability-ball-leg-curl',
  'cable-leg-curl',
  'incline-reverse-crunch',
  'toes-to-bar',
  'weighted-decline-crunch',
  'oblique-cable-crunch',
  'cable-woodchop',
  'dumbbell-side-bend',
  'farmer-carry',
  'suitcase-carry',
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

// The bigger library (Phase 2, docs/form-demos.md): batch 1.
const inclineBarbellPress = entry('incline-barbell-press', () => import('./libraryChest').then((m) => m.inclineBarbellPress));
const weightedChestDip = entry('weighted-chest-dip', () => import('./libraryChest').then((m) => m.weightedChestDip));
const pecDeckFly = entry('pec-deck-fly', () => import('./libraryChest').then((m) => m.pecDeckFly));
const weightedPullUp = entry('weighted-pull-up', () => import('./libraryBack').then((m) => m.weightedPullUp));
const chinUp = entry('chin-up', () => import('./libraryBack').then((m) => m.chinUp));
const chestSupportedTBarRow = entry('chest-supported-t-bar-row', () => import('./libraryBack').then((m) => m.chestSupportedTBarRow));
const facePull = entry('face-pull', () => import('./libraryBack').then((m) => m.facePull));
const hackSquat = entry('hack-squat', () => import('./libraryLegs').then((m) => m.hackSquat));
const bulgarianSplitSquat = entry('bulgarian-split-squat', () => import('./libraryLegs').then((m) => m.bulgarianSplitSquat));
const seatedLegCurl = entry('seated-leg-curl', () => import('./libraryLegs').then((m) => m.seatedLegCurl));
const lyingLegCurl = entry('lying-leg-curl', () => import('./libraryLegs').then((m) => m.lyingLegCurl));
const barbellHipThrust = entry('barbell-hip-thrust', () => import('./libraryLegs').then((m) => m.barbellHipThrust));
const hammerCurl = entry('hammer-curl', () => import('./libraryArms').then((m) => m.hammerCurl));
const inclineDumbbellCurl = entry('incline-dumbbell-curl', () => import('./libraryArms').then((m) => m.inclineDumbbellCurl));
const skullCrusher = entry('skull-crusher', () => import('./libraryArms').then((m) => m.skullCrusher));
const dumbbellLateralRaise = entry('dumbbell-lateral-raise', () => import('./libraryArms').then((m) => m.dumbbellLateralRaise));
const standingCableCrunch = entry('standing-cable-crunch', () => import('./libraryArms').then((m) => m.standingCableCrunch));
// batch 2
const dumbbellBenchPress = entry('dumbbell-bench-press', () => import('./libraryPresses').then((m) => m.dumbbellBenchPress));
const closeGripBenchPress = entry('close-grip-bench-press', () => import('./libraryPresses').then((m) => m.closeGripBenchPress));
const machineChestPress = entry('machine-chest-press', () => import('./libraryPresses').then((m) => m.machineChestPress));
const barbellOverheadPress = entry('barbell-overhead-press', () => import('./libraryPresses').then((m) => m.barbellOverheadPress));
const arnoldPress = entry('arnold-press', () => import('./libraryPresses').then((m) => m.arnoldPress));
const barbellRow = entry('barbell-row', () => import('./libraryPulls').then((m) => m.barbellRow));
const dumbbellRow = entry('dumbbell-row', () => import('./libraryPulls').then((m) => m.dumbbellRow));
const neutralGripPullUp = entry('neutral-grip-pull-up', () => import('./libraryBack').then((m) => m.neutralGripPullUp));
const frontSquat = entry('front-squat', () => import('./libraryLower').then((m) => m.frontSquat));
const splitSquat = entry('split-squat', () => import('./libraryLower').then((m) => m.splitSquat));
const goodMorning = entry('good-morning', () => import('./libraryLower').then((m) => m.goodMorning));
const singleLegCalfRaise = entry('single-leg-calf-raise', () => import('./libraryLower').then((m) => m.singleLegCalfRaise));
const ezBarCurl = entry('ez-bar-curl', () => import('./libraryArmsCore').then((m) => m.ezBarCurl));
const reverseEzBarCurl = entry('reverse-ez-bar-curl', () => import('./libraryArmsCore').then((m) => m.reverseEzBarCurl));
const dumbbellOverheadExtension = entry('dumbbell-overhead-extension', () => import('./libraryArmsCore').then((m) => m.dumbbellOverheadExtension));
const hangingKneeRaise = entry('hanging-knee-raise', () => import('./libraryArmsCore').then((m) => m.hangingKneeRaise));
// batch 3
const lowToHighCableFly = entry('low-to-high-cable-fly', () => import('./libraryChest3').then((m) => m.lowToHighCableFly));
const inclineMachinePress = entry('incline-machine-press', () => import('./libraryChest3').then((m) => m.inclineMachinePress));
const pushUp = entry('push-up', () => import('./libraryChest3').then((m) => m.pushUp));
const diamondPushUp = entry('diamond-push-up', () => import('./libraryChest3').then((m) => m.diamondPushUp));
const dumbbellFly = entry('dumbbell-fly', () => import('./libraryChest3').then((m) => m.dumbbellFly));
const pendlayRow = entry('pendlay-row', () => import('./libraryBack3').then((m) => m.pendlayRow));
const chestSupportedDumbbellRow = entry('chest-supported-dumbbell-row', () => import('./libraryBack3').then((m) => m.chestSupportedDumbbellRow));
const reversePecDeck = entry('reverse-pec-deck', () => import('./libraryBack3').then((m) => m.reversePecDeck));
const machineLateralRaise = entry('machine-lateral-raise', () => import('./libraryBack3').then((m) => m.machineLateralRaise));
const gobletSquat = entry('goblet-squat', () => import('./libraryLegs3').then((m) => m.gobletSquat));
const stiffLegDeadlift = entry('stiff-leg-deadlift', () => import('./libraryLegs3').then((m) => m.stiffLegDeadlift));
const barbellGluteBridge = entry('barbell-glute-bridge', () => import('./libraryLegs3').then((m) => m.barbellGluteBridge));
const cableGluteKickback = entry('cable-glute-kickback', () => import('./libraryLegs3').then((m) => m.cableGluteKickback));
const spiderCurl = entry('spider-curl', () => import('./libraryArms3').then((m) => m.spiderCurl));
const concentrationCurl = entry('concentration-curl', () => import('./libraryArms3').then((m) => m.concentrationCurl));
const dumbbellKickback = entry('dumbbell-kickback', () => import('./libraryArms3').then((m) => m.dumbbellKickback));
const abWheelRollout = entry('ab-wheel-rollout', () => import('./libraryArms3').then((m) => m.abWheelRollout));
// batch 4 (chest, back, shoulders, traps)
const smithMachineBenchPress = entry('smith-machine-bench-press', () => import('./libraryBatch4Presses').then((m) => m.smithMachineBenchPress));
const smithInclinePress = entry('smith-incline-press', () => import('./libraryBatch4Presses').then((m) => m.smithInclinePress));
const declineBarbellPress = entry('decline-barbell-press', () => import('./libraryBatch4Presses').then((m) => m.declineBarbellPress));
const inclineDumbbellFly = entry('incline-dumbbell-fly', () => import('./libraryBatch4Flyes').then((m) => m.inclineDumbbellFly));
const highToLowCableFly = entry('high-to-low-cable-fly', () => import('./libraryBatch4Flyes').then((m) => m.highToLowCableFly));
const dumbbellPullover = entry('dumbbell-pullover', () => import('./libraryBatch4Flyes').then((m) => m.dumbbellPullover));
const seatedBarbellPress = entry('seated-barbell-press', () => import('./libraryBatch4Presses').then((m) => m.seatedBarbellPress));
const smithShoulderPress = entry('smith-shoulder-press', () => import('./libraryBatch4Presses').then((m) => m.smithShoulderPress));
const dumbbellFrontRaise = entry('dumbbell-front-raise', () => import('./libraryBatch4Flyes').then((m) => m.dumbbellFrontRaise));
const bentOverReverseFly = entry('bent-over-reverse-fly', () => import('./libraryBatch4Flyes').then((m) => m.bentOverReverseFly));
const landmineTBarRow = entry('landmine-t-bar-row', () => import('./libraryBatch4Rows').then((m) => m.landmineTBarRow));
const machineRow = entry('machine-row', () => import('./libraryBatch4Rows').then((m) => m.machineRow));
const sealRow = entry('seal-row', () => import('./libraryBatch4Rows').then((m) => m.sealRow));
const invertedRow = entry('inverted-row', () => import('./libraryBatch4Rows').then((m) => m.invertedRow));
const assistedPullUp = entry('assisted-pull-up', () => import('./libraryBatch4Rows').then((m) => m.assistedPullUp));
const trapBarShrug = entry('trap-bar-shrug', () => import('./libraryBatch4Traps').then((m) => m.trapBarShrug));
const smithShrug = entry('smith-shrug', () => import('./libraryBatch4Traps').then((m) => m.smithShrug));
const rackPull = entry('rack-pull', () => import('./libraryBatch4Traps').then((m) => m.rackPull));

// batch 5 (lower body, arms and core)
const trapBarDeadlift = entry('trap-bar-deadlift', () => import('./libraryBatch5Lower').then((m) => m.trapBarDeadlift));
const sumoDeadlift = entry('sumo-deadlift', () => import('./libraryBatch5Lower').then((m) => m.sumoDeadlift));
const smithMachineSquat = entry('smith-machine-squat', () => import('./libraryBatch5Lower').then((m) => m.smithMachineSquat));
const zercherSquat = entry('zercher-squat', () => import('./libraryBatch5Lower').then((m) => m.zercherSquat));
const walkingLunge = entry('walking-lunge', () => import('./libraryBatch5Lower').then((m) => m.walkingLunge));
const hipAbductionMachine = entry('hip-abduction-machine', () => import('./libraryBatch5Machines').then((m) => m.hipAbductionMachine));
const standingLegCurl = entry('standing-leg-curl', () => import('./libraryBatch5Machines').then((m) => m.standingLegCurl));
const singleLegPress = entry('single-leg-press', () => import('./libraryBatch5Machines').then((m) => m.singleLegPress));
const legPressCalfRaise = entry('leg-press-calf-raise', () => import('./libraryBatch5Machines').then((m) => m.legPressCalfRaise));
const barbellCurl = entry('barbell-curl', () => import('./libraryBatch5Arms').then((m) => m.barbellCurl));
const dumbbellCurl = entry('dumbbell-curl', () => import('./libraryBatch5Arms').then((m) => m.dumbbellCurl));
const cableCurl = entry('cable-curl', () => import('./libraryBatch5Arms').then((m) => m.cableCurl));
const ropePushdown = entry('rope-pushdown', () => import('./libraryBatch5Arms').then((m) => m.ropePushdown));
const lyingDumbbellExtension = entry('lying-dumbbell-extension', () => import('./libraryBatch5Arms').then((m) => m.lyingDumbbellExtension));
const benchDip = entry('bench-dip', () => import('./libraryBatch5Arms').then((m) => m.benchDip));
const dumbbellWristCurl = entry('dumbbell-wrist-curl', () => import('./libraryBatch5Arms').then((m) => m.dumbbellWristCurl));
const machineCrunch = entry('machine-crunch', () => import('./libraryBatch5Core').then((m) => m.machineCrunch));
const lyingLegRaise = entry('lying-leg-raise', () => import('./libraryBatch5Core').then((m) => m.lyingLegRaise));

// batch 6
const lowInclineDumbbellPress = entry('low-incline-dumbbell-press', () => import('./libraryBatch6Presses').then((m) => m.lowInclineDumbbellPress));
const cableChestPress = entry('cable-chest-press', () => import('./libraryBatch6Presses').then((m) => m.cableChestPress));
const landminePress = entry('landmine-press', () => import('./libraryBatch6Presses').then((m) => m.landminePress));
const pallofPress = entry('pallof-press', () => import('./libraryBatch6Presses').then((m) => m.pallofPress));
const cableFrontRaise = entry('cable-front-raise', () => import('./libraryBatch6Raises').then((m) => m.cableFrontRaise));
const leanAwayLateralRaise = entry('lean-away-lateral-raise', () => import('./libraryBatch6Raises').then((m) => m.leanAwayLateralRaise));
const cableYRaise = entry('cable-y-raise', () => import('./libraryBatch6Raises').then((m) => m.cableYRaise));
const cableUprightRow = entry('cable-upright-row', () => import('./libraryBatch6Raises').then((m) => m.cableUprightRow));
const cableShrug = entry('cable-shrug', () => import('./libraryBatch6Raises').then((m) => m.cableShrug));
const rearDeltRow = entry('rear-delt-row', () => import('./libraryBatch6Prone').then((m) => m.rearDeltRow));
const kelsoShrug = entry('kelso-shrug', () => import('./libraryBatch6Prone').then((m) => m.kelsoShrug));
const proneTRaise = entry('prone-t-raise', () => import('./libraryBatch6Prone').then((m) => m.proneTRaise));
const proneYRaise = entry('prone-y-raise', () => import('./libraryBatch6Prone').then((m) => m.proneYRaise));
const singleArmPulldown = entry('single-arm-pulldown', () => import('./libraryBatch6Pulls').then((m) => m.singleArmPulldown));
const meadowsRow = entry('meadows-row', () => import('./libraryBatch6Pulls').then((m) => m.meadowsRow));
const singleArmCableRow = entry('single-arm-cable-row', () => import('./libraryBatch6Pulls').then((m) => m.singleArmCableRow));
const wideGripCableRow = entry('wide-grip-cable-row', () => import('./libraryBatch6Pulls').then((m) => m.wideGripCableRow));
const machinePullover = entry('machine-pullover', () => import('./libraryBatch6Pulls').then((m) => m.machinePullover));
// batch 7 (arms and forearms)
const ropeHammerCurl = entry('rope-hammer-curl', () => import('./libraryBatch7Curls').then((m) => m.ropeHammerCurl));
const overheadCableCurl = entry('overhead-cable-curl', () => import('./libraryBatch7Curls').then((m) => m.overheadCableCurl));
const machinePreacherCurl = entry('machine-preacher-curl', () => import('./libraryBatch7Pads').then((m) => m.machinePreacherCurl));
const dumbbellPreacherCurl = entry('dumbbell-preacher-curl', () => import('./libraryBatch7Pads').then((m) => m.dumbbellPreacherCurl));
const cablePreacherCurl = entry('cable-preacher-curl', () => import('./libraryBatch7Pads').then((m) => m.cablePreacherCurl));
const dragCurl = entry('drag-curl', () => import('./libraryBatch7Curls').then((m) => m.dragCurl));
const zottmanCurl = entry('zottman-curl', () => import('./libraryBatch7Curls').then((m) => m.zottmanCurl));
const singleArmCableCurl = entry('single-arm-cable-curl', () => import('./libraryBatch7Curls').then((m) => m.singleArmCableCurl));
const crossBodyHammerCurl = entry('cross-body-hammer-curl', () => import('./libraryBatch7Curls').then((m) => m.crossBodyHammerCurl));
const tricepsDip = entry('triceps-dip', () => import('./libraryBatch7Triceps').then((m) => m.tricepsDip));
const machineDip = entry('machine-dip', () => import('./libraryBatch7Triceps').then((m) => m.machineDip));
const frenchPress = entry('ez-bar-french-press', () => import('./libraryBatch7Triceps').then((m) => m.frenchPress));
const jmPress = entry('jm-press', () => import('./libraryBatch7Triceps').then((m) => m.jmPress));
const machineTricepsExtension = entry('machine-triceps-extension', () => import('./libraryBatch7Pads').then((m) => m.machineTricepsExtension));
const cableKickback = entry('cable-kickback', () => import('./libraryBatch7Triceps').then((m) => m.cableKickback));
const vBarPushdown = entry('pushdown-v-bar', () => import('./libraryBatch7Triceps').then((m) => m.vBarPushdown));
const reverseGripPushdown = entry('reverse-grip-pushdown', () => import('./libraryBatch7Triceps').then((m) => m.reverseGripPushdown));
const dumbbellWristExtension = entry('dumbbell-wrist-extension', () => import('./libraryBatch7Pads').then((m) => m.dumbbellWristExtension));
// batch 8 (quads, glutes, calves and back extensions)
const safetyBarSquat = entry('safety-bar-squat', () => import('./libraryBatch8Squats').then((m) => m.safetyBarSquat));
const pendulumSquat = entry('pendulum-squat', () => import('./libraryBatch8Squats').then((m) => m.pendulumSquat));
const machineVSquat = entry('machine-v-squat', () => import('./libraryBatch8Squats').then((m) => m.machineVSquat));
const beltSquat = entry('belt-squat', () => import('./libraryBatch8Squats').then((m) => m.beltSquat));
const sissySquat = entry('sissy-squat', () => import('./libraryBatch8Squats').then((m) => m.sissySquat));
const reverseNordic = entry('reverse-nordic', () => import('./libraryBatch8Squats').then((m) => m.reverseNordic));
const reverseLunge = entry('reverse-lunge', () => import('./libraryBatch8Lunges').then((m) => m.reverseLunge));
const deficitReverseLunge = entry('deficit-reverse-lunge', () => import('./libraryBatch8Lunges').then((m) => m.deficitReverseLunge));
const stepUp = entry('step-up', () => import('./libraryBatch8Lunges').then((m) => m.stepUp));
const machineHipThrust = entry('machine-hip-thrust', () => import('./libraryBatch8Glutes').then((m) => m.machineHipThrust));
const smithHipThrust = entry('smith-hip-thrust', () => import('./libraryBatch8Glutes').then((m) => m.smithHipThrust));
const singleLegHipThrust = entry('single-leg-hip-thrust', () => import('./libraryBatch8Glutes').then((m) => m.singleLegHipThrust));
const reverseHyperextension = entry('reverse-hyperextension', () => import('./libraryBatch8Glutes').then((m) => m.reverseHyperextension));
const cableHipAbduction = entry('cable-hip-abduction', () => import('./libraryBatch8Glutes').then((m) => m.cableHipAbduction));
const machineGluteKickback = entry('machine-glute-kickback', () => import('./libraryBatch8Glutes').then((m) => m.machineGluteKickback));
const smithCalfRaise = entry('smith-calf-raise', () => import('./libraryBatch8Extensions').then((m) => m.smithCalfRaise));
const donkeyCalfRaise = entry('donkey-calf-raise', () => import('./libraryBatch8Extensions').then((m) => m.donkeyCalfRaise));
const backExtension = entry('back-extension', () => import('./libraryBatch8Extensions').then((m) => m.backExtension));
// batch 9 (hamstrings, hinges, core and carries)
const singleLegRdl = entry('single-leg-rdl', () => import('./libraryBatch9Hinges').then((m) => m.singleLegRdl));
const kickstandRdl = entry('kickstand-rdl', () => import('./libraryBatch9Hinges').then((m) => m.kickstandRdl));
const smithRdl = entry('smith-rdl', () => import('./libraryBatch9Hinges').then((m) => m.smithRdl));
const snatchGripRdl = entry('snatch-grip-rdl', () => import('./libraryBatch9Hinges').then((m) => m.snatchGripRdl));
const conventionalDeadlift = entry('conventional-deadlift', () => import('./libraryBatch9Hinges').then((m) => m.conventionalDeadlift));
const cablePullThrough = entry('cable-pull-through', () => import('./libraryBatch9Hinges').then((m) => m.cablePullThrough));
const kettlebellSwing = entry('kettlebell-swing', () => import('./libraryBatch9Hinges').then((m) => m.kettlebellSwing));
const nordicCurl = entry('nordic-curl', () => import('./libraryBatch9Curls').then((m) => m.nordicCurl));
const gluteHamRaise = entry('glute-ham-raise', () => import('./libraryBatch9Curls').then((m) => m.gluteHamRaise));
const stabilityBallLegCurl = entry('stability-ball-leg-curl', () => import('./libraryBatch9Curls').then((m) => m.stabilityBallLegCurl));
const cableLegCurl = entry('cable-leg-curl', () => import('./libraryBatch9Curls').then((m) => m.cableLegCurl));
const inclineReverseCrunch = entry('incline-reverse-crunch', () => import('./libraryBatch9Core').then((m) => m.inclineReverseCrunch));
const toesToBar = entry('toes-to-bar', () => import('./libraryBatch9Core').then((m) => m.toesToBar));
const weightedDeclineCrunch = entry('weighted-decline-crunch', () => import('./libraryBatch9Core').then((m) => m.weightedDeclineCrunch));
const obliqueCableCrunch = entry('oblique-cable-crunch', () => import('./libraryBatch9Core').then((m) => m.obliqueCableCrunch));
const cableWoodchop = entry('cable-woodchop', () => import('./libraryBatch9Core').then((m) => m.cableWoodchop));
const dumbbellSideBend = entry('dumbbell-side-bend', () => import('./libraryBatch9Core').then((m) => m.dumbbellSideBend));
const farmerCarry = entry('farmer-carry', () => import('./libraryBatch9Carries').then((m) => m.farmerCarry));
const suitcaseCarry = entry('suitcase-carry', () => import('./libraryBatch9Carries').then((m) => m.suitcaseCarry));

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
  // the bigger library: the same movement as a published demo shares it
  'standing-calf-raise': [standingCalfRaise],
  'seated-calf-raise': [seatedCalfRaise],
  'close-grip-pulldown': [closeGripPulldown],
  // and its own: batch 1
  'incline-barbell-press': [inclineBarbellPress],
  'weighted-chest-dip': [weightedChestDip],
  'pec-deck-fly': [pecDeckFly],
  'weighted-pull-up': [weightedPullUp],
  'chin-up': [chinUp],
  'chest-supported-t-bar-row': [chestSupportedTBarRow],
  'face-pull': [facePull],
  'hack-squat': [hackSquat],
  'bulgarian-split-squat': [bulgarianSplitSquat],
  'seated-leg-curl': [seatedLegCurl],
  'lying-leg-curl': [lyingLegCurl],
  'barbell-hip-thrust': [barbellHipThrust],
  'hammer-curl': [hammerCurl],
  'incline-dumbbell-curl': [inclineDumbbellCurl],
  'skull-crusher': [skullCrusher],
  'dumbbell-lateral-raise': [dumbbellLateralRaise],
  'standing-cable-crunch': [standingCableCrunch],
  // batch 2
  'dumbbell-bench-press': [dumbbellBenchPress],
  'close-grip-bench-press': [closeGripBenchPress],
  'machine-chest-press': [machineChestPress],
  'barbell-overhead-press': [barbellOverheadPress],
  'arnold-press': [arnoldPress],
  'barbell-row': [barbellRow],
  'dumbbell-row': [dumbbellRow],
  'neutral-grip-pull-up': [neutralGripPullUp],
  'front-squat': [frontSquat],
  'split-squat': [splitSquat],
  'good-morning': [goodMorning],
  'single-leg-calf-raise': [singleLegCalfRaise],
  'ez-bar-curl': [ezBarCurl],
  'reverse-ez-bar-curl': [reverseEzBarCurl],
  'dumbbell-overhead-extension': [dumbbellOverheadExtension],
  'hanging-knee-raise': [hangingKneeRaise],
  // batch 3
  'low-to-high-cable-fly': [lowToHighCableFly],
  'incline-machine-press': [inclineMachinePress],
  'push-up': [pushUp],
  'diamond-push-up': [diamondPushUp],
  'dumbbell-fly': [dumbbellFly],
  'pendlay-row': [pendlayRow],
  'chest-supported-dumbbell-row': [chestSupportedDumbbellRow],
  'reverse-pec-deck': [reversePecDeck],
  'machine-lateral-raise': [machineLateralRaise],
  'goblet-squat': [gobletSquat],
  'stiff-leg-deadlift': [stiffLegDeadlift],
  'barbell-glute-bridge': [barbellGluteBridge],
  'cable-glute-kickback': [cableGluteKickback],
  'spider-curl': [spiderCurl],
  'concentration-curl': [concentrationCurl],
  'dumbbell-kickback': [dumbbellKickback],
  'ab-wheel-rollout': [abWheelRollout],
  // batch 4
  'smith-machine-bench-press': [smithMachineBenchPress],
  'smith-incline-press': [smithInclinePress],
  'decline-barbell-press': [declineBarbellPress],
  'incline-dumbbell-fly': [inclineDumbbellFly],
  'high-to-low-cable-fly': [highToLowCableFly],
  'dumbbell-pullover': [dumbbellPullover],
  'seated-barbell-press': [seatedBarbellPress],
  'smith-shoulder-press': [smithShoulderPress],
  'dumbbell-front-raise': [dumbbellFrontRaise],
  'bent-over-reverse-fly': [bentOverReverseFly],
  'landmine-t-bar-row': [landmineTBarRow],
  'machine-row': [machineRow],
  'seal-row': [sealRow],
  'inverted-row': [invertedRow],
  'assisted-pull-up': [assistedPullUp],
  'trap-bar-shrug': [trapBarShrug],
  'smith-shrug': [smithShrug],
  'rack-pull': [rackPull],
  // batch 5
  'trap-bar-deadlift': [trapBarDeadlift],
  'sumo-deadlift': [sumoDeadlift],
  'smith-machine-squat': [smithMachineSquat],
  'zercher-squat': [zercherSquat],
  'walking-lunge': [walkingLunge],
  'hip-abduction-machine': [hipAbductionMachine],
  'standing-leg-curl': [standingLegCurl],
  'single-leg-press': [singleLegPress],
  'leg-press-calf-raise': [legPressCalfRaise],
  'barbell-curl': [barbellCurl],
  'dumbbell-curl': [dumbbellCurl],
  'cable-curl': [cableCurl],
  'rope-pushdown': [ropePushdown],
  'lying-dumbbell-extension': [lyingDumbbellExtension],
  'bench-dip': [benchDip],
  'dumbbell-wrist-curl': [dumbbellWristCurl],
  'machine-crunch': [machineCrunch],
  'lying-leg-raise': [lyingLegRaise],
  // batch 6
  'low-incline-dumbbell-press': [lowInclineDumbbellPress],
  'cable-chest-press': [cableChestPress],
  'landmine-press': [landminePress],
  'pallof-press': [pallofPress],
  'cable-front-raise': [cableFrontRaise],
  'lean-away-lateral-raise': [leanAwayLateralRaise],
  'cable-y-raise': [cableYRaise],
  'cable-upright-row': [cableUprightRow],
  'cable-shrug': [cableShrug],
  'rear-delt-row': [rearDeltRow],
  'kelso-shrug': [kelsoShrug],
  'prone-t-raise': [proneTRaise],
  'prone-y-raise': [proneYRaise],
  'single-arm-pulldown': [singleArmPulldown],
  'meadows-row': [meadowsRow],
  'single-arm-cable-row': [singleArmCableRow],
  'wide-grip-cable-row': [wideGripCableRow],
  'machine-pullover': [machinePullover],
  // batch 7
  'rope-hammer-curl': [ropeHammerCurl],
  'overhead-cable-curl': [overheadCableCurl],
  'machine-preacher-curl': [machinePreacherCurl],
  'dumbbell-preacher-curl': [dumbbellPreacherCurl],
  'cable-preacher-curl': [cablePreacherCurl],
  'drag-curl': [dragCurl],
  'zottman-curl': [zottmanCurl],
  'single-arm-cable-curl': [singleArmCableCurl],
  'cross-body-hammer-curl': [crossBodyHammerCurl],
  'triceps-dip': [tricepsDip],
  'machine-dip': [machineDip],
  'ez-bar-french-press': [frenchPress],
  'jm-press': [jmPress],
  'machine-triceps-extension': [machineTricepsExtension],
  'cable-kickback': [cableKickback],
  'pushdown-v-bar': [vBarPushdown],
  'reverse-grip-pushdown': [reverseGripPushdown],
  'dumbbell-wrist-extension': [dumbbellWristExtension],
  // batch 8
  'safety-bar-squat': [safetyBarSquat],
  'pendulum-squat': [pendulumSquat],
  'machine-v-squat': [machineVSquat],
  'belt-squat': [beltSquat],
  'sissy-squat': [sissySquat],
  'reverse-nordic': [reverseNordic],
  'reverse-lunge': [reverseLunge],
  'deficit-reverse-lunge': [deficitReverseLunge],
  'step-up': [stepUp],
  'machine-hip-thrust': [machineHipThrust],
  'smith-hip-thrust': [smithHipThrust],
  'single-leg-hip-thrust': [singleLegHipThrust],
  'reverse-hyperextension': [reverseHyperextension],
  'cable-hip-abduction': [cableHipAbduction],
  'machine-glute-kickback': [machineGluteKickback],
  'smith-calf-raise': [smithCalfRaise],
  'donkey-calf-raise': [donkeyCalfRaise],
  'back-extension': [backExtension],
  // batch 9
  'single-leg-rdl': [singleLegRdl],
  'kickstand-rdl': [kickstandRdl],
  'smith-rdl': [smithRdl],
  'snatch-grip-rdl': [snatchGripRdl],
  'conventional-deadlift': [conventionalDeadlift],
  'cable-pull-through': [cablePullThrough],
  'kettlebell-swing': [kettlebellSwing],
  'nordic-curl': [nordicCurl],
  'glute-ham-raise': [gluteHamRaise],
  'stability-ball-leg-curl': [stabilityBallLegCurl],
  'cable-leg-curl': [cableLegCurl],
  'incline-reverse-crunch': [inclineReverseCrunch],
  'toes-to-bar': [toesToBar],
  'weighted-decline-crunch': [weightedDeclineCrunch],
  'oblique-cable-crunch': [obliqueCableCrunch],
  'cable-woodchop': [cableWoodchop],
  'dumbbell-side-bend': [dumbbellSideBend],
  'farmer-carry': [farmerCarry],
  'suitcase-carry': [suitcaseCarry],
};

export const SHOW_DRAFTS = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_FORM_DEMO_DRAFTS === '1';

/** The demos to show for an exercise (none: no demo yet, or only unchecked drafts on the live site). */
export function demosFor(exKey: string, drafts = SHOW_DRAFTS): DemoEntry[] {
  return (DEMOS[exKey] ?? []).filter((d) => d.checked || drafts);
}

/** Every exercise key with a demo, and the demos (for tests). */
export const DEMO_TABLE: Readonly<Record<string, readonly DemoEntry[]>> = DEMOS;

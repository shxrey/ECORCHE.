import type { Demo } from '@/lib/formDemo/demo';
import { backSquat } from './backSquat';
import { benchPress, cableInclinePress, inclineDbPress } from './benchPresses';
import { seatedCalfRaise, standingCalfRaise } from './calfRaise';
import { dbShoulderPress } from './dbShoulderPress';
import { cableCrunch, hangingLegRaise } from './core';
import { bayesianCurl, ezPreacherCurl, hammerPreacherCurl } from './curls';
import { cableCrossover, cableFly, reverseCrossover } from './flyes';
import { legExtension } from './legExtension';
import { dumbbellLateralRaise, hammerCurl, inclineDumbbellCurl, skullCrusher, standingCableCrunch } from './libraryArms';
import { dumbbellOverheadExtension, ezBarCurl, hangingKneeRaise, reverseEzBarCurl } from './libraryArmsCore';
import { chestSupportedTBarRow, chinUp, facePull, neutralGripPullUp, weightedPullUp } from './libraryBack';
import { inclineBarbellPress, pecDeckFly, weightedChestDip } from './libraryChest';
import { barbellHipThrust, bulgarianSplitSquat, hackSquat, lyingLegCurl, seatedLegCurl } from './libraryLegs';
import { frontSquat, goodMorning, singleLegCalfRaise, splitSquat } from './libraryLower';
import { arnoldPress, barbellOverheadPress, closeGripBenchPress, dumbbellBenchPress, machineChestPress } from './libraryPresses';
import { diamondPushUp, dumbbellFly, inclineMachinePress, lowToHighCableFly, pushUp } from './libraryChest3';
import { chestSupportedDumbbellRow, machineLateralRaise, pendlayRow, reversePecDeck } from './libraryBack3';
import { barbellGluteBridge, cableGluteKickback, gobletSquat, stiffLegDeadlift } from './libraryLegs3';
import { abWheelRollout, concentrationCurl, dumbbellKickback, spiderCurl } from './libraryArms3';
import { bentOverReverseFly, dumbbellFrontRaise, dumbbellPullover, highToLowCableFly, inclineDumbbellFly } from './libraryBatch4Flyes';
import { declineBarbellPress, seatedBarbellPress, smithInclinePress, smithMachineBenchPress, smithShoulderPress } from './libraryBatch4Presses';
import { assistedPullUp, invertedRow, landmineTBarRow, machineRow, sealRow } from './libraryBatch4Rows';
import { rackPull, smithShrug, trapBarShrug } from './libraryBatch4Traps';
import { barbellRow, dumbbellRow } from './libraryPulls';
import { legPress } from './legPress';
import { machineShoulderPress } from './machineShoulderPress';
import { cableLateralRaise, crossbodyLateralRaise } from './raises';
import { closeGripPulldown, straightArmPullover, widePulldown } from './pulldowns';
import { barbellRdl, dumbbellRdl } from './romanianDeadlift';
import { closeGripRow, flexionRow, sagittalRow, seatedCableRow } from './rows';
import { barbellShrug, dumbbellShrug } from './shrugs';
import { crossbodyExtension, overheadCableExtension, overheadRopeExtension, pushdown } from './triceps';
import { reverseWristCurl, wristCurl } from './wristCurl';
import { smithMachineSquat, sumoDeadlift, trapBarDeadlift, walkingLunge, zercherSquat } from './libraryBatch5Lower';
import { hipAbductionMachine, legPressCalfRaise, singleLegPress, standingLegCurl } from './libraryBatch5Machines';
import { barbellCurl, benchDip, cableCurl, dumbbellCurl, dumbbellWristCurl, lyingDumbbellExtension, ropePushdown } from './libraryBatch5Arms';
import { lyingLegRaise, machineCrunch } from './libraryBatch5Core';
import { BATCH7 } from './libraryBatch7';

import { lowInclineDumbbellPress, cableChestPress, landminePress, pallofPress } from './libraryBatch6Presses';
import { cableFrontRaise, leanAwayLateralRaise, cableYRaise, cableUprightRow, cableShrug } from './libraryBatch6Raises';
import { rearDeltRow, kelsoShrug, proneTRaise, proneYRaise } from './libraryBatch6Prone';
import { singleArmPulldown, meadowsRow, singleArmCableRow, wideGripCableRow, machinePullover } from './libraryBatch6Pulls';
import { beltSquat, machineVSquat, pendulumSquat, reverseNordic, safetyBarSquat, sissySquat } from './libraryBatch8Squats';
import { deficitReverseLunge, reverseLunge, stepUp } from './libraryBatch8Lunges';
import { cableHipAbduction, machineGluteKickback, machineHipThrust, reverseHyperextension, singleLegHipThrust, smithHipThrust } from './libraryBatch8Glutes';
import { backExtension, donkeyCalfRaise, smithCalfRaise } from './libraryBatch8Extensions';
import { cablePullThrough, conventionalDeadlift, kettlebellSwing, kickstandRdl, singleLegRdl, smithRdl, snatchGripRdl } from './libraryBatch9Hinges';
import { cableLegCurl, gluteHamRaise, nordicCurl, stabilityBallLegCurl } from './libraryBatch9Curls';
import { cableWoodchop, dumbbellSideBend, inclineReverseCrunch, obliqueCableCrunch, toesToBar, weightedDeclineCrunch } from './libraryBatch9Core';
import { farmerCarry, suitcaseCarry } from './libraryBatch9Carries';

/**
 * Every form demo, loaded at once: for the review sheet
 * (scripts/form-demo-sheet.tsx) and the tests. The site itself loads one
 * at a time when its "Form & science" opens (./index.ts).
 */
export const ALL_DEMOS: Demo[] = [
  // leg day
  machineShoulderPress,
  backSquat,
  legPress,
  barbellRdl,
  legExtension,
  standingCalfRaise,
  seatedCalfRaise,
  wristCurl,
  dbShoulderPress,
  dumbbellRdl,
  reverseWristCurl,
  // push day
  cableInclinePress,
  benchPress,
  inclineDbPress,
  cableFly,
  cableCrossover,
  crossbodyLateralRaise,
  cableLateralRaise,
  overheadCableExtension,
  pushdown,
  crossbodyExtension,
  overheadRopeExtension,
  cableCrunch,
  hangingLegRaise,
  // pull day
  widePulldown,
  closeGripPulldown,
  seatedCableRow,
  flexionRow,
  sagittalRow,
  reverseCrossover,
  dumbbellShrug,
  bayesianCurl,
  ezPreacherCurl,
  straightArmPullover,
  closeGripRow,
  barbellShrug,
  hammerPreacherCurl,
  // the bigger library (Phase 2, batch 1)
  inclineBarbellPress,
  weightedChestDip,
  pecDeckFly,
  weightedPullUp,
  chinUp,
  chestSupportedTBarRow,
  facePull,
  hackSquat,
  bulgarianSplitSquat,
  seatedLegCurl,
  lyingLegCurl,
  barbellHipThrust,
  hammerCurl,
  inclineDumbbellCurl,
  skullCrusher,
  dumbbellLateralRaise,
  standingCableCrunch,
  // batch 2
  dumbbellBenchPress,
  closeGripBenchPress,
  machineChestPress,
  barbellOverheadPress,
  arnoldPress,
  barbellRow,
  dumbbellRow,
  neutralGripPullUp,
  frontSquat,
  splitSquat,
  goodMorning,
  singleLegCalfRaise,
  ezBarCurl,
  reverseEzBarCurl,
  dumbbellOverheadExtension,
  hangingKneeRaise,
  // batch 3
  lowToHighCableFly,
  inclineMachinePress,
  pushUp,
  diamondPushUp,
  dumbbellFly,
  pendlayRow,
  chestSupportedDumbbellRow,
  reversePecDeck,
  machineLateralRaise,
  gobletSquat,
  stiffLegDeadlift,
  barbellGluteBridge,
  cableGluteKickback,
  spiderCurl,
  concentrationCurl,
  dumbbellKickback,
  abWheelRollout,
  // batch 4
  smithMachineBenchPress,
  smithInclinePress,
  declineBarbellPress,
  inclineDumbbellFly,
  highToLowCableFly,
  dumbbellPullover,
  seatedBarbellPress,
  smithShoulderPress,
  dumbbellFrontRaise,
  bentOverReverseFly,
  landmineTBarRow,
  machineRow,
  sealRow,
  invertedRow,
  assistedPullUp,
  trapBarShrug,
  smithShrug,
  rackPull,
  // batch 5
  trapBarDeadlift,
  sumoDeadlift,
  smithMachineSquat,
  zercherSquat,
  walkingLunge,
  hipAbductionMachine,
  standingLegCurl,
  singleLegPress,
  legPressCalfRaise,
  barbellCurl,
  dumbbellCurl,
  cableCurl,
  ropePushdown,
  lyingDumbbellExtension,
  benchDip,
  dumbbellWristCurl,
  machineCrunch,
  lyingLegRaise,
  // batch 6
  lowInclineDumbbellPress,
  cableChestPress,
  landminePress,
  pallofPress,
  cableFrontRaise,
  leanAwayLateralRaise,
  cableYRaise,
  cableUprightRow,
  cableShrug,
  rearDeltRow,
  kelsoShrug,
  proneTRaise,
  proneYRaise,
  singleArmPulldown,
  meadowsRow,
  singleArmCableRow,
  wideGripCableRow,
  machinePullover,
  ...BATCH7,
  // batch 8
  safetyBarSquat,
  pendulumSquat,
  machineVSquat,
  beltSquat,
  sissySquat,
  reverseNordic,
  reverseLunge,
  deficitReverseLunge,
  stepUp,
  machineHipThrust,
  smithHipThrust,
  singleLegHipThrust,
  reverseHyperextension,
  cableHipAbduction,
  machineGluteKickback,
  smithCalfRaise,
  donkeyCalfRaise,
  backExtension,
  // batch 9 (drafts)
  singleLegRdl,
  kickstandRdl,
  smithRdl,
  snatchGripRdl,
  conventionalDeadlift,
  cablePullThrough,
  kettlebellSwing,
  nordicCurl,
  gluteHamRaise,
  stabilityBallLegCurl,
  cableLegCurl,
  inclineReverseCrunch,
  toesToBar,
  weightedDeclineCrunch,
  obliqueCableCrunch,
  cableWoodchop,
  dumbbellSideBend,
  farmerCarry,
  suitcaseCarry,
];

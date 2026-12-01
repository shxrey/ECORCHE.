import type { Demo } from '@/lib/formDemo/demo';
import { backSquat } from './backSquat';
import { benchPress, cableInclinePress, inclineDbPress } from './benchPresses';
import { seatedCalfRaise, standingCalfRaise } from './calfRaise';
import { dbShoulderPress } from './dbShoulderPress';
import { cableCrunch, hangingLegRaise } from './core';
import { cableCrossover, cableFly, reverseCrossover } from './flyes';
import { legExtension } from './legExtension';
import { legPress } from './legPress';
import { machineShoulderPress } from './machineShoulderPress';
import { cableLateralRaise, crossbodyLateralRaise } from './raises';
import { barbellRdl, dumbbellRdl } from './romanianDeadlift';
import { crossbodyExtension, overheadCableExtension, overheadRopeExtension, pushdown } from './triceps';
import { reverseWristCurl, wristCurl } from './wristCurl';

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
  reverseCrossover,
];

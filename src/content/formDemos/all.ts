import type { Demo } from '@/lib/formDemo/demo';
import { backSquat } from './backSquat';
import { seatedCalfRaise, standingCalfRaise } from './calfRaise';
import { dbShoulderPress } from './dbShoulderPress';
import { legExtension } from './legExtension';
import { legPress } from './legPress';
import { machineShoulderPress } from './machineShoulderPress';
import { barbellRdl, dumbbellRdl } from './romanianDeadlift';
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
];

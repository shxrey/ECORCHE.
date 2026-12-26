import { crossBodyHammerCurl, dragCurl, overheadCableCurl, ropeHammerCurl, singleArmCableCurl, zottmanCurl } from './libraryBatch7Curls';
import { cablePreacherCurl, dumbbellPreacherCurl, dumbbellWristExtension, machinePreacherCurl, machineTricepsExtension } from './libraryBatch7Pads';
import { cableKickback, frenchPress, jmPress, machineDip, reverseGripPushdown, tricepsDip, vBarPushdown } from './libraryBatch7Triceps';

// Standalone draft collection for review before linking to the exercise library.
export const BATCH7 = [
  ropeHammerCurl, overheadCableCurl, machinePreacherCurl, dumbbellPreacherCurl, cablePreacherCurl,
  dragCurl, zottmanCurl, singleArmCableCurl, crossBodyHammerCurl,
  tricepsDip, machineDip, frenchPress, jmPress, machineTricepsExtension, cableKickback,
  vBarPushdown, reverseGripPushdown, dumbbellWristExtension,
];

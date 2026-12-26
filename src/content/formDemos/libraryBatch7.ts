import { crossBodyHammerCurl, dragCurl, overheadCableCurl, ropeHammerCurl, singleArmCableCurl, zottmanCurl } from './libraryBatch7Curls';
import { cablePreacherCurl, dumbbellPreacherCurl, dumbbellWristExtension, machinePreacherCurl, machineTricepsExtension } from './libraryBatch7Pads';
import { cableKickback, frenchPress, jmPress, machineDip, reverseGripPushdown, tricepsDip, vBarPushdown } from './libraryBatch7Triceps';

// Keep the review sheet and draft tests in catalog group order.
export const BATCH7 = [
  ropeHammerCurl, overheadCableCurl, machinePreacherCurl, dumbbellPreacherCurl, cablePreacherCurl,
  dragCurl, zottmanCurl, singleArmCableCurl, crossBodyHammerCurl,
  tricepsDip, machineDip, frenchPress, jmPress, machineTricepsExtension, cableKickback,
  vBarPushdown, reverseGripPushdown, dumbbellWristExtension,
];

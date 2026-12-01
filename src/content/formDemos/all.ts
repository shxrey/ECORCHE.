import type { Demo } from '@/lib/formDemo/demo';
import { machineShoulderPress } from './machineShoulderPress';

/**
 * Every form demo, loaded at once: for the review sheet
 * (scripts/form-demo-sheet.tsx) and the tests. The site itself loads one
 * at a time when its "Form & science" opens (./index.ts).
 */
export const ALL_DEMOS: Demo[] = [machineShoulderPress];

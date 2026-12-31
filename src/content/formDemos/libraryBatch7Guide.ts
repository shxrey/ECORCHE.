import { arms, pose, stance, type ArmSpec, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import { orbit } from '@/lib/formDemo/draw';
import type { Demo } from '@/lib/formDemo/demo';
import { mix3, type V2, type V3 } from '@/lib/formDemo/math';
import { cues, elbow, lesson, view, type Redraw } from './libraryBatch5Guide';

export const hand = (p: Pose) => p.arms.R.h;
export const joint = (p: Pose) => p.arms.R.e;
export const shoulder = (p: Pose) => p.shoulder.R;
export const center = (p: Pose) => mix3(hand(p), p.arms.L.h, 0.5);

export function both(t: Trunk, spec: (s: Side) => ArmSpec, feet = stance(t, 14, 15)) {
  return pose(t, arms(t, spec('R'), spec('L')), feet);
}

type Point = (p: Pose) => V3;
type ErrorCue = [id: string, focus: Point, label: string, looks: string, why: string, fix: string];
type Lift = Pick<Demo, 'id' | 'pose' | 'scene' | 'muscles' | 'words' | 'tempo' | 'readouts'> & {
  angle: number;
  redraw?: Redraw;
  offsets?: [V2, V2, V2];
  instructions: [string, string, string];
  mistakes: [ErrorCue, ErrorCue];
};

export function lift({ angle, instructions, mistakes, offsets, ...demo }: Lift): Demo {
  const [setup, action, lower]: [V2, V2, V2] = offsets ?? [[21, 12], [-16, -15], [-19, 4]];
  const steps = cues(
    ['Set up', instructions[0], hand, ...setup],
    [demo.words.conc, instructions[1], shoulder, ...action],
    [demo.words.ecc, instructions[2], joint, ...lower],
  );
  if (demo.tempo) {
    // The cross-body curl includes a second complete rep during the return.
    const [[, down], [, pause], [, up], [, hold]] = demo.tempo;
    steps[0].at = down + pause / 2;
    steps[1].at = down + pause + up + hold / 2;
    steps[2].at = down / 2;
  }
  return lesson({
    ...demo, steps,
    readouts: demo.readouts ?? [{ label: 'Elbow angle', value: elbow }],
    views: [view('angle', angle > 70 ? 'Front' : angle < 0 ? 'Rear angle' : 'Three-quarter', orbit(angle, 5))],
    mistakes: mistakes.map(([id, focus, label, looks, why, fix]) => ({ id, focus, label, looks, why, fix })),
  });
}

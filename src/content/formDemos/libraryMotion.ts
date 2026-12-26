import { arms, pose, stance, type ArmSpec, type Pose, type Side, type Trunk } from '@/lib/formDemo/body';
import type { Demo, Tempo } from '@/lib/formDemo/demo';
import { orbit } from '@/lib/formDemo/draw';
import { mix3, type V3 } from '@/lib/formDemo/math';
import type { MuscleId } from '@/lib/formDemo/muscles';
import { cues, elbow, lesson, view } from './libraryBatch5Guide';

export const middle = (p: Pose) => mix3(p.arms.R.h, p.arms.L.h, 0.5);
export const hand = (p: Pose) => p.arms.R.h;
export const joint = (p: Pose) => p.arms.R.e;
export const shoulder = (p: Pose) => p.shoulder.R;
export const head = (p: Pose) => p.head;
export const hips = (p: Pose) => p.hip;
export const foot = (p: Pose) => p.legs.R.ankle;
export const kneecap = (p: Pose) => p.legs.R.knee;
export const both = (t: Trunk, spec: (s: Side) => ArmSpec, legs = stance(t, 14, 15)) =>
  pose(t, arms(t, spec('R'), spec('L')), legs);

type Point = (p: Pose) => V3;
type ErrorCue = [Point, string, string, string, string];
interface Movement {
  id: string;
  camera: [azimuth: number, elevation?: number];
  work: MuscleId[];
  side?: Side;
  action: string;
  returnWord?: string;
  steps: [string, string, string];
  points?: [Point, Point, Point];
  fault: ErrorCue;
  second: [id: string, ...ErrorCue];
  pose: Demo['pose'];
  scene: Demo['scene'];
  read?: [string, (p: Pose) => number, 'cm'?];
  tempo?: Tempo;
}

/** Keep step jumps at the same checkpoints even for holds and alternating reps. */
export function movement(m: Movement): Demo {
  const [az, el = 5] = m.camera;
  const [start, finish, lower] = m.points ?? [hand, head, joint];
  const [focus, label, looks, why, fix] = m.fault;
  const [id, point, title, symptom, cost, correction] = m.second;
  const [metric, value, unit] = m.read ?? ['Elbow angle', elbow];
  const steps = cues(
    ['Set up', m.steps[0], start, 16, 10],
    [m.action, m.steps[1], finish, 15, -14],
    [m.returnWord ?? 'Lower', m.steps[2], lower, -17, 2],
  );
  // Keep the three numbered dots distinct as wrists pass shoulders.
  const anchors = steps.map(s => s.mark);
  for (const [i, step] of steps.entries()) {
    step.mark = ctx => {
      const [x, y] = anchors[i](ctx);
      const earlier = steps.slice(0, i).map(s => s.mark(ctx));
      const dx = i === 2 ? -16 : 16;
      let shift = 0;
      while (earlier.some(([a, b]) => Math.hypot(x + shift - a, y - b) < 15)) shift += dx;
      return [x + shift, y];
    };
  }
  if (m.tempo) {
    const [[, down], [, pause], [, up], [, hold]] = m.tempo;
    steps[0].at = down + pause / 2;
    steps[1].at = down + pause + up + hold / 2;
    steps[2].at = down / 2;
  }
  return lesson({
    id: m.id, tempo: m.tempo, steps,
    views: [view('angle', az === 0 ? 'Side' : az === 90 ? 'Front' : az < 0 ? 'Rear angle' : 'Three-quarter', orbit(az, el))],
    words: { ecc: m.returnWord ?? 'Lower', conc: m.action },
    muscles: m.work.map((muscle, i) => ({ m: muscle, side: m.side, act: [0.9, 0.7, 0.52][i] })),
    pose: m.pose, scene: m.scene,
    readouts: [{ label: metric, value, show: unit ? v => Math.round(v) + ' ' + unit : undefined }],
    mistakes: [
      { id: 'fault', focus, label, looks, why, fix },
      { id, focus: point, label: title, looks: symptom, why: cost, fix: correction },
    ],
  });
}

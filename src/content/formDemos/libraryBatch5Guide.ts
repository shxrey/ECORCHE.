import type { Pose } from '@/lib/formDemo/body';
import { floor, warn, type Cam, type Canvas } from '@/lib/formDemo/draw';
import type { Demo, Mistake, PhaseKind, Step } from '@/lib/formDemo/demo';
import { angleAt, type V3 } from '@/lib/formDemo/math';

export const X: V3 = [1, 0, 0];
export const Y: V3 = [0, 1, 0];
export const Z: V3 = [0, 0, 1];
export const knee = (p: Pose) => angleAt(p.hipJoint.R, p.legs.R.knee, p.legs.R.ankle);
export const elbow = (p: Pose) => angleAt(p.arms.R.s, p.arms.R.e, p.arms.R.w);
export const hip = (p: Pose) => angleAt(p.neck, p.hip, p.legs.R.knee);
export const ankle = (p: Pose) => angleAt(p.legs.R.knee, p.legs.R.ankle, p.legs.R.ball);
export const view = (id: string, label: string, cam: Cam) => ({ id, label, cam });

export function ground(cv: Canvas, x = 0, span = 63) {
  cv.push(-120, floor(cv, [x, 0, 0], span));
}

// The three checkpoints follow the program tempo. Offsets are screen units,
// so a marker can sit clear of its joint even in an oblique view.
type Point = (p: Pose) => V3;
type Cue = [title: string, text: string, point: Point, dx: number, dy: number];
export function cues(stretch: Cue, lift: Cue, lower: Cue): Step[] {
  return [stretch, lift, lower].map(([title, text, point, dx, dy], i) => ({
    title, text, at: [3.5, 5.1, 1.5][i],
    during: i === 0 ? ['pause'] : i === 1 ? ['conc', 'top'] : ['ecc'],
    mark: ({ cv, pose }) => {
      const [x, y] = cv.P(point(pose));
      return [x + dx, y + dy];
    },
  }));
}

interface Fault extends Mistake {
  focus: (p: Pose) => V3;
}

/** A correction to the pose for the flat drawings only (Demo.drawn). */
export type Redraw = (P: Pose, p: number, mode: string, phase: PhaseKind) => Pose;

/** Only flag the joint while the error is visible. The player draws the correct ghost. */
export function lesson({ mistakes, scene, redraw, ...demo }: Omit<Demo, 'mistakes'> & { mistakes: Fault[]; redraw?: Redraw }): Demo {
  return {
    ...(redraw && { drawn: (p, mode, phase) => redraw(demo.pose(p, mode, phase), p, mode, phase) }),
    ...demo, mistakes,
    scene(ctx) {
      scene(ctx);
      const error = mistakes.find(m => m.id === ctx.mode);
      if (!error) return;
      const a = ctx.cv.P(error.focus(ctx.pose));
      const b = ctx.cv.P(error.focus(ctx.right));
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 3) ctx.cv.over.push(warn(ctx.cv, error.focus(ctx.pose), 7));
    },
  };
}

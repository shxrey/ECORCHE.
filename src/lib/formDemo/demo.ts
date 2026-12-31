import type { Pose } from './body';
import { Canvas, drawFigure, drawGhost, marker, type Cam, type MuscleUse } from './draw';
import { clamp, smooth, type V2 } from './math';

/**
 * What a form demo is made of (one per movement, in src/content/formDemos/),
 * and how one frame of it is drawn. The player (FormDemo.tsx) and the review
 * sheet (scripts/form-demo-sheet.tsx) both draw through renderView.
 */

/** A rep's parts: lowering (eccentric), the pause in the stretch, lifting (concentric), and the moment at the top. */
export type PhaseKind = 'ecc' | 'pause' | 'conc' | 'top';
export type Tempo = readonly (readonly [PhaseKind, number])[];

/** The program's tempo, 3-1-X: 3 s down, 1 s in the stretch, up as fast as you can. */
export const PROGRAM_TEMPO: Tempo = [
  ['ecc', 3],
  ['pause', 1],
  ['conc', 1],
  ['top', 0.35],
];

export interface PhaseAt {
  k: PhaseKind;
  /** this phase's length, s */
  d: number;
  /** how far through it, 0–1 */
  u: number;
  i: number;
  /** the whole rep, s */
  total: number;
  /** time into the rep, s */
  at: number;
}

export const repLength = (tempo: Tempo) => tempo.reduce((s, [, d]) => s + d, 0);

export function phaseAt(t: number, tempo: Tempo): PhaseAt {
  const total = repLength(tempo);
  const at = ((t % total) + total) % total;
  let left = at;
  for (let i = 0; i < tempo.length; i++) {
    const [k, d] = tempo[i];
    if (left < d || i === tempo.length - 1) return { k, d, u: d ? clamp(left / d, 0, 1) : 1, i, total, at };
    left -= d;
  }
  return { k: 'top', d: 0, u: 1, i: tempo.length - 1, total, at };
}

/** Where in the movement: 0 = the stretch (bottom), 1 = fully contracted (top). */
export function progressOf(ph: PhaseAt): number {
  if (ph.k === 'ecc') return 0.5 + 0.5 * Math.cos(Math.PI * ph.u);
  if (ph.k === 'pause') return 0;
  if (ph.k === 'conc') return 0.45 * smooth(ph.u) + 0.55 * (1 - (1 - ph.u) * (1 - ph.u));
  return 1;
}

/** When a phase starts, s into the rep. */
export function startOf(tempo: Tempo, k: PhaseKind): number {
  let a = 0;
  for (const [kk, d] of tempo) {
    if (kk === k) return a;
    a += d;
  }
  return 0;
}

export interface ViewSpec {
  id: string;
  /** the caption under it ("Side", "Front") */
  label: string;
  cam: Cam;
  /** a close-up: this part of the scene only [x, y, width, height], the rest cut off */
  crop?: [number, number, number, number];
}

/** What a demo's scene and marks get to work with, per view and frame. */
export interface Ctx {
  cv: Canvas;
  view: string;
  /** the pose being shown (a mistake, when one is picked) */
  pose: Pose;
  /** the right form at the same moment */
  right: Pose;
  mode: string;
  /** where in the movement, 0 = stretch, 1 = top */
  p: number;
  phase: PhaseKind;
  /** a mistake is showing */
  bad: boolean;
}

export interface Readout {
  label: string;
  value: (P: Pose) => number;
  /** how the number reads (default: whole degrees) */
  show?: (v: number) => string;
  /** a word under it; bad turns it red */
  hint?: (v: number, mode: string) => { text: string; bad?: boolean } | string;
}

export interface Step {
  title: string;
  text: string;
  /** where its marker sits, in the first view's screen units */
  mark: (ctx: Ctx) => V2;
  /** seconds into the rep to show when it's tapped */
  at: number;
  /** while playing, it's the step lit during these phases */
  during?: PhaseKind[];
}

export interface Mistake {
  id: string;
  /** the chip ("Elbows flared") */
  label: string;
  looks: string;
  why: string;
  fix: string;
  /** a different rhythm (rushing, bouncing) */
  tempo?: Tempo;
}

export interface Demo {
  id: string;
  views: ViewSpec[];
  tempo?: Tempo;
  /** the phases' names: what lowering and lifting are called for this lift */
  words: { ecc: string; conc: string; pause?: string; top?: string };
  muscles: readonly MuscleUse[];
  /** the lifter at p (0 = stretch, 1 = top) in a mode ('right' or a mistake's id); phase tells lowering from lifting */
  pose: (p: number, mode: string, phase: PhaseKind) => Pose;
  /**
   * The lifter as the flat drawings show them, where they need a correction to `pose` (a foot off the floor, a rope of
   * one length). The 3D plays `pose` and corrects it its own way (`hold`), so a fix here leaves it as it was checked.
   */
  drawn?: Demo['pose'];
  /** the equipment, guides and labels for a view */
  scene: (ctx: Ctx) => void;
  readouts?: Readout[];
  steps: Step[];
  mistakes: Mistake[];
}

export const tempoOf = (demo: Demo, mode: string): Tempo => demo.mistakes.find((m) => m.id === mode)?.tempo ?? demo.tempo ?? PROGRAM_TEMPO;

const GLOW: Record<PhaseKind, number> = { conc: 1, ecc: 0.8, pause: 0.7, top: 0.55 };

export interface FrameOpts {
  /** the lit step (-1: none) */
  step: number;
  /** show every step's marker (paused) or only the lit one (playing) */
  allMarkers: boolean;
  /** "reduce motion": the muscles don't pulse */
  still: boolean;
}

export interface Frame {
  svg: string;
  bounds: [number, number, number, number];
  ph: PhaseAt;
  pose: Pose;
}

/** One view of one moment (t seconds into the rep) in a mode. */
export function renderView(demo: Demo, vi: number, t: number, mode: string, opts: FrameOpts): Frame {
  const view = demo.views[vi];
  const tempo = tempoOf(demo, mode);
  const ph = phaseAt(t, tempo);
  const p = progressOf(ph);
  const at = demo.drawn ?? demo.pose;
  const P = at(p, mode, ph.k);
  const rph = phaseAt(t, tempoOf(demo, 'right'));
  const right = mode === 'right' ? P : at(progressOf(rph), 'right', rph.k);
  const cv = new Canvas(view.cam);
  if (view.crop) cv.ui = Math.min(1, view.crop[2] / 170);
  drawFigure(cv, P, { muscles: demo.muscles, glow: opts.still ? 0.85 : GLOW[ph.k] });
  const ctx: Ctx = { cv, view: view.id, pose: P, right, mode, p, phase: ph.k, bad: mode !== 'right' };
  demo.scene(ctx);
  if (mode !== 'right') drawGhost(cv, right, P);
  if (vi === 0 && mode === 'right') {
    demo.steps.forEach((s, i) => {
      if (!opts.allMarkers && i !== opts.step) return;
      const [x, y] = s.mark(ctx);
      cv.grow(x - 7 * cv.ui, y - 7 * cv.ui);
      cv.grow(x + 7 * cv.ui, y + 7 * cv.ui);
      cv.over.push(marker(x, y, i + 1, i === opts.step, cv.ui));
    });
  }
  return { svg: cv.svg(), bounds: [cv.minX, cv.minY, cv.maxX, cv.maxY], ph, pose: P };
}

/** Each view's box, big enough for the whole rep in every mode, with a margin. */
export function measure(demo: Demo): [number, number, number, number][] {
  return demo.views.map((view, vi) => {
    if (view.crop) return view.crop;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const mode of ['right', ...demo.mistakes.map((m) => m.id)]) {
      const total = repLength(tempoOf(demo, mode));
      for (let i = 0; i <= 24; i++) {
        const f = renderView(demo, vi, (i / 24) * total, mode, { step: -1, allMarkers: mode === 'right', still: true });
        x0 = Math.min(x0, f.bounds[0]);
        y0 = Math.min(y0, f.bounds[1]);
        x1 = Math.max(x1, f.bounds[2]);
        y1 = Math.max(y1, f.bounds[3]);
      }
    }
    const m = 4;
    return [Math.floor(x0 - m), Math.floor(y0 - m), Math.ceil(x1 - x0 + 2 * m), Math.ceil(y1 - y0 + 2 * m)];
  });
}

/** Which step is lit while the rep plays. */
export function stepDuring(demo: Demo, k: PhaseKind): number {
  return demo.steps.findIndex((s) => s.during?.includes(k));
}

import type { Group, Material } from 'three';
import type { Pose, Side } from '../body';
import { angleAt, type V3 } from '../math';
import type { Kit } from './gear';
import type { Grip } from './skeleton';

/**
 * What a lift adds to the 3D stage: its equipment, and which landmarks the
 * coaching overlay pins to. The movement, tempo, steps, mistakes and their
 * words all come from the demo itself (src/content/formDemos/). The lifts are
 * in lifts/, one file for each group of equipment.
 */

export interface Equipment {
  /** moves it to where the pose has it */
  update: (P: Pose) => void;
}

export interface ArcSpec {
  id: string;
  label: string;
  /** the joint and the two points its angle opens toward, on a side */
  at: (P: Pose, s: Side) => [V3, V3, V3];
  /** cm from the joint */
  r: number;
  /** where its label goes: a point off the body, on the open side of the joint */
  tag: (P: Pose, s: Side) => V3;
  /** measured on the arm farther from the machine, where both show */
  away?: boolean;
}

export interface FaultSpec {
  /** the joints that drift, ringed */
  at: (P: Pose, near: Side) => V3[];
  /** the ring's radius, cm */
  r?: number;
  /** the joint angle that shows it, if one does; the others step aside */
  arc?: string;
  /** the angle that shows it best, when the opening one doesn't */
  view?: { yaw: number; pitch: number };
  /** rings show the whole time (a fault of tempo, or one the ringed joint itself hardly moves in) */
  always?: boolean;
}

export interface PresetSpec {
  id: string;
  label: string;
  yaw: number;
  pitch: number;
}

export interface Lift3D {
  /** opening angle: a three-quarter view that shows the shape and the side at once (degrees; 0 is the lifter's right, 90 their front) */
  open: { yaw: number; pitch: number };
  /** angles besides the demo's own views */
  more?: PresetSpec[];
  grip: Grip;
  /** the side that works, when only one does: what's measured, marked and drawn stays on it wherever it's seen from */
  one?: Side;
  /** the only side whose muscles light, where the drawing leaves the resting one dark and the demo doesn't say so */
  lit?: Side;
  /** its path crosses the body's middle, or runs down the other side, so it's drawn just where it goes: the nearer hand's own, if `travel` gives each hand one (else the right side's path is kept on the near side) */
  across?: boolean;
  /** the arms take turns, the right one first: its path is its own rep, not the wait while the other works */
  turns?: boolean;
  /** its arms roll by their elbows' bend, not by the pose's hint (see `settler`) */
  bend?: boolean;
  /** what the hands do that the demo's pose doesn't say: `plant` for hands flat on something (`p`: how far through the lift, 0 the stretch to 1 the finish) */
  hold?: (P: Pose, now: { p: number; mode: string }) => Pose;
  /** numbers under the picture that are measured another way in 3D, by their labels: an elbow over a hand that's bent back flat, to the wrist */
  reads?: Record<string, (P: Pose) => number>;
  /** `start` is the lifter in the stretch, where a cable is at its shortest or longest */
  build: (kit: Kit, set: Group, start: Pose) => Equipment;
  /** the bar's ghost, for a mistake that moves it */
  ghost?: (kit: Kit, set: Group, glass: Material) => Equipment & { group: Group };
  /** what travels: the bar's path is drawn through it */
  travel: (P: Pose, s: Side) => V3;
  /** its path is one long curve, so it's drawn in more pieces */
  curved?: boolean;
  arcs: ArcSpec[];
  /** where each step's badge sits: at a moment's pose, or capping the end of the bar's path the lift starts from ('low', the stretch) or finishes at ('high') */
  marks: (((now: Pose, low: Pose, high: Pose, s: Side) => V3) | 'low' | 'high')[];
  faults: Record<string, FaultSpec>;
  /** the machine's bulk, for labels to keep off: where, how big (cm), and how much it matters */
  solid?: [V3, number, number][];
  /** a guide line that belongs to the lift (over the middle of the foot) */
  plumb?: { x: number; top: number };
  /** what the picture is fitted to instead of the whole lifter, for a lift seen close up */
  fit?: V3[];
  /** what stands on the floor rolls along it (a wheel, a ball) as the lifter moves */
  rolls?: boolean;
  /** what else has to fit in the picture besides the lifter */
  frame?: V3[];
  /** and what's nice to have in it, on a screen wide enough (a bar's plates) */
  wide?: V3[];
}

export const arcAngle = (a: ArcSpec, P: Pose, s: Side) => angleAt(...a.at(P, s));

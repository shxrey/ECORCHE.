/**
 * The exercise library's extra facts, keyed by exercise ID
 * (docs/custom-routines.md). The exercise picker ranks by them; the cards'
 * own words, muscles and prescriptions stay in program.ts. Written by hand,
 * so they're program content: check them as you would a card.
 *
 * LIBRARY is the protocol's 46. The bigger library (Phase 2) keeps its facts
 * beside its cards, in src/content/catalog/, and shares these patterns and
 * equipment; only the app pages load it (src/lib/routine/catalog.ts).
 */

/** How an exercise moves: the picker's Best matches share one. */
export const PATTERNS = {
  'horizontal-press': 'Horizontal press',
  'vertical-press': 'Vertical press',
  'chest-fly': 'Chest fly',
  'lateral-raise': 'Lateral raise',
  'rear-delt-fly': 'Rear-delt fly',
  'vertical-pull': 'Vertical pull',
  'horizontal-pull': 'Horizontal pull',
  pullover: 'Pullover',
  shrug: 'Shrug',
  curl: 'Curl',
  'triceps-extension': 'Triceps extension',
  'wrist-curl': 'Wrist curl',
  /** knee-led legs work: squats and the leg press */
  squat: 'Squat',
  hinge: 'Hinge',
  'knee-extension': 'Knee extension',
  'calf-raise': 'Calf raise',
  crunch: 'Crunch',
  'leg-raise': 'Leg raise',
  // Since Phase 2: the bigger library's movements (src/content/catalog/).
  dip: 'Dip',
  'front-raise': 'Front raise',
  'upright-row': 'Upright row',
  /** single-leg, knee-led legs work: lunges, split squats, step-ups */
  lunge: 'Lunge',
  'leg-curl': 'Leg curl',
  'hip-thrust': 'Hip thrust',
  'hip-abduction': 'Hip abduction',
  /** hip extension without a hinge's load path: back extensions, kickbacks */
  'hip-extension': 'Hip extension',
  carry: 'Carry',
  'anti-extension': 'Anti-extension',
  rotation: 'Rotation',
  'side-bend': 'Side bend',
} as const;
export type Pattern = keyof typeof PATTERNS;

/** What it's done with. */
export const EQUIPMENT = {
  barbell: 'Barbell',
  'ez-bar': 'EZ bar',
  dumbbell: 'Dumbbells',
  cable: 'Cable',
  machine: 'Machine',
  bodyweight: 'Bodyweight',
  // Since Phase 2 (the bigger library):
  smith: 'Smith machine',
  kettlebell: 'Kettlebell',
  'trap-bar': 'Trap bar',
} as const;
export type Equipment = keyof typeof EQUIPMENT;

/**
 * How its sets are laid out. Only a plain exercise's sets can be changed in
 * V1; the others keep their pattern (Rule 4).
 * - plain: sets of one movement;
 * - left-right: one arm at a time, each arm its own set (L, R);
 * - superset: sets of one movement, then a burnout set of another (3+1);
 * - two-part: two movements, each with its own sets (2+2).
 */
export type Structure = 'plain' | 'left-right' | 'superset' | 'two-part';

export interface LibraryEntry {
  /**
   * What it is, whatever its prescription. The protocol's ten A/B twins
   * (Push A's and Push B's bench press, …) are two exercises, each with its
   * own history, of one lift. Named after the form demo; the two exercises
   * with two demos are named after the whole.
   */
  lift: string;
  pattern: Pattern;
  equipment: Equipment;
  structure: Structure;
}

const entry = (lift: string, pattern: Pattern, equipment: Equipment, structure: Structure = 'plain'): LibraryEntry => ({
  lift,
  pattern,
  equipment,
  structure,
});

/** Every exercise a slot can hold, by exercise ID. V1: the protocol's 46. */
export const LIBRARY: Readonly<Record<string, LibraryEntry>> = {
  // Push A
  'push-a1': entry('cable-incline-press', 'horizontal-press', 'cable'), // Seated Cable Incline Press
  'push-a2': entry('bench-press', 'horizontal-press', 'barbell'), // Flat Barbell Bench Press (peak set)
  'push-a3': entry('incline-db-press', 'horizontal-press', 'dumbbell'), // Incline Dumbbell Press
  'push-a4': entry('incline-cable-fly', 'chest-fly', 'cable'), // Slight-Incline Cable Bench Flyes
  'push-a5': entry('crossbody-lateral-raise', 'lateral-raise', 'cable'), // Crossbody Cable Lateral Raise
  'push-a6': entry('overhead-cable-extension', 'triceps-extension', 'cable'), // Overhead Cable Extensions
  'push-a7': entry('cable-pushdown', 'triceps-extension', 'cable'), // Cable Pushdowns
  'push-a8': entry('cable-crunch', 'crunch', 'cable'), // Cable Crunches
  // Push B
  'push-b1': entry('bench-press', 'horizontal-press', 'barbell'), // Flat Barbell Bench Press
  'push-b2': entry('incline-db-press', 'horizontal-press', 'dumbbell'), // Incline Dumbbell Press (peak set)
  'push-b3': entry('cable-incline-press', 'horizontal-press', 'cable'), // Seated Cable Incline Press
  'push-b4': entry('cable-crossover', 'chest-fly', 'cable'), // Adjustable Cable Crossovers
  'push-b5': entry('cable-lateral-raise', 'lateral-raise', 'cable'), // Cable Lateral Raises
  'push-b6': entry('crossbody-cable-extension', 'triceps-extension', 'cable'), // Crossbody Cable Extensions
  'push-b7': entry('overhead-rope-extension', 'triceps-extension', 'cable'), // Overhead Rope Extensions
  'push-b8': entry('hanging-leg-raise', 'leg-raise', 'bodyweight'), // Hanging Leg Raises
  // Pull A
  'pull-a1': entry('pulldown-superset', 'vertical-pull', 'cable', 'superset'), // Lat Pulldown Superset: 3 wide-grip, then a close-grip burnout
  'pull-a2': entry('seated-cable-row', 'horizontal-pull', 'cable'), // Seated Cable Lat Rows
  'pull-a3': entry('flexion-row', 'horizontal-pull', 'cable'), // Seated Cable Flexion Rows
  'pull-a4': entry('sagittal-row', 'horizontal-pull', 'machine', 'left-right'), // Unilateral Plate-Loaded Sagittal Row (peak set)
  'pull-a5': entry('reverse-cable-crossover', 'rear-delt-fly', 'cable'), // Reverse Cable Crossovers
  'pull-a6': entry('dumbbell-shrug', 'shrug', 'dumbbell'), // Heavy Dumbbell Shrugs
  'pull-a7': entry('bayesian-curl', 'curl', 'cable'), // Face-Away Bayesian Cable Curls
  'pull-a8': entry('ez-preacher-curl', 'curl', 'ez-bar'), // EZ-Bar Preacher Curls
  // Pull B
  'pull-b1': entry('wide-pulldown', 'vertical-pull', 'cable'), // Wide-Grip Cable Pulldowns
  'pull-b2': entry('flexion-row', 'horizontal-pull', 'cable'), // Seated Cable Flexion Rows
  'pull-b3': entry('close-grip-row', 'horizontal-pull', 'cable'), // Seated Close-Grip Cable Rows
  'pull-b4': entry('straight-arm-pullover', 'pullover', 'cable'), // Straight-Arm Cable Pullovers
  'pull-b5': entry('reverse-cable-crossover', 'rear-delt-fly', 'cable'), // Reverse Cable Crossovers
  'pull-b6': entry('barbell-shrug', 'shrug', 'barbell'), // Heavy Barbell Shrugs
  'pull-b7': entry('bayesian-curl', 'curl', 'cable'), // Face-Away Bayesian Cable Curls
  'pull-b8': entry('hammer-preacher-curl', 'curl', 'dumbbell'), // Hammer-Grip Preacher Curls (the demo's dumbbells)
  // Legs A
  'legs-a1': entry('machine-shoulder-press', 'vertical-press', 'machine'), // Seated Machine Shoulder Press
  'legs-a2': entry('back-squat', 'squat', 'barbell'), // Barbell Back Squats
  'legs-a3': entry('leg-press', 'squat', 'machine'), // Leg Press (peak set)
  'legs-a4': entry('barbell-rdl', 'hinge', 'barbell'), // Barbell Romanian Deadlifts
  'legs-a5': entry('leg-extension', 'knee-extension', 'machine'), // Leaned-Back Leg Extensions
  'legs-a6': entry('calf-routine', 'calf-raise', 'machine', 'two-part'), // Calf Routine: 2 standing, 2 seated
  'legs-a7': entry('wrist-curl', 'wrist-curl', 'barbell'), // Barbell Wrist Curls
  // Legs B
  'legs-b1': entry('db-shoulder-press', 'vertical-press', 'dumbbell'), // Seated Dumbbell Shoulder Press
  'legs-b2': entry('back-squat', 'squat', 'barbell'), // Barbell Back Squats
  'legs-b3': entry('leg-press', 'squat', 'machine'), // Leg Press (peak set)
  'legs-b4': entry('dumbbell-rdl', 'hinge', 'dumbbell'), // Dumbbell Romanian Deadlifts
  'legs-b5': entry('leg-extension', 'knee-extension', 'machine'), // Leaned-Back Leg Extensions
  'legs-b6': entry('calf-routine', 'calf-raise', 'machine', 'two-part'), // Calf Routine
  'legs-b7': entry('reverse-wrist-curl', 'wrist-curl', 'barbell'), // Reverse Barbell Curls: a wrist curl, palms down
};

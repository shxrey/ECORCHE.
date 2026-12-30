/**
 * The demos that play in live 3D, by the equipment they share. Each group's
 * file in src/lib/formDemo/three/lifts/ holds its lifts' equipment and
 * landmarks, and loads only when one of them opens. Every other demo, and
 * these too where a browser can't draw 3D, plays as the flat drawing.
 *
 * Kept apart from those files so knowing it doesn't load any 3D code.
 */
const GROUPS = {
  'barbell-squats': ['back-squat', 'front-squat', 'zercher-squat', 'safety-bar-squat'],
  'barbell-hinges': [
    'barbell-rdl',
    'snatch-grip-rdl',
    'stiff-leg-deadlift',
    'conventional-deadlift',
    'sumo-deadlift',
    'rack-pull',
    'good-morning',
    'barbell-glute-bridge',
  ],
  'barbell-upper': ['barbell-curl', 'drag-curl', 'barbell-row', 'pendlay-row', 'barbell-shrug', 'barbell-overhead-press'],
  'barbell-bench': ['bench-press', 'close-grip-bench-press', 'jm-press', 'decline-barbell-press', 'incline-barbell-press', 'seated-barbell-press'],
  'barbell-braced': ['seal-row', 'barbell-hip-thrust', 'wrist-curl', 'reverse-wrist-curl'],
  landmine: ['landmine-t-bar-row', 'meadows-row', 'landmine-press'],
  'ez-bar': ['ez-bar-curl', 'reverse-ez-bar-curl', 'ez-preacher-curl', 'ez-bar-french-press', 'skull-crusher'],
  'cable-station': ['wide-pulldown', 'close-grip-pulldown', 'single-arm-pulldown'],
  'cable-rows': ['seated-cable-row', 'close-grip-row', 'flexion-row', 'wide-grip-cable-row'],
  'cable-bar': ['cable-curl', 'cable-preacher-curl', 'straight-arm-pullover', 'cable-pushdown', 'pushdown-v-bar', 'reverse-grip-pushdown', 'cable-upright-row'],
  'cable-rope': [
    'cable-crunch',
    'oblique-cable-crunch',
    'standing-cable-crunch',
    'rope-hammer-curl',
    'cable-front-raise',
    'cable-pull-through',
    'face-pull',
    'overhead-cable-extension',
    'overhead-rope-extension',
    'rope-pushdown',
  ],
  'cable-cuff': ['cable-hip-abduction', 'cable-glute-kickback', 'cable-leg-curl'],
  'cable-single': [
    'bayesian-curl',
    'single-arm-cable-curl',
    'single-arm-cable-row',
    'cable-lateral-raise',
    'crossbody-lateral-raise',
    'cable-kickback',
    'crossbody-cable-extension',
    'cable-woodchop',
    'pallof-press',
  ],
  'cable-pair': [
    'cable-crossover',
    'high-to-low-cable-fly',
    'low-to-high-cable-fly',
    'incline-cable-fly',
    'cable-chest-press',
    'cable-incline-press',
    'cable-y-raise',
    'reverse-cable-crossover',
    'cable-shrug',
    'overhead-cable-curl',
  ],
  'dumbbell-press': ['dumbbell-bench-press', 'incline-db-press', 'low-incline-dumbbell-press', 'db-shoulder-press', 'arnold-press'],
  'dumbbell-fly': ['dumbbell-fly', 'incline-dumbbell-fly', 'lying-dumbbell-extension', 'dumbbell-pullover', 'dumbbell-overhead-extension'],
  'dumbbell-prone': ['chest-supported-dumbbell-row', 'rear-delt-row', 'kelso-shrug', 'prone-t-raise', 'prone-y-raise', 'spider-curl'],
  'dumbbell-curl': ['concentration-curl', 'dumbbell-preacher-curl', 'hammer-preacher-curl', 'incline-dumbbell-curl'],
  'dumbbell-braced': ['dumbbell-row', 'dumbbell-kickback', 'bulgarian-split-squat', 'dumbbell-wrist-curl', 'dumbbell-wrist-extension'],
  'dumbbell-arms': ['dumbbell-curl', 'hammer-curl', 'cross-body-hammer-curl', 'zottman-curl'],
  'dumbbell-raises': ['dumbbell-front-raise', 'dumbbell-lateral-raise', 'lean-away-lateral-raise', 'bent-over-reverse-fly', 'dumbbell-shrug', 'dumbbell-side-bend'],
  'dumbbell-hinges': ['dumbbell-rdl', 'kickstand-rdl', 'single-leg-rdl'],
  'dumbbell-legs': ['goblet-squat', 'reverse-lunge', 'deficit-reverse-lunge', 'walking-lunge', 'split-squat', 'step-up', 'single-leg-calf-raise'],
  'dumbbell-carries': ['farmer-carry', 'suitcase-carry'],
  'machine-press': ['leg-press', 'single-leg-press', 'leg-press-calf-raise'],
  'machine-squat': ['hack-squat', 'pendulum-squat', 'machine-v-squat', 'belt-squat'],
  'machine-curl': ['leg-extension', 'seated-leg-curl', 'lying-leg-curl', 'standing-leg-curl'],
  'machine-hips': ['glute-ham-raise', 'hip-abduction-machine', 'machine-glute-kickback', 'machine-hip-thrust', 'reverse-hyperextension'],
  'machine-calves': ['standing-calf-raise', 'seated-calf-raise', 'donkey-calf-raise'],
  'machine-push': ['machine-chest-press', 'incline-machine-press', 'machine-shoulder-press', 'machine-dip'],
  'machine-pull': ['assisted-pull-up', 'machine-pullover'],
  'machine-rows': ['machine-row', 'sagittal-row', 'chest-supported-t-bar-row'],
  'machine-flyes': ['pec-deck-fly', 'reverse-pec-deck', 'machine-lateral-raise'],
  'machine-arms': ['machine-preacher-curl', 'machine-triceps-extension', 'machine-crunch'],
  'smith-press': ['smith-machine-bench-press', 'smith-incline-press', 'smith-shoulder-press'],
  'smith-legs': ['smith-machine-squat', 'smith-rdl', 'smith-hip-thrust', 'smith-calf-raise', 'smith-shrug'],
  'hex-bar': ['trap-bar-deadlift', 'trap-bar-shrug'],
  kettlebell: ['kettlebell-swing'],
} as const;

export type LiftGroup = keyof typeof GROUPS;
export const GROUP_3D: ReadonlyMap<string, LiftGroup> = new Map(Object.entries(GROUPS).flatMap(([group, ids]) => ids.map((id) => [id, group as LiftGroup] as const)));

/**
 * The lifts whose 3D the author has approved. The others are built and wait
 * for review: like a draft demo, their 3D shows in development, in the e2e
 * build and on the review page, and the live site keeps the flat drawing.
 */
export const APPROVED_3D: ReadonlySet<string> = new Set([
  ...GROUPS['barbell-squats'],
  ...GROUPS['barbell-hinges'],
  ...GROUPS['barbell-upper'],
  ...GROUPS['barbell-bench'],
  ...GROUPS['barbell-braced'],
  ...GROUPS.landmine,
  ...GROUPS['ez-bar'],
  ...GROUPS['cable-station'],
  ...GROUPS['cable-rows'],
  ...GROUPS['cable-bar'],
  ...GROUPS['cable-rope'],
  ...GROUPS['cable-cuff'],
  ...GROUPS['cable-single'],
  ...GROUPS['cable-pair'],
  ...GROUPS['dumbbell-press'],
  ...GROUPS['dumbbell-fly'],
  ...GROUPS['dumbbell-prone'],
  ...GROUPS['dumbbell-curl'],
  ...GROUPS['dumbbell-braced'],
  ...GROUPS['dumbbell-arms'],
  ...GROUPS['dumbbell-raises'],
  ...GROUPS['dumbbell-hinges'],
  ...GROUPS['dumbbell-legs'],
  ...GROUPS['dumbbell-carries'],
  ...GROUPS['machine-press'],
  ...GROUPS['machine-squat'],
  ...GROUPS['machine-curl'],
  ...GROUPS['machine-hips'],
  ...GROUPS['machine-calves'],
  ...GROUPS['machine-push'],
  ...GROUPS['machine-pull'],
  ...GROUPS['machine-rows'],
  ...GROUPS['machine-flyes'],
  ...GROUPS['machine-arms'],
]);
const REVIEWING = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_FORM_DEMO_DRAFTS === '1';
export const IN_3D: ReadonlySet<string> = new Set([...GROUP_3D.keys()].filter((id) => REVIEWING || APPROVED_3D.has(id)));

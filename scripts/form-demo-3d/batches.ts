import { TRIALS, type Trial } from './groundwork';

/**
 * What each batch's review page shows (page.tsx draws it; docs/form-demos-3d-rollout.md
 * is the plan). Pictures and check results aren't here: the packer picks them
 * up from the batch's own folder, build/3d-rollout/<id>/ (see form-demo-3d-preview.ts).
 */
export interface Batch {
  id: string;
  title: string;
  about: string;
  /** the lifts to compare with their flat drawings: the batch's own */
  lifts: { id: string; name: string; group: 'push' | 'pull' | 'legs' }[];
  liftsAbout: string;
  /** set-ups that try out what later batches need */
  trials?: { about: string; list: Trial[] };
  /** what changed in something already approved: the names of its two pictures are `<id>-before` and `<id>-after` */
  changes?: { id: string; title: string; text: string }[];
  /** found on the way, for a later batch or to decide */
  notes?: { title: string; text: string }[];
}

export const BATCHES: Batch[] = [
  {
    id: 'batch-0',
    title: 'Batch 0: groundwork',
    about: 'No new lifts. This gives the 3D what the next 192 need: hands that hold anything, loads that sit anywhere, a body that holds up in every position, badges that don’t bunch, and checks that run on every lift.',
    liftsAbout: 'The same four as before, each beside its approved flat drawing. The bench press now lies on its bench, and the squat’s and deadlift’s badges have moved.',
    lifts: [
      { id: 'bench-press', name: 'Barbell bench press', group: 'push' },
      { id: 'back-squat', name: 'Back squat', group: 'legs' },
      { id: 'wide-pulldown', name: 'Wide-grip pulldown', group: 'pull' },
      { id: 'barbell-rdl', name: 'Romanian deadlift', group: 'legs' },
    ],
    trials: { about: 'Sixteen test set-ups, not finished lifts. They borrow movements from lifts that aren’t in 3D yet, to try each new part. None of them is in the app.', list: TRIALS },
    changes: [
      { id: 'bench', title: 'The bench press lies on the bench', text: 'The 3D lifter is thicker than the flat one, so the back and head sat 6.6 cm inside the pad. The bench is now 4 cm lower.' },
      { id: 'squat', title: 'Squat badges, from the front', text: 'Badges 2, 3 and 4 sat in one spot. 3 and 4 now mark the two ends of the bar’s path.' },
      { id: 'rdl', title: 'Deadlift badges, on a small phone', text: 'The same fix: 3 and 4 mark the ends of the bar’s path, away from 2 at the hip.' },
    ],
    notes: [
      { title: 'Front squat (Batch 1)', text: 'In the flat drawing’s own pose the elbows meet in the middle and hide the face from the front. It needs a wider elbow position in 3D.' },
      { title: 'Cable glute kickback (flat, live now)', text: 'The cable is drawn coming from behind the lifter, so it would help the kick instead of resisting it. The pulley belongs in front. This is in the live flat drawing too.' },
      { title: 'Pulldown arms', text: 'The upper arm rolls quickly as the pull starts. One setting smooths it, but it changes a lift you’ve approved, so it’s left as it was.' },
    ],
  },
];

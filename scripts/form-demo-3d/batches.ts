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
  /** what changed, side by side: the names of its two pictures are `<id>-before` and `<id>-after` */
  changes?: { title: string; list: { id: string; title: string; text: string }[] };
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
    changes: {
      title: 'What changed in the approved lifts',
      list: [
        { id: 'bench', title: 'The bench press lies on the bench', text: 'The 3D lifter is thicker than the flat one, so the back and head sat 6.6 cm inside the pad. The bench is now 4 cm lower.' },
        { id: 'squat', title: 'Squat badges, from the front', text: 'Badges 2, 3 and 4 sat in one spot. 3 and 4 now mark the two ends of the bar’s path.' },
        { id: 'rdl', title: 'Deadlift badges, on a small phone', text: 'The same fix: 3 and 4 mark the ends of the bar’s path, away from 2 at the hip.' },
      ],
    },
    notes: [
      { title: 'Front squat (Batch 1)', text: 'In the flat drawing’s own pose the elbows meet in the middle and hide the face from the front. It needs a wider elbow position in 3D.' },
      { title: 'Cable glute kickback (flat, live now)', text: 'The cable is drawn coming from behind the lifter, so it would help the kick instead of resisting it. The pulley belongs in front. This is in the live flat drawing too.' },
      { title: 'Pulldown arms', text: 'The upper arm rolls quickly as the pull starts. One setting smooths it, but it changes a lift you’ve approved, so it’s left as it was.' },
    ],
  },
  {
    id: 'batch-1',
    title: 'Batch 1: free barbells',
    about: 'Sixteen barbell lifts in live 3D, each beside its approved flat drawing. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes. The last one is the wide-grip pulldown, with its smoother arms.',
    lifts: [
      { id: 'front-squat', name: 'Front squat', group: 'legs' },
      { id: 'zercher-squat', name: 'Zercher squat', group: 'legs' },
      { id: 'safety-bar-squat', name: 'Safety bar squat', group: 'legs' },
      { id: 'conventional-deadlift', name: 'Conventional deadlift', group: 'legs' },
      { id: 'sumo-deadlift', name: 'Sumo deadlift', group: 'legs' },
      { id: 'rack-pull', name: 'Rack pull', group: 'pull' },
      { id: 'snatch-grip-rdl', name: 'Snatch-grip Romanian deadlift', group: 'legs' },
      { id: 'stiff-leg-deadlift', name: 'Stiff-leg deadlift', group: 'legs' },
      { id: 'good-morning', name: 'Good morning', group: 'legs' },
      { id: 'barbell-glute-bridge', name: 'Glute bridge', group: 'legs' },
      { id: 'barbell-row', name: 'Bent-over row', group: 'pull' },
      { id: 'pendlay-row', name: 'Pendlay row', group: 'pull' },
      { id: 'barbell-shrug', name: 'Shrug', group: 'pull' },
      { id: 'barbell-curl', name: 'Curl', group: 'pull' },
      { id: 'drag-curl', name: 'Drag curl', group: 'pull' },
      { id: 'barbell-overhead-press', name: 'Overhead press', group: 'push' },
      { id: 'wide-pulldown', name: 'Wide-grip pulldown (changed)', group: 'pull' },
    ],
    changes: {
      title: 'Your two decisions',
      list: [
        { id: 'front', title: 'Front squat: elbows off the face', text: 'The hands are wider, and the elbows point ahead of their own shoulders with the upper arms level. The lifter also leans back a few centimetres, so the bar stays over the middle of the foot. The face is clear from the front and from the opening angle, and “Elbows dropping” still clearly drops them.' },
        { id: 'pulldown', title: 'Wide-grip pulldown: a smoother start', text: 'Four moments as the pull starts. The upper arm used to roll up to 17° between two frames; now it’s 5° at most. The bar’s path and the joints haven’t moved.' },
      ],
    },
    notes: [
      { title: 'Wide-grip pulldown: bar in the chest', text: 'At the bottom of the pull, the bar sits about 3 cm inside the upper chest. It was like this when you approved it. Moving the hands forward a little fixes it.' },
      { title: 'Romanian deadlift: bar in the thighs', text: 'In two of its mistakes the bar passes through the legs: “Weight drifting” (9 cm, standing) and “Squatting it” (5 cm). The right form is fine. The new lifts have a fix that would work here too.' },
      { title: 'Glute bridge (flat, live now)', text: 'Its “Hips” number reads 152° at a full rep and 153° when the hips stop low, so it can’t tell them apart. The 3D shows the knee angle instead.' },
    ],
  },
  {
    id: 'batch-2',
    title: 'Batch 2: benches, landmines and EZ bars',
    about: 'Seventeen lifts in live 3D, each beside its approved flat drawing: barbells with a bench, the landmine and the EZ bar. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes. The last two are the pulldown and the Romanian deadlift, with the fixes you asked for.',
    lifts: [
      { id: 'close-grip-bench-press', name: 'Close-grip bench press', group: 'push' },
      { id: 'decline-barbell-press', name: 'Decline bench press', group: 'push' },
      { id: 'incline-barbell-press', name: 'Incline bench press', group: 'push' },
      { id: 'jm-press', name: 'JM press', group: 'push' },
      { id: 'seated-barbell-press', name: 'Seated shoulder press', group: 'push' },
      { id: 'seal-row', name: 'Seal row', group: 'pull' },
      { id: 'barbell-hip-thrust', name: 'Hip thrust', group: 'legs' },
      { id: 'wrist-curl', name: 'Wrist curl', group: 'legs' },
      { id: 'reverse-wrist-curl', name: 'Reverse wrist curl', group: 'legs' },
      { id: 'landmine-t-bar-row', name: 'Landmine T-bar row', group: 'pull' },
      { id: 'meadows-row', name: 'Meadows row', group: 'pull' },
      { id: 'landmine-press', name: 'Landmine press', group: 'push' },
      { id: 'ez-bar-curl', name: 'EZ-bar curl', group: 'pull' },
      { id: 'reverse-ez-bar-curl', name: 'Reverse EZ-bar curl', group: 'pull' },
      { id: 'ez-preacher-curl', name: 'EZ-bar preacher curl', group: 'pull' },
      { id: 'ez-bar-french-press', name: 'EZ-bar French press', group: 'push' },
      { id: 'skull-crusher', name: 'Skull crusher', group: 'push' },
      { id: 'wide-pulldown', name: 'Wide-grip pulldown (changed)', group: 'pull' },
      { id: 'barbell-rdl', name: 'Romanian deadlift (changed)', group: 'legs' },
    ],
    changes: {
      title: 'Your two fixes',
      list: [
        { id: 'pulldown', title: 'Wide-grip pulldown: bar in front of the chest', text: 'The bottom of the pull. The bar sat about 3 cm inside the upper chest; now it stops just in front of it. In the lower half of the pull the hands are 3 to 5 cm further forward.' },
        { id: 'rdl', title: 'Romanian deadlift: bar in front of the legs', text: 'Left, “Weight drifting” while standing: the bar was 9 cm inside the thighs. Right, “Squatting it” at the bottom: it was 5 cm inside the knee. Now it stays in front of the legs in both. The right form looks the same as before.' },
      ],
    },
    notes: [
      { title: 'Preacher curl: “Elbows lifting” differs from the flat drawing', text: 'The words say the upper arms lift off the pad. The flat drawing, live now, tips the elbows down through its pad instead. In 3D they lift, as the words say.' },
      { title: 'Meadows row: where the bar is fixed', text: 'In 3D the bar’s far end is on the floor beside the working arm, and the hand swings round it. The flat drawing has the bar crossing the front leg. The other fist rests on the knee.' },
      { title: 'Landmine T-bar row: a shorter pull', text: 'At the top the hands stop about 5 cm lower than in the flat drawing (8 cm in “Back rounding”), and the plates sit further along the bar. Otherwise the plates would go into the chest.' },
      { title: 'Skull crusher: “Elbows flaring”', text: 'The flat drawing slides the hands out along the bar. In 3D they keep their grip and only the elbows go out.' },
      { title: 'Wrist curls: a close-up', text: 'Both open zoomed in on the forearms, because the movement is too small to see on the whole body. There’s no angle on the picture; the number below it says how far the wrist bends.' },
      { title: 'Landmine T-bar row (flat, live now)', text: 'During “Back rounding” its torso number says “about 45°: good” at 62 to 74°. The 3D uses the same words, so it says so too. I haven’t changed it.' },
    ],
  },
];

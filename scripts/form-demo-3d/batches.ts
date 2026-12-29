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
  {
    id: 'batch-3',
    title: 'Batch 3: cable stations and cable bars',
    about: 'Thirteen lifts in live 3D, each beside its approved flat drawing: six at a seated cable station and seven with a bar on a cable. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes. The last one is the sumo deadlift, with the angle fix you asked for.',
    lifts: [
      { id: 'close-grip-pulldown', name: 'Close-grip pulldown', group: 'pull' },
      { id: 'single-arm-pulldown', name: 'Single-arm pulldown', group: 'pull' },
      { id: 'seated-cable-row', name: 'Seated cable row', group: 'pull' },
      { id: 'close-grip-row', name: 'Close-grip cable row', group: 'pull' },
      { id: 'flexion-row', name: 'Flexion row', group: 'pull' },
      { id: 'wide-grip-cable-row', name: 'Wide-grip cable row', group: 'pull' },
      { id: 'cable-curl', name: 'Cable curl', group: 'pull' },
      { id: 'cable-preacher-curl', name: 'Cable preacher curl', group: 'pull' },
      { id: 'straight-arm-pullover', name: 'Straight-arm pullover', group: 'pull' },
      { id: 'cable-pushdown', name: 'Cable pushdown', group: 'push' },
      { id: 'pushdown-v-bar', name: 'V-bar pushdown', group: 'push' },
      { id: 'reverse-grip-pushdown', name: 'Reverse-grip pushdown', group: 'push' },
      { id: 'cable-upright-row', name: 'Cable upright row', group: 'push' },
      { id: 'sumo-deadlift', name: 'Sumo deadlift (changed)', group: 'legs' },
    ],
    changes: {
      title: 'Your fix',
      list: [
        { id: 'sumo', title: 'Sumo deadlift: one hip angle, not two', text: 'Standing tall, the picture said 159° and the number under it said 149°. They measured the hip in two different ways. Now the picture measures it the way the number does, so both say 149°. The movement is unchanged. A new test compares the two in every 3D lift.' },
      ],
    },
    notes: [
      { title: 'Three seated rows: the feet and the pulley', text: 'The flat drawings bend the ankles further than ankles go and put the heels 3 cm under the floor. In 3D the feet are higher, on a sloping plate, with the knees bent just as much. The pulley is further out, so the cable runs low and straight, as the steps say.' },
      { title: 'Straight-arm pullover: the end of the pull', text: 'The bar stops on the front of the thighs. The flat drawing runs it into them. So “Arms vs torso” ends at 22° here, not 7°, and its note “at the thighs” doesn’t show.' },
      { title: 'Straight-arm pullover: “Hinging to pull” (flat, live now)', text: 'In the flat drawing the lifter jumps from one position to another as each pull starts and ends. In 3D the hinge builds up smoothly instead. I haven’t changed the flat drawing.' },
      { title: 'Rows: some of their numbers (flat, live now)', text: 'The flexion row’s right form is marked “rocking” in red at its own stretch, and its elbows read “-1 cm in front” at the squeeze. The other two say “chest tall” at the end of a rock. The 3D uses the same words, so it says so too. I haven’t changed them.' },
      { title: 'Cable columns', text: 'Every column is full height with its weight stack, which moves with the bar. The flat drawings show only a short post for the low pulleys. A column turns to glass when it comes between you and the lifter.' },
    ],
  },
  {
    id: 'batch-4',
    title: 'Batch 4: ropes and ankle cuffs',
    about: 'Thirteen cable lifts in live 3D, each beside its approved flat drawing: ten with a rope and three with a cuff round one ankle. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes.',
    lifts: [
      { id: 'cable-crunch', name: 'Cable crunch', group: 'push' },
      { id: 'oblique-cable-crunch', name: 'Oblique cable crunch', group: 'push' },
      { id: 'standing-cable-crunch', name: 'Standing cable crunch', group: 'push' },
      { id: 'rope-hammer-curl', name: 'Rope hammer curl', group: 'pull' },
      { id: 'cable-front-raise', name: 'Cable front raise', group: 'push' },
      { id: 'cable-pull-through', name: 'Cable pull-through', group: 'legs' },
      { id: 'face-pull', name: 'Face pull', group: 'pull' },
      { id: 'overhead-cable-extension', name: 'Overhead cable extension', group: 'push' },
      { id: 'overhead-rope-extension', name: 'Overhead rope extension', group: 'push' },
      { id: 'rope-pushdown', name: 'Rope pushdown', group: 'push' },
      { id: 'cable-hip-abduction', name: 'Cable hip abduction', group: 'legs' },
      { id: 'cable-glute-kickback', name: 'Cable glute kickback', group: 'legs' },
      { id: 'cable-leg-curl', name: 'Cable leg curl', group: 'legs' },
    ],
    notes: [
      { title: 'The rope stays one length', text: 'In the flat drawings the rope stretches to follow the hands. Here it doesn’t, and the hands stay on it. That changes the face pull most: the hands finish beside the ears, as the step says, closer together than drawn, so “Elbow bend” ends at 46°, not 73°. In both “Elbows flaring” mistakes the elbows flare and the hands don’t.' },
      { title: 'Cable glute kickback', text: 'The pulley is in front, so the cable resists the kick. The flat drawing has it behind, where it would help. The standing foot is on a low step, because the drawing’s other foot swings 6 cm under the floor.' },
      { title: 'Rope hammer curl and cable front raise', text: 'The flat hammer curl starts with the fists inside the thighs, which doesn’t show from the side. Here they start in front of them. In the front raise the hands are closer together and the column is nearer, so the cable runs between the legs.' },
      { title: 'Cable crunch: one step’s words (flat, live now)', text: 'Step 1 says the rope is “behind your neck”. The flat drawing has it in front of the head, and so does the 3D. I haven’t changed the words.' },
      { title: 'Flat-demo bugs to fix later', text: 'The note you asked for is docs/flat-demo-bugs.md. It lists the pullover jump, the seated rows, the T-bar row, the preacher curl, the glute bridge and the kickback’s pulley, plus three found in this batch: the kickback’s foot, the stretching rope and the cable crunch’s words.' },
    ],
  },
  {
    id: 'batch-5',
    title: 'Batch 5: cable handles',
    about: 'Nineteen cable lifts in live 3D, each beside its approved flat drawing: nine with one handle and ten between two columns. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes.',
    lifts: [
      { id: 'bayesian-curl', name: 'Bayesian curl', group: 'pull' },
      { id: 'single-arm-cable-curl', name: 'Single-arm cable curl', group: 'pull' },
      { id: 'single-arm-cable-row', name: 'Single-arm cable row', group: 'pull' },
      { id: 'cable-lateral-raise', name: 'Cable lateral raise', group: 'push' },
      { id: 'crossbody-lateral-raise', name: 'Crossbody lateral raise', group: 'push' },
      { id: 'cable-kickback', name: 'Cable kickback', group: 'push' },
      { id: 'crossbody-cable-extension', name: 'Crossbody cable extension', group: 'push' },
      { id: 'cable-woodchop', name: 'Cable woodchop', group: 'push' },
      { id: 'pallof-press', name: 'Pallof press', group: 'push' },
      { id: 'cable-crossover', name: 'Cable crossover', group: 'push' },
      { id: 'high-to-low-cable-fly', name: 'High-to-low cable fly', group: 'push' },
      { id: 'low-to-high-cable-fly', name: 'Low-to-high cable fly', group: 'push' },
      { id: 'incline-cable-fly', name: 'Incline cable fly', group: 'push' },
      { id: 'cable-chest-press', name: 'Cable chest press', group: 'push' },
      { id: 'cable-incline-press', name: 'Cable incline press', group: 'push' },
      { id: 'cable-y-raise', name: 'Cable Y raise', group: 'push' },
      { id: 'reverse-cable-crossover', name: 'Reverse cable crossover', group: 'pull' },
      { id: 'cable-shrug', name: 'Cable shrug', group: 'pull' },
      { id: 'overhead-cable-curl', name: 'Overhead cable curl', group: 'pull' },
    ],
    notes: [
      { title: 'Correct form shown in red (flat, live now)', text: 'Besides the flexion row you already know about, five more live flat demos mark their own right form in red: the crossover, the incline cable fly and the reverse crossover for the whole rep, the cable incline press near the top, and the leg press for over half the rep. In 3D I straightened the elbows 4° in the first three, so they read correctly. The cable incline press still says “flared out” near the top, because it uses the demo’s own limit.' },
      { title: 'Reverse cable crossover', text: 'In the flat drawing the forearms pass through each other and the cables would run through the chest. Here one arm crosses over the other and the pulleys are 48 cm further forward. It opens from behind, so you see the rear delts.' },
      { title: 'Low-to-high cable fly and Pallof press', text: 'The flat fly bends the elbows the wrong way while the hands are behind the hips; here they point back. In the Pallof press the handle stands upright in both fists, and the hands start up to 6 cm further forward, off the chest. So “Elbow angle” goes from 50° to 169°, not 41° to 161°.' },
      { title: 'Bayesian curl', text: 'The working hand is 5 cm further out, clear of the thigh. “Elbow bend” starts at 178° (flat: 172°) and “Upper arm” at 23° behind (flat: 26°).' },
      { title: 'Flat-demo bugs to fix later', text: 'None of the flat drawings changed. The new ones are added to docs/flat-demo-bugs.md, for your cleanup pull request.' },
    ],
  },
  {
    id: 'batch-6',
    title: 'Batch 6: dumbbells and a bench',
    about: 'Twenty-five dumbbell lifts in live 3D, each beside its approved flat drawing: five presses, three flyes and extensions, two with one dumbbell in both hands, six face down on an incline, four braced curls, and five with a hand, a foot or the forearms on something. Nothing here is on the live site, and a new lift stays off the approved list until you say so.',
    liftsAbout: 'Pick a lift, then play it, turn it and try its mistakes.',
    lifts: [
      { id: 'incline-db-press', name: 'Incline dumbbell press', group: 'push' },
      { id: 'db-shoulder-press', name: 'Dumbbell shoulder press', group: 'push' },
      { id: 'hammer-preacher-curl', name: 'Hammer preacher curl', group: 'pull' },
      { id: 'dumbbell-bench-press', name: 'Dumbbell bench press', group: 'push' },
      { id: 'low-incline-dumbbell-press', name: 'Low-incline dumbbell press', group: 'push' },
      { id: 'arnold-press', name: 'Arnold press', group: 'push' },
      { id: 'dumbbell-fly', name: 'Dumbbell fly', group: 'push' },
      { id: 'incline-dumbbell-fly', name: 'Incline dumbbell fly', group: 'push' },
      { id: 'lying-dumbbell-extension', name: 'Lying dumbbell extension', group: 'push' },
      { id: 'dumbbell-pullover', name: 'Dumbbell pullover', group: 'push' },
      { id: 'dumbbell-overhead-extension', name: 'Dumbbell overhead extension', group: 'push' },
      { id: 'dumbbell-kickback', name: 'Dumbbell kickback', group: 'push' },
      { id: 'dumbbell-row', name: 'Dumbbell row', group: 'pull' },
      { id: 'chest-supported-dumbbell-row', name: 'Chest-supported dumbbell row', group: 'pull' },
      { id: 'rear-delt-row', name: 'Rear delt row', group: 'pull' },
      { id: 'kelso-shrug', name: 'Kelso shrug', group: 'pull' },
      { id: 'prone-t-raise', name: 'Prone T raise', group: 'pull' },
      { id: 'prone-y-raise', name: 'Prone Y raise', group: 'pull' },
      { id: 'spider-curl', name: 'Spider curl', group: 'pull' },
      { id: 'concentration-curl', name: 'Concentration curl', group: 'pull' },
      { id: 'dumbbell-preacher-curl', name: 'Dumbbell preacher curl', group: 'pull' },
      { id: 'incline-dumbbell-curl', name: 'Incline dumbbell curl', group: 'pull' },
      { id: 'dumbbell-wrist-curl', name: 'Dumbbell wrist curl', group: 'pull' },
      { id: 'dumbbell-wrist-extension', name: 'Dumbbell wrist extension', group: 'pull' },
      { id: 'bulgarian-split-squat', name: 'Bulgarian split squat', group: 'legs' },
    ],
    notes: [
      { title: 'One dumbbell in both hands', text: 'In the pullover and the overhead extension both palms lie flat under the top plate, as the steps say. The flat overhead extension has the hands 34 cm apart, not on the dumbbell. With the wrists bent back, “Elbow bend” tops out at 163° (flat: 169°).' },
      { title: 'Three mistakes redrawn', text: '“Leaning back” in the Arnold press tipped the lifter through the bench: here the shoulders stay on the pad and the lower back arches. “Back arched” in the shoulder press moved less than 2 cm, so it’s bigger here. “Elbow flared” in the row folded the elbow to 19°: here the dumbbell hangs under it.' },
      { title: 'Things that now touch', text: 'The concentration curl’s elbow rests on the thigh, and the split squat’s back foot lies on the bench. In the flat drawings the elbow stops about 6 cm short, and the foot rests only on its ankle.' },
      { title: 'Hands a little further out', text: 'The 3D body is thicker, so the hands pass 2 to 8 cm further out in the incline curl, the kickback, the row, the Kelso shrug and the split squat. Their elbow numbers move by a few degrees.' },
      { title: 'Lying face down', text: 'Five of the six lifts on the incline open from behind, so you see the back working. The spider curl opens from the front.' },
      { title: 'Flat-demo bugs to fix later', text: 'None of the flat drawings changed. Nine new rows are in docs/flat-demo-bugs.md, for your cleanup pull request.' },
    ],
  },
];

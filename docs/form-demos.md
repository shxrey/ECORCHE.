# Form demos: checking and publishing them

Every exercise's "Form & science" on Train opens with an animated demo of the lift (U2 in the redesign review): the lifter at the program's 3-1-X tempo, numbered steps, and the common mistakes drawn over a dashed outline of the right form. There are 37 demos for the 46 exercises; the calf routine and the pulldown superset get a switch between their two parts.

The steps and mistakes are form advice for real people, so a demo stays a draft until it's been checked: drafts show in development (`npm run dev`) and in the browser tests, marked "Draft", and are hidden on the live site.

**Status (2 Dec 2026): all 37 are published.** At your request, Claude read every demo's steps and mistakes against the program's cues, fixed two (the overhead rope extension's "back arching" now says the long head stretches less, and the squat says "sit back and down", as the program does), settled the six choices below, and published them all. If you spot something wrong in one, tell Claude what to change, or take it off the live site by removing its id from `CHECKED`.

Batches 1 to 9 add 159 approved library demos to the 37 protocol demos. That makes 196 unique published demos. Three library lifts share protocol demos, so all 162 catalog lifts have a published demo.

## How to check one (a new demo, or one you want to look at again)

1. Run `npm run dev` and open Train. For each exercise, open its card, tap **Form & science** and:
   - press Play and watch a few reps (and try ½ speed);
   - read the steps, and tap each one to see its moment;
   - pick each mistake and read "Looks like / Why it matters / Fix".
2. Or see them all at once: `npx tsx scripts/form-demo-sheet.tsx form-demos.html`, then open `form-demos.html` in a browser (every demo's frames, steps and mistakes on one page; don't commit the file).
3. Tell Claude which demos are right, and what to change in the others.

## How to publish one, or take one down

Add its id to `CHECKED` in `src/content/formDemos/index.ts` (remove it to hide the demo again). The ids:

| Day | Exercise | Demo id |
|---|---|---|
| Push | Seated Cable Incline Press (A1, B3) | `cable-incline-press` |
| Push | Flat Barbell Bench Press (A2, B1) | `bench-press` |
| Push | Incline Dumbbell Press (A3, B2) | `incline-db-press` |
| Push | Slight-Incline Cable Bench Flyes (A4) | `incline-cable-fly` |
| Push | Crossbody Cable Lateral Raise (A5) | `crossbody-lateral-raise` |
| Push | Overhead Cable Extensions (A6) | `overhead-cable-extension` |
| Push | Cable Pushdowns (A7) | `cable-pushdown` |
| Push | Cable Crunches (A8) | `cable-crunch` |
| Push | Adjustable Cable Crossovers (B4) | `cable-crossover` |
| Push | Cable Lateral Raises (B5) | `cable-lateral-raise` |
| Push | Crossbody Cable Extensions (B6) | `crossbody-cable-extension` |
| Push | Overhead Rope Extensions (B7) | `overhead-rope-extension` |
| Push | Hanging Leg Raises (B8) | `hanging-leg-raise` |
| Pull | Lat Pulldown Superset, 1A wide (A1) and Wide-Grip Cable Pulldowns (B1) | `wide-pulldown` |
| Pull | Lat Pulldown Superset, 1B close grip (A1) | `close-grip-pulldown` |
| Pull | Seated Cable Lat Rows (A2) | `seated-cable-row` |
| Pull | Seated Cable Flexion Rows (A3, B2) | `flexion-row` |
| Pull | Unilateral Plate-Loaded Sagittal Row (A4) | `sagittal-row` |
| Pull | Reverse Cable Crossovers (A5, B5) | `reverse-cable-crossover` |
| Pull | Heavy Dumbbell Shrugs (A6) | `dumbbell-shrug` |
| Pull | Face-Away Bayesian Cable Curls (A7, B7) | `bayesian-curl` |
| Pull | EZ-Bar Preacher Curls (A8) | `ez-preacher-curl` |
| Pull | Seated Close-Grip Cable Rows (B3) | `close-grip-row` |
| Pull | Straight-Arm Cable Pullovers (B4) | `straight-arm-pullover` |
| Pull | Heavy Barbell Shrugs (B6) | `barbell-shrug` |
| Pull | Hammer-Grip Preacher Curls (B8) | `hammer-preacher-curl` |
| Legs | Seated Machine Shoulder Press (A1) | `machine-shoulder-press` |
| Legs | Barbell Back Squats (A2, B2) | `back-squat` |
| Legs | Leg Press (A3, B3) | `leg-press` |
| Legs | Barbell Romanian Deadlifts (A4) | `barbell-rdl` |
| Legs | Leaned-Back Leg Extensions (A5, B5) | `leg-extension` |
| Legs | Calf Routine 6A, standing (A6, B6) | `standing-calf-raise` |
| Legs | Calf Routine 6B, seated (A6, B6) | `seated-calf-raise` |
| Legs | Barbell Wrist Curls (A7) | `wrist-curl` |
| Legs | Seated Dumbbell Shoulder Press (B1) | `db-shoulder-press` |
| Legs | Dumbbell Romanian Deadlifts (B4) | `dumbbell-rdl` |
| Legs | Reverse Barbell Curls (B7) | `reverse-wrist-curl` |

## Live 3D (all 196 lifts)

The lifts in `src/content/formDemos/three.ts` play on a live 3D stage: the approved ones (`APPROVED_3D`: the first four, Batch 1's 16, Batch 2's 17, Batch 3's 13, Batch 4's 13, Batch 5's 19, Batch 6's 25, Batch 7's 22, Batch 8's 19, Batch 9's 15, Batch 10's 11 and Batch 11's 22: all 196) everywhere, and any waiting for the author's review (none now) only in development, in the e2e build and on the review page, like a draft demo. Every other demo, and these where the browser has no WebGL 2 or only a slow software one, plays as the flat drawing. The movement, tempo, steps, mistakes and words are the demo's own: `src/lib/formDemo/three/` only draws its `Pose`.

- `lifts/`: each lift's equipment, joint angles, step marks and which joints a mistake rings, one file per group of lifts that share equipment (`barbellSquats`, `barbellHinges`, `barbellUpper`, `barbellBench`, `barbellBraced`, `landmine`, `ezBar`, `cableStation`, `cableRows`, `cableBar`, `cableRope`, `cableCuff`, `cableSingle`, `cablePair`, `dumbbellPress`, `dumbbellFly`, `dumbbellProne`, `dumbbellCurl`, `dumbbellBraced`, `dumbbellArms`, `dumbbellRaises`, `dumbbellHinges`, `dumbbellLegs`, `dumbbellCarries`, `machinePress`, `machineSquat`, `machineCurl`, `machineHips`, `machineCalves`, `machinePush`, `machinePull`, `machineRows`, `machineFlyes`, `machineArms`, `smithPress`, `smithLegs`, `hexBar`, `kettlebell`, `barPull`, `barCore`, `dips`, `floor`, `kneeling`, `bodyPads`). Opening a lift loads only its group's file. To add a lift: put it in its group's file and in its group in `src/content/formDemos/three.ts`; once the author has approved it, add it to `APPROVED_3D`. `lifts/parts.ts` has what the groups share: a bar in the hands (`bar`), a handle in each hand (`inHands`), a cable's end (`clip`). `bar` also carries what's fitted to it (`fit`: a foam pad, the safety bar's yoke). `lifts/benches.ts` builds flat benches (along the lifter or across), inclines, upright seats, preacher benches, a pad to lie on face down, seats, uprights, steps (`step`) and a post to hold (`post`); `lifts/dumbbells.ts` puts a dumbbell in each working hand, the palms turned by which way the thumbs point, swings the arms clear of the thighs (`aside`, `forward`) and puts the left hand round a post (`byPost`); `lifts/cup.ts` stands one dumbbell on both palms; `barbell`'s `bends` gives a bar its kinks (the safety bar, the EZ bar). `lifts/cables.ts` has the cable equipment: a weight stack (`tower`), a column with its pulley at any height, on any side of the lifter (`yaw`), and a handle on its cable (`onCable`), the handles, sloping foot plates (`footPlates`, with `braced` for the feet on them), and `holding`, a grip by which way the thumbs point, which also keeps the palms from turning over. `lifts/ropes.ts` has the rope (`onRope`: strands of one length, bending from each fist to the clip, drawn by `Kit.strands`), and `handsTo` and `apart` to keep the hands on it. The ankle cuff is in `cableCuff.ts`, its only user. `lifts/handles.ts` has the handle on a cable, one in each hand (`handles`) or one in both (`sharedHandle`): each lift says which way the thumb points, and the wrist and the handle's strap follow the cable within what a wrist can do. A column's pulley can turn to face the hand (`swivel`). `lifts/machines.ts` has what the machines share: parts that move with the lifter in one piece (`riding`), pads and a back pad that meet the 3D body where its skin is (`pad`, `padFrom`, `backrest`), a roller on a lever that turns about a joint (`lever`), shoulder pads (`yoke`), foot plates, weight plates on pegs (`loaded`) and a weight stack beside the lifter (`stackBeside`). `lifts/swings.ts` has handles on levers: `swung` keeps both hands on the circle their handles turn in, and it has the levers' bearings (`housing`), a seat (`stool`) and a head pad (`headrest`). `lifts/smith.ts` is the Smith machine: its rails never move, so where a mistake has the lifter or the bench in the wrong place, `moved` moves them.
- **Options for odd lifts** (`lift.ts`): `lit: 'R'` lights only that side's muscles; `one: 'R'` keeps a one-armed lift's labels, path and angles on that side whichever way it's turned; `across` draws the path just where it goes, for a weight that crosses the middle of the body (a test says when it's needed), and at the nearer hand if `travel` gives each hand its own; `turns` is for arms that alternate, so the path is the right arm's own rep; `fit` frames a small movement close up instead of the whole lifter (the wrist curls); `curved` draws a long curved path in more pieces (the kettlebell swing); `rolls` is for equipment that rolls along the floor (the ab wheel, the ball); `reads` measures a number under the picture another way in 3D (the push-ups' elbow, to the wrist).
- **Hands** (`grip` in `lift.ts`): both round one bar, or each round its own handle at its own angle. A hand can also be open: at rest, flat on something (`plant` in `settle.ts` puts it there), or flat against the plate of the dumbbell it carries (`'flat'`), and `curl` bends its fingers. The open hand is a second generated mesh, `hand.data.ts` (`npx tsx scripts/mannequin.ts --hand`), loaded only for lifts that use it.
- **One movement, two drawings**: 3D plays a demo's `pose` and corrects it in `hold`. The flat views use `drawn` instead when a demo has one: the same movement with its own corrections (helpers in `redraw.ts`; `redraw` in a `lesson`). So fix a flat drawing in `drawn` or `scene`, never in `pose`, or the 3D changes with it. Steps, mistakes and readouts are shared. `flatDemos.test.ts` guards the flat drawings; what was fixed is in [flat-demo-bugs.md](flat-demo-bugs.md).
- **Settling** (`settle.ts`): the flat drawings leave some things unsaid that show in 3D, such as which way up a kneeling foot is. `inTheRound` puts those right for every lift. Set `bend: true` on a lift whose upper arms spin, `hold` to move the hands or change one mistake's pose (it's told how far through the lift it is and which form is showing; `nudge`, for equipment that would brush the thicker 3D body, or `plant`).
- **Keeping a bar off the body** (`lifts/clear.ts`): the flat drawings run some bars through the thighs or the ribs, where it doesn't show. `clear` slides a bar along the 3D skin instead (`hang` for straight arms, `low` for plates on the floor), `reachOut` swings bent arms forward until what they carry is off the chest, `shift` moves the lifter over feet that stay put, and `headUp` rests a lying lifter's head on the floor.
- **Checks every lift gets by being on the list** (`lifts.test.ts`, no drawing needed): closed hands are round something and not inside the body themselves, flat hands touch what they're on, nothing goes through the body (2 cm for hard things, 4 cm for pads, 7 cm for pads in a mistake), nothing is under the floor, what stands on the floor doesn't slide during a rep, what rolls along it turns as far as it goes, no limb rolls 10° or more between two frames, no joint jumps, no foot is upside down, both palms face the same way when the arms mirror each other, an angle on the picture is the same as the number under it, the head and hands stay in the picture in every mistake, at least one of a mistake's rings shows from the angle it turns to, and no three badges bunch or two tap areas overlap at any step, set angle or screen size. A bar's depth is measured from its own middle line, since a thin one deep inside a leg is close to no skin at all. The few lifts allowed deeper are listed in the test (`DEEPER`), with why. `touch.ts` does the measuring; only the tests load it. `three.test.ts` checks the lifts match their demos.
- **Badges** (`hud.ts`): a badge for a moment goes on the end of the path (`'low'`, `'high'`), one for a body part stays on the part. If three still crowd together, the unlit ones shrink to dots. Tap areas shrink where badges are close.
- `mannequin.data.ts` and `hand.data.ts` are generated: change `scripts/mannequin/anatomy.ts` and run `npx tsx scripts/mannequin.ts` (`--fast` for a rough one). It holds the right half of the figure, packed tightly (`scripts/mannequin/pack.ts` writes it, `three/mesh.ts` reads it: change the two together); the browser unpacks it once and mirrors it.
- A frame must stay cheap on a phone, and most of its cost is the page, not the 3D. So the labels move by `transform`, lines use `points` (not `d`, which restyles the page), and numbers and words change about 12 times a second. The picture gets coarser only when the graphics chip is the slow part.
- **Fingers on the stage** (`handle` in `rig.ts`): the page keeps its scroll. Until the stage is picked up (a tap, or a drag that goes more sideways than up or down), an up-or-down swipe is the page's, and pressing a step's badge never picks it up. `rig.test.ts` sends it pointers, and `e2e/form-demo-3d.spec.ts` real touches.
- **When the 3D fails** (setting up, on its first picture, or because the browser drops its WebGL context), the stage takes itself down and the flat drawing plays until the demo is opened again. It doesn't try to restore a lost context. `Stage` undoes what it has made in reverse order (`undo`), so a new thing that needs taking down goes on that list where it's made.
- Under a 3D lift, the timeline's marker runs on a rail below the phases, so it never crosses their names (`.fd-player[data-solid]`). The flat demos keep theirs.
- **Review page:** `npx tsx scripts/form-demo-3d-preview.ts [batch-11]` packs a batch into one page, `build/3d-rollout/<batch>/index.html` (run a build first for the site's fonts). It shows each lift's 3D beside its approved flat drawing. What's in a batch is `scripts/form-demo-3d/batches.ts`; before-and-after pictures (`shots/`) and check results (`checks.json`) come from the batch's folder. Its "Frame rate" button shows the speed on the device in your hand.
- To open that page on a phone on the same Wi-Fi: `node scripts/form-demo-3d-phone.mjs [batch-11]`, then the address it prints. It shares only that page, until you stop it (Ctrl+C).

## Choices made where the program's text left one

These are how the demos read the program. Say if any should change.

- **Adjustable Cable Crossovers (push-b4)**: the cue said "a low-to-high crossing path", but also "pulleys from a slightly higher position" and "meeting your hands in front of your hips", which is a high-to-low path. The demo follows the pulleys-high, hands-at-the-hips version. Settled on 4 Dec 2026: the cue now says "high-to-low" too, so the program's text matches the demo (the correction is in `workoutFixes`, `scripts/legacy-fragments.mjs`).
- **Cable Lateral Raises (push-b5)**: "cable positioned at the low pulley in front of you". The demo faces the low pulley and raises one arm out to the side.
- **Reverse Barbell Curls (legs-b7)**: the cue describes reverse *wrist* curls (wrist only, forearms braced), so that's what the demo shows.
- **Overhead Cable Extensions (push-a6)**: the cue doesn't say where the cable is. The demo faces away from a pulley at about head height, one foot forward, leaning forward (push-b7 is the low-pulley version).
- **Seated Cable Incline Press (push-a1, push-b3)**: drawn on a ~35° incline bench between two low pulleys.
- **Flat Barbell Bench Press**: "brief chest touch", so the demo touches for 0.4 s instead of the usual 1-second pause.

## The bigger library (Phase 2)

**Batches 1 to 9 are published.** The author reviewed and approved the 86 in Batches 1 to 5 on 22 Dec 2026 and the 73 in Batches 6 to 9 on 26 Dec 2026. The nine batches contain 17, 16, 17, 18, 18, 18, 18, 18 and 19 demos respectively. Each uses its exercise ID from `src/content/catalog/`. The local review sheets are `phase2-demos-review.html` for Batches 1 and 2, then `phase2-batch3-review.html`, `phase2-batch4-review.html`, `phase2-batch5-review.html`, `build/review-sheets/batch6.html`, `build/review-sheets/batch7.html`, `build/review-sheets/batch8.html` and `build/review-sheets/batch9.html`.

**Later batches start as drafts**, outside `CHECKED`, until you've reviewed them. While a demo is a draft, the live site shows its exercise's muscles on the figure instead (`FormDemoOrMap`). Review a batch on one page with `npx tsx scripts/form-demo-sheet.tsx form-demos.html <ids>`, giving its demo ids (the file is gitignored; a batch is about 4 MB and opens in the app's own browser too), then publish each one you're happy with by adding its id to `CHECKED`.

### Batch 1 (published)

| Library exercise | Demo id (file) |
|---|---|
| Incline Barbell Bench Press | `incline-barbell-press` (libraryChest.ts) |
| Weighted Chest Dips | `weighted-chest-dip` (libraryChest.ts) |
| Pec Deck Fly | `pec-deck-fly` (libraryChest.ts) |
| Weighted Pull-Ups | `weighted-pull-up` (libraryBack.ts) |
| Chin-Ups | `chin-up` (libraryBack.ts) |
| Chest-Supported T-Bar Row | `chest-supported-t-bar-row` (libraryBack.ts) |
| Face Pulls | `face-pull` (libraryBack.ts) |
| Hack Squat | `hack-squat` (libraryLegs.ts) |
| Bulgarian Split Squat | `bulgarian-split-squat` (libraryLegs.ts) |
| Seated Leg Curl | `seated-leg-curl` (libraryLegs.ts) |
| Lying Leg Curl | `lying-leg-curl` (libraryLegs.ts) |
| Barbell Hip Thrust | `barbell-hip-thrust` (libraryLegs.ts) |
| Hammer Curls | `hammer-curl` (libraryArms.ts) |
| Incline Dumbbell Curls | `incline-dumbbell-curl` (libraryArms.ts) |
| Skull Crushers | `skull-crusher` (libraryArms.ts) |
| Dumbbell Lateral Raises | `dumbbell-lateral-raise` (libraryArms.ts) |
| Standing Cable Crunch | `standing-cable-crunch` (libraryArms.ts) |

### Batch 2 (published)

| Library exercise | Demo id (file) |
|---|---|
| Flat Dumbbell Bench Press | `dumbbell-bench-press` (libraryPresses.ts) |
| Close-Grip Bench Press | `close-grip-bench-press` (libraryPresses.ts) |
| Seated Machine Chest Press | `machine-chest-press` (libraryPresses.ts) |
| Standing Barbell Overhead Press | `barbell-overhead-press` (libraryPresses.ts) |
| Arnold Press | `arnold-press` (libraryPresses.ts) |
| Barbell Bent-Over Row | `barbell-row` (libraryPulls.ts) |
| One-Arm Dumbbell Row | `dumbbell-row` (libraryPulls.ts) |
| Neutral-Grip Pull-Ups | `neutral-grip-pull-up` (libraryBack.ts, with the pull-up and chin-up) |
| Barbell Front Squat | `front-squat` (libraryLower.ts) |
| Dumbbell Split Squat | `split-squat` (libraryLower.ts) |
| Barbell Good Morning | `good-morning` (libraryLower.ts) |
| Single-Leg Dumbbell Calf Raise | `single-leg-calf-raise` (libraryLower.ts) |
| EZ-Bar Curl | `ez-bar-curl` (libraryArmsCore.ts) |
| Reverse-Grip EZ-Bar Curl | `reverse-ez-bar-curl` (libraryArmsCore.ts) |
| Seated Dumbbell Overhead Extension | `dumbbell-overhead-extension` (libraryArmsCore.ts) |
| Hanging Knee Raise | `hanging-knee-raise` (libraryArmsCore.ts) |

### Batch 3 (published)

| Library exercise | Demo id (file) |
|---|---|
| Low-to-High Cable Fly | `low-to-high-cable-fly` (libraryChest3.ts) |
| Incline Machine Press | `incline-machine-press` (libraryChest3.ts) |
| Push-Ups | `push-up` (libraryChest3.ts, with the diamond push-up) |
| Diamond Push-Ups | `diamond-push-up` (libraryChest3.ts) |
| Flat Dumbbell Fly | `dumbbell-fly` (libraryChest3.ts) |
| Pendlay Row | `pendlay-row` (libraryBack3.ts) |
| Chest-Supported Dumbbell Row | `chest-supported-dumbbell-row` (libraryBack3.ts) |
| Reverse Pec Deck | `reverse-pec-deck` (libraryBack3.ts) |
| Machine Lateral Raise | `machine-lateral-raise` (libraryBack3.ts) |
| Goblet Squat | `goblet-squat` (libraryLegs3.ts) |
| Stiff-Leg Deadlift | `stiff-leg-deadlift` (libraryLegs3.ts) |
| Barbell Glute Bridge | `barbell-glute-bridge` (libraryLegs3.ts) |
| Cable Glute Kickback | `cable-glute-kickback` (libraryLegs3.ts) |
| Spider Curl | `spider-curl` (libraryArms3.ts) |
| Concentration Curl | `concentration-curl` (libraryArms3.ts) |
| Dumbbell Kickback | `dumbbell-kickback` (libraryArms3.ts) |
| Ab Wheel Rollout | `ab-wheel-rollout` (libraryArms3.ts) |

### Batch 4 (published)

18 of the most used chest, back, shoulder and trap lifts that still had no demo, picked by how often lifters log them (strengthlevel.com's counts, 22 Dec 2026); four gym staples without a count there were added by judgement (`smith-incline-press`, `smith-shoulder-press`, `assisted-pull-up`, `high-to-low-cable-fly`).

| Library exercise | Demo id (file) |
|---|---|
| Smith Machine Bench Press | `smith-machine-bench-press` (libraryBatch4Presses.ts) |
| Smith Machine Incline Press | `smith-incline-press` (libraryBatch4Presses.ts) |
| Decline Barbell Bench Press | `decline-barbell-press` (libraryBatch4Presses.ts) |
| Incline Dumbbell Fly | `incline-dumbbell-fly` (libraryBatch4Flyes.ts) |
| High-to-Low Cable Fly | `high-to-low-cable-fly` (libraryBatch4Flyes.ts) |
| Dumbbell Pullover | `dumbbell-pullover` (libraryBatch4Flyes.ts) |
| Seated Barbell Shoulder Press | `seated-barbell-press` (libraryBatch4Presses.ts) |
| Smith Machine Shoulder Press | `smith-shoulder-press` (libraryBatch4Presses.ts) |
| Dumbbell Front Raise | `dumbbell-front-raise` (libraryBatch4Flyes.ts) |
| Bent-Over Dumbbell Reverse Fly | `bent-over-reverse-fly` (libraryBatch4Flyes.ts) |
| Landmine T-Bar Row | `landmine-t-bar-row` (libraryBatch4Rows.ts) |
| Seated Machine Row | `machine-row` (libraryBatch4Rows.ts) |
| Barbell Seal Row | `seal-row` (libraryBatch4Rows.ts) |
| Inverted Row | `inverted-row` (libraryBatch4Rows.ts) |
| Assisted Pull-Up Machine | `assisted-pull-up` (libraryBatch4Rows.ts) |
| Trap Bar Shrug | `trap-bar-shrug` (libraryBatch4Traps.ts) |
| Smith Machine Shrug | `smith-shrug` (libraryBatch4Traps.ts) |
| Rack Pull | `rack-pull` (libraryBatch4Traps.ts) |

### Batch 5 (published)

The selection uses [Strength Level community lift counts](https://strengthlevel.com/strength-standards) as a demand proxy, grouped by movement where equipment varies. It excludes entries with chest, back, shoulder or trap tags. The local sheet is `phase2-batch5-review.html`. The alternating curl runs a full 3-1-X cycle per arm.

| Library exercise | Demo id (file) |
|---|---|
| Trap Bar Deadlift | `trap-bar-deadlift` (libraryBatch5Lower.ts) |
| Sumo Deadlift | `sumo-deadlift` (libraryBatch5Lower.ts) |
| Smith Machine Squat | `smith-machine-squat` (libraryBatch5Lower.ts) |
| Zercher Squat | `zercher-squat` (libraryBatch5Lower.ts) |
| Walking Lunge | `walking-lunge` (libraryBatch5Lower.ts) |
| Seated Hip Abduction | `hip-abduction-machine` (libraryBatch5Machines.ts) |
| Standing Single-Leg Curl | `standing-leg-curl` (libraryBatch5Machines.ts) |
| Single-Leg Leg Press | `single-leg-press` (libraryBatch5Machines.ts) |
| Leg Press Calf Raise | `leg-press-calf-raise` (libraryBatch5Machines.ts) |
| Barbell Curl | `barbell-curl` (libraryBatch5Arms.ts) |
| Alternating Dumbbell Curl | `dumbbell-curl` (libraryBatch5Arms.ts) |
| Straight-Bar Cable Curl | `cable-curl` (libraryBatch5Arms.ts) |
| Rope Pushdown | `rope-pushdown` (libraryBatch5Arms.ts) |
| Lying Dumbbell Triceps Extension | `lying-dumbbell-extension` (libraryBatch5Arms.ts) |
| Bench Dips | `bench-dip` (libraryBatch5Arms.ts) |
| Seated Dumbbell Wrist Curl | `dumbbell-wrist-curl` (libraryBatch5Arms.ts) |
| Machine Crunch | `machine-crunch` (libraryBatch5Core.ts) |
| Lying Leg Raise | `lying-leg-raise` (libraryBatch5Core.ts) |

### Batch 6 (published 26 Dec 2026)

Local sheet `build/review-sheets/batch6.html`. Angles run from the right side (0°) toward the front (90°). One-sided lifts show the right side unless specified.

| Library exercise | Demo id (file) | Camera and setup |
|---|---|---|
| Low-Incline Dumbbell Press | `low-incline-dumbbell-press` (libraryBatch6Presses.ts) | 30° · 15° bench, paired dumbbells, palms forward |
| Standing Cable Chest Press | `cable-chest-press` (libraryBatch6Presses.ts) | 26° · split stance, chest-high D-handles |
| Half-Kneeling Landmine Press | `landmine-press` (libraryBatch6Presses.ts) | 19° · right knee down, neutral sleeve grip, fixed floor pivot |
| Pallof Press | `pallof-press` (libraryBatch6Presses.ts) | 52° · two hands at sternum, lateral cable, two-second hold |
| Cable Front Raise | `cable-front-raise` (libraryBatch6Raises.ts) | 25° · low rope from behind, neutral grip |
| Lean-Away Dumbbell Lateral Raise | `lean-away-lateral-raise` (libraryBatch6Raises.ts) | 79° · left hand on post, right dumbbell, neutral grip |
| Cable Y-Raise | `cable-y-raise` (libraryBatch6Raises.ts) | 78° · opposite low pulleys, thumbs up |
| Cable Upright Row | `cable-upright-row` (libraryBatch6Raises.ts) | 61° · low straight bar, shoulder-width overhand |
| Cable Shrug | `cable-shrug` (libraryBatch6Raises.ts) | 53° · two low pulleys, neutral handles |
| Chest-Supported Rear-Delt Row | `rear-delt-row` (libraryBatch6Prone.ts) | -55° · 35° incline, flared neutral dumbbells |
| Kelso Shrug | `kelso-shrug` (libraryBatch6Prone.ts) | -38° · incline support, hanging dumbbells |
| Prone T-Raise | `prone-t-raise` (libraryBatch6Prone.ts) | -62° · incline pad, light bells, thumbs up |
| Prone Y-Raise | `prone-y-raise` (libraryBatch6Prone.ts) | -62° · incline pad, light bells, thumbs up |
| Single-Arm Cable Pulldown | `single-arm-pulldown` (libraryBatch6Pulls.ts) | 39° · seated, single neutral D-handle |
| Meadows Row | `meadows-row` (libraryBatch6Pulls.ts) | 14° · overhand sleeve, staggered feet, left hand braced |
| Standing Single-Arm Cable Row | `single-arm-cable-row` (libraryBatch6Pulls.ts) | 28° · split stance, chest-high neutral handle |
| Wide-Grip Cable Row | `wide-grip-cable-row` (libraryBatch6Pulls.ts) | −62° (13° above, rear view of mid back) · seated low cable, wide pronated bar |
| Machine Pullover | `machine-pullover` (libraryBatch6Pulls.ts) | 18° · shoulder pivot, elbow pads, relaxed grip |

### Batch 7 (published 26 Dec 2026)

Eighteen arm and forearm lifts: nine curls, eight triceps lifts and a wrist extension. The local sheet is `build/review-sheets/batch7.html`. The cross-body hammer curl shows a full rep on each side.

| Library exercise | Demo id (file) |
|---|---|
| Rope Hammer Curl | `rope-hammer-curl` (libraryBatch7Curls.ts) |
| Overhead Cable Curl | `overhead-cable-curl` (libraryBatch7Curls.ts) |
| Machine Preacher Curl | `machine-preacher-curl` (libraryBatch7Pads.ts) |
| Single-Arm Dumbbell Preacher Curl | `dumbbell-preacher-curl` (libraryBatch7Pads.ts) |
| Cable Preacher Curl | `cable-preacher-curl` (libraryBatch7Pads.ts) |
| Barbell Drag Curl | `drag-curl` (libraryBatch7Curls.ts) |
| Zottman Curl | `zottman-curl` (libraryBatch7Curls.ts) |
| Single-Arm Cable Curl | `single-arm-cable-curl` (libraryBatch7Curls.ts) |
| Cross-Body Hammer Curl | `cross-body-hammer-curl` (libraryBatch7Curls.ts) |
| Parallel-Bar Triceps Dips | `triceps-dip` (libraryBatch7Triceps.ts) |
| Seated Dip Machine | `machine-dip` (libraryBatch7Triceps.ts) |
| Seated EZ-Bar French Press | `ez-bar-french-press` (libraryBatch7Triceps.ts) |
| JM Press | `jm-press` (libraryBatch7Triceps.ts) |
| Machine Triceps Extension | `machine-triceps-extension` (libraryBatch7Pads.ts) |
| Cable Triceps Kickback | `cable-kickback` (libraryBatch7Triceps.ts) |
| V-Bar Pushdown | `pushdown-v-bar` (libraryBatch7Triceps.ts) |
| Reverse-Grip Pushdown | `reverse-grip-pushdown` (libraryBatch7Triceps.ts) |
| Dumbbell Wrist Extension | `dumbbell-wrist-extension` (libraryBatch7Pads.ts) |

### Batch 8 (published 26 Dec 2026)

Eighteen quad, glute, calf and back-extension lifts. The local sheet is `build/review-sheets/batch8.html`. Glute lifts are seen from an angle that keeps the thigh from covering the glute, and the two calf raises have a close-up.

| Library exercise | Demo id (file) |
|---|---|
| Safety Bar Squat | `safety-bar-squat` (libraryBatch8Squats.ts) |
| Pendulum Squat | `pendulum-squat` (libraryBatch8Squats.ts) |
| V-Squat Machine | `machine-v-squat` (libraryBatch8Squats.ts) |
| Belt Squat | `belt-squat` (libraryBatch8Squats.ts) |
| Sissy Squat | `sissy-squat` (libraryBatch8Squats.ts) |
| Reverse Nordic Curl | `reverse-nordic` (libraryBatch8Squats.ts) |
| Dumbbell Reverse Lunge | `reverse-lunge` (libraryBatch8Lunges.ts) |
| Deficit Reverse Lunge | `deficit-reverse-lunge` (libraryBatch8Lunges.ts) |
| Dumbbell Step-Up | `step-up` (libraryBatch8Lunges.ts) |
| Machine Hip Thrust | `machine-hip-thrust` (libraryBatch8Glutes.ts) |
| Smith Machine Hip Thrust | `smith-hip-thrust` (libraryBatch8Glutes.ts) |
| Single-Leg Hip Thrust | `single-leg-hip-thrust` (libraryBatch8Glutes.ts) |
| Reverse Hyperextension | `reverse-hyperextension` (libraryBatch8Glutes.ts) |
| Standing Cable Hip Abduction | `cable-hip-abduction` (libraryBatch8Glutes.ts) |
| Machine Glute Kickback | `machine-glute-kickback` (libraryBatch8Glutes.ts) |
| Smith Machine Calf Raise | `smith-calf-raise` (libraryBatch8Extensions.ts) |
| Donkey Calf Raise | `donkey-calf-raise` (libraryBatch8Extensions.ts) |
| 45° Back Extension | `back-extension` (libraryBatch8Extensions.ts) |

### Batch 9 (published 26 Dec 2026)

Nineteen hamstring, hinge, core and carry lifts. The local sheet is `build/review-sheets/batch9.html`. The one-sided lifts light only the working side: the far obliques on the side bend and the suitcase carry. The two carries walk on the spot, and one rep is a step with each foot.

| Library exercise | Demo id (file) |
|---|---|
| Single-Leg Romanian Deadlift | `single-leg-rdl` (libraryBatch9Hinges.ts) |
| B-Stance Dumbbell RDL | `kickstand-rdl` (libraryBatch9Hinges.ts) |
| Smith Machine Romanian Deadlift | `smith-rdl` (libraryBatch9Hinges.ts) |
| Snatch-Grip Romanian Deadlift | `snatch-grip-rdl` (libraryBatch9Hinges.ts) |
| Conventional Deadlift | `conventional-deadlift` (libraryBatch9Hinges.ts) |
| Cable Pull-Through | `cable-pull-through` (libraryBatch9Hinges.ts) |
| Kettlebell Swing | `kettlebell-swing` (libraryBatch9Hinges.ts) |
| Nordic Hamstring Curl | `nordic-curl` (libraryBatch9Curls.ts) |
| Glute-Ham Raise | `glute-ham-raise` (libraryBatch9Curls.ts) |
| Stability Ball Leg Curl | `stability-ball-leg-curl` (libraryBatch9Curls.ts) |
| Standing Cable Leg Curl | `cable-leg-curl` (libraryBatch9Curls.ts) |
| Incline Reverse Crunch | `incline-reverse-crunch` (libraryBatch9Core.ts) |
| Toes-to-Bar | `toes-to-bar` (libraryBatch9Core.ts) |
| Weighted Decline Crunch | `weighted-decline-crunch` (libraryBatch9Core.ts) |
| Kneeling Oblique Cable Crunch | `oblique-cable-crunch` (libraryBatch9Core.ts) |
| Cable Woodchop | `cable-woodchop` (libraryBatch9Core.ts) |
| Dumbbell Side Bend | `dumbbell-side-bend` (libraryBatch9Core.ts) |
| Farmer's Carry | `farmer-carry` (libraryBatch9Carries.ts) |
| Suitcase Carry | `suitcase-carry` (libraryBatch9Carries.ts) |

Three library exercises are the same movement as a published demo and show it: `standing-calf-raise`, `seated-calf-raise` and `close-grip-pulldown`. A library exercise may show only a published demo or its own draft (`formDemos.test.ts`). The library's demos place limbs by their bones' directions (`limbs.ts`), so every pose is reachable.

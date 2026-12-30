# Flat demos: bugs to fix later

Mistakes in the flat (2D) form demos that are live now, found while building the 3D ones. The author decided on 29 Dec 2026 to leave them on `main` for now, and to fix them together in a cleanup pull request later. (The rows from `cable-crossover` on were found in batches 5 to 10, after that decision. On 30 Dec 2026 the author said the same about batch 6's nine, batch 7's five, `leg-press`, batch 8's seven, batch 9's five and batch 10's four, and to leave batch 11's untouched too.) A fix changes a published demo, so it goes back to a draft until it's checked again (`docs/form-demos.md`).

| Demo | What's wrong | Where | In 3D |
|---|---|---|---|
| `landmine-t-bar-row` | In "Back rounding" the torso number says "about 45°: good" at 62 to 74°: the hint has only a lower limit. | `libraryBatch4Rows.ts` | Says the same: it uses the demo's words |
| `ez-preacher-curl` | In "Elbows lifting" the elbows sink through the pad, though the words say they lift off it. | `curls.ts` | They lift off |
| `straight-arm-pullover` | In "Hinging to pull" the lifter jumps between two frames as each pull starts (26 cm at the hands) and ends (21 cm at the neck): the pull and the return have different trunk angles. | `pulldowns.ts` | The hinge builds up smoothly |
| `flexion-row` | The right form is marked "rocking" in red at its own stretch (22° forward, the limit is 20°), and the elbows read "-1 cm in front" at the squeeze. | `rows.ts` | Says the same |
| `seated-cable-row`, `close-grip-row` | "Rocking" ends at exactly 20° back, so the number says "chest tall". | `rows.ts` | Says the same |
| `barbell-glute-bridge` | "Hips" reads 152° at a full rep and 153° in "Hips stopping low": the hips finish a little past straight, so the angle starts to fall again. | `libraryLegs3.ts` | Shows the knee instead |
| `cable-glute-kickback` | The pulley stands behind the lifter, so the cable would help the kick instead of resisting it. | `libraryLegs3.ts` | The pulley is in front |
| `cable-glute-kickback` | The kicking foot goes 6 cm under the floor as it swings through. | `libraryLegs3.ts` | The other foot stands on an 8 cm step |
| `face-pull`, and "Elbows flaring" in `overhead-cable-extension` and `overhead-rope-extension` | The hands part 80 to 92 cm, and the rope stretches to follow them. | `libraryBack.ts`, `triceps.ts` | The rope stays one length and the hands stay on it |
| `cable-crunch` | Step 1 says "the rope behind your neck", but the drawing has it in front of the head. | `core.ts` | Same words, and the rope is in front too |
| `cable-crossover`, `incline-cable-fly`, `reverse-cable-crossover` | The right form is marked wrong in red for the whole rep ("pressing, not flying", "too much bend"): the elbows are drawn at 134° and the hint wants 135°. | `flyes.ts` | The elbows are 4° straighter, so the number says it's right |
| `leg-press` | The right form says "hips curling up" in red for 57% of the rep: the hips close to 38° and the hint wants 55°. | `legPress.ts` | The plate is tilted 20° away and the feet are lower on it: 56° at the bottom, so nothing is red |
| `cable-incline-press` | The right form says "flared out" in red for 25% of the rep, near the top: the elbows reach 84° and the hint stops at 78°. | `benchPresses.ts` | Says the same |
| `low-to-high-cable-fly` | While the hands are behind the hips the elbows bend the wrong way. | `libraryChest3.ts` | They point back |
| `pallof-press` | The handle is drawn along the cable, so the hands would be gripping the cable's own line. | `libraryBatch6Presses.ts` | The handle stands upright in both fists |
| `reverse-cable-crossover` | The forearms pass through each other at the start, and the cables would run through the chest. | `flyes.ts` | One arm is over the other, and the pulleys are 48 cm further forward |
| `dumbbell-overhead-extension` | From the front, the hands are 34 cm apart around one dumbbell, and 110 cm apart in "Elbows flaring". | `libraryArmsCore.ts` | Both palms are flat under its top plate, in the mistake too |
| `arnold-press` | "Leaning back" tips the lifter through the bench's back pad. | `libraryPresses.ts` | The shoulders stay on the pad and the lower back arches |
| `db-shoulder-press` | "Back arched" moves the back by less than 2 cm, too little to see. | `dbShoulderPress.ts` | A bigger arch |
| `dumbbell-wrist-extension` | The bench runs through the knees. | `libraryBatch7Pads.ts` | A small pad stands between them |
| `dumbbell-row` | "Elbow flared" folds the elbow to 19°, the dumbbell in the shoulder, and the number says "at the hip". | `libraryPulls.ts` | The dumbbell hangs under the elbow (60°); same words |
| `dumbbell-pullover` | "Bending the elbows" brings the dumbbell into the head. | `libraryBatch4Flyes.ts` | The elbows bend a little less, and it clears |
| `concentration-curl` | The elbow stops about 6 cm short of the thigh it's meant to press against. | `libraryArms3.ts` | It rests on the thigh |
| `bulgarian-split-squat` | The back foot touches the bench only at the ankle; step 1 says to rest the top of the foot on it. | `libraryLegs.ts` | It lies on the bench |
| `hammer-preacher-curl` | In "Elbows lifting" the elbows sink through the pad, as in `ez-preacher-curl`. | `curls.ts` | They lift off |
| `goblet-squat` | The dumbbell is drawn inside the chest, and into the thighs at the bottom. | `libraryLegs3.ts` | It stands in front of the chest, on both palms |
| `single-leg-calf-raise` | The step is under the heel and the toes hang off its front, so the heel sinks into it while the label says "heel well below the step". | `libraryLower.ts` | The step is under the ball of the foot |
| `single-leg-rdl` | The free foot's toes go 4 cm under the floor as the lifter stands up. | `libraryBatch9Hinges.ts` | The foot tips up and clears it |
| `dumbbell-side-bend` | In "A dumbbell in each hand" the second dumbbell swings into the hips. | `libraryBatch9Core.ts` | It hangs beside them |
| `suitcase-carry` | In "Leaning away" the dumbbell hangs inside the thigh. | `libraryBatch9Carries.ts` | The arm swings clear |
| `single-leg-press` | The ankle folds 61° past square at the bottom, further than an ankle goes. | `libraryBatch5Machines.ts` | The plate is tilted 22° away, and the ankle folds 34° |
| `pendulum-squat`, `hack-squat` | The ankles fold a long way at the bottom, 57° and 50°, with the heels down. | `libraryBatch8Squats.ts`, `libraryLegs.ts` | The same |
| `leg-extension` | In "Kicking it up" the hips drop 7 cm in one frame as the legs start down. | `legExtension.ts` | They settle on the way down |
| `glute-ham-raise` | The folded forearms pass through each other. | `libraryBatch9Kit.ts` (`folded`) | One lies over the other |
| `hip-abduction-machine` | The hands hold on where the thighs open to, so the two run into each other. | `libraryBatch5Machines.ts` | The handles are beside the seat, 13 cm further back |
| `machine-hip-thrust`, `smith-hip-thrust`, `single-leg-hip-thrust`, `machine-glute-kickback`, `reverse-hyperextension` | At a full rep the hip number reaches 154 to 167°, so its "fully extended" or "straight" (over 168°) never shows. In the hip thrusts it also falls by 2 to 5° at the very top. | `libraryBatch8Glutes.ts` | Says the same |
| `reverse-hyperextension` | The pendulum's arm stretches from 69 to 95 cm as the legs come up. | `libraryBatch8Glutes.ts` | Two arms of one length turn in line with the hips |
| `chest-supported-t-bar-row` | The hands finish inside the belly and the pad, and the lever stretches from 107 to 153 cm. | `libraryBack.ts` | The grips are 13 cm further out, beside the ribs, on a lever of one length |
| `sagittal-row` | The fist finishes in the belly, the lever stretches from 36 to 79 cm, and "Elbow out" goes below zero (-12°) at the squeeze. | `rows.ts` | The fist finishes beside the ribs, on a lever of one length, and the number stays above zero in the right form |
| `sagittal-row` | In "Twisting off the pad" the resting hand slides 18 cm away from where its handle was. | `rows.ts` | It stays on its handle, which doesn't move |
| `pec-deck-fly` | In "Pressing it" the fists pass through each other. | `libraryChest.ts` | They stop side by side |
| `incline-machine-press` | The levers stretch from 85 to 96 cm. | `libraryChest3.ts` | One length |
| `smith-machine-bench-press`, `smith-incline-press`, `smith-shoulder-press`, `smith-shrug` | In "Bench too far down", "Bar at the neck", "Bench too far back" and "Standing too far back" the machine's rails slide 13, 9, 14 and 13 cm, while the bench or the feet stay where they were. The words say the opposite: the rails can't move, so the bench or the lifter is in the wrong place. | `libraryBatch4Presses.ts`, `libraryBatch4Traps.ts` | The rails never move; the bench and the lifter do |
| `smith-shoulder-press`, `seated-barbell-press` | In "Half reps" the number says "bar at the chin" for about a third of the rep, with the bar 21 cm above it: the hint only looks at the elbow (under 75°). | `libraryBatch4Presses.ts` | Says the same |
| `smith-shoulder-press` | At the top the elbows reach 156°, so the number's "almost straight" (over 160°) never shows. | `libraryBatch4Presses.ts` | Says the same |
| `trap-bar-deadlift` | In "Leaning back" the hip number is the same as in the right form (161° and 162°), because the knees give as the trunk tips back. Only the knee number changes, and the words don't mention the knees. | `libraryBatch5Lower.ts` | The numbers under it say the same; none is drawn on the picture |
| `weighted-pull-up`, `chin-up`, `neutral-grip-pull-up` | The bar passes through the nose as the chin goes over it (the bar is 8 to 9 cm in front of the middle of the head, the nose 10 cm). In the neutral-grip one it's the crossbar behind the head, which goes 3 cm into the back of it at the top. | `libraryBack.ts` | The body swings back 6 cm, and the bar passes in front of the face. The neutral-grip crossbar is ahead of the face |
| `weighted-pull-up`, `chin-up`, `neutral-grip-pull-up` | The words say to lower to straight arms, but the right form stops at 150°, 134° and 135°, so the number's "full hang" (over 160°) never shows. | `libraryBack.ts` | Says the same |
| `toes-to-bar` | The legs run on past the bar, so the ankles meet it and the toes end 19 cm above it. The words say the toes touch it. | `libraryBatch9Core.ts` | The toes meet the bar |
| `weighted-chest-dip` | At the bottom the elbows are at 110° and the shoulders 13 cm above them, though the words say "just below your elbows". So "upper arms parallel" (under 100°) never shows. | `libraryChest.ts` | Says the same |
| `triceps-dip` | At the bottom the toes go 1 cm under the floor. | `libraryBatch7Triceps.ts` | The bars and the lifter are 8 cm higher |
| `push-up`, `diamond-push-up` | The toes are 6 cm under the floor. In "Hips sagging" the hands slide 2 cm. | `libraryChest3.ts` | The toes are bent on the floor, and the hands stay put |
| `ab-wheel-rollout` | The feet are 7 to 14 cm under the floor. | `libraryArms3.ts` | They lie on it |
| `ab-wheel-rollout` | The number's "stretched out" (over 160°) never shows in the right form, which reaches 146°. It shows in "Back sagging" (162°), as if that were the goal. "Back over the knees" (under 120°) never shows at all. | `libraryArms3.ts` | Says the same |
| `reverse-nordic`, `back-extension` | The folded forearms pass through each other. | `libraryBatch8Squats.ts`, `libraryBatch8Extensions.ts` | One lies over the other |
| `back-extension` | The hip number reaches 166°, so its "straight" (over 168°) never shows. | `libraryBatch8Extensions.ts` | Says the same |
| `reverse-nordic` | In "Arching the back" the number says "hips bending" (148°), though the words say it's the lower back. | `libraryBatch8Squats.ts` | Says the same |

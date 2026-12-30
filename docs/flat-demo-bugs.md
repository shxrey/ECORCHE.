# Flat demos: bugs to fix later

Mistakes in the flat (2D) form demos that are live now, found while building the 3D ones. The author decided on 29 Dec 2026 to leave them on `main` for now, and to fix them together in a cleanup pull request later. (The rows from `cable-crossover` on were found in batches 5 to 7, after that decision. On 30 Dec 2026 the author said the same about batch 6's nine and batch 7's five.) A fix changes a published demo, so it goes back to a draft until it's checked again (`docs/form-demos.md`).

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
| `leg-press` | The right form says "hips curling up" in red for 57% of the rep: the hips close to 50° and the hint wants 55°. | `legPress.ts` | Not built yet (batch 8) |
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

# 3D form demos: rollout plan for the other 192

Written 29 Dec 2026, on `feat/form-demo-3d-prototype` (`955daa6`). The author approved the order of the batches the same day. **Batches 0 to 9 (163 lifts) are approved, merged and live on ecorche.app since 30 Dec 2026 ([pull request 34](https://github.com/shxrey/ECORCHE./pull/34), `a45c439`, [pull request 35](https://github.com/shxrey/ECORCHE./pull/35), `8f6d8b0`, and [pull request 36](https://github.com/shxrey/ECORCHE./pull/36), `437bdb7`). Batches 10 and 11 (33 lifts), the last two, are built and approved on `feat/form-demo-3d-batch-10`, and go live when that branch's pull request is merged: with them, all 196 demos play in 3D.** Each batch is pushed and merged only when the author says so.

The four prototypes (`bench-press`, `back-squat`, `wide-pulldown`, `barbell-rdl`) came back from the author's review as "Looks great", and passed on the author's phone: "smooth while playing & orbiting". The phone's model and frame rate were left blank both times, so they still need recording here: **phone: ____, ____ fps**. (Batch 0's phone test passed too, also with those two left blank.)

## In short

- 196 demos, **all built and approved in 3D**: batches 0 to 9 (163 lifts) are live, and batches 10 and 11 (33) go live with their pull request. (The whole 192 have 582 step badges to place and 420 mistakes to ring.)
- Movements, tempo, steps, mistakes and words stay exactly as they are. Each lift only gains a 3D definition: its equipment, badge spots, angles and rings.
- The mannequin already has all 29 muscles these lifts light, and none lights more than 5 at once (it can light 8).
- **One groundwork batch, then 11 batches of 11 to 25 lifts, grouped by equipment**, so each piece of equipment is built once and reused straight away.
- A lift goes 3D only after you approve it. Until then it keeps its flat drawing.

| Batch | Equipment | Lifts | From the program | 3D so far |
|---|---|---|---|---|
| 0 | Groundwork, no new lifts | 0 | 0 | 4 |
| 1 | Free barbell (16) | 16 | 1 | 20 |
| 2 | Barbell with a bench (9), Landmine (3), EZ bar (5) | 17 | 3 | 37 |
| 3 | Cable, seated station (6), Cable, bar (7) | 13 | 6 | 50 |
| 4 | Cable, rope (10), Cable, ankle cuff (3) | 13 | 3 | 63 |
| 5 | Cable, one handle (9), Cable, two columns (10) | 19 | 8 | 82 |
| 6 | Dumbbells with a bench (25) | 25 | 3 | 107 |
| 7 | Dumbbells, standing (22) | 22 | 2 | 129 |
| 8 | Machines, lower body (19) | 19 | 4 | 148 |
| 9 | Machines, upper body (15) | 15 | 2 | 163 |
| 10 | Smith machine (8), Trap bar and kettlebell (3) | 11 | 0 | 174 |
| 11 | Bodyweight, on a bar (9), Bodyweight, floor and pads (13) | 22 | 1 | 196 |

The order puts the program's own lifts early: 33 of its 37 demos are still flat, and the three cable batches hold 17 of them. After batch 5, 25 of the 37 are in 3D; batch 6 makes it 28, batch 7 makes it 30, batch 8 makes it 34, batch 9 makes it 36, and batch 11 makes it all 37.

## Batch 0: groundwork

**Built and approved on 29 Dec 2026.** What it left for the later batches is in "Found in batch 0" below; how it works is in `docs/form-demos.md` (Live 3D). As planned:

No new lifts. It makes the other batches quick and keeps phones fast.

1. **Load each group on its own.** All four definitions sit in the one 3D download today, at 0.9 KB (barbell lifts) to 2.8 KB (the pulldown) each, minified. 192 more would add roughly 240 KB to its 734 KB. Split by group, opening a lift downloads only its own group.
2. **Hands.** The four only ever share one straight bar. Needed: a handle in each hand at its own angle (dumbbells, D-handles, ropes), hands that hold nothing, and open hands flat on the floor.
3. **Loads that aren't between the hands**, that tilt, or that hang from the feet or hips.
4. **The mannequin in new positions.** Look at the skin up close, and fix it once, where these lifts go further than the four did:
   - Lying face down on a pad (10 lifts) or over the floor (the push-ups and the ab wheel).
   - Arms straight overhead (to 171°, tried to 150°).
   - Elbows bent tighter than 41° (26 lifts, down to 13°, tried to 49°).
   - Spine rounded to 64° (tried to 42°), and side bends to 40° (none tried).
   - Legs spread to 43° (tried to 31°), toes pointed further (13 lifts), and kneeling.
5. **Badge spacing** (next section), including the two views below that already bunch.
6. **Automatic checks for every 3D lift:** hands meet the handle, equipment doesn't pass through the body, and badges don't bunch.
7. **A review page per batch,** with each lift's 3D beside its approved flat drawing.

## Found in batch 0

**Decided by the author on 29 Dec 2026, done in batch 1**

- **`front-squat` (batch 1):** in the demo's own pose the elbows meet in the middle and hide the face from the front. Now the hands are wider, and the elbows point ahead of their own shoulders with the upper arms level.
- **`wide-pulldown` (approved):** the upper arm rolls quickly as the pull starts, up to 17° in one frame. `bend: true` brings that down to 5°.

**Still for the author to decide**

- **`cable-glute-kickback` (live as a flat drawing):** its pulley is behind the lifter (`CK_PULLEY` in `libraryLegs3.ts`), so the cable would help the kick. It belongs in front.

**Changed in an approved lift:** the bench press's bench is 4 cm lower. The 3D body is thicker than the flat one, so the head and back sat 6.6 cm inside the pad. Expect the same on other benches and pads: set their height by the check, not by the drawing.

**To fix in their own batches**

- *Arms that spin* (`bend: true` usually settles it). Upper arm: `single-arm-pulldown`, `cable-upright-row`, `cable-woodchop`, `low-to-high-cable-fly`, `prone-y-raise`, `overhead-cable-curl`. Palm: `landmine-press`, `single-arm-pulldown`, `incline-dumbbell-fly`, `prone-y-raise`, `dumbbell-fly`, `arnold-press`, `cable-front-raise`, `crossbody-cable-extension`. (`zottman-curl` turns the palm on purpose.)
- *Ankles bent further than a real one* (about 62°): `seated-cable-row`, `flexion-row`, `close-grip-row`, `single-leg-press`, `pendulum-squat`.
- *Limbs that pass through each other in the demo's own pose:* `reverse-cable-crossover`, `glute-ham-raise`, `back-extension`, `front-squat`, `reverse-nordic` (about 8 cm), `standing-cable-crunch`, `cable-y-raise` (2 to 4 cm). A forearm touches the head in `dumbbell-side-bend`, the crunches with a cable, `overhead-cable-extension` and `overhead-rope-extension`.

**Measuring speed:** on 29 Dec 2026 Playwright's own Chromium stalled for about half a second at a time on the laptop's Intel graphics, with the approved build too. Chrome itself (`channel: 'chrome'`) and the NVIDIA card didn't. Compare with the previous build before believing a low number.

## Found in batch 1

**Decided by the author on 29 Dec 2026; the two fixes were done in batch 2**

- **`wide-pulldown` (approved):** at the bottom of the pull the bar was about 3 cm inside the upper chest. Its `hold` now carries the hands 3 to 5 cm further forward in the lower half of the pull, so the bar stops in front of the chest.
- **`barbell-rdl` (approved):** in two of its mistakes the bar went through the legs: `drift` (9 cm, standing) and `squat` (5 cm). `hold: onLegs`, as on the other hinges, keeps it in front.
- **`barbell-glute-bridge` (live as a flat drawing):** its "Hips" number reads 152° at a full rep and 153° in the "Hips stopping low" mistake, because the hips finish a little past straight and the angle starts to fall again. The 3D keeps showing the knee instead, and the live flat drawing stays as it is for now.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- Hinges, rows, curls, the shrug and the press: the bar slides along the 3D skin where the flat one runs inside it. Rows stop at the ribs, so their elbows bend a little less at the top (51° and 49°, not 43° and 38°).
- `front-squat`: the lifter also leans 3 to 7 cm further back, round the ankles, so the bar stays over the middle of the foot and the knees bend as much as before.
- The numbers under the picture go by the 3D pose too, so they match the ones in it.
- `zercher-squat`: the arms swing forward until the bar is off the chest.
- `barbell-glute-bridge`: the chin tucks, so the head rests on the floor.

**For later batches**

- Two of batch 0's test set-ups have feet under the floor: `cable-glute-kickback` (5.5 cm, batch 4) and `nordic-curl` (7.3 cm, batch 11). The floor check covers real lifts only, so it will flag these when they're built.
- The brachialis lights only a narrow strip on the outer arm. It's fine on these curls; look again at the hammer curls (batches 6 and 7), where it's the main muscle.
- Check each mistake for the head leaving the picture: the rows' "Standing up" did until `frame` made room. There's a test for it now.

## Found in batch 2

**Decided by the author on 29 Dec 2026: both stay as they are on the live site for now, and the 3D stays as built** (they're in [flat-demo-bugs.md](flat-demo-bugs.md), with the others to fix later)

- **`landmine-t-bar-row` (live as a flat drawing):** during "Back rounding" its torso number says "about 45°: good" at 62 to 74°, because the hint (`libraryBatch4Rows.ts`) only has a lower limit. The 3D uses the same words, so it says so too.
- **`ez-preacher-curl` (live as a flat drawing):** in "Elbows lifting" the flat drawing tips the elbows down through its pad, though its words say they lift off it. In 3D they lift.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `landmine-t-bar-row`: the hands stop about 5 cm lower at the top (8 cm in "Back rounding"), and the plates sit further along the bar, or they'd be in the chest.
- `meadows-row`: the pivot is on the floor at the working side and the hand swings round it, up to 23 cm from where the flat drawing has it. The other fist rests on the knee.
- `skull-crusher`, "Elbows flaring": the hands keep their grip. The flat drawing slides them out along the bar.
- `barbell-hip-thrust`: at the bottom the bar rolls about 2 cm toward the belly, off the thighs.
- Wrist curls: the forearms sit a little higher on the thighs, and the wrist's bend stays within 2° of the flat drawing's.

**For later batches**

- Pads: the check measures the trunk, hips and head only. Look at arms and legs against a pad by eye, as was done for the preacher pad and the decline's rollers.
- An angle on the picture must be measured as the readout below it is (the hip thrust's differed by 10° until its arc used the neck, hip and knee, as its readout does).
- Speed depends on what else the laptop is doing: Batch 1's saved page fell from 81–101 to 45–52 fps while another program was busy. Measure a new lift in turns with an approved one, not on its own.

## Found in batch 3

**Fixed in an approved lift, as the author asked:** `sumo-deadlift`'s hip read 159° on the picture and 149° under it. The picture measured the hip square to the pelvis, the number under it straight to a thigh that splays. Now both say 149°, and `lifts.test.ts` compares every such pair in every lift ("measures a joint as the number under it does").

**Decided by the author on 29 Dec 2026: both stay as they are on the live site for now, and the 3D pullover keeps its smooth hinge** (in [flat-demo-bugs.md](flat-demo-bugs.md) too)

- **`straight-arm-pullover`, "Hinging to pull":** the lifter jumps from one frame to the next, 26 cm at the hands as each pull starts, and 21 cm at the neck as it ends: the drawing gives the pull and the return different trunk angles (`pulldowns.ts`). In 3D the hinge builds up through the pull and comes back on the way up. A new test looks for jumps in every 3D lift.
- **The three rows in `rows.ts`, their numbers:** `flexion-row`'s right form is marked "rocking" in red at its own stretch (22° forward, and the limit is 20°), and its elbows read "-1 cm in front" at the squeeze. In `seated-cable-row` and `close-grip-row`, "Rocking" ends at exactly 20° back, so the number says "chest tall". The 3D uses the same words and says the same.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `seated-cable-row`, `close-grip-row`, `flexion-row`: the flat drawing presses the feet on an upright plate, the ankles bent far past what they can do and the heels 3 cm under the floor. In 3D the feet are 13 cm higher on a sloping plate (`braced`), with the knees bent just as much. The pulley is about 25 cm further out and 18 cm higher, so the cable runs "low and straight" as the steps say.
- `wide-grip-cable-row`: the feet are on a sloping plate too, not flat on the floor.
- `straight-arm-pullover` and `cable-pushdown`: the bar stops on the front of the thighs; the flat drawings run it into them. So "Arms vs torso" ends at 22°, not 7°, and its "at the thighs" doesn't show.
- `wide-grip-cable-row`, `cable-curl`: the bar stays 4 to 5 cm further off the body at one end of the rep.
- Every free-standing column is full height, with its weight stack. The flat drawings show a short post for the low pulleys.

**For later batches**

- `lifts/cables.ts` has the column with a pulley at any height (`onCable`), handles, and grips by where the thumbs point (`holding`). A rope and a cuff go on the same column.
- A flat hand that hangs and then swings up has to say which way its palm faces, or it turns over on the way: `holding` does it for every lift that uses it.

## Found in batch 4

**In flat drawings that are live now** (none changed; added to [flat-demo-bugs.md](flat-demo-bugs.md)): the kickback's foot goes 6 cm under the floor, the rope stretches in the face pull and both "Elbows flaring" mistakes, and the cable crunch says the rope is "behind your neck" when it's drawn in front.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- Every rope: each strand is 31 cm from the fist to the clip, all the time. The flat drawings let it stretch.
- `face-pull`: the hands finish 52 cm apart beside the ears, as the step says, where the drawing has them 72 cm apart and higher. So "Elbow bend" ends at 46°, not 73°. The pulley is about 35 cm further away, or there'd be no room for the rope at the start.
- `overhead-cable-extension` and `overhead-rope-extension`, "Elbows flaring": the elbows flare as drawn, but the hands stay on the rope. In "Elbows dropping" the arms stop where the cable clears the head.
- `rope-hammer-curl`: the fists start in front of the thighs (up to 11 cm forward). The flat drawing has them inside the legs, which doesn't show from the side.
- `cable-front-raise`: the hands are closer together (10 to 20 cm apart) and the column is nearer, so the cable runs between the legs. "Arm lift" reads 2° less.
- The crunches: the fists are 3.5 cm further out, beside the head and not in it.
- `cable-glute-kickback`: the pulley is in front, so the cable resists the kick. The standing foot is on an 8 cm step, so the other one swings clear of the floor.
- `cable-hip-abduction`: the pulley is a little forward, so the cable passes in front of the standing shin.
- The three crunches' 64° curl, further than the mannequin had been tried, needed nothing: the back stays smooth.

**For later batches**

- A column can stand on any side of the lifter: `yaw` in `lifts/cables.ts`. Batch 5's second column needs that.
- `lifts/ropes.ts` has the rope (`onRope`), and `handsTo` and `apart`, which move both hands while the elbows keep pointing where they did.
- The check for things going into the body missed a whole fist inside a thigh, because it only measured the equipment. It now measures the fists too, in every lift.
- A cable group's file loads all of `cables.ts` with it, so put equipment only one group uses in that group's own file.

## Found in batch 5

**In flat drawings that are live now** (none changed; added to [flat-demo-bugs.md](flat-demo-bugs.md)): three flyes, the leg press and the cable incline press mark their own right form in red (as `flexion-row` does), the low-to-high fly's elbows bend the wrong way, the Pallof press grips along its cable, and the reverse crossover's forearms pass through each other. The red ones came from checking all 196 demos for it.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `cable-crossover`, `incline-cable-fly` and `reverse-cable-crossover`: the hands are 0.8 cm further from the shoulders, so the elbows read 138°, not 134°, and the number no longer calls the right form a mistake.
- `reverse-cable-crossover`: one crossed arm is 5 cm higher and the other 5 cm lower, so they pass. Its pulleys are 48 cm further forward, or the cables would run through the chest. It opens from behind, where the rear delts show.
- `bayesian-curl`: the working hand is 5 cm further out, clear of the thigh. At the start "Elbow bend" reads 178° (172°) and "Upper arm" 23° behind (26°).
- `pallof-press`: the hands start up to 6 cm further forward, off the chest, so "Elbow angle" goes from 50° to 169° (41° to 161°). The handle stands upright, one fist over the other.
- `low-to-high-cable-fly`: the elbows point back while the hands are behind the hips. The hands don't move.
- `cable-y-raise`: one wrist crosses 1.4 cm in front of the other.

**For later batches**

- `lifts/handles.ts` puts a handle on a cable in each hand (`handles`) or one long handle in both (`sharedHandle`). Say which way the thumb points; the wrist tips up to 20° and the handle's strap takes up the rest. The strap never comes nearer than 27° to the forearm.
- A free-standing column's pulley can turn to face the hand (`swivel` in `lifts/cables.ts`).
- `arcs` can measure more than a joint: the woodchop's is the chest's turn from straight ahead, as its number is. That's the pattern for the side bend and the lean-away raise in batch 7.
- Choose the thumb's direction by the forearm: between palm up and palm down is natural, and past that the wrist looks broken even when nothing collides.

## Found in batch 6

**In flat drawings that are live now** (none changed; added to [flat-demo-bugs.md](flat-demo-bugs.md)): the overhead extension's hands are beside its dumbbell, not on it, the Arnold press leans back through the bench, the shoulder press's "Back arched" moves the back by less than 2 cm, the wrist extension's bench runs through the knees, and five smaller ones.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `dumbbell-overhead-extension` and `dumbbell-pullover`: both palms lie flat under the top plate of one dumbbell, the wrists bent back. The overhead extension tops out at 163° (169°), about as straight as an arm measures to a hand bent back like that. In "Elbows flaring" the hands stay on the dumbbell. In the pullover's "Bending the elbows" they bend to 103° (88°), where the dumbbell still clears the head.
- `arnold-press`: the fists start 4 cm further forward, off the chin, so "Elbow bend" starts at 34° (29°). In "Leaning back" the shoulders stay on the pad and the lower back arches off it.
- `db-shoulder-press`, "Back arched": the arch is bigger, so it can be seen.
- `concentration-curl`: the lifter leans 5° lower and the knee comes in, so the elbow really rests on the thigh. Starts at 178° (170°).
- `incline-dumbbell-curl`: the hands are 8 cm further out, so the dumbbells pass the hips: 178° to 53° (177° to 49°).
- `dumbbell-kickback`: the hand is 8 cm further out and swings past the thigh: 94° to 178° (90° to 172°).
- `dumbbell-row`: the hand is up to 6 cm further out and 7 cm lower at the top. In "Elbow flared" the dumbbell hangs under the elbow, which is bent to 60°, not 19°.
- `bulgarian-split-squat`: the back foot tips 27° so its top lies on the bench, and the hands are 5 cm further out from the thighs.
- `kelso-shrug`: the hands are 2 to 8 cm further out, and the elbows stay at 178° (173°).
- `prone-t-raise` and `prone-y-raise`: the whole arm turns the thumb up from the shoulder. A forearm alone would have to turn past what it can do.
- `dumbbell-wrist-curl`: the shoulders and forearms are about 5 cm higher, on top of the thicker 3D thighs. `dumbbell-wrist-extension`: the forearms lie closer together, on a pad of their own between the knees.
- Five of the six face-down lifts open from behind, where the working back shows, and the spider curl from the front. In all six the face clears the pad and the chest rests on it.

**For later batches**

- `lifts/dumbbells.ts` puts a dumbbell in each working hand and turns the palms by which way the thumbs point. Batch 7 needs little else for its curls, raises and lunges.
- A hand can now be flat against a plate (`grip.open: 'flat'`). The goblet squat in batch 7 is held like that.
- `benches.ts` builds an incline, an upright seat, a preacher bench, a bench across the lifter and one to lie on face down.
- Three lifts first had the left palm facing the wrong way, which passes every contact check. A new check compares the two palms whenever the arms mirror each other.

## Found in batch 7

**Decided by the author on 30 Dec 2026, done on the same branch**

- **Dashed lines mirrored at the middle of the body:** the overlay kept a path on the side nearer the camera, so where a weight crosses the middle the line bounced back instead of following it. Seven approved cable lifts had it: clearest in `cable-woodchop` (a V that missed the hands at the top) and `pallof-press` ("Turning toward the cable"), by 3 to 9 cm in `cable-hip-abduction`, `crossbody-lateral-raise`, `crossbody-cable-extension`, `cable-y-raise` and `reverse-cable-crossover`. They and batch 7's two (`cross-body-hammer-curl` and `single-leg-rdl`) now say `across: true`, and the line is drawn where the weight goes. Where each hand has its own (`cable-y-raise`, `reverse-cable-crossover`), the nearer hand's shows. `lifts.test.ts` fails a lift that needs `across` and doesn't say so.

**In flat drawings that are live now** (none changed; added to [flat-demo-bugs.md](flat-demo-bugs.md)): the calf raise's step is under the heel, the goblet squat's dumbbell is inside the chest, the single-leg deadlift's free toes go under the floor, and two mistakes run a dumbbell through the hips or thigh.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- Dumbbells that hang beside the thighs: the arms swing out from the shoulders, so the hands are 2 to 11 cm further out (17 cm in the suitcase carry's "Leaning away"), and the elbows keep their bend. The front raise, the alternating curl and the Zottman curl also swing 5° to 9° forward while the hands are low.
- `goblet-squat`: the dumbbell stands 16 cm further ahead, off the 3D chest, on both palms, with the fingers up round the plate's edge.
- `single-leg-calf-raise`: the step is under the ball of the foot, the toes lie flat on it, and the left hand is round the post.
- `single-leg-rdl`: the free foot tips up as it comes down beside the other, and the free hand lies open on the hip.
- `dumbbell-side-bend`: the free hand lies open on the back of the head. In "A dumbbell in each hand" it closes round a second one beside the hip.

**For later batches**

- `lifts/dumbbells.ts`: `aside` and `forward` swing the arms clear of the thighs, and `byPost` puts the left hand round a post.
- `lifts/benches.ts`: `step` (a box or a calf block, any size) and `post`. The step under the ball of the foot is what batch 8's calf raises need.
- `lifts/cup.ts` has the palms under one dumbbell's top plate, from the pullover.
- `turns: true` is for arms that alternate: the path is the right arm's own rep.
- A loose or flat hand can curl its fingers (`grip.curl`), and toes a lift has bent stay bent on the 3D foot.

## Found in batch 8

**In flat drawings that are live now** (none changed; seven new rows in [flat-demo-bugs.md](flat-demo-bugs.md)): ankles that fold too far, a jump in the leg extension's "Kicking it up", forearms and hands that pass through things, a pendulum that stretches, and a hip number that never says "fully extended".

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `leg-press`: the plate is tilted 20° away and the feet are 19 cm lower on it (24 cm in "Heels lifting"). The knees bend exactly as before, and the hips close to 56° instead of 38°, so the right form is no longer marked wrong.
- `single-leg-press`: the plate is tilted 22° away, the foot 4 cm from where it was, so the ankle folds 34° instead of 61°. Only the working leg lights.
- `glute-ham-raise`: one forearm lies over the other, the hands up to 14 cm from where they were.
- `hip-abduction-machine`: the hands hold handles beside the seat, 13 cm further back, clear of the thighs.
- `seated-leg-curl`: the handles are on the thigh pad, 12 cm nearer, so the hands stay on them when the lifter leans back too.
- `leg-extension`, "Kicking it up": the hips rise 5 cm and settle again on the way down, over hands that stay on their handles.
- `lying-leg-curl`, "Hips lifting": the hands stay on their bar.
- The calf raises have the toes flat on the block.

**For later batches**

- `lifts/machines.ts` is the machines' kit: `riding` (a sled, a lever or a pad that moves with the lifter in one piece), `backrest` (rests on the hips and the shoulder blades of the 3D body), `pad`, `padFrom`, `roller`, `lever` (a roller on an arm that turns about a joint), `yoke` (shoulder pads), `footplate`, `base`, `loaded` (weight plates on pegs) and `stackBeside` (a weight stack that rises with the lever). Batch 9's machines can use all of it.
- `lit: 'R'` lights one side only, where the flat drawing does and the demo doesn't say so.
- The upper body's machines will want handles on levers: `riding` carries them, and `hold` keeps the hands on the lever's own arc (see `standing-calf-raise`).

## Found in batch 9

**In flat drawings that are live now** (none changed; five new rows in [flat-demo-bugs.md](flat-demo-bugs.md)): hands that finish inside the belly in two rows, levers that stretch in three machines, fists that pass through each other in the pec deck's "Pressing it", and a resting hand that slides off its handle.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `chest-supported-t-bar-row`: the grips are 13 cm further out, so the hands finish beside the ribs. The lever turns about an axle low behind the feet, with the plates out in front.
- `sagittal-row`: the fist finishes beside the ribs, 19 cm further out, on a lever hung from above. The resting hand never leaves its handle.
- `pec-deck-fly`, "Pressing it": the fists stop side by side.
- `machine-crunch`: the hands are 9 cm further forward, clear of the chest roller's rods.
- `machine-lateral-raise`: the handles turn with the arms, so the palms face down at the top.
- `reverse-pec-deck`: the hands stay level, up to 5 cm from the drawing.
- `incline-machine-press`: the hands follow the arc of one lever, up to 4 cm from the drawing.
- `sagittal-row`'s 3D angle is called "Elbow bend", because "Elbow" under the drawing is a distance in cm.

**For later batches**

- `lifts/swings.ts` is for handles on levers: `axleFor` gives the axle, near a point you choose, that carries a handle from its start to its finish; `swung` keeps both hands on their handles' circle; `housing` and `stool` are the axle's bearing and the seat. `headrest` is a small pad of its own, since a back pad as high as the head would go into it.
- **A new check:** at least one of a mistake's rings has to show from the angle the mistake turns to. The lateral raise's two mistakes had both rings hidden, because its handles were in front of the shoulders and elbows. It now turns to a view from higher up. All the earlier lifts passed.
- A mistake whose joint is behind the hands needs a `view` from the side or from above.

## Found in batch 10

**In flat drawings that are live now** (none changed; four new rows in [flat-demo-bugs.md](flat-demo-bugs.md)): Smith machine rails that slide to the lifter in four mistakes, "bar at the chin" with the bar 21 cm above it, an "almost straight" that never shows, and a hip number that stays the same when the lifter leans back.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- "Bench too far down", "Bar at the neck", "Bench too far back" and the shrug's "Standing too far back": the rails stay, and the bench or the lifter is 13, 9, 14 and 10 cm out of place instead.
- `smith-hip-thrust`: the bar is 1.5 cm nearer the belly and up to 3.8 cm higher at the bottom, or it would be 4 cm inside the 3D thighs.
- `smith-machine-squat`, `smith-calf-raise`: the bar is 3.6 and 2.2 cm further forward, on the back of the 3D neck and shoulders.
- `smith-shrug`: the bar is 2.9 cm further forward, clear of the thighs.
- `kettlebell-swing`: the knees turn out 6° more, bent just as much, and the fists are side by side on the handle.
- `trap-bar-deadlift`, "Leaning back": no angle on the picture, because the hip's hardly changes.

**For later batches**

- `lifts/smith.ts` is the Smith machine. Its rails are wherever the hands are in the right form, and `moved` puts a lifter somewhere else along the floor, feet and all.
- `curved` draws a long curved path in more pieces (the kettlebell's). Batch 11's hanging and floor lifts may want it.
- **Two new checks.** Nothing that stands on the floor may slide during a rep, for every 3D lift: the hip thrust's bench slid 11 cm in a first version, and no other check saw it. And a Smith machine's bar stays on its rails, in the mistakes too.
- **A speck on the 3D pictures, fixed:** a lift without a mid-foot line still had that line's label ("MID-FOOT") parked at the picture's top-left corner, where its lower edge showed as three tiny marks. The author asked for it to go, on every lift. `hud.ts` now hides the label until it has a line to stand under, and a browser test checks both cases. Nothing else about the live lifts changed.
- **Measuring speed on this laptop:** Windows moves a test browser to the processor's slow cores while another program is in use, which halves every number. Keep the test browser on the fast ones (logical processors 0 to 7). Batch 9's lifts read 50 to 54 fps without that and 95 to 99 with it.

## Found in batch 11

**In flat drawings that are live now** (none changed; eleven new rows in [flat-demo-bugs.md](flat-demo-bugs.md)): the pull-up bar through the nose, toes that run past the bar, feet under the floor, folded arms through each other, and five numbers whose words never show or say the wrong thing.

**What changed from the flat drawing's own pose** (only in 3D, through each lift's `hold`)

- `weighted-pull-up`, `chin-up`: the body swings back 6 to 6.5 cm as the face reaches the bar, so the bar passes in front of it. `neutral-grip-pull-up` moves exactly as drawn, but its crossbar is ahead of the face, not behind the head.
- `toes-to-bar`: the legs stop 7° sooner and the feet flex over the bar, so the toes meet it. Not in "Knees bending", where they never get there.
- `push-up`, `diamond-push-up`, `bench-dip`: a hand flat on something bends back at the wrist, so a straight arm ends a few cm sooner. The body comes up 3° less at the top (3.5° in the diamond push-up), and the elbow is measured to the wrist. The push-up's number reads 61 to 164° (54 to 165° in the drawing), the diamond's 68 to 163° (60 to 178°) and the bench dip's 56 to 164° (44 to 149°).
- `triceps-dip`: the bars and the lifter are 8 cm higher, so the toes clear the floor.
- `ab-wheel-rollout`, `lying-leg-raise`: the knees rest on the floor and the hips on a mat with the hands under them, 2.6 and 3 cm higher.
- `stability-ball-leg-curl`: the head rests on the floor, chin tucked. The ball rolls without sliding.
- `nordic-curl`: the hands open flat on the floor to catch the body.
- `sissy-squat`: the balls of the feet are on the floor (5 cm above it in the drawing), one hand holds a post and the other is on the hip.
- `back-extension`: the arms are crossed high, a hand on each shoulder. Folded lower, as drawn, the forearms would go into the pad. In "Pad too high" the pad really is higher, on the belly.

**How it's built**

- `lifts/bodyweight.ts` is what they share: the pull-up station, the dip bars, the belt with its plate, the mat, and `lower` (the body coming up a little less, over its feet).
- Six new files, 3.4 to 8.5 KB each, loaded one at a time. The main 3D download is still 220 KB. All 22 run at 101 to 103 fps at 4× slowdown, the same as batch 1's front squat beside them.
- Two new options in `lift.ts`: `rolls`, for a wheel or a ball that travels along the floor, and `reads`, for a number measured another way in 3D.
- **Red rings that hardly showed:** a ring fades in as its joint strays from the right form. In four mistakes the ringed joint stays put while the body moves around it (the chest dip's "Shoulders rolling up", the reverse Nordic's "Folding at the hips", the incline crunch's "Dropping the legs" and the decline crunch's "Sitting up"), so those rings show the whole time (`always`).
- **A new check:** what rolls turns exactly as far as it travels, never sliding. The check that nothing on the floor slides leaves those two lifts' wheel and ball to it.

## Badges that bunch up

**In the four prototypes, before batch 0** (measured on the real page: every step and view, phone and desktop, 90 states): badges never overlap; the smallest gap is 5 px. Three bunch together in two places, both on a phone:

| Where | Badges | Gaps | Fix (done in batch 0) |
|---|---|---|---|
| Squat, Front, at "Bottom" | 2 Down, 3 Bottom, 4 Up | 5, 7 and 10 px | Move 3 and 4 to the two ends of the bar path; 2 stays at the hip |
| Romanian deadlift, opening view, at "Set up" | 2 Hips back, 3 Bottom, 4 Stand | 9 and 13 px | Move 3 and 4 to the two ends of the bar path; 2 stays at the hip |

**Why it happens:** badges like "Bottom" and "Up" mark a *moment*, but sit on body parts that are close together. The bench (3, 4) and pulldown (3) already avoid this by capping the end of the bar path, in empty space.

**Rules for the rollout**

1. A badge for a moment goes on the end of the path it belongs to. A badge for a body part stays on that part.
2. No two badges on the same hand, forearm or elbow.
3. If three still sit within 14 px of each other on a phone, the unlit ones shrink to dots and only the lit one keeps its number.
4. A test measures every step and view at 390 px and on desktop, and fails if three bunch.
5. Taps: each badge's touch area reaches 9 px past its edge. In 32 of the 45 phone states two of those areas overlap, so a tap can pick the neighbour. Shrink the areas where badges are close.

**Watch list: 29 lifts (marked † below).** I ran all 192 movements through the 3D camera at phone size, with badges where the flat drawings have them. It's an estimate: on the four real lifts it caught both bunched views and raised 4 false alarms in the 82 states I could compare. So expect some of these to be fine.

- **Two or more badges on one arm (23):** `barbell-overhead-press`, `landmine-press`, `ez-bar-curl`, `reverse-ez-bar-curl`, `ez-preacher-curl`, `single-arm-pulldown`, `face-pull`, `overhead-cable-extension`, `overhead-rope-extension`, `cable-lateral-raise`, `low-to-high-cable-fly`, `reverse-cable-crossover`, `incline-dumbbell-fly`, `hammer-preacher-curl`, `dumbbell-pullover`, `dumbbell-overhead-extension`, `dumbbell-front-raise`, `dumbbell-lateral-raise`, `pec-deck-fly`, `reverse-pec-deck`, `machine-lateral-raise`, `weighted-pull-up`, `chin-up`. Rule 1 should clear most of them.
- **Small movements at the foot, or badges down one leg (4):** `standing-calf-raise`, `seated-calf-raise`, `dumbbell-rdl`, `split-squat`. The calf raises need a closer camera as well: three of their four badges sit round one ankle.
- **Head and trunk together (2):** `cable-crunch`, `standing-cable-crunch`.

## The batches

**Bold** = in the 6-day program. † = on the badge watch list.

### Batch 1

**Free barbell** (16): `barbell-curl`, `drag-curl`, `conventional-deadlift`, `good-morning`, `snatch-grip-rdl`, `stiff-leg-deadlift`, `sumo-deadlift`, `barbell-row`, `pendlay-row`, **`barbell-shrug`**, `barbell-overhead-press`†, `front-squat`, `zercher-squat`, `safety-bar-squat`, `rack-pull`, `barbell-glute-bridge`

**Built and approved on 29 Dec 2026.**

- Equipment: Barbell exists. New: a rack with safety pins (rack pull), the safety bar (cambered, with a yoke and handles).
- Watch: The bar must sit where the lift puts it, not always between the hands: in the elbow crooks (Zercher), across the shoulders while the hands hold something else (safety bar), over the hips (glute bridge).

### Batch 2

**Built and approved on 29 Dec 2026.**

**Barbell with a bench** (9): `close-grip-bench-press`, `decline-barbell-press`, `incline-barbell-press`, `jm-press`, `seated-barbell-press`, `seal-row`, `barbell-hip-thrust`, **`wrist-curl`**, **`reverse-wrist-curl`**

- Equipment: Adjustable bench (flat, incline, decline, upright), a tall seal-row bench.
- Watch: The wrist curls move 11 cm in all: open close to the forearms.

**Landmine** (3): `landmine-t-bar-row`, `meadows-row`, `landmine-press`†

- Equipment: A bar that pivots on the floor, its loaded sleeve and a V-handle.
- Watch: The barbell can only slide today; this one has to tilt.

**EZ bar** (5): `ez-bar-curl`†, `reverse-ez-bar-curl`†, **`ez-preacher-curl`**†, `ez-bar-french-press`, `skull-crusher`

- Equipment: The bent bar and a preacher pad.
- Watch: The hands sit at an angle on the bends.

### Batch 3

**Built and approved on 29 Dec 2026.**

**Cable, seated station** (6): **`close-grip-pulldown`**, `single-arm-pulldown`†, **`seated-cable-row`**, **`close-grip-row`**, **`flexion-row`**, `wide-grip-cable-row`

- Equipment: Pulldown tower exists. New: the low pulley, seat and foot plate; V-handle, long bar and single handle.
- Watch: Keep labels off the stack, as on the wide pulldown.

**Cable, bar** (7): `cable-curl`, `cable-preacher-curl`, **`straight-arm-pullover`**, **`cable-pushdown`**, `pushdown-v-bar`, `reverse-grip-pushdown`, `cable-upright-row`

- Equipment: One free-standing column with a pulley at any height; straight bar and V-bar.
- Watch: The column goes see-through when it stands in front of the lifter.

### Batch 4

**Built and approved on 29 Dec 2026.**

**Cable, rope** (10): **`cable-crunch`**†, `oblique-cable-crunch`, `standing-cable-crunch`†, `rope-hammer-curl`, `cable-front-raise`, `cable-pull-through`, `face-pull`†, **`overhead-cable-extension`**†, **`overhead-rope-extension`**†, `rope-pushdown`

- Equipment: The two-ended rope.
- Watch: The three crunches round the spine up to 64°; the mannequin has only been tried to 42°.

**Cable, ankle cuff** (3): `cable-hip-abduction`, `cable-glute-kickback`, `cable-leg-curl`

- Equipment: The cuff and a support to hold.
- Watch: The path follows the ankle, not the hands.

### Batch 5

**Built and approved on 29 Dec 2026.**

**Cable, one handle** (9): **`bayesian-curl`**, `single-arm-cable-curl`, `single-arm-cable-row`, **`cable-lateral-raise`**†, **`crossbody-lateral-raise`**, `cable-kickback`, **`crossbody-cable-extension`**, `cable-woodchop`, `pallof-press`

- Equipment: The D-handle.
- Watch: The woodchop turns the hips, and the angle helper assumes they face straight ahead. Measure from the pelvis (also for the side bend and lean-away raise in batch 7).

**Cable, two columns** (10): **`cable-crossover`**, `high-to-low-cable-fly`, `low-to-high-cable-fly`†, **`incline-cable-fly`**, `cable-chest-press`, **`cable-incline-press`**, `cable-y-raise`, **`reverse-cable-crossover`**†, `cable-shrug`, `overhead-cable-curl`

- Equipment: A second column facing the first.
- Watch: Arms spread wide: frame it so the badges stay readable on a phone.

### Batch 6

**Built and approved on 30 Dec 2026**, and live since that day.

**Dumbbells with a bench** (25): `dumbbell-fly`, `incline-dumbbell-fly`†, `concentration-curl`, `dumbbell-preacher-curl`, **`hammer-preacher-curl`**†, `incline-dumbbell-curl`, `spider-curl`, `prone-y-raise`, `dumbbell-bench-press`, **`incline-db-press`**, `low-incline-dumbbell-press`, `chest-supported-dumbbell-row`, `dumbbell-row`, `rear-delt-row`, `bulgarian-split-squat`, `dumbbell-pullover`†, `prone-t-raise`, `kelso-shrug`, `dumbbell-kickback`, `dumbbell-overhead-extension`†, `lying-dumbbell-extension`, `arnold-press`, **`db-shoulder-press`**, `dumbbell-wrist-curl`, `dumbbell-wrist-extension`

- Equipment: Dumbbells; benches and the preacher pad come from batch 2.
- Watch: Six lie face down on an incline: check the face and chest against the pad.

### Batch 7

**Built and approved on 30 Dec 2026**, and live since that day.

**Dumbbells, standing** (22): `farmer-carry`, `suitcase-carry`, `cross-body-hammer-curl`, `dumbbell-curl`, `hammer-curl`, `zottman-curl`, `dumbbell-front-raise`†, **`dumbbell-rdl`**†, `kickstand-rdl`, `single-leg-rdl`, `dumbbell-lateral-raise`†, `lean-away-lateral-raise`, `deficit-reverse-lunge`, `reverse-lunge`, `split-squat`†, `step-up`, `walking-lunge`, `bent-over-reverse-fly`, **`dumbbell-shrug`**, `dumbbell-side-bend`, `goblet-squat`, `single-leg-calf-raise`

- Equipment: A step, a box, a calf block and a post.
- Watch: The lunges and carries move the feet: the camera frames the whole step.

### Batch 8

**Built and approved on 30 Dec 2026.** The hack squat and the pendulum squat keep the flat drawing's ankles, as built. Live since the same day, with batch 9 (pull request 36).

**Machines, lower body** (19): **`leg-press`**, `single-leg-press`, `leg-press-calf-raise`, `hack-squat`, `pendulum-squat`, `machine-v-squat`, `belt-squat`, **`leg-extension`**, `seated-leg-curl`, `lying-leg-curl`, `standing-leg-curl`, `glute-ham-raise`, `hip-abduction-machine`, `machine-glute-kickback`, `machine-hip-thrust`, `reverse-hyperextension`, **`standing-calf-raise`**†, **`seated-calf-raise`**†, `donkey-calf-raise`

- Equipment: Sleds, foot plates, roller pads and lever arms.
- Watch: The longest to build. In most, the path follows the feet or hips.

### Batch 9

**Built and approved on 30 Dec 2026.** Live since the same day, with batch 8 (pull request 36).

**Machines, upper body** (15): `pec-deck-fly`†, `reverse-pec-deck`†, `machine-chest-press`, `incline-machine-press`, **`machine-shoulder-press`**, `machine-lateral-raise`†, `machine-row`, `chest-supported-t-bar-row`, **`sagittal-row`**, `machine-pullover`, `machine-preacher-curl`, `machine-triceps-extension`, `machine-dip`, `assisted-pull-up`, `machine-crunch`

- Equipment: A shared machine frame, seat and stack, then each lever arm.
- Watch: The near arm of the machine must turn see-through.

### Batch 10

**Built and approved on 30 Dec 2026.** Goes live with batch 11, in one pull request.

**Smith machine** (8): `smith-calf-raise`, `smith-rdl`, `smith-hip-thrust`, `smith-incline-press`, `smith-machine-bench-press`, `smith-shrug`, `smith-machine-squat`, `smith-shoulder-press`

- Equipment: Rails, sliders and stops.
- Watch: The bar has to stay on its rails in the mistakes too.

**Trap bar and kettlebell** (3): `trap-bar-deadlift`, `trap-bar-shrug`, `kettlebell-swing`

- Equipment: The hexagonal frame; a kettlebell that swings.
- Watch: The kettlebell tilts with the arms.

### Batch 11

**Built and approved on 30 Dec 2026.** Goes live with batch 10, in one pull request.

**Bodyweight, on a bar** (9): `weighted-pull-up`†, `chin-up`†, `neutral-grip-pull-up`, `inverted-row`, `hanging-knee-raise`, **`hanging-leg-raise`**, `toes-to-bar`, `weighted-chest-dip`, `triceps-dip`

- Equipment: Pull-up bar, dip bars, belt and plate.
- Watch: The hands stay still and the body moves, so the path follows the chest or feet.

**Bodyweight, floor and pads** (13): `push-up`, `diamond-push-up`, `ab-wheel-rollout`, `lying-leg-raise`, `bench-dip`, `single-leg-hip-thrust`, `incline-reverse-crunch`, `weighted-decline-crunch`, `back-extension`, `reverse-nordic`, `nordic-curl`, `sissy-squat`, `stability-ball-leg-curl`

- Equipment: Mat, decline bench, back-extension pad, ball, ab wheel.
- Watch: Open hands flat on the floor.

## How each batch runs

1. Build the equipment, then the lifts.
2. Automatic checks: lint, types, unit tests, `verify:legacy`, the browser tests, offline, plus the new checks from batch 0.
3. Look at every lift: opening view and its other views, one mistake, phone and desktop, dark and light.
4. Speed: at 4× slowdown while turning, at least 55 fps for every new lift, compared side by side with the previous build. The main 3D download stays near 220 KB Brotli (215 before batch 0).
5. You review the batch's page on your phone. A batch's lifts show only in development and on its page until then; approved ones go into `APPROVED_3D`, and the rest get fixed first.
6. One commit per batch, on a local branch, until you say otherwise.

**Effort, roughly:** the engine and first four lifts took under two hours of my time from start to commit. Expect an hour or two per batch, more for the machines. That's a guess until batch 1 is done; your reviews set the real pace.

## Risks

- **Machines are the slow part.** The pulldown took 118 lines, the barbell lifts 31 to 49. So expect batches 8 and 9 (34 machines) to take the longest.
- **One phone so far.** It was smooth, but its frame rate isn't written down. Get a number, ideally from an older, cheaper phone too.
- **Mixed looks.** While this runs, one workout can show both 3D and flat demos.
- **A flat demo changes later.** Its 3D version follows the movement by itself, but its badges and equipment need another look.

## Yours to decide

1. **Order.** Settled on 29 Dec 2026: as above.
2. **When it goes live.** Recommended: merge the four lifts and batch 0 first, then one pull request per approved batch. The alternative is to wait until all 37 program demos are in 3D. Batch 9 gets to 36, so pull `hanging-leg-raise` forward from batch 11.

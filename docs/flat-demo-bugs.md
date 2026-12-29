# Flat demos: bugs to fix later

Mistakes in the flat (2D) form demos that are live now, found while building the 3D ones. The author decided on 29 Dec 2026 to leave them on `main` for now. The last three rows are new, from Batch 4, and not decided yet. A fix changes a published demo, so it goes back to a draft until it's checked again (`docs/form-demos.md`).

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

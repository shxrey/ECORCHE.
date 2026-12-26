# Custom routines plan

**Status:** decided 12 December 2026. PR 1, the routine seam, is merged (#15). PR 2, the library's
tags and the picker's order, is open (#16). PR 3, the routine's data, is open on top of it (#18),
and PR 4, Train and Week following the routine (#19), builds on PR 3. PR 5 adds migration
0009 and sync on top of #19 (#20). PR 6 (#21) adds the first part of the Program editor on #20.
PR 7 (#22) adds exercises, prescriptions and Volume Doctor on #21. PR 8 adds Train Swap,
personal counts and the You routine row on #22. See the [V1 release checklist](routine-release.md)
for migration 0009 and the merge order.

Today every lifter trains the same program: six days, 46 exercises, 132 sets a week. This plan
lets a signed-in lifter make it theirs: swap an exercise, add or remove one, change its sets,
reps and RIR, and reset to the protocol at any time. It keeps what makes ÉCORCHÉ worth using:
every exercise keeps its Form & science, Week's glowing figure follows the lifter's own week,
and nothing already saved is touched. V1 keeps the Push/Pull/Legs A/B week. Phase 2 (a bigger
library, your own exercises, other splits, share links) is designed in now, so V1 doesn't block
it.

## Decisions (made 12 December 2026)

1. **Swap on Train changes the routine for good**, the same as editing on Program, with an Undo
   toast. Every page then shows the same routine. "Just for today" swaps wait for Phase 2.
2. **Edited days belong to the lifter one day at a time.**
   - A day you never touched keeps following the protocol, including any later change to it.
   - A day you edited is yours until you reset it.
   - Each day syncs on its own, so editing Push A on your phone and Pull B on your laptop never
     clash.
   - Every exercise's cues, demo and citations stay live: only the list and the numbers belong
     to the lifter.
   - Not chosen: copying the whole routine on the first edit.
3. **Volume Doctor judges against ÉCORCHÉ's own number for each muscle.**
   - It shows your sets, the protocol's and the change.
   - Red when a muscle drops to 0. Amber when it falls a third or more below the protocol, or
     goes over 20 sets and over the protocol's own number.
   - A muscle you haven't changed keeps the protocol's written verdict and note.
   - Not chosen: the growth zone alone (10–20 sets for every muscle). It would flag 7 of the
     protocol's own 14 muscles, which are planned below 10, and its notes call 4 of those
     optimal. Also not chosen: no verdicts at all.

## Ground rules

1. **Nothing saved changes shape.** The 46 keys (`push-a1` … `legs-b7`), set numbers and date
   keys stay valid forever: no data migration, no renamed keys. Old backups import, and sync
   history stays readable.
2. **Lifters who don't customise see no change.** With no edits, the routine resolves to exactly
   today's program. Tests compare the two day by day and set by set.
3. **The long page stays the protocol's showcase.** It always draws the protocol, so
   `verify:legacy` doesn't change.
4. **The science comes along.** Every exercise you can pick in V1 has its full Form & science:
   demo, cues, mistakes, MVIC bars and citations. All 46 already have a published demo.
5. **Small steps, each one live.** Every PR passes both CI checks and leaves the site working. A
   migration runs before the code that needs it.
6. **Our own look.** A native `<dialog>`, the existing styles and tokens, dark and light, phone
   first. No UI libraries.

## Where we start (read 12 December 2026)

| | Today |
|---|---|
| The program | 6 days, 46 exercises, 132 sets a week. 36 different lifts: 10 are programmed on both an A and a B day (bench press, incline dumbbell press, cable incline press, flexion rows, reverse crossovers, Bayesian curls, squats, leg press, leg extensions, the calf routine) |
| Where it lives | `src/content/program.ts`, read directly by 11 source files (Train's cards, Program, Week's maths, next set, `/train#push-a3` links, backup import, sign-in reminders) |
| Saved keys | Ticks this week: `push-a1-set2`. Logs and notes: `logMap['push-a1'][date][set]`. Workout timers: one per day |
| Database rules | `exercise_key` must match `^(push\|pull\|legs)-[ab][1-9][0-9]?$`, so `push-a9` … `push-a99` already pass. Sets 1–12. Six day ids |
| Week's numbers | A muscle's planned sets = the sets of every exercise tagged with it (`MUSCLE_RULES`). Day totals come from `program.ts` |
| Form demos | 37 demos for the 46 exercises, looked up by key, all published |
| Backups | 6 real formats in `src/lib/training/fixtures/`. Import drops entries for exercises outside the program |
| "46 exercises · 132 sets" written into | Program's header, the site description, the share image, the long page's Volume section |

## The model

Three separate things:

- **Exercise:** what you lift, with its Form & science. Its **exercise ID** owns its history:
  logs, notes, PRs, ▲/▼, suggested numbers, e1RM and trend. In V1 the library is the protocol's
  46 exercises, and their IDs are today's keys. So every log already saved is already filed
  under the right exercise.
- **Slot:** a place in a day, holding one exercise with its sets, reps and RIR. Its **slot key**
  owns this week's ticks. The protocol's slots keep today's keys. A slot the lifter adds takes the
  next free number on that day (`push-a9`, `push-a10`, …), which the database already accepts.
- **Routine:** the slots of all six days. The default is the protocol. A lifter's routine is the
  protocol plus the days they've edited.

| Saved data | Today | With routines |
|---|---|---|
| Ticks this week (`doneMap`, `set_checks`) | exercise key + set | slot key + set (same keys for the protocol's slots) |
| Weight, reps, RIR, PR flag (`logMap`, `set_logs`) | exercise key + date + set | exercise ID + date + set (V1 IDs = the 46 keys) |
| Notes (`notesMap`, `exercise_notes`) | exercise key + date | exercise ID + date |
| Daily counts, workout timers, settings | date, day, account | unchanged |
| The routine | — | **new**: `hb_routine_v1` on the device, one synced record per edited day (`routine_days`, migration 0009), a `routine` section in backups |

**An example.** A lifter swaps Push A's Slight-Incline Cable Bench Flyes (slot `push-a4`) for
Adjustable Cable Crossovers (exercise `push-b4`, Push B's fly).
- The slot keeps its key. The swap clears its ticks and Undo restores them.
- New sets are logged under `push-b4`, beside the crossovers' earlier sessions from Push B.
- The incline flyes' history waits under `push-a4` until they come back.

In V1 every exercise you can pick is already on some day, so a swap usually puts an exercise on a
second day too. That's expected (Rule 2).

```ts
type ExerciseId = string; // V1: 'push-a3'. Phase 2: 'incline-barbell-press', 'u-7k2m9x4q'
type SlotKey = string;    // 'push-a1' … 'push-a8' (the protocol's), 'push-a9' … 'push-a99' (added)

interface SlotPlan {
  slot: SlotKey;
  exercise: ExerciseId;
  sets: number; // 1–12, the database's limit
  reps: string; // the pills' own text: '8-10', '15-20+', 'To Fail'
  rir: string;  // '1-2', '0-1', 'FAILURE'
}

/** One edited day. A day with none follows the protocol. */
interface DayPlan { v: 1; slots: SlotPlan[] } // 1–20 slots

/** hb_routine_v1 and the backup's `routine` section. */
interface RoutineOverrides { v: 1; days: Partial<Record<DayId, DayPlan>> }
```

**What the pages read.** `resolveRoutine(overrides)` is a pure function in
`src/lib/routine/`. It turns this into what the pages draw: each day with its slots and total,
and each slot carrying its exercise's content with the slot's sets, reps, RIR and set dots
applied. Pages get the result from `useRoutine()`, never from `program.ts`. With nothing
around a page to say otherwise, that's the protocol (`PROTOCOL`). Only the app pages' frame
will hand down the lifter's routine (PR 4).

**The library's extra facts** go in a new hand-written `src/content/library.ts`, keyed by
exercise ID:
- **lift:** one of the 36, named after its form demo, such as `bench-press`. The two exercises
  with two demos are named after the whole: `pulldown-superset` and `calf-routine`;
- **movement pattern:** one of 18, such as horizontal press, vertical pull or hinge. In V1 a
  pattern's exercises all share a main muscle;
- **equipment:** barbell, EZ bar, dumbbells, cable, machine or bodyweight;
- **structure:** plain; left-right (one arm at a time, each arm its own set: the sagittal row);
  superset (the 3+1 pulldowns); or two-part (the 2+2 calf routine).

An exercise's **main muscle** is the one its first tag counts toward on Week
(`weekMusclesOf`), so the picker and Week can't disagree.

`program.ts` isn't edited. Whether it's still generated doesn't matter here: `CLAUDE.md` says
it is, but its own header says it's now edited by hand. The ten A/B twins stay two exercises,
each with its own history, as today. The picker shows both versions with their sets × reps.

### Rules

1. **An exercise appears at most once a day.** Its logs are filed by date, so two slots on one day
   would write over each other's sets.
2. **The same exercise can sit on two days.** On a date you train both, they share that date's
   numbers. The picker says "Also on Push B".
3. **A swap keeps the slot's sets, reps and RIR** when both exercises are plain: you're changing
   the tool, not the plan. Otherwise, and when adding, the exercise starts with its protocol
   prescription.
4. **Structured exercises keep their set pattern in V1.** The 3+1 pulldown superset, the one-arm
   row's left and right sets, and the 2+2 calf routine can be moved, swapped or removed, but
   their sets can't be changed.
5. **Prescriptions stay in the pills' formats:** sets 1–12, reps a range or "to failure", RIR 0–5
   or failure. The rest timer (`restSeconds`) and the RIR check (`targetRirMax`) read them as
   today.
   - A red "Peak Intensity" label and the cues' "Intensity: …" line belong to the protocol's
     prescription. They're hidden once the lifter changes it.
6. **Edits never touch logs or notes.** Removing a slot, or resetting its day, clears only that
   slot's ticks this week. View History's daily counts stay.
   - **Swapping clears the slot's ticks too.** If the slot already has sets ticked this week,
     they're cleared, so sets done on one lift never count for another.
   - Undo puts back both the old exercise and its ticks. On Train that's the swap's toast; on
     Program it's the toast shown on Save.
   - The daily counts stay here as well: those sets were done.
7. **No moving slots between days in V1.** Remove and add instead: the history follows the
   exercise anyway.
8. **A day saved by a newer version** (an exercise or format this version doesn't know) is kept
   as it is. It shows read-only with "Update the app to edit this day", so an old phone can
   never overwrite it.

## Nothing breaks: how each kind of data stays safe

- **Lifters who never customise.** No routine is saved, so they get the protocol: the same keys,
  cards and numbers as today. Nothing is migrated.
- **Sync history.** V1 writes only what the database already accepts: logs under the 46 keys,
  ticks under `push-a1`-style slot keys. The one new thing is the routine records, in their own
  table.
- **Old app versions** (a phone still on a saved copy of an older page). They ignore routine
  rows and never send them. Until they update, they show the protocol, and a
  set logged there goes to the protocol's exercise. Pages load network first, so they update on
  the next load with a connection.
- **Old backups** import exactly as today. Without a `routine` section, the current routine
  stays.
- **New backups** add `routine`, which older versions ignore like any section they don't know.
  `schemaVersion` stays 3, because the store uses it for its one-time step that dates old logs.
  The `routine` section carries its own `v`.
- **Importing a routine** is as strict as `sessionsMap` is now: known days, slot keys and
  exercises, sets in range, each exercise once per day.
  - A bad day is dropped and follows the protocol; the rest imports.
  - A newer version's day (a higher `v`, or an exercise this version doesn't know) is kept
    read-only, as on the device (Rule 8).
  - Ticks are kept only for slots in the file's own routine.
  - A file with a `routine` section replaces the routine, so a protocol lifter's backup
    (`{"v": 1, "days": {}}`) puts the protocol back. A file without one keeps the current routine.
  - All 6 real fixtures keep importing, with tests.
- **The long page and `verify:legacy`.** Neither sits inside the app pages' frame, so
  `useRoutine()` always gives them the protocol. Nothing there reads the lifter's routine.
- **Offline (PWA).** The routine is in localStorage, and the library is in the scripts the service
  worker already saves. So editing works offline and syncs later through the outbox. A form demo
  never opened before needs a connection once, and the picker says so.
- **Shared phones.** `hb_routine_v1` is cleared with the rest of the training data on sign-out
  and when a different account signs in (`device.ts`, `engine.ts`). Another open tab picks up
  changes (`isTrainingKey`).
- **No flash of the protocol.** Pages are drawn on the server with the protocol. The head script
  that sets the colour theme also marks `<html>` when this browser has edited days. The day's
  list then stays hidden until the browser has drawn the lifter's own, as Train already does for
  its day.

## Migration 0009

`supabase/migrations/0009_routine_days.sql` (written in PR 5; this is its outline). You run it
by hand in the Supabase SQL Editor **before** the sync PR (PR 5) merges. It has one row per
edited day, as decision 2 needs.

```sql
-- A lifter's edited training days. No row: the day follows the protocol.
create table public.routine_days (
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_id            public.day_id not null,
  -- null: reset to the protocol (kept, like other deletions, so other devices learn of it)
  -- (coalesce: with no slots the test is null, and a check that comes out null lets the row in)
  plan              jsonb check (plan is null
                      or (jsonb_typeof(plan) = 'object' and coalesce(jsonb_typeof(plan -> 'slots'), '') = 'array'
                          and pg_column_size(plan) <= 16384)),
  client_updated_at timestamptz not null,
  updated_at        timestamptz not null default now(),
  primary key (user_id, day_id)
);
create index routine_days_user_updated_idx on public.routine_days (user_id, updated_at);
create trigger routine_days_updated_at before update on public.routine_days
  for each row execute function public.set_updated_at();

alter table public.routine_days enable row level security;
create policy "routine_days: own rows" on public.routine_days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.routine_days from anon;
grant select, insert, update, delete on public.routine_days to authenticated;

-- sync_push (from 0007) gains: rows from p -> 'routine_days', on conflict (user_id, day_id)
--   update when the stored client_updated_at is older or equal. Cap times at the server's clock.
--   A reset requires an explicit null plan.
-- sync_pull (from 0005) gains: 'routine_days', the rows changed since the cursor.
-- Both functions' grants restated, as every migration does.
```

- **Privacy.** It holds exercise IDs and numbers only, no free text, so the privacy page doesn't
  change. Deleting an account removes the rows (cascade), like every other table.
- **In the app.** One sync record per edited day (`r|pushA`, with a null value when reset). Each
  day is last-write-wins on its own, so edits to different days on two devices both survive.
- **Safety net if the code ships first.** A database without 0009 would accept a push and
  quietly drop the routine. So the engine keeps routine records in its outbox until a pull comes
  back with `routine_days`, which only a database with 0009 returns.
- **`test:db` checks:**
  - lifters see only their own rows, and anon sees nothing;
  - the newest change wins, and times are capped at the server's clock;
  - the reset row and the size limit;
  - a push from an older app (no `routine_days`) changes nothing.

## Where editing lives

### Program: the editor

- **Phone.**
  - Signed-in lifters get an **Edit day** button under each day's title. So does everyone when
    accounts are off, as in the e2e build, just as Train and Week open then.
  - Edit mode turns the cards into rows: ↑ ↓ to reorder, the name with a "3 × 8–10 · 1–2 RIR"
    chip (tap it for steppers), **Swap**, and × to remove. **+ Add exercise** sits at the end.
  - Volume Doctor is a bar along the bottom ("Chest 18 → 15 · Side delts 6 → 9"). Tap it for the
    figure.
  - Changes are a draft until **Save**. **Cancel** drops them. **Save** shows an Undo toast, which
    puts back the day as it was, including ticks a swap cleared. **Reset day to ÉCORCHÉ** asks
    first ("Your logged sets and PRs stay").
- **Wide screens** (1024 px and up, where the sidebar shows). The rows sit on the left, and
  Volume Doctor in a sticky column on the right with Week's figure and bars, as on Week. Rows can
  also be dragged.
- **Edited days** show a small mark on their tab. The header reads "Your routine" once any day is
  edited.
- **Guests** see the protocol, read-only. Edit day shows a padlock and opens the sign-in reminder
  (a new `routine` nudge, worded in `nudges.ts`).

### The exercise picker (Swap and Add)

A native `<dialog>`: a sheet from the bottom on phones, a panel on wide screens.

1. At the top, what's being replaced, with its muscles.
2. **Best matches** (same movement pattern and main muscle), then **Same muscle**, then
   everything else under Week's muscles, with a search box. Adding, it's all under Week's
   muscles.
   - Within a group: exercises that can go in the day first, then the same lift (the A/B twin),
     then the most muscle tags in common, then the program's order.
   - Search matches the start of words in the name, muscles, pattern, equipment and lift, so
     "inc" finds Incline and "rear" finds the rear delts but not the forearms.
   - The order is pure code (`src/lib/routine/picker.ts`), tested on its own.
3. Each row shows the name, its muscle tags (the cards' colours), sets × reps, equipment, a demo
   badge, your last numbers ("Last: 100 kg × 6"), and "Also on Push B" where it applies.
   Exercises already in the day are greyed out.
4. Tapping a row opens its Form & science with the demo, and a **Use this** button.

### Volume Doctor

- It counts each of Week's 14 muscles from the draft, with Week's own rule (the sets of the
  exercises tagged with it).
- For each muscle it shows the number, the change from the protocol, and the verdict decision 3
  sets out.
- The figure lights from the draft: what you add glows, and a muscle with 0 sets goes dark.
- It never blocks Save.

### Train, Week and You

- **Train** draws the lifter's routine. Cards, ticks, the rest timer, the next set and Workout
  Mode follow its slots. An open card gets **Swap** beside Form & science. It opens the same
  picker and changes the routine for good (decision 1). It clears the slot's ticks this week, and
  its Undo toast puts back the old exercise and its ticks (Rule 6).
- **Week.** Full Week Completion and Sets by muscle come from the routine (its own total instead
  of 132). A muscle whose planned sets differ from the protocol's shows the Doctor's line instead
  of the protocol's written note. An **Edit routine** link goes to Program.
- **You** shows "Routine: ÉCORCHÉ protocol" or "Customised: 2 days · Reset all". Backups include
  the routine.

## The PRs (V1)

Each one passes both CI checks, ships on its own and can be reverted on its own. Sizes are
rough.

1. **Routine seam, no visible change** (about 1 session).
   - `src/lib/routine/` resolves the protocol, and the 11 files that read `program.ts` read the
     resolved routine instead, through `useRoutine()`. Nothing hands down another routine yet,
     so every page draws the protocol.
   - Slot keys and exercise IDs become separate arguments everywhere (equal for now): ticks,
     links, set order and the cards' ids on the page by slot; logs, notes, Form & science and
     demos by exercise.
   - Tests: the resolved protocol equals `program.ts` (days, slots, set dots, the 21/24 day
     totals, 132, Week's planned sets per muscle). A hand-built routine with one exercise
     swapped shows ticks following the slot and history following the exercise.
     `verify:legacy` passes unchanged, and so do the e2e tests (two of them now pass the
     protocol to the rules they check against).
2. **Library tags** (about 1 session, plus your read-through).
   - `src/content/library.ts`: lift, pattern, equipment and structure for the 46.
   - Tests check the tags against the cards, demos and set pills wherever they can: 36 lifts
     with the ten twins; a single demo's lift named after it; structure only where the sets pill
     isn't a plain number; equipment matching the 36 names that say it.
   - The picker's ranking, as pure code with unit tests, including every slot of the protocol.
   - The tags are program content, so you check them.
3. **Routine data, no UI yet** (about 1 session).
   - `hb_routine_v1`, the strict validator, slot numbering and tick clean-up
     (`src/lib/routine/overrides.ts`, `resolveRoutine`).
   - The editing rules as pure functions on a day's plan (`src/lib/routine/edit.ts`), which the
     Program editor will run on its draft. A day keeps 1 to 20 exercises.
   - Store actions: swap, add, remove, move, set prescription, save day, reset day, reset all.
     Each returns an undo, as Reset Day's does today, or why it was refused. An edit clears the
     ticks of a slot that's gone, holds another exercise or lost that set; its undo restores
     them. View History's counts stay.
   - The routine is part of the store's state: saved at once, read by other tabs, handed back
     untouched by sync, and cleared when another account's data replaces it.
   - Backups export and import the routine. Sign-out and account switches clear it.
   - Tests include the 6 real fixtures, malformed routine sections, and a newer version's day kept
     read-only.
4. **Train and Week follow the routine** (1–2 sessions).
   - Train: days and cards, ticks by slot, logs by exercise, the next set and session, `/train#…`
     links.
   - Week: totals, muscles and detail. Also the menu's "This week" count.
   - e2e tests load a routine into storage and check Train and Week, on a phone-sized screen and
     in light mode.
   - As built: `RoutineProvider` wraps the app pages' layout and hands down
     `resolveRoutine(state.routine)`. The long page has no provider, so it keeps the protocol.
     PR 1 had already moved every page onto `useRoutine()`, so the pages needed one fix: Train
     read its address and picked its session once, on the render the server drew with the
     protocol. It now waits for this device's data, so `/train#push-a9` and a shortened day work
     straight from a fresh load. `e2e/routine.spec.ts` covers it.
5. **Migration 0009 and sync** (about 1 session).
   - The SQL and its `test:db` checks.
   - `r|<day>` records, and the outbox safety net.
   - Sync tests: two devices editing different days, a reset, an older app.
   - **You run 0009 in the SQL Editor before this one merges.**
   - As built:
     - The store and sync share `sameValue`. It compares nested fields and slot order while
       ignoring object key order, which jsonb changes.
     - A day edit remembers the sets it invalidates until the next pull. If the edit wins,
       sync clears even earlier ticks that were offline on another device. Logs, notes and
       daily counts stay put.
     - Each edited day has a record (`r|<day>`). The store validates pulled plans with
       `routineFromState` and keeps a newer version's day read-only. Undo expires if the day
       has since changed. A backup plan without a slots array or over 8 KiB of UTF-8 JSON
       stays on the device. The database caps stored plans at 16 KiB of jsonb.
     - An upgraded app pulls the full history once to catch days an old app skipped. Within
       `hb_sync_v1`, `routineSync` keeps the routine snapshot, pending edits and cursor together
       so an old tab syncing logs leaves them alone.
     - `SyncMeta.routineDays` records whether the last pull included `routine_days`. Only a
       pull that includes it allows that cycle to send day edits. Until then they wait in the
       outbox, ordinary records sync and the account indicator shows changes are pending.
     - The database rejects a plan with no `slots` array and a day row with no `plan` field.
       Only an explicit `plan: null` resets the day.
6. **Program editor, part 1** (about 2 sessions).
   - Edit mode with draft, Save and Cancel; remove, reorder, swap through the picker, reset day.
   - The guest padlock and nudge, and the head-script flag.
   - The editor and picker load only when Edit is pressed.
   - e2e on a phone and a wide screen, dark and light.
   - `ProgramDays` imports `DayEditor` and its picker on Edit day. Open it online once so the service worker can cache it for offline use. A draft stays in memory until Save. If another device changes that day, cancel and reopen to edit its latest version.
7. **Program editor, part 2: Add, prescriptions and Volume Doctor** (about 2 sessions).
   - Add exercise, and the sets/reps/RIR steppers.
   - The Doctor, as a bottom bar and a side column.
   - Week's Edit routine link.
   - The comparison uses Week's tagged sets on both sides. The protocol target for biceps,
     for example, includes pulldowns. Only changed totals replace Learn's verdict and note.
   - The prescription controls change the draft immediately. Save applies it to Train and
     Week. A structured lift keeps its fixed prescription.
8. **Swap on Train, and finishing** (about 1 session).
   - Train's Swap, with Undo (the old exercise and its ticks come back).
   - "Your routine: 44 exercises · 128 sets" wherever the page means the lifter's own week. The
     site description, share image and long page keep the protocol's 132.
   - You's routine row, and `CLAUDE.md` and its invariants.

## Phase 2

### Built (branch `phase2/catalog-custom`, December 2026)

- **Open exercise IDs** (migration `0010_open_exercises.sql`). The `exercise_key` rule, in the
  database and in `model.ts`, also accepts library slugs (`incline-barbell-press`) and your own
  exercises (`u-` plus 8 letters or digits). The 46 protocol keys are unchanged, and older
  versions keep skipping records they can't hold. `sync_push` refuses a non-list routine or
  own-exercise payload (a JSON `null` counts as left out). It was run and verified in
  production in December 2026, before the release that writes such IDs.
- **A bigger library**: 162 lifts in `src/content/catalog/`, each with its cues, muscles, MVIC
  rows and citations from the repo's own sources. The picker, the Doctor and Week take them with
  no other change.
- **Your own exercises.** Each has a name, the muscles it trains and equipment, made from the
  picker ("+ Create your own exercise") or on You. They sync as their own records in the new
  `custom_exercises` table and are archived, not deleted, while they have logs. Their Form &
  science shows their muscles on the figure, without a demo. The privacy page mentions them.
- **Form demos**: 159 for library lifts (nine batches, `docs/form-demos.md`). All were
  approved on 22 and 26 Dec 2026 and are in `CHECKED`. With the 3 lifts that share a protocol demo,
  all 162 have one. A lift added later shows its muscles on the figure until its demo is checked
  and published.

### Share links

Program's **Share routine** copies `/program#routine=…`. The browser deflates a versioned JSON
document and encodes it as base64url. The limits are 8,192 encoded characters and 64 KiB
inflated. The link carries edited days, prescriptions and only the custom exercises they use,
including names and cues. Anyone with the link can read it. Logs, notes and account fields
stay out. The fragment stays in the browser through sign-in. There is no link table or API.

Opening the link runs the backup readers against the shared definitions and the app catalogue.
Invalid links fail as a whole. A newer exercise blocks adoption until an update (Rule 8).
The preview shows the six days and Volume Doctor against the protocol. **Use this routine**
replaces the whole week, restoring protocol days where the sender had no edits. Conflicting
custom IDs get fresh IDs so local history stays put. The usual sync and Undo apply after saving.

### Still to design

- **"Just today" swaps on Train**, if decision 1 is "for good" in V1.
- **One history per lift** for the ten A/B twins (one PR list, one trend), if you want it. The
  library's `lift` already links them.
- **Other splits** (4-day Upper/Lower, 3-day Full Body, your own days).
  - The routine gains a list of days, each with a name and colour. Week's order, the next session
    and the tabs come from that list. The long page stays Push/Pull/Legs.
  - Days beyond the six need the `day_id` and slot-key rules widened. Alternatively, custom days
    can reuse the six existing day ids under new names: no migration, but at most six days.

## Risks and how they're handled

| Risk | Handling |
|---|---|
| A swap loses or mixes up history | Logs are filed by exercise, and edits never move or delete them. Tests swap back and forth and check every number |
| The same exercise on two days, both trained on one date | The picker warns, and it's documented. Phase 2 could file logs by session |
| The code ships before 0009 has run | Merge order, plus the engine sends routine records only once the database has shown it has the table |
| A phone on an old saved page | It shows the protocol until its next online load, and it can't overwrite routine days it doesn't know |
| The long page drifts from the original | It always draws the protocol, and `verify:legacy` runs in every PR |
| Someone else's routine is left on a shared phone | It's cleared with the rest on sign-out and account switch |
| The editor slows phones down | It loads only on Edit, and the Doctor reuses Week's figure |

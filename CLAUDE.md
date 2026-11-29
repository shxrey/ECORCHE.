# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

ÉCORCHÉ (https://ecorche.app): a 6-day Push/Pull/Legs hypertrophy tracker. Next.js 16 (App Router, TypeScript), Supabase (Postgres + Auth + RLS), Resend for sign-in email, deployed on Vercel. Every push to `main` on github.com/shxrey/ECORCHE. (formerly blueprint-ppl) auto-deploys to production. The page was rebuilt in React in phases, keeping the original's look, markup and saved data (`docs/react-rebuild-plan.md`; Phase 5 is optional). Since step 1 of the redesign (Nov 2026), the tracker is also app pages (Train, Week, Program, Learn, You), where signed-in lifters land, and the long page is the front door for everyone who isn't signed in: the whole original site, its tracker and workout included. Every page works without an account (the log is saved in the browser, as on the original site); an account adds cloud sync, and both kinds of page remind visitors of that (decided 29 Nov 2026). Nightly encrypted database backups: `docs/backups.md`.

## Commands

```bash
npm run dev             # http://localhost:3000
npm run build
npm run lint
npm run typecheck       # next typegen && tsc --noEmit
npm run test:db         # applies every migration to in-memory Postgres (PGlite), tests RLS + sync_push/sync_pull
npm run test:unit       # node:test via tsx, every src/**/*.test.ts: sync engine, training rules and store, auth helpers
npm run test:e2e        # Playwright (e2e/): builds without the Supabase settings (accounts off, so Train/Week/You open), serves on 127.0.0.1:3100; tests "/" and the app pages. BACKUP_DIR=<folder> also imports those backup files through the page (never commit them)
npm run extract:program # regenerates src/content/program.ts from reference/protocol.html (see below)
npm run verify:legacy   # proves every section and the workout render the same DOM as the original page
npm run test:visual     # pixel comparison against an older build you serve yourself; steps in docs/react-rebuild-plan.md
```

To run one test file: `npx tsx --test src/lib/sync/sync.test.ts`. To run one case, add `--test-name-pattern "<name>"`.

Without `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`, the app runs local-only (localStorage) and hides account features (`src/lib/supabase/config.ts`). Both values are public. Never add a service_role/secret key to this app.

## Architecture

The app began as one 450 KB HTML file (`reference/protocol.html`, frozen). It has been rebuilt in React with the same markup, styles and saved-data formats; nothing from the original script runs any more.

**Generated file: change the generator, not the output.** `scripts/extract-program.mjs` (`npm run extract:program`) reads the workout in `reference/protocol.html` and writes `src/content/program.ts`: the 6 days and 46 exercises as typed data (types in `src/content/types.ts`). If you hand-edit it, the next extract silently overwrites it. `program.ts` has never been hand-edited since the first port. Check with the user before treating it as hand-maintained.

**Checked against the original:** `verify:legacy` renders each section's component and the workout to HTML and compares them node by node with the original page (`scripts/legacy-fragments.mjs` holds its sections, with the rebrand edits). Markup changes only when the user asks (the redesign will); update the check with them. That includes the long page's tracker, which is built from the same parts as Train, Week and You, so a markup change to those parts shows up here.

**Styles** (`src/styles/`): `protocol.css` imports the original stylesheet split by part of the page (`src/styles/protocol/*.css`) in the original order. Later rules win ties, so keep that order and put a rule in its part's file. `overrides.css` loads after them (fixes and additions since the port, including Workout Mode's fade on the long page and Program's read-only exercise cards). `auth.css` and `legal.css` style the account, sign-in and legal pages (`auth.css` also the guest note and the sign-in reminder card, which both kinds of page show); `app.css` the app pages and their frame.

**Two kinds of page.**
- **The long page** (`src/app/page.tsx`, at `/`): the front door for everyone who isn't signed in, and the whole original site (decided 29 Nov 2026). The shell is `src/components/shell/` (`TopNav` and its phone menu, `Hero`, `PageEffects`: colour theme, address, scroll reveal in `reveal.ts`, smooth in-page scrolling) and the reading sections are `src/components/sections/` (content in `src/content/`). Its tracker (`training/Tracker.tsx`) and workout (`TrainingWorkout`, with the floating `TrainingMinibar`) work as on the original site. They're built from the same parts as the app pages and use the same training store, so there's one log. It runs its own `TrainingRuntime`, `WorkoutRuntime longPage` (Workout Mode fades the rest of the page away), `Overlays`, `CloudSync` and `AccountNudge`. Its links to the app pages must be full page loads (`DocumentLink`): the two kinds of page share ids (`#mesocycleBanner`, `#legsA`…), so they must never be in one document.
- **The app pages** (`src/app/(app)/`): `/train`, `/week`, `/program`, `/learn` (+ `/learn/tempo|intensity|volume|anatomy|sources`, reusing the long page's section components; topics in `src/content/learn.ts`) and `/you` (settings, backups, the account; `/account` redirects there). Their layout is the frame `src/components/app/AppFrame.tsx`: the menu (sidebar on a wide screen, tab bar on a phone), the pop-ups (`Overlays`), `TrainingRuntime`, `WorkoutRuntime`, `CloudSync` and `AccountNudge`. It stays mounted between app pages, so the rest timer, tempo pacer and Workout Mode carry on: links between app pages must be `next/link`; `DocumentLink` (a full page load) is for leaving the frame. Each app page starts its own scroll reveal (`RevealOnMount`).

The workout, session bar, timers and pop-ups are `src/components/training/` and `src/components/overlays/`. They run on the training store (`src/lib/training/client.ts`: `trainingStore()`, `useTraining(select)`), which keeps the original app's localStorage keys and formats. Which group and day is showing lives in the view store (`src/lib/view.ts`), which keeps the `#legsA` address in step (on Train: `/train#pushB`; `TrainEffects` also forwards old long-page anchors such as `#volume` to their app page). Client components render exactly the original markup first (`useHydrated`). The scroll reveal marks elements with a data attribute (`data-revealed`, styled in `overrides.css`), so a component may rewrite its element's classes. Workout Mode sets `body.kiosk-mode`; on Train the frame folds its menu away (`data-focus`). Next.js keeps a page the lifter just left in the document, hidden, so two app pages can be there at once: give elements on different pages different ids, and don't query the DOM for another page's elements. `/preview`, where the rebuild was tried first, is a temporary redirect to `/`.

**Cloud sync** (`src/lib/sync`, `src/components/sync/CloudSync.tsx`): offline-first. The training store holds the state (`doneMap`, `logMap`, `notesMap`, `sessionsMap`, timers, prefs) in localStorage; `adapters.trainingStoreBridge` connects sync to it (`readState`/`applyState`, and the lifter's own changes are announced, not what sync applies). `model.ts` flattens state into keyed records (`c|`, `l|`, `n|`, `d|`, `t|`, `s`; mapping documented at its top). `engine.ts` diffs records against a shadow copy and queues them in an outbox (localStorage `hb_sync_v1`). It syncs through the Postgres RPCs `sync_push`/`sync_pull`, which resolve conflicts last-write-wins per record on the server, with tombstones for deletes. The engine takes injected bridge/remote/store interfaces (`adapters.ts`), so `sync.test.ts` can simulate two devices without a browser.

**Training rules and store** (`src/lib/training/`): the old script's calculations as pure typed modules (e1RM, ▲/▼, PRs, history lookups, warm-ups, progress, volume, CSV, backups) and `TrainingStore`, which reads and writes the same localStorage keys and formats as the old app. Before the switch-over they were checked against the running old page (`e2e/parity.spec.ts`, now deleted); where they differ on purpose (bug fixes), `docs/react-rebuild-plan.md` says so. `e2e/saved-data.spec.ts` checks the page against them on random histories.

**Auth**: passwordless email OTP (`/login`, `/auth/confirm`; both return to a same-site `?next=`, Train by default). `src/proxy.ts` (Next 16's name for middleware) refreshes the session cookie and is the front door: a signed-in lifter asking for `/` goes to `/train`; nothing else is redirected, and every page is open without an account (`src/lib/app/routes.ts`; tested with a stand-in Supabase in `src/proxy.test.ts`). Without Supabase settings nothing is redirected at all. **Sign-in reminders** for visitors who aren't signed in: features call `nudge(kind)` (`src/components/app/nudge.ts`) and `AccountNudge` (on the long page and in the app frame) shows a small card; when (each kind once per visit, gaps, never mid-workout) is `src/lib/app/nudges.ts` (unit-tested), the words `src/content/nudges.ts` (every claim must stay true of sync). The long page's tracker, Week and You say it in the page (`GuestNote`, `GuestAccount`), and the app menu shows "Guest · saved in this browser". The e2e build has no accounts, so it never shows them. All data access control is Postgres RLS (`auth.uid() = user_id`). The Supabase JS client loads lazily (`src/lib/supabase/load.ts`), and only when a session cookie exists, to keep it off signed-out page loads.

**Database**: migrations in `supabase/migrations/` (0001 onward) are applied to prod by hand in the Supabase SQL Editor, in order. `test:db` replays them the same way (0001 with existing data, then the rest) and grants nothing outside the migrations. Every new table or function needs its grants and RLS policies in its own migration.

**Security headers/CSP** are in `next.config.ts`. `connect-src` allows only self plus the Supabase URL (https and wss). Inline event handlers are blocked (`script-src-attr 'none'`), so handle events in React, never through `on…=` attributes or HTML strings (`e2e/security.spec.ts`). Inline `<script>` elements stay allowed: Next.js inlines each page's data, and a nonce instead would render every page per request.

## Invariants

- Exercise keys (`push-a1` … `legs-b7`), set indices, and local-timezone `YYYY-MM-DD` date keys are storage keys. Saved logs, synced rows and old JSON backups depend on them, so never rename them. Saved weights are always kg. The kg/lb setting only changes display.
- Keep the original visual design (Anton / Inter / JetBrains Mono, neon Flame/Moss/Frost glows, long-scroll layout) unless the user asks for a redesign. Don't restyle with Tailwind or generic component libraries.
- Program content (cues, MVIC %, citations) lives in repo content files. The database holds only per-user data.

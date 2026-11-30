# ÉCORCHÉ

A science-backed 6-day Push / Pull / Legs (A/B) hypertrophy protocol: 46 exercises, 132 weekly working sets, with set tracking, weight/rep/RIR logging, PR detection, a voice-announced rest timer and a distraction-free Workout Mode.

**Live:** https://ecorche.app

**Stack:** Next.js (App Router, TypeScript) · Supabase (Postgres, Auth, row-level security) · Resend (sign-in email) · Vercel

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run typecheck
npm run test:db    # schema, row-level security + sync functions (in-memory Postgres)
npm run test:unit  # sync engine (simulated phone + laptop), training rules and store, auth helpers
```

Without Supabase settings the app runs local-only, exactly like the original. To enable accounts, create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Both values are public by design. Security comes from row-level security in Postgres, not from hiding the key. Never put the `secret` / `service_role` key in this app.

## Accounts & database

- **Sign-in:** passwordless email code (`/login`). A code works on phones even when the email's link would open in a different browser; the link also works, via `/auth/confirm`. Sign-up and sign-in are the same flow.
- **Schema:** [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql): `profiles`, `user_settings`, `set_logs`, `exercise_notes`, `active_sessions`. Every table is locked to `auth.uid() = user_id`.
- **Proof:** `npm run test:db` applies the migration to PGlite and checks that one lifter can never read, edit, delete or forge another's rows, plus all the data constraints.
- **Cloud sync** ([`src/lib/sync`](src/lib/sync)): offline-first. The app always works on its own local copy; the sync engine diffs it into small records (a tick, one set's log, a note, a day's count, settings), queues changes in an outbox that survives offline use and closed tabs, and syncs through two Postgres functions, `sync_push` / `sync_pull` ([`0002_sync.sql`](supabase/migrations/0002_sync.sql)). Conflicts are last-write-wins per record, enforced on the server, so a phone that was offline all week can't overwrite newer edits from the laptop. Removals sync as tombstones. On a device's first sign-in, its existing progress (including anything restored from an old JSON backup) uploads without overriding the account.
- **Email template:** [`supabase/templates/login-email.html`](supabase/templates/login-email.html).

## How it's built

The app started as one 450 KB HTML file and was rebuilt in React step by step ([`docs/react-rebuild-plan.md`](docs/react-rebuild-plan.md)), looking and behaving exactly like the original throughout and keeping its saved data.

| Path | What it is |
|---|---|
| `src/content/program.ts` | The program as typed data: 6 days, 46 exercises, cues, MVIC activation, citations. Generated from the reference by `npm run extract:program`. |
| `src/app/(app)/` | The app pages: Train, Week, Program, Learn (a page per topic) and You, in one frame (`src/components/app/`) so timers keep running between them. Train, Week and You come with a free account ("full access"); Program and Learn are open, a preview. The long page at `/` is the front door for visitors who aren't signed in: the whole original site, its tracker and workout included, working without an account (on the same log), with reminders of what full access adds. Signed-in lifters go straight to Train (`src/proxy.ts`). |
| `src/components/` | The pages in React: `shell/` (nav, hero), `sections/` (the reading sections), `training/` (the long page's tracker, the workout, session strip, session bar, timers, week and settings pieces), `program/` (Program's exercise cards to read), `overlays/` (pop-ups, toasts). |
| `src/lib/training/` | The training rules (e1RM, PRs, progress, backups, CSV) and the store that saves to localStorage. |
| `src/styles/protocol/` | The original design system, split by part of the page (fonts self-hosted via `next/font`). |
| `reference/protocol.html` | Frozen snapshot of the original single-file app. |
| `scripts/verify-legacy.tsx` | `npm run verify:legacy`: proves every section and the workout render node-for-node the original's markup. |

**Permanent IDs:** exercise keys (`push-a1` … `legs-b7`) and set indices are storage keys. Saved logs and old JSON backups depend on them, so never rename them.

## Roadmap

1. ✅ Next.js port, pixel-identical to the original, live on Vercel
2. ✅ Supabase auth (email code) + Postgres schema with row-level security
3. ✅ Cloud sync of sets, logs, notes and settings (offline-first, last-write-wins); old JSON backups upload via Import Backup
4. ✅ Rebuild every section and the training logic in React (same look, same saved data)
5. App pages (Train, Week, Program, Learn, You) as full access with a free account, the long page (the whole original site) free for everyone as the front door, and sign-in reminders there
6. Faster training flow, launch basics (PWA, error reporting), then the campus launch
7. Gothic / dark-academia redesign

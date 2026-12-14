/**
 * When to remind a visitor who isn't signed in what full access adds
 * (src/components/app/AccountNudge.tsx draws the card and the dialog;
 * their words are in src/content/nudges.ts).
 *
 * The long page works without an account: the log is saved in the browser.
 * Each time a visitor uses something an account makes better (logging a
 * set, a PR, a finished session, a backup…), a small card may say so, and
 * once per visit a dialog invites them in. To stay a nudge and never a nag:
 * - a kind of card shows once, then again only after the visitor has done
 *   AGAIN_AFTER more things (10 to 15, picked at random each time). A
 *   finished session, workout or week always gets its card;
 * - one card at a time: a bigger moment replaces a smaller one, never the reverse;
 * - after a card, the small ones wait GAP_MS, and after "Not now" QUIET_MS.
 *   The big moments (a PR, a finished session, workout or week) don't wait;
 * - the dialog comes once per visit, after INVITE_AFTER_MS with the page in
 *   view (picked at random), never while a card shows or within SETTLE_MS of
 *   the visitor doing something. "Maybe later" quiets the cards too.
 * A visit is this tab (sessionStorage), so it carries across page loads.
 *
 * Pure, so it's tested without a browser (nudges.test.ts).
 */

export type NudgeKind = 'log' | 'note' | 'settings' | 'backup' | 'import' | 'pr' | 'session' | 'workout' | 'week' | 'routine';

/** How big a moment each one is: a bigger one may replace a smaller one on screen. */
export const NUDGE_WEIGHT: Readonly<Record<NudgeKind, number>> = {
  log: 1,
  note: 1,
  settings: 1,
  backup: 2,
  import: 2,
  pr: 3,
  session: 3,
  workout: 3,
  week: 4,
  routine: 4,
};

/** From this weight up, a moment worth a card even during a quiet spell. */
export const BIG_MOMENT = 3;
/** Moments rare enough to get their card every time, not once per AGAIN_AFTER. */
const EVERY_TIME: ReadonlySet<NudgeKind> = new Set(['session', 'workout', 'week']);
/** After a card, small reminders wait this long. */
export const GAP_MS = 2 * 60_000;
/** After "Not now" (or "Maybe later"), small reminders wait this long. */
export const QUIET_MS = 10 * 60_000;
/** How long a card stays when left alone (it waits while pointed at or focused). */
export const SHOW_MS = 10_000;
/** A card already seen comes back after this many more things done, picked in between each time. */
export const AGAIN_AFTER: readonly [number, number] = [10, 15];
/** The dialog comes after this much time with the page in view, picked in between once per visit. */
export const INVITE_AFTER_MS: readonly [number, number] = [2 * 60_000, 4 * 60_000];
/** The dialog never interrupts: it waits until the visitor hasn't done anything for this long. */
export const SETTLE_MS = 15_000;

export const NUDGE_STORAGE_KEY = 'hb_nudges_v1';

/** sessionStorage, or anything shaped like it (a Map in the tests). */
export interface NudgeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface Memory {
  /** Kinds already shown this visit. */
  seen: NudgeKind[];
  /** When the last card appeared (ms), 0 for never. */
  lastAt: number;
  /** "Not now" was pressed: small reminders keep quiet until then (ms). */
  quietUntil: number;
  /** Things done (sets ticked, notes, settings…) since the last card. */
  actions: number;
  /** How many things done bring a card already seen back (in AGAIN_AFTER). */
  again: number;
  /** When the visitor last did something (ms), 0 for never. */
  lastActionAt: number;
  /** Time on the site with the page in view, this visit (ms). */
  viewedMs: number;
  /** When, in that time, the dialog comes (in INVITE_AFTER_MS). */
  inviteAt: number;
  /** The dialog has been shown this visit. */
  invited: boolean;
}

const KINDS = new Set(Object.keys(NUDGE_WEIGHT));
const isKind = (value: unknown): value is NudgeKind => typeof value === 'string' && KINDS.has(value);
const count = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback);
const within = (value: unknown, [low, high]: readonly [number, number], fallback: number) =>
  typeof value === 'number' && value >= low && value <= high ? value : fallback;

function load(storage: NudgeStorage | null, blank: Memory): Memory {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(NUDGE_STORAGE_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return blank;
    const s = saved as Record<string, unknown>;
    return {
      seen: Array.isArray(s.seen) ? s.seen.filter(isKind) : [],
      lastAt: count(s.lastAt),
      quietUntil: count(s.quietUntil),
      actions: count(s.actions),
      again: within(s.again, AGAIN_AFTER, blank.again),
      lastActionAt: count(s.lastActionAt),
      viewedMs: count(s.viewedMs),
      inviteAt: within(s.inviteAt, INVITE_AFTER_MS, blank.inviteAt),
      invited: s.invited === true,
    };
  } catch {
    return blank; // storage blocked, or not ours: start fresh
  }
}

/** Decides, reminder by reminder, whether a card (or the dialog) shows. One per page. */
export class NudgeGate {
  private memory: Memory;
  private shown: NudgeKind | null = null;
  private inviting = false;

  constructor(
    private readonly storage: NudgeStorage | null,
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {
    this.memory = load(storage, {
      seen: [],
      lastAt: 0,
      quietUntil: 0,
      actions: 0,
      again: this.pick(AGAIN_AFTER),
      lastActionAt: 0,
      viewedMs: 0,
      inviteAt: this.pick(INVITE_AFTER_MS),
      invited: false,
    });
  }

  /** The card on screen, if any. */
  get showing(): NudgeKind | null {
    return this.shown;
  }

  /**
   * The visitor did something of this `kind`: whether its card should show
   * now. Every call counts as a thing done; if the card should show, it
   * counts as shown.
   */
  offer(kind: NudgeKind): boolean {
    const t = this.now();
    this.memory = { ...this.memory, actions: this.memory.actions + 1, lastActionAt: t };
    const show = this.allowed(kind, t);
    if (show) {
      const m = this.memory;
      this.memory = { ...m, seen: m.seen.includes(kind) ? m.seen : [...m.seen, kind], lastAt: t, actions: 0, again: this.pick(AGAIN_AFTER) };
      this.shown = kind;
    }
    this.save();
    return show;
  }

  /** The card went away by itself (or was replaced). */
  closed(): void {
    this.shown = null;
  }

  /** "Not now": the card goes, and the small reminders keep quiet for a while. */
  dismissed(): void {
    this.shown = null;
    this.memory = { ...this.memory, quietUntil: this.now() + QUIET_MS };
    this.save();
  }

  /** Time passed with the page in view (counted until the dialog has been). */
  viewed(ms: number): void {
    if (!(ms > 0) || this.memory.invited) return;
    this.memory = { ...this.memory, viewedMs: this.memory.viewedMs + ms };
    this.save();
  }

  /** Whether the dialog should open now. */
  get inviteDue(): boolean {
    const m = this.memory;
    return !m.invited && !this.inviting && !this.shown && m.viewedMs >= m.inviteAt && this.now() - m.lastActionAt >= SETTLE_MS;
  }

  /** The dialog opens: once per visit, and no card while it's up. */
  invite(): void {
    this.inviting = true;
    this.memory = { ...this.memory, invited: true };
    this.save();
  }

  /** The dialog closed without signing in: the small reminders keep quiet for a while too. */
  inviteClosed(): void {
    this.inviting = false;
    const t = this.now();
    this.memory = { ...this.memory, lastAt: t, quietUntil: t + QUIET_MS };
    this.save();
  }

  private allowed(kind: NudgeKind, t: number): boolean {
    const m = this.memory;
    if (this.inviting) return false;
    if (kind === 'routine') return true; // An explicit tap on the locked editor.
    if (this.shown && NUDGE_WEIGHT[kind] <= NUDGE_WEIGHT[this.shown]) return false;
    if (m.seen.includes(kind) && !EVERY_TIME.has(kind) && m.actions < m.again) return false;
    const small = NUDGE_WEIGHT[kind] < BIG_MOMENT;
    return !(small && ((m.lastAt > 0 && t < m.lastAt + GAP_MS) || t < m.quietUntil));
  }

  /** A whole number between `low` and `high` (both included). */
  private pick([low, high]: readonly [number, number]): number {
    return low + Math.min(high - low, Math.floor(this.random() * (high - low + 1)));
  }

  private save() {
    try {
      this.storage?.setItem(NUDGE_STORAGE_KEY, JSON.stringify(this.memory));
    } catch {
      /* storage full or blocked: the rules still hold for this page */
    }
  }
}

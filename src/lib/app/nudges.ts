/**
 * When to remind a visitor who isn't signed in what an account adds
 * (src/components/app/AccountNudge.tsx draws the card; its words are in
 * src/content/nudges.ts).
 *
 * Everything works without an account: the log is saved in the browser.
 * Each time a visitor uses something an account makes better (logging a
 * set, a PR, a finished session, a backup…), a small card says so. To stay
 * a nudge and never a nag:
 * - each kind of reminder shows at most once per visit (this tab: sessionStorage);
 * - one card at a time: a bigger moment replaces a smaller one, never the reverse;
 * - after a card, the small ones wait GAP_MS, and after "Not now" QUIET_MS.
 *   The big moments (a PR, a finished session, workout or week) don't wait.
 *
 * Pure, so it's tested without a browser (nudges.test.ts).
 */

export type NudgeKind = 'log' | 'note' | 'settings' | 'backup' | 'import' | 'pr' | 'session' | 'workout' | 'week';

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
};

/** From this weight up, a moment worth a card even during a quiet spell. */
export const BIG_MOMENT = 3;
/** After a card, small reminders wait this long. */
export const GAP_MS = 2 * 60_000;
/** After "Not now", small reminders wait this long. */
export const QUIET_MS = 10 * 60_000;
/** How long a card stays when left alone (it waits while pointed at or focused). */
export const SHOW_MS = 10_000;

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
}

const KINDS = new Set(Object.keys(NUDGE_WEIGHT));
const isKind = (value: unknown): value is NudgeKind => typeof value === 'string' && KINDS.has(value);
const BLANK: Memory = { seen: [], lastAt: 0, quietUntil: 0 };

function load(storage: NudgeStorage | null): Memory {
  try {
    const saved: unknown = JSON.parse(storage?.getItem(NUDGE_STORAGE_KEY) ?? 'null');
    if (!saved || typeof saved !== 'object') return BLANK;
    const { seen, lastAt, quietUntil } = saved as Record<string, unknown>;
    return {
      seen: Array.isArray(seen) ? seen.filter(isKind) : [],
      lastAt: typeof lastAt === 'number' && Number.isFinite(lastAt) ? lastAt : 0,
      quietUntil: typeof quietUntil === 'number' && Number.isFinite(quietUntil) ? quietUntil : 0,
    };
  } catch {
    return BLANK; // storage blocked, or not ours: start fresh
  }
}

/** Decides, reminder by reminder, whether a card shows. One per page (the frame's). */
export class NudgeGate {
  private memory: Memory;
  private shown: NudgeKind | null = null;

  constructor(
    private readonly storage: NudgeStorage | null,
    private readonly now: () => number = Date.now,
  ) {
    this.memory = load(storage);
  }

  /** The card on screen, if any. */
  get showing(): NudgeKind | null {
    return this.shown;
  }

  /** Whether a `kind` card should show now. If it should, it counts as shown. */
  offer(kind: NudgeKind): boolean {
    const m = this.memory;
    if (m.seen.includes(kind)) return false;
    if (this.shown && NUDGE_WEIGHT[kind] <= NUDGE_WEIGHT[this.shown]) return false;
    const t = this.now();
    const small = NUDGE_WEIGHT[kind] < BIG_MOMENT;
    if (small && ((m.lastAt > 0 && t < m.lastAt + GAP_MS) || t < m.quietUntil)) return false;
    this.memory = { ...m, seen: [...m.seen, kind], lastAt: t };
    this.shown = kind;
    this.save();
    return true;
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

  private save() {
    try {
      this.storage?.setItem(NUDGE_STORAGE_KEY, JSON.stringify(this.memory));
    } catch {
      /* storage full or blocked: the rules still hold for this page */
    }
  }
}

import { setsLost } from '../routine/overrides';
import {
  applyChanges, diff, emptyState, flatten, fromPullResult, isStaleTimer, needsOpenIds, normalizePrefs, sameValue, shiftTimerStarts,
  toPushPayload, withoutStaleTimers,
  type Change, type LegacyState, type PullResult, type PushPayload, type RecordMap, type RecordValue,
} from './model';

/** The app's data, seen from the sync engine (the training store, through adapters.trainingStoreBridge). */
export interface SyncBridge {
  readState(): LegacyState;
  applyState(state: LegacyState): void;
  /** True while the lifter is typing, so a pull never yanks an input out from under them. */
  isBusy(): boolean;
}

export interface SyncRemote {
  push(payload: PushPayload): Promise<void>;
  pull(since: string | null): Promise<PullResult>;
}

/** Device-local bookkeeping, persisted between visits. */
export interface SyncMeta {
  v: 1;
  /** The account this device's progress belongs to. */
  owner: string | null;
  /** server_time of the last successful pull. */
  cursor: string | null;
  /** The device's state as of the last sync step; null = never synced. */
  shadow: RecordMap | null;
  /** Changes not yet confirmed by the server (the offline outbox). */
  pending: Record<string, {
    value: RecordValue | null;
    ts: number;
    /** Set checks a day edit invalidated, including ones this device hasn't seen. */
    clears?: string[];
  }>;
  /** How far this device's clock is from the server's. Missing until a pull has measured it. */
  clock?: ClockEstimate;
  /**
   * Whether the last pull included routine_days (0009). Missing on an old
   * app's snapshot: it advanced the cursor without reading any edited days.
   */
  routineDays?: boolean;
  /**
   * Whether the last pull included custom_exercises (0010), so the database
   * takes own exercises and logs and notes under library slugs and own
   * exercises. Missing on an older app's snapshot.
   */
  openIds?: boolean;
}

/**
 * Last-write-wins needs every device to say "when" on one clock, and a
 * phone's own clock can be hours or days off (set by hand, a dead clock
 * battery). So every pull also measures the gap between this device's clock
 * and the server's, and edits are stamped with the server's time: a phone
 * whose clock is wrong neither wins nor loses a conflict because of it.
 */
export interface ClockEstimate {
  /** Milliseconds to add to this device's clock to read the server's. */
  offset: number;
  /** The latest measurements of that gap, oldest first. */
  samples: number[];
}

export interface SyncStore {
  load(): SyncMeta | null;
  save(meta: SyncMeta): void;
  /** Whether any bookkeeping is saved on the device (cheap: nothing is parsed). */
  exists(): boolean;
  /**
   * Runs one sync step while no other tab of the site is running one, so
   * open tabs take turns instead of overwriting each other's bookkeeping.
   * Without it, steps just run.
   */
  exclusive?<T>(step: () => Promise<T>): Promise<T>;
}

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'error';

export class SyncError extends Error {
  constructor(message: string, readonly kind: 'network' | 'data' | 'other') {
    super(message);
  }
}

/** Unwinds a step quietly once the engine has stopped. */
class Stopped extends Error {}

/** Seconds of overlap between pulls, so a row committed just after a pull is never skipped. */
const PULL_OVERLAP_MS = 10_000;
const PUSH_BATCH = 400;
/** A request still unanswered after this long counts as offline, so it never holds up other tabs' syncs. */
const REQUEST_TIMEOUT_MS = 30_000;
/**
 * Timestamp for progress that was on a device before its first sync. Just
 * after the epoch, so it beats an account value that was never set (the
 * database's default timestamp is the epoch) but loses to any real edit,
 * including another device's unknown-age upload (ties go to the account).
 */
const UNKNOWN_AGE = 1;
/**
 * A pull's server_time is the server's clock while it answered: somewhere
 * between this device asking and the answer arriving. Measured against the
 * middle of those two moments, the gap is off by at most half the round
 * trip, so a slower answer is ignored.
 */
const CLOCK_MAX_ROUND_TRIP_MS = 4_000;
/** Measurements kept. The estimate follows their middle value, so one odd answer can't move it. */
const CLOCK_SAMPLES = 5;
/**
 * The correction moves only when the measurements put it further off than
 * one measurement can err. So a device whose clock is right is never
 * "corrected" by a slow answer, and the correction holds still (a device's
 * own edits stay in order) instead of wobbling with every pull.
 */
const CLOCK_TOLERANCE_MS = CLOCK_MAX_ROUND_TRIP_MS / 2;

/**
 * Bookkeeping for a device that hasn't synced this account yet. What it knows
 * about the device and the database (the clock estimate, whether routine_days
 * exists) isn't the account's, so it carries over from `was`.
 */
const fresh = (owner: string | null, was?: SyncMeta | null): SyncMeta => ({
  v: 1, owner, cursor: null, shadow: null, pending: {},
  ...(was?.clock && { clock: was.clock }), routineDays: was?.routineDays, openIds: was?.openIds,
});

/** An edited day's record: sent only to a database that has routine_days. */
const isRoutineRecord = (key: string) => key.startsWith('r|');
/** An own exercise's record. */
const isCustomRecord = (key: string) => key.startsWith('x|');

const offsetOf = (clock: ClockEstimate | undefined) =>
  clock && typeof clock.offset === 'number' && Number.isFinite(clock.offset) ? clock.offset : 0;

/**
 * The clock estimate after one more pull: `serverTime` is the server_time it
 * answered with (ms), `sent` and `received` this device's clock when it asked
 * and when the answer came. Returns `clock` itself if the answer can't tell.
 */
export function nextClockEstimate(
  clock: ClockEstimate | undefined, serverTime: number, sent: number, received: number,
): ClockEstimate | undefined {
  const roundTrip = received - sent;
  // (A round trip under 0: this device's clock was changed while it waited.)
  if (!Number.isFinite(serverTime) || !(roundTrip >= 0 && roundTrip <= CLOCK_MAX_ROUND_TRIP_MS)) return clock;
  const current = offsetOf(clock);
  const kept = Array.isArray(clock?.samples) ? clock.samples.filter(s => Number.isFinite(s)) : [];
  const samples = [...kept, Math.round(serverTime - (sent + received) / 2)].slice(-CLOCK_SAMPLES);
  // The middle measurement; of an even number, the middle one nearer the current offset.
  const sorted = [...samples].sort((a, b) => a - b);
  const low = sorted[Math.floor((sorted.length - 1) / 2)];
  const high = sorted[Math.floor(sorted.length / 2)];
  const middle = Math.abs(low - current) <= Math.abs(high - current) ? low : high;
  return { offset: Math.abs(middle - current) > CLOCK_TOLERANCE_MS ? middle : current, samples };
}

/** Any of the lifter's training data: everything but the settings record. */
const hasProgress = (records: RecordMap) => Object.keys(records).some(key => key !== 's');

/**
 * A snapshot saved before a preference existed (e.g. the weight unit) gets
 * that preference's default. Otherwise the next capture would see "settings
 * changed", stamp them with the current time and push them, overwriting
 * newer settings from another device that this one hasn't pulled yet.
 */
function withCurrentPrefs(meta: SyncMeta): SyncMeta {
  const s = meta.shadow?.s;
  if (meta.shadow && s && typeof s === 'object' && 'mesocycleWeek' in s) meta.shadow.s = normalizePrefs(s);
  const p = meta.pending.s?.value;
  if (p && typeof p === 'object' && 'mesocycleWeek' in p) meta.pending.s.value = normalizePrefs(p);
  return meta;
}

/**
 * Offline-first, last-write-wins sync between this device and the lifter's
 * account. The device always works on its own copy (the app never waits on
 * the network); the engine catches up whenever it can:
 *
 *   capture  diff the app's state against the last snapshot; every change
 *            goes into the outbox stamped with the time it was noticed,
 *            on the server's clock (see ClockEstimate).
 *   pull     fetch rows changed on the server since last time, and measure
 *            this device's clock against the server's. A remote row
 *            replaces the local one unless the outbox holds a newer edit.
 *   push     send the outbox; the server keeps whichever edit is newest.
 *
 * The first sync on a device stamps existing local progress as "age
 * unknown" (UNKNOWN_AGE): it uploads anything the account doesn't have, but
 * never overrides what the account already has. Ties go to the account.
 *
 * Several tabs can be open on one device, each with its own engine. They
 * share the bookkeeping in storage, so every step re-reads it first and runs
 * while no other tab is mid-step (SyncStore.exclusive). An engine stops for
 * good when the lifter signs out (stop(), or the bookkeeping disappearing
 * under it in another tab), and from then on writes nothing anywhere.
 */
export class SyncEngine {
  private meta: SyncMeta;
  private running: Promise<boolean> | null = null;
  private again = false;
  /** The first step has decided whose progress this device holds. */
  private started = false;
  /** The next capture is this engine's first (see startOver). */
  private firstCapture = true;
  /** This account's bookkeeping is on the device, so finding none later means another tab signed out. */
  private saved = false;
  private stopped = false;
  /** Fails as soon as the engine stops, so a step waiting on the network lets go of the sync lock at once. */
  private readonly whenStopped: Promise<never>;
  private signalStop: () => void = () => {};

  constructor(
    private readonly userId: string,
    private readonly bridge: SyncBridge,
    private readonly remote: SyncRemote,
    private readonly store: SyncStore,
    private readonly onStatus: (status: SyncStatus, pending: number) => void = () => {},
    private readonly now: () => number = Date.now,
  ) {
    this.meta = fresh(userId);
    this.whenStopped = new Promise<never>((_, reject) => {
      this.signalStop = () => reject(new Stopped());
    });
    this.whenStopped.catch(() => {}); // only ever raced against a request
  }

  get pendingCount(): number {
    return Object.keys(this.meta.pending).length;
  }

  get isStopped(): boolean {
    return this.stopped;
  }

  /** Milliseconds to add to this device's clock to read the server's (0 until a pull has measured it). */
  private get offset(): number {
    return offsetOf(this.meta.clock);
  }

  /** The time now on the server's clock: what edits are stamped with. */
  private time(): number {
    return this.now() + this.offset;
  }

  /**
   * Runs capture → pull → push. Calls made while one is running coalesce into
   * one more run. Resolves true if the last run got all the way through (so
   * pendingCount is what the account is still missing); false if it couldn't
   * (offline, another tab stuck mid-step, stopped), and then the outbox may
   * not even hold the latest edits yet.
   */
  sync(): Promise<boolean> {
    if (this.stopped) return Promise.resolve(false);
    if (this.running) {
      this.again = true;
      return this.running;
    }
    const run = async () => {
      let done = false;
      try {
        do {
          this.again = false;
          done = await this.step();
        } while (this.again && !this.stopped);
      } finally {
        this.running = null;
      }
      return done && !this.stopped;
    };
    return (this.running = run());
  }

  /**
   * Stops for good. A step waiting on the network gives up waiting right
   * away (so signing out isn't held up), and whatever the answer is, it
   * writes nothing to the device and sends nothing more to the account.
   */
  stop(): void {
    this.stopped = true;
    this.signalStop();
  }

  /**
   * Moves edits made since the last step into the outbox right away: when the
   * page is being hidden, so they keep the time they were made even if the
   * tab is closed before the next sync. Doesn't wait for the other tabs (it
   * must finish before the page goes); if one of them is mid-step and saves
   * over this, the edits are still on the device and get picked up again,
   * just stamped a little later.
   */
  capture(): void {
    if (this.stopped || !this.started) return;
    try {
      if (this.refresh()) this.takeChanges();
    } catch (e) {
      if (!(e instanceof Stopped)) throw e;
    }
  }

  /** One run, taking turns with the other tabs. True if it got all the way through. */
  private async step(): Promise<boolean> {
    try {
      return await (this.store.exclusive ? this.store.exclusive(() => this.cycle()) : this.cycle());
    } catch (e) {
      if (e instanceof Stopped) return false;
      this.onStatus(e instanceof SyncError && e.kind === 'network' ? 'offline' : 'error', this.pendingCount);
      if (!(e instanceof SyncError)) throw e;
      return false;
    }
  }

  private async cycle(): Promise<boolean> {
    if (this.stopped || !this.refresh()) return false;
    this.takeChanges();
    // Only uploads show as "syncing": background catch-up pulls stay silent.
    if (this.pendingCount) this.onStatus('syncing', this.pendingCount);
    const pulled = await this.pull();
    await this.push(pulled && this.meta.routineDays === true, pulled && this.meta.openIds === true);
    // A pre-0009 (or pre-0010) database can save the rest while edited days
    // (or records with the new exercise IDs) are still waiting.
    this.onStatus(this.pendingCount ? (pulled ? 'error' : 'syncing') : 'synced', this.pendingCount);
    return true;
  }

  /**
   * Re-reads the bookkeeping, which another tab may have moved on since this
   * engine last looked. False (and stopped) if the lifter signed out in
   * another tab, which removes it, or another account took over the device.
   */
  private refresh(): boolean {
    const saved = this.store.load();
    if (!this.started) {
      this.start(saved);
      return true;
    }
    if (!saved) {
      // Never got saved (storage full): carry on from memory, as before.
      if (!this.saved) return true;
      this.stopped = true;
      return false;
    }
    if (saved.owner !== this.userId) {
      this.stopped = true;
      return false;
    }
    this.meta = withCurrentPrefs(saved);
    return true;
  }

  /** The first step: whose progress is on this device? */
  private start(saved: SyncMeta | null): void {
    this.started = true;
    if (saved?.v === 1 && saved.owner === this.userId) {
      this.meta = withCurrentPrefs(saved);
      this.saved = true;
      return;
    }
    if (saved?.owner && saved.owner !== this.userId) {
      // This device was synced to a different account (whose session ended
      // without signing out). That progress is theirs and is in their account:
      // it's never uploaded to this one, and no copy of it stays on the
      // device (on a shared phone that would leave their log behind). This
      // lifter starts from their own cloud data.
      const blank = emptyState(this.bridge.readState().prefs);
      this.bridge.applyState(blank);
      this.meta = fresh(this.userId, saved);
      this.meta.shadow = flatten(blank);
    } else {
      // Never synced: whatever is on this device becomes this lifter's.
      this.meta = { ...fresh(this.userId, saved), cursor: saved?.cursor ?? null };
    }
    this.persist();
  }

  /** Captures local edits synchronously. Returns days a pull must leave on this device. */
  private takeChanges(): Set<string> {
    // On the device, workout timer starts are on its own clock (the app times
    // the session with it), so that's the clock that judges their age.
    const now = this.now();
    // Timers too old to be a live session are left out on both sides: one
    // quietly expiring here is not a reset (see withoutStaleTimers).
    const localOnly = new Set<string>();
    const current = withoutStaleTimers(flatten(this.bridge.readState(), localOnly, this.meta.shadow ?? undefined), now);
    const upgrading = this.firstCapture && this.meta.routineDays === undefined;
    const upgradingOpen = this.firstCapture && this.meta.openIds === undefined;
    if (this.firstCapture) {
      this.firstCapture = false;
      if (!localOnly.size && this.meta.shadow && hasProgress(this.meta.shadow) && !hasProgress(current)) this.startOver();
    }
    const first = this.meta.shadow === null;
    const changes = diff(withoutStaleTimers(this.meta.shadow ?? {}, now), current, first ? UNKNOWN_AGE : this.time());
    // An unuploadable day in a future backup supersedes any queued edit
    // (including a reset), but must never send a deletion in its place.
    let superseded = false;
    for (const key of localOnly) {
      if (!this.meta.pending[key]) continue;
      delete this.meta.pending[key];
      superseded = true;
    }
    if (!first && !changes.length && !superseded) return localOnly;
    for (const c of changes) {
      if (localOnly.has(c.key)) continue;
      // A timer start happened when that day's first set was ticked, not when
      // it was noticed here, so one carried over from before an update (or
      // from offline) can never beat a session started later elsewhere. The
      // start is on this device's clock, so it's corrected like the stamp:
      // otherwise a phone whose clock is behind would lose the session it
      // just started to an older reset from another device.
      let ts = c.key.startsWith('t|') && typeof c.value === 'number' ? Math.min(c.ts, c.value + this.offset) : c.ts;
      // A plan can predate routine sync even on a device already syncing its
      // logs. Give that plan the same priority as other first-time uploads.
      if (upgrading && isRoutineRecord(c.key) && !this.meta.shadow?.[c.key] && !this.meta.pending[c.key]) ts = UNKNOWN_AGE;
      // Likewise logs an older version pulled under the new IDs (it keeps
      // them on the device but never in its snapshot): the account's copy
      // is at least as new, so these never override it.
      if (upgradingOpen && needsOpenIds(c.key) && !this.meta.shadow?.[c.key] && !this.meta.pending[c.key]) ts = UNKNOWN_AGE;
      const pending: SyncMeta['pending'][string] = { value: c.value, ts };
      if (isRoutineRecord(c.key) && ts !== UNKNOWN_AGE) {
        // Remember these with the plan until it wins or loses the conflict.
        // Several offline edits to one day may invalidate different slots.
        const lost = setsLost(c.key.slice(2), this.meta.shadow?.[c.key], c.value);
        const clears = new Set(this.meta.pending[c.key]?.clears);
        for (const { slot, idx } of lost) clears.add(`c|${slot}|${idx}`);
        if (clears.size) pending.clears = [...clears];
      }
      this.meta.pending[c.key] = pending;
    }
    this.meta.shadow = current;
    this.persist();
    return localOnly;
  }

  /**
   * The engine has just started, the device holds none of the lifter's
   * training data, yet the snapshot saved last time is full of it. Diffing
   * the two would read as "the lifter deleted everything" and wipe the
   * account. Only a device emptied behind sync's back looks like this (a
   * sign-out that left a snapshot behind, storage cleared), so start over as
   * a fresh device instead: no deletions, and the account's copy comes back
   * down. Removals waiting in the outbox are dropped for the same reason;
   * edits not uploaded yet are kept. (A lifter's own reset during a session
   * is captured by a later step, so it still syncs as usual.)
   */
  private startOver(): void {
    const kept = Object.fromEntries(Object.entries(this.meta.pending).filter(([, p]) => p.value !== null));
    this.meta = { ...fresh(this.userId, this.meta), pending: kept };
  }

  private async pull(): Promise<boolean> {
    if (this.bridge.isBusy()) return false; // try again next cycle; the cursor doesn't move
    // Backfill once on upgrade. An older app could be up to date on logs
    // while missing every routine row (or own exercise) before its cursor,
    // including resets.
    const cursor = this.meta.routineDays === undefined || this.meta.openIds === undefined ? null : this.meta.cursor;
    const since = cursor ? new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString() : null;
    const sent = this.now();
    const result = await this.request(() => this.remote.pull(since));
    const received = this.now();
    this.checkpoint();
    const clock = nextClockEstimate(this.meta.clock, Date.parse(result.server_time), sent, received);
    if (clock) this.meta.clock = clock;

    // The fetch took time: take in anything typed meanwhile, so it's in the
    // outbox (and wins if newer) before remote rows are applied.
    const localOnly = this.takeChanges();
    if (this.bridge.isBusy()) return false;

    const now = this.now();
    const current = this.meta.shadow ?? {};
    const toApply: Change[] = [];
    // The account holds timer starts on the server's clock; this device keeps them on its own.
    const incomingRows = shiftTimerStarts(fromPullResult(result), -this.offset);
    // An offline swap may never have seen the other phone's ticks. If the
    // swap wins, clear those older ticks too, even if they arrive later.
    // Keep any new ticks the lifter made after the swap.
    for (const [key, edit] of Object.entries(this.meta.pending)) {
      if (!edit.clears || incomingRows.some(row => row.key === key && row.ts >= edit.ts)) continue;
      for (const check of edit.clears) {
        this.meta.pending[check] ??= { value: current[check] ?? null, ts: edit.ts };
      }
      delete edit.clears; // queued once, even if the day itself has to wait for 0009
    }
    for (const change of incomingRows) {
      if (localOnly.has(change.key)) continue;
      // A timer too old to be a live session counts as no timer at all.
      const incoming = isStaleTimer(change.key, change.value, now) ? { ...change, value: null } : change;
      const mine = this.meta.pending[incoming.key];
      if (mine && mine.ts > incoming.ts) continue; // local edit is newer: it will be pushed
      if (mine) delete this.meta.pending[incoming.key];
      // (A removal of something this device doesn't have needs no work.)
      if (!sameValue(current[incoming.key] ?? null, incoming.value)) toApply.push(incoming);
    }

    if (toApply.length) {
      this.bridge.applyState(applyChanges(this.bridge.readState(), toApply));
      // Retain even a larger future plan if it came from the account and
      // survived the store's validation untouched.
      for (const { key, value } of toApply) if ((isRoutineRecord(key) || isCustomRecord(key)) && value) current[key] = value;
      this.meta.shadow = withoutStaleTimers(flatten(this.bridge.readState(), undefined, current), now);
    }
    this.meta.cursor = result.server_time;
    this.meta.routineDays = Array.isArray(result.routine_days);
    this.meta.openIds = Array.isArray(result.custom_exercises);
    this.persist();
    return true;
  }

  private async push(canSendDays: boolean, canSendOpen: boolean): Promise<void> {
    // Wait for this cycle's pull. An older database would accept the push
    // and quietly drop the edited days, even if the last database had 0009.
    // One without 0010 would drop own exercises and refuse logs under the
    // new IDs (and a refused record leaves the outbox), so those wait too.
    const batch = Object.entries(this.meta.pending)
      .filter(([key]) => (canSendDays || !isRoutineRecord(key)) && (canSendOpen || !needsOpenIds(key)))
      .map(([key, p]) => ({ key, value: p.value, ts: p.ts }));
    // Timer starts go to the account on the server's clock (see pull).
    const send = (changes: Change[]) =>
      this.request(() => this.remote.push(toPushPayload(shiftTimerStarts(changes, this.offset))));
    for (let i = 0; i < batch.length; i += PUSH_BATCH) {
      const chunk = batch.slice(i, i + PUSH_BATCH);
      this.checkpoint();
      try {
        await send(chunk);
        this.confirm(chunk);
      } catch (e) {
        if (!(e instanceof SyncError) || e.kind !== 'data') throw e;
        // One bad record must not block everything behind it forever:
        // send the chunk one record at a time and drop only what's rejected.
        for (const c of chunk) {
          this.checkpoint();
          try {
            await send([c]);
          } catch (err) {
            if (!(err instanceof SyncError) || err.kind !== 'data') throw err;
            console.warn('[sync] server rejected', c.key, err.message);
          }
          this.confirm([c]);
        }
      }
    }
  }

  /** Clears outbox entries the server now has, unless they were edited again meanwhile. */
  private confirm(sent: Change[]): void {
    for (const c of sent) {
      const p = this.meta.pending[c.key];
      if (p && p.ts === c.ts && sameValue(p.value, c.value)) delete this.meta.pending[c.key];
    }
    this.persist();
  }

  /** A request to the server that counts as offline if no answer comes, and is let go of if the engine stops. */
  private async request<T>(send: () => Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new SyncError('no answer from the server', 'network')), REQUEST_TIMEOUT_MS);
    });
    try {
      return await Promise.race([send(), timeout, this.whenStopped]);
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Called after every wait and before every write: once this engine is
   * stopped, or the lifter has signed out in another tab (the bookkeeping is
   * gone), the step ends here without touching anything.
   */
  private checkpoint(): void {
    if (!this.stopped && this.saved && !this.store.exists()) this.stopped = true;
    if (this.stopped) throw new Stopped();
  }

  private persist(): void {
    this.checkpoint();
    this.store.save(this.meta);
    this.saved ||= this.store.exists();
  }
}

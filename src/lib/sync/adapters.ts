import type { SupabaseClient } from '@supabase/supabase-js';
import { SyncError, type SyncBridge, type SyncMeta, type SyncRemote, type SyncStore } from './engine';
import { needsOpenIds, type LegacyState, type PullResult, type PushPayload } from './model';

const META_KEY = 'hb_sync_v1';
/** The one lock every open tab's sync takes turns on (Web Locks API). A name, not a storage key. */
const LOCK = 'ecorche-sync';
/** How long a sync step waits for another tab's step before trying again later. */
const STEP_WAIT_MS = 20_000;

/** localStorage, or a stand-in for tests. */
export interface SyncStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Runs `fn` while no other tab of the site holds the sync lock, so one tab's
 * sync step never interleaves with another's, and signing out never clears
 * the device in the middle of one. Browsers without Web Locks just run it.
 * If the lock doesn't come within `waitMs` (a tab is stuck), 'fail' gives up
 * as if offline (sync tries again later) and 'run' goes ahead anyway.
 */
export async function withSyncLock<T>(
  fn: () => Promise<T> | T,
  { waitMs, onTimeout }: { waitMs: number; onTimeout: 'fail' | 'run' },
): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks) return fn();
  const waiting = new AbortController();
  const timer = setTimeout(() => waiting.abort(), waitMs);
  let granted = false;
  try {
    return await locks.request(LOCK, { signal: waiting.signal }, async () => {
      granted = true;
      clearTimeout(timer);
      return fn();
    });
  } catch (e) {
    if (granted) throw e; // fn itself failed
    if (onTimeout === 'run') return fn();
    throw new SyncError('another tab is still syncing', 'network');
  } finally {
    clearTimeout(timer);
  }
}

// An older tab shares hb_sync_v1. It rewrites shadow, confirms even keys
// it didn't send and advances cursor without reading routine_days (before
// 0009's app) or own exercises (before 0010's). Keep each part it can't
// handle in a field it leaves alone, in the same atomic write: routine days
// in routineSync, records with the new exercise IDs (needsOpenIds) in
// openSync. Left in the main snapshot, an older tab would read them as
// deleted and send removals for them.
type Sidecar = Pick<SyncMeta, 'cursor' | 'shadow' | 'pending'>;
type StoredMeta = SyncMeta & { routineSync?: Sidecar; openSync?: Sidecar };

const isDayKey = (key: string) => key.startsWith('r|');

function split<T>(records: Record<string, T>, belongs: (key: string) => boolean): [Record<string, T>, Record<string, T>] {
  const part: Record<string, T> = {};
  let rest = records;
  for (const key of Object.keys(records)) {
    if (!belongs(key)) continue;
    if (rest === records) rest = { ...records };
    part[key] = records[key];
    delete rest[key];
  }
  return [rest, part];
}

/** The earlier of two pull cursors (null, "from the start", is the earliest). */
const earlier = (a: string | null, b: string | null) => (a === null || b === null ? null : Date.parse(a) <= Date.parse(b) ? a : b);

/** Sync bookkeeping shared by all tabs, under the sync lock. */
export function storageSyncStore(storage: () => SyncStorage): SyncStore {
  return {
    load() {
      try {
        const raw = storage().getItem(META_KEY);
        if (!raw) return null;
        const { routineSync, openSync, ...meta } = JSON.parse(raw) as StoredMeta;
        let cursor: string | null | undefined;
        for (const side of [routineSync, openSync]) {
          if (!side) continue;
          if (meta.shadow) Object.assign(meta.shadow, side.shadow);
          Object.assign(meta.pending, side.pending);
          cursor = cursor === undefined ? side.cursor : earlier(cursor, side.cursor);
        }
        // Catch up from the last pull that handled every kind of record.
        if (cursor !== undefined) meta.cursor = cursor;
        return meta;
      } catch {
        return null;
      }
    },
    save(meta) {
      try {
        const [rest, dayShadow] = split(meta.shadow ?? {}, isDayKey);
        const [shadow, openShadow] = split(rest, needsOpenIds);
        const [restPending, dayPending] = split(meta.pending, isDayKey);
        const [pending, openPending] = split(restPending, needsOpenIds);
        const saved: StoredMeta = {
          ...meta, shadow: meta.shadow && shadow, pending,
          routineSync: { cursor: meta.cursor, shadow: dayShadow, pending: dayPending },
          openSync: { cursor: meta.cursor, shadow: openShadow, pending: openPending },
        };
        storage().setItem(META_KEY, JSON.stringify(saved));
      } catch {
        // Storage full: the outbox stays in memory for this visit; the app
        // already warns the lifter to export a backup in this case.
      }
    },
    exists() {
      try {
        return storage().getItem(META_KEY) !== null;
      } catch {
        return false;
      }
    },
    exclusive: step => withSyncLock(step, { waitMs: STEP_WAIT_MS, onTimeout: 'fail' }),
  };
}

/** The browser's own (read when used, so tests can put a stand-in in its place). */
export const localSyncStore: SyncStore = storageSyncStore(() => localStorage);

function classify(error: { code?: string; message?: string }): SyncError {
  const code = error.code ?? '';
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || /fetch|network|load failed/i.test(error.message ?? '')) return new SyncError(error.message ?? 'offline', 'network');
  if (code.startsWith('22') || code.startsWith('23')) return new SyncError(error.message ?? code, 'data');
  return new SyncError(error.message ?? code, 'other');
}

export function supabaseRemote(supabase: SupabaseClient): SyncRemote {
  return {
    async push(p: PushPayload) {
      let error;
      try {
        ({ error } = await supabase.rpc('sync_push', { p }));
      } catch (e) {
        throw classify({ message: String(e) });
      }
      if (error) throw classify(error);
    },
    async pull(since: string | null) {
      let data, error;
      try {
        ({ data, error } = await supabase.rpc('sync_pull', { since }));
      } catch (e) {
        throw classify({ message: String(e) });
      }
      if (error) throw classify(error);
      return data as PullResult;
    },
  };
}

/** True while the lifter is typing in the workout, so a pull never yanks a box out from under them. */
function typingInWorkout(): boolean {
  if (typeof document === 'undefined') return false;
  const el = document.activeElement;
  return !!el && el.matches('input, textarea') && !!el.closest('.exercise-card, #workout');
}

/** The parts of the training store (src/lib/training/store.ts) sync needs. */
interface TrainingStoreHandle {
  readState(): LegacyState;
  applyState(state: LegacyState): void;
  subscribe(listener: () => void): () => void;
  /** True while the store takes in another tab's save (TrainingStore.reload). */
  readonly reloading?: boolean;
}

/**
 * The training store, as sync sees it. `onChange` reports the lifter's own
 * changes in this tab: not the ones sync applies, and not another tab's
 * saves picked up by reload() (that tab syncs its own edits, and answering
 * them here is how two open tabs used to keep waking each other).
 */
export function trainingStoreBridge(store: TrainingStoreHandle): { bridge: SyncBridge; onChange(listener: () => void): () => void } {
  let applying = false;
  return {
    bridge: {
      readState: () => store.readState(),
      applyState: state => {
        applying = true;
        try {
          store.applyState(state);
        } finally {
          applying = false;
        }
      },
      isBusy: typingInWorkout,
    },
    onChange: listener => store.subscribe(() => {
      if (!applying && !store.reloading) listener();
    }),
  };
}

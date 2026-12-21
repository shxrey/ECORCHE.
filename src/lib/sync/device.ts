'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { trainingStore } from '@/lib/training/client';
import type { TrainingStore } from '@/lib/training/store';
import { runningSync, stopRunningSync } from './active';
import { localSyncStore, supabaseRemote, withSyncLock } from './adapters';
import { SyncEngine, type SyncBridge } from './engine';
import { OLD_ACCOUNT_COPY_KEY } from './leftovers';

/**
 * Everything the app keeps on a device that is the lifter's own progress,
 * their routine included (preferences such as voice or auto-rest are left
 * alone). Includes the
 * pre-unified keys: the app falls back to reading those whenever
 * `hb_state_v1` is missing, so leaving them would bring old data back.
 * Sync's bookkeeping goes first, so another tab finds it gone (and stops)
 * before it sees the progress go.
 */
const PROGRESS_KEYS = [
  'hb_sync_v1',
  'hb_state_v1',
  'hb_completed_sets_v1',
  'hb_logMap_v1',
  'hb_notesMap_v1',
  'hb_sessions_v1',
  'hb_sessionTimerStarts_v1',
  'hb_routine_v1',
  'hb_custom_exercises_v1',
  OLD_ACCOUNT_COPY_KEY,
];

/** How long signing out waits for another tab's sync step to finish before clearing anyway. */
const SIGN_OUT_WAIT_MS = 10_000;

/**
 * Last sync before signing out: uploads anything this device has that the
 * account doesn't yet, straight from the page's live data, so edits from the
 * last moment count too (they're saved to the device first as well). Uses
 * the page's running sync when there is one. Returns how many changes are
 * still not uploaded (0 = safe to wipe the device). Includes running workout
 * timers: without them, signing out would look like a reset and clear a timer
 * still running on the lifter's other device.
 */
export async function uploadBeforeSignOut(
  supabase: SupabaseClient,
  userId: string,
  store: TrainingStore = trainingStore(),
): Promise<number> {
  store.flush();
  const meta = localSyncStore.load();
  // Synced to a different account: that progress isn't this lifter's to upload.
  if (meta?.owner && meta.owner !== userId) return 0;

  const bridge: SyncBridge = { readState: () => store.readState(), applyState: s => store.applyState(s), isBusy: () => false };
  const engine = runningSync(userId) ?? new SyncEngine(userId, bridge, supabaseRemote(supabase), localSyncStore);
  let synced = false;
  try {
    synced = await engine.sync();
  } catch {
    // reported below
  }
  // A sync that didn't get through may not have looked at the latest edits
  // at all (offline, or another tab stuck mid-sync): never report 0 then.
  return synced ? engine.pendingCount : Math.max(engine.pendingCount, 1);
}

/**
 * Removes the lifter's progress from this device; it stays safe in their
 * account. This page's sync stops first. The device is cleared while no tab
 * is in the middle of a sync step (they take turns on one lock), so no step
 * can save the old bookkeeping back afterwards, and the other tabs' syncs
 * find it gone and stop.
 */
export async function forgetDeviceProgress(): Promise<void> {
  stopRunningSync();
  await withSyncLock(
    () => {
      for (const key of PROGRESS_KEYS) {
        try {
          localStorage.removeItem(key);
        } catch {
          /* storage unavailable: nothing to remove */
        }
      }
    },
    { waitMs: SIGN_OUT_WAIT_MS, onTimeout: 'run' },
  );
}

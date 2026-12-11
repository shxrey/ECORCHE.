/**
 * Until December 2026, when a different account signed in on a device, sync
 * kept a copy of the previous account's progress under this key. Nothing
 * ever read it back or could restore it, so on a shared phone it only left
 * another person's training log behind. Sync no longer writes it
 * (SyncEngine.start); this removes copies older versions left.
 */
export const OLD_ACCOUNT_COPY_KEY = 'hb_sync_backup_v1';

/** Removes that leftover copy, if this device has one. Run on every page load (CloudSync), for visitors too. */
export function forgetOldAccountCopy(storage: Pick<Storage, 'removeItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(OLD_ACCOUNT_COPY_KEY);
  } catch {
    /* storage unavailable: nothing to remove */
  }
}

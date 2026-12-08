/**
 * The sync running on this page (CloudSync starts it), so signing out can use
 * it for the last upload and then stop it before the device is cleared. Kept
 * apart from the engine so importing this costs nothing: the engine itself is
 * only downloaded once someone is signed in.
 */
import type { SyncEngine } from './engine';

let running: { userId: string; engine: SyncEngine } | null = null;

/** Registers the page's sync; returns the call that unregisters it. */
export function setRunningSync(userId: string, engine: SyncEngine): () => void {
  const entry = { userId, engine };
  running = entry;
  return () => {
    if (running === entry) running = null;
  };
}

/** The page's sync for this lifter, if it's running. */
export function runningSync(userId: string): SyncEngine | null {
  return running && running.userId === userId && !running.engine.isStopped ? running.engine : null;
}

/** Stops the page's sync for good: nothing it still has in flight will write anything. */
export function stopRunningSync(): void {
  running?.engine.stop();
  running = null;
}

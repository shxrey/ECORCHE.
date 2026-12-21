/**
 * The shapes of the keys training data is filed under (docs/custom-routines.md,
 * "Phase 2: Open exercise IDs"). Mirrors the database's rules: a value these
 * accept is one the database accepts, so sync never sends a record it would
 * refuse.
 *
 *   slot key     push-a1 … legs-b99           ticks (set_checks: public.exercise_key, 0001)
 *   exercise ID  the protocol's keys,          logs and notes (set_logs, exercise_notes:
 *                library slugs and own IDs     public.exercise_id, 0010)
 *
 * - A library slug is lower-case words or digits joined by hyphens, the first
 *   word at least two characters: "incline-barbell-press". The protocol's 46
 *   keys are slugs too ("push-a1"), so everything saved before stays valid.
 * - A lifter's own exercise is "u-" and 8 lower-case letters or digits:
 *   "u-7k2m9x4q". A slug can never take that shape (its first word is longer).
 * - At most 64 characters.
 */

/** A slot: one of the protocol's keys, or a slot a lifter added (push-a9 … push-a99). */
export const SLOT_KEY = /^(push|pull|legs)-[ab][1-9][0-9]?$/;
const SLUG = /^[a-z][a-z0-9]+(?:-[a-z0-9]+)+$/;
const OWN = /^u-[a-z0-9]{8}$/;
export const MAX_EXERCISE_ID_LENGTH = 64;

/** A slot key: ticks are filed under it. */
export const isSlotKey = (key: string): boolean => SLOT_KEY.test(key);

/** An exercise a lifter made ("u-7k2m9x4q"). */
export const isOwnId = (id: string): boolean => OWN.test(id);

/** Anything logs and notes can be filed under: a protocol key, a library slug or an own exercise. */
export const isExerciseId = (id: string): boolean => id.length <= MAX_EXERCISE_ID_LENGTH && (SLUG.test(id) || OWN.test(id));

/**
 * An exercise ID only a database with migration 0010 accepts: anything but
 * the protocol keys' shape. Records filed under one wait on the device until
 * the database has shown it has 0010 (SyncEngine).
 */
export const isOpenId = (id: string): boolean => isExerciseId(id) && !SLOT_KEY.test(id);

/** A fresh ID for an exercise the lifter makes: "u-" and 8 random letters or digits. */
export function newOwnId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = 'u-';
  // 252 is the largest multiple of 36 below 256: dropping bytes above it keeps every character equally likely.
  while (id.length < 10) for (const byte of random(16)) if (byte < 252 && id.length < 10) id += alphabet[byte % 36];
  return id;
}

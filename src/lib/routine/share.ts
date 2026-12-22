/** A routine link is a versioned, deflated JSON document in the URL fragment.
 * Only the saved day plans and the definitions they need cross this boundary.
 * Neither the account nor a training-state snapshot is an input. */
import { isOwnId } from '@/lib/exerciseIds';
import { sameValue } from '@/lib/sync/model';
import { readCustom, type CustomExerciseDef, type CustomExercises } from './custom';
import { baseDirectory, withCustom } from './directory';
import { isPlain, isReps, isRir, protocolSlot, readRoutine, type DayPlan, type RoutineOverrides } from './overrides';

export const SHARE_PREFIX = '#routine=';
export const MAX_PAYLOAD = 8192;
const MAX_BYTES = 64 * 1024;
const INVALID = 'This routine link is incomplete or invalid. Ask for a fresh link.';
const LARGE = 'This routine is too large for a link. Try fewer exercises or shorter cues.';
const UPDATE = 'Update the app to open this routine. Keep the link and try again.';

export class ShareError extends Error {}
export interface SharedRoutine {
  routine: RoutineOverrides;
  custom: CustomExercises;
}

// Project every field, even for trusted local data. Never spread a saved object
// into a link (including future fields, archived flags or unreferenced lifts).
function project(days: RoutineOverrides['days'], custom: CustomExercises) {
  const items: Record<string, CustomExerciseDef> = {};
  const plans = Object.entries(days).map(([id, day]) => {
    const slots = day.slots.map(({ slot, exercise, sets, reps, rir }) => {
      if (isOwnId(exercise)) {
        const def = custom.items[exercise];
        if (!def) throw new ShareError(INVALID);
        const { name, muscles, equipment, cues } = def;
        if (/\S+@\S+|\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/i.test(name + ' ' + (cues ?? ''))) {
          throw new ShareError('Remove email addresses and account IDs from exercise names and cues before sharing.');
        }
        items[exercise] = { v: 1, name, muscles, equipment, ...(cues && { cues }) };
      }
      return { slot, exercise, sets, reps, rir };
    });
    return [id, { v: day.v, slots }];
  });
  return { v: 1, days: Object.fromEntries(plans), items };
}

/** Backups can salvage good days. A link must describe the entire week faithfully. */
function validate(value: unknown): SharedRoutine {
  if (!value || typeof value !== 'object' || !('v' in value)) throw new ShareError(INVALID);
  if (value.v !== 1) throw new ShareError(typeof value.v === 'number' && value.v > 1 ? UPDATE : INVALID);
  if (!('days' in value) || !('items' in value)) throw new ShareError(INVALID);
  const defs = readCustom({ v: 1, items: value.items });
  if (!defs || defs.dropped.length) throw new ShareError(INVALID);
  if (defs.custom.newer) throw new ShareError(UPDATE);
  const dir = withCustom(baseDirectory(), defs.custom);
  const result = readRoutine({ v: 1, days: value.days }, dir);
  if (!result || result.dropped.length) throw new ShareError(INVALID);

  // checkDay has checked every v1 slot's shape, IDs, uniqueness and set count.
  // Distinguish a future catalogue entry (keep read-only) from a bad pill.
  const days = { ...result.routine.days };
  for (const [id, raw] of Object.entries(result.routine.newer ?? {})) {
    if ((raw as DayPlan).v !== 1) throw new ShareError(UPDATE);
    Object.assign(days, { [id]: raw });
  }
  for (const day of Object.values(days)) {
    for (const slot of day.slots) {
      const ex = dir.get(slot.exercise);
      const valid = ex && !isPlain(slot.exercise, dir)
        ? sameValue(slot, protocolSlot(slot.slot, ex))
        : isReps(slot.reps) && isRir(slot.rir);
      if (!valid) throw new ShareError(INVALID);
    }
  }
  // Reject extra fields and unused or missing definitions, including on newer days.
  if (!sameValue(project(days, defs.custom), value)) throw new ShareError(INVALID);
  return { routine: result.routine, custom: defs.custom };
}

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export async function encodeRoutine({ routine, custom }: SharedRoutine): Promise<string> {
  if (routine.newer) throw new ShareError('Update the app before sharing a routine with newer exercises.');
  const data = project(routine.days, custom);
  if (validate(data).routine.newer) throw new ShareError(UPDATE);
  const blob = new Blob([JSON.stringify(data)]);
  if (blob.size > MAX_BYTES) throw new ShareError(LARGE);
  const stream = blob.stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  if (bytes.length > MAX_PAYLOAD * 3 / 4) throw new ShareError(LARGE);
  return SHARE_PREFIX + base64url(bytes);
}

export async function decodeRoutine(hash: string): Promise<SharedRoutine> {
  if (!hash.startsWith(SHARE_PREFIX)) throw new ShareError(INVALID);
  const token = hash.slice(SHARE_PREFIX.length);
  if (token.length > MAX_PAYLOAD) throw new ShareError(LARGE);
  if (!/^[A-Za-z0-9_-]+$/.test(token)) throw new ShareError(INVALID);
  try {
    const binary = atob(token.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    if (base64url(bytes) !== token) throw new ShareError(INVALID);
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    // Bound the inflated bytes too, before parsing or building a large string.
    const buffer = new Uint8Array(MAX_BYTES);
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (size + value.length > MAX_BYTES) {
        await reader.cancel();
        throw new ShareError(LARGE);
      }
      buffer.set(value, size);
      size += value.length;
    }
    return validate(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size))));
  } catch (error) {
    if (error instanceof ShareError) throw error;
    throw new ShareError(INVALID);
  }
}

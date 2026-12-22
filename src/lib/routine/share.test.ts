import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { deflateSync, inflateSync } from 'node:zlib';
import { CATALOG_EXERCISES } from '@/content/catalog';
import { TrainingStore } from '@/lib/training/store';
import { CATALOG_DIRECTORY } from './catalog';
import { NO_CUSTOM, type CustomExerciseDef } from './custom';
import { registerCatalog } from './directory';
import { NO_EDITS, protocolPlan, savedRoutine, type DayPlan } from './overrides';
import { PROTOCOL } from './routine';
import { decodeRoutine, encodeRoutine, MAX_PAYLOAD, SHARE_PREFIX, ShareError, type SharedRoutine } from './share';

registerCatalog(CATALOG_DIRECTORY);
const own = 'u-7k2m9x4q';
const def: CustomExerciseDef = { v: 1, name: 'Élévation <b>', cues: '<svg onload=alert(1)>\nPause 💪', equipment: 'machine', muscles: ['chest'] };
const slot = { slot: 'push-a1', exercise: own, sets: 4, reps: '8-12', rir: '1-2' };
const plan: DayPlan = { v: 1, slots: [slot] };
const shared: SharedRoutine = { routine: { v: 1, days: { pushA: plan } }, custom: { v: 1, items: { [own]: def } } };
const payload = { v: 1, days: shared.routine.days, items: shared.custom.items };
const pack = (raw: unknown) => SHARE_PREFIX + deflateSync(JSON.stringify(raw)).toString('base64url');
const unpack = (hash: string) => inflateSync(Buffer.from(hash.slice(SHARE_PREFIX.length), 'base64url')).toString();
const linkWith = (...slots: unknown[]) => pack({ ...payload, days: { pushA: { v: 1, slots } } });

test('URL-safe round trip of custom text and prescriptions, the full protocol and catalogue lifts', async () => {
  const hash = await encodeRoutine(shared);
  assert.match(hash, /^#routine=[\w-]+$/);
  assert.deepEqual(await decodeRoutine(hash), shared);
  const days = Object.fromEntries(PROTOCOL.days.map(day => [day.id, protocolPlan(day.id)]));
  days.pushA.slots.push({ ...slot, slot: 'push-a9', exercise: CATALOG_EXERCISES[0].key });
  const full: SharedRoutine = { routine: { v: 1, days }, custom: NO_CUSTOM };
  assert.deepEqual(await decodeRoutine(await encodeRoutine(full)), full);
  const protocol = { routine: NO_EDITS, custom: NO_CUSTOM };
  assert.deepEqual(await decodeRoutine(await encodeRoutine(protocol)), protocol);
});

test('only projected fields and referenced definitions leave the device, even with extra local data', async () => {
  const privateData = { logMap: { private: true }, notesMap: { note: 'SECRET' }, email: 'me@example.org', user_id: 'ACCOUNT' };
  const extra = {
    ...privateData,
    routine: { ...shared.routine, ...privateData, days: { pushA: { ...plan, ...privateData, slots: [{ ...slot, ...privateData }] } } },
    custom: { ...shared.custom, items: { [own]: { ...def, ...privateData, archived: true as const }, 'u-00001111': { ...def, name: 'SECRET' } } },
  };
  assert.deepEqual(JSON.parse(unpack(await encodeRoutine(extra))), payload);
  for (const cues of ['email me@example.org', '14266008-46ba-432a-99b3-4d4b6b96b680']) {
    await assert.rejects(encodeRoutine({ ...shared, custom: { v: 1, items: { [own]: { ...def, cues } } } }), /email/);
  }
});

test('malformed or overlong fragments, invalid UTF-8, decompression bombs and unsupported versions', async () => {
  for (const hash of ['', '#routine=', '#routine=*', '#routine=a', '#routine=ab', '#routine=aaaa', pack(null),
    SHARE_PREFIX + deflateSync(Buffer.of(255)).toString('base64url')]) {
    await assert.rejects(decodeRoutine(hash), ShareError);
  }
  await assert.rejects(decodeRoutine(SHARE_PREFIX + 'a'.repeat(MAX_PAYLOAD + 1)), /too large/);
  await assert.rejects(decodeRoutine(pack('a'.repeat(70000))), /too large/);
  await assert.rejects(decodeRoutine(pack({ ...payload, v: 2 })), /Update/);
  await assert.rejects(decodeRoutine(pack({ ...payload, days: { pushA: { v: 2 } } })), /Update/);
});

test('the sender also refuses links over the compressed size cap', async () => {
  const slots = Array.from({ length: 20 }, (_, i) => ({
    ...slot, slot: 'push-a' + (i + 1), exercise: 'u-' + String(i).padStart(8, '0'),
  }));
  const items = Object.fromEntries(slots.map(({ exercise }) => [exercise, { ...def, cues: randomBytes(360).toString('base64url') }]));
  const routine: SharedRoutine['routine'] = { v: 1, days: { pushA: { v: 1, slots } } };
  await assert.rejects(encodeRoutine({ routine, custom: { v: 1, items } }), /too large/);
});

test('rejects partial backups, extra fields, malformed, duplicate and cross-day slots, IDs and bad prescriptions', async () => {
  for (const hash of [
    pack({ ...payload, logMap: {} }), pack({ ...payload, days: { pushA: plan, pushB: null } }),
    pack({ ...payload, days: { mystery: plan } }), pack({ ...payload, items: {} }),
    pack({ ...payload, items: { ...payload.items, 'u-22222222': def } }),
    pack({ ...payload, items: { [own]: { ...def, muscles: ['absurd'] } } }),
    linkWith(), linkWith({ ...slot, exercise: 'u-bad' }), linkWith({ ...slot, slot: 'legs-a1' }),
    linkWith(slot, { ...slot, slot: 'push-a2' }), linkWith(slot, { ...slot, exercise: 'push-a2' }),
    linkWith({ ...slot, sets: 13 }), linkWith({ ...slot, reps: '80' }), linkWith({ ...slot, rir: '6' }),
    linkWith({ ...slot, note: 'private' }),
  ]) await assert.rejects(decodeRoutine(hash), /invalid/);
});

function store(data: Record<string, unknown> = {}) {
  const storage = new Map(Object.entries({ hb_schemaVersion_v1: 3, ...data }).map(([k, v]) => [k, JSON.stringify(v)]));
  return new TrainingStore({ getItem: key => storage.get(key) ?? null, setItem: (key, value) => { storage.set(key, value); } });
}

test('valid unknown exercises round-trip read-only and neither side can overwrite a newer day', async () => {
  const days = { pushA: { ...plan, slots: [{ ...slot, exercise: 'future-lift' }] } };
  const future = await decodeRoutine(pack({ v: 1, days, items: {} }));
  assert.deepEqual(future.routine.newer, days);
  assert.deepEqual(savedRoutine(future.routine), { v: 1, days });
  assert.equal(store().applySharedRoutine(future).ok, false);
  const local = store({ hb_routine_v1: { v: 1, days } });
  assert.equal(local.applySharedRoutine(shared).ok, false);
  assert.deepEqual(local.getState().routine.newer, days);
  await assert.rejects(encodeRoutine(future), /Update/);
});

test('one store change replaces the week, clears only lost ticks and Undo restores the original state', () => {
  const doneMap = { 'push-a1-set1': true, 'push-a3-set1': true, 'push-a3-set2': true, 'legs-a1-set1': true };
  const s = store({
    hb_state_v1: { doneMap, logMap: {}, notesMap: {}, sessionsMap: {} },
    hb_routine_v1: { v: 1, days: { legsA: protocolPlan('legsA') } },
  });
  const before = s.getState();
  const kept = { ...protocolPlan('pushA').slots[2], sets: 1 };
  let changes = 0;
  s.subscribe(() => changes++);
  const change = s.applySharedRoutine({ ...shared, routine: { v: 1, days: { pushA: { v: 1, slots: [slot, kept] } } } });
  assert.ok(change.ok);
  assert.equal(changes, 1);
  assert.equal(s.getState().routine.days.legsA, undefined);
  assert.equal(s.getRoutine().days[0].slots[0].ex.name, def.name);
  assert.deepEqual(s.getState().doneMap, { 'push-a3-set1': true, 'legs-a1-set1': true });
  change.undo();
  assert.deepEqual(s.getState(), before);
});

test('an ID collision preserves the local definition, history and later edits, remapping all incoming uses together', () => {
  const local = { ...def, name: 'My press' };
  const s = store({ hb_custom_exercises_v1: { v: 1, items: { [own]: local } } });
  s.logSet(own, 1, { w: '40', r: '8', rir: '1' });
  const before = s.getState();
  const pushB: DayPlan = { v: 1, slots: [{ ...slot, slot: 'push-b1' }] };
  const change = s.applySharedRoutine({ ...shared, routine: { v: 1, days: { pushA: plan, pushB } } });
  assert.ok(change.ok);
  const after = s.getState();
  const id = after.routine.days.pushA!.slots[0].exercise;
  assert.notEqual(id, own);
  assert.equal(after.routine.days.pushB!.slots[0].exercise, id);
  assert.deepEqual(after.custom.items[own], local);
  assert.deepEqual(after.custom.items[id], def);
  assert.equal(after.logMap, before.logMap);
  assert.equal(slot.exercise, own);
  s.updateExercise(id, { ...def, name: 'Changed later' });
  change.undo();
  assert.equal(s.getState().custom.items[id].name, 'Changed later');
  assert.deepEqual(s.getState().routine, before.routine);
});

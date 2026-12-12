/**
 * The routine in the training store and in backups (npm run test:unit):
 * edits clear only the ticks they have to and undo puts them back; the
 * routine is saved, reloaded, carried through sync, cleared for another
 * account, exported and imported. docs/custom-routines.md, PR 3.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { emptyState } from '@/lib/sync/model';
import { applyBackup, buildBackup, readBackup } from '@/lib/training/backup';
import { isTrainingKey, STORAGE_KEYS, TrainingStore, type KeyValueStorage, type RoutineChange } from '@/lib/training/store';
import { protocolPlan, savedRoutine } from './overrides';
import { EXERCISE_IDS, PROTOCOL, routineDay, slotKeysOf, weekSets, type Routine } from './routine';

class MemoryStorage implements KeyValueStorage {
  readonly data: Map<string, string>;
  constructor(seed: Record<string, string> = {}) {
    this.data = new Map(Object.entries({ hb_schemaVersion_v1: '3', ...seed }));
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const NOW = new Date(2026, 11, 12, 18);
const TODAY = '2026-12-12';
const newStore = (storage = new MemoryStorage()) => new TrainingStore(storage, { now: () => NOW });
const day = (store: TrainingStore, id: string) => routineDay(store.getRoutine(), id)!;
const ticked = (store: TrainingStore) => Object.keys(store.getState().doneMap).sort();
const undoOf = (change: RoutineChange) => {
  if (!change.ok) throw new Error(`refused: ${change.refused}`);
  return change.undo;
};
const tick = (store: TrainingStore, dayId: string, slot: string, ...sets: number[]) => {
  for (const set of sets) store.toggleSet(day(store, dayId), slot, set);
};
const savedJson = (storage: MemoryStorage) => JSON.parse(storage.getItem(STORAGE_KEYS.routine) ?? 'null');

describe('the routine in the store', () => {
  test('nothing is saved until the lifter edits, and the pages get the protocol itself', () => {
    const storage = new MemoryStorage();
    const store = newStore(storage);
    assert.equal(store.getRoutine(), PROTOCOL);
    tick(store, 'pushA', 'push-a1', 1);
    store.flush();
    assert.equal(storage.getItem(STORAGE_KEYS.routine), null);
    assert.ok(isTrainingKey(STORAGE_KEYS.routine), 'another tab picks up routine changes');
  });

  test('a swap clears that slot’s ticks only, keeps the day’s set count, logs and notes; Undo brings back the exercise and its ticks', () => {
    const storage = new MemoryStorage();
    const store = newStore(storage);
    tick(store, 'pushA', 'push-a4', 1, 2);
    tick(store, 'pushA', 'push-a3', 1);
    store.logSet('push-a4', 1, { w: '20', r: '12', rir: '1' });
    store.setNote('push-a4', 'slow');
    const before = store.getState();

    const undo = undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    const slot = day(store, 'pushA').slots[3];
    assert.deepEqual([slot.key, slot.ex.key, slot.ex.setDots.length], ['push-a4', 'push-b4', 2]);
    assert.deepEqual(ticked(store), ['push-a3-set1']);
    assert.equal(store.getState().sessionsMap, before.sessionsMap, 'those sets were done: View History keeps them');
    assert.equal(store.getState().logMap, before.logMap);
    assert.equal(store.getState().notesMap, before.notesMap);
    assert.deepEqual(savedJson(storage), savedRoutine(store.getState().routine), 'saved at once');
    assert.equal(day(store, 'pushB').slots[3].ex.key, 'push-b4', 'Push B is untouched');

    // A set ticked on the crossovers never counts for the flyes.
    tick(store, 'pushA', 'push-a4', 1);
    undo();
    assert.equal(store.getRoutine(), PROTOCOL);
    assert.deepEqual(ticked(store), ['push-a3-set1', 'push-a4-set1', 'push-a4-set2']);
    assert.deepEqual(savedJson(storage), { v: 1, days: {} });
  });

  test('fewer sets clear the ticks past the new count; removing a slot clears its ticks', () => {
    const store = newStore();
    tick(store, 'pullB', 'pull-b1', 1, 3);
    tick(store, 'pullB', 'pull-b6', 2);
    undoOf(store.setPrescription('pullB', 'pull-b1', { sets: 2 }));
    assert.deepEqual(ticked(store), ['pull-b1-set1', 'pull-b6-set2']);
    assert.equal(day(store, 'pullB').totalSets, 23);
    const undo = undoOf(store.removeSlot('pullB', 'pull-b6'));
    assert.deepEqual(ticked(store), ['pull-b1-set1']);
    assert.equal(weekSets(store.getRoutine()), 128); // 132, less a set of pull-b1 and pull-b6's 3
    undo();
    assert.deepEqual(ticked(store), ['pull-b1-set1', 'pull-b6-set2']);
    assert.equal(day(store, 'pullB').slots[5].key, 'pull-b6');
  });

  test('added slots and moves keep their ticks; resetting the day clears an added slot’s, and Undo restores the day', () => {
    const store = newStore();
    undoOf(store.addExercise('legsA', 'pull-a7'));
    assert.equal(day(store, 'legsA').slots[7].key, 'legs-a8');
    tick(store, 'legsA', 'legs-a8', 1);
    tick(store, 'legsA', 'legs-a1', 1);
    undoOf(store.moveSlot('legsA', 'legs-a8', 0));
    assert.deepEqual(day(store, 'legsA').slots.map((s) => s.ex.number), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(day(store, 'legsA').slots[0].key, 'legs-a8');
    assert.deepEqual(ticked(store), ['legs-a1-set1', 'legs-a8-set1']);

    const undo = undoOf(store.resetRoutineDay('legsA'));
    assert.equal(store.getRoutine(), PROTOCOL);
    assert.deepEqual(ticked(store), ['legs-a1-set1']);
    undo();
    assert.equal(day(store, 'legsA').slots[0].ex.key, 'pull-a7');
    assert.deepEqual(ticked(store), ['legs-a1-set1', 'legs-a8-set1']);
  });

  test('reset all puts every day back; its Undo brings them all back', () => {
    const store = newStore();
    undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    undoOf(store.removeSlot('pullB', 'pull-b6'));
    const edited = store.getState().routine;
    const undo = undoOf(store.resetRoutine());
    assert.equal(store.getRoutine(), PROTOCOL);
    undo();
    assert.deepEqual(store.getState().routine, edited);
    // Resetting a day that's already the protocol changes nothing.
    const state = store.getState();
    undoOf(store.resetRoutineDay('legsB'));
    assert.equal(store.getState(), state);
  });

  test('refused edits change nothing', () => {
    const store = newStore();
    const state = store.getState();
    assert.deepEqual(store.swapExercise('pushA', 'push-a4', 'push-a3'), { ok: false, refused: 'in-day' });
    assert.deepEqual(store.setPrescription('pullA', 'pull-a1', { sets: 2 }), { ok: false, refused: 'structured' });
    assert.deepEqual(store.saveDay('pushA', { v: 1, slots: [...protocolPlan('pushA').slots, protocolPlan('pushA').slots[0]] }), { ok: false, refused: 'invalid' });
    assert.equal(store.getState(), state);
    undoOf(store.saveDay('pushA', { v: 1, slots: protocolPlan('pushA').slots.slice(0, 3) }));
    assert.equal(day(store, 'pushA').totalSets, 7);
  });

  test('another tab and a reopened page read the saved routine', () => {
    const storage = new MemoryStorage();
    undoOf(newStore(storage).swapExercise('pushA', 'push-a4', 'push-b4'));
    const other = newStore(storage);
    assert.equal(day(other, 'pushA').slots[3].ex.key, 'push-b4');
    assert.equal(day(other, 'pushA').edited, true);
    // A tab that already had the same routine isn't woken by a reload.
    const routine = other.getRoutine();
    other.reload();
    assert.equal(other.getRoutine(), routine);
  });

  test('a newer version’s day is drawn as the protocol, read-only, and never overwritten', () => {
    const newer = { v: 2, slots: [{ slot: 'legs-b1', exercise: 'legs-b1', sets: 3, reps: '8-10', rir: '1-2', tempo: '3-1-1' }] };
    const storage = new MemoryStorage({ [STORAGE_KEYS.routine]: JSON.stringify({ v: 1, days: { legsB: newer } }) });
    const store = newStore(storage);
    assert.equal(day(store, 'legsB').readOnly, true);
    assert.deepEqual(day(store, 'legsB').slots, routineDay(PROTOCOL, 'legsB')!.slots);
    assert.deepEqual(store.swapExercise('legsB', 'legs-b1', 'legs-a1'), { ok: false, refused: 'read-only' });
    assert.deepEqual(store.resetRoutineDay('legsB'), { ok: false, refused: 'read-only' });
    assert.deepEqual(store.saveDay('legsB', protocolPlan('legsB')), { ok: false, refused: 'read-only' });
    undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    undoOf(store.resetRoutine());
    assert.deepEqual(savedJson(storage), { v: 1, days: { legsB: newer } });
  });

  test('sync hands the routine back untouched; another account’s blank start clears it', () => {
    const storage = new MemoryStorage();
    const store = newStore(storage);
    undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    const routine = store.getState().routine;
    const writes = () => [...storage.data.keys()];
    store.applyState(JSON.parse(JSON.stringify(store.readState())));
    assert.equal(store.getState().routine, routine, 'the same object: nothing rewritten, nothing redrawn');
    assert.ok(writes().includes(STORAGE_KEYS.routine));

    store.applyState(emptyState(store.getState().prefs));
    assert.equal(store.getRoutine(), PROTOCOL);
    assert.deepEqual(savedJson(storage), { v: 1, days: {} });
  });
});

describe('the routine in backups', () => {
  const fixtures = join(process.cwd(), 'src/lib/training/fixtures');
  const KNOWN = { exercises: EXERCISE_IDS, slots: slotKeysOf(PROTOCOL) };
  const backupOf = (routine: unknown, doneMap: Record<string, boolean>) =>
    JSON.stringify({ app: 'hypertrophy-blueprint', schemaVersion: 3, doneMap, routine });

  test('a backup carries the routine, and imports it with ticks for its own slots', () => {
    const store = newStore();
    undoOf(store.addExercise('pushA', 'pull-a7'));
    undoOf(store.removeSlot('pushA', 'push-a4'));
    tick(store, 'pushA', 'push-a9', 1);
    tick(store, 'pushA', 'push-a1', 2);
    const file = buildBackup(store.getState(), NOW);
    assert.deepEqual(file.routine, savedRoutine(store.getState().routine));

    const read = readBackup(JSON.stringify(file), KNOWN, TODAY);
    assert.ok(read.ok);
    assert.deepEqual(read.contents.routine, store.getState().routine);
    assert.deepEqual(read.contents.doneMap, { 'push-a1-set2': true, 'push-a9-set1': true }, 'push-a9 is in the file’s routine');
    assert.match(read.summary, /^This backup contains 2 completed sets, your saved preferences, your routine \(1 edited day\)\. Importing/);

    const fresh = newStore();
    fresh.importBackup(read.contents);
    assert.deepEqual(fresh.getState().routine, store.getState().routine);
    assert.deepEqual(ticked(fresh), ['push-a1-set2', 'push-a9-set1']);
  });

  test('ticks for slots the file’s routine doesn’t have are dropped', () => {
    const withoutA9 = readBackup(backupOf({ v: 1, days: {} }, { 'push-a9-set1': true, 'push-a4-set1': true }), KNOWN, TODAY);
    assert.ok(withoutA9.ok);
    assert.deepEqual(withoutA9.contents.doneMap, { 'push-a4-set1': true });
    const removedA4 = { v: 1, slots: protocolPlan('pushA').slots.filter((s) => s.slot !== 'push-a4') };
    const r = readBackup(backupOf({ v: 1, days: { pushA: removedA4 } }, { 'push-a4-set1': true, 'push-a1-set1': true }), KNOWN, TODAY);
    assert.ok(r.ok);
    assert.deepEqual(r.contents.doneMap, { 'push-a1-set1': true });
  });

  test('a malformed routine section keeps the current routine; a malformed day is dropped and the rest imports', () => {
    for (const routine of [[], 'pushA', { v: 3, days: {} }, { v: 1, days: [] }]) {
      const r = readBackup(backupOf(routine, {}), KNOWN, TODAY);
      assert.ok(r.ok);
      assert.equal(r.contents.routine, null, JSON.stringify(routine));
    }
    const pullB = { v: 1, slots: protocolPlan('pullB').slots.slice(1) };
    const r = readBackup(backupOf({ v: 1, days: { pullB, pushA: { v: 1, slots: [{ slot: 'push-a1' }] }, legsB: { v: 9, slots: 'later' } } }, {}), KNOWN, TODAY);
    assert.ok(r.ok);
    assert.deepEqual(r.contents.routine, { v: 1, days: { pullB }, newer: { legsB: { v: 9, slots: 'later' } } });
    assert.match(r.summary, /your routine \(2 edited days\)/);
  });

  test('all 6 real backups import exactly as before, keeping the current routine', () => {
    const store = newStore();
    undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    const state = store.getState();
    const files = readdirSync(fixtures).filter((f) => f.endsWith('.json'));
    assert.equal(files.length, 6);
    for (const name of files) {
      const r = readBackup(readFileSync(join(fixtures, name), 'utf8'), { exercises: EXERCISE_IDS, slots: slotKeysOf(store.getRoutine()) }, TODAY);
      assert.ok(r.ok, name);
      assert.equal(r.contents.routine, null, name);
      assert.doesNotMatch(r.summary, /routine/, name);
      assert.equal(applyBackup(state, r.contents).routine, state.routine, name);
    }
  });

  test('a protocol lifter’s backup says so, and importing it puts the protocol back', () => {
    const file = buildBackup(newStore().getState(), NOW);
    assert.deepEqual(file.routine, { v: 1, days: {} });
    const r = readBackup(JSON.stringify(file), KNOWN, TODAY);
    assert.ok(r.ok);
    const store = newStore();
    undoOf(store.swapExercise('pushA', 'push-a4', 'push-b4'));
    store.importBackup(r.contents);
    const routine: Routine = store.getRoutine();
    assert.equal(routine, PROTOCOL);
  });
});

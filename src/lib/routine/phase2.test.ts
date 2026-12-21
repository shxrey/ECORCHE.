/**
 * Phase 2 of custom routines (npm run test:unit; docs/custom-routines.md,
 * "Phase 2"): open exercise IDs, the lifter's own exercises, the exercise
 * directory with the bigger library, and the picker and Form & science
 * across it. Sync of these is in src/lib/sync/sync.test.ts; the library's
 * own rules in src/content/catalog/catalog.test.ts.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { CATALOG_EXERCISES } from '@/content/catalog';
import { musclesOf } from '@/content/muscleUse';
import { exerciseByKey } from '@/content/program';
import { isExerciseId, isOpenId, isOwnId, isSlotKey, newOwnId } from '@/lib/exerciseIds';
import { buildBackup, readBackup } from '@/lib/training/backup';
import { mapUsesOf } from '@/lib/training/mapUses';
import { STORAGE_KEYS, TrainingStore, type KeyValueStorage } from '@/lib/training/store';
import { weekMusclesOf } from '@/lib/training/volume';
import { CATALOG_DIRECTORY } from './catalog';
import {
  checkDef, customExercise, defFromInput, mergeCustom, NO_CUSTOM, readCustom, savedCustom,
  type CustomExerciseDef, type CustomExercises,
} from './custom';
import { baseDirectory, onCatalog, PROTOCOL_DIRECTORY, registerCatalog, withCustom } from './directory';
import { protocolPlan } from './overrides';
import { pickerGroups, type PickerGroup } from './picker';
import { EXERCISE_IDS, PROTOCOL, routineDay, slotKeysOf } from './routine';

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
const NOW = new Date(2026, 11, 22, 18);
const TODAY = '2026-12-22';
const newStore = (storage = new MemoryStorage()) => new TrainingStore(storage, { now: () => NOW });

const OWN = 'u-7k2m9x4q';
const press: CustomExerciseDef = { v: 1, name: 'Plate-Loaded Chest Press', muscles: ['chest', 'triceps'], equipment: 'machine' };
const customOf = (items: Record<string, CustomExerciseDef>): CustomExercises => ({ v: 1, items });
const keys = (groups: PickerGroup[]) => groups.flatMap((g) => g.rows.map((r) => r.ex.key));
const group = (groups: PickerGroup[], title: string) => groups.find((g) => g.title === title)?.rows.map((r) => r.ex.key) ?? [];

describe('open exercise IDs', () => {
  test('the protocol’s keys, library slugs and own IDs are exercise IDs; only the protocol’s shape is a slot', () => {
    for (const id of EXERCISE_IDS) {
      assert.ok(isExerciseId(id) && isSlotKey(id) && !isOpenId(id), id);
    }
    for (const id of ['incline-barbell-press', 'push-up', 'chest-supported-t-bar-row', 'v2-press', 'push-a1-variant']) {
      assert.ok(isExerciseId(id) && isOpenId(id) && !isSlotKey(id), id);
    }
    for (const id of [OWN, 'u-00000000', 'u-zzzzzzzz']) assert.ok(isOwnId(id) && isOpenId(id), id);
    for (const id of ['', 'press', 'Incline-Press', 'incline_press', '-press', 'press-', 'a-press', 'u-short', 'u-ABCDEFGH', 'u-7k2m9x4q1', 'push-a1 ', 'x'.repeat(30) + '-' + 'y'.repeat(34)]) {
      assert.ok(!isExerciseId(id), JSON.stringify(id));
    }
    assert.ok(isExerciseId('x'.repeat(30) + '-' + 'y'.repeat(33)), 'exactly 64 characters');
  });

  test('a fresh own ID is "u-" and 8 letters or digits, with every character equally likely (bytes 252+ dropped)', () => {
    const bytes = [255, 252, 0, 35, 36, 251, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    assert.equal(newOwnId(() => Uint8Array.from(bytes)), 'u-a9a9bcde');
    for (let i = 0; i < 50; i++) assert.ok(isOwnId(newOwnId()));
    let calls = 0;
    const high = () => Uint8Array.from({ length: 16 }, () => (++calls > 16 ? 7 : 253));
    assert.equal(newOwnId(high), 'u-hhhhhhhh', 'asks for more bytes until it has 8 it can use');
  });
});

describe('the lifter’s own exercises', () => {
  test('a definition is read strictly; a newer version’s is told apart from a broken one', () => {
    assert.deepEqual(checkDef(press), { kind: 'def', def: press });
    assert.deepEqual(checkDef({ ...press, cues: 'Seat at 4', archived: true }), { kind: 'def', def: { ...press, cues: 'Seat at 4', archived: true } });
    assert.deepEqual(checkDef({ v: 2, anything: [] }), { kind: 'newer' });
    for (const bad of [
      null, [], 'press', { ...press, v: undefined }, { ...press, extra: 1 },
      { ...press, name: '' }, { ...press, name: ' Press' }, { ...press, name: 'a  b' }, { ...press, name: 'x'.repeat(61) },
      { ...press, muscles: [] }, { ...press, muscles: ['chest', 'chest'] }, { ...press, muscles: ['pecs'] },
      { ...press, muscles: ['chest', 'back', 'biceps', 'triceps', 'quads'] },
      { ...press, equipment: 'rings' }, { ...press, cues: '' }, { ...press, cues: '  ' }, { ...press, cues: 'x'.repeat(501) },
      { ...press, archived: false },
    ]) {
      assert.deepEqual(checkDef(bad), { kind: 'bad' }, JSON.stringify(bad));
    }
  });

  test('saved own exercises: malformed ones and keys that aren’t own IDs are dropped, a newer version’s kept exactly', () => {
    const newer = { v: 2, name: 'Later', layout: [1] };
    const read = readCustom({ v: 1, items: { [OWN]: press, 'u-11111111': newer, 'u-22222222': { v: 1 }, 'push-a1': press, 'incline-barbell-press': press } });
    assert.ok(read);
    assert.deepEqual(read.custom, { v: 1, items: { [OWN]: press }, newer: { 'u-11111111': newer } });
    assert.deepEqual(read.dropped.sort(), ['incline-barbell-press', 'push-a1', 'u-22222222']);
    assert.deepEqual(savedCustom(read.custom), { v: 1, items: { 'u-11111111': newer, [OWN]: press } });
    for (const raw of [null, [], { v: 2, items: {} }, { v: 1, items: [] }]) assert.equal(readCustom(raw), null);
  });

  test('importing adds; the file wins where both have one; nothing is taken away', () => {
    const mine = customOf({ [OWN]: press, 'u-11111111': { ...press, name: 'Mine' } });
    const file = customOf({ 'u-11111111': { ...press, name: 'From the file' }, 'u-22222222': { ...press, name: 'New' } });
    assert.deepEqual(Object.fromEntries(Object.entries(mergeCustom(mine, file).items).map(([id, d]) => [id, d.name])), {
      [OWN]: 'Plate-Loaded Chest Press', 'u-11111111': 'From the file', 'u-22222222': 'New',
    });
    assert.deepEqual(mergeCustom(NO_CUSTOM, { v: 1, items: {}, newer: { [OWN]: { v: 2 } } }).newer, { [OWN]: { v: 2 } });
    assert.deepEqual(mergeCustom({ v: 1, items: {}, newer: { [OWN]: { v: 2 } } }, customOf({ [OWN]: press })), customOf({ [OWN]: press }));
  });

  test('the form says what’s wrong in words, and tidies what it keeps', () => {
    const input = { name: '  Plate-Loaded   Chest Press ', muscles: ['chest', 'triceps'], equipment: 'machine', cues: '  Seat at 4 \n' };
    assert.deepEqual(defFromInput(input), { ok: true, def: { ...press, cues: 'Seat at 4' } });
    assert.deepEqual(defFromInput({ ...input, cues: ' ' }), { ok: true, def: press });
    assert.deepEqual(defFromInput(input, true), { ok: true, def: { ...press, cues: 'Seat at 4', archived: true } });
    const problem = (changes: object) => {
      const r = defFromInput({ ...input, ...changes });
      return r.ok ? '' : r.problem;
    };
    assert.equal(problem({ name: '   ' }), 'Give it a name.');
    assert.equal(problem({ name: 'x'.repeat(61) }), 'Keep the name to 60 characters.');
    assert.equal(problem({ muscles: [] }), 'Pick at least one muscle it trains.');
    assert.equal(problem({ muscles: ['chest', 'back', 'biceps', 'triceps', 'quads'] }), 'Pick at most 4 muscles.');
    assert.equal(problem({ cues: 'x'.repeat(501) }), 'Keep the cues to 500 characters.');
    assert.equal(problem({ equipment: 'rings' }), 'Pick the muscles and equipment from the lists.');
    assert.equal(problem({ muscles: ['pecs'] }), 'Pick the muscles and equipment from the lists.');
  });

  test('as a card: the lifter’s words are text, never markup, and Week counts it toward exactly the muscles picked', () => {
    const ex = customExercise(OWN, { ...press, name: 'Press <b>', cues: '<img src=x onerror=alert(1)>\nSeat "4" & go' });
    const html = JSON.stringify(ex.blocks);
    assert.doesNotMatch(html, /<img|<b>/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;<br>Seat &quot;4&quot; &amp; go/);
    assert.equal(ex.name, 'Press <b>', 'the name is drawn as text by React, so it stays as typed');
    assert.deepEqual(weekMusclesOf(ex), ['chest', 'triceps']);
    assert.deepEqual([ex.sets, ex.reps, ex.rir, ex.setDots.length], ['3', '8-12', '1-2', 3]);
    for (const m of ['chest', 'front delts', 'lateral delts', 'rear delts', 'back', 'biceps', 'triceps', 'upper traps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'abs / core'] as const) {
      assert.deepEqual(weekMusclesOf(customExercise(OWN, { ...press, muscles: [m] })), [m], m);
    }
  });
});

describe('the exercise directory', () => {
  test('own exercises go on top; an archived one is left out of the list but still found; the same object for the same two', () => {
    const custom = customOf({ [OWN]: press, 'u-11111111': { ...press, name: 'Old', archived: true } });
    const dir = withCustom(PROTOCOL_DIRECTORY, custom);
    assert.equal(withCustom(PROTOCOL_DIRECTORY, custom), dir);
    assert.equal(withCustom(PROTOCOL_DIRECTORY, NO_CUSTOM), PROTOCOL_DIRECTORY);
    assert.deepEqual(dir.list.slice(46).map((ex) => ex.key), [OWN]);
    assert.equal(dir.get('u-11111111')?.name, 'Old');
    assert.deepEqual(dir.facts(OWN), { lift: OWN, equipment: 'machine', structure: 'plain' });
    assert.equal(dir.facts('push-a1')?.lift, PROTOCOL_DIRECTORY.facts('push-a1')?.lift);
    assert.equal(dir.get('incline-barbell-press'), undefined, 'the protocol’s directory has no library');
  });

  test('the bigger library: the protocol’s 46 first and unchanged, then the library', () => {
    assert.equal(CATALOG_DIRECTORY.list.length, 46 + CATALOG_EXERCISES.length);
    assert.deepEqual(CATALOG_DIRECTORY.list.slice(0, 46).map((ex) => ex.key), [...EXERCISE_IDS]);
    for (const id of EXERCISE_IDS) assert.equal(CATALOG_DIRECTORY.get(id), exerciseByKey[id]);
    assert.equal(CATALOG_DIRECTORY.facts('hack-squat')?.pattern, 'squat');
  });

  test('a day holding a library exercise is a newer version’s until the library is there, then editable; nothing saved changes', () => {
    const plan = protocolPlan('pushA');
    plan.slots[0] = { ...plan.slots[0], exercise: 'incline-barbell-press' };
    const saved = JSON.stringify({ v: 1, days: { pushA: plan } });
    const storage = new MemoryStorage({ [STORAGE_KEYS.routine]: saved });
    assert.equal(baseDirectory(), PROTOCOL_DIRECTORY);
    const store = newStore(storage);
    assert.equal(routineDay(store.getRoutine(), 'pushA')?.readOnly, true);
    assert.deepEqual(store.swapExercise('pushA', 'push-a2', 'push-b4'), { ok: false, refused: 'read-only' });

    let told = 0;
    const off = onCatalog(() => told++);
    registerCatalog(CATALOG_DIRECTORY);
    registerCatalog(CATALOG_DIRECTORY);
    off();
    assert.equal(told, 1, 'once, not on every call');
    const day = routineDay(store.getRoutine(), 'pushA')!;
    assert.equal(day.readOnly, undefined);
    assert.equal(day.slots[0].ex.name, 'Incline Barbell Bench Press');
    store.flush();
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEYS.routine)!), JSON.parse(saved));
    assert.ok(store.swapExercise('pushA', 'push-a2', 'pec-deck-fly').ok);
  });

  test('the store makes, edits, archives and restores own exercises; the routine can hold one', () => {
    const storage = new MemoryStorage();
    const store = newStore(storage);
    const id = store.createExercise(press)!;
    assert.ok(isOwnId(id));
    assert.equal(store.createExercise(press, id), null, 'never two with one ID');
    assert.equal(store.createExercise(press, 'incline-barbell-press'), null);
    assert.ok(store.updateExercise(id, { ...press, name: 'Hammer Strength Press' }));
    assert.equal(store.updateExercise('u-99999999', press), false);
    assert.ok(store.swapExercise('pushA', 'push-a2', id).ok);
    assert.equal(routineDay(store.getRoutine(), 'pushA')!.slots[1].ex.name, 'Hammer Strength Press');
    assert.ok(store.archiveExercise(id, true));
    assert.equal(store.getState().custom.items[id].archived, true);
    assert.equal(routineDay(store.getRoutine(), 'pushA')!.slots[1].ex.key, id, 'a day holding it keeps it');
    assert.ok(!store.directory().list.some((ex) => ex.key === id));
    assert.ok(store.archiveExercise(id, false));
    assert.equal(store.getState().custom.items[id].archived, undefined);
    store.flush();
    assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEYS.custom)!), { v: 1, items: { [id]: { ...press, name: 'Hammer Strength Press' } } });
    const reopened = newStore(storage);
    assert.equal(routineDay(reopened.getRoutine(), 'pushA')!.slots[1].ex.name, 'Hammer Strength Press');
  });
});

describe('the picker across the bigger library', () => {
  test('swapping Push A’s incline dumbbell press: incline and flat presses from the library come in Best matches', () => {
    const groups = pickerGroups({ routine: PROTOCOL, dayId: 'pushA', replacing: 'push-a3', directory: CATALOG_DIRECTORY });
    const best = group(groups, 'Best matches');
    assert.deepEqual(best.slice(0, 2), ['push-b2', 'push-b3'], 'the same lift first, then the most tags in common, the protocol’s first among equals');
    for (const id of ['incline-barbell-press', 'low-incline-dumbbell-press', 'machine-chest-press', 'smith-incline-press']) assert.ok(best.includes(id), id);
    assert.ok(!best.includes('pec-deck-fly') && group(groups, 'Same muscle').includes('pec-deck-fly'));
    assert.ok(group(groups, 'Quads').includes('hack-squat'));
    assert.equal(new Set(keys(groups)).size, keys(groups).length, 'each exercise once');
    assert.equal(keys(groups).length, CATALOG_DIRECTORY.list.length - 1);
    assert.equal(group(groups, 'Other').length, 0, 'every library exercise has a main muscle Week counts');
  });

  test('search reaches the library by name, muscle, pattern and equipment', () => {
    const find = (query: string) => keys(pickerGroups({ routine: PROTOCOL, dayId: 'legsA', query, directory: CATALOG_DIRECTORY }));
    assert.deepEqual(find('hack'), ['hack-squat']);
    assert.deepEqual(find('pec deck'), ['pec-deck-fly', 'reverse-pec-deck']);
    assert.ok(find('bulgarian').includes('bulgarian-split-squat'));
    assert.ok(find('smith').length >= 6 && find('smith').every((id) => /smith/.test(id)));
    assert.ok(find('trap bar').includes('trap-bar-deadlift') && find('trap bar').includes('trap-bar-shrug'));
    assert.ok(find('hip thrust').includes('barbell-hip-thrust'));
    assert.ok(find('rear delt').includes('face-pull'));
    assert.ok(find('nordic').includes('nordic-curl') && find('nordic').includes('reverse-nordic'));
  });

  test('own exercises show under their main muscle and by name; archived ones don’t', () => {
    const dir = withCustom(CATALOG_DIRECTORY, customOf({ [OWN]: press, 'u-11111111': { ...press, name: 'Gone', archived: true } }));
    const groups = pickerGroups({ routine: PROTOCOL, dayId: 'pullA', directory: dir });
    assert.equal(group(groups, 'Chest').at(-1), OWN);
    assert.ok(!keys(groups).includes('u-11111111'));
    assert.deepEqual(keys(pickerGroups({ routine: PROTOCOL, dayId: 'pullA', query: 'chest press plate', directory: dir })), [OWN]);
    assert.deepEqual(keys(pickerGroups({ routine: PROTOCOL, dayId: 'pullA', query: 'gone', directory: dir })), []);
  });
});

describe('Form & science without a demo', () => {
  test('a library exercise lights its activation rows; an own exercise its muscles, the main one brightest', () => {
    const hack = CATALOG_DIRECTORY.get('hack-squat')!;
    assert.deepEqual(mapUsesOf(hack), musclesOf(hack));
    const uses = mapUsesOf(customExercise(OWN, press));
    assert.ok(uses.length >= 2);
    const chest = uses.filter((u) => u.tone === 'chest');
    const tri = uses.filter((u) => u.tone === 'tri');
    assert.ok(chest.length && chest.every((u) => u.act === 0.85));
    assert.ok(tri.length && tri.every((u) => u.act === 0.55));
    assert.equal(new Set(uses.map((u) => u.m)).size, uses.length);
  });
});

describe('backups with Phase 2 data', () => {
  const KNOWN = { exercises: EXERCISE_IDS, slots: slotKeysOf(PROTOCOL), directory: CATALOG_DIRECTORY };

  test('own exercises go out and come back; logs under library slugs and own IDs are kept, even unknown ones', () => {
    const store = newStore();
    const id = store.createExercise(press)!;
    store.logSet(id, 1, { w: '60', r: '10', rir: '1' });
    store.logSet('push-a1', 1, { w: '40', r: '12', rir: '' });
    const file = buildBackup(store.getState(), NOW);
    assert.deepEqual(file.customExercises, { v: 1, items: { [id]: press } });

    const raw = JSON.parse(JSON.stringify(file));
    raw.logMap['some-future-library-lift'] = { [TODAY]: { 1: { w: 50, r: 8 } } };
    raw.logMap['push-a9'] = { [TODAY]: { 1: { w: 50, r: 8 } } };
    raw.logMap['Not An ID'] = { [TODAY]: { 1: { w: 50, r: 8 } } };
    raw.customExercises.items['u-bad'] = press;
    raw.customExercises.items['u-11111111'] = { v: 1, name: '' };
    const read = readBackup(JSON.stringify(raw), KNOWN, TODAY);
    assert.ok(read.ok);
    assert.deepEqual(Object.keys(read.contents.logMap ?? {}).sort(), ['push-a1', 'some-future-library-lift', id].sort());
    assert.deepEqual(read.contents.custom, { v: 1, items: { [id]: press } });
    assert.match(read.summary, /1 exercise you made/);

    const fresh = newStore();
    fresh.importBackup(read.contents);
    assert.deepEqual(fresh.getState().custom.items[id], press);
    assert.equal(Number(fresh.getState().logMap[id]?.[TODAY]?.[1]?.w), 60);
  });

  test('a file’s routine may hold its own exercises and library ones; one naming an exercise nobody knows is a newer version’s', () => {
    const plan = protocolPlan('pushA');
    plan.slots[0] = { ...plan.slots[0], exercise: OWN };
    plan.slots[1] = { ...plan.slots[1], exercise: 'incline-barbell-press' };
    const unknown = protocolPlan('pullA');
    unknown.slots[0] = { ...unknown.slots[0], exercise: 'u-99999999' };
    const text = JSON.stringify({
      app: 'hypertrophy-blueprint', schemaVersion: 3, doneMap: {},
      routine: { v: 1, days: { pushA: plan, pullA: unknown } },
      customExercises: { v: 1, items: { [OWN]: press } },
    });
    const read = readBackup(text, KNOWN, TODAY);
    assert.ok(read.ok);
    assert.deepEqual(Object.keys(read.contents.routine!.days), ['pushA']);
    assert.deepEqual(Object.keys(read.contents.routine!.newer ?? {}), ['pullA'], 'kept exactly, drawn read-only ("Update the app to edit this day")');
    const withoutLibrary = readBackup(text, { ...KNOWN, directory: PROTOCOL_DIRECTORY }, TODAY);
    assert.ok(withoutLibrary.ok);
    assert.deepEqual(Object.keys(withoutLibrary.contents.routine!.newer ?? {}).sort(), ['pullA', 'pushA'], 'an older version keeps both, never drops them');
  });
});

/**
 * The exercise picker's order (npm run test:unit). docs/custom-routines.md,
 * "The exercise picker", PR 2.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LIBRARY } from '@/content/library';
import { exerciseByKey } from '@/content/program';
import type { DayId } from '@/content/types';
import { weekMusclesOf } from '@/lib/training/volume';
import { pickerGroups, type PickerGroup } from './picker';
import { PROTOCOL, type Routine } from './routine';

/** "Best matches: push-b2 push-b3 …", with ° after an exercise already in the day (greyed out). */
const show = (groups: PickerGroup[]) => groups.map((group) => `${group.title}: ${group.rows.map((row) => row.ex.key + (row.inDay ? '°' : '')).join(' ')}`);
const keys = (groups: PickerGroup[]) => groups.flatMap((group) => group.rows.map((row) => row.ex.key));

describe('the exercise picker', () => {
  test('swapping Push A’s incline dumbbell press: chest presses first, then flyes, then the rest under Week’s muscles', () => {
    const groups = pickerGroups({ routine: PROTOCOL, dayId: 'pushA', replacing: 'push-a3' });
    assert.deepEqual(show(groups), [
      'Best matches: push-b2 push-b3 push-b1 push-a1° push-a2°',
      'Same muscle: push-b4 push-a4°',
      'Front Delts: legs-a1 legs-b1',
      'Lateral Delts: push-b5 push-a5°',
      'Rear Delts: pull-a5 pull-b5',
      'Back: pull-a1 pull-a2 pull-a3 pull-a4 pull-b1 pull-b2 pull-b3 pull-b4',
      'Biceps: pull-a7 pull-a8 pull-b7 pull-b8',
      'Triceps: push-b6 push-b7 push-a6° push-a7°',
      'Upper Traps: pull-a6 pull-b6',
      'Forearms: legs-a7 legs-b7',
      'Quads: legs-a2 legs-a3 legs-a5 legs-b2 legs-b3 legs-b5',
      'Hamstrings: legs-a4 legs-b4',
      'Calves: legs-a6 legs-b6',
      'Abs / Core: push-b8 push-a8°',
    ]);
    // "Also on Push B"
    assert.deepEqual(
      groups[0].rows.map((row) => row.alsoOn),
      [['pushB'], ['pushB'], ['pushB'], [], []],
    );
  });

  test('the same lift comes first: swapping Push B’s incline dumbbell press puts Push A’s ahead of the cable incline press', () => {
    const [best] = pickerGroups({ routine: PROTOCOL, dayId: 'pushB', replacing: 'push-b2' });
    assert.deepEqual(show([best]), ['Best matches: push-a3 push-a1 push-a2 push-b3° push-b1°']);
  });

  test('then the most muscle tags in common: swapping Pull A’s sagittal row', () => {
    const groups = pickerGroups({ routine: PROTOCOL, dayId: 'pullA', replacing: 'pull-a4' });
    assert.deepEqual(show(groups).slice(0, 2), ['Best matches: pull-b3 pull-b2 pull-a2° pull-a3°', 'Same muscle: pull-b1 pull-b4 pull-a1°']);
  });

  test('adding: everything under Week’s muscles, in the program’s order, the day’s own last', () => {
    const groups = pickerGroups({ routine: PROTOCOL, dayId: 'pullA' });
    assert.deepEqual(show(groups), [
      'Chest: push-a1 push-a2 push-a3 push-a4 push-b1 push-b2 push-b3 push-b4',
      'Front Delts: legs-a1 legs-b1',
      'Lateral Delts: push-a5 push-b5',
      'Rear Delts: pull-b5 pull-a5°',
      'Back: pull-b1 pull-b2 pull-b3 pull-b4 pull-a1° pull-a2° pull-a3° pull-a4°',
      'Biceps: pull-b7 pull-b8 pull-a7° pull-a8°',
      'Triceps: push-a6 push-a7 push-b6 push-b7',
      'Upper Traps: pull-b6 pull-a6°',
      'Forearms: legs-a7 legs-b7',
      'Quads: legs-a2 legs-a3 legs-a5 legs-b2 legs-b3 legs-b5',
      'Hamstrings: legs-a4 legs-b4',
      'Calves: legs-a6 legs-b6',
      'Abs / Core: push-a8 push-b8',
    ]);
    // An exercise the picker doesn't know is treated as adding.
    assert.deepEqual(pickerGroups({ routine: PROTOCOL, dayId: 'pullA', replacing: 'pull-a99' }), groups);
  });

  test('follows the lifter’s routine, not the protocol', () => {
    // Push A's fly slot holds Push B's crossovers.
    const swapped: Routine = {
      days: PROTOCOL.days.map((day) =>
        day.id !== 'pushA' ? day : { ...day, slots: day.slots.map((slot) => (slot.key === 'push-a4' ? { key: slot.key, ex: exerciseByKey['push-b4'] } : slot)) },
      ),
    };
    const adding = pickerGroups({ routine: swapped, dayId: 'pushA' });
    assert.equal(show(adding)[0], 'Chest: push-a4 push-b1 push-b2 push-b3 push-a1° push-a2° push-a3° push-b4°');
    const row = (key: string) => adding.flatMap((group) => group.rows).find((r) => r.ex.key === key);
    assert.deepEqual(row('push-b4')?.alsoOn, ['pushB']);
    assert.deepEqual(row('push-a4')?.alsoOn, []);

    const [best] = pickerGroups({ routine: swapped, dayId: 'pushA', replacing: 'push-b4' });
    assert.deepEqual(best, { title: 'Best matches', rows: [{ ex: exerciseByKey['push-a4'], inDay: false, alsoOn: [] }] });
  });

  test('search: each word starts a word of the name, muscles, pattern, equipment or lift', () => {
    const search = (query: string, dayId: DayId = 'legsA', replacing?: string) => show(pickerGroups({ routine: PROTOCOL, dayId, replacing, query }));
    assert.deepEqual(search('rdl'), ['Hamstrings: legs-b4 legs-a4°']);
    assert.deepEqual(search('Rear  DELT'), ['Rear Delts: pull-a5 pull-b5']);
    assert.deepEqual(search('rear'), ['Rear Delts: pull-a5 pull-b5'], 'not the forearms');
    assert.deepEqual(search('face-away'), ['Biceps: pull-a7 pull-b7']);
    assert.deepEqual(search('squat'), ['Quads: legs-b2 legs-b3 legs-a2° legs-a3°'], 'the leg press is a squat pattern');
    assert.deepEqual(search('dumbbell'), ['Chest: push-a3 push-b2', 'Front Delts: legs-b1', 'Biceps: pull-b8', 'Upper Traps: pull-a6', 'Hamstrings: legs-b4']);
    assert.deepEqual(search('zzz'), []);
    assert.deepEqual(search('  '), show(pickerGroups({ routine: PROTOCOL, dayId: 'legsA' })));
    // Swapping, the groups stay.
    assert.deepEqual(search('cable', 'pushA', 'push-a3').slice(0, 2), ['Best matches: push-b3 push-a1°', 'Same muscle: push-b4 push-a4°']);
  });

  test('for every slot in the protocol: every other exercise once, each group keeping to its rule, the twin first', () => {
    const all = Object.keys(LIBRARY).sort();
    const dayOf = new Map(PROTOCOL.days.flatMap((day) => day.slots.map((slot) => [slot.ex.key, day.id] as const)));
    for (const day of PROTOCOL.days)
      for (const { ex: old } of day.slots) {
        const groups = pickerGroups({ routine: PROTOCOL, dayId: day.id, replacing: old.key });
        assert.deepEqual(
          keys(groups).sort(),
          all.filter((key) => key !== old.key),
          old.key,
        );
        const main = weekMusclesOf(old)[0];
        for (const group of groups) {
          const firstGreyed = group.rows.findIndex((row) => row.inDay);
          if (firstGreyed >= 0) assert.ok(group.rows.slice(firstGreyed).every((row) => row.inDay), `${old.key} ${group.title}: free first`);
          for (const row of group.rows) {
            const id = row.ex.key;
            assert.equal(row.inDay, dayOf.get(id) === day.id, `${old.key} ${id}`);
            assert.deepEqual(row.alsoOn, row.inDay ? [] : [dayOf.get(id)], `${old.key} ${id}`);
            if (group.title === 'Best matches') {
              assert.equal(weekMusclesOf(row.ex)[0], main);
              assert.equal(LIBRARY[id].pattern, LIBRARY[old.key].pattern);
            } else if (group.title === 'Same muscle') {
              assert.equal(weekMusclesOf(row.ex)[0], main);
              assert.notEqual(LIBRARY[id].pattern, LIBRARY[old.key].pattern);
            } else assert.equal(weekMusclesOf(row.ex)[0], group.title.toLowerCase(), `${old.key} ${id}`);
          }
        }
        const twin = all.find((key) => key !== old.key && LIBRARY[key].lift === LIBRARY[old.key].lift);
        if (twin) assert.equal(groups[0].rows[0].ex.key, twin, old.key);
      }
  });
});

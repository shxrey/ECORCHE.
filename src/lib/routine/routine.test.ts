/**
 * The routine seam (npm run test:unit): the protocol resolves to exactly
 * src/content/program.ts, and every rule and page that reads the week keeps
 * slots (ticks) and exercises (logs) apart. docs/custom-routines.md, PR 1.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TrainingWorkout } from '@/components/training/TrainingWorkout';
import { days, exerciseByKey, exercises } from '@/content/program';
import { readBackup } from '@/lib/training/backup';
import { parseExerciseHash } from '@/lib/training/jump';
import { describeSet, nextSession, nextSet } from '@/lib/training/next';
import { dayProgress, daySetKeys, setKey, weekProgress } from '@/lib/training/progress';
import { TrainingStore, type KeyValueStorage } from '@/lib/training/store';
import type { LogMap } from '@/lib/training/types';
import { completedSetsFor, exerciseSetsFor, lastTrainedDate, MUSCLE_RULES, plannedSetsFor } from '@/lib/training/volume';
import { EXERCISE_IDS, findSlot, PROTOCOL, routineDay, slotKeysOf, weekSets, type Routine } from './routine';
import { RoutineContext } from './useRoutine';

describe('the protocol, resolved', () => {
  test('has program.ts’s six days, in order, with their words', () => {
    assert.deepEqual(
      PROTOCOL.days.map((d) => d.id),
      days.map((d) => d.id),
    );
    for (const [i, day] of PROTOCOL.days.entries()) {
      const { exerciseKeys, ...words } = days[i];
      const { slots, ...resolved } = day;
      assert.deepEqual(resolved, words, day.id);
      assert.deepEqual(
        slots.map((s) => s.key),
        exerciseKeys,
        `${day.id}: its slots are its exercises, in order`,
      );
    }
  });

  test('puts each exercise in its own slot, unchanged: name, muscles, prescription, set dots', () => {
    for (const day of PROTOCOL.days) {
      for (const slot of day.slots) assert.equal(slot.ex, exerciseByKey[slot.key], slot.key);
    }
  });

  test('plans 21, 21, 24, 24, 21 and 21 sets: 132 a week', () => {
    assert.deepEqual(
      PROTOCOL.days.map((d) => d.totalSets),
      [21, 21, 24, 24, 21, 21],
    );
    assert.equal(weekSets(PROTOCOL), 132);
    assert.equal(weekProgress({}, PROTOCOL).total, 132);
    const keys = PROTOCOL.days.flatMap(daySetKeys);
    assert.equal(new Set(keys).size, 132, 'every set dot has its own key');
  });

  test("gives Week the protocol's planned sets for every muscle", () => {
    const planned = Object.fromEntries(Object.keys(MUSCLE_RULES).map((m) => [m, plannedSetsFor(m, PROTOCOL)]));
    assert.deepEqual(planned, {
      chest: 18,
      'front delts': 19,
      'lateral delts': 6,
      'rear delts': 6,
      back: 24,
      biceps: 19,
      triceps: 12,
      'upper traps': 6,
      forearms: 9,
      quads: 14,
      hamstrings: 8,
      glutes: 16,
      calves: 8,
      'abs / core': 6,
    });
  });

  test('knows the 46 exercises and slots, and nothing else', () => {
    assert.equal(EXERCISE_IDS.size, 46);
    assert.deepEqual([...EXERCISE_IDS], exercises.map((e) => e.key));
    assert.deepEqual([...slotKeysOf(PROTOCOL)], [...EXERCISE_IDS]);
    assert.equal(findSlot(PROTOCOL, 'pull-b3')?.day.id, 'pullB');
    assert.equal(findSlot(PROTOCOL, 'constructor'), undefined);
    assert.equal(findSlot(PROTOCOL, 'pushA'), undefined);
    assert.equal(routineDay(PROTOCOL, 'legsB')?.slots.length, 7);
    assert.equal(routineDay(PROTOCOL, 'armsA'), undefined);
  });
});

/**
 * A lifter's routine, built by hand: Push A's Slight-Incline Cable Bench
 * Flyes (slot push-a4) swapped for Adjustable Cable Crossovers (exercise
 * push-b4, Push B's fly), keeping the slot's 2 × 10–12. Nothing builds one
 * yet; the rules and pages must already keep the slot and the exercise apart.
 */
const swapped: Routine = {
  days: PROTOCOL.days.map((day) =>
    day.id !== 'pushA'
      ? day
      : {
          ...day,
          slots: day.slots.map((slot) =>
            slot.key !== 'push-a4'
              ? slot
              : { key: slot.key, ex: { ...exerciseByKey['push-b4'], number: slot.ex.number, sets: slot.ex.sets, reps: slot.ex.reps, rir: slot.ex.rir, setDots: slot.ex.setDots } },
          ),
        },
  ),
};
const pushA = routineDay(swapped, 'pushA')!;

class MemoryStorage implements KeyValueStorage {
  readonly data = new Map<string, string>([['hb_schemaVersion_v1', '3']]);
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

describe('a slot holding another exercise', () => {
  test("is ticked under the slot's key, and counts toward its day", () => {
    const store = new TrainingStore(new MemoryStorage(), { now: () => new Date(2026, 11, 12, 18) });
    store.toggleSet(pushA, 'push-a4', 1);
    const { doneMap, timers } = store.getState();
    assert.deepEqual(doneMap, { 'push-a4-set1': true });
    assert.ok(timers.pushA, "the day's workout timer starts");
    assert.equal(dayProgress(doneMap, pushA).done, 1);
    assert.equal(dayProgress(doneMap, routineDay(swapped, 'pushB')).done, 0, "Push B's crossovers aren't ticked");
    const undo = store.resetDay(pushA);
    assert.deepEqual(store.getState().doneMap, {});
    undo();
    assert.deepEqual(store.getState().doneMap, { 'push-a4-set1': true });
  });

  test('comes next on Train, by its new name', () => {
    const before = pushA.slots.slice(0, 3);
    const done = Object.fromEntries(before.flatMap((slot) => slot.ex.setDots.map((dot) => [setKey(slot.key, dot.idx), true])));
    const next = nextSet(pushA, done, { slot: 'push-a3', idx: before[2].ex.setDots.at(-1)!.idx });
    assert.deepEqual(next, { slot: 'push-a4', idx: '1' });
    assert.equal(describeSet(next!, pushA), 'Adjustable Cable Crossovers, set 1');
    assert.equal(nextSession(done, { pushA: Date.now() }, swapped), 'pushA');
  });

  test("shows on Week under its day, linking to the slot; its sets and the muscle's stay the slot's", () => {
    const chest = exerciseSetsFor('Chest', { 'push-a4-set2': true }, swapped);
    const lifts = chest.map((l) => `${l.dayLabel} ${l.slot} ${l.ex.key} ${l.done}/${l.total}`);
    assert.ok(lifts.includes('Push A push-a4 push-b4 1/2'), lifts.join('\n'));
    assert.ok(lifts.includes('Push B push-b4 push-b4 0/3'), lifts.join('\n'));
    assert.equal(plannedSetsFor('Chest', swapped), 18);
    assert.equal(completedSetsFor('Chest', { 'push-a4-set2': true }, swapped), 1);
    assert.deepEqual(parseExerciseHash('#push-a4', swapped), { key: 'push-a4', group: 'push', day: 'A' });
  });

  test('reads its history from the exercise, wherever it was done', () => {
    const log: LogMap = {
      'push-a4': { '2026-12-10': { 1: { w: '20' } } }, // the flyes, swapped out
      'push-b4': { '2026-12-08': { 1: { w: '15' } } }, // the crossovers, on Push B
    };
    assert.equal(lastTrainedDate('Chest', log, PROTOCOL), '2026-12-10');
    assert.equal(lastTrainedDate('Chest', log, swapped), '2026-12-08', 'the flyes are out of the routine');
  });

  test('keeps the history of an exercise swapped out when a backup is imported, and only ticks for real slots', () => {
    const file = JSON.stringify({
      app: 'hypertrophy-blueprint',
      schemaVersion: 3,
      doneMap: { 'push-a4-set1': true, 'push-a9-set1': true },
      logMap: { 'push-a4': { '2026-12-10': { 1: { w: '20' } } } },
    });
    const read = readBackup(file, { exercises: EXERCISE_IDS, slots: slotKeysOf(swapped) }, '2026-12-12');
    if (!read.ok) throw new Error(`not read: ${read.reason}`);
    assert.deepEqual(read.contents.doneMap, { 'push-a4-set1': true });
    assert.deepEqual(Object.keys(read.contents.logMap ?? {}), ['push-a4']);
  });

  test('is drawn by Train’s cards from the routine the page is given, and the protocol without one', () => {
    const card = (html: string, slot: string) => html.match(new RegExp(`data-exercise="${slot}"[\\s\\S]*?</h3>`))?.[0] ?? '';
    const given = renderToStaticMarkup(createElement(RoutineContext.Provider, { value: swapped }, createElement(TrainingWorkout)));
    assert.match(card(given, 'push-a4'), /Adjustable Cable Crossovers/);
    assert.doesNotMatch(given, /Slight-Incline Cable Bench Flyes/);
    const plain = renderToStaticMarkup(createElement(TrainingWorkout));
    assert.match(card(plain, 'push-a4'), /Slight-Incline Cable Bench Flyes/);
  });
});

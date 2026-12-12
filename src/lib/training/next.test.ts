/** What comes next on Train (npm run test:unit). Browser behaviour: e2e/flow.spec.ts. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { PROTOCOL, routineDay } from '@/lib/routine/routine';
import { describeSet, nextSession, nextSet, WEEK_ORDER } from './next';
import { daySetKeys } from './progress';
import type { DoneMap } from './types';

const day = (id: string) => routineDay(PROTOCOL, id)!;

/** Ticks the first `count` sets of a day (all of them by default). */
function ticked(dayId: string, count = Infinity, into: DoneMap = {}): DoneMap {
  for (const key of daySetKeys(day(dayId)).slice(0, count)) into[key] = true;
  return into;
}

const legsA = day('legsA');
const HOUR = 3600_000;
const NOW = Date.UTC(2026, 10, 30, 18);

describe('the session Train opens on', () => {
  test('a new week starts with Legs A, and each finished session leads to the next one in weekly order', () => {
    assert.equal(nextSession({}, {}, PROTOCOL), 'legsA');
    const done: DoneMap = {};
    for (let i = 0; i < WEEK_ORDER.length - 1; i++) {
      ticked(WEEK_ORDER[i], Infinity, done);
      assert.equal(nextSession(done, {}, PROTOCOL), WEEK_ORDER[i + 1]);
    }
  });

  test('a session under way (a set ticked, its timer running) comes first', () => {
    const done = ticked('legsA', 5);
    assert.equal(nextSession(done, { legsA: NOW - HOUR }, PROTOCOL), 'legsA');
    // Push A is under way and Legs A was left unfinished earlier (its timer ran out): Push A.
    ticked('pushA', 3, done);
    assert.equal(nextSession(done, { pushA: NOW }, PROTOCOL), 'pushA');
  });

  test('with two under way, the one started last', () => {
    const done = ticked('pullA', 2, ticked('legsB', 2));
    assert.equal(nextSession(done, { pullA: NOW - 2 * HOUR, legsB: NOW - HOUR }, PROTOCOL), 'legsB');
    assert.equal(nextSession(done, { pullA: NOW, legsB: NOW - HOUR }, PROTOCOL), 'pullA');
  });

  test('a finished session or a timer with nothing ticked (a set ticked, then unticked) is not under way', () => {
    assert.equal(nextSession(ticked('legsA'), { legsA: NOW }, PROTOCOL), 'pushA');
    assert.equal(nextSession(ticked('legsA'), { pullB: NOW }, PROTOCOL), 'pushA');
  });

  test('a session left unfinished (its timer ran out) does not hold the week back', () => {
    // Legs A: 18 of 21 sets, yesterday.
    assert.equal(nextSession(ticked('legsA', 18), {}, PROTOCOL), 'pushA');
  });

  test('after the furthest session started this week, even if one before it was skipped', () => {
    const done = ticked('pushB', Infinity, ticked('pullA', Infinity, ticked('pushA', Infinity, ticked('legsA'))));
    assert.equal(nextSession(done, {}, PROTOCOL), 'pullB'); // Legs B was skipped
  });

  test('once the last session is done, back to one that was skipped', () => {
    const done: DoneMap = {};
    for (const id of WEEK_ORDER) if (id !== 'legsB') ticked(id, Infinity, done);
    assert.equal(nextSession(done, {}, PROTOCOL), 'legsB');
  });

  test('a finished week opens on Legs A, where the next one begins', () => {
    const done: DoneMap = {};
    for (const id of WEEK_ORDER) ticked(id, Infinity, done);
    assert.equal(nextSession(done, {}, PROTOCOL), 'legsA');
  });
});

describe('the set after the one just ticked', () => {
  test("with nothing ticked, the day's first set", () => {
    assert.deepEqual(nextSet(legsA, {}), { slot: 'legs-a1', idx: '1' });
  });

  test("the same exercise's next set, then an earlier one that was skipped", () => {
    assert.deepEqual(nextSet(legsA, { 'legs-a1-set1': true }, { slot: 'legs-a1', idx: '1' }), { slot: 'legs-a1', idx: '2' });
    const skippedTwo = { 'legs-a1-set1': true, 'legs-a1-set3': true };
    assert.deepEqual(nextSet(legsA, skippedTwo, { slot: 'legs-a1', idx: '3' }), { slot: 'legs-a1', idx: '2' });
  });

  test('a finished exercise leads to the next one with a set to do', () => {
    const done = { 'legs-a1-set1': true, 'legs-a1-set2': true, 'legs-a1-set3': true, 'legs-a2-set1': true };
    assert.deepEqual(nextSet(legsA, done, { slot: 'legs-a1', idx: '3' }), { slot: 'legs-a2', idx: '2' });
  });

  test('after the last exercise, back to one skipped earlier', () => {
    const done = ticked('legsA');
    delete done['legs-a3-set1'];
    assert.deepEqual(nextSet(legsA, done, { slot: 'legs-a7', idx: '3' }), { slot: 'legs-a3', idx: '1' });
  });

  test('null once every set of the day is ticked', () => {
    assert.equal(nextSet(legsA, ticked('legsA'), { slot: 'legs-a7', idx: '3' }), null);
    assert.equal(nextSet(legsA, ticked('legsA')), null);
  });

  test('a set from another day counts as no set', () => {
    assert.deepEqual(nextSet(legsA, {}, { slot: 'push-a1', idx: '2' }), { slot: 'legs-a1', idx: '1' });
  });

  test('is said with the plain exercise name; the one-arm row says which arm', () => {
    assert.equal(describeSet({ slot: 'legs-a2', idx: '2' }, legsA), 'Barbell Back Squats, set 2');
    assert.equal(describeSet({ slot: 'pull-a4', idx: '1' }, day('pullA')), 'Unilateral Plate-Loaded Sagittal Row, left arm');
    assert.equal(describeSet({ slot: 'pull-a4', idx: '2' }, day('pullA')), 'Unilateral Plate-Loaded Sagittal Row, right arm');
    assert.equal(describeSet({ slot: 'legs-a2', idx: '9' }, legsA), '');
    assert.equal(describeSet({ slot: 'pull-a4', idx: '1' }, legsA), '', "another day's slot");
  });
});

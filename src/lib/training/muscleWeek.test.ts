import assert from 'node:assert/strict';
import { test } from 'node:test';
import { days } from '@/content/program';
import { volumeCards } from '@/content/volume';
import { PROTOCOL } from '@/lib/routine/routine';
import { parseExerciseHash, takeOpenRequest, requestOpenExercise } from './jump';
import { setKey } from './progress';
import { completedSetsFor, exerciseSetsFor, muscleGlow, plannedSetsFor } from './volume';

/** Week's muscle detail and glow (U7 in the redesign review), and the links from it to Train. */

test('a muscle glows by the share of its sets done, and surges in the growth zone', () => {
  assert.deepEqual(muscleGlow(0, 18), { share: 0, surge: 0 });
  assert.equal(muscleGlow(9, 18).share, 0.5);
  assert.equal(muscleGlow(9, 18).surge, 0, 'below 10 sets: no surge');
  assert.equal(muscleGlow(10, 24).surge, 0.35, 'the growth zone starts it');
  assert.equal(muscleGlow(20, 24).surge, 1);
  assert.equal(muscleGlow(30, 24).share, 1, 'never past full');
  assert.equal(muscleGlow(3, 0).share, 0, 'no plan, no glow');
});

test("a muscle's exercises add up to its sets, in the week's order", () => {
  const done: Record<string, boolean> = {};
  for (const day of days.slice(0, 2)) for (const key of day.exerciseKeys) done[setKey(key, 1)] = true;
  for (const card of volumeCards) {
    const lifts = exerciseSetsFor(card.muscle, done, PROTOCOL);
    assert.ok(lifts.length > 0, `${card.muscle} has no exercises`);
    assert.equal(lifts.reduce((n, l) => n + l.total, 0), plannedSetsFor(card.muscle, PROTOCOL), `${card.muscle}: planned`);
    assert.equal(lifts.reduce((n, l) => n + l.done, 0), completedSetsFor(card.muscle, done, PROTOCOL), `${card.muscle}: done`);
    const order = lifts.map((l) => days.findIndex((d) => d.id === l.dayId));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), `${card.muscle}: out of order`);
  }
  const chest = exerciseSetsFor('Chest', {}, PROTOCOL);
  assert.match(chest[0].dayLabel, /^Push [AB]$/);
});

test('an exercise in the address names its day', () => {
  assert.deepEqual(parseExerciseHash('#push-a3', PROTOCOL), { key: 'push-a3', group: 'push', day: 'A' });
  assert.deepEqual(parseExerciseHash('#LEGS-B2', PROTOCOL), { key: 'legs-b2', group: 'legs', day: 'B' });
  assert.equal(parseExerciseHash('#pushA', PROTOCOL), null);
  assert.equal(parseExerciseHash('#constructor', PROTOCOL), null);
  assert.equal(parseExerciseHash('', PROTOCOL), null);
});

test("a request to open an exercise waits for its own day's cards", () => {
  requestOpenExercise('pull-b2');
  assert.equal(takeOpenRequest(['push-a1', 'push-a2']), null, "another day's cards leave it");
  assert.equal(takeOpenRequest(['pull-b1', 'pull-b2']), 'pull-b2');
  assert.equal(takeOpenRequest(['pull-b1', 'pull-b2']), null, 'taken once');
});

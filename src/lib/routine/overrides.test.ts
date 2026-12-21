/**
 * The saved routine and its edits (npm run test:unit): reading it strictly,
 * resolving it into what the pages draw, and the editing rules.
 * docs/custom-routines.md, PR 3.
 */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { LIBRARY } from '@/content/library';
import { exerciseByKey, exercises } from '@/content/program';
import type { DayId } from '@/content/types';
import { addExercise, moveSlot, removeSlot, setPrescription, swapExercise, type EditResult } from './edit';
import {
  checkDay,
  isReps,
  isRir,
  NO_EDITS,
  protocolPlan,
  readRoutine,
  resolveRoutine,
  savedRoutine,
  type DayPlan,
} from './overrides';
import { PROTOCOL, routineDay, weekSets } from './routine';

const DAYS = PROTOCOL.days.map((day) => day.id);
const plan = (result: EditResult): DayPlan => {
  if (!result.ok) throw new Error(`refused: ${result.refused}`);
  return result.plan;
};
const order = (p: DayPlan) => p.slots.map((s) => `${s.slot}:${s.exercise}`).join(' ');
const hasIntensity = (ex: { blocks: { items: { kind: string }[] }[] }) => ex.blocks.some((b) => b.items.some((i) => i.kind === 'intensity'));

describe('the protocol as plans', () => {
  test('every protocol day reads back as a valid plan, and resolves to exactly the protocol', () => {
    const days: Partial<Record<DayId, DayPlan>> = {};
    for (const id of DAYS) {
      const p = protocolPlan(id);
      assert.deepEqual(checkDay(id, JSON.parse(JSON.stringify(p))), { kind: 'plan', plan: p }, id);
      days[id] = p;
    }
    const all = resolveRoutine({ v: 1, days });
    for (const [i, day] of all.days.entries()) {
      const { edited, ...rest } = day;
      assert.equal(edited, true);
      assert.deepEqual(rest, PROTOCOL.days[i]);
      // The same exercise objects: nothing about a card changes.
      for (const [j, slot] of day.slots.entries()) assert.equal(slot.ex, PROTOCOL.days[i].slots[j].ex);
    }
    assert.equal(weekSets(all), 132);
    assert.equal(resolveRoutine(NO_EDITS), PROTOCOL);
  });

  test('every plain exercise’s pills are in the formats an edit can use', () => {
    for (const ex of exercises) if (LIBRARY[ex.key].structure === 'plain') assert.ok(isReps(ex.reps) && isRir(ex.rir), `${ex.key} ${ex.reps} ${ex.rir}`);
    for (const ok of ['8-10', '15-20+', '12', 'To Fail']) assert.ok(isReps(ok), ok);
    for (const bad of ['10-8', '0', '8-60', 'lots', '8 - 10', '']) assert.ok(!isReps(bad), bad);
    for (const ok of ['0', '1-2', '5', 'FAILURE']) assert.ok(isRir(ok), ok);
    for (const bad of ['6', '2-1', '-1', 'failure', '']) assert.ok(!isRir(bad), bad);
  });
});

describe('reading a saved routine', () => {
  const pushA = protocolPlan('pushA');
  const slot = (over: object) => ({ slot: 'pull-b1', exercise: 'pull-b1', sets: 3, reps: '8-10', rir: '1-2', ...over });

  test('a malformed day is dropped and the rest is kept; a newer version’s day is kept exactly as it was', () => {
    const newerDay = { v: 2, slots: [{ slot: 'legs-b1', exercise: 'legs-b1', sets: 3, reps: '8-10', rir: '1-2', tempo: '3-1-1' }] };
    const read = readRoutine(
      JSON.parse(
        JSON.stringify({
          v: 1,
          days: {
            pushA,
            pushB: { v: 1, slots: 'none' },
            pullA: { v: 1, slots: [slot({ slot: 'push-a1' })] }, // another day's slot key
            pullB: { v: 1, slots: [slot({}), slot({ slot: 'pull-b2' })] }, // the same exercise twice
            legsA: { v: 1, slots: [slot({ slot: 'legs-a1', exercise: 'legs-a1', sets: 13 })] }, // 13 sets
            legsB: newerDay,
            armsA: pushA, // a day this version doesn't have
          },
        }),
      ),
    );
    assert.ok(read);
    assert.deepEqual(read.routine.days, { pushA });
    assert.deepEqual(read.routine.newer, { legsB: newerDay });
    assert.deepEqual(read.dropped, ['pushB', 'pullA', 'pullB', 'legsA', 'armsA']);
    // Saved again, the newer day goes back exactly as it came.
    assert.deepEqual(savedRoutine(read.routine), { v: 1, days: { legsB: newerDay, pushA } });
    // Drawn as the protocol, read-only.
    const legsB = routineDay(resolveRoutine(read.routine), 'legsB')!;
    assert.equal(legsB.readOnly, true);
    assert.deepEqual(legsB.slots, routineDay(PROTOCOL, 'legsB')!.slots);
  });

  test('an exercise or pill format this version doesn’t know is a newer version’s; junk is just bad', () => {
    const day = (s: object) => ({ v: 1, slots: [slot(s)] });
    assert.equal(checkDay('pullB', day({ exercise: 'incline-barbell-press' })).kind, 'newer');
    assert.equal(checkDay('pullB', day({ exercise: 'u-7k2m9x4q' })).kind, 'newer');
    assert.equal(checkDay('pullB', day({ reps: 'AMRAP' })).kind, 'newer');
    assert.equal(checkDay('pullB', day({ exercise: '<script>' })).kind, 'bad');
    assert.equal(checkDay('pullB', day({ sets: 2.5 })).kind, 'bad');
    assert.equal(checkDay('pullB', day({ sets: '3' })).kind, 'bad');
    assert.equal(checkDay('pullB', day({ slot: 'pull-b100' })).kind, 'bad');
    assert.equal(checkDay('pullB', { v: 1, slots: [] }).kind, 'bad');
    assert.equal(checkDay('pullB', { v: 1, slots: Array.from({ length: 21 }, (_, i) => slot({ slot: `pull-b${i + 1}`, exercise: exercises[i].key })) }).kind, 'bad');
    assert.equal(checkDay('pullB', 'pullB').kind, 'bad');
  });

  test('anything that isn’t a routine at all is none', () => {
    for (const raw of [null, [], 'x', { v: 2, days: {} }, { v: 1, days: [] }, { days: {} }]) assert.equal(readRoutine(raw), null, JSON.stringify(raw));
    // A key that could reach the object's prototype is just an unknown day.
    assert.deepEqual(readRoutine(JSON.parse('{"v":1,"days":{"__proto__":{"v":1,"slots":[]}}}'))?.dropped, ['__proto__']);
  });
});

describe('editing a day', () => {
  test('a swap keeps the slot’s sets, reps and RIR when both are plain, and the card says what it now is', () => {
    const p = plan(swapExercise(protocolPlan('pushA'), 'push-a4', 'push-b4'));
    assert.deepEqual(p.slots[3], { slot: 'push-a4', exercise: 'push-b4', sets: 2, reps: '10-12', rir: '1-2' });
    const pushA = routineDay(resolveRoutine({ v: 1, days: { pushA: p } }), 'pushA')!;
    const { key, ex } = pushA.slots[3];
    assert.equal(key, 'push-a4');
    assert.equal(ex.key, 'push-b4');
    assert.equal(ex.name, 'Adjustable Cable Crossovers');
    assert.deepEqual([ex.number, ex.sets, ex.reps, ex.rir, ex.setDots.length], [4, '2', '10-12', '1-2', 2]);
    assert.deepEqual(ex.nameSuffix, exerciseByKey['push-b4'].nameSuffix, 'a grey qualifier stays');
    assert.equal(hasIntensity(ex), false, 'its "Intensity: …" line was for 3 × 12-15');
    assert.equal(hasIntensity(exerciseByKey['push-b4']), true);
    assert.equal(pushA.totalSets, 21);
  });

  test('changing a peak set’s prescription drops its red label; a failure RIR makes the pills red', () => {
    const p = plan(setPrescription(protocolPlan('pushA'), 'push-a2', { sets: 3, rir: '1-2' }));
    const ex = routineDay(resolveRoutine({ v: 1, days: { pushA: p } }), 'pushA')!.slots[1].ex;
    assert.equal(exerciseByKey['push-a2'].nameSuffix?.text, '— Peak Intensity');
    assert.deepEqual([ex.nameSuffix, ex.pillVariant, ex.setDots.map((d) => d.idx)], [null, null, ['1', '2', '3']]);
    const failing = plan(setPrescription(protocolPlan('pullB'), 'pull-b1', { rir: 'FAILURE' }));
    assert.equal(routineDay(resolveRoutine({ v: 1, days: { pullB: failing } }), 'pullB')!.slots[0].ex.pillVariant, 'danger');
  });

  test('structured exercises come with their own set pattern, which can’t be changed', () => {
    const toSuperset = plan(swapExercise(protocolPlan('pullB'), 'pull-b3', 'pull-a1'));
    assert.deepEqual(toSuperset.slots[2], { slot: 'pull-b3', exercise: 'pull-a1', sets: 4, reps: '8-10/Fail', rir: '1-2→0' });
    const ex = routineDay(resolveRoutine({ v: 1, days: { pullB: toSuperset } }), 'pullB')!.slots[2].ex;
    assert.equal(ex.sets, '3+1');
    assert.equal(hasIntensity(ex), true, 'still the protocol’s own prescription');
    // Swapping a structured exercise out: the new one's own prescription.
    assert.deepEqual(plan(swapExercise(protocolPlan('pullA'), 'pull-a1', 'pull-b1')).slots[0], { slot: 'pull-a1', exercise: 'pull-b1', sets: 3, reps: '8-10', rir: '1-2' });
    assert.deepEqual(setPrescription(protocolPlan('pullA'), 'pull-a4', { sets: 3 }), { ok: false, refused: 'structured' });
    assert.deepEqual(setPrescription(protocolPlan('legsA'), 'legs-a6', { rir: '1-2' }), { ok: false, refused: 'structured' });
  });

  test('prescriptions stay in the pills’ formats', () => {
    const p = protocolPlan('pushA');
    for (const bad of [{ sets: 0 }, { sets: 13 }, { sets: 2.5 }, { reps: '10-8' }, { reps: 'lots' }, { rir: '6' }]) {
      assert.deepEqual(setPrescription(p, 'push-a1', bad), { ok: false, refused: 'bad-prescription' }, JSON.stringify(bad));
    }
    assert.deepEqual(plan(setPrescription(p, 'push-a1', { sets: 12, reps: '15-20+', rir: '0' })).slots[0], { slot: 'push-a1', exercise: 'push-a1', sets: 12, reps: '15-20+', rir: '0' });
    assert.deepEqual(setPrescription(p, 'push-a9', { sets: 2 }), { ok: false, refused: 'no-slot' });
  });

  test('an exercise goes in a day once, and has to exist', () => {
    const p = protocolPlan('pushA');
    assert.deepEqual(swapExercise(p, 'push-a4', 'push-a3'), { ok: false, refused: 'in-day' });
    assert.deepEqual(swapExercise(p, 'push-a4', 'push-a4'), { ok: false, refused: 'in-day' });
    assert.deepEqual(swapExercise(p, 'push-a4', 'push-z1'), { ok: false, refused: 'unknown-exercise' });
    assert.deepEqual(swapExercise(p, 'pull-a1', 'push-b4'), { ok: false, refused: 'no-slot' });
    assert.deepEqual(addExercise('pushA', p, 'push-a1'), { ok: false, refused: 'in-day' });
    assert.deepEqual(addExercise('pushA', p, 'constructor'), { ok: false, refused: 'unknown-exercise' });
  });

  test('added slots take the next free number after the protocol’s, with the exercise’s own prescription', () => {
    let p = plan(addExercise('pushA', protocolPlan('pushA'), 'pull-a7'));
    assert.deepEqual(p.slots[8], { slot: 'push-a9', exercise: 'pull-a7', sets: 3, reps: '10-12', rir: '1-2' });
    p = plan(addExercise('pushA', p, 'pull-a8'));
    assert.equal(p.slots[9].slot, 'push-a10');
    // A removed protocol slot's number is never reused; a removed added one's is.
    p = plan(removeSlot(plan(removeSlot(p, 'push-a4')), 'push-a9'));
    p = plan(addExercise('pushA', p, 'legs-a1'));
    assert.equal(order(p), 'push-a1:push-a1 push-a2:push-a2 push-a3:push-a3 push-a5:push-a5 push-a6:push-a6 push-a7:push-a7 push-a8:push-a8 push-a10:pull-a8 push-a9:legs-a1');
  });

  test('a day holds 1 to 20 exercises', () => {
    let p = protocolPlan('pushA');
    for (const ex of exercises.filter((e) => !e.key.startsWith('push-a')).slice(0, 12)) p = plan(addExercise('pushA', p, ex.key));
    assert.equal(p.slots.length, 20);
    assert.equal(p.slots[19].slot, 'push-a20');
    assert.deepEqual(addExercise('pushA', p, 'legs-b7'), { ok: false, refused: 'full' });
    assert.equal(checkDay('pushA', p).kind, 'plan');

    let one = protocolPlan('legsB');
    for (const key of ['legs-b1', 'legs-b2', 'legs-b3', 'legs-b4', 'legs-b5', 'legs-b6']) one = plan(removeSlot(one, key));
    assert.deepEqual(removeSlot(one, 'legs-b7'), { ok: false, refused: 'last-slot' });
  });

  test('moving a slot keeps it in its day', () => {
    const p = protocolPlan('pullA');
    assert.equal(order(plan(moveSlot(p, 'pull-a8', 0))).split(' ')[0], 'pull-a8:pull-a8');
    assert.equal(order(plan(moveSlot(p, 'pull-a1', 99))).split(' ').at(-1), 'pull-a1:pull-a1');
    assert.equal(order(plan(moveSlot(p, 'pull-a3', -4))).split(' ')[0], 'pull-a3:pull-a3');
    assert.equal(order(plan(moveSlot(p, 'pull-a3', 2))), order(p));
    assert.deepEqual(moveSlot(p, 'push-a1', 0), { ok: false, refused: 'no-slot' });
  });
});

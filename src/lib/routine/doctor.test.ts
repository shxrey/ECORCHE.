import assert from 'node:assert/strict';
import { test } from 'node:test';
import { volumeCards } from '@/content/volume';
import { assess, volumeReport } from './doctor';
import { PROTOCOL } from './routine';
import { protocolPlan, resolveRoutine } from './overrides';

test('Volume Doctor compares like for like and keeps all 14 unchanged verdicts', () => {
  const rows = volumeReport(PROTOCOL);
  assert.equal(rows.length, 14);
  for (const row of rows) {
    assert.equal(row.delta, 0);
    assert.equal(row.note, row.card.note);
    assert.equal(row.label, row.card.verdict.label);
  }
  const biceps = rows.find(r => r.card.muscle === 'Biceps')!;
  assert.ok(biceps.target > biceps.card.sets);
});

test('thresholds are inclusive at one third, exclusive above 20 and above protocol', () => {
  const level = (target: number, sets: number) => assess(volumeCards[0], target, sets).level;
  assert.equal(level(18, 0), 'red');
  assert.equal(level(18, 12), 'amber');
  assert.equal(level(18, 13), 'changed');
  assert.equal(level(18, 20), 'changed');
  assert.equal(level(18, 21), 'amber');
  assert.equal(level(23, 22), 'changed');
  assert.equal(level(23, 23), 'same');
});

test('the draft counts every slot across the week, including an entirely removed muscle', () => {
  const pushA = protocolPlan('pushA'), pushB = protocolPlan('pushB');
  pushA.slots = pushA.slots.slice(4);
  pushB.slots = pushB.slots.slice(4);
  const chest = volumeReport(resolveRoutine({ v: 1, days: { pushA, pushB } }))[0];
  assert.equal(chest.level, 'red');
  assert.equal(chest.delta, -18);
});

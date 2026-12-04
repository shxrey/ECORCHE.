import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { exercises } from './program';
import { MUSCLE_MAP } from './muscleMap';
import { muscleOfRow, musclesOf, WEEK_MUSCLES } from './muscleUse';
import { volumeCards } from './volume';

/** The muscle map (C9/U3): every muscle the program names shows up on the figure. */

const drawn = (m: string) => Boolean(MUSCLE_MAP.front.muscles[m as never] || MUSCLE_MAP.back.muscles[m as never]);

test("every exercise's activation rows land on a muscle the figure draws", () => {
  for (const ex of exercises) {
    const uses = musclesOf(ex);
    assert.ok(uses.length > 0, `${ex.key} lights nothing`);
    for (const u of uses) {
      assert.ok(drawn(u.m), `${ex.key}: ${u.m} isn't on the figure`);
      assert.ok(u.act > 0 && u.act <= 1, `${ex.key}: ${u.m} at ${u.act}`);
    }
  }
});

test('the rows read the way the words say', () => {
  const row = (label: string, tone: string) => muscleOfRow({ label, tone, pct: 50, scale: '0.5', filter: null });
  assert.equal(row('Upper Chest', 'chest'), 'upperChest');
  assert.equal(row('Mid/Lower Chest', 'chest'), 'lowerChest');
  assert.equal(row('Side Delt', 'delt'), 'sideDelt');
  assert.equal(row('Long Head', 'tri'), 'tricepsLong');
  assert.equal(row('Biceps (Long Head)', 'bicep'), 'biceps');
  assert.equal(row('Brachialis', 'forearm'), 'brachialis');
  assert.equal(row('Forearm Extensors', 'forearm'), 'forearmExtensors');
  assert.equal(row('Lower Back', 'midback'), 'lowerBack');
  assert.equal(row('Rectus Abd. (Lower)', 'core'), 'lowerAbs');
  assert.equal(row('Soleus (6B)', 'calf'), 'soleus');
});

test("every muscle on Week has its place on the figure", () => {
  for (const card of volumeCards) {
    const ids = WEEK_MUSCLES[card.muscle.toLowerCase()];
    assert.ok(ids?.length, `${card.muscle} has no muscles on the figure`);
    for (const m of ids) assert.ok(drawn(m), `${card.muscle}: ${m} isn't on the figure`);
  }
});

test('the figure keeps the MIT credit of the art it is adapted from', () => {
  // The licence asks that its notice travel with the copied paths (scripts/muscle-map/body-highlighter).
  const file = readFileSync(join(__dirname, 'muscleMap.ts'), 'utf8');
  assert.match(file, /^\/\*! The figure is adapted from react-native-body-highlighter/m);
  assert.match(file, /MIT License/);
  assert.match(file, /Copyright \(c\) 2022 ELABBASSI Hicham/);
  assert.match(file, /Permission is hereby granted, free of charge/);
});
